import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const PUBLIC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../public')

/** Pixel size of a .webp in public/. */
export function webpSize(src: string): { w: number; h: number } {
  const b = readFileSync(path.join(PUBLIC, src)), kind = b.toString('latin1', 12, 16)
  if (kind === 'VP8 ') return { w: b.readUInt16LE(26) & 0x3fff, h: b.readUInt16LE(28) & 0x3fff }
  if (kind === 'VP8X') return { w: b.readUIntLE(24, 3) + 1, h: b.readUIntLE(27, 3) + 1 }
  const n = b.readUInt32LE(21)
  return { w: (n & 0x3fff) + 1, h: ((n >> 14) & 0x3fff) + 1 }
}

/** Pixel size of a .jpg in public/, so width/height never lie: translated screens differ in height. */
export function jpgSize(src: string): { w: number; h: number } {
  const b = readFileSync(path.join(PUBLIC, src))
  let i = 2
  while (i < b.length) {
    const m = b[i + 1], len = b.readUInt16BE(i + 2)
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { h: b.readUInt16BE(i + 5), w: b.readUInt16BE(i + 7) }
    i += 2 + len
  }
  throw new Error(`no size in ${src}`)
}
