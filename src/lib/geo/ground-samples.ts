// ─── ground-samples ───────────────────────────────────────────────────────────
// The ground as plain data: the fine patch's heights, the city's coarse relief
// around it and the frame that turns metres into scene z. The terrain patch
// answers from it on the page, and a worker given a copy answers the same, so
// what is built off the page stands on the same ground.
//
// Pure: no three, no fetch.

import { latticeSurfaceN, type CoarseDem } from './coarse-dem'
import { nearHeightM, type NearGround } from './ground-near'

export interface PatchSamples {
  /** Middle of the patch and its side, normalized. */
  centre: { nx: number; ny: number }
  sizeN: number
  /** Cells per side; `heights` has one more each way. Row 0 is the north edge. */
  grid: number
  heights: Float32Array
  coarse: CoarseDem | null
  /** The district's own finer cells, where the ground is graded (ground-near). */
  near?: NearGround | null
}

/** A patch under a scene, as a ground frame shows it. */
export interface GroundSamples extends PatchSamples {
  /** Changes when `heights` are rewritten in place. */
  version: number
  anchorElevationM: number
  mToN: number
  exaggeration: number
}

/** Bilinear read of a per-vertex field at a normalized position (edge-clamped). */
export function sampleField(p: Omit<PatchSamples, 'heights' | 'coarse' | 'near'>, at: (idx: number) => number, nx: number, ny: number): number {
  // The patch spans `sizeN` centred on `centre`; row 0 is the NORTH edge, so
  // the Y axis is inverted relative to the grid index.
  const { grid } = p
  const verts = grid + 1
  const u = (nx - (p.centre.nx - p.sizeN / 2)) / p.sizeN
  const v = ((p.centre.ny + p.sizeN / 2) - ny) / p.sizeN
  const fx = Math.min(Math.max(u, 0), 1) * grid
  const fy = Math.min(Math.max(v, 0), 1) * grid
  const x0 = Math.floor(fx)
  const y0 = Math.floor(fy)
  const x1 = Math.min(x0 + 1, grid)
  const y1 = Math.min(y0 + 1, grid)
  const tx = fx - x0
  const ty = fy - y0
  const top = at(y0 * verts + x0) * (1 - tx) + at(y0 * verts + x1) * tx
  const bot = at(y1 * verts + x0) * (1 - tx) + at(y1 * verts + x1) * tx
  return top * (1 - ty) + bot * ty
}

/**
 * Ground elevation, metres: the patch's own surface, and beyond it the city's
 * coarse relief (WP2); without that the edge clamps.
 */
export function samplePatchM(p: PatchSamples, nx: number, ny: number): number {
  const h = p.sizeN / 2
  const inside = Math.abs(nx - p.centre.nx) <= h && Math.abs(ny - p.centre.ny) <= h
  if (p.coarse && !inside) return latticeSurfaceN(p.coarse, nx, ny)
  if (p.near) {
    const m = nearHeightM(p.near, ((nx - p.centre.nx) / p.sizeN + 0.5) * p.grid, (0.5 - (ny - p.centre.ny) / p.sizeN) * p.grid, true)
    if (m !== null) return m
  }
  return sampleField(p, (idx) => p.heights[idx], nx, ny)
}

/** Scene z of the ground, as ground-frame's groundZ. */
export function groundSamplesZ(g: GroundSamples, nx: number, ny: number): number {
  const h = samplePatchM(g, nx, ny)
  return (Number.isFinite(h) ? h - g.anchorElevationM : 0) * g.mToN * g.exaggeration
}
