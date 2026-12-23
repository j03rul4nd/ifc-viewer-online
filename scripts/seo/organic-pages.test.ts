// The sample files page and the ISO 19650 name checker: what they say is true of
// the files, their links exist, their listings fit, and the checker gets the
// names on its own page right.
import { describe, expect, it } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { SITE, factsOf, renderIso, renderSamples } from './generate-organic-pages'
import { PAGE_LANGS, SAMPLES, SAMPLE_COPY, SAMPLE_SLUG } from './organic-pages/samples'
import { ISO_COPY, ISO_LANGS, ISO_SLUG } from './organic-pages/iso-name'
import { EVERY_BLOG_POST } from '../../src/lib/blog-i18n'

const ROOT = resolve(__dirname, '../..')
const PUBLIC = join(ROOT, 'public')
type Check = (raw: string, edition: '2018' | '2021', t: Record<string, string>, fields: string[]) => string[]
// A plain browser script: run it with a `module`, and it hands over check().
const mod: { exports: { check?: Check } } = { exports: {} }
new Function('module', readFileSync(join(PUBLIC, 'seo/iso-name-tool.js'), 'utf8'))(mod)
const check = mod.exports.check!
const pages = [
  ...PAGE_LANGS.map((l) => ({ l, slug: SAMPLE_SLUG[l], html: renderSamples(l), c: SAMPLE_COPY[l] })),
  ...ISO_LANGS.map((l) => ({ l, slug: ISO_SLUG[l], html: renderIso(l), c: ISO_COPY[l] })),
]

describe('organic pages', () => {
  it('the files on disk are what the generator writes', () => {
    for (const p of pages) expect(readFileSync(join(PUBLIC, p.slug, 'index.html'), 'utf8').replace(/\r\n/g, '\n'), p.slug).toBe(p.html)
  })
  it('titles and descriptions fit in a search result', () => {
    for (const p of pages) {
      expect(p.c.title.length, p.c.title).toBeLessThanOrEqual(60)
      expect(p.c.desc.length, p.c.desc).toBeLessThanOrEqual(160)
    }
  })
  it('every internal page linked from <main> exists', () => {
    const posts = new Set(EVERY_BLOG_POST.map((b) => `${b.lang ?? 'en'}/${b.slug}`))
    for (const p of pages) {
      const main = /<main[\s\S]*<\/main>/.exec(p.html)![0]
      for (const [, href] of main.matchAll(/href="(\/[^"#?]*)/g)) {
        const post = /^\/(?:(\w\w)\/)?blog\/([\w-]+)\/$/.exec(href)
        if (post) { expect(posts.has(`${post[1] ?? 'en'}/${post[2]}`), `${p.slug} → ${href}`).toBe(true); continue }
        if (/^\/(\w\w\/)?$/.test(href)) continue
        expect(existsSync(join(PUBLIC, href)), `${p.slug} → ${href}`).toBe(true)
      }
    }
  })
  it('is in the sitemap, with every language', () => {
    const xml = readFileSync(join(PUBLIC, 'sitemap.xml'), 'utf8')
    for (const p of pages) expect(xml.split(`<loc>${SITE}/${p.slug}/</loc>`).length, p.slug).toBe(2)
  })
  it('the sample files are IFC4 as the page says, small, and georeferenced where it says so', () => {
    for (const s of SAMPLES) {
      const f = factsOf(s.file)
      expect(f.schema, s.file).toBe('IFC4')
      expect(f.objects, s.file).toBeGreaterThan(0)
      expect(f.bytes, s.file).toBeLessThan(5e6)
    }
    expect(SAMPLES).toHaveLength(10)
    expect(factsOf('residential-tower.ifc').storeys).toBe(18)
    expect(readFileSync(join(PUBLIC, 'samples/ifc/park-pavilion-georeferenced.ifc'), 'latin1')).toMatch(/IFCMAPCONVERSION\([\s\S]*|IFCPROJECTEDCRS\(/)
  })
})

describe('ISO 19650 name checker', () => {
  const en = ISO_COPY.en
  const at = (n: string, ed: '2018' | '2021' = '2018') => check(n, ed, en.js, ed === '2021' ? en.fields21 : en.fields18)
  it('accepts correct names of each format', () => {
    for (const n of ['TWR-ARQ-Z1-03-M3-A-0001', 'TWR-ARQ-Z1-03-M3-A-0001.ifc', 'BCN-IVO-ZZ-XX-M3-S-0002.ifc', 'HTL-ABC-ZZ-01-DR-A-0001']) expect(at(n), n).toEqual([])
    expect(at('WHS-ACM-XX-A01-D-S-0001', '2021')).toEqual([])
  })
  it('a right name of one format is wrong in the other', () => {
    expect(at('TWR-ARQ-Z1-03-M3-A-0001', '2021')).toHaveLength(1)
    expect(at('WHS-ACM-XX-A01-D-S-0001', '2018').length).toBeGreaterThan(0)
  })
  it('rejects every name the page lists as a mistake, for the reason given', () => {
    for (const l of ISO_LANGS) for (const [n] of ISO_COPY[l].mistakes) expect(check(n, '2018', ISO_COPY[l].js, ISO_COPY[l].fields18).length, n).toBeGreaterThan(0)
    expect(at('TWR-ARQ-Z1-03-M3-A-0001-S2-P03')).toEqual([expect.stringContaining('P03'), expect.stringContaining('S2')])
    expect(at('TWR-ARQ-Z1-3-M3-A-0001')).toEqual(['“3” in Level / location: 2 characters expected.'])
    expect(at('TWR_ARQ_Z1_03_M3_A_0001')[0]).toContain('Fields found: 1.')
    expect(at('twr-arq-z1-03-m3-a-0001')).toEqual([en.js.lower])
    expect(at('Model final v3.ifc').length).toBeGreaterThan(1)
  })
})
