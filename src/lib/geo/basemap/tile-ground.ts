// ─── tile-ground ──────────────────────────────────────────────────────────────
// The map tiles beyond the relief patch, under the water.
//
// geo-terrain holds the fine patch below the mapped water (water-bed). The tiles
// around it are lifted on the city's coarse relief, which carries the same ships
// and radar noise, so past the patch a river still had the painted map standing
// out of it in torn sheets. The tiles that hold water get a finer grid, and their
// vertices out on the water go to its bed.
//
// The tiles under anything else laid on the ground (parks, squares, roads) are
// named here too: seen from afar, or while the sharp ones load, a wide tile only
// approximates the relief, and stood over the lawns cut along the true one.

import { latLonToNormalized } from '../geo-math'
import type { OsmFeature } from '../osm-features'
import { WATER_BED_DEPTH_M, WATER_EDGE_DEPTH_M, type MappedWater, type WaterLevelAt, type WaterNear } from '../water-bed'

export interface TileGround {
  /** The water whose extent meets a tile's rectangle, normalized; its `key` says which. */
  near(minNx: number, minNy: number, maxNx: number, maxNy: number): WaterNear | null
  /** True when there really is water in the rectangle, not only a river's extent. */
  touches(minNx: number, minNy: number, maxNx: number, maxNy: number, near: WaterNear): boolean
  /** True when something is laid on the ground inside the rectangle. */
  covered(minNx: number, minNy: number, maxNx: number, maxNy: number): boolean
}

/** Probes per side when looking for water inside a tile no shoreline crosses. */
const PROBES = 4

/** Squares per side of the world in the index of laid ground: a z15 tile each. */
const COVER_CELLS = 2 ** 15
/** Most of them one feature fills whole. */
const COVER_FILL = 64

export function tileGround(water: MappedWater | null, features: ReadonlyArray<OsmFeature>): TileGround {
  const cells = new Set<number>()
  for (const f of features) {
    if (f.kind === 'water' || f.kind === 'building' || !f.ring?.length) continue
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
    for (const p of f.ring) {
      const { nx, ny } = latLonToNormalized(p.lat, p.lon)
      const x = Math.floor((nx + 0.5) * COVER_CELLS), y = Math.floor((ny + 0.5) * COVER_CELLS)
      cells.add(y * COVER_CELLS + x)
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y)
    }
    // An area covers the squares between its corners too; a way of great length does not.
    if ((x1 - x0 + 1) * (y1 - y0 + 1) > COVER_FILL) continue
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) cells.add(y * COVER_CELLS + x)
  }
  const bodies: Array<{ x0: number; x1: number; y0: number; y1: number; xy: Float64Array }> = []
  for (const f of features) {
    if (f.kind !== 'water' || !f.ring || f.ring.length < 3 || f.waterCourse || f.waterJoin) continue
    const xy = new Float64Array(f.ring.length * 2)
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
    f.ring.forEach((p, i) => {
      const { nx, ny } = latLonToNormalized(p.lat, p.lon)
      xy[i * 2] = nx; xy[i * 2 + 1] = ny
      x0 = Math.min(x0, nx); x1 = Math.max(x1, nx); y0 = Math.min(y0, ny); y1 = Math.max(y1, ny)
    })
    bodies.push({ x0, x1, y0, y1, xy })
  }
  return {
    near: (...rect) => water?.near(...rect) ?? null,
    covered(minNx, minNy, maxNx, maxNy) {
      const at = (v: number): number => (v + 0.5) * COVER_CELLS
      // A hair inside: a tile's edge is also its neighbour's.
      for (let y = Math.floor(at(minNy) + 1e-3); y < at(maxNy) - 1e-3; y++) {
        for (let x = Math.floor(at(minNx) + 1e-3); x < at(maxNx) - 1e-3; x++) if (cells.has(y * COVER_CELLS + x)) return true
      }
      return false
    },
    touches(minNx, minNy, maxNx, maxNy, { levelAt }) {
      const inReach = bodies.filter((b) => b.x1 > minNx && b.x0 < maxNx && b.y1 > minNy && b.y0 < maxNy)
      for (const { xy } of inReach) for (let i = 0; i < xy.length; i += 2) {
        if (xy[i] > minNx && xy[i] < maxNx && xy[i + 1] > minNy && xy[i + 1] < maxNy) return true
      }
      for (let j = 0; j <= PROBES; j++) for (let i = 0; i <= PROBES; i++) {
        if (levelAt(minNx + (maxNx - minNx) * (i / PROBES), minNy + (maxNy - minNy) * (j / PROBES)) !== null) return true
      }
      return false
    },
  }
}

/**
 * The highest a tile's vertices may stand, metres, Infinity where nothing holds
 * them. `x`, `y` give a vertex's place on a grid of `segments` cells a side, one
 * step outside it included: a vertex goes to the bed with water on its four sides,
 * and just under the water beside a shore, the same rule as the patch.
 */
export function tileBedM(levelAt: WaterLevelAt, segments: number, x: (i: number) => number, y: (j: number) => number): Float32Array {
  const verts = segments + 1, w = verts + 2
  const level = new Float32Array(w * w).fill(Infinity)
  for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) {
    const l = levelAt(x(i - 1), y(j - 1))
    if (l !== null) level[j * w + i] = l
  }
  const bed = new Float32Array(verts * verts).fill(Infinity)
  for (let j = 0; j < verts; j++) for (let i = 0; i < verts; i++) {
    const k = (j + 1) * w + i + 1
    const open = level[k - 1] < Infinity && level[k + 1] < Infinity && level[k - w] < Infinity && level[k + w] < Infinity
    bed[j * verts + i] = level[k] - (open ? WATER_BED_DEPTH_M : WATER_EDGE_DEPTH_M)
  }
  return bed
}
