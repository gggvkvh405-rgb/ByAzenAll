// Сквозной тест: два независимых клиента в одной комнате обмениваются
// зашифрованными сообщениями через локальный MQTT-брокер.
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { WebSocketServer } from 'ws'
import mqtt from 'mqtt'
import { deriveRoomSecrets, encryptJson, decryptJson, generateCode, normalizeCode } from '../src/lib/crypto.js'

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
    const stream = new (require('stream').Duplex)({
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

function connectClient() {
  return new Promise((resolve, reject) => {
    const client = mqtt.connect(`ws://0.0.0.0:${port}`, { protocolVersion: 4, clean: true })
    client.on('connect', () => resolve(client))
    client.on('error', reject)
  })
}

describe('ByAzen end-to-end', () => {
  it('код комнаты нормализуется', () => {
    expect(normalizeCode('k7qm-3xpd')).toBe('K7QM3XPD')
    expect(generateCode()).toMatch(/^[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]{4}$/)
  })

  it('одинаковый код даёт одинаковые roomId и ключ, разный — разный', async () => {
    const a = await deriveRoomSecrets('K7QM-3XPD-9ZRT-2WYB')
    const b = await deriveRoomSecrets('k7qm-3xpd-9zrt-2wyb')
    const c = await deriveRoomSecrets('AAAA-BBBB-CCCC-DDDD')
    expect(a.roomId).toBe(b.roomId)
    expect(a.roomId).not.toBe(c.roomId)
    const payload = await encryptJson(a.key, { text: 'привет' })
    expect(await decryptJson(b.key, payload)).toEqual({ text: 'привет' })
    expect(await decryptJson(c.key, payload)).toBeNull()
  })

  it('клиенты обмениваются шифрованными сообщениями через брокер', async () => {
    const code = generateCode()
    const { roomId, key } = await deriveRoomSecrets(code)
    const alice = await connectClient()
    const bob = await connectClient()
    const received = []
    await new Promise((resolve) => bob.subscribe(`byazen/v1/${roomId}/m`, resolve))
    await new Promise((resolve) => alice.subscribe(`byazen/v1/${roomId}/m`, resolve))
    bob.on('message', (_topic, payload) => {
      decryptJson(key, payload.toString()).then((value) => received.push(value))
    })
    const secret = { id: 'm1', ch: 'general', ts: Date.now(), text: 'Сообщение из теста', from: { uid: 'A1', name: 'Alice' } }
    const cipher = await encryptJson(key, secret)
    await new Promise((resolve) => alice.publish(`byazen/v1/${roomId}/m`, cipher, resolve))
    await new Promise((resolve) => setTimeout(resolve, 300))
    expect(received.length).toBeGreaterThan(0)
    expect(received[0].text).toBe('Сообщение из теста')
    alice.end(true)
    bob.end(true)
  })

  it('шифртекст не содержит открытого текста', async () => {
    const { key } = await deriveRoomSecrets(generateCode())
    const payload = await encryptJson(key, { text: 'секретная строка' })
    expect(payload).not.toContain('секретная')
  })
})
