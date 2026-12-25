// Figures and claims of reviewed posts: they come from a script or a named
// source, and the unsupported ones they replaced do not come back.
import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { EXAMPLE_IFC, takeoffOf, wallsOf } from '../../scripts/blog/takeoff-example'
import size from '../../scripts/blog/measured/ifc-size.json'
import { BLOG_POSTS, type BlogPost } from './blog-posts'
import { TRANSLATED_POSTS } from './blog-i18n'
import { DEFAULT_RULES, type RulesConfig } from '../types'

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
    // The file writes length × height for every wall, so the area it declares as net still has the doors in it.
    expect(walls.reduce((s, w) => s + w.quantities.Length * w.quantities.Height, 0)).toBeCloseTo(measures.area!.total, 6)
    expect([count, measures.area!.covered, measures.area!.total.toFixed(2), measures.length!.total.toFixed(1), measures.volume!.total.toFixed(2)]).toEqual([16, 16, '462.32', '204.8', '92.46'])
    const ifc = readFileSync(EXAMPLE_IFC, 'utf8')
    const openings = [...ifc.matchAll(/=IFCRELVOIDSELEMENT\([^#]*#(\d+),/g)].map(([, wall]) => new RegExp(`^#${wall}=IFCWALL.*'Core Wall`, 'm').test(ifc))
    expect(openings).toEqual([true, true, true])
    const doors = [...ifc.matchAll(/=IFCDOOR\(.*\$,([\d.]+),([\d.]+),\$,\$,\$\);/g)].reduce((sum, [, h, w]) => sum + Number(h) * Number(w), 0)
    each('ifc-quantity-takeoff-online', (post, lang) => {
      const table = post.content.find((b) => b.type === 'table')
      const rows = table?.type === 'table' ? table.rows.map((r) => r.slice(1).map(number)) : []
      expect(rows[rows.length - 1], lang).toEqual([16, 204.8, 462.32])
      const text = JSON.stringify(post.content).replace(/(\d),(\d)/g, '$1.$2')
      for (const n of [doors, 462.32 - doors, 92.464 - doors * 0.2]) expect(text, lang).toContain(n.toFixed(2))
      for (const col of [0, 1, 2]) expect(rows.slice(0, -1).reduce((s, r) => s + r[col], 0), lang).toBeCloseTo(rows[rows.length - 1][col], 6)
    })
  })
})

describe('common-ifc-model-errors', () => {
  const RULES: Record<string, keyof RulesConfig> = {
    'no-geometry': 'RULE_NO_GEOMETRY', 'orphan-element': 'RULE_ORPHAN_ELEMENT', 'spatial-hierarchy': 'RULE_SPATIAL_HIERARCHY', 'broken-aggregate': 'RULE_BROKEN_AGGREGATE', 'circular-reference': 'RULE_CIRCULAR_REFERENCE', 'fix-duplicate-guids': 'RULE_DUPLICATE_GUID',
    'coordinate-offset': 'RULE_COORDINATE_OFFSET', 'missing-property-set': 'RULE_MISSING_PROPERTY_SET',
    'missing-classification': 'RULE_MISSING_CLASSIFICATION', 'lod-quantity-missing': 'RULE_LOD_QUANTITY_MISSING',
    'proxy-overuse': 'RULE_PROXY_OVERUSE', 'duplicate-name': 'RULE_DUPLICATE_NAME', 'missing-type': 'RULE_MISSING_TYPE',
  }
  it('says for each error what the validator does by default', () => {
    each('common-ifc-model-errors', (post, lang) => {
      const table = post.content.find((b) => b.type === 'table') as { rows: string[][] }
      expect(table.rows, lang).toHaveLength(10)
      const said = table.rows.map((r) => r[2])
      const [no, on, off] = [said[0], said[1], said[6]]
      expect(new Set([no, on, off]).size, lang).toBe(3)
      table.rows.forEach(([, error], i) => {
        const at = post.content.findIndex((b) => b.type === 'h2' && b.text === error)
        expect(at, `${lang}: ${error}`).toBeGreaterThan(0)
        const next = post.content.findIndex((b, k) => k > at && b.type === 'h2')
        const linked = Object.keys(RULES).filter((s) => JSON.stringify(post.content.slice(at, next)).includes(`/${s}/`))
        const want = !linked.length ? no : linked.every((s) => DEFAULT_RULES[RULES[s]]) ? on : off
        expect(said[i], `${lang}: ${error}`).toBe(want)
        if (want === off) expect(linked.some((s) => DEFAULT_RULES[RULES[s]]), `${lang}: ${error}`).toBe(false)
      })
    })
  })
  it('opens sample files that exist', () => {
    each('common-ifc-model-errors', (post, lang) => {
      const names = [...JSON.stringify(post.content).matchAll(/&name=([\w-]+\.ifc)/g)].map((m) => m[1])
      expect(names, lang).toHaveLength(7)
      for (const n of names) expect(existsSync(`public/samples/ifc/${n}`), n).toBe(true)
    })
  })
  // Films and pictures are placed by section number (blog-scenes.ts), not in the post.
  it('shows each film and picture under its own error', () => {
    each('common-ifc-model-errors', (post, lang) => {
      const heads = post.content.flatMap((b, i) => (b.type === 'h2' ? [i] : []))
      const under = post.content.flatMap((b, i) => (b.type === 'image' || b.type === 'video' ? [[b.src.split('/').pop(), heads.filter((h) => h < i).length - 1]] : []))
      expect(under, lang).toEqual([['ifc-spatial-structure-four-storeys.jpg', 3], ['ifc-duplicate-globalid.mp4', 4], ['ifc-desks-in-wrong-storey.jpg', 5], ['ifc-walls-same-name.jpg', 10]])
    })
    each('ifc-quantity-takeoff-online', (post, lang) => {
      const film = post.content.findIndex((b) => b.type === 'video' && b.src.endsWith('/ifc-slab-volumes-net.mp4'))
      expect(post.content.slice(0, film).filter((b) => b.type === 'h2'), lang).toHaveLength(5)
    })
  })
})
