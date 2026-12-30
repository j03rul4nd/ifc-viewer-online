import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { ModelSnapshot, SnapElement } from '../types'
import { inOrder, isSame, pairOf, storyOf, sumsOf } from './chain'
import { byLikeness, likeness } from './near'
import { firstLook, shareOf, skim } from './skim'
import type { Version } from './version'

const id = (n: number): string => `0000000000000000000${String(n).padStart(3, '0')}`
const bytes = (s: string): Uint8Array => new TextEncoder().encode(s)
const row = (n: number, cls = 'IFCWALL'): string => `#${n + 10}=${cls}('${id(n)}',#2,'W ${n}',$,$,#5,#6,$);\n`

describe('the first look', () => {
  it('counts elements by their identifier, and not what is not one', () => {
    const a = skim(bytes([1, 2, 3, 4].map((n) => row(n)).join('') + `#90=IFCRELAGGREGATES('${id(90)}',#2,$,$,#1,(#2));\n#91=IFCWALLTYPE('${id(91)}',#2,'t');\n#92 = IFCDOOR ( '${id(92)}',#2,'d');\n#93=IFCPROPERTYSINGLEVALUE('${id(93)}',$,$,$);`))
    expect([...a.ids.values()].sort()).toEqual(['IFCDOOR', 'IFCWALL', 'IFCWALL', 'IFCWALL', 'IFCWALL'])
    const b = skim(bytes([1, 2, 3, 5, 6].map((n) => row(n)).join('')))
    expect(firstLook(a, b)).toEqual({ added: 2, removed: 2, both: 3, before: 5, after: 5 })
  })
  it('says nothing when the identifiers do not last', () => {
    expect(firstLook(skim(bytes([1, 2, 3].map((n) => row(n)).join(''))), skim(bytes([3, 5, 6].map((n) => row(n)).join(''))))).toBeNull()
    expect(firstLook(skim(bytes('')), skim(bytes(row(1))))).toBeNull()
  })
  it('share is of the smaller one', () => expect(shareOf(new Set(['a', 'b']), new Set(['a', 'c', 'd']))).toBe(0.5))
  const dir = './local-fixtures/modelos/CASA-IVO-ZZ-XX-M3-A-0001-'
  it.skipIf(!existsSync(`${dir}P01.ifc`))('agrees with the pair of real models', () => {
    const [a, b] = ['P01', 'P02'].map((v) => skim(new Uint8Array(readFileSync(`${dir}${v}.ifc`))))
    const f = firstLook(a, b)!
    // The same that the whole comparison says of them.
    expect(f).toMatchObject({ added: 0, removed: 3 })
    expect(firstLook(a, a)).toMatchObject({ added: 0, removed: 0 })
  })
})

const el = (n: number, o: Partial<SnapElement> = {}): SnapElement => ({ expressId: n, globalId: id(n), ifcClass: 'IFCWALL', name: `W ${n}`, attributes: {}, psets: {}, geo: { h: `h${n}`, c: [n, 0, 0], s: [4, 0.2, 3], v: 2.4, m: [n * 5, 0, 0] }, ...o } as unknown as SnapElement)
const snap = (elements: SnapElement[]): ModelSnapshot => ({ id: 's', fileName: 'm.ifc', schema: 'IFC4', projectGid: 'g', capturedAt: 0, sourceBytes: 1, geometry: true, unreadable: 0, elements, unit: 1 })
const many = [...Array(10)].map((_, i) => el(i + 1)), but = (...out: number[]): SnapElement[] => many.filter((e) => !out.includes(e.expressId))

describe('a chain', () => {
  const v1 = snap(but(9)), v2 = snap(many), v3 = snap(many.map((e) => (e.expressId === 9 ? { ...e, name: 'other' } : e))), v4 = snap(but(9))
  const pairs = [pairOf(v1, v2), pairOf(v2, v3), pairOf(v3, v4)]
  it('sums what changed in each step', () => {
    expect(pairs.map((p) => sumsOf(p.model))).toEqual([{ added: 1, removed: 0, changed: 0 }, { added: 0, removed: 0, changed: 1 }, { added: 0, removed: 1, changed: 0 }])
    expect(isSame(pairOf(v1, v1).model)).toBe(true)
  })
  it('tells in which version an element came, changed and went, from wherever it is picked', () => {
    const want = ['absent', 'appeared', 'changed', 'gone']
    expect(storyOf(pairs, { version: 1, id: id(9) }).map((s) => s.at)).toEqual(want)
    expect(storyOf(pairs, { version: 2, id: id(9) }).map((s) => s.at)).toEqual(want)
    expect(storyOf(pairs, { version: 0, id: id(3) }).map((s) => s.at)).toEqual(['same', 'same', 'same', 'same'])
  })
  it('does not guess past a step that was not compared', () => {
    expect(storyOf([pairs[0], null, pairs[2]], { version: 1, id: id(9) }).map((s) => s.at)).toEqual(['absent', 'appeared', 'unknown', 'unknown'])
  })
  it('never says that nothing changed when something was left out', () => {
    expect(isSame(pairOf(snap(many.map((e) => ({ ...e, geo: null }))), snap(many.map((e) => ({ ...e, geo: null })))).model)).toBe(false)
    const other = pairOf(snap(many), snap(many.map((e, i) => ({ ...e, globalId: `1${id(i).slice(1)}`, name: `Z${i}`, geo: { ...e.geo!, h: `z${i}`, m: [i * 99, 7, 7], s: [1, 1, 9] } } as SnapElement))))
    expect(isSame(other.model)).toBe(false)
  })
})

const v = (o: Partial<Version>): Version => ({ key: o.fileName ?? 'k', name: 'n', fileName: 'a.ifc', size: 1, bytes: async () => null, ...o })
describe('the order and the most alike', () => {
  it('goes by what the file says of its date, and the versions of a chain by the chain', () => {
    const look = (made: string) => ({ skim: skim(bytes('')), gid: null, made })
    const a = v({ key: 'a' }), b = v({ key: 'b' })
    expect(inOrder([a, b], new Map([['a', look('2026-03-01T10:00:00')], ['b', look('2026-02-01T10:00:00')]])).map((x) => x.key)).toEqual(['b', 'a'])
    expect(inOrder([a, b], new Map()).map((x) => x.key)).toEqual(['a', 'b'])
    const n = v({ key: 'n', fileName: 'CASA-0001-P10.ifc' }), m = v({ key: 'm', fileName: 'casa-0001-P2.ifc' })
    expect(inOrder([n, m], new Map()).map((q) => q.key)).toEqual(['m', 'n'])
    const of = (d: string) => ({ projectId: 'p', deliveryId: d, stream: 'S' }), x = v({ key: 'x', of: of('x') }), y = v({ key: 'y', of: of('y') })
    expect(inOrder([x, y], new Map([['x', look('2026-01-01T10:00:00')], ['y', look('2026-02-01T10:00:00')]]), (q) => (q.key === 'y' ? 0 : 1)).map((q) => q.key)).toEqual(['y', 'x'])
  })
  it('puts the same chain first and never ticks one with nothing in common', () => {
    const base = v({ key: 'base', fileName: 'Casa_v3.ifc' }), ids = new Set([id(1), id(2), id(3)])
    const list = [
      { v: v({ key: 'other', fileName: 'Puente.ifc', at: '2026-05-01' }), about: { ids: new Set([id(7), id(8)]) } },
      { v: v({ key: 'old', fileName: 'Casa_v1.ifc', at: '2026-01-01' }), about: { ids } },
      { v: v({ key: 'new', fileName: 'Casa_v2.ifc', at: '2026-02-01' }), about: { ids } },
      { v: v({ key: 'name', fileName: 'Casa_v9.ifc', at: '2026-09-01' }), about: { ids: new Set([id(7)]) } },
    ]
    const r = byLikeness(base, { ids }, list)
    expect(r.map((x) => [x.v.key, x.sure])).toEqual([['new', true], ['old', true], ['name', false], ['other', false]])
    expect(likeness(base, { gid: 'g' }, v({ fileName: 'zz.ifc' }), { gid: 'g' })).toBe(0.4)
  })
})
