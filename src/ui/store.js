// Хранилище настроек: localStorage в браузере, файл в Electron (через preload-мост).
import { colorForUid } from '../lib/crypto.js'

const NAMES = ['Azen', 'Nova', 'Lynx', 'Vertex', 'Solara', 'Cipher', 'Zenith', 'Rune', 'Echo', 'Vega', 'Orion', 'Halo']
const EMOJI = ['🦊', '🐺', '🦉', '🐉', '🦅', '🐙', '🦄', '🐼', '🐯', '🦁', '🐨', '🦋']
const COLORS = ['#8b5cf6', '#6366f1', '#ec4899', '#f59e0b', '#10b981', '#06b6d4', '#f43f5e']

function pick(list) {
  return list[Math.floor(Math.random() * list.length)]
}

const bridge = typeof window !== 'undefined' ? window.byazen || null : null

async function readStore() {
  if (bridge?.load) {
    const data = await bridge.load()
    return data && typeof data === 'object' ? data : {}
  }
  try {
    return JSON.parse(localStorage.getItem('byazen.store.v1') || '{}')
  } catch {
    return {}
  }
}

let cache = null
let saveTimer = null

function writeSoon() {
  if (saveTimer) return
  saveTimer = setTimeout(() => {
    saveTimer = null
    const data = JSON.parse(JSON.stringify(cache))
    if (bridge?.save) bridge.save(data)
    else localStorage.setItem('byazen.store.v1', JSON.stringify(data))
  }, 250)
}

export async function initStore() {
  cache = await readStore()
  cache.dms = cache.dms || {}
  cache.peerKeys = cache.peerKeys || {}
  cache.rooms = cache.rooms || []
  if (!cache.profile) {
    const uid = Math.random().toString(36).slice(2, 10)
    cache.profile = {
      uid,
      name: `${pick(NAMES)}${Math.floor(Math.random() * 90 + 10)}`,
      color: pick(COLORS),
      emoji: pick(EMOJI),
      identity: null,
    }
  }
  if (!cache.profile.color) cache.profile.color = colorForUid(cache.profile.uid)
  return cache
}

export const store = {
  init: initStore,
  get data() {
    return cache
  },
  snapshot() {
    return cache
  },
  save(patch = {}) {
    cache = { ...cache, ...patch }
    writeSoon()
  },
  loadProfile() {
    return cache.profile
  },
  saveProfile(profile) {
    cache.profile = profile
    writeSoon()
  },
  savePeerKey(uid, pk) {
    if (!uid || !pk) return
    cache.peerKeys[uid] = pk
    writeSoon()
  },
  getPeerKey(uid) {
    return cache.peerKeys[uid] || null
  },
  saveDms(dms) {
    cache.dms = dms
    writeSoon()
  },
}
