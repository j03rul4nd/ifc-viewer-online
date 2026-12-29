import { expect, it } from 'vitest'
import { carried } from './PlaceIt'

it('a drawing goes to the map with the plan: the same point, by both ways', () => {
  const on = (p: { scale: number; rotation: number; x: number; y: number }, x: number, y: number): [number, number] => { const c = Math.cos(p.rotation) * p.scale, n = Math.sin(p.rotation) * p.scale; return [c * x - n * y + p.x, n * x + c * y + p.y] }
  const sheet = { scale: 40, rotation: 0.3, x: 12, y: -7 }, by = { scale: 1.002, rotation: -1.1, x: 500, y: 900 }, about = { x: 5, y: 6 }
  const [x, y] = on(sheet, 0.25, -0.6), want = on(by, x - about.x, y - about.y), got = on(carried(sheet, by, about), 0.25, -0.6)
  expect(got[0]).toBeCloseTo(want[0], 9); expect(got[1]).toBeCloseTo(want[1], 9)
})
