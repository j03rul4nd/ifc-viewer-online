// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { existsSync } from 'node:fs'
import one from './infographic-texts-1.mjs'
import two from './infographic-texts-2.mjs'
import { LOCALIZED_SHOTS } from '../../src/lib/blog-localized-shots'

const TEXTS = { ...one, ...two } as Record<string, string[][]>
const LANGS = ['en', 'es', 'de', 'fr', 'pt', 'it', 'ca', 'zh', 'ja', 'th']

describe('blog diagrams in ten languages', () => {
  it('has every text in every language', () => {
    for (const [figure, rows] of Object.entries(TEXTS)) for (const row of rows) expect(row, `${figure}: ${row[0]}`).toHaveLength(LANGS.length)
  })
  it('is drawn and registered for every language', () => {
    for (const figure of Object.keys(TEXTS)) {
      expect(LOCALIZED_SHOTS.has(figure), figure).toBe(true)
      for (const l of LANGS) for (const size of ['', '-800']) {
        const file = `public/blog/images/${figure}${l === 'en' ? '' : `-${l}`}${size}.png`
        expect(existsSync(file), file).toBe(true)
      }
    }
  })
})
