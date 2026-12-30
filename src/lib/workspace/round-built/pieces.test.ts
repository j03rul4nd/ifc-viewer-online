import { expect, it } from 'vitest'
import type { ModelSnapshot, SnapElement } from '../../compare/types'
import { floorsOf, tallyOf } from './pieces'

const el = (expressId: number, ifcClass: string, z: number, o: Partial<SnapElement> = {}): SnapElement => ({ expressId, ifcClass, globalId: `g${expressId}`, name: `n${expressId}`, storey: 'Baja', attributes: {}, psets: {}, geo: { h: '', c: [0, z, 0] }, ...o }) as unknown as SnapElement
const of = (l: SnapElement[]): ModelSnapshot => ({ elements: l }) as unknown as ModelSnapshot
const part = (n: number) => ({ partOf: [{ relation: 'IFCRELAGGREGATES', parentExpressId: n }] }) as unknown as Partial<SnapElement>

it('from the lowest storey, only what is built, and a stair with its flights is one', () => {
  const f = floorsOf(of([el(1, 'IFCWALLSTANDARDCASE', 3.2, { storey: 'Primera' }), el(2, 'IFCWALL', 0), el(3, 'IFCWALLSTANDARDCASE', 0), el(4, 'IFCSPACE', 0), el(5, 'IFCOPENINGELEMENT', 0), el(6, 'IFCSTAIR', 0, { geo: null }), el(7, 'IFCSTAIRFLIGHT', 0, part(6)), el(8, 'IFCRAILING', 0, part(6)), el(9, 'IFCDOOR', 0, { storey: null }), el(10, 'IFCGRID', 0), el(11, 'IFCBUILDINGSTOREY', 0)]))
  expect(f.map((x) => [x.name, x.pieces.length])).toEqual([['Baja', 3], ['Primera', 1], ['', 1]])
  expect(f[0].kinds.map((k) => [k.c, k.pieces.length])).toEqual([['IFCWALL', 2], ['IFCSTAIR', 1]]); expect(f[0].kinds[1].pieces[0].ids).toEqual(['g6', 'g7', 'g8'])
})
it('two pieces with one identifier cannot be told apart: they are not offered', () => {
  expect(floorsOf(of([el(1, 'IFCWALL', 0, { globalId: 'x' }), el(2, 'IFCWALL', 0, { globalId: 'x' }), el(3, 'IFCWALL', 0)]))[0].pieces.map((p) => p.g)).toEqual(['g3'])
})
it('nobody has said is not the same as not built', () => {
  const p = floorsOf(of([el(1, 'IFCWALL', 0), el(2, 'IFCWALL', 0), el(3, 'IFCWALL', 0)]))[0].pieces
  expect(tallyOf(p, new Map([['g1', { state: 'done' }], ['g2', { state: 'none' }]]) as never)).toEqual({ done: 1, part: 0, none: 1, unsaid: 1 })
})
