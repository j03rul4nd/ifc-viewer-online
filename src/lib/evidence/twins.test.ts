import { expect, it } from 'vitest'
import { twinsOf, type Post } from './twins'

const post = (x: number, y: number, o: Partial<Post> = {}): Post => ({ k: 'column', x, y, z: 1.5, l: 0.4, w: 0.4, h: 3, a: 0, g: `${x}|${y}`, ...o })
const grid = [0, 5, 10].flatMap((x) => [0, 6].map((y) => post(x, y)))
const said = (a: Post[], b: Post[]) => { const t = twinsOf(a, b); return t && [t.same, t.apart.map((p) => `${p.a.g} ${Math.round(p.by * 1000)} ${Math.round(p.dx * 1000)},${Math.round(p.dy * 1000)}`), t.onlyA.map((p) => p.g), t.onlyB.map((p) => p.g)] }

it('the same ones, one that moved, and one that only a model has', () => {
  expect(said(grid, grid)).toEqual([6, [], [], []])
  expect(said(grid, grid.map((p, i) => (i === 3 ? { ...p, x: p.x + 0.04 } : p)))).toEqual([5, ['5|6 40 40,0'], [], []])
  expect(said(grid.filter((_, i) => i !== 2), [...grid, post(8, 3)])).toEqual([5, [], [], ['5|0', '8|3']])
})
it('the lined column holds the bare one, also off its middle; out of it, it is said by how much', () => {
  const lined = grid.map((p) => ({ ...p, l: 0.6, w: 0.5 }))
  expect(said(lined, grid.map((p) => ({ ...p, x: p.x + 0.09 })))).toEqual([6, [], [], []])
  expect(said(lined, grid.map((p, i) => (i ? p : { ...p, x: p.x + 0.15 })))).toEqual([5, ['0|0 50 150,0'], [], []])
})
it('turned columns are compared as they are turned', () => {
  const slim = grid.map((p) => ({ ...p, l: 0.8, w: 0.2, a: 30 }))
  expect(said(slim, slim)).toEqual([6, [], [], []]); expect(said(slim, slim.map((p, i) => (i ? p : { ...p, a: 120 })))![0]).toBe(5)
})
it('one cuts them by storeys and the other does not', () => {
  const whole = grid.map((p) => ({ ...p, z: 3, h: 6 })), cut = grid.flatMap((p) => [p, { ...p, z: 4.5, g: `${p.g}^` }])
  expect(said(whole, cut)).toEqual([12, [], [], []]); expect(said(cut, whole)).toEqual([12, [], [], []])
  // Two at one height near a single one: the farther one is alone.
  expect(said([...grid, post(0.3, 0)], grid)).toEqual([6, [], ['0.3|0'], []])
})
it('what the other does not reach is not missing there', () => {
  expect(said([...grid, post(0, 0, { z: 10, g: 'attic' }), post(40, 0)], grid)).toEqual([6, [], [], []])
})
it('the mullions of a façade are as tall as a column, and are not columns', () => {
  const mullions = [1, 2, 3, 4, 5, 6].map((x) => post(x, 0, { g: undefined }))
  expect(said([...grid, ...mullions], grid)).toEqual([6, [], [], []]); expect(twinsOf(mullions, mullions)).toBeNull()
})
it('they do not draw the same thing: nothing is said', () => {
  expect(twinsOf(grid, grid.map((p) => ({ ...p, x: p.x + 2.4 })))).toBeNull(); expect(twinsOf(grid.slice(0, 3), grid)).toBeNull()
})
