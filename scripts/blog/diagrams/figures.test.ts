import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
// @ts-expect-error plain module without types
import { TEXT } from './texts.mjs'

const LANGS = ['en', 'es', 'de', 'fr', 'pt', 'it', 'ca', 'zh', 'ja', 'th']
const DIR = path.resolve(__dirname, '../../../public/blog/images')

describe('blog diagrams', () => {
  for (const [slug, text] of Object.entries(TEXT as Record<string, Record<string, unknown>>)) {
    it(`${slug} has words and light files in ten languages`, () => {
      expect(Object.keys(text)).toEqual(LANGS)
      for (const lang of LANGS) for (const end of ['.jpg', '.webp', '-800.webp']) {
        const file = path.join(DIR, `${slug}${lang === 'en' ? '' : `-${lang}`}${end}`)
        expect(fs.existsSync(file), file).toBe(true)
        expect(fs.statSync(file).size, file).toBeLessThan(200 * 1024)
      }
    })
  }
})
