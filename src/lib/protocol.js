// Протокол ByAzen v1: топики, сообщения, присутствие, история.

import { randomId } from './crypto.js'

export const PROTOCOL_VERSION = 1
export const MAX_TEXT = 4000
export const HISTORY_LIMIT = 400
export const PRESENCE_TTL = 110000 // 110 c без обновления — считаем офлайн

export const CHANNELS = {
  text: [
    { id: 'general', name: 'general', topic: 'Общий чат — знакомства и всё подряд' },
    { id: 'off-topic', name: 'off-topic', topic: 'Флуд, мемы и разговоры ни о чём' },
    { id: 'resources', name: 'resources', topic: 'Полезные ссылки и файлы' },
    { id: 'showcase', name: 'showcase', topic: 'Покажи, что сделал' },
    { id: 'feedback', name: 'feedback', topic: 'Идеи и отзывы о ByAzen' },
  ],
  voice: [
    { id: 'voice-general', name: 'General', icon: 'speaker' },
    { id: 'voice-gaming', name: 'Gaming', icon: 'gamepad' },
    { id: 'voice-hangout', name: 'Community Hangout', icon: 'chat' },
  ],
}

export function findTextChannel(id) {
  return CHANNELS.text.find((c) => c.id === id) || CHANNELS.text[0]
}
export function findVoiceChannel(id) {
  return CHANNELS.voice.find((c) => c.id === id) || null
}

/* ------------- топики ------------- */

const P = (roomId) => `byazen/v1/${roomId}`

export const topics = {
  messages: (roomId) => `${P(roomId)}/m`,
  presence: (roomId, uid) => `${P(roomId)}/p/${uid}`,
  presenceWildcard: (roomId) => `${P(roomId)}/p/+`,
  history: (roomId, uid) => `${P(roomId)}/h/${uid}`,
  historyWildcard: (roomId) => `${P(roomId)}/h/+`,
  voice: (roomId, channelId) => `${P(roomId)}/v/${channelId}`,
  voiceWildcard: (roomId) => `${P(roomId)}/v/+`,
  userKey: (uid) => `byazen/v1/u/${uid}/pk`,
  direct: (a, b) => `byazen/v1/dm/${[a, b].sort().join('-')}/m`,
}

export function channelFromVoiceTopic(roomId, topic) {
  const prefix = `${P(roomId)}/v/`
  return topic.startsWith(prefix) ? topic.slice(prefix.length) : null
}

/* ------------- сообщения ------------- */

export function sanitizeText(text, max = MAX_TEXT) {
  return String(text ?? '').replace(/\u0000/g, '').slice(0, max)
}

export function makeMessage({ channelId, text, profile, kind = 'text', extra }) {
  return {
    id: randomId(16),
    ch: channelId,
    ts: Date.now(),
    kind,
    from: { uid: profile.uid, name: profile.name, color: profile.color, emoji: profile.emoji },
    text: sanitizeText(text),
    ...(extra || {}),
  }
}

export function isMessage(value) {
  return Boolean(
    value &&
      typeof value === 'object' &&
      typeof value.id === 'string' &&
      typeof value.text === 'string' &&
      value.from &&
      typeof value.from.uid === 'string',
  )
}

export function sortMessages(list) {
  return [...list].sort((a, b) => (a.ts || 0) - (b.ts || 0))
}

/** Слияние истории по id, с ограничением и сортировкой. */
export function mergeMessages(existing = [], incoming = [], limit = HISTORY_LIMIT) {
  const map = new Map()
  for (const msg of existing) if (msg && msg.id) map.set(msg.id, msg)
  for (const msg of incoming) {
    if (!msg || !msg.id) continue
    const prev = map.get(msg.id)
    if (!prev) map.set(msg.id, msg)
    else if (msg.reactions && Object.keys(msg.reactions).length) map.set(msg.id, { ...prev, reactions: msg.reactions })
  }
  const sorted = sortMessages(map.values())
  return sorted.length > limit ? sorted.slice(sorted.length - limit) : sorted
}

/* ------------- присутствие ------------- */

export function makePresence({ profile, communityName, owner, voiceChannel, offline, muted }) {
  return {
    v: PROTOCOL_VERSION,
    uid: profile.uid,
    name: profile.name,
    color: profile.color,
    emoji: profile.emoji,
    roomName: communityName || null,
    owner: Boolean(owner),
    voice: voiceChannel || null,
    muted: Boolean(muted),
    offline: Boolean(offline),
    ts: Date.now(),
  }
}

export function isPresenceFresh(presence, now = Date.now()) {
  return Boolean(presence && !presence.offline && now - (presence.ts || 0) < PRESENCE_TTL)
}

/* ------------- группировка участников для правой панели ------------- */

export function groupMembers(members, ownerUid) {
  const online = []
  const offline = []
  for (const member of members) {
    if (member.owner || member.uid === ownerUid) member.owner = true
    if (member.online) online.push(member)
    else offline.push(member)
  }
  online.sort((a, b) => Number(b.owner) - Number(a.owner) || a.name.localeCompare(b.name))
  offline.sort((a, b) => a.name.localeCompare(b.name))
  return {
    owner: online.find((m) => m.owner) || null,
    moderators: [], // роли модераторов появятся позже
    online: online.filter((m) => !m.owner),
    offline,
    total: members.length,
  }
}
