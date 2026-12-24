// @vitest-environment node
// The practice files: each differs from its model in the one thing its article says.
import { describe, expect, it } from 'vitest'
import { readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
// @ts-expect-error plain script module
import { FAULTS as BUILD, parse, split } from './build-fault-samples.mjs'
import { FAULTS } from '../seo/organic-pages/samples'
import { BLOG_POSTS } from '../../src/lib/blog-posts'

const DIR = join(process.cwd(), 'public/samples/ifc')
const text = (f: string) => readFileSync(join(DIR, f), 'utf8').replace(/\r\n/g, '\n')
type Row = { type: string; args: string }
const rows = (f: string): [number, Row][] => [...parse(text(f)).rows]
const count = (f: string, type: string) => rows(f).filter(([, r]) => r.type === type).length
/** Elements whose Representation is set, by class. */
const shaped = (f: string) => {
  const all = new Map(rows(f))
  return [...all.values()].filter((r) => { const a = split(r.args); return a.length > 6 && all.get(+a[6].slice(1))?.type === 'IFCPRODUCTDEFINITIONSHAPE' }).map((r) => r.type)
}
const PAVILION = 'BCN-IVO-ZZ-XX-M3-A-0001.ifc'

describe('fault samples', () => {
  it('are what the script writes today, under 1 MB', () => {
    for (const [name, build] of Object.entries(BUILD as Record<string, (n: string) => string>)) {
      expect(text(name), name).toBe(build(name))
      expect(statSync(join(DIR, name)).size, name).toBeLessThan(1024 * 1024)
    }
  })
  it('are all offered on the sample page, each with an article that names it', () => {
    expect(FAULTS.map((f) => f.file).sort()).toEqual(Object.keys(BUILD).sort())
    for (const f of FAULTS) expect(JSON.stringify(BLOG_POSTS.find((p) => p.slug === f.post)), f.file).toContain(f.file)
  })
  it('keep the elements and lose only the shapes', () => {
    expect(shaped('fault-no-geometry.ifc')).toEqual([])
    expect(shaped('fault-only-spaces.ifc')).toEqual(['IFCSPACE', 'IFCSPACE', 'IFCSPACE'])
    for (const type of ['IFCWALL', 'IFCDOOR', 'IFCPLATE', 'IFCSPACE']) expect(count('fault-no-geometry.ifc', type), type).toBe(count(PAVILION, type))
  })
  it('one door 50 km away changes one point', () => {
    const a = text(PAVILION).split('\n'), b = text('fault-stray-element.ifc').split('\n')
    const diff = a.flatMap((l, i) => (l !== b[i] && !l.startsWith('FILE_NAME') ? [[l, b[i]]] : []))
    expect(diff).toHaveLength(1)
    const x = (l: string) => +/\(\((-?[\d.]+)/.exec(l)![1]
    expect(x(diff[0][1]) - x(diff[0][0])).toBeCloseTo(50000, 3)
  })
  it('map coordinates come without a map conversion', () => {
    expect(count('fault-far-from-origin.ifc', 'IFCMAPCONVERSION')).toBe(0)
    expect(text('fault-far-from-origin.ifc')).toContain('(432290.,4584167.,12.5)')
  })
  it('the cut file has no end', () => { expect(text('fault-cut-short.ifc')).not.toContain('END-ISO-10303-21') })
  it('six elements of Level 02 are contained in Level 01', () => {
    const all = new Map(rows('fault-wrong-storey.ifc')), name = (id: number) => split(all.get(id)!.args)[2]
    const rel = [...all.values()].filter((r) => r.type === 'IFCRELCONTAINEDINSPATIALSTRUCTURE').map((r) => split(r.args)).find((a) => name(+a[5].slice(1)) === "'Level 01'")!
    const ids = [...(rel[4] as string).matchAll(/#(\d+)/g)].map((m) => +m[1])
    expect(ids.filter((i) => / - Level 02'$/.test(name(i)))).toHaveLength(6)
  })
  it('the hall loses its weights and nothing else', () => {
    expect(count('fault-steel-no-weight.ifc', 'IFCQUANTITYWEIGHT')).toBe(0)
    expect(text('fault-steel-no-weight.ifc')).not.toContain("'Weight'")
    for (const type of ['IFCBEAM', 'IFCCOLUMN', 'IFCMEMBER', 'IFCPLATE', 'IFCQUANTITYLENGTH']) expect(count('fault-steel-no-weight.ifc', type), type).toBe(count('steel-hall.ifc', type))
  })
})
