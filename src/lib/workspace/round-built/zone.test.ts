import { expect, it } from 'vitest'
import type { SnapElement } from '../../compare/types'
import { floorsOf } from './pieces'
import { zoned } from './zone'

/** `x`, `y`: its corner on the plan, as somebody who looks at it says it; a box of `w` by `l`. */
const el = (expressId: number, x: number, y: number, w: number, l: number, o: Partial<SnapElement> = {}): SnapElement => ({ expressId, ifcClass: 'IFCWALL', globalId: `g${expressId}`, name: '', storey: 'Baja', attributes: {}, psets: {}, geo: { h: '', c: [0, 0, 0], m: [x, 0, -(y + l)], s: [w, 3, l] }, ...o }) as unknown as SnapElement
const ring = [0, 0, 10, 0, 10, 5, 0, 5], its = (l: SnapElement[], move: Parameters<typeof zoned>[4] = null) => { const s = { elements: l }, z = zoned(floorsOf(s as never), s, ring, (f) => f === 'Baja', move); return { g: z.floors.flatMap((f) => f.pieces.map((p) => p.g)).sort(), blind: z.blind } }

it('of its floor, the ones with their middle inside, each in one zone', () => {
  expect(its([el(1, 1, 1, 4, 0.2), el(2, 9, 1, 4, 0.2), el(3, 7, 1, 4, 0.2), el(4, 1, 6, 1, 1), el(5, 1, 1, 1, 1, { storey: 'Primera' }), el(6, 1, 1, 1, 1, { storey: '' as never })])).toEqual({ g: ['g1', 'g3'], blind: 0 })
})
it('a stair is where all its flights are together, and one that has no place is said', () => {
  const part = { partOf: [{ relation: 'IFCRELAGGREGATES', parentExpressId: 1 }] } as unknown as Partial<SnapElement>
  expect(its([el(1, 0, 0, 0, 0, { ifcClass: 'IFCSTAIR', geo: null }), el(2, 6, 1, 2, 1, { ...part, ifcClass: 'IFCSTAIRFLIGHT' }), el(3, 8, 1, 5, 1, { ...part, ifcClass: 'IFCSTAIRFLIGHT' }), el(4, 0, 0, 0, 0, { geo: null })])).toEqual({ g: ['g1'], blind: 1 })
})
it('in a model that was put in its place, by its place', () => {
  const move = { dx: 100, dy: 0, dz: 0, turnDeg: 0, pivot: [0, 0] as [number, number] }
  expect(its([el(1, 1, 1, 1, 1), el(2, -99, 1, 1, 1)], move)).toEqual({ g: ['g2'], blind: 0 })
})
