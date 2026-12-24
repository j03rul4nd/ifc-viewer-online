// ─── photo-peaks ──────────────────────────────────────────────────────────────
// PURE helpers for labelling peaks on a phone photo, browser-only:
//   • readExifGps   — GPS, heading and 35 mm focal of a JPEG (evidence/meta).
//   • segmentSky    — sky/terrain boundary per column, no ML: top-down scan,
//                     sky = bright & bluish, boundary = first strong gradient.
//   • parsePeaks    — GeoJSON points (name + ele) or Overpass natural=peak.
//   • labelPeaks    — project peaks with a solved pose, keep the visible ones.

import { altitude, degrees, isHeic, num, rawPhoto, text } from '../evidence/meta'
import { anglesToPixel, horizonAngleAt, type CameraPose, type HorizonProfile } from './skyline-match'

// ── EXIF ─────────────────────────────────────────────────────────────────────

export interface ExifGps {
  lat: number
  lon: number
  altM?: number
  /** GPSImgDirection, degrees from north (true or magnetic, as recorded). */
  headingDeg?: number
  /** Horizontal FOV from FocalLengthIn35mmFilm (landscape assumption). */
  hfovDeg?: number
}

export type ExifResult = { ok: true; gps: ExifGps } | { ok: false; reason: 'heic' | 'not-jpeg' | 'no-gps' }

export function readExifGps(b: Uint8Array): ExifResult {
  if (isHeic(b)) return { ok: false, reason: 'heic' }
  const { kind, exif } = rawPhoto(b)
  if (kind !== 'jpeg') return { ok: false, reason: 'not-jpeg' }
  const g = exif?.gps
  let lat = degrees(g, 2), lon = degrees(g, 4)
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return { ok: false, reason: 'no-gps' }
  if (text(g, 1)?.[0] === 'S') lat = -lat
  if (text(g, 3)?.[0] === 'W') lon = -lon
  const gps: ExifGps = { lat, lon }, alt = altitude(g), dir = num(g, 0x11), f = num(exif?.photo, 0xa405)
  if (alt !== null) gps.altM = alt
  if (dir !== undefined && Number.isFinite(dir)) gps.headingDeg = dir
  if (f !== undefined && f > 0) gps.hfovDeg = (2 * Math.atan(36 / (2 * f))) / (Math.PI / 180)
  return { ok: true, gps }
}

// ── Sky segmentation v1 ──────────────────────────────────────────────────────

/**
 * Per column, the first row (top-down) where the pixel stops looking like sky:
 * either a strong vertical brightness drop or a pixel that is neither bright
 * nor bluish. NaN for columns whose top pixel is already not sky.
 */
export function segmentSky(rgba: ArrayLike<number>, w: number, h: number, o: { gradient?: number } = {}): Float32Array {
  const grad = o.gradient ?? 40
  const lum = (i: number): number => 0.299 * rgba[i] + 0.587 * rgba[i + 1] + 0.114 * rgba[i + 2]
  const skyLike = (i: number): boolean => {
    const r = rgba[i], g = rgba[i + 1], bl = rgba[i + 2]
    const l = lum(i)
    return (bl >= r && bl + 10 >= g && l > 90) || l > 200
  }
  const rows = new Float32Array(w)
  for (let x = 0; x < w; x++) {
    if (!skyLike(x * 4)) { rows[x] = NaN; continue }
    let y = 1
    for (; y < h; y++) {
      const i = (y * w + x) * 4
      // Look 2 rows down for the drop (softens JPEG blur at the ridge).
      const j = (Math.min(h - 1, y + 1) * w + x) * 4
      if (!skyLike(i) || lum((y - 1) * w * 4 + x * 4) - lum(j) > grad) break
    }
    rows[x] = y >= h ? NaN : y
  }
  // Median filter (5) to remove isolated spikes from wires, birds, poles.
  const out = new Float32Array(w)
  for (let x = 0; x < w; x++) {
    const win: number[] = []
    for (let k = -2; k <= 2; k++) { const v = rows[x + k]; if (x + k >= 0 && x + k < w && Number.isFinite(v)) win.push(v) }
    win.sort((a, b) => a - b)
    out[x] = win.length ? win[win.length >> 1] : NaN
  }
  return out
}

// ── Peaks ────────────────────────────────────────────────────────────────────

export interface Peak { name: string; lat: number; lon: number; eleM: number }

/** GeoJSON FeatureCollection of Points with properties name + ele. */
export function parsePeaksGeoJson(json: unknown): Peak[] {
  const feats = (json as { features?: unknown[] })?.features
  if (!Array.isArray(feats)) return []
  const out: Peak[] = []
  for (const f of feats as Array<{ geometry?: { type?: string; coordinates?: number[] }; properties?: Record<string, unknown> }>) {
    const c = f?.geometry?.type === 'Point' ? f.geometry.coordinates : undefined
    const name = f?.properties?.name
    const ele = Number(f?.properties?.ele)
    if (c && typeof name === 'string' && name && Number.isFinite(ele)) out.push({ name, lon: c[0], lat: c[1], eleM: ele })
  }
  return out
}

export function overpassPeaksQuery(lat: number, lon: number, radiusM: number): string {
  return `[out:json][timeout:25];node(around:${Math.round(radiusM)},${lat},${lon})[natural=peak][name][ele];out;`
}

export function parseOverpassPeaks(json: unknown): Peak[] {
  const els = (json as { elements?: unknown[] })?.elements
  if (!Array.isArray(els)) return []
  const out: Peak[] = []
  for (const e of els as Array<{ lat?: number; lon?: number; tags?: Record<string, string> }>) {
    const ele = parseFloat(e?.tags?.ele ?? '')
    if (e?.tags?.name && Number.isFinite(ele) && typeof e.lat === 'number' && typeof e.lon === 'number') {
      out.push({ name: e.tags.name, lat: e.lat, lon: e.lon, eleM: ele })
    }
  }
  return out
}

export interface PeakLabel extends Peak { x: number; y: number; distanceM: number; azDeg: number; elevDeg: number }

const R = 6371000, DEG = Math.PI / 180

export function bearingDistance(lat0: number, lon0: number, lat1: number, lon1: number): { azDeg: number; distanceM: number } {
  const p0 = lat0 * DEG, p1 = lat1 * DEG, dl = (lon1 - lon0) * DEG
  const a = Math.sin((p1 - p0) / 2) ** 2 + Math.cos(p0) * Math.cos(p1) * Math.sin(dl / 2) ** 2
  const distanceM = 2 * R * Math.asin(Math.min(1, Math.sqrt(a)))
  const y = Math.sin(dl) * Math.cos(p1), x = Math.cos(p0) * Math.sin(p1) - Math.sin(p0) * Math.cos(p1) * Math.cos(dl)
  return { azDeg: ((Math.atan2(y, x) / DEG) + 360) % 360, distanceM }
}

/**
 * Peaks inside the frame and not hidden by the DEM horizon (tolerance in
 * degrees: a peak may sit slightly under the coarse DEM ridge it forms).
 */
export function labelPeaks(
  peaks: Peak[], observer: { lat: number; lon: number; eleM: number }, horizon: HorizonProfile,
  pose: CameraPose, w: number, h: number, o: { toleranceDeg?: number; maxDistM?: number } = {},
): PeakLabel[] {
  const tol = o.toleranceDeg ?? 0.4
  const out: PeakLabel[] = []
  for (const pk of peaks) {
    const { azDeg, distanceM } = bearingDistance(observer.lat, observer.lon, pk.lat, pk.lon)
    if (distanceM < 200 || (o.maxDistM && distanceM > o.maxDistM)) continue
    const drop = (distanceM * distanceM * (1 - 0.13)) / (2 * R)
    const elevDeg = Math.atan((pk.eleM - drop - observer.eleM) / distanceM) / DEG
    if (elevDeg < horizonAngleAt(horizon, azDeg) - tol) continue
    const px = anglesToPixel(azDeg, elevDeg, w, h, pose)
    if (!px || px.x < 0 || px.x > w || px.y < 0 || px.y > h) continue
    out.push({ ...pk, ...px, distanceM, azDeg, elevDeg })
  }
  return out.sort((a, b) => a.x - b.x)
}
