// ─── analysis/slope-aspect ────────────────────────────────────────────────────
// Slope and aspect from a height grid, Horn 3×3 (the gdaldem default), and the
// stats a site report quotes inside a footprint polygon. Pure, worker-safe.
//
// Also home of the small shared pieces the other analysis modules use: the
// metric grid shape, the local metre frame, point-in-polygon and the
// provenance a derived value carries (ADR D-343: label 'dem-derived').

import type { Bbox4326, HeightGrid, Provenance } from '../elevation/types'

// ── Shared: metric grid + local frame ─────────────────────────────────────────

/**
 * A height grid with metric cell sizes. Row 0 = NORTH edge.
 * Local frame (metres): origin at the grid's SOUTH-WEST corner, x east, y north.
 * Cell (i, j) centre: x = (i + 0.5)·dxM, y = (ny − j − 0.5)·dyM.
 */
export interface AnalysisGrid {
  heights: ArrayLike<number>
  nx: number
  ny: number
  dxM: number
  dyM: number
  /** When known, local metres ↔ lon/lat are mapped linearly over it. */
  bbox4326?: Bbox4326
  provenance: Provenance
}

/** [x, y] in the grid's local metre frame. */
export type XY = [number, number]

const M_PER_DEG_LAT = 110_574
const M_PER_DEG_LON_EQ = 111_320

/** A lat/lon HeightGrid as a metric grid (cell sizes at the grid's mid latitude). */
export function toAnalysisGrid(g: HeightGrid): AnalysisGrid {
  const [w, s, e, n] = g.bbox4326
  const midLat = ((s + n) / 2) * Math.PI / 180
  return {
    heights: g.heights, nx: g.nx, ny: g.ny,
    dxM: ((e - w) / g.nx) * M_PER_DEG_LON_EQ * Math.cos(midLat),
    dyM: ((n - s) / g.ny) * M_PER_DEG_LAT,
    bbox4326: g.bbox4326,
    provenance: g.provenance,
  }
}

/** lon/lat → local metres (requires `bbox4326`). */
export function lonLatToLocal(g: AnalysisGrid, lon: number, lat: number): XY {
  const b = g.bbox4326
  if (!b) throw new Error('analysis: grid has no bbox4326')
  return [((lon - b[0]) / (b[2] - b[0])) * g.nx * g.dxM, ((lat - b[1]) / (b[3] - b[1])) * g.ny * g.dyM]
}

/** local metres → [lon, lat] (requires `bbox4326`). */
export function localToLonLat(g: AnalysisGrid, x: number, y: number): [number, number] {
  const b = g.bbox4326
  if (!b) throw new Error('analysis: grid has no bbox4326')
  return [b[0] + (x / (g.nx * g.dxM)) * (b[2] - b[0]), b[1] + (y / (g.ny * g.dyM)) * (b[3] - b[1])]
}

/** Local metres → fractional pixel coords (integers hit cell centres). */
export function localToPixel(g: AnalysisGrid, x: number, y: number): XY {
  return [x / g.dxM - 0.5, g.ny - 0.5 - y / g.dyM]
}

/** Even-odd point in polygon; `rings[0]` outer, the rest holes. */
export function pointInRings(rings: XY[][], x: number, y: number): boolean {
  let inside = false
  for (const ring of rings) {
    for (let a = 0, b = ring.length - 1; a < ring.length; b = a++) {
      const [xa, ya] = ring[a], [xb, yb] = ring[b]
      if ((ya > y) !== (yb > y) && x < ((xb - xa) * (y - ya)) / (yb - ya) + xa) inside = !inside
    }
  }
  return inside
}

/**
 * Sorted x where the horizontal line at `y` crosses the rings. Same even-odd
 * convention as pointInRings: inside ⇔ x ∈ [xs0, xs1) ∪ [xs2, xs3) ∪ …
 */
export function rowCrossings(rings: XY[][], y: number): Float64Array {
  const xs: number[] = []
  for (const ring of rings) {
    for (let a = 0, b = ring.length - 1; a < ring.length; b = a++) {
      const ya = ring[a][1], yb = ring[b][1]
      if ((ya > y) !== (yb > y)) xs.push(((ring[b][0] - ring[a][0]) * (y - ya)) / (yb - ya) + ring[a][0])
    }
  }
  return Float64Array.from(xs).sort()
}

/** Calls `fn(i)` for each column whose centre x = (i + offset)·step lies inside, given the row's crossings. */
export function forEachInside(xs: Float64Array, step: number, offset: number, n: number, fn: (i: number) => void): void {
  for (let s = 0; s + 1 < xs.length; s += 2) {
    const a = Math.max(0, Math.ceil(xs[s] / step - offset - 1e-12))
    const b = Math.min(n - 1, Math.ceil(xs[s + 1] / step - offset) - 1)
    for (let i = a; i <= b; i++) fn(i)
  }
}

export const DSM_LIMITATION = 'surface model includes buildings/vegetation'
export const MIXED_LIMITATION = 'surface model may include buildings/vegetation in places'

/** Provenance of a value derived from `src` by `method`. Always labelled 'dem-derived'. */
export function derivedProvenance(src: Provenance, method: string, extra: string[] = []): Provenance {
  const limitations = [...src.limitations]
  if (src.surface === 'DSM' && !limitations.includes(DSM_LIMITATION)) limitations.push(DSM_LIMITATION)
  if (src.surface === 'mixed' && !limitations.includes(MIXED_LIMITATION)) limitations.push(MIXED_LIMITATION)
  for (const l of extra) if (!limitations.includes(l)) limitations.push(l)
  return { ...src, method, limitations, label: 'dem-derived' }
}

// ── Horn slope / aspect ───────────────────────────────────────────────────────

export interface SlopeAspect {
  /** Degrees, 0 = flat. NaN where the cell or the window has no data. */
  slopeDeg: Float32Array
  /** Compass degrees the slope faces (0 = N, 90 = E), −1 = flat, NaN = no data. */
  aspectDeg: Float32Array
  nx: number
  ny: number
  provenance: Provenance
}

/**
 * Horn 3×3 slope and aspect for every cell, like
 * `gdaldem slope -compute_edges` / `gdaldem aspect -compute_edges`.
 * Edges follow gdaldem's extrapolation; no-data neighbours take the centre value.
 */
export function slopeAspect(g: AnalysisGrid): SlopeAspect {
  const { heights: h, nx, ny, dxM, dyM } = g
  const slope = new Float32Array(nx * ny)
  const aspect = new Float32Array(nx * ny)
  const R2D = 180 / Math.PI
  const at = (i: number, j: number): number => (i < 0 || j < 0 || i >= nx || j >= ny ? NaN : h[j * nx + i])
  const win = new Float64Array(9)
  const kx = 1 / (8 * dxM), ky = 1 / (8 * dyM)
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const k = j * nx + i
      const c = h[k]
      if (c !== c) { slope[k] = NaN; aspect[k] = NaN; continue }
      let w0: number, w1: number, w2: number, w3: number, w5: number, w6: number, w7: number, w8: number
      if (i > 0 && j > 0 && i < nx - 1 && j < ny - 1) {
        w0 = h[k - nx - 1]; w1 = h[k - nx]; w2 = h[k - nx + 1]
        w3 = h[k - 1]; w5 = h[k + 1]
        w6 = h[k + nx - 1]; w7 = h[k + nx]; w8 = h[k + nx + 1]
      } else { w0 = w1 = w2 = w3 = w5 = w6 = w7 = w8 = NaN }
      // NaN check via self-comparison (all eight finite on the fast path).
      // eslint-disable-next-line no-self-compare
      if (!(w0 === w0 && w1 === w1 && w2 === w2 && w3 === w3 && w5 === w5 && w6 === w6 && w7 === w7 && w8 === w8)) {
        for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) win[(dj + 1) * 3 + di + 1] = at(i + di, j + dj)
        // gdaldem -compute_edges (checked cell by cell against GDAL 3.10.2):
        // on an edge the missing row/column is extrapolated, 2·centre line − opposite; at a
        // corner the missing row is extrapolated and the missing column repeats the
        // centre column. A no-data neighbour inside the grid takes the centre value.
        const offN = j === 0, offS = j === ny - 1, offW = i === 0, offE = i === nx - 1
        const corner = (offN || offS) && (offW || offE)
        for (const w of [1, 7, 3, 5]) if (!Number.isFinite(win[w])) { const o = win[8 - w]; win[w] = Number.isFinite(o) ? 2 * c - o : c }
        if (corner) {
          const mc = offW ? 0 : 2 // missing column
          const oc = 2 - mc
          const r = offN ? 0 : 6, orow = 6 - r // missing row / opposite row
          win[r + oc] = Number.isFinite(win[r + oc]) ? win[r + oc] : 2 * win[3 + oc] - win[orow + oc]
          for (const row of [0, 3, 6]) win[row + mc] = win[row + 1]
        }
        else if (offN || offS) {
          const r = offN ? 0 : 6, orow = 6 - r
          for (const col of [0, 2]) if (!Number.isFinite(win[r + col])) win[r + col] = 2 * win[3 + col] - win[orow + col]
        } else if (offW || offE) {
          const mc = offW ? 0 : 2, oc = 2 - mc
          for (const row of [0, 6]) if (!Number.isFinite(win[row + mc])) win[row + mc] = 2 * win[row + 1] - win[row + oc]
        }
        for (let w = 0; w < 9; w++) if (!Number.isFinite(win[w])) win[w] = c
        w0 = win[0]; w1 = win[1]; w2 = win[2]; w3 = win[3]; w5 = win[5]; w6 = win[6]; w7 = win[7]; w8 = win[8]
      }
      // 0 1 2 / 3 4 5 / 6 7 8, row 0 = north.
      const dzdx = ((w2 + 2 * w5 + w8) - (w0 + 2 * w3 + w6)) * kx // + = rises east
      const dzdyS = ((w6 + 2 * w7 + w8) - (w0 + 2 * w1 + w2)) * ky // + = rises south
      slope[k] = Math.atan(Math.sqrt(dzdx * dzdx + dzdyS * dzdyS)) * R2D
      if (dzdx === 0 && dzdyS === 0) { aspect[k] = -1; continue }
      // Downslope direction: (−dzdx east, +dzdyS north) → compass.
      let a = Math.atan2(-dzdx, dzdyS) * R2D
      if (a < 0) a += 360
      aspect[k] = a >= 360 ? 0 : a
    }
  }
  return { slopeDeg: slope, aspectDeg: aspect, nx, ny, provenance: derivedProvenance(g.provenance, 'Horn 3x3 slope/aspect') }
}

// ── Stats inside a polygon ───────────────────────────────────────────────────

export interface SlopeStats {
  cells: number
  areaM2: number
  meanDeg: number
  p95Deg: number
  maxDeg: number
  thresholdDeg: number
  /** Area of cells steeper than `thresholdDeg`. */
  areaAboveM2: number
  /** Area per facing direction N, NE, E, SE, S, SW, W, NW (flat cells excluded). */
  aspectHistogramM2: [number, number, number, number, number, number, number, number]
  flatAreaM2: number
  provenance: Provenance
}

export const ASPECT_BINS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] as const

/** Slope/aspect stats over cells whose centre falls inside `rings` (local metres). */
export function slopeStats(g: AnalysisGrid, sa: SlopeAspect, rings: XY[][], thresholdDeg = 15, flatBelowDeg = 0): SlopeStats {
  const cellA = g.dxM * g.dyM
  const cap = g.nx * g.ny
  const buf = new Float32Array(Math.min(cap, 1 << 16))
  let vals = buf, nv = 0
  const hist: SlopeStats['aspectHistogramM2'] = [0, 0, 0, 0, 0, 0, 0, 0]
  let flat = 0, above = 0, sum = 0, max = 0
  let y0 = Infinity, y1 = -Infinity
  for (const [, y] of rings[0] ?? []) { y0 = Math.min(y0, y); y1 = Math.max(y1, y) }
  const j0 = Math.max(0, Math.floor(g.ny - y1 / g.dyM)), j1 = Math.min(g.ny - 1, Math.ceil(g.ny - y0 / g.dyM))
  for (let j = j0; j <= j1; j++) {
    const row = j * g.nx
    forEachInside(rowCrossings(rings, (g.ny - j - 0.5) * g.dyM), g.dxM, 0.5, g.nx, (i) => {
      const k = row + i
      const s = sa.slopeDeg[k]
      if (!Number.isFinite(s)) return
      if (nv === vals.length) { const v2 = new Float32Array(Math.min(cap, vals.length * 2)); v2.set(vals); vals = v2 }
      vals[nv++] = s; sum += s; if (s > max) max = s
      if (s > thresholdDeg) above += cellA
      const a = sa.aspectDeg[k]
      if (a < 0 || s <= flatBelowDeg) flat += cellA
      else hist[Math.floor(((a + 22.5) % 360) / 45)] += cellA
    })
  }
  const sorted = vals.subarray(0, nv).sort()
  const p95 = nv ? sorted[Math.min(nv - 1, Math.ceil(0.95 * nv) - 1)] : NaN
  return {
    cells: nv, areaM2: nv * cellA,
    meanDeg: nv ? sum / nv : NaN, p95Deg: p95, maxDeg: nv ? max : NaN,
    thresholdDeg, areaAboveM2: above, aspectHistogramM2: hist, flatAreaM2: flat,
    provenance: derivedProvenance(g.provenance, 'Horn 3x3 slope, stats inside footprint (cell centres)'),
  }
}
