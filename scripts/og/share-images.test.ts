import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'

// The share images and the /fix covers: one per language, at the size the pages
// declare, not heavier than the dark ones they replaced, with one logo for all.

const LANGS = ['en', 'es', 'de', 'fr', 'it', 'pt', 'ca', 'ja', 'zh', 'th']
const CATS = ['schema', 'spatial', 'quality', 'classification', 'lod', 'iso19650', 'mep', 'clash']

function png(path: string) {
  const b = readFileSync(path)
  return { size: [b.readUInt32BE(16), b.readUInt32BE(20)], kb: b.length / 1024 }
}

describe('share images', () => {
  it.each(['', ...LANGS.map((l) => `-${l}`)])('og-image%s.png is 1200×630 at 2x and light', (suffix) => {
    const { size, kb } = png(`public/og-image${suffix}.png`)
    expect(size).toEqual([2400, 1260])
    expect(kb).toBeLessThan(500)
  })

  it.each(['', ...LANGS.map((l) => `/${l}`)])('fix/covers%s has the eight covers, 1200×630 at 1.5x and light', (dir) => {
    for (const cat of CATS) {
      const { size, kb } = png(`public/fix/covers${dir}/${cat}.png`)
      expect(size, cat).toEqual([1800, 945])
      expect(kb, cat).toBeLessThan(370)
    }
  })

  it('the logo is drawn in brand.mjs only', () => {
    expect(readFileSync('scripts/og/brand.mjs', 'utf8')).toContain('export const logo')
    for (const f of ['build-og', 'build-fix-covers']) {
      const src = readFileSync(`scripts/og/${f}.mjs`, 'utf8')
      expect(src, f).toContain('${logo(')
      expect(src, f).not.toMatch(/M8 22 L16 8|public\/brand|favicon/)
    }
  })
})
