import { describe, expect, it } from 'vitest'
import { castHulls, castTriangles, HULL, writeHull } from './building-hulls'

/** A block standing at 45 degrees: corners on the axes, 10 from (cx, 0), 5 high. */
const block = (cx: number): number[] => [
  cx + 10, 0, 0, cx, 10, 0, cx - 10, 0, 0, cx, -10, 5,
]
const down = (x: number, y: number) => ({ x, y, z: 100, dx: 0, dy: 0, dz: -2 })

describe('building hulls', () => {
  const pos = new Float32Array([...block(0), ...block(200)])
  const hulls = new Float32Array(2 * HULL)
  writeHull(pos, 0, 4, hulls, 0)
  writeHull(pos, 4, 8, hulls, HULL)

  it('meets the roof, and not the empty corner of the box around it', () => {
    expect(castHulls(hulls, down(3, 3))).toBeCloseTo(47.5)
    expect(castHulls(hulls, down(203, -3))).toBeCloseTo(47.5)
    expect(castHulls(hulls, down(8, 8))).toBe(Infinity)
  })

  it('gives the nearest, and not the one the camera is in', () => {
    const along = { x: -50, y: 0, z: 2, dx: 1, dy: 0, dz: 0 }
    expect(castHulls(hulls, along)).toBeCloseTo(40)
    expect(castHulls(hulls, along, 30)).toBe(Infinity)
    expect(castHulls(hulls, { ...along, x: 0 })).toBeCloseTo(190)
  })

  it('meets a triangle from either side, indexed or not', () => {
    const tri = new Float32Array([0, 0, 5, 10, 0, 5, 0, 10, 5])
    expect(castTriangles(tri, 0, 3, down(2, 2))).toBeCloseTo(47.5)
    expect(castTriangles(tri, 0, 3, { ...down(2, 2), z: 0, dz: 1 })).toBeCloseTo(5)
    expect(castTriangles(tri, 0, 3, down(8, 8))).toBe(Infinity)
    expect(castTriangles(tri, 0, 3, down(2, 2), Infinity, [2, 1, 0])).toBeCloseTo(47.5)
  })
})
