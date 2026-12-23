import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { conformToGround, drawnGroundM } from './ground-conform'
import type { PatchSamples } from './ground-samples'
import { latticeSurfaceN, type CoarseDem } from './coarse-dem'

// A rough 160 m patch in a wider, coarser relief, as Shanghai's elevation is.
const noise = (i: number, j: number) => ((Math.sin(i * 12.9898 + j * 78.233) * 43758.5453) % 1) * 4
const CELL = 1 / 2 ** 20 // the z12 mosaic's sample
// On a sample corner, as a patch made of whole map tiles is.
const origin = { x: 0.25, y: Math.round(0.1 * 2 ** 20) / 2 ** 20 }
const px = Math.floor((origin.x + 0.5) * 2 ** 20), py = Math.floor((0.5 - origin.y) * 2 ** 20)
const coarse: CoarseDem = {
  zoom: 12, tileX0: Math.floor(px / 256) - 1, tileY0: Math.floor(py / 256) - 1, size: 768,
  heights: Float32Array.from({ length: 768 * 768 }, (_, k) => noise(k % 768, Math.floor(k / 768))), minM: -4, maxM: 4,
}
const grid = 16
const patch: PatchSamples = {
  centre: { nx: origin.x, ny: origin.y }, sizeN: CELL * 4, grid, coarse,
  heights: Float32Array.from({ length: (grid + 1) ** 2 }, (_, k) => {
    const i = k % (grid + 1), j = Math.floor(k / (grid + 1))
    // Its rim eases onto the wider relief (geo-terrain).
    return i % grid === 0 || j % grid === 0
      ? latticeSurfaceN(coarse, origin.x + (i / grid - 0.5) * CELL * 4, origin.y + (0.5 - j / grid) * CELL * 4)
      : noise(i, j + 500)
  }),
}
const UNIT = CELL / 38 // about a metre

const square = (r: number, dx = 0) => [{ x: -r + dx, y: -r * 0.9 }, { x: r + dx, y: -r }, { x: r * 1.1 + dx, y: r }, { x: -r + dx, y: r * 0.8 }]
const FACES = [[0, 1, 2], [0, 2, 3]]
const areaOf = (m: { points: { x: number; y: number }[]; faces: number[][] }) => m.faces.reduce((n, [a, b, c]) => {
  const p = m.points
  return n + Math.abs((p[b].x - p[a].x) * (p[c].y - p[a].y) - (p[b].y - p[a].y) * (p[c].x - p[a].x)) / 2
}, 0)
/** Furthest a layer strays from the drawn ground inside its own triangles. */
const gap = (m: { points: { x: number; y: number }[]; faces: number[][] }) => {
  const z = (x: number, y: number) => drawnGroundM(patch, origin.x + x * UNIT, origin.y + y * UNIT)
  let worst = 0
  for (const f of m.faces) for (const w of [[1 / 3, 1 / 3, 1 / 3], [0.7, 0.2, 0.1], [0.05, 0.05, 0.9], [0.5, 0.45, 0.05]]) {
    const [a, b, c] = f.map((i) => m.points[i])
    const x = a.x * w[0] + b.x * w[1] + c.x * w[2], y = a.y * w[0] + b.y * w[1] + c.y * w[2]
    worst = Math.max(worst, Math.abs(z(x, y) - (z(a.x, a.y) * w[0] + z(b.x, b.y) * w[1] + z(c.x, c.y) * w[2])))
  }
  return worst
}

describe('a layer cut along the drawn ground', () => {
  it('reads the patch as three draws it', () => {
    const g = new THREE.PlaneGeometry(4, 4, grid, grid), pos = g.getAttribute('position'), idx = g.index!
    for (let f = 0; f < idx.count; f += 3) {
      const v = [0, 1, 2].map((k) => idx.getX(f + k))
      const mean = v.reduce((n, i) => n + patch.heights[i], 0) / 3
      const x = v.reduce((n, i) => n + pos.getX(i), 0) / 3, y = v.reduce((n, i) => n + pos.getY(i), 0) / 3
      expect(drawnGroundM(patch, origin.x + x * CELL, origin.y + y * CELL)).toBeCloseTo(mean, 3)
    }
  })

  for (const [name, ring] of [['on the patch', square(50)], ['beyond it', square(150, 400)], ['across its edge', square(200)]] as const) {
    it(`lies in the ground ${name}, whole`, () => {
      const m = conformToGround(ring, FACES, patch, origin, UNIT, 1e5)!
      expect(gap({ points: [...ring], faces: FACES })).toBeGreaterThan(0.5) // what came through before
      expect(gap(m)).toBeLessThan(0.01)
      expect(areaOf(m)).toBeCloseTo(areaOf({ points: [...ring], faces: FACES }), 1)
    })
  }

  it('says so when it would take too many points', () => {
    expect(conformToGround(square(200), FACES, patch, origin, UNIT, 50)).toBeNull()
  })
})
