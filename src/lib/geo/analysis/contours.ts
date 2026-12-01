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

/** Polylines of one level in pixel coords (integers = cell centres). */
export function traceLevel(src: ArrayLike<number>, sx: number, sy: number, level: number): Array<{ pts: [number, number][]; closed: boolean }> {
  // Like GDAL ContourGenerate (pixel-is-area): lines run out to the raster boundary.
  // The grid is padded with a ring that repeats the edge values and sits ON the
  // boundary (pixel −0.5 / n − 0.5), so crossings along the border are traced too.
  const nx = sx + 2, ny = sy + 2
  const h = new Float64Array(nx * ny)
  for (let j = 0; j < ny; j++) {
    const jj = Math.min(Math.max(j - 1, 0), sy - 1)
    for (let i = 0; i < nx; i++) h[j * nx + i] = src[jj * sx + Math.min(Math.max(i - 1, 0), sx - 1)]
  }
  const toSrc = (p: number, n: number): number => Math.min(Math.max(p - 1, -0.5), n - 0.5)
  // Like GDAL's marching squares, a saddle always joins top–right and bottom–left
  // (checked against GDAL 3.10.2 on synthetic saddles above and below the mean).
  // Edge keys: horizontal (i,j)-(i+1,j) = 2k, vertical (i,j)-(i,j+1) = 2k+1, k = j·nx+i.
  const point = new Map<number, [number, number]>()
  const links = new Map<number, number[]>()
  const link = (a: number, b: number): void => {
    let la = links.get(a); if (!la) links.set(a, (la = [])); la.push(b)
    let lb = links.get(b); if (!lb) links.set(b, (lb = [])); lb.push(a)
  }
  // A cell equal to the level counts as above it (GDAL nudges such values up),
  // except at the grid's minimum, where GDAL still draws the lowest cells: there
  // equality counts as below (checked against GDAL 3.10.2 on IGN tiles).
  let lo = Infinity
  for (let k = 0; k < src.length; k++) if (src[k] < lo) lo = src[k]
  const eqAbove = level !== lo
  // Corners in order tl, tr, br, bl; edges top, right, bottom, left (edge e joins corner e and e+1).
  const square = (v: number[], px: number[], py: number[], keys: number[]): void => {
    const ab = v.map((val) => (eqAbove ? val >= level : val > level))
    if (ab[0] === ab[1] && ab[1] === ab[2] && ab[2] === ab[3]) return
    const es: number[] = []
    for (let e = 0; e < 4; e++) {
      const c0 = e, c1 = (e + 1) % 4
      if (ab[c0] === ab[c1]) continue
      const key = keys[e]
      if (!point.has(key)) {
        const t = v[c1] === v[c0] ? (ab[c0] ? 1 : 0) : (level - v[c0]) / (v[c1] - v[c0])
        point.set(key, [toSrc(px[c0] + t * (px[c1] - px[c0]), sx), toSrc(py[c0] + t * (py[c1] - py[c0]), sy)])
      }
      es.push(key)
    }
    if (es.length === 2) { link(es[0], es[1]); return }
    // Saddle: GDAL ignores the centre and always pairs top–right and bottom–left.
    link(keys[0], keys[1]); link(keys[2], keys[3])
  }
  for (let j = 0; j < ny - 1; j++) {
    for (let i = 0; i < nx - 1; i++) {
      const tl = h[j * nx + i], tr = h[j * nx + i + 1], br = h[(j + 1) * nx + i + 1], bl = h[(j + 1) * nx + i]
      if (!(Number.isFinite(tl) && Number.isFinite(tr) && Number.isFinite(br) && Number.isFinite(bl))) continue
      const keys = [2 * (j * nx + i), 2 * (j * nx + i + 1) + 1, 2 * ((j + 1) * nx + i), 2 * (j * nx + i) + 1]
      square([tl, tr, br, bl], [i, i + 1, i + 1, i], [j, j, j + 1, j + 1], keys)
    }
  }
  const out: Array<{ pts: [number, number][]; closed: boolean }> = []
  const used = new Set<number>()
  const walk = (start: number): number[] => {
    const chain = [start]; used.add(start)
    let cur = start
    for (;;) {
      const next = (links.get(cur) ?? []).find((n) => !used.has(n))
      if (next === undefined) break
      used.add(next); chain.push(next); cur = next
    }
    return chain
  }
  // Open lines first (start at an end), then the loops left over.
  for (const [id, l] of links) if (l.length === 1 && !used.has(id)) out.push({ pts: dedupe(walk(id).map((e) => point.get(e)!)), closed: false })
  for (const [id] of links) {
    if (used.has(id)) continue
    const chain = walk(id)
    chain.push(chain[0])
    out.push({ pts: dedupe(chain.map((e) => point.get(e)!)), closed: true })
  }
  // Degenerate lines (a single cell exactly at the level) are kept, as GDAL does.
  for (const l of out) if (l.pts.length === 1) l.pts.push([l.pts[0][0], l.pts[0][1]])
  return out
}

function dedupe(pts: [number, number][]): [number, number][] {
  const r: [number, number][] = []
  for (const p of pts) { const q = r[r.length - 1]; if (!q || Math.abs(q[0] - p[0]) > 1e-12 || Math.abs(q[1] - p[1]) > 1e-12) r.push(p) }
  return r
}
