// ─── flood-official/jrc-gsw ───────────────────────────────────────────────────
// JRC Global Surface Water occurrence (1984–2021, Landsat 30 m) inside the
// footprint, from the public XYZ PNG tiles (CORS `*`, FREE). This is how often
// water was SEEN on the ground — not a flood hazard map.
//
// Tile colour: occurrence ramps red (rare) → blue (permanent); we read
// occurrence % ≈ B / (R + B) · 100 on painted pixels, 0 on transparent ones.
// Sampling: every tile pixel whose centre is inside the footprint; when the
// footprint is smaller than a pixel, the pixel under its centroid.

import type { Provenance } from '../elevation/types'
import { insideRings, type DecodedImage, type Ring } from './snczi'

export const GSW_TILES = 'https://storage.googleapis.com/global-surface-water/tiles2021/occurrence/{z}/{x}/{y}.png'
export const GSW_ATTRIBUTION = 'Source: EC JRC/Google (Pekel et al. 2016, Nature)'

export interface GswIO {
  decodeImage: (url: string, signal?: AbortSignal) => Promise<DecodedImage>
  now?: () => Date
}

export interface GswResult {
  status: 'ok' | 'no-data'
  maxPct: number | null
  meanPct: number | null
  samples: number
  zoom: number
  provenance: Provenance
}

const lon2x = (lon: number, n: number) => ((lon + 180) / 360) * n
const lat2y = (lat: number, n: number) => {
  const r = (lat * Math.PI) / 180
  return ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n
}
const x2lon = (x: number, n: number) => (x / n) * 360 - 180
const y2lat = (y: number, n: number) => (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / n))) * 180) / Math.PI

export function occurrenceOf(r: number, b: number, a: number): number {
  if (a === 0 || r + b === 0) return 0
  return (b / (r + b)) * 100
}

export function gswProvenance(now: Date, zoom: number): Provenance {
  return {
    sourceId: 'jrc-gsw-occurrence',
    sourceLabel: 'JRC Global Surface Water — occurrence 1984–2021',
    licence: 'Free use with attribution',
    attribution: GSW_ATTRIBUTION,
    retrievedAt: now.toISOString(),
    sourceDate: '1984–2021 (tiles2021)',
    resolutionM: Math.round((40_075_016 / (256 * 2 ** zoom)) * 10) / 10,
    crs: 3857,
    verticalDatum: 'unknown',
    surface: 'mixed',
    method: 'XYZ tile pixels inside the footprint; occurrence from the tile colour ramp',
    limitations: [
      'Surface water seen by satellite, not flood hazard',
      'Occurrence read back from a colour ramp (±2 %)',
    ],
    label: 'observed',
  }
}

export async function sampleGswOccurrence(
  rings: ReadonlyArray<Ring>,
  io: GswIO,
  opts: { zoom?: number; maxTiles?: number; signal?: AbortSignal; template?: string } = {},
): Promise<GswResult> {
  const zoom = opts.zoom ?? 12
  const now = (io.now ?? (() => new Date()))()
  const prov = gswProvenance(now, zoom)
  const none: GswResult = { status: 'no-data', maxPct: null, meanPct: null, samples: 0, zoom, provenance: prov }
  if (!rings.length || !rings[0].length) return none
  const n = 2 ** zoom
  const P = n * 256
  let w = Infinity, s = Infinity, e = -Infinity, nn = -Infinity, cx = 0, cy = 0, cnt = 0
  for (const [x, y] of rings[0]) { w = Math.min(w, x); e = Math.max(e, x); s = Math.min(s, y); nn = Math.max(nn, y); cx += x; cy += y; cnt++ }
  cx /= cnt; cy /= cnt
  const px0 = Math.floor(lon2x(w, P)), px1 = Math.floor(lon2x(e, P))
  const py0 = Math.floor(lat2y(nn, P)), py1 = Math.floor(lat2y(s, P))
  const tiles = new Map<string, DecodedImage | null>()
  const tx0 = Math.floor(px0 / 256), tx1 = Math.floor(px1 / 256), ty0 = Math.floor(py0 / 256), ty1 = Math.floor(py1 / 256)
  if ((tx1 - tx0 + 1) * (ty1 - ty0 + 1) > (opts.maxTiles ?? 4)) return none
  const tpl = opts.template ?? GSW_TILES
  for (let tx = tx0; tx <= tx1; tx++) {
    for (let ty = ty0; ty <= ty1; ty++) {
      const url = tpl.replace('{z}', String(zoom)).replace('{x}', String(tx)).replace('{y}', String(ty))
      try { tiles.set(`${tx}/${ty}`, await io.decodeImage(url, opts.signal)) } catch (err) {
        if ((err as Error)?.name === 'AbortError') throw err
        tiles.set(`${tx}/${ty}`, null)
      }
    }
  }
  const read = (px: number, py: number): number | null => {
    const img = tiles.get(`${Math.floor(px / 256)}/${Math.floor(py / 256)}`)
    if (!img) return null
    const k = ((py % 256) * img.width + (px % 256)) * 4
    return occurrenceOf(img.data[k], img.data[k + 2], img.data[k + 3])
  }
  const vals: number[] = []
  for (let py = py0; py <= py1; py++) {
    for (let px = px0; px <= px1; px++) {
      if (!insideRings(x2lon(px + 0.5, P), y2lat(py + 0.5, P), rings)) continue
      const v = read(px, py)
      if (v !== null) vals.push(v)
    }
  }
  if (!vals.length) {
    const v = read(Math.floor(lon2x(cx, P)), Math.floor(lat2y(cy, P)))
    if (v !== null) vals.push(v)
  }
  if (!vals.length) return none
  return {
    status: 'ok',
    maxPct: Math.max(...vals),
    meanPct: vals.reduce((a, b) => a + b, 0) / vals.length,
    samples: vals.length,
    zoom,
    provenance: prov,
  }
}
