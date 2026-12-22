// @vitest-environment node
// Guard: the client page stays flat and plain. No gradients, no frosted glass,
// no emoji in the page, its builder, its config, or their workspace strings.
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const ROOT = resolve(__dirname, '../../..')
const FILES = [
  'src/lib/client-pages/config.ts',
  'src/components/workspace/sections/ClientPageView.tsx',
  'src/components/workspace/sections/ClientPages.tsx',
]
const EMOJI = /\p{Extended_Pictographic}/u

describe('client page: no gradients, glass or emoji', () => {
  for (const f of FILES) {
    it(f, () => {
      const src = readFileSync(resolve(ROOT, f), 'utf8')
      expect(src).not.toMatch(/linear-gradient|radial-gradient|conic-gradient|bg-gradient-|backdrop-filter|backdrop-blur/)
      expect(src.match(EMOJI)).toBeNull()
    })
  }
  it('no emoji in the translated strings the client page uses', () => {
    const keys = [...readFileSync(resolve(ROOT, FILES[1]), 'utf8').matchAll(/tx\('([^']+)'/g)].map((m) => m[1])
    for (const lng of ['en', 'es', 'ca', 'fr', 'de', 'it', 'pt', 'ja', 'zh', 'th']) {
      const cat = JSON.parse(readFileSync(resolve(ROOT, `src/locales/${lng}/workspace.json`), 'utf8')) as Record<string, string>
      const bad = keys.filter((k) => cat[k] && EMOJI.test(cat[k]))
      expect(bad, lng).toEqual([])
    }
  })
})
