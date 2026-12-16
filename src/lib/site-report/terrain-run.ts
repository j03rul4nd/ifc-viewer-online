// ─── site-report/terrain-run ──────────────────────────────────────────────────
// The terrain part of the site report from one height grid: cut/fill at the
// platform level, slope/aspect stats in the footprint, the profile along a
// line through the footprint centre, contours of the window. Pure,
// worker-safe (runs inside workers/site-report.worker.ts).

import type { Bbox4326, HeightGrid } from '../geo/elevation/types'
import { lonLatToLocal, slopeAspect, slopeStats, toAnalysisGrid, type XY } from '../geo/analysis/slope-aspect'
import { cutFill } from '../geo/analysis/cut-fill'
import { profileAlong } from '../geo/analysis/profile'
import { contours } from '../geo/analysis/contours'
import type { TerrainResult } from './model'

export interface TerrainRunOptions {
  /** Absolute platform level, metres; null = balanced (cut = fill). */
  platformZ: number | null
  /** Profile line through the footprint centre: bearing clockwise from north, total length. */
  bearingDeg: number
  lengthM: number
  slopeThresholdDeg?: number
}

const M_LAT = 110_574
const mLon = (lat: number): number => 111_320 * Math.cos((lat * Math.PI) / 180)

/** Footprint centre (mean of the outer-ring vertices) and the profile end points, lon/lat. */
export function profileLine(rings4326: ReadonlyArray<ReadonlyArray<readonly [number, number]>>, bearingDeg: number, lengthM: number): [[number, number], [number, number]] {
  let sx = 0, sy = 0, n = 0
  for (const r of rings4326) for (const [x, y] of r) { sx += x; sy += y; n++ }
  const lon = sx / Math.max(1, n), lat = sy / Math.max(1, n)
  const b = (bearingDeg * Math.PI) / 180, h = lengthM / 2
  const dLon = (Math.sin(b) * h) / mLon(lat), dLat = (Math.cos(b) * h) / M_LAT
  return [[lon - dLon, lat - dLat], [lon + dLon, lat + dLat]]
}

/** The analysis window: footprint + profile ends + margin. */
export function terrainWindow(rings4326: ReadonlyArray<ReadonlyArray<readonly [number, number]>>, line: [[number, number], [number, number]], marginM = 40): Bbox4326 {
  let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity
  const pts = [...rings4326.flat(), ...line]
  for (const [x, y] of pts) { if (x < w) w = x; if (x > e) e = x; if (y < s) s = y; if (y > n) n = y }
  const lat = (s + n) / 2
  return [w - marginM / mLon(lat), s - marginM / M_LAT, e + marginM / mLon(lat), n + marginM / M_LAT]
}

/** Cell size to ask for: fine for a plot, coarser for a long line (≤ ~600 cells a side). */
export function windowCellM(b: Bbox4326): number {
  const lat = (b[1] + b[3]) / 2
  const side = Math.max((b[2] - b[0]) * mLon(lat), (b[3] - b[1]) * M_LAT)
  return Math.max(2, side / 600)
}

/** A round contour interval giving ~10–25 levels over the range. */
export function autoInterval(min: number, max: number): number {
  const range = Math.max(0.1, max - min)
  for (const s of [0.5, 1, 2, 5, 10, 20, 50, 100]) if (range / s <= 25) return s
  return 200
}

export function runTerrain(grid: HeightGrid, rings4326: ReadonlyArray<ReadonlyArray<readonly [number, number]>>, o: TerrainRunOptions): TerrainResult {
  const g = toAnalysisGrid(grid)
  const rings: XY[][] = rings4326.map((r) => r.map(([lon, lat]) => lonLatToLocal(g, lon, lat)))
  const line4326 = profileLine(rings4326, o.bearingDeg, o.lengthM)
  const cf = cutFill(g, rings, o.platformZ ?? undefined)
  const sa = slopeAspect(g)
  const slope = slopeStats(g, sa, rings, o.slopeThresholdDeg ?? 15)
  const local: XY[] = line4326.map(([lon, lat]) => lonLatToLocal(g, lon, lat))
  const profile = profileAlong(g, local)
  let lo = Infinity, hi = -Infinity
  for (let i = 0; i < grid.heights.length; i++) { const z = grid.heights[i]; if (z === z) { if (z < lo) lo = z; if (z > hi) hi = z } }
  const iso = Number.isFinite(lo) ? contours(g, { interval: autoInterval(lo, hi) }) : null
  return {
    grid: grid.provenance,
    cutFill: Number.isFinite(cf.areaM2) && cf.areaM2 > 0 ? cf : null,
    slope: slope.cells > 0 ? slope : null,
    profile: { ...profile, line4326 },
    contours: iso,
  }
}
