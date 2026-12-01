// ─── flood-official/snczi ─────────────────────────────────────────────────────
// Official flood zones (SNCZI, MITECO) over the building footprint and its plot,
// from the IDEE INSPIRE WMS (CORS `*`, FREE, client-only — ADR D-343).
//
// Method (the WFS did not answer and the old mapama endpoints are dead):
//  1. Plot = footprint bbox grown by `plotMarginM` (default 20 m).
//  2. Per return period (T10, T100, T500, marine T100) one GetMap PNG over the
//     plot at ~`targetCellM` m/px (default 1 m, capped at `maxPx` per side).
//     A pixel is "in zone" when its alpha > 0 (the layer paints only the zone).
//  3. Pixel centres inside the footprint polygon (even-odd over all rings) are
//     counted: area m² = hit pixels × pixel area; % = hit / inside pixels.
//     Accuracy is one pixel along the edge (≈ cell size × perimeter).
//  4. Depth: GetFeatureInfo (JSON, HTML fallback) at ≤ `depthPoints` (25)
//     zone pixels spread across the footprint, concurrency 4; max reported.
// Outside SNCZI coverage the answer is "no official data", never 0.

import type { Provenance } from '../elevation/types'
import {
  buildGetFeatureInfoUrl, buildGetMapUrl, parseGfiHtml, parseGfiJson, type BboxWSEN,
} from '../../layers/getfeatureinfo'

export const SNCZI_WMS = 'https://servicios.idee.es/wms-inspire/riesgos-naturales/inundaciones'
export const SNCZI_ATTRIBUTION = '© Ministerio para la Transición Ecológica y el Reto Demográfico (MITECO) – SNCZI'
export const SNCZI_LICENCE = 'CC BY 4.0'

export type FloodPeriod = 'T10' | 'T100' | 'T500' | 'MarinaT100'
export const SNCZI_LAYERS: Record<FloodPeriod, string> = {
  T10: 'NZ.Flood.FluvialT10',
  T100: 'NZ.Flood.FluvialT100',
  T500: 'NZ.Flood.FluvialT500',
  MarinaT100: 'NZ.Flood.MarinaT100',
}

/**
 * Simplified mainland Spain ([lon, lat], ~40 vertices, coast buffered seaward,
 * Portuguese and French borders followed to ~10 km). Not a legal boundary.
 */
export const SPAIN_MAINLAND: ReadonlyArray<readonly [number, number]> = [
  [-9.4, 43.3], [-7.7, 43.85], [-4.5, 43.6], [-1.8, 43.6], [-1.78, 43.37], [-1.4, 43.05], [-0.3, 42.8],
  [0.7, 42.85], [1.7, 42.5], [2.5, 42.35], [3.17, 42.43], [3.4, 42.3], [3.4, 41.8], [1.0, 40.7],
  [0.2, 39.6], [0.4, 38.8], [-0.3, 37.6], [-2.0, 36.6], [-4.5, 36.4], [-5.6, 35.9], [-6.0, 36.0],
  [-6.4, 36.7], [-7.45, 37.15], [-7.5, 37.5], [-7.0, 38.0], [-7.3, 38.4], [-7.0, 38.9], [-7.5, 39.6],
  [-7.05, 39.65], [-6.8, 40.3], [-6.9, 41.0], [-6.2, 41.6], [-6.6, 41.95], [-8.2, 42.15], [-8.9, 41.85],
  [-9.4, 42.0], [-9.4, 43.3],
]

/** Islands and the African cities — [w, s, e, n]. */
export const SNCZI_COVERAGE: BboxWSEN[] = [
  [1.1, 38.6, 4.4, 40.1],
  [-18.3, 27.5, -13.3, 29.5],
  [-5.4, 35.86, -5.27, 35.93],
  [-2.98, 35.26, -2.92, 35.33],
]

export type Ring = ReadonlyArray<readonly [number, number]>

export interface FloodRow {
  period: FloodPeriod
  layer: string
  /** null = the request failed (no answer, not "dry"). */
  hit: boolean | null
  areaM2: number | null
  pctFootprint: number | null
  /** Zone area in the whole plot rectangle (footprint + margin). */
  plotAreaM2: number | null
  plotPct: number | null
  /** Depth sampled at points strictly inside the building footprint (zone pixels only). */
  depthBuilding?: DepthStats
  /** Depth sampled over the whole plot rectangle (may be a channel or street, not the building). */
  depthPlot?: DepthStats
  error?: string
}

export interface DepthStats {
  /** null when no sampled point returned a depth. */
  medianM: number | null
  maxM: number | null
  /** Points that returned a depth / points queried (NO DATA inside a mapped zone stays visible). */
  nWithData: number
  nSampled: number
}

export function depthStats(values: ReadonlyArray<number | null>): DepthStats {
  const v = values.filter((x): x is number => x !== null).sort((a, b) => a - b)
  const mid = v.length >> 1
  return {
    medianM: v.length ? (v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2) : null,
    maxM: v.length ? v[v.length - 1] : null,
    nWithData: v.length,
    nSampled: values.length,
  }
}

/**
 * Up to `n` pixels spread over the 2D extent of `px` (raster indices): a
 * stratified g×g grid over their bounding box, one pixel per cell (the one
 * closest to the cell centre), topped up evenly from the rest. Raster-order
 * stepping is NOT used: it collapses onto a single column.
 */
export function spreadSample(px: ReadonlyArray<number>, width: number, n: number): number[] {
  if (px.length <= n) return [...px]
  let i0 = Infinity, i1 = -Infinity, j0 = Infinity, j1 = -Infinity
  for (const p of px) {
    const i = p % width, j = Math.floor(p / width)
    if (i < i0) i0 = i; if (i > i1) i1 = i; if (j < j0) j0 = j; if (j > j1) j1 = j
  }
  const g = Math.max(1, Math.round(Math.sqrt(n)))
  const cw = (i1 - i0 + 1) / g, ch = (j1 - j0 + 1) / g
  const best = new Map<number, { p: number; d: number }>()
  for (const p of px) {
    const i = p % width, j = Math.floor(p / width)
    const ci = Math.min(g - 1, Math.floor((i - i0) / cw)), cj = Math.min(g - 1, Math.floor((j - j0) / ch))
    const d = (i + 0.5 - (i0 + (ci + 0.5) * cw)) ** 2 + (j + 0.5 - (j0 + (cj + 0.5) * ch)) ** 2
    const key = cj * g + ci
    const cur = best.get(key)
    if (!cur || d < cur.d) best.set(key, { p, d })
  }
  const out = [...best.values()].map((b) => b.p).slice(0, n)
  if (out.length < n) {
    const taken = new Set(out)
    const rest = px.filter((p) => !taken.has(p))
    const k = n - out.length
    for (let t = 0; t < k; t++) out.push(rest[Math.floor(((t + 0.5) * rest.length) / k)])
  }
  return out
}

export interface FloodOfficialResult {
  status: 'ok' | 'no-data'
  reason?: 'outside-coverage' | 'service-unavailable' | 'empty-footprint'
  rows: FloodRow[]
  plotBbox4326: BboxWSEN | null
  footprintAreaM2: number
  cellM: number
  grid: { width: number; height: number } | null
  provenance: Provenance
}

export interface DecodedImage { data: Uint8ClampedArray | Uint8Array; width: number; height: number }

export interface FloodIO {
  fetch: (input: string, init?: RequestInit) => Promise<Response>
  decodeImage: (url: string, signal?: AbortSignal) => Promise<DecodedImage>
  now?: () => Date
}

export interface FloodOptions {
  plotMarginM?: number
  targetCellM?: number
  maxPx?: number
  depthPoints?: number
  concurrency?: number
  periods?: FloodPeriod[]
  baseUrl?: string
  signal?: AbortSignal
}

const M_PER_DEG = 111_320

export function snczCovers(lat: number, lon: number): boolean {
  if (insideRings(lon, lat, [SPAIN_MAINLAND])) return true
  return SNCZI_COVERAGE.some(([w, s, e, n]) => lon >= w && lon <= e && lat >= s && lat <= n)
}

/** Even-odd point-in-polygon over all rings (outer + holes). */
export function insideRings(lon: number, lat: number, rings: ReadonlyArray<Ring>): boolean {
  let inside = false
  for (const r of rings) {
    for (let a = 0, b = r.length - 1; a < r.length; b = a++) {
      const [xa, ya] = r[a]
      const [xb, yb] = r[b]
      if ((ya > lat) !== (yb > lat) && lon < ((xb - xa) * (lat - ya)) / (yb - ya) + xa) inside = !inside
    }
  }
  return inside
}

/** Signed-area sum of the rings in m² (holes subtract when wound opposite; abs per ring with even-odd sign). */
export function ringsAreaM2(rings: ReadonlyArray<Ring>): number {
  if (!rings.length || !rings[0].length) return 0
  const lat0 = rings[0][0][1]
  const kx = M_PER_DEG * Math.cos((lat0 * Math.PI) / 180)
  const areas = rings.map((r) => {
    let s = 0
    for (let a = 0, b = r.length - 1; a < r.length; b = a++) s += r[b][0] * kx * r[a][1] * M_PER_DEG - r[a][0] * kx * r[b][1] * M_PER_DEG
    return Math.abs(s / 2)
  })
  // first ring = outer; any ring contained in another counts as a hole
  let total = 0
  rings.forEach((r, k) => {
    const [x, y] = r[0]
    const depth = rings.filter((o, m) => m !== k && insideRings(x, y, [o])).length
    total += depth % 2 === 0 ? areas[k] : -areas[k]
  })
  return Math.max(0, total)
}

export function plotBbox(rings: ReadonlyArray<Ring>, marginM: number): BboxWSEN {
  let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity
  for (const r of rings) for (const [x, y] of r) { w = Math.min(w, x); e = Math.max(e, x); s = Math.min(s, y); n = Math.max(n, y) }
  const dLat = marginM / M_PER_DEG
  const dLon = marginM / (M_PER_DEG * Math.cos((((s + n) / 2) * Math.PI) / 180))
  return [w - dLon, s - dLat, e + dLon, n + dLat]
}

export function snczProvenance(now: Date, cellM: number, requestUrl?: string): Provenance {
  return {
    sourceId: 'snczi-inspire',
    sourceLabel: 'SNCZI flood hazard zones (IDEE INSPIRE WMS)',
    licence: SNCZI_LICENCE,
    attribution: SNCZI_ATTRIBUTION,
    retrievedAt: now.toISOString(),
    sourceDate: 'not stated by the service (current SNCZI release)',
    resolutionM: cellM,
    crs: 4326,
    verticalDatum: 'unknown',
    surface: 'DTM',
    method: `WMS GetMap zone mask (alpha > 0) sampled at pixel centres, ~${cellM.toFixed(2)} m/px; WMS GetFeatureInfo depth at ≤ 25 points in the building and ≤ 25 in the plot`,
    limitations: [
      `Area accuracy ±1 pixel (~${cellM.toFixed(1)} m) along the footprint edge`,
      'Building depth: median and max of points strictly inside the footprint; plot depth: max over the plot (may be a channel or street)',
      'Official hazard map, not a forecast; the building itself is not in the hazard model',
    ],
    label: 'official',
    requestUrl,
  }
}

async function pool<T>(items: T[], n: number, fn: (t: T) => Promise<void>, signal?: AbortSignal): Promise<void> {
  let k = 0
  const run = async () => {
    while (k < items.length) {
      if (signal?.aborted) throw new DOMException('Aborted', 'AbortError')
      const it = items[k++]
      await fn(it)
    }
  }
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, run))
}

export async function fetchOfficialFlood(
  rings: ReadonlyArray<Ring>,
  io: FloodIO,
  opts: FloodOptions = {},
): Promise<FloodOfficialResult> {
  const now = (io.now ?? (() => new Date()))()
  const footprintAreaM2 = ringsAreaM2(rings)
  const empty = (reason: FloodOfficialResult['reason'], cellM = 0): FloodOfficialResult => ({
    status: 'no-data', reason, rows: [], plotBbox4326: null, footprintAreaM2, cellM, grid: null,
    provenance: snczProvenance(now, cellM),
  })
  if (!rings.length || !rings[0].length || footprintAreaM2 <= 0) return empty('empty-footprint')
  const base = opts.baseUrl ?? SNCZI_WMS
  const margin = opts.plotMarginM ?? 20
  const bbox = plotBbox(rings, margin)
  const cLat = (bbox[1] + bbox[3]) / 2
  const cLon = (bbox[0] + bbox[2]) / 2
  if (!snczCovers(cLat, cLon)) return empty('outside-coverage')

  const kx = M_PER_DEG * Math.cos((cLat * Math.PI) / 180)
  const wM = (bbox[2] - bbox[0]) * kx
  const hM = (bbox[3] - bbox[1]) * M_PER_DEG
  const maxPx = opts.maxPx ?? 256
  const target = opts.targetCellM ?? 1
  const cellM = Math.max(target, wM / maxPx, hM / maxPx)
  const width = Math.max(8, Math.round(wM / cellM))
  const height = Math.max(8, Math.round(hM / cellM))
  const pxArea = (wM / width) * (hM / height)

  // which pixel centres lie in the footprint
  const inside = new Uint8Array(width * height)
  let insideCount = 0
  for (let j = 0; j < height; j++) {
    const lat = bbox[3] - ((j + 0.5) / height) * (bbox[3] - bbox[1])
    for (let i = 0; i < width; i++) {
      const lon = bbox[0] + ((i + 0.5) / width) * (bbox[2] - bbox[0])
      if (insideRings(lon, lat, rings)) { inside[j * width + i] = 1; insideCount++ }
    }
  }

  // strictly inside: the pixel and its 4 neighbours are in the footprint, so a
  // depth read never comes from the edge cell next to a channel or street
  const strict = new Uint8Array(width * height)
  let strictCount = 0
  for (let j = 1; j < height - 1; j++) {
    for (let i = 1; i < width - 1; i++) {
      const p = j * width + i
      if (inside[p] && inside[p - 1] && inside[p + 1] && inside[p - width] && inside[p + width]) { strict[p] = 1; strictCount++ }
    }
  }
  const interior = strictCount > 0 ? strict : inside

  const periods = opts.periods ?? (['T10', 'T100', 'T500', 'MarinaT100'] as FloodPeriod[])
  const depthPoints = opts.depthPoints ?? 25
  const concurrency = opts.concurrency ?? 4
  const rows: FloodRow[] = periods.map((period) => ({
    period, layer: SNCZI_LAYERS[period], hit: null, areaM2: null, pctFootprint: null, plotAreaM2: null, plotPct: null,
  }))
  const hitPixels = new Map<FloodPeriod, { building: number[]; plot: number[] }>()
  let firstUrl: string | undefined

  await pool(rows, concurrency, async (row) => {
    const url = buildGetMapUrl(base, { layer: row.layer, bbox4326: bbox, width, height })
    firstUrl ??= url
    try {
      const img = await io.decodeImage(url, opts.signal)
      if (img.width !== width || img.height !== height) throw new Error(`unexpected image size ${img.width}×${img.height}`)
      let inHit = 0, plotHit = 0
      const building: number[] = []
      const plot: number[] = []
      for (let p = 0; p < width * height; p++) {
        if (img.data[p * 4 + 3] === 0) continue
        plotHit++
        plot.push(p)
        if (inside[p]) inHit++
        if (interior[p]) building.push(p)
      }
      row.hit = inHit > 0
      row.areaM2 = inHit * pxArea
      row.pctFootprint = insideCount ? (inHit / insideCount) * 100 : 0
      row.plotAreaM2 = plotHit * pxArea
      row.plotPct = (plotHit / (width * height)) * 100
      hitPixels.set(row.period, { building, plot })
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') throw err
      row.error = (err as Error)?.message ?? String(err)
    }
  }, opts.signal)

  if (rows.every((r) => r.hit === null)) {
    const r = empty('service-unavailable', cellM)
    r.rows = rows
    return r
  }

  // depth at up to N zone pixels per period, building and plot kept apart
  const pick = (px: number[]): number[] => spreadSample(px, width, depthPoints)
  const plan: Array<{ row: FloodRow; building: number[]; plot: number[] }> = []
  const jobs: Array<{ row: FloodRow; p: number }> = []
  const values = new Map<FloodRow, Map<number, number | null>>()
  for (const row of rows) {
    const px = hitPixels.get(row.period)
    if (!px || !px.plot.length) continue
    const entry = { row, building: row.hit ? pick(px.building) : [], plot: pick(px.plot) }
    plan.push(entry)
    const seen = new Set<number>()
    for (const p of [...entry.building, ...entry.plot]) if (!seen.has(p)) { seen.add(p); jobs.push({ row, p }) }
    values.set(row, new Map())
  }
  await pool(jobs, concurrency, async ({ row, p }) => {
    const url = buildGetFeatureInfoUrl(base, {
      layer: row.layer, bbox4326: bbox, width, height, i: p % width, j: Math.floor(p / width),
    })
    try {
      const res = await io.fetch(url, { signal: opts.signal })
      if (!res.ok) return
      const text = await res.text()
      values.get(row)!.set(p, (parseGfiJson(text) ?? parseGfiHtml(text)).value)
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') throw err
    }
  }, opts.signal)
  for (const { row, building, plot } of plan) {
    const got = values.get(row)!
    // a point whose request failed is not "sampled": only answered points count
    const answered = (px: number[]) => px.filter((p) => got.has(p)).map((p) => got.get(p)!)
    if (building.length) row.depthBuilding = depthStats(answered(building))
    row.depthPlot = depthStats(answered(plot))
  }

  return {
    status: 'ok', rows, plotBbox4326: bbox, footprintAreaM2, cellM,
    grid: { width, height }, provenance: snczProvenance(now, cellM, firstUrl),
  }
}
