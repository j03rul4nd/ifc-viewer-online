import { expect, it } from 'vitest'
import type { SnapElement } from '../compare/types'
import { byClass, contentsOf, type HeldModel } from './contents'

/** A box by its middle on the plan, its bottom and its sides: x to the right, y up the plan. */
const el = (g: string, c: string, [x, y, z]: number[], [w, l, h]: number[], o: Partial<SnapElement> = {}): SnapElement => ({ expressId: 1, globalId: g, ifcClass: c, name: g, geo: { h: '', c: [0, 0, 0], s: [w, h, l], m: [x - w / 2, z, -y - l / 2] }, ...o }) as unknown as SnapElement
const room = [0, 0, 4, 0, 4, 3, 0, 3], storeys = [{ name: 'P0', z: 0 }, { name: 'P1', z: 3 }]
const at = (elements: SnapElement[], o: Partial<HeldModel> = {}) => contentsOf(room, 0, 3, [{ d: 'M', elements, move: null, storeys, ...o }])
const said = (elements: SnapElement[], o?: Partial<HeldModel>) => at(elements, o).flatMap((m) => m.things.map((t) => [t.g, t.pass ? 'pass' : t.edge ? 'edge' : 'in', ...(t.says ? [t.says] : [])].join(' ')))

it('what has its middle inside is in it; what is on the line may be of the other side; the next room is not', () => {
  expect(said([el('lamp', 'IFCLIGHTFIXTURE', [2, 1, 2.5], [0.3, 0.3, 0.1]), el('socket', 'IFCOUTLET', [-0.04, 1, 0.3], [0.05, 0.08, 0.08]), el('other', 'IFCOUTLET', [-0.3, 1, 0.3], [0.05, 0.08, 0.08]), el('above', 'IFCLIGHTFIXTURE', [2, 1, 5.5], [0.3, 0.3, 0.1])])).toEqual(['lamp in', 'socket edge'])
})
it('a pipe that crosses it only goes through; one along the wall outside does not', () => {
  expect(said([el('long', 'IFCPIPESEGMENT', [6, 1, 2.6], [10, 0.1, 0.1]), el('beside', 'IFCPIPESEGMENT', [6, 3.4, 2.6], [10, 0.1, 0.1]), el('riser', 'IFCPIPESEGMENT', [1, 1, 0], [0.1, 0.1, 9])])).toEqual(['long pass', 'riser pass'])
})
it('walls, slabs, doors and rooms are not things in it', () => {
  expect(at(['IFCWALLSTANDARDCASE', 'IFCSLAB', 'IFCDOOR', 'IFCSPACE', 'IFCOPENINGELEMENT', 'IFCPROVISIONFORVOID', 'IFCBUILDING', 'IFCBUILDINGELEMENTPART'].map((c) => el(c, c, [2, 1, 0], [1, 1, 1])))).toEqual([])
  expect(said([el('proxy', 'IFCBUILDINGELEMENTPROXY', [2, 1, 0], [1, 1, 1])])).toEqual(['proxy in'])
})
it('the storey of its file is not trusted, and it is said', () => {
  expect(said([el('a', 'IFCVALVE', [2, 1, 1], [0.1, 0.1, 0.1], { storey: 'P1' }), el('b', 'IFCVALVE', [2, 1, 1], [0.1, 0.1, 0.1], { storey: 'P0' }), el('c', 'IFCVALVE', [2, 1, 1], [0.1, 0.1, 0.1], { storey: 'Kitchen' })])).toEqual(['a in P1', 'b in', 'c in'])
  // Two storeys of the file with one name: nobody knows which.
  expect(said([el('a', 'IFCVALVE', [2, 1, 1], [0.1, 0.1, 0.1], { storey: 'P1' })], { storeys: [...storeys, { name: 'P1', z: 6 }] })).toEqual(['a in'])
})
it('a model that was put in its place is counted where it is now', () => {
  const lamp = [el('lamp', 'IFCLIGHTFIXTURE', [12, 1, 5.5], [0.3, 0.3, 0.1])], move = { dx: -10, dy: 0, dz: -3, turnDeg: 0, pivot: [0, 0] as [number, number] }
  expect(said(lamp)).toEqual([]); expect(said(lamp, { move })).toEqual(['lamp in'])
  // A quarter turn: along x it goes along y.
  expect(said([el('duct', 'IFCDUCTSEGMENT', [2, 2, 1], [8, 0.2, 0.2])], { move: { dx: 0, dy: -4, dz: 0, turnDeg: 90, pivot: [2, 2] } })).toEqual(['duct pass'])
})
it('kept without boxes, nobody knows', () => {
  expect(at([{ ...el('a', 'IFCVALVE', [2, 1, 1], [1, 1, 1]), geo: null } as SnapElement])).toEqual([{ d: 'M', things: [], old: true }])
})
it('by class, the most first, and what only passes after', () => {
  expect(byClass([{ g: '1', c: 'A', n: '' }, { g: '2', c: 'B', n: '' }, { g: '3', c: 'B', n: '' }, { g: '4', c: 'B', n: '', pass: true }]).map((x) => [x.c, x.pass, x.list.length])).toEqual([['B', false, 2], ['A', false, 1], ['B', true, 1]])
})
