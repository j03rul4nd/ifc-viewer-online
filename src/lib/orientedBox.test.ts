import { describe, it, expect } from 'vitest'
import { uprightObb, obbEdgeSegments, padObb, samplePositions, convexHull2D } from './orientedBox'

function boxPts(cx: number, cz: number, w: number, d: number, ang: number, y0 = 0, y1 = 3): number[] {
  const out: number[] = []
  const c = Math.cos(ang), s = Math.sin(ang)
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) for (const y of [y0, y1]) {
    const u = a * w / 2, v = b * d / 2
    out.push(cx + u * c - v * s, y, cz + u * s + v * c)
  }
  return out
}
const area = (o: NonNullable<ReturnType<typeof uprightObb>>) => {
  const [p0, p1, , p3] = o.corners
  return Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) * Math.hypot(p3[0] - p0[0], p3[1] - p0[1])
}

describe('uprightObb', () => {
  it('axis-aligned rectangle equals the AABB', () => {
    const o = uprightObb(boxPts(2, 5, 4, 0.3, 0))!
    expect(o.angle).toBe(0)
    expect(o.corners).toEqual([[0, 4.85], [4, 4.85], [4, 5.15], [0, 5.15]])
    expect(o.minY).toBe(0); expect(o.maxY).toBe(3)
  })
  it('30° rotated wall gives a tight box at that angle', () => {
    const o = uprightObb(boxPts(10, -3, 5, 0.25, Math.PI / 6))!
    expect(area(o)).toBeCloseTo(5 * 0.25, 6)
    const deg = (o.angle * 180) / Math.PI
    expect(Math.min(Math.abs(deg - 30), Math.abs(deg - 60))).toBeLessThan(1e-6)
    // AABB of the same points is much bigger
    expect(area(o)).toBeLessThan(0.2 * (5 * Math.cos(Math.PI / 6) + 0.25 * 0.5) * (5 * 0.5 + 0.25 * Math.cos(Math.PI / 6)))
  })
  it('collinear points fall back to a flat axis box', () => {
    const o = uprightObb([0, 0, 0, 1, 1, 1, 2, 2, 2])!
    expect(o.corners).toEqual([[0, 0], [2, 0], [2, 2], [0, 2]])
    expect(convexHull2D([0, 0, 1, 1, 2, 2]).length).toBe(2)
  })
  it('single point and empty', () => {
    const o = uprightObb([1, 2, 3])!
    expect(o.corners.every((c) => c[0] === 1 && c[1] === 3)).toBe(true)
    expect(o.minY).toBe(2)
    expect(uprightObb([])).toBeNull()
  })
  it('padding and edges', () => {
    const o = padObb(uprightObb(boxPts(0, 0, 2, 2, 0))!, 0.05)
    expect(o.corners[0][0]).toBeCloseTo(-1.05); expect(o.maxY).toBeCloseTo(3.05)
    const p = padObb(uprightObb([1, 2, 3])!, 0.1)
    expect(p.corners[2][0]).toBeCloseTo(1.1)
    expect(obbEdgeSegments(o).length).toBe(72)
  })
  it('samples large inputs', () => {
    const big = new Float32Array(3 * 1000)
    expect(samplePositions(big, 100).length / 3).toBeLessThanOrEqual(100)
    expect(samplePositions(big, 5000)).toBe(big)
  })
})
