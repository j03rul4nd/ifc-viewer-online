// @vitest-environment node
// What the current version changed and an option does not have, one thing at a
// time over the same small building.
import { describe, expect, it } from 'vitest'
import type { ModelSnapshot, SnapElement } from '../../compare/types'
import { lacksNothing, lacksOf, type Lacks } from './lacks'

const el = (g: string, o: Partial<SnapElement> & { x?: number; long?: number } = {}): SnapElement => {
  const { x = Number(g.slice(1)) * 10, long = 4, ...rest } = o
  return { expressId: Number(g.slice(1)), globalId: g, ifcClass: 'IFCWALL', name: `Wall ${g}`, attributes: {}, psets: {}, materials: [], classifications: [], partOf: [], storey: 'L1', geo: { h: `${x}|${long}`, c: [x, 0, 0], m: [x, 0, 0], s: [long, 3, 0.3], v: long * 0.9 }, ...rest } as unknown as SnapElement
}
const model = (els: SnapElement[], more: Partial<ModelSnapshot> = {}): ModelSnapshot => ({ id: 'x', fileName: 'a.ifc', createdAt: 0, geometry: true, elements: els, unreadable: 0, ...more }) as unknown as ModelSnapshot
const W = Array.from({ length: 12 }, (_, i) => `w${i + 1}`), base = (): SnapElement[] => W.map((g) => el(g))
/** The building with some of it changed (another length), taken out or added. */
const but = (o: Record<string, number | null>): ModelSnapshot => model([...base().flatMap((e) => (e.globalId! in o ? (o[e.globalId!] === null ? [] : [el(e.globalId!, { long: o[e.globalId!]! })]) : [e])), ...Object.entries(o).flatMap(([g, long]) => (W.includes(g) || long === null ? [] : [el(g, { long })]))])
const of = (current: ModelSnapshot, option: ModelSnapshot): Lacks => lacksOf({ origin: model(base()), current, option })
const said = (l: Lacks): string[] => (l.known ? l.pieces.map((p) => `${p.did} ${p.el.g} ${p.option}`).sort() : [`not known: ${l.why} ${l.of}`])

describe('what an option does not have', () => {
  it('changed, added and removed in the current version, and the option as it was', () => {
    const l = of(but({ w1: 6, w2: null, w20: 4 }), but({ w9: 7 }))
    expect(said(l)).toEqual(['added w20 lacks', 'changed w1 lacks', 'removed w2 lacks'])
    expect(l).toMatchObject({ known: true, counts: { lacks: 3, differs: 0, gone: 0, unknown: 0 }, has: 0 })
    expect(lacksNothing(l)).toBe(false)
  })
  it('what the option has too is not missing', () => {
    const l = of(but({ w1: 6, w2: null, w20: 4 }), but({ w1: 6, w2: null, w20: 4, w9: 7 }))
    expect([said(l), l.known && l.has, lacksNothing(l)]).toEqual([[], 3, true])
  })
  it('changed in the two, each one in its way; and taken out of the option', () => {
    expect(said(of(but({ w1: 6, w3: 6 }), but({ w1: 8, w3: null })))).toEqual(['changed w1 differs', 'changed w3 gone'])
  })
  it('only the option changed something: nothing is missing', () => { expect(lacksNothing(of(but({}), but({ w1: 6, w2: null })))).toBe(true) })
  it('the whole building was moved, and the option was not', () => {
    const away = model(W.map((g) => el(g, { x: Number(g.slice(1)) * 10 + 500 })))
    const l = of(away, but({})); expect(l).toMatchObject({ known: true, moved: true }); expect(lacksNothing(l)).toBe(false)
    expect(of(away, away)).not.toHaveProperty('moved')
  })
})

describe('what cannot be known is never "nothing is missing"', () => {
  it('a model that is not kept', () => {
    const m = but({})
    expect([[null, m, m], [m, null, m], [m, m, null]].map(([origin, current, option]) => said(lacksOf({ origin, current, option })))).toEqual([['not known: no-model origin'], ['not known: no-model current'], ['not known: no-model option']])
  })
  it('new identifiers', () => {
    const again = model(W.map((g, i) => ({ ...el(g), globalId: `n${i}` })))
    expect([said(of(again, but({}))), said(of(but({}), again))]).toEqual([['not known: new-ids current'], ['not known: new-ids option']])
  })
  it('another building', () => {
    const other = model(Array.from({ length: 12 }, (_, i) => ({ ...el(`w${i + 100}`), globalId: `z${i}`, name: `Beam ${i}`, ifcClass: 'IFCBEAM' })))
    expect(said(of(other, but({})))).toEqual(['not known: other-model current'])
  })
  it('two pieces with one identifier: of that one nobody can tell', () => {
    const twice = model([...base(), { ...el('w1', { x: 900 }), expressId: 99 }])
    const l = of(but({ w1: 6 }), twice); expect(said(l)).toEqual(['changed w1 unknown']); expect(lacksNothing(l)).toBe(false)
  })
})
