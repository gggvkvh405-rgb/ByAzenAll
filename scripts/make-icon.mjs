// Генерируем иконки ByAzen (PNG 512x512 + ICO) без внешних зависимостей.
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'

const S = 512
const pixels = Buffer.alloc(S * S * 4)

function set(x, y, r, g, b, a = 255) {
  if (x < 0 || y < 0 || x >= S || y >= S) return
  const i = (y * S + x) * 4
  const alpha = a / 255
  pixels[i] = Math.round(pixels[i] * (1 - alpha) + r * alpha)
  pixels[i + 1] = Math.round(pixels[i + 1] * (1 - alpha) + g * alpha)
  pixels[i + 2] = Math.round(pixels[i + 2] * (1 - alpha) + b * alpha)
  pixels[i + 3] = Math.max(pixels[i + 3], a)
}

function circle(cx, cy, radius, color, alpha = 255) {
  for (let y = Math.floor(cy - radius); y <= cy + radius; y += 1) {
    for (let x = Math.floor(cx - radius); x <= cx + radius; x += 1) {
      const d = Math.hypot(x - cx, y - cy)
      if (d <= radius) {
        const edge = Math.min(1, radius - d)
        set(x, y, color[0], color[1], color[2], Math.round(alpha * edge))
      }
    }
  }
}

/** Четырёхлучевая «звезда» бренда. */
function star(cx, cy, k, color) {
  const p = [
    [cx, cy - k],
    [cx + k * 0.3, cy - k * 0.3],
    [cx + k, cy],
    [cx + k * 0.3, cy + k * 0.3],
    [cx, cy + k],
    [cx - k * 0.3, cy + k * 0.3],
    [cx - k, cy],
    [cx - k * 0.3, cy - k * 0.3],
  ]
  const minX = Math.floor(cx - k)
  const maxX = Math.ceil(cx + k)
  const minY = Math.floor(cy - k)
  const maxY = Math.ceil(cy + k)
  for (let y = minY; y <= maxY; y += 1) {
    for (let x = minX; x <= maxX; x += 1) {
      if (!inside(p, x + 0.5, y + 0.5)) continue
      const t = 1 - Math.hypot(x - cx, y - cy) / k
      const a = Math.max(0, Math.min(1, t * 2.2))
      set(x, y, color[0], color[1], color[2], Math.round(255 * a))
    }
  }
}

function inside(poly, x, y) {
  let insideAny = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i, i += 1) {
    const [xi, yi] = poly[i]
    const [xj, yj] = poly[j]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) insideAny = !insideAny
  }
  return insideAny
}

function roundedRect(x0, y0, x1, y1, radius, color) {
  for (let y = y0; y < y1; y += 1) {
    for (let x = x0; x < x1; x += 1) {
      const dx = Math.max(x0 + radius - x, 0, x - (x1 - radius))
      const dy = Math.max(y0 + radius - y, 0, y - (y1 - radius))
      if (Math.hypot(dx, dy) <= radius) set(x, y, color[0], color[1], color[2], 255)
    }
  }
}

// Фон: скруглённый квадрат с градиентом
for (let y = 0; y < S; y += 1) {
  for (let x = 0; x < S; x += 1) {
    const dx = Math.max(48, x - (S - 48))
    const dy = Math.max(48, y - (S - 48))
    if (Math.hypot(Math.max(0, 48 - x), Math.max(0, 48 - y), dx, dy) > 0 && Math.hypot(dx, dy) > 100) continue
    const t = (x + y) / (2 * S)
    const r = Math.round(24 + t * 45)
    const g = Math.round(16 + t * 22)
    const b = Math.round(48 + t * 70)
    set(x, y, r, g, b, 255)
  }
}
roundedRect(40, 40, S - 40, S - 40, 110, [20, 13, 40])
// акцентное свечение
circle(200, 170, 190, [124, 58, 237], 60)
circle(340, 360, 170, [79, 70, 229], 46)
star(256, 256, 190, [167, 139, 250])
star(256, 256, 120, [76, 29, 149])
circle(256, 256, 26, [237, 233, 254])

function crc32(buf) {
  let c
  const table = []
  for (let n = 0; n < 256; n += 1) {
    c = n
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    table[n] = c >>> 0
  }
  let crc = 0xffffffff
  for (const byte of buf) crc = table[(crc ^ byte) & 0xff] ^ (crc >>> 8)
  return (crc ^ 0xffffffff) >>> 0
}

function chunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const typeBuf = Buffer.from(type)
  const crcBuf = Buffer.alloc(4)
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])))
  return Buffer.concat([len, typeBuf, data, crcBuf])
}

function pngBuffer() {
  const raw = Buffer.alloc((S * 4 + 1) * S)
  for (let y = 0; y < S; y += 1) {
    raw[y * (S * 4 + 1)] = 0
    pixels.copy(raw, y * (S * 4 + 1) + 1, y * S * 4, (y + 1) * S * 4)
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(S, 0)
  ihdr.writeUInt32BE(S, 4)
  ihdr[8] = 8
  ihdr[9] = 6
  const idat = zlib.deflateSync(raw, { level: 9 })
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

/** ICO с PNG-содержимым (Windows Vista+ поддерживает). */
function icoBuffer(pngs) {
  const header = Buffer.alloc(6)
  header.writeUInt16LE(0, 0)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(pngs.length, 4)
  const entries = []
  let offset = 6 + 16 * pngs.length
  for (const { size, data } of pngs) {
    const entry = Buffer.alloc(16)
    entry[0] = size >= 256 ? 0 : size
    entry[1] = size >= 256 ? 0 : size
    entry[2] = 0
    entry[3] = 0
    entry.writeUInt16LE(1, 4)
    entry.writeUInt16LE(32, 6)
    entry.writeUInt32LE(data.length, 8)
    entry.writeUInt32LE(offset, 12)
    entries.push(entry)
    offset += data.length
  }
  return Buffer.concat([header, ...entries, ...pngs.map((p) => p.data)])
}

const buildDir = path.resolve('build')
fs.mkdirSync(buildDir, { recursive: true })
const png = pngBuffer()
fs.writeFileSync(path.join(buildDir, 'icon.png'), png)
fs.writeFileSync(path.resolve('public', 'favicon.png'), png)

// Уменьшим до 256 и 128 для ICO
function downscale(size) {
  const out = Buffer.alloc(size * size * 4)
  const scale = S / size
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      let r = 0
      let g = 0
      let b = 0
      let a = 0
      let n = 0
      for (let sy = Math.floor(y * scale); sy < Math.floor((y + 1) * scale); sy += 1) {
        for (let sx = Math.floor(x * scale); sx < Math.floor((x + 1) * scale); sx += 1) {
          const i = (sy * S + sx) * 4
          r += pixels[i]
          g += pixels[i + 1]
          b += pixels[i + 2]
          a += pixels[i + 3]
          n += 1
        }
      }
      const o = (y * size + x) * 4
      out[o] = r / n
      out[o + 1] = g / n
      out[o + 2] = b / n
      out[o + 3] = a / n
    }
  }
  const saved = Buffer.from(pixels)
  out.copy(pixels)
  const buf = pngBuffer()
  saved.copy(pixels)
  return { size, data: buf }
}

const ico = icoBuffer([{ size: 256, data: (() => { const s = downscale(256); return s.data })() }, downscale(128), downscale(64), downscale(48), downscale(32), downscale(16)])
fs.writeFileSync(path.resolve('build', 'icon.ico'), ico)
fs.copyFileSync(path.resolve('build', 'icon.ico'), path.resolve('public', 'ByAzen.ico'))
console.log('icons written: build/icon.png, build/icon.ico, public/ByAzen.ico')
