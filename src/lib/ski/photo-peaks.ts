// ─── photo-peaks ──────────────────────────────────────────────────────────────
// PURE helpers for labelling peaks on a phone photo, browser-only:
//   • readExifGps   — minimal JPEG EXIF reader (GPS, heading, 35 mm focal).
//   • segmentSky    — sky/terrain boundary per column, no ML: top-down scan,
//                     sky = bright & bluish, boundary = first strong gradient.
//   • parsePeaks    — GeoJSON points (name + ele) or Overpass natural=peak.
//   • labelPeaks    — project peaks with a solved pose, keep the visible ones.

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

export function isHeic(b: Uint8Array): boolean {
  if (b.length < 12) return false
  const tag = String.fromCharCode(b[4], b[5], b[6], b[7])
  const brand = String.fromCharCode(b[8], b[9], b[10], b[11])
  return tag === 'ftyp' && /^(heic|heix|hevc|mif1|msf1|heim|heis)$/.test(brand)
}

export function readExifGps(b: Uint8Array): ExifResult {
  if (isHeic(b)) return { ok: false, reason: 'heic' }
  if (b[0] !== 0xff || b[1] !== 0xd8) return { ok: false, reason: 'not-jpeg' }
  let p = 2
  while (p + 4 <= b.length) {
    if (b[p] !== 0xff) break
    const marker = b[p + 1]
    if (marker === 0xda || marker === 0xd9) break
    const len = (b[p + 2] << 8) | b[p + 3]
    if (marker === 0xe1 && b[p + 4] === 0x45 && b[p + 5] === 0x78 && b[p + 6] === 0x69 && b[p + 7] === 0x66) {
      const gps = parseTiff(b, p + 10)
      return gps ? { ok: true, gps } : { ok: false, reason: 'no-gps' }
    }
    p += 2 + len
  }
  return { ok: false, reason: 'no-gps' }
}

function parseTiff(b: Uint8Array, t: number): ExifGps | null {
  const le = b[t] === 0x49
  const u16 = (o: number): number => (le ? b[t + o] | (b[t + o + 1] << 8) : (b[t + o] << 8) | b[t + o + 1])
  const u32 = (o: number): number => (le
    ? (b[t + o] | (b[t + o + 1] << 8) | (b[t + o + 2] << 16)) + b[t + o + 3] * 0x1000000
    : ((b[t + o + 1] << 16) | (b[t + o + 2] << 8) | b[t + o + 3]) + b[t + o] * 0x1000000)
  const rat = (o: number): number => { const d = u32(o + 4); return d ? u32(o) / d : NaN }
  type Entry = { type: number; count: number; valOff: number }
  const readIfd = (off: number): Map<number, Entry> => {
    const m = new Map<number, Entry>()
    if (t + off + 2 > b.length) return m
    const n = u16(off)
    for (let i = 0; i < n; i++) {
      const e = off + 2 + i * 12
      if (t + e + 12 > b.length) break
      const type = u16(e + 2), count = u32(e + 4)
      const size = ({ 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1, 9: 4, 10: 8 } as Record<number, number>)[type] ?? 1
      m.set(u16(e), { type, count, valOff: size * count > 4 ? u32(e + 8) : e + 8 })
    }
    return m
  }
  const ifd0 = readIfd(u32(4))
  const gpsPtr = ifd0.get(0x8825)
  if (!gpsPtr) return null
  const g = readIfd(u32(gpsPtr.valOff))
  const ascii = (tag: number): string => { const e = g.get(tag); return e ? String.fromCharCode(b[t + e.valOff]) : '' }
  const dms = (tag: number): number => {
    const e = g.get(tag)
    if (!e || e.count < 3) return NaN
    return rat(e.valOff) + rat(e.valOff + 8) / 60 + rat(e.valOff + 16) / 3600
  }
  let lat = dms(2), lon = dms(4)
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null
  if (ascii(1) === 'S') lat = -lat
  if (ascii(3) === 'W') lon = -lon
  const out: ExifGps = { lat, lon }
  const alt = g.get(6)
  if (alt) { const a = rat(alt.valOff); if (Number.isFinite(a)) out.altM = g.get(5) && b[t + g.get(5)!.valOff] === 1 ? -a : a }
  const dir = g.get(0x11)
  if (dir) { const d = rat(dir.valOff); if (Number.isFinite(d)) out.headingDeg = d }
  const exifPtr = ifd0.get(0x8769)
  if (exifPtr) {
    const f35 = readIfd(u32(exifPtr.valOff)).get(0xa405)
    if (f35) { const f = u16(f35.valOff); if (f > 0) out.hfovDeg = (2 * Math.atan(36 / (2 * f))) / (Math.PI / 180) }
  }
  return out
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
