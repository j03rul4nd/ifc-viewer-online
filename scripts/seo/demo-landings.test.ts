import { describe, it, expect } from 'vitest'
import { existsSync, readFileSync } from 'fs'
import path from 'path'
import { PAGES, IMAGES, LANGS, PAGE_PATHS } from './build-demo-landings'
import { SHARED, filesOf, jpgPath } from './landing-pictures.mjs'
import { EXAMPLES, TU_WIEN } from './example-models.mjs'
import { EXAMPLE_COPY } from './example-copy'
import facts from './example-facts.json'

const pub = (p: string) => path.resolve(__dirname, '../../public', p.replace(/^\//, ''))

describe('demo landings', () => {
  it('every picture has a size and exists as .jpg and .webp', () => {
    for (const s of Object.keys(IMAGES)) {
      const size = (SHARED as Record<string, { width: number }>)[s]
      expect(size, s).toBeTruthy()
      for (const rel of filesOf(s, size.width)) expect(existsSync(pub(rel)), rel).toBe(true)
    }
  })

  it('every language has every page, within the SERP budget, in the sitemap', () => {
    expect(LANGS).toHaveLength(10)
    expect(PAGE_PATHS).toHaveLength(10 * PAGES.length)
    expect(new Set(PAGE_PATHS.map((p) => p.path)).size).toBe(PAGE_PATHS.length)
    const sitemap = readFileSync(pub('sitemap.xml'), 'utf-8')
    for (const { path: p, page, lang } of PAGE_PATHS) {
      expect(page.title.length, `${lang} ${p}`).toBeLessThanOrEqual(60)
      expect(page.description.length, `${lang} ${p}`).toBeLessThanOrEqual(160)
      expect(sitemap).toContain(`${p}</loc>`)
    }
  })

  it('the built pages match the generator, with a full hreflang cluster', () => {
    for (const { path: p, page, base } of PAGE_PATHS) {
      const html = readFileSync(pub(`${p}index.html`), 'utf-8')
      expect(html).toContain(`<link rel="canonical" href="https://www.ifcvieweronline.eu${p}" />`)
      for (const s of page.images) expect(html).toContain(`src="${jpgPath(s)}"`)
      expect(html.match(/<link rel="alternate" hreflang=/g)).toHaveLength(11)
      // Reciprocal: every sibling points back at this page.
      for (const other of PAGE_PATHS.filter((o) => o.base === base)) expect(html).toContain(`href="https://www.ifcvieweronline.eu${other.path}"`)
    }
  })

  it('the numbers of each example are those of its files', () => {
    for (const x of EXAMPLES) {
      const f = (facts as Record<string, { files: number; schema: string; bytes: number; storeys: number }>)[x.id]
      const texts = x.files.map((file: string) => readFileSync(pub(file), 'utf-8'))
      expect(f.files, x.id).toBe(texts.length)
      // A checkout may use other line endings, so the size is compared without them.
      const chars = texts.reduce((n: number, t: string) => n + Buffer.byteLength(t.replace(/\r/g, '')), 0)
      expect(Math.abs(f.bytes - chars) / chars, x.id).toBeLessThan(0.03)
      for (const t of texts) expect(t, x.id).toContain(`FILE_SCHEMA(('${f.schema}`)
      expect(Math.max(...texts.map((t: string) => t.match(/=\s*IFCBUILDINGSTOREY\(/gi)!.length)), x.id).toBe(f.storeys)
    }
  })

  it('every example opens in the viewer, in ten languages, and the borrowed model is credited', () => {
    for (const { path: p, lang } of PAGE_PATHS.filter((o) => o.base === 'ifc-viewer-examples')) {
      const html = readFileSync(pub(`${p}index.html`), 'utf-8')
      expect(EXAMPLE_COPY[lang], lang).toBeTruthy()
      for (const x of EXAMPLES) expect(html, `${lang} ${x.id}`).toContain(`/?model=${x.files.map((f: string) => `/${f}`).join(',')}"`)
      expect(html, lang).toContain(TU_WIEN.url)
      expect(html, lang).toContain(TU_WIEN.licenceUrl)
    }
  })
})
