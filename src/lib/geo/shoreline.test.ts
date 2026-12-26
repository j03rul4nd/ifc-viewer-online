import { describe, it, expect } from 'vitest'
import { shoreDistanceM, shoreEdges, shoreMap, shoreWall, type ShoreBody } from './shoreline'

const inside = (r: ReadonlyArray<{ x: number; y: number }>, x: number, y: number): boolean => {
  let c = false
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i].y > y) !== (r[j].y > y) && x < ((r[j].x - r[i].x) * (y - r[i].y)) / (r[j].y - r[i].y) + r[i].x) c = !c
  return c
}
const wet = (bodies: ShoreBody[]) => (x: number, y: number): boolean =>
  bodies.some((b) => inside(b.rings[0], x, y) && !b.rings.slice(1).some((h) => inside(h, x, y)))
/** A slanting river, 60 m wide, with an island in it. */
const river: ShoreBody = {
  levelM: 10, isSea: false, rings: [
    [{ x: -300, y: -40 }, { x: 300, y: 25 }, { x: 300, y: 85 }, { x: -300, y: 20 }],
    [{ x: -10, y: 15 }, { x: 10, y: 15 }, { x: 10, y: 35 }, { x: -10, y: 35 }],
  ],
}
/** To the southern bank, positive on land. */
const south = (x: number, y: number): number => { const k = 65 / 600; return -(y - (-7.5 + k * x)) / Math.hypot(1, k) }

describe('shoreline', () => {
  it('knows the mapped line to a few centimetres, wherever the texels fall', () => {
    const edges = shoreEdges([river], wet([river])), m = shoreMap([river], edges, { x: 0, y: 0 })!
    for (let x = -250; x < 250; x += 3.7) for (const d of [-2, -0.5, 0, 0.5, 2]) {
      const y = -7.5 + (65 / 600) * x - d
      expect(Math.abs(shoreDistanceM(m, x, y) - south(x, y))).toBeLessThan(0.12)
    }
    expect(shoreDistanceM(m, 0, 10)).toBeLessThan(-3.9)
    expect(shoreDistanceM(m, 0, 25)).toBeGreaterThan(3.9) // the island
    expect(shoreDistanceM(m, 0, -60)).toBeGreaterThan(3.9)
  })

  it('has no shore where two waters meet, nor where the sea was closed by the box', () => {
    const a: ShoreBody = { levelM: 0, isSea: true, rings: [[{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 60 }, { x: 0, y: 50 }]] }
    const b: ShoreBody = { levelM: 0, isSea: false, rings: [[{ x: 100, y: 0 }, { x: 160, y: 5 }, { x: 160, y: 55 }, { x: 100, y: 60 }]] }
    const edges = shoreEdges([a, b], wet([a, b]))
    expect(edges.some((e) => e.a.x === 100 && e.b.x === 100)).toBe(false)
    expect(edges.some((e) => e.a.y === 0 && e.b.y === 0 && e.a.x < 100 && e.b.x < 100)).toBe(false)
    expect(edges.some((e) => e.a.y > 49)).toBe(true)
    expect(shoreMap([a], [], { x: 0, y: 0 })).toBeNull()
  })

  it('keeps the ground going under the water where the sea was cut', () => {
    const sea: ShoreBody = { levelM: 0, isSea: true, rings: [[{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 60 }, { x: 0, y: 50 }]] }
    const m = shoreMap([sea], shoreEdges([sea], wet([sea])), { x: 0, y: 0 })!
    expect(shoreDistanceM(m, 1.5, 45)).toBeGreaterThan(0)
    expect(shoreDistanceM(m, 50, 46)).toBeLessThan(-3.9)
    expect(shoreDistanceM(m, 50, 54)).toBeLessThan(0)
  })

  it('closes the step with a wall that faces the water and ends at the ground', () => {
    const edges = shoreEdges([river], wet([river]))
    const top = (x: number): number => 13 + x * 0.002
    const w = shoreWall(edges, (x) => top(x))
    expect(w.positions.length).toBeGreaterThan(0)
    for (let i = 0; i < w.positions.length; i += 3) {
      const [x, y, z] = [w.positions[i], w.positions[i + 1], w.positions[i + 2]]
      expect(z < 10 || Math.abs(z - top(x)) < 0.12).toBe(true)
    }
    // Each triangle faces the water, and is wound the way its normal looks.
    for (let i = 0; i < w.positions.length; i += 9) {
      const p = [...w.positions.slice(i, i + 9)], u = [p[3] - p[0], p[4] - p[1], p[5] - p[2]], v = [p[6] - p[0], p[7] - p[1], p[8] - p[2]]
      const mx = (p[0] + p[3] + p[6]) / 3, my = (p[1] + p[4] + p[7]) / 3
      if (w.normals[i + 2] === 0) expect(wet([river])(mx + w.normals[i] * 0.3, my + w.normals[i + 1] * 0.3)).toBe(true)
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
      expect(n[0] * w.normals[i] + n[1] * w.normals[i + 1] + n[2] * w.normals[i + 2]).toBeGreaterThan(0)
    }
  })

  it('builds nothing where the ground lies under the water already', () => {
    expect(shoreWall(shoreEdges([river], wet([river])), () => 9.5).positions).toHaveLength(0)
  })
  it('walls a moat in stone and leaves a lake its bank of earth, whatever their height', () => {
    const ring = [{ x: 0, y: 0 }, { x: 30, y: 0 }, { x: 30, y: 10 }, { x: 0, y: 10 }], on = (x: number, y: number): boolean => x > 0 && x < 30 && y > 0 && y < 10
    const wall = (edge: 'stone' | 'earth', rise: number) => shoreWall(shoreEdges([{ rings: [ring], levelM: 0, isSea: false, edge }], on), () => rise)
    // The coping is what looks up.
    const up = (w: { normals: Float32Array }): boolean => w.normals.some((v, i) => i % 3 === 2 && v === 1)
    expect(up(wall('stone', 0.4))).toBe(true)
    expect(up(wall('earth', 3))).toBe(false)
  })
  it('cuts the ground where a work stands, wet or dry', () => {
    const m = shoreMap([], [], { x: 0, y: 0 }, [[{ x: 0, y: 0 }, { x: 40, y: 0 }, { x: 40, y: 12 }, { x: 0, y: 12 }]])!
    expect(shoreDistanceM(m, 20, 6)).toBeLessThan(-3); expect(shoreDistanceM(m, 20, 14)).toBeGreaterThan(1)
  })
})
