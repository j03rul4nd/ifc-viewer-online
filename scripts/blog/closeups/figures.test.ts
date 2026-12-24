// The close-ups and their captions: ten languages each, and no picture over 200 KB.
import { describe, expect, it } from 'vitest'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
// @ts-expect-error plain JS module
import { FIGURES } from './figures.mjs'

const LANGS = ['en', 'es', 'de', 'fr', 'pt', 'it', 'ca', 'zh', 'ja', 'th']
const DIR = join(process.cwd(), 'public/blog/images')
const captions = JSON.parse(readFileSync(join(process.cwd(), 'scripts/blog/product-closeups.captions.json'), 'utf8'))
type Fig = { slug: string; claim: Record<string, unknown>; text: Record<string, unknown[]> }

describe('product close-ups', () => {
  it.each((FIGURES as Fig[]).map((f) => [f.slug, f] as const))('%s: claim, pills, alt and caption in ten languages', (slug, f) => {
    for (const l of LANGS) {
      expect(f.claim[l], `${l} claim`).toBeTruthy()
      expect(f.text[l]?.length, `${l} pills`).toBe(f.text.en.length)
      expect(captions.figures[slug].alt[l], `${l} alt`).toBeTruthy()
      expect(captions.figures[slug].caption[l], `${l} caption`).toBeTruthy()
    }
  })
  it('keeps every picture under 200 KB', () => {
    for (const f of FIGURES as Fig[]) for (const l of LANGS) for (const ext of ['.jpg', '.webp', '-800.webp']) {
      const file = join(DIR, `${f.slug}${l === 'en' ? '' : `-${l}`}${ext}`)
      if (existsSync(file)) expect(statSync(file).size, file).toBeLessThanOrEqual(200 * 1024)
    }
  })
  it('has title, description and caption for each clip, and its burned-in texts', () => {
    for (const [id, v] of Object.entries<Record<string, Record<string, string>>>(captions.videos)) for (const l of LANGS) {
      for (const k of ['title', 'description', 'caption']) expect(v[k][l], `${id} ${k} ${l}`).toBeTruthy()
      const copy = JSON.parse(readFileSync(join(process.cwd(), `scripts/video/copy/${l}.json`), 'utf8')).clips
      expect(Object.keys(copy[id].beats), `${id} ${l}`).toEqual(Object.keys(JSON.parse(readFileSync(join(process.cwd(), 'scripts/video/copy/en.json'), 'utf8')).clips[id].beats))
    }
  })
})
