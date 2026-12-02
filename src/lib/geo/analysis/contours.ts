// ─── analysis/contours ────────────────────────────────────────────────────────
// Contour lines by marching squares over cell centres, joined into polylines,
// out to the raster boundary as GDAL does,
// as a GeoJSON FeatureCollection of LineStrings with an `elev` property.
// Saddles use GDAL's fixed pairing (top–right, bottom–left). Squares touching a
// NaN corner are skipped. Pure, worker-safe.

import type { Provenance } from '../elevation/types'
import { derivedProvenance, localToLonLat, type AnalysisGrid } from './slope-aspect'

export interface ContourFeature {
  type: 'Feature'
  geometry: { type: 'LineString'; coordinates: [number, number][] }
  properties: { elev: number; closed: boolean }
}

export interface ContourCollection {
  type: 'FeatureCollection'
  features: ContourFeature[]
  /** 'lonlat' when the grid had a bbox4326, else local metres. */
  coordinates: 'lonlat' | 'local'
  provenance: Provenance
}

export interface ContourOptions {
  interval: number
  base?: number
  /** Force local metre coordinates even when the grid has a bbox. */
  local?: boolean
}

/** Contours every `interval` metres (offset `base`), like `gdal_contour -i`. */
export function contours(g: AnalysisGrid, opts: ContourOptions): ContourCollection {
  const { heights: h, nx, ny, dxM, dyM } = g
  const base = opts.base ?? 0
  let lo = Infinity, hi = -Infinity
  for (let k = 0; k < nx * ny; k++) { const v = h[k]; if (Number.isFinite(v)) { if (v < lo) lo = v; if (v > hi) hi = v } }
  const useLonLat = !!g.bbox4326 && !opts.local
  const features: ContourFeature[] = []
  if (lo <= hi && opts.interval > 0) {
    for (let level = base + Math.ceil((lo - base) / opts.interval) * opts.interval; level <= hi; level += opts.interval) {
      for (const line of traceLevel(h, nx, ny, level)) {
        const coords = line.pts.map(([px, py]) => {
          const x = (px + 0.5) * dxM, y = (ny - 0.5 - py) * dyM
          return useLonLat ? localToLonLat(g, x, y) : [x, y] as [number, number]
        })
        features.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: coords }, properties: { elev: level, closed: line.closed } })
      }
    }
  }
  return {
    type: 'FeatureCollection', features, coordinates: useLonLat ? 'lonlat' : 'local',
    provenance: derivedProvenance(g.provenance, `marching squares contours every ${opts.interval} m`),
  }
}

/**
 * Polylines of one level in pixel coords (integers = cell centres).
 *
 * A port of GDAL 3.10.2's marching squares (alg/marching_squares: square.h,
 * segment_merger.h, contour_generator.h, utility.h fudge), so line counts and
 * shapes match gdal_contour exactly:
 *  - squares run over cell centres, one row at a time, with NaN outside the grid;
 *    a square with NaN corners is split into four sub-squares around its centre
 *    (that is what carries lines out to the raster boundary);
 *  - a corner is high when level < fudge(value): values within 1e-6 of the level are
 *    nudged up, except when the level is the grid minimum (GDAL's minLevel);
 *  - saddles always give LEFT-LOWER + RIGHT-UPPER;
 *  - segments are merged by exact end-point equality, and a line that receives no
 *    segment during a row is emitted; zero-length segments are dropped.
 */
export function traceLevel(src: ArrayLike<number>, W: number, H: number, level: number): Array<{ pts: [number, number][]; closed: boolean }> {
  let minLevel = Infinity
  for (let k = 0; k < W * H; k++) { const v = src[k]; if (v < minLevel) minLevel = v }
  const fudge = (v: number): number => (level === minLevel ? v : Math.abs(level - v) < 1e-6 ? v + 1e-6 : v)
  type P = [number, number]
  const eq = (a: P, b: P): boolean => a[0] === b[0] && a[1] === b[1]
  interface Line { ls: P[]; merged: boolean }
  let lines: Line[] = []
  const out: Array<{ pts: [number, number][]; closed: boolean }> = []
  const emit = (l: Line): void => {
    // GDAL coords (cell centre = index + 0.5) -> ours (cell centre = index).
    const pts = l.ls.map(([x, y]) => [x - 0.5, y - 0.5] as P)
    out.push({ pts, closed: eq(l.ls[0], l.ls[l.ls.length - 1]) })
  }
  const remove = (l: Line): void => { lines = lines.filter((x) => x !== l) }
  const closeIfRing = (l: Line): void => { if (eq(l.ls[0], l.ls[l.ls.length - 1])) { emit(l); remove(l) } }
  const addSegment = (start: P, end: P): void => {
    if (eq(start, end)) return
    let it: Line | undefined
    let idx = 0
    for (; idx < lines.length; idx++) {
      const l = lines[idx], back = l.ls[l.ls.length - 1], front = l.ls[0]
      if (eq(back, end)) { l.ls.push(start); l.merged = true; it = l; break }
      if (eq(front, end)) { l.ls.unshift(start); l.merged = true; it = l; break }
      if (eq(back, start)) { l.ls.push(end); l.merged = true; it = l; break }
      if (eq(front, start)) { l.ls.unshift(end); l.merged = true; it = l; break }
    }
    if (!it) { lines.push({ ls: [start, end], merged: true }); return }
    for (let o = idx + 1; o < lines.length; o++) {
      const other = lines[o]
      const itBack = it.ls[it.ls.length - 1], itFront = it.ls[0]
      const oBack = other.ls[other.ls.length - 1], oFront = other.ls[0]
      if (eq(itBack, oFront)) {
        it.ls.pop(); it.ls.push(...other.ls); it.merged = true; remove(other); closeIfRing(it)
        break
      } else if (eq(oBack, itFront)) {
        it.ls.shift(); other.ls.push(...it.ls); other.merged = true; remove(it); closeIfRing(other)
        break
      } else if (eq(itBack, oBack)) {
        it.ls.pop(); for (let r = other.ls.length - 1; r >= 0; r--) it.ls.push(other.ls[r])
        it.merged = true; remove(other); closeIfRing(it)
        break
      } else if (eq(itFront, oFront)) {
        it.ls.shift(); for (const q of other.ls) it.ls.unshift(q)
        it.merged = true; remove(other); closeIfRing(it)
        break
      }
    }
  }
  // interpolate_ of square.h: with needSplit, interpolate from the edge midpoint.
  const interp = (x1: number, x2: number, y1: number, y2: number, needSplit: boolean): number => {
    if (needSplit) {
      const xm = 0.5 * (x1 + x2), ym = 0.5 * (y1 + y2)
      const fy1 = fudge(y1), fym = fudge(ym)
      if ((fy1 < level && level < fym) || (fy1 > level && level > fym)) { x2 = xm; y2 = ym } else { x1 = xm; y1 = ym }
    }
    const fy1 = fudge(y1)
    const ratio = (level - fy1) / (fudge(y2) - fy1)
    return x1 * (1 - ratio) + x2 * ratio
  }
  // Valued point [x, y, value]; corners upper-left, upper-right, lower-left, lower-right.
  type V = [number, number, number]
  const square = (ul: V, ur: V, ll: V, lr: V, split: boolean): void => {
    const nan = (Number.isNaN(ul[2]) ? 1 : 0) + (Number.isNaN(ur[2]) ? 1 : 0) + (Number.isNaN(ll[2]) ? 1 : 0) + (Number.isNaN(lr[2]) ? 1 : 0)
    if (nan === 4) return
    if (nan) {
      const mid = (a: number, b: number): number => (Number.isNaN(a) ? b : Number.isNaN(b) ? a : 0.5 * (a + b))
      const z = (v: number): number => (Number.isNaN(v) ? 0 : v)
      const c: V = [0.5 * (ul[0] + lr[0]), 0.5 * (ul[1] + lr[1]), (z(ll[2]) + z(ul[2]) + z(lr[2]) + z(ur[2])) / (4 - nan)]
      const lc: V = [ul[0], 0.5 * (ul[1] + ll[1]), mid(ul[2], ll[2])]
      const loc: V = [0.5 * (ll[0] + lr[0]), ll[1], mid(lr[2], ll[2])]
      const rc: V = [ur[0], 0.5 * (ur[1] + lr[1]), mid(lr[2], ur[2])]
      const uc: V = [0.5 * (ul[0] + ur[0]), ul[1], mid(ul[2], ur[2])]
      if (!Number.isNaN(ul[2])) square(ul, uc, lc, c, true)
      if (!Number.isNaN(ur[2])) square(uc, ur, c, rc, true)
      if (!Number.isNaN(ll[2])) square(lc, c, ll, loc, true)
      if (!Number.isNaN(lr[2])) square(c, rc, loc, lr, true)
      return
    }
    const mn = Math.min(ul[2], ur[2], ll[2], lr[2]), mx = Math.max(ul[2], ur[2], ll[2], lr[2])
    // LevelGenerator.range(min, max): empty when min == max, else levels in [fudge(min), fudge(max)].
    if (mn === mx || level < fudge(mn) || level > fudge(mx)) return
    const UL = 1, LL = 2, LR = 4, UR = 8
    const cs = (level < fudge(ul[2]) ? UL : 0) | (level < fudge(ll[2]) ? LL : 0) | (level < fudge(lr[2]) ? LR : 0) | (level < fudge(ur[2]) ? UR : 0)
    const ns = !split
    const left = (): P => [ul[0], interp(ll[1], ul[1], ll[2], ul[2], ns)]
    const lower = (): P => [interp(ll[0], lr[0], ll[2], lr[2], ns), ll[1]]
    const right = (): P => [ur[0], interp(lr[1], ur[1], lr[2], ur[2], ns)]
    const upper = (): P => [interp(ul[0], ur[0], ul[2], ur[2], ns), ul[1]]
    switch (cs) {
      case 0: case 15: return
      case UL: addSegment(upper(), left()); return
      case LL: addSegment(left(), lower()); return
      case LR: addSegment(lower(), right()); return
      case UR: addSegment(right(), upper()); return
      case UL | LL: addSegment(upper(), lower()); return
      case LL | LR: addSegment(left(), right()); return
      case LR | UR: addSegment(lower(), upper()); return
      case UR | UL: addSegment(right(), left()); return
      case 15 & ~UL: addSegment(left(), upper()); return
      case 15 & ~LL: addSegment(lower(), left()); return
      case 15 & ~LR: addSegment(right(), lower()); return
      case 15 & ~UR: addSegment(upper(), right()); return
      default: addSegment(left(), lower()); addSegment(right(), upper()) // saddles
    }
  }
  const at = (row: number, col: number): number => (row < 0 || row >= H || col < 0 || col >= W ? NaN : src[row * W + col])
  for (let line = 0; line <= H; line++) {
    for (const l of lines) l.merged = false
    for (let col = -1; col < W; col++) {
      square(
        [col + 0.5, line - 0.5, at(line - 1, col)], [col + 1.5, line - 0.5, at(line - 1, col + 1)],
        [col + 0.5, line + 0.5, at(line, col)], [col + 1.5, line + 0.5, at(line, col + 1)], false,
      )
    }
    const keep: Line[] = []
    for (const l of lines) { if (l.merged) keep.push(l); else emit(l) }
    lines = keep
  }
  for (const l of lines) emit(l)
  return out
}
