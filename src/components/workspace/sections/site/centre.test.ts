import { expect, it } from 'vitest'
import { placed, type Placing } from '../../../../lib/evidence/fit'
import { centreOf } from './Fits'

it('turning and moving is turning around one point, and that point stays', () => {
  for (const p of [{ dx: 9.616, dy: -13.494, dz: 0, turnDeg: 12, pivot: [40, 60] }, { dx: 1, dy: 0, dz: 2, turnDeg: 90, pivot: [0, 0] }, { dx: -4, dy: 7, dz: 0, turnDeg: -33, pivot: [5, 1] }] as Placing[]) { const c = centreOf(p)!, [x, y] = placed(p, c.x, c.y); expect(x).toBeCloseTo(c.x, 6); expect(y).toBeCloseTo(c.y, 6) }
  // A plain turn around the zero of the file, told around somewhere else.
  const a = Math.PI / 15, px = 40, py = 60, c = centreOf({ turnDeg: 12, pivot: [px, py], dx: Math.cos(a) * px - Math.sin(a) * py - px, dy: Math.sin(a) * px + Math.cos(a) * py - py, dz: 0 }); expect(c).toEqual({ x: 0, y: 0 })
  expect(centreOf({ dx: 3, dy: 0, dz: 0, turnDeg: 0, pivot: [0, 0] })).toBeNull()
})
