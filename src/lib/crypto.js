// ByAzen — криптография комнат и личных сообщений.
// Всё считается по стандартным WebCrypto-примитивам, поэтому одинаково
// работает и в браузере, и в Electron, и в Node (тесты).

const enc = new TextEncoder()
const dec = new TextDecoder()

export const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'
export const ROOM_KEY_ITERATIONS = 100000

export function bytesToB64(input) {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input)
  let bin = ''
  for (let i = 0; i < bytes.length; i += 1) bin += String.fromCharCode(bytes[i])
  return btoa(bin)
}

export function b64ToBytes(str) {
  const bin = atob(String(str || ''))
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i)
  return out
}

export function randomBytes(n) {
  const bytes = new Uint8Array(n)
  crypto.getRandomValues(bytes)
  return bytes
}

function toCrockford(bytes, length) {
  let out = ''
  for (let i = 0; i < length; i += 1) out += CROCKFORD[bytes[i] % 32]
  return out
}

export function randomId(length = 10) {
  return toCrockford(randomBytes(length), length)
}

/** Код комнаты: 4 группы по 4 символа. Он же пароль шифрования. */
export function generateCode(groups = 4, groupLen = 4) {
  const chars = []
  const total = groups * groupLen
  const bytes = randomBytes(total)
  for (let i = 0; i < total; i += 1) chars.push(CROCKFORD[bytes[i] % 32])
  const out = []
  for (let g = 0; g < groups; g += 1) out.push(chars.slice(g * groupLen, (g + 1) * groupLen).join(''))
  return out.join('-')
}

/** Приводим ввод к каноническому виду (Crockford: I/L -> 1, O -> 0, U -> V). */
export function normalizeCode(input) {
  return String(input || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .replace(/[IL]/g, '1')
    .replace(/O/g, '0')
    .replace(/U/g, 'V')
}

export function formatCode(code) {
  const n = normalizeCode(code)
  const groups = []
  for (let i = 0; i < n.length; i += 4) groups.push(n.slice(i, i + 4))
  return groups.join('-')
}

export function isPlausibleCode(input) {
  const n = normalizeCode(input)
  return n.length >= 8
}

export async function sha256Hex(text) {
  const digest = await crypto.subtle.digest('SHA-256', enc.encode(text))
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

/**
 * Из кода комнаты получаем:
 *  - roomId — публичное имя топика (по нему нельзя восстановить код);
 *  - key    — AES-GCM ключ, которым шифруются все сообщения комнаты.
 */
export async function deriveRoomSecrets(code) {
  const normalized = normalizeCode(code)
  if (normalized.length < 8) throw new Error('Код комнаты слишком короткий')
  const roomId = (await sha256Hex(`byazen/room/v1|${normalized}`)).slice(0, 16)
  const baseKey = await crypto.subtle.importKey('raw', enc.encode(normalized), 'PBKDF2', false, ['deriveKey'])
  const key = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: enc.encode('byazen/e2e/salt/v1'), iterations: ROOM_KEY_ITERATIONS, hash: 'SHA-256' },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
  return { roomId, key }
}

export async function encryptJson(key, value) {
  const iv = randomBytes(12)
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(value)))
  return `${bytesToB64(iv)}.${bytesToB64(ct)}`
}

export async function decryptJson(key, payloadString) {
  try {
    const [ivB64, ctB64] = String(payloadString).split('.')
    if (!ivB64 || !ctB64) return null
    const iv = b64ToBytes(ivB64)
    const ct = b64ToBytes(ctB64)
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ct)
    return JSON.parse(dec.decode(plain))
  } catch {
    return null
  }
}

/* ---------- Личные сообщения: ECDH P-256 ---------- */

export async function generateIdentity() {
  const pair = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits'])
  const priv = bytesToB64(await crypto.subtle.exportKey('pkcs8', pair.privateKey))
  const pub = bytesToB64(await crypto.subtle.exportKey('raw', pair.publicKey))
  return { priv, pub }
}

export async function importIdentity(identity) {
  const privateKey = await crypto.subtle.importKey(
    'pkcs8',
    b64ToBytes(identity.priv),
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    ['deriveBits'],
  )
  return privateKey
}

export async function deriveDmKey(identity, peerPublicKeyB64) {
  const privateKey = await importIdentity(identity)
  const peerKey = await crypto.subtle.importKey(
    'raw',
    b64ToBytes(peerPublicKeyB64),
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    [],
  )
  const bits = await crypto.subtle.deriveBits({ name: 'ECDH', public: peerKey }, privateKey, 256)
  const digest = await crypto.subtle.digest('SHA-256', bits)
  return crypto.subtle.importKey('raw', digest, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt'])
}

/* ---------- Мелочи для UI ---------- */

const AVATAR_COLORS = ['#8b5cf6', '#6366f1', '#ec4899', '#f59e0b', '#10b981', '#06b6d4', '#f43f5e', '#a855f7', '#14b8a6', '#eab308']

export function colorForUid(uid) {
  let hash = 0
  for (let i = 0; i < String(uid).length; i += 1) hash = (hash * 31 + String(uid).charCodeAt(i)) >>> 0
  return AVATAR_COLORS[hash % AVATAR_COLORS.length]
}

export function shortTag(uid) {
  const digits = normalizeCode(uid).replace(/[A-Z]/g, (c) => String(c.charCodeAt(0) % 10))
  return `#${digits.slice(0, 4).padEnd(4, '0')}`
}
