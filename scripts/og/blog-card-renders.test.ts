// The editorial cards put a real IFC render next to the title. A render that is
// missing on disk silently falls back to another picture, so check the set here:
// every render the cards name exists, is a real WebP at the blog's size, and is
// light enough for a page; and every article it is named for exists.
import { describe, it, expect } from 'vitest'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { EVERY_BLOG_POST } from '../../src/lib/blog-i18n'
import { RENDER, RENDER_BY_CATEGORY, RENDER_FOR } from './blog-card-renders'

const root = resolve(__dirname, '../..')
const names = [...new Set([...Object.values(RENDER_FOR), ...Object.values(RENDER_BY_CATEGORY)])]

/** VP8 / VP8L / VP8X canvas size, read from the bytes. */
function webpSize(b: Buffer): { w: number; h: number } | null {
  if (b.toString('ascii', 0, 4) !== 'RIFF' || b.toString('ascii', 8, 12) !== 'WEBP') return null
  const kind = b.toString('ascii', 12, 16)
  if (kind === 'VP8 ') return { w: b.readUInt16LE(26) & 0x3fff, h: b.readUInt16LE(28) & 0x3fff }
  if (kind === 'VP8X') return { w: 1 + b.readUIntLE(24, 3), h: 1 + b.readUIntLE(27, 3) }
  if (kind === 'VP8L') { const v = b.readUInt32LE(21); return { w: 1 + (v & 0x3fff), h: 1 + ((v >> 14) & 0x3fff) } }
  return null
}

describe('blog card renders', () => {
  it('has every render the cards use, as a 1600x900 WebP under 200 KB plus an 800 cut', () => {
    for (const name of names) {
      const file = resolve(root, RENDER(name))
      expect(existsSync(file), name).toBe(true)
      const b = readFileSync(file)
      expect(webpSize(b), name).toEqual({ w: 1600, h: 900 })
      expect(b.length, name).toBeLessThan(200 * 1024)
      const small = readFileSync(resolve(root, RENDER(`${name}-800`)))
      expect(webpSize(small), `${name}-800`).toEqual({ w: 800, h: 450 })
    }
  })

  it('names only articles that exist', () => {
    const keys = new Set(EVERY_BLOG_POST.flatMap((p) => [p.slug, p.translationKey ?? p.slug]))
    expect(Object.keys(RENDER_FOR).filter((k) => !keys.has(k))).toEqual([])
  })

  it('ships no render nobody uses', () => {
    const files = readdirSync(resolve(root, 'public/blog/images/renders')).map((f) => f.replace(/(-800)?\.webp$/, ''))
    expect([...new Set(files)].filter((f) => !names.includes(f))).toEqual([])
  })
})
