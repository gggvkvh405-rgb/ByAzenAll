// Движок мессенджера: комнаты (серверы), каналы, присутствие, история, DM.
// UI не знает, как устроен транспорт — он подписывается на события движка.

import { deriveRoomSecrets, encryptJson, decryptJson, randomId, generateIdentity, deriveDmKey } from './crypto.js'
import {
  CHANNELS,
  topics,
  makeMessage,
  makePresence,
  isPresenceFresh,
  isMessage,
  mergeMessages,
  PRESENCE_TTL,
} from './protocol.js'
import { MqttTransport } from './transport.js'
import { VoiceRoom } from './voice.js'

export function createMessenger(config, events = {}) {
  const listeners = {}
  const emit = (name, payload) => {
    try {
      events[name]?.(payload)
    } catch (error) {
      console.error('[events]', name, error)
    }
    for (const handler of listeners[name] || []) {
      try {
        handler(payload)
      } catch (error) {
        console.error('[listener]', name, error)
      }
    }
  }
  const on = (name, handler) => {
    ;(listeners[name] = listeners[name] || []).push(handler)
  }
  const off = (name, handler) => {
    listeners[name] = (listeners[name] || []).filter((h) => h !== handler)
  }
  const persist = (patch) => {
    try {
      config.save(patch)
    } catch {}
  }

  // store отдаёт данные через .data, тестовые конфиги — напрямую
  const base = config.data && typeof config.data === 'object' ? config.data : config

  let transport = null
  let focused = true
  const seenAuthors = {} // roomId -> Set(uid), кому уже отдавали историю

  const state = {
    profile: null,
    rooms: Array.isArray(base.rooms) ? [...base.rooms] : [], // [{ id, code, roomId, name, ownerUid, joinedAt }]
    messages: {}, // roomId -> channelId -> [msg]
    members: {}, // roomId -> uid -> member
    presence: {}, // roomId -> { roomName, channels: { uid: {...} } }
    dms: base.dms || {}, // peerUid -> { peer, messages }
    keys: {}, // roomId -> CryptoKey
    status: 'idle',
    broker: null,
    activeRoomId: base.activeRoomId || null,
    activeChannelId: base.activeChannelId || {},
    voice: { channelId: null, active: false, muted: false, peers: [] },
    unread: {},
    customChannels: base.customChannels || {}, // roomId -> [{ id, name }]
  }

  /* ---------------- профиль ---------------- */

  function ensureProfile() {
    let profile = config.loadProfile()
    if (!profile) {
      profile = { uid: randomId(10), name: 'Гость', color: '#8b5cf6', emoji: '🦊', identity: null }
      config.saveProfile(profile)
    }
    state.profile = profile
    if (!profile.identity) {
      generateIdentity().then((identity) => {
        state.profile = { ...state.profile, identity }
        config.saveProfile(state.profile)
        publishOwnKey()
        emit('state', snapshot())
      })
    }
    return profile
  }

  function updateProfile(patch) {
    state.profile = { ...state.profile, ...patch }
    config.saveProfile(state.profile)
    publishOwnKey()
    broadcastPresence()
    emit('profile', state.profile)
    emit('state', snapshot())
  }

  function publishOwnKey() {
    if (!state.profile?.identity) return
    transport?.publish(topics.userKey(state.profile.uid), { pk: state.profile.identity.pub }, { retain: true })
  }

  /* ---------------- транспорт ---------------- */

  function ensureTransport() {
    if (transport) return
    transport = new MqttTransport({
      brokers: config.brokers,
      onStatus: ({ status, broker }) => {
        state.status = status
        state.broker = broker
        emit('connection', { status, broker })
        if (status === 'online') {
          for (const room of state.rooms) subscribeRoom(room)
          subscribeDms()
          publishOwnKey()
          broadcastPresence()
          emit('state', snapshot())
        }
      },
      onPayload: (topic, payload) => {
        handleIncoming(topic, payload).catch(() => {})
      },
    })
    transport.connect()
    for (const room of state.rooms) subscribeRoom(room)
    subscribeDms()
    subscribeKeyRequests()
  }

  function subscribeRoom(room) {
    if (!transport) return
    const roomId = room.roomId
    transport.subscribe(topics.messages(roomId))
    transport.subscribe(topics.presenceWildcard(roomId))
    transport.subscribe(topics.history(roomId, state.profile.uid))
    for (const voice of CHANNELS.voice) transport.subscribe(topics.voice(roomId, voice.id))
  }

  function subscribeDms() {
    if (!transport || !state.profile) return
    for (const uid of Object.keys(state.dms)) {
      transport.subscribe(topics.direct(state.profile.uid, uid))
      transport.subscribe(topics.userKey(uid))
    }
  }

  function subscribeKeyRequests() {
    if (!transport || !state.profile) return
    transport.subscribe(`byazen/v1/req/pk/${state.profile.uid}`)
  }

  /* ---------------- комнаты ---------------- */

  async function joinRoom({ code, name, channel }) {
    const secrets = await deriveRoomSecrets(code)
    const { roomId } = secrets
    let room = state.rooms.find((r) => r.roomId === roomId)
    if (room) {
      room = { ...room, name: name || room.name, channel: channel || room.channel, code: String(code).toUpperCase() }
      state.rooms = state.rooms.map((r) => (r.roomId === roomId ? room : r))
    } else {
      room = {
        id: randomId(8),
        code: String(code).toUpperCase(),
        roomId,
        name: name || 'Комната',
        channel: channel || null,
        ownerUid: state.profile.uid,
        joinedAt: Date.now(),
      }
      state.rooms = [...state.rooms, room]
    }
    state.keys[roomId] = secrets.key
    if (!state.messages[roomId]) state.messages[roomId] = {}
    if (!state.members[roomId]) state.members[roomId] = {}
    if (!state.activeRoomId) state.activeRoomId = roomId
    persist({ rooms: state.rooms, activeRoomId: state.activeRoomId })
    ensureTransport()
    subscribeRoom(room)
    emit('rooms', state.rooms)
    broadcastPresence(room, { requestHistory: true })
    emit('joined', room)
    emit('state', snapshot())
    return room
  }

  function leaveRoom(roomId) {
    const room = state.rooms.find((r) => r.roomId === roomId)
    if (!room || !transport) return
    transport.publish(topics.presence(room.roomId, state.profile.uid), makePresence({
      profile: state.profile,
      offline: true,
    }), { retain: true })
    state.rooms = state.rooms.filter((r) => r.roomId !== roomId)
    delete state.messages[roomId]
    delete state.members[roomId]
    delete state.presence[roomId]
    delete state.keys[roomId]
    delete seenAuthors[roomId]
    if (state.activeRoomId === roomId) state.activeRoomId = state.rooms[0]?.roomId || null
    persist({ rooms: state.rooms, activeRoomId: state.activeRoomId })
    emit('rooms', state.rooms)
    emit('state', snapshot())
  }

  function renameRoom(roomId, name) {
    const clean = String(name || '').trim().slice(0, 40)
    if (!clean) return
    state.rooms = state.rooms.map((r) => (r.roomId === roomId ? { ...r, name: clean } : r))
    persist({ rooms: state.rooms })
    emit('rooms', state.rooms)
    broadcastPresence()
    emit('state', snapshot())
  }

  /* ---------------- присутствие ---------------- */

  function broadcastPresence(only, { requestHistory = false } = {}) {
    if (!transport || !state.profile) return
    const rooms = only ? [only] : state.rooms
    for (const room of rooms) {
      transport.publish(
        topics.presence(room.roomId, state.profile.uid),
        {
          ...makePresence({
            profile: state.profile,
            communityName: room.name,
            owner: room.ownerUid === state.profile.uid,
            voiceChannel: state.voice.channelId,
            muted: state.voice.muted,
          }),
          channels: state.customChannels[room.roomId] || [],
          ...(requestHistory ? { requestHistory: true } : {}),
        },
        { retain: true },
      )
    }
  }

  function handlePresence(roomId, presence) {
    if (!presence?.uid || presence.uid === state.profile.uid) return
    if (!state.members[roomId]) state.members[roomId] = {}
    const meta = state.presence[roomId] || (state.presence[roomId] = { roomName: null, channels: {} })
    if (presence.roomName) meta.roomName = presence.roomName
    if (Array.isArray(presence.channels) && presence.channels.length) {
      const own = state.customChannels[roomId] || (state.customChannels[roomId] = [])
      for (const channel of presence.channels) {
        if (!channel?.id || !channel?.name) continue
        if (!own.some((c) => c.id === channel.id)) own.push({ id: String(channel.id).slice(0, 24), name: String(channel.name).slice(0, 32) })
      }
      config.save({ customChannels: state.customChannels })
    }
    if (presence.offline) delete meta.channels[presence.uid]
    else meta.channels[presence.uid] = { voiceChannel: presence.voice || null, muted: Boolean(presence.muted), ts: Date.now() }

    const isNew = !state.members[roomId][presence.uid]?.online
    state.members[roomId][presence.uid] = {
      uid: presence.uid,
      name: presence.name || 'Гость',
      color: presence.color,
      emoji: presence.emoji,
      owner: Boolean(presence.owner),
      voiceChannel: presence.voice || null,
      muted: Boolean(presence.muted),
      online: isPresenceFresh(presence),
      lastSeen: presence.ts || Date.now(),
    }
    // Новому участнику сразу отдаём историю переписки.
    if (isNew) offerHistory(roomId, presence.uid)
    else if (presence.requestHistory) offerHistory(roomId, presence.uid, true)
    emit('members', { roomId })
    emit('state', snapshot())
  }

  function sweepPresence() {
    let changed = false
    const now = Date.now()
    for (const members of Object.values(state.members)) {
      for (const member of Object.values(members)) {
        const fresh = member.online && now - (member.lastSeen || 0) < PRESENCE_TTL
        if (member.online !== fresh) {
          member.online = fresh
          changed = true
        }
      }
    }
    for (const presence of Object.values(state.presence)) {
      for (const [uid, info] of Object.entries(presence.channels)) {
        if (now - (info.ts || 0) > PRESENCE_TTL) delete presence.channels[uid]
      }
    }
    if (changed) emit('state', snapshot())
  }

  function memberList(roomId) {
    const members = Object.values(state.members[roomId] || {})
    const profile = state.profile
    if (profile && !members.find((m) => m.uid === profile.uid)) {
      members.push({
        uid: profile.uid,
        name: profile.name,
        color: profile.color,
        emoji: profile.emoji,
        owner: activeRoom()?.ownerUid === profile.uid,
        online: state.status === 'online',
        self: true,
      })
    }
    return members
  }

  /* ---------------- сообщения ---------------- */

  async function sendMessage(text) {
    const room = activeRoom()
    if (!room || !state.profile) return
    const channel = activeChannel(room)
    const body = String(text || '').trim()
    if (!body) return
    const message = makeMessage({ channelId: channel, text: body, profile: state.profile })
    appendMessage(room.roomId, message, { local: true })
    const key = state.keys[room.roomId]
    if (key) transport?.publish(topics.messages(room.roomId), await encryptJson(key, message))
  }

  function appendMessage(roomId, message, { local = false } = {}) {
    if (!state.messages[roomId]) state.messages[roomId] = {}
    const channel = message.ch || 'general'
    message.ch = channel
    const list = state.messages[roomId][channel] || (state.messages[roomId][channel] = [])
    if (list.some((m) => m.id === message.id)) {
      // Обновление реакций у существующего сообщения.
      state.messages[roomId][channel] = mergeMessages(list, [message])
    } else {
      state.messages[roomId][channel] = mergeMessages(list, [message])
    }
    if (!local) {
      const viewing = state.activeRoomId === roomId && activeChannel(activeRoom()) === channel && focused
      if (!viewing) {
        const key = `${roomId}:${channel}`
        state.unread[key] = (state.unread[key] || 0) + 1
        emit('unread', state.unread)
      }
    }
    emit('messages', { roomId, channelId: channel })
    emit('state', snapshot())
  }

  async function toggleReaction(roomId, channelId, messageId, emoji) {
    const list = state.messages[roomId]?.[channelId]
    const message = list?.find((m) => m.id === messageId)
    const key = state.keys[roomId]
    if (!message || !key) return
    const reactions = { ...(message.reactions || {}) }
    const set = new Set(reactions[emoji] || [])
    if (set.has(state.profile.uid)) set.delete(state.profile.uid)
    else set.add(state.profile.uid)
    if (set.size) reactions[emoji] = [...set]
    else delete reactions[emoji]
    appendMessage(roomId, { ...message, reactions })
    transport?.publish(topics.messages(roomId), await encryptJson(key, { ...message, reactions }))
  }

  /* ---------------- история ---------------- */

  function offerHistory(roomId, peerUid, force = false) {
    if (!peerUid || peerUid === state.profile?.uid || !transport) return
    const seen = seenAuthors[roomId] || (seenAuthors[roomId] = new Set())
    if (!force && seen.has(peerUid)) return
    const key = state.keys[roomId]
    if (!key) return
    const messages = Object.values(state.messages[roomId] || {}).flat()
    if (!messages.length) return
    seen.add(peerUid)
    encryptJson(key, { messages }).then((payload) => {
      transport?.publish(topics.history(roomId, peerUid), payload)
    })
  }

  async function handleHistory(roomId, payload) {
    const key = state.keys[roomId]
    if (!key) return
    const data = await decryptJson(key, payload)
    if (!data || !Array.isArray(data.messages)) return
    let added = 0
    for (const msg of data.messages) {
      if (!isMessage(msg)) continue
      const channel = msg.ch || 'general'
      if (!state.messages[roomId]) state.messages[roomId] = {}
      const before = state.messages[roomId][channel]?.length || 0
      state.messages[roomId][channel] = mergeMessages(state.messages[roomId][channel] || [], [msg])
      if (state.messages[roomId][channel].length !== before) added += 1
    }
    if (added) emit('state', snapshot())
    emit('messages', { roomId, channelId: activeChannel(activeRoom()) })
  }

  function refreshHistory() {
    const room = activeRoom()
    if (!room || !transport) return
    seenAuthors[room.roomId] = new Set()
    transport.publish(topics.presence(room.roomId, state.profile.uid), {
      ...makePresence({
        profile: state.profile,
        communityName: room.name,
        owner: room.ownerUid === state.profile.uid,
        voiceChannel: state.voice.channelId,
        muted: state.voice.muted,
      }),
      channels: state.customChannels[room.roomId] || [],
      requestHistory: true,
    }, { retain: true })
    emit('toast', { type: 'info', message: 'Запросили свежую историю у участников' })
  }

  /* ---------------- входящие ---------------- */

  function parseJson(raw) {
    if (raw && typeof raw === 'object') return raw
    try {
      return JSON.parse(raw)
    } catch {
      return null
    }
  }

  async function handleIncoming(topic, rawPayload) {
    if (!state.profile) return
    const payload = rawPayload

    if (topic === `byazen/v1/req/pk/${state.profile.uid}`) {
      publishOwnKey()
      return
    }

    for (const room of state.rooms) {
      const { roomId } = room
      const key = state.keys[roomId]

      if (topic === topics.messages(roomId)) {
        if (!key) return
        const message = await decryptJson(key, payload)
        if (!isMessage(message)) return
        appendMessage(roomId, message)
        if (message.from.uid !== state.profile.uid) offerHistory(roomId, message.from.uid)
        return
      }

      if (topic === topics.history(roomId, state.profile.uid)) {
        handleHistory(roomId, payload)
        return
      }

      const presencePrefix = `byazen/v1/${roomId}/p/`
      if (topic.startsWith(presencePrefix)) {
        const uid = topic.slice(presencePrefix.length)
        const presence = parseJson(payload)
        if (uid && uid !== state.profile.uid && presence) handlePresence(roomId, presence)
        return
      }

      if (topic === topics.voice(roomId, state.voice.channelId)) {
        if (!key) return
        const signal = await decryptJson(key, payload)
        if (signal) voiceRoom.handleSignal(signal)
        return
      }
    }

    const keyMatch = topic.match(/^byazen\/v1\/u\/([^/]+)\/pk$/)
    if (keyMatch) {
      const uid = keyMatch[1]
      if (uid === state.profile.uid) return
      const data = parseJson(payload)
      if (data?.pk) config.savePeerKey(uid, data.pk)
      return
    }

    const dmMatch = topic.match(/^byazen\/v1\/dm\/([^/]+)\/m$/)
    if (dmMatch && dmMatch[1].includes(state.profile.uid)) {
      const data = parseJson(payload)
      if (!data) return
      const fromUid = data.from
      if (!fromUid || fromUid === state.profile.uid || !data.payload) return
      const thread = state.dms[fromUid] || (state.dms[fromUid] = { peer: data.peer || { uid: fromUid }, messages: [] })
      if (data.peer) thread.peer = { ...thread.peer, ...data.peer }
      const dmKey = await deriveDmKey(state.profile.identity, data.pk)
      const message = await decryptJson(dmKey, data.payload)
      if (!message?.id) return
      if (!config.getPeerKey(fromUid) && data.pk) config.savePeerKey(fromUid, data.pk)
      thread.messages = mergeMessages(thread.messages, [message], 600)
      persist({ dms: state.dms })
      transport?.subscribe(topics.direct(state.profile.uid, fromUid))
      emit('dm', { peerUid: fromUid })
      emit('state', snapshot())
    }
  }

  /* ---------------- голос ---------------- */

  const voiceRoom = new VoiceRoom({
    uid: null,
    publish: async (payload) => {
      const room = activeRoom()
      const key = room && state.keys[room.roomId]
      if (!room || !key || !state.voice.channelId) return
      transport?.publish(topics.voice(room.roomId, state.voice.channelId), await encryptJson(key, payload))
    },
    onPeers: (peers) => {
      state.voice = { ...state.voice, peers }
      emit('voice', state.voice)
    },
    onState: () => {
      broadcastPresence()
      emit('voice', state.voice)
      emit('state', snapshot())
    },
    onError: (message) => emit('toast', { type: 'error', message }),
  })

  async function joinVoice(channelId) {
    const room = activeRoom()
    if (!room || !state.profile) return false
    if (!state.profile.identity) {
      emit('toast', { type: 'error', message: 'Подожди секунду, профиль ещё создаётся' })
      return false
    }
    if (!state.keys[room.roomId]) return false
    voiceRoom.uid = state.profile.uid
    const ok = await voiceRoom.start(channelId, { name: state.profile.name, muted: state.voice.muted })
    if (!ok) return false
    state.voice = { ...state.voice, channelId, active: true }
    broadcastPresence()
    emit('voice', state.voice)
    emit('state', snapshot())
    return true
  }

  function leaveVoice() {
    voiceRoom.stop()
    state.voice = { ...state.voice, channelId: null, active: false, peers: [] }
    broadcastPresence()
    emit('voice', state.voice)
    emit('state', snapshot())
  }

  function setMuted(muted) {
    state.voice = { ...state.voice, muted }
    if (state.voice.active) voiceRoom.setMuted(muted)
    broadcastPresence()
    emit('voice', state.voice)
    emit('state', snapshot())
  }

  /* ---------------- личные сообщения ---------------- */

  async function ensurePeerKey(uid) {
    const cached = config.getPeerKey(uid)
    if (cached) return cached
    transport?.subscribe(topics.userKey(uid))
    transport?.publish(`byazen/v1/req/pk/${uid}`, '1')
    for (let i = 0; i < 8; i += 1) {
      await new Promise((resolve) => setTimeout(resolve, 300))
      const key = config.getPeerKey(uid)
      if (key) return key
    }
    return null
  }

  function openDm(uid, name) {
    if (!state.dms[uid]) state.dms[uid] = { peer: { uid, name: name || 'Участник' }, messages: [] }
    if (name) state.dms[uid].peer = { ...state.dms[uid].peer, name }
    if (state.profile) {
      transport?.subscribe(topics.direct(state.profile.uid, uid))
      transport?.subscribe(topics.userKey(uid))
    }
    persist({ dms: state.dms })
    emit('dm', { peerUid: uid, open: true })
    emit('state', snapshot())
    return state.dms[uid]
  }

  async function sendDirect(peerUid, text) {
    const body = String(text || '').trim()
    if (!body || !state.profile) return
    if (!state.profile.identity) {
      emit('toast', { type: 'error', message: 'Профиль ещё готовится, повтори через секунду' })
      return
    }
    const peerKey = await ensurePeerKey(peerUid)
    if (!peerKey) {
      emit('toast', { type: 'error', message: 'Не удалось получить ключ получателя — он должен быть онлайн' })
      return
    }
    const dmKey = await deriveDmKey(state.profile.identity, peerKey)
    const thread = state.dms[peerUid] || (state.dms[peerUid] = { peer: { uid: peerUid, name: 'Участник' }, messages: [] })
    const message = makeMessage({ channelId: 'dm', text: body, profile: state.profile })
    thread.messages = mergeMessages(thread.messages, [message], 600)
    persist({ dms: state.dms })
    transport?.subscribe(topics.direct(state.profile.uid, peerUid))
    transport?.publish(topics.direct(state.profile.uid, peerUid), {
      from: state.profile.uid,
      pk: state.profile.identity.pub,
      peer: { uid: state.profile.uid, name: state.profile.name, color: state.profile.color, emoji: state.profile.emoji },
      payload: await encryptJson(dmKey, message),
    })
    publishOwnKey()
    emit('dm', { peerUid })
    emit('state', snapshot())
  }

  /* ---------------- выбор комнаты/канала ---------------- */

  function activeRoom() {
    return state.rooms.find((r) => r.roomId === state.activeRoomId) || state.rooms[0] || null
  }

  function activeChannel(room = activeRoom()) {
    if (!room) return 'general'
    if (!state.activeChannelId[room.roomId]) state.activeChannelId[room.roomId] = 'general'
    return state.activeChannelId[room.roomId]
  }

  function setActiveRoom(roomId) {
    state.activeRoomId = roomId
    persist({ activeRoomId: roomId })
    emit('state', snapshot())
  }

  function setActiveChannel(channelId) {
    const room = activeRoom()
    if (!room) return
    state.activeChannelId[room.roomId] = channelId
    Object.keys(state.unread).forEach((key) => {
      if (key.startsWith(`${room.roomId}:${channelId}`)) delete state.unread[key]
    })
    persist({ activeChannelId: state.activeChannelId })
    emit('unread', state.unread)
    emit('state', snapshot())
  }

  function addCustomChannel(name) {
    const room = activeRoom()
    const clean = String(name || '').trim().slice(0, 32)
    if (!room || !clean) return
    const list = state.customChannels[room.roomId] || (state.customChannels[room.roomId] = [])
    const id = clean
      .toLowerCase()
      .replace(/[^a-zа-я0-9]+/gi, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 24) || `channel-${randomId(4).toLowerCase()}`
    if (list.some((c) => c.id === id)) return
    list.push({ id, name: clean })
    config.save({ customChannels: state.customChannels })
    broadcastPresence(room)
    emit('state', snapshot())
  }

  function snapshot() {
    const room = activeRoom()
    const channelId = activeChannel(room)
    return {
      status: state.status,
      broker: state.broker,
      rooms: state.rooms,
      activeRoomId: room?.roomId || null,
      activeChannelId: channelId,
      activeMessages: room ? state.messages[room.roomId]?.[channelId] || [] : [],
      members: room ? memberList(room.roomId) : [],
      roomName: state.presence[room?.roomId]?.roomName || room?.name || null,
      voice: state.voice,
      voicePresence: state.presence[room?.roomId]?.channels || {},
      unread: state.unread,
      dms: state.dms,
      profile: state.profile,
      channels: room ? [...CHANNELS.text, ...(state.customChannels[room.roomId] || [])] : CHANNELS.text,
      roomOwnerUid: room?.ownerUid || null,
      stats: room ? countStats(room.roomId) : { sentByMe: 0, messages: 0 },
    }
  }

  function countStats(roomId) {
    const all = Object.values(state.messages[roomId] || {}).flat()
    return {
      messages: all.length,
      sentByMe: all.filter((m) => m.from?.uid === state.profile?.uid).length,
    }
  }

  /* ---------------- старт ---------------- */

  function start() {
    ensureProfile()
    ensureTransport()
    emit('state', snapshot())
    emit('rooms', state.rooms)
    let tick = 0
    setInterval(() => {
      sweepPresence()
      tick += 1
      if (tick % 3 === 0 && state.status === 'online') broadcastPresence()
    }, 15000)
    setInterval(() => {
      if (state.status === 'online' && state.profile) publishOwnKey()
    }, 120000)
    if (state.rooms.length) {
      for (const room of state.rooms) {
        deriveRoomSecrets(room.code).then(({ key }) => {
          state.keys[room.roomId] = key
          if (!state.messages[room.roomId]) state.messages[room.roomId] = {}
          subscribeRoom(room)
          broadcastPresence(room, { requestHistory: true })
          emit('state', snapshot())
          emit('messages', { roomId: room.roomId, channelId: activeChannel(room) })
        })
      }
    }
  }

  return {
    state,
    on,
    off,
    start,
    joinRoom,
    leaveRoom,
    renameRoom,
    sendMessage,
    toggleReaction,
    joinVoice,
    leaveVoice,
    setMuted,
    sendDirect,
    openDm,
    setActiveRoom,
    setActiveChannel,
    activeRoom,
    activeChannel,
    updateProfile,
    refreshHistory,
    addCustomChannel,
    setFocused: (value) => {
      focused = Boolean(value)
    },
    getSnapshot: snapshot,
  }
}
