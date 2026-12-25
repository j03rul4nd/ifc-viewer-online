// @vitest-environment node
// The numbers measured from our sample files (facts.json, written by
// measure.mjs) are the ones the pages state, in the ten languages.
import { describe, expect, it } from 'vitest'
import { readFileSync, statSync } from 'node:fs'
import facts from './facts.json'
import { ALL_BLOG_POSTS } from '../../../src/lib/blog-posts'
import { TRANSLATED_POSTS } from '../../../src/lib/blog-i18n'
// @ts-expect-error plain script module
import * as A from '../../seo/tool-landings/content-a.mjs'
// @ts-expect-error plain script module
import * as B from '../../seo/tool-landings/content-b.mjs'
// @ts-expect-error plain script module
import { LINKS, WORKED } from '../../seo/tool-landings/worked-examples.mjs'

const LANGS = ['en', 'es', 'de', 'fr', 'pt', 'it', 'ca', 'zh', 'ja', 'th']
const text = (topic: string, l: string) => JSON.stringify([A.PAGES[topic][l] ?? B.PAGES[topic][l], WORKED[topic][l]])
const has = (t: string, n: number | string, where: string) =>
  expect(new RegExp(`(?<![\\d.,])${n}(?!\\d|[.,]\\d)`).test(t), `${where}: ${n}`).toBe(true)

describe('worked examples of the tool landings', () => {
  it('have the same steps, rows and links in every language', () => {
    for (const topic of Object.keys(WORKED)) {
      const shape = (l: string) => {
        const w = WORKED[topic][l]
        return [w.steps?.[1].length, w.table[2].length, w.table[3].map((r: string[]) => r.length), w.tryIt[1].map((t: string) => [...t.matchAll(/\]\((\w+)\)/g)].map((m) => m[1]))]
      }
      for (const l of LANGS) expect(shape(l), `${topic}/${l}`).toEqual(shape('en'))
    }
  })

  it('link to files we publish', () => {
    for (const link of Object.values(LINKS) as ((home: string) => string)[]) {
      const url = link('/')
      const file = new URL(new URL(url, 'https://x').searchParams.get('model') ?? url, 'https://x').pathname
      expect(statSync(`public${file}`).size, file).toBeGreaterThan(0)
    }
  })

  it('classification: the counts of the steel hall and of the hotel', () => {
    const { steelHall, hotelIds: [walls, furniture] } = facts.classification
    expect([walls.failed, furniture.passed]).toEqual([0, 0])
    for (const l of LANGS) {
      const t = text('classification', l)
      for (const n of [steelHall.listed, ...Object.values(steelHall.byClass), walls.passed, furniture.failed]) has(t, n, l)
    }
  })

  it('classification: a code on the element or its type counts, one in a property does not', () => {
    const { noCode, onTheWall, onTheType, inAProperty } = facts.classification.helloWallsListed
    expect([onTheWall.length, onTheType.length, inAProperty.length]).toEqual([noCode.length - 1, 0, noCode.length])
  })

  it('editor: the lines that change', () => {
    const { lines, changed, added } = facts.editor
    expect(added).toBe(0)
    const numbered = readFileSync('public/samples/ifc/hello-world.ifc', 'latin1').match(/^#\d+\s*=/gm)
    expect(numbered).toHaveLength(lines)
    for (const l of LANGS) {
      const t = text('editor', l)
      for (const n of [lines, ...changed.map((c) => `#${c.id}`)]) has(t, n, l)
    }
  })
})

// ── The three posts. Thousand separators differ by language: compare digits. ──
const post = (slug: string, l: string) => {
  const p = (l === 'en' ? ALL_BLOG_POSTS : TRANSLATED_POSTS[l]).find((x) => x.slug === slug)!
  return JSON.stringify(p).replace(/(\d)[.,\u202f\u00a0](?=\d{3}(?!\d))/g, '$1')
}

describe('numbers of the blog posts', () => {
  it('format: the hotel, plain and zipped', () => {
    const mb = (n: number) => (n / 1e6).toFixed(1)
    expect([mb(facts.weight.hotel.bytes), mb(facts.weight.hotel.zip)]).toEqual(['5.2', '1.0'])
    for (const l of LANGS) for (const n of ['5[.,]2', '1[.,]0']) has(post('ifc-file-format-explained', l), n, l)
  })

  it('large files: elements and triangles of the three samples', () => {
    for (const l of LANGS) {
      const t = post('large-ifc-file-browser-crash', l)
      for (const w of Object.values(facts.weight)) for (const n of [w.elements, w.triangles]) has(t, n, l)
    }
  })

  it('IFC2x3 and IFC4: the two planters', () => {
    const { ifc2x3, ifc4 } = facts.schemas
    expect(Math.round((1 - ifc4.bytes / ifc2x3.bytes) * 100)).toBe(52)
    for (const [f, d] of Object.entries(facts.schemas)) expect(statSync(`public/samples/ifc/planter-${f}.ifc`).size).toBe(d.bytes)
    for (const l of LANGS) {
      const t = post('ifc2x3-vs-ifc4', l)
      for (const d of [ifc2x3, ifc4]) for (const n of [d.bytes, d.zip, d.lines, d.triangles]) has(t, n, l)
    }
  })
})
