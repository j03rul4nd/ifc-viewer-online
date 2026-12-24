// Figures and claims of reviewed posts: they come from a script or a named
// source, and the unsupported ones they replaced do not come back.
import { describe, expect, it } from 'vitest'
import { takeoffOf, wallsOf } from '../../scripts/blog/takeoff-example'
import size from '../../scripts/blog/measured/ifc-size.json'
import { BLOG_POSTS, type BlogPost } from './blog-posts'
import { TRANSLATED_POSTS } from './blog-i18n'

const PACKS: [string, readonly BlogPost[]][] = [['en', BLOG_POSTS], ...Object.entries(TRANSLATED_POSTS)]
const each = (slug: string, check: (post: BlogPost, lang: string) => void) => {
  expect(PACKS).toHaveLength(10)
  for (const [lang, posts] of PACKS) check(posts.find((p) => p.slug === slug)!, lang)
}
const number = (cell: unknown) => Number(String(cell).replace(',', '.').replace(/[^\d.]/g, ''))

describe('reduce-ifc-file-size', () => {
  it('states the sizes measured by scripts/blog/measure-ifc-size.mjs', () => {
    const files = ['hotel', 'apartments', 'house', 'steel'].map((id) => (size as Record<string, { bytes: number; zip: number }>)[id])
    each('reduce-ifc-file-size', (post, lang) => {
      const table = post.content.find((b) => b.type === 'table')
      const rows = table?.type === 'table' ? table.rows : []
      expect(rows.map((r) => r.slice(1).map(number)), lang).toEqual(files.map((f) => [+(f.bytes / 1e6).toFixed(2), +(f.zip / 1e6).toFixed(2), +((1 - f.zip / f.bytes) * 100).toFixed(1)]))
    })
  })

  it('drops the reductions nobody measured', () => {
    each('reduce-ifc-file-size', (post, lang) => {
      expect(post.content.some((b) => b.type === 'stat-row'), lang).toBe(false)
      expect(JSON.stringify(post), lang).not.toMatch(/900\s?(MB|Mo)|70\s?[–-]\s?90|500\s?(MB|Mo)/)
    })
  })
})

describe('iso-19650-file-naming-convention', () => {
  it('opens with one name in each edition of the UK annex and cites the guidance', () => {
    each('iso-19650-file-naming-convention', (post, lang) => {
      const code = post.content[1]
      const names = code.type === 'code' ? code.text.split('\n').map((n) => n.replace('.ifc', '').split('-')) : []
      expect(names.map((n) => n.length), lang).toEqual([7, 7])
      expect(names[0].map((v, i) => (v === names[1][i] ? '' : `${v}>${names[1][i]}`)).join(''), lang).toBe('M3>M')
      expect(post.references?.[0].url, lang).toContain('ukbimframework.org')
      // The letters of 2018 are never given without their year.
      expect(post.faqs?.[2].a, lang).toMatch(/2018[\s\S]*2021/)
    })
  })
})

describe('ifc-quantity-takeoff-online', () => {
  it('gives the totals the takeoff of the app returns for the sample file', () => {
    const { count, measures } = takeoffOf().rows[0]
    const walls = wallsOf()
    // By hand: these walls have no openings.
    expect(walls.reduce((s, w) => s + w.quantities.Length * w.quantities.Height, 0)).toBeCloseTo(measures.area!.total, 6)
    expect([count, measures.area!.covered, measures.area!.total.toFixed(2), measures.length!.total.toFixed(1), measures.volume!.total.toFixed(2)]).toEqual([16, 16, '462.32', '204.8', '92.46'])
    each('ifc-quantity-takeoff-online', (post, lang) => {
      const table = post.content.find((b) => b.type === 'table')
      const rows = table?.type === 'table' ? table.rows.map((r) => r.slice(1).map(number)) : []
      expect(rows[rows.length - 1], lang).toEqual([16, 204.8, 462.32])
      for (const col of [0, 1, 2]) expect(rows.slice(0, -1).reduce((s, r) => s + r[col], 0), lang).toBeCloseTo(rows[rows.length - 1][col], 6)
    })
  })
})
