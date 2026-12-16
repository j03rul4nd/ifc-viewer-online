// ─── analysis/profile ─────────────────────────────────────────────────────────
// Elevation profile along a polyline: samples every cellM/2, bilinear between
// cell centres (terrain-sampling.bilinearSample). Pure, worker-safe.

import type { Provenance } from '../elevation/types'
import { bilinearSample } from '../terrain-sampling'
import { derivedProvenance, localToPixel, type AnalysisGrid, type XY } from './slope-aspect'

export interface ProfileSample {
  /** Distance along the line, metres. */
  d: number
  x: number
  y: number
  z: number
}

export interface Profile {
  samples: ProfileSample[]
  lengthM: number
  minZ: number
  maxZ: number
  /** Sum of rises / drops along the line, metres. */
  gainM: number
  lossM: number
  stepM: number
  provenance: Provenance
}

/** Height at a local point, bilinear between cell centres (clamped at the edges). */
export function heightAt(g: AnalysisGrid, x: number, y: number): number {
  const [px, py] = localToPixel(g, x, y)
  return bilinearSample(g.heights, g.nx, g.ny, px, py)
}

/** Profile along `line` (local metres). `stepM` defaults to half the smaller cell side. */
export function profileAlong(g: AnalysisGrid, line: XY[], stepM = Math.min(g.dxM, g.dyM) / 2): Profile {
  const samples: ProfileSample[] = []
  let d0 = 0
  const push = (d: number, x: number, y: number): void => { samples.push({ d, x, y, z: heightAt(g, x, y) }) }
  if (line.length) push(0, line[0][0], line[0][1])
  for (let s = 1; s < line.length; s++) {
    const [xa, ya] = line[s - 1], [xb, yb] = line[s]
    const len = Math.hypot(xb - xa, yb - ya)
    const n = Math.max(1, Math.ceil(len / stepM - 1e-9))
    for (let k = 1; k <= n; k++) {
      const t = k / n
      push(d0 + t * len, xa + t * (xb - xa), ya + t * (yb - ya))
    }
    d0 += len
  }
  let minZ = Infinity, maxZ = -Infinity, gain = 0, loss = 0
  for (let k = 0; k < samples.length; k++) {
    const z = samples[k].z
    if (z < minZ) minZ = z
    if (z > maxZ) maxZ = z
    if (k) { const dz = z - samples[k - 1].z; if (dz > 0) gain += dz; else loss -= dz }
  }
  return {
    samples, lengthM: d0, minZ, maxZ, gainM: gain, lossM: loss, stepM,
    provenance: derivedProvenance(g.provenance, `profile, bilinear every ${+stepM.toFixed(3)} m`),
  }
}
