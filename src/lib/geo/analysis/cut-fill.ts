// ─── analysis/cut-fill ────────────────────────────────────────────────────────
// Earthworks under a footprint against a flat platform: cut (terrain above the
// platform) and fill (below), m³. Cells crossed by the outline count partially:
// each cell is split 4×4 and every sub-point inside the polygon adds its
// bilinear height × (cell area / 16). With no level given, the balanced level
// (cut = fill) is the area-weighted mean height. Pure, worker-safe.

import type { Provenance } from '../elevation/types'
import { bilinearSample } from '../terrain-sampling'
import { derivedProvenance, forEachInside, localToPixel, rowCrossings, type AnalysisGrid, type XY } from './slope-aspect'

export interface CutFill {
  platformZ: number
  balanced: boolean
  cutM3: number
  fillM3: number
  netM3: number
  areaM2: number
  minZ: number
  maxZ: number
  meanZ: number
  provenance: Provenance
}

const SUB = 4

/** Cut/fill under `rings` (local metres, rings[0] outer) vs `platformZ` (or the balanced level). */
export function cutFill(g: AnalysisGrid, rings: XY[][], platformZ?: number): CutFill {
  const subA = (g.dxM * g.dyM) / (SUB * SUB)
  let y0 = Infinity, y1 = -Infinity
  for (const [, y] of rings[0] ?? []) { y0 = Math.min(y0, y); y1 = Math.max(y1, y) }
  const zs: number[] = []
  // Sub-rows of SUB per cell row; sub-columns at (c + 0.5)/SUB cells.
  const r0 = Math.max(0, Math.floor((g.ny - y1 / g.dyM) * SUB)), r1 = Math.min(g.ny * SUB - 1, Math.ceil((g.ny - y0 / g.dyM) * SUB))
  const sx = g.dxM / SUB
  for (let r = r0; r <= r1; r++) {
    const y = (g.ny - (r + 0.5) / SUB) * g.dyM
    forEachInside(rowCrossings(rings, y), sx, 0.5, g.nx * SUB, (c) => {
      const [px, py] = localToPixel(g, (c + 0.5) * sx, y)
      const z = bilinearSample(g.heights, g.nx, g.ny, px, py)
      if (Number.isFinite(z)) zs.push(z)
    })
  }
  let sum = 0, minZ = Infinity, maxZ = -Infinity
  for (const z of zs) { sum += z; if (z < minZ) minZ = z; if (z > maxZ) maxZ = z }
  const meanZ = zs.length ? sum / zs.length : NaN
  const balanced = platformZ === undefined
  const p = balanced ? meanZ : platformZ
  let cut = 0, fill = 0
  for (const z of zs) { if (z > p) cut += (z - p) * subA; else fill += (p - z) * subA }
  const limits = ['level platform; no slopes/batters, bulking or compaction factors']
  return {
    platformZ: p, balanced, cutM3: cut, fillM3: fill, netM3: cut - fill, areaM2: zs.length * subA,
    minZ, maxZ, meanZ,
    provenance: derivedProvenance(g.provenance, `cut/fill vs ${balanced ? 'balanced' : 'given'} platform, 4x4 supersampled bilinear`, limits),
  }
}
