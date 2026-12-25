import { describe, expect, it } from 'vitest'
import { faceTriangles, plainRing, ringAreaM2, roofForm, type RoofForm, type RoofFormShape } from './roof-form'
import { roofSoup } from './roof-build'
import type { P2 } from './building-soup'

const R = (...c: Array<[number, number]>): P2[] => c.map(([x, y]) => ({ x, y }))
const OUTLINES: Record<string, P2[]> = {
  box: R([0, 0], [12, 0], [12, 8], [0, 8]),
  terrace: R([0, 0], [5.2, 0.1], [5.1, 9.9], [-0.1, 9.8]),
  L: R([0, 0], [14, 0], [14, 6], [6, 6], [6, 13], [0, 13]),
  T: R([0, 0], [18, 0], [18, 7], [12, 7], [12, 15], [6, 15], [6, 7], [0, 7]),
  U: R([0, 0], [16, 0], [16, 12], [11, 12], [11, 5], [5, 5], [5, 12], [0, 12]),
  trapezium: R([0, 0], [11, 0], [9, 7], [1, 8]),
  triangle: R([0, 0], [10, 0], [4, 7]),
  returnWing: R([0, 0], [6, 0], [6, 8], [3.4, 8], [3.4, 13], [0, 13]),
  turret: R([0, 0], [10, 0], [12, 1.5], [12, 3.5], [10, 5], [10, 12], [0, 12]),
  bent: R([0, 0], [9, -2], [18, 0], [17, 7], [9, 5], [1, 7]),
}
const SHAPES: RoofFormShape[] = ['hipped', 'gabled', 'half-hipped', 'gambrel', 'mansard', 'truncated', 'barrel', 'skillion', 'saltbox']

/** Plan area of the faces, each triangle seen from above. */
function covered(f: RoofForm): number {
  let sum = 0
  for (const face of f.faces) for (const [a, b, c] of faceTriangles(face.p)) {
    const [p, q, r] = [face.p[a], face.p[b], face.p[c]], s = ((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])) / 2
    expect(s).toBeGreaterThan(-1e-3)
    sum += s
  }
  return sum
}

describe('a pitched roof over any outline', () => {
  for (const [name, ring] of Object.entries(OUTLINES)) for (const shape of SHAPES) {
    it(`${shape} over ${name} covers it whole and once`, () => {
      const f = roofForm({ ring, shape })
      expect(f).not.toBeNull()
      expect(Math.abs(covered(f!) - ringAreaM2(plainRing(ring)))).toBeLessThan(0.3)
      for (const p of f!.faces.flatMap((q) => q.p)) { expect(p[2]).toBeGreaterThanOrEqual(-1e-6); expect(p[2]).toBeLessThanOrEqual(1 + 1e-6) }
      expect(Math.max(...f!.faces.flatMap((q) => q.p.map((v) => v[2])))).toBeCloseTo(1, 3)
    })
  }

  it('puts gables on the ends of a box and on the three ends of a T', () => {
    expect(roofForm({ ring: OUTLINES.box, shape: 'gabled' })!.gables.map(Boolean)).toEqual([false, true, false, true])
    expect(roofForm({ ring: OUTLINES.T, shape: 'gabled' })!.gables.filter(Boolean).length).toBe(3)
  })
  it('lets a terraced house drain to the street and the garden, not to its neighbours', () => {
    const party = (a: P2, b: P2): boolean => Math.abs(a.x - b.x) < 1
    expect(roofForm({ ring: OUTLINES.terrace, shape: 'gabled', party })!.gables.map(Boolean)).toEqual([false, true, false, true])
    expect(roofForm({ ring: OUTLINES.terrace, shape: 'gabled', party, ridge: { x: 0, y: 1 } })!.gables.map(Boolean)).toEqual([true, false, true, false])
  })
  it('gives up on an outline it cannot roof instead of leaving a hole', () => {
    expect(roofForm({ ring: R([0, 0], [10, 10], [10, 0], [0, 10]), shape: 'hipped' })).toBeNull()
    expect(roofForm({ ring: R([0, 0], [1, 0], [1, 1]), shape: 'hipped' })).toBeNull()
  })
  it('keeps a corner that stands beside its own twin', () => {
    // As surveyed: the ring closes 8 cm from where it began.
    const ring: P2[] = [{ x: -0.07, y: 0.04 }, { x: -2.2, y: -3.58 }, { x: 5.26, y: -7.96 }, { x: 7.38, y: -4.32 }, { x: 0, y: 0 }]
    expect(plainRing(ring)).toHaveLength(4)
    const f = roofForm({ ring, shape: 'gabled' })!
    expect(f.faces.reduce((s, q) => s + ringAreaM2(q.p.map(([x, y]) => ({ x, y }))), 0)).toBeCloseTo(ringAreaM2(ring), 0)
  })

  it('stays inside its outline and its eaves, with every trim on', () => {
    for (const ring of Object.values(OUTLINES)) for (const shape of SHAPES) {
      const f = roofForm({ ring, shape })!
      const s = roofSoup(f, {
        eaveM: 6, riseM: 3, roof: [1, 0, 0], wall: [0, 1, 0], board: [0, 0, 1], under: [0, 0, 1], overhangM: 0.5, rakeM: 0.3, thickM: 0.2,
        party: f.ring.map((_, i) => i === 1), upstandM: 0.3, trims: true, ridge: [1, 1, 0],
      })
      // One look at the extremes: an expect per corner takes seconds.
      const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]
      s.pos.forEach((v, i) => { lo[i % 3] = Math.min(lo[i % 3], v); hi[i % 3] = Math.max(hi[i % 3], v) })
      const xs = ring.map((p) => p.x), ys = ring.map((p) => p.y)
      expect(lo[0]).toBeGreaterThan(Math.min(...xs) - 1.3); expect(hi[0]).toBeLessThan(Math.max(...xs) + 1.3)
      expect(lo[1]).toBeGreaterThan(Math.min(...ys) - 1.3); expect(hi[1]).toBeLessThan(Math.max(...ys) + 1.3)
      expect(lo[2]).toBeGreaterThan(4.5); expect(hi[2]).toBeLessThan(9.6)
      expect(s.pos.every(Number.isFinite)).toBe(true)
    }
  })
})
