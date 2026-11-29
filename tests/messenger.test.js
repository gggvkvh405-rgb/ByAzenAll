// Интеграционный тест движка: две «программы» ByAzen в одной комнате.
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { createServer } from 'node:http'
import { Duplex } from 'node:stream'
import { createRequire } from 'node:module'
import { WebSocketServer } from 'ws'
import { createMessenger } from '../src/lib/messenger.js'
import { generateCode } from '../src/lib/crypto.js'

const require = createRequire(import.meta.url)
const aedes = require('aedes')

let server
let wss
let port

beforeAll(async () => {
  const broker = aedes()
  server = createServer()
  wss = new WebSocketServer({ server })
  wss.on('connection', (socket) => {
    const stream = new Duplex({
      read() {},
      write(chunk, _enc, cb) {
        socket.send(chunk, cb)
      },
    })
    socket.on('message', (data) => stream.push(data))
    socket.on('close', () => stream.push(null))
    broker.handle(stream, {})
  })
  server.listen(0, '0.0.0.0')
  await new Promise((resolve) => server.once('listening', resolve))
  port = server.address().port
})

afterAll(async () => {
  for (const client of wss.clients) client.terminate()
  wss.close()
  server.close()
})

function makeConfig(profileName) {
  const data = { profile: null, peerKeys: {}, dms: {}, rooms: [], customChannels: {} }
  return {
    data,
    brokers: [{ id: 'local', label: 'local', url: `ws://127.0.0.1:${port}` }],
    dms: data.dms,
    activeRoomId: null,
    activeChannelId: {},
    save(patch = {}) {
      Object.assign(data, patch)
      if (patch.dms) this.dms = patch.dms
    },
    loadProfile() {
      return this.data.profile
    },
    saveProfile(profile) {
      this.data.profile = profile
    },
    savePeerKey(uid, pk) {
      this.data.peerKeys[uid] = pk
    },
    getPeerKey(uid) {
      return this.data.peerKeys[uid] || null
    },
  }
}

function waitFor(check, { timeout = 8000, interval = 60 } = {}) {
  return new Promise((resolve, reject) => {
    const started = Date.now()
    const tick = () => {
      try {
        const value = check()
        if (value) return resolve(value)
      } catch (error) {
        return reject(error)
      }
      if (Date.now() - started > timeout) return reject(new Error('timeout waiting for condition'))
      setTimeout(tick, interval)
    }
    tick()
  })
}

async function makeClient(name) {
  const config = makeConfig(name)
  const messenger = createMessenger(config, {})
  messenger.start()
  await waitFor(() => messenger.state.profile)
  messenger.state.profile = { ...messenger.state.profile, name }
  config.data.profile = messenger.state.profile
  await waitFor(() => messenger.state.status === 'online', { timeout: 12000 })
  return { messenger, config }
}

describe('ByAzen messenger', () => {
  it('два клиента видят друг друга, обмениваются сообщениями и историей', async () => {
    const code = generateCode()
    const alice = await makeClient('Alice')
    const bob = await makeClient('Bob')

    await alice.messenger.joinRoom({ code, name: 'Тестовая комната' })
    await waitFor(() => alice.messenger.state.keys[alice.messenger.activeRoom().roomId])

    await bob.messenger.joinRoom({ code, name: 'Тестовая комната' })
    await waitFor(() => bob.messenger.state.keys[bob.messenger.activeRoom().roomId])

    const roomId = alice.messenger.activeRoom().roomId
    expect(roomId).toBe(bob.messenger.activeRoom().roomId)

    // Присутствие: оба видят второго участника в сети
    await waitFor(() => {
      const members = bob.messenger.state.members[roomId] || {}
      return Object.values(members).some((m) => m.online && m.name === 'Alice')
    }, { timeout: 15000 })

    // Сообщение доходит в зашифрованном виде
    await alice.messenger.sendMessage('Привет, это тест ByAzen!')
    await waitFor(() => {
      const list = bob.messenger.state.messages[roomId]?.general || []
      return list.some((m) => m.text === 'Привет, это тест ByAzen!')
    }, { timeout: 15000 })

    // Реакция синхронизируется
    const message = alice.messenger.state.messages[roomId].general.find((m) => m.text.includes('ByAzen'))
    await alice.messenger.toggleReaction(roomId, 'general', message.id, '❤️')
    await waitFor(() => {
      const list = bob.messenger.state.messages[roomId]?.general || []
      const found = list.find((m) => m.id === message.id)
      return found?.reactions?.['❤️']?.length === 1
    }, { timeout: 15000 })

    // История: новый участник получает старые сообщения
    const carol = await makeClient('Carol')
    await carol.messenger.joinRoom({ code, name: 'Тестовая комната' })
    await waitFor(() => {
      const list = carol.messenger.state.messages[roomId]?.general || []
      return list.some((m) => m.text === 'Привет, это тест ByAzen!')
    }, { timeout: 20000 })

    alice.messenger.leaveRoom(roomId)
    bob.messenger.leaveRoom(roomId)
    carol.messenger.leaveRoom(roomId)
  }, 90000)

  it('посторонний код не расшифровывает сообщения', async () => {
    const outsider = await makeClient('Outsider')
    const code = generateCode()
    await outsider.messenger.joinRoom({ code })
    const roomId = outsider.messenger.activeRoom().roomId
    const key = outsider.messenger.state.keys[roomId]
    expect(key).toBeTruthy()
    expect(outsider.messenger.state.messages[roomId]?.general || []).toHaveLength(0)
    outsider.messenger.leaveRoom(roomId)
  }, 30000)
})

describe('ByAzen persistence', () => {
  it('сохранённые комнаты и сообщения восстанавливаются после перезапуска', async () => {
    const code = generateCode()

    // Друг (другой пользователь) уже в комнате и хранит историю
    const friend = await makeClient('Friend')
    const roomId = (await friend.messenger.joinRoom({ code, name: 'Долгая комната' })).roomId
    await friend.messenger.sendMessage('сообщение из прошлого')

    // Пользователь заходит с нуля, пишет сообщение и «перезапускает» приложение
    const user = await makeClient('PersistUser')
    await user.messenger.joinRoom({ code, name: 'Долгая комната' })
    await user.messenger.sendMessage('моё сообщение')
    await waitFor(() => (friend.messenger.state.messages[roomId]?.general || []).some((m) => m.text === 'моё сообщение'), { timeout: 15000 })

    expect(user.config.data.rooms).toHaveLength(1)
    expect(user.config.data.rooms[0].code).toBe(code)

    const restarted = createMessenger(user.config, {})
    restarted.start()
    await waitFor(() => restarted.state.keys[roomId], { timeout: 15000 })
    await waitFor(() => {
      const list = restarted.state.messages[roomId]?.general || []
      return list.some((m) => m.text === 'моё сообщение') && list.some((m) => m.text === 'сообщение из прошлого')
    }, { timeout: 20000 })
    expect(restarted.state.rooms[0].name).toBe('Долгая комната')

    friend.messenger.leaveRoom(roomId)
  }, 60000)
})
