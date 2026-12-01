import { describe, it, expect } from 'vitest'
import { projectFootprint, footprintFromAabb } from './project-footprint'
import { collectFootprintTriangles, type FootprintMeshSource } from './collect-vertices'
import { footprintToMap } from './to-map'

type Rect = [number, number, number, number] // x0, z0, x1, z1

/** Two triangles per rectangle, optionally rotated about (cx, cz). */
function slab(rects: Rect[], deg = 0, cx = 0, cz = 0): Float32Array {
  const c = Math.cos((deg * Math.PI) / 180)
  const s = Math.sin((deg * Math.PI) / 180)
  const r = (x: number, z: number): [number, number] =>
    [cx + (x - cx) * c - (z - cz) * s, cz + (x - cx) * s + (z - cz) * c]
  const out: number[] = []
  for (const [x0, z0, x1, z1] of rects) {
    out.push(...r(x0, z0), ...r(x1, z0), ...r(x1, z1))
    out.push(...r(x0, z0), ...r(x1, z1), ...r(x0, z1))
  }
  return new Float32Array(out)
}

const L: Rect[] = [[0, 0, 30, 10], [0, 10, 10, 30]] // 300 + 200
const COURTYARD: Rect[] = [[0, 0, 40, 15], [0, 25, 40, 40], [0, 15, 15, 25], [25, 15, 40, 25]] // 1600 - 100

const within = (got: number, want: number, frac: number): void =>
  expect(Math.abs(got - want) / want).toBeLessThan(frac)

describe('projectFootprint', () => {
  it('L-shaped building: area within 1 %, one concave ring', () => {
    const fp = projectFootprint(slab(L))!
    expect(fp.method).toBe('raster')
    within(fp.areaM2, 500, 0.01)
    expect(fp.outline.length).toBe(1)
    expect(fp.outline[0].length).toBe(6)
  })

  it('courtyard keeps its hole', () => {
    const fp = projectFootprint(slab(COURTYARD))!
    within(fp.areaM2, 1500, 0.01)
    expect(fp.outline.length).toBe(2)
  })

  it('rotated L and courtyard stay within 1 %', () => {
    for (const deg of [17, 30, 45]) {
      within(projectFootprint(slab(L, deg, 7, 3))!.areaM2, 500, 0.01)
      const c = projectFootprint(slab(COURTYARD, deg, 20, 20))!
      within(c.areaM2, 1500, 0.01)
      expect(c.outline.length).toBe(2)
    }
  })

  it('hull covers the convex envelope', () => {
    const fp = projectFootprint(slab(L))!
    // Hull of the L: the 30x30 square minus the triangle (10,10)-(30,10)-(10,30).
    within(Math.abs(fp.hull.reduce((a, p, i, h) => {
      const q = h[(i + 1) % h.length]
      return a + p.x * q.y - q.x * p.y
    }, 0) / 2), 900 - 200, 0.01)
  })

  it('no projectable geometry -> null; edge-on only -> hull', () => {
    expect(projectFootprint(new Float32Array(0))).toBeNull()
    const wallSides = new Float32Array([0, 0, 10, 0, 5, 0, 0, 0, 0, 10, 0, 5])
    // Degenerate ground extent in z on the first, x on the second; span both.
    const fp = projectFootprint(wallSides)
    expect(fp?.method).toBe('hull')
  })

  it('500k-vertex synthetic: best of 3 < 600 ms', () => {
    const rects: Rect[] = []
    // ~83k rectangles = 166k triangles = 500k vertices over a 100 x 80 m plan.
    for (let i = 0; i < 340; i++) for (let j = 0; j < 245; j++) {
      rects.push([i * 0.3, j * 0.33, i * 0.3 + 0.3, j * 0.33 + 0.33])
    }
    const tris = slab(rects, 12)
    expect(tris.length / 2).toBeGreaterThanOrEqual(499_000)
    projectFootprint(slab([[0, 0, 1, 1]])) // warm up
    // best of 3: a loaded machine (full suite in parallel) adds noise, not cost
    let ms = Infinity
    let fp = null as ReturnType<typeof projectFootprint>
    for (let k = 0; k < 3; k++) {
      const t0 = performance.now()
      fp = projectFootprint(tris)
      ms = Math.min(ms, performance.now() - t0)
    }
    within(fp!.areaM2, 340 * 0.3 * 245 * 0.33, 0.01)
    expect(ms).toBeLessThan(600)
  })
})

describe('AABB fallback', () => {
  const bounds = { center: { x: 5, y: 0, z: 5 }, size: { x: 10, y: 3, z: 20 } }
  const toN = (x: number, z: number) => ({ x: x * 1e-3, y: z * 1e-3 })

  it('footprintFromAabb is the box', () => {
    const fp = footprintFromAabb(bounds)
    expect(fp.method).toBe('aabb')
    expect(fp.areaM2).toBe(200)
  })

  it('footprintToMap(null) uses footprintFromBounds with method aabb', () => {
    const m = footprintToMap(null, bounds, toN, 'building', 0)
    expect(m.method).toBe('aabb')
    expect(m.footprints[0].polygon.length).toBe(4)
    expect(m.areaM2).toBe(200)
    expect(m.rings4326[0].length).toBe(5)
  })

  it('footprintToMap(raster) maps outer rings only for suppression', () => {
    const m = footprintToMap(projectFootprint(slab(COURTYARD)), bounds, toN, 'building', 0)
    expect(m.method).toBe('raster')
    expect(m.footprints.length).toBe(1)
    expect(m.rings4326.length).toBe(2)
    for (const [lon, lat] of m.rings4326[0]) {
      expect(Math.abs(lon)).toBeLessThanOrEqual(180)
      expect(Math.abs(lat)).toBeLessThanOrEqual(90)
    }
  })
})

describe('collectFootprintTriangles', () => {
  /** Horizontal rectangle at height y, as a non-indexed mesh (world Y up). */
  const plate = (cls: string, rect: Rect, y: number, ty = 0): FootprintMeshSource => {
    const [x0, z0, x1, z1] = rect
    return {
      ifcClass: cls,
      positions: new Float32Array([
        x0, y, z0, x1, y, z0, x1, y, z1,
        x0, y, z0, x1, y, z1, x0, y, z1,
      ]),
      matrixWorld: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, ty, 0, 1],
    }
  }

  it('keeps structural triangles near the base, drops the cantilevered roof', () => {
    const meshes = [
      plate('IFCSLAB', [0, 0, 10, 10], 0),
      plate('IFCSLAB', [-20, -20, 30, 30], 0, 12), // roof via matrix, 12 m up
      plate('IFCFURNISHINGELEMENT', [-50, -50, 50, 50], 0),
    ]
    const tris = collectFootprintTriangles(() => meshes)
    expect(tris.length).toBe(12)
    within(projectFootprint(tris)!.areaM2, 100, 0.01)
  })

  it('falls back to every mesh when no structural class is present', () => {
    const tris = collectFootprintTriangles(() => [plate('IFCPROXY', [0, 0, 4, 4], 3)])
    expect(tris.length).toBe(12)
  })

  it('subsamples above maxVertices', () => {
    const meshes = Array.from({ length: 100 }, (_, i) => plate('IFCSLAB', [i, 0, i + 1, 1], 0))
    const tris = collectFootprintTriangles(() => meshes, { maxVertices: 60 })
    expect(tris.length / 2).toBeLessThanOrEqual(60)
  })
})
