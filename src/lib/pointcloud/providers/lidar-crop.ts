// ─── LiDAR crop around the model ──────────────────────────────────────────────
// An official 1 km tile is ~22 M points / 300 MB. Nobody needs all of it to see
// a building in context, and a phone cannot hold it. This keeps the points
// inside a radius of the model (in the tile's own CRS), thins them to a point
// budget with a deterministic stride, and writes a compact LAS 1.2 (format 2,
// RGB) that carries its EPSG as a GeoKey — so the normal loader and its
// alignment ladder (pc-align: map-conversion / geographic rungs) place it
// exactly like any georeferenced scan. Coordinates stay absolute in the file;
// the loader subtracts its own local origin before anything reaches the GPU.
//
// Pure: no DOM, no workers. The worker wrapper feeds readers into it.

import type { PointConsumer } from '../pc-reader'

export interface CropOptions {
  centreE: number
  centreN: number
  radiusM: number
  /** Points to keep at most (after thinning). */
  maxPoints: number
  /** EPSG number written into the output GeoKeys, e.g. 25831. */
  epsg: number
  /** Thin by keeping every Nth point inside the radius (≥ 1). */
  keepEvery: number
}

/** Radii offered in the UI, metres. */
export const CROP_RADII = [150, 300] as const
/** Point budgets: phones get a lighter cloud. */
export const CROP_BUDGET = { desktop: 4_000_000, mobile: 1_200_000 } as const

/**
 * Stride so that the points expected inside the circle land near the budget.
 * Assumes uniform density over the tile(s), which is good enough for a stride.
 */
export function strideFor(totalPoints: number, tileAreaM2: number, radiusM: number, maxPoints: number): number {
  if (totalPoints <= 0 || tileAreaM2 <= 0 || maxPoints <= 0) return 1
  const circle = Math.PI * radiusM * radiusM
  const expected = totalPoints * Math.min(1, circle / tileAreaM2)
  return Math.max(1, Math.ceil(expected / maxPoints))
}

const SCALE = 0.01 // cm

/** Collects the cropped points as centimetre integers relative to the centre. */
export class CropCollector implements PointConsumer {
  private x: Int32Array
  private y: Int32Array
  private z: Int32Array
  private rgbi: Uint8Array // r g b intensity
  private cls: Uint8Array
  private n = 0
  private seen = 0
  readonly r2: number
  /** Lowest ground (class 2) Z seen, for diagnostics; null if none. */
  groundZs: number[] = []

  constructor(readonly opts: CropOptions) {
    const cap = Math.max(1, opts.maxPoints)
    this.x = new Int32Array(cap)
    this.y = new Int32Array(cap)
    this.z = new Int32Array(cap)
    this.rgbi = new Uint8Array(cap * 4)
    this.cls = new Uint8Array(cap)
    this.r2 = opts.radiusM * opts.radiusM
  }

  get count(): number { return this.n }
  get full(): boolean { return this.n >= this.x.length }

  push(x: number, y: number, z: number, r: number, g: number, b: number, intensity: number, classification: number): void {
    const dx = x - this.opts.centreE
    const dy = y - this.opts.centreN
    if (dx * dx + dy * dy > this.r2) return
    const k = this.seen++
    if (k % this.opts.keepEvery !== 0) return
    if (this.n >= this.x.length) return
    const i = this.n++
    this.x[i] = Math.round(dx / SCALE)
    this.y[i] = Math.round(dy / SCALE)
    this.z[i] = Math.round(z / SCALE)
    this.rgbi[i * 4] = r; this.rgbi[i * 4 + 1] = g; this.rgbi[i * 4 + 2] = b; this.rgbi[i * 4 + 3] = intensity
    this.cls[i] = classification
    if (classification === 2 && this.groundZs.length < 200_000 && dx * dx + dy * dy < 50 * 50) this.groundZs.push(z)
  }

  /** LAS 1.2, point format 2, GeoKeys with the EPSG. */
  toLas(): ArrayBuffer {
    return writeLas12(this.opts, this.n, (i) => ({
      x: this.x[i], y: this.y[i], z: this.z[i],
      r: this.rgbi[i * 4], g: this.rgbi[i * 4 + 1], b: this.rgbi[i * 4 + 2], intensity: this.rgbi[i * 4 + 3],
      cls: this.cls[i],
    }))
  }
}

interface RawPoint { x: number; y: number; z: number; r: number; g: number; b: number; intensity: number; cls: number }

const HEADER_SIZE = 227
const RECORD_LEN = 26

/** GeoKeyDirectory payload: projected CRS by EPSG, metres. */
export function geoKeyDirectory(epsg: number): Uint8Array {
  const keys: Array<[number, number, number, number]> = [
    [1024, 0, 1, 1],      // GTModelType = projected
    [1025, 0, 1, 1],      // GTRasterType = PixelIsArea
    [3072, 0, 1, epsg],   // ProjectedCSType
    [3076, 0, 1, 9001],   // ProjLinearUnits = metre
  ]
  const buf = new Uint8Array(8 + keys.length * 8)
  const v = new DataView(buf.buffer)
  v.setUint16(0, 1, true); v.setUint16(2, 1, true); v.setUint16(4, 0, true); v.setUint16(6, keys.length, true)
  keys.forEach((k, i) => k.forEach((val, j) => v.setUint16(8 + i * 8 + j * 2, val, true)))
  return buf
}

export function writeLas12(opts: Pick<CropOptions, 'centreE' | 'centreN' | 'epsg'>, count: number, at: (i: number) => RawPoint): ArrayBuffer {
  const geo = geoKeyDirectory(opts.epsg)
  const vlrLen = 54 + geo.byteLength
  const offsetToPoints = HEADER_SIZE + vlrLen
  const buf = new ArrayBuffer(offsetToPoints + count * RECORD_LEN)
  const v = new DataView(buf)
  const u8 = new Uint8Array(buf)
  const ascii = (off: number, s: string, len: number) => { for (let i = 0; i < len; i++) u8[off + i] = i < s.length ? s.charCodeAt(i) : 0 }

  const ox = Math.round(opts.centreE)
  const oy = Math.round(opts.centreN)
  const cx = (opts.centreE - ox) / SCALE // sub-metre remainder of the centre, in cm
  const cy = (opts.centreN - oy) / SCALE

  let minX = Infinity, minY = Infinity, minZ = Infinity, maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity
  const byReturn = [0, 0, 0, 0, 0]
  let p = offsetToPoints
  for (let i = 0; i < count; i++, p += RECORD_LEN) {
    const pt = at(i)
    const X = Math.round(pt.x + cx)
    const Y = Math.round(pt.y + cy)
    v.setInt32(p, X, true); v.setInt32(p + 4, Y, true); v.setInt32(p + 8, pt.z, true)
    v.setUint16(p + 12, pt.intensity * 256, true)
    u8[p + 14] = 0b00001001 // return 1 of 1
    u8[p + 15] = pt.cls & 0x1f
    // scan angle, user data, point source id: 0
    v.setUint16(p + 20, pt.r * 257, true); v.setUint16(p + 22, pt.g * 257, true); v.setUint16(p + 24, pt.b * 257, true)
    const wx = ox + X * SCALE, wy = oy + Y * SCALE, wz = pt.z * SCALE
    if (wx < minX) minX = wx; if (wx > maxX) maxX = wx
    if (wy < minY) minY = wy; if (wy > maxY) maxY = wy
    if (wz < minZ) minZ = wz; if (wz > maxZ) maxZ = wz
  }
  byReturn[0] = count
  if (count === 0) { minX = maxX = ox; minY = maxY = oy; minZ = maxZ = 0 }

  ascii(0, 'LASF', 4)
  u8[24] = 1; u8[25] = 2 // version 1.2
  ascii(26, 'IFC Viewer Online', 32)
  ascii(58, 'lidar-crop', 32)
  const now = new Date()
  const doy = Math.floor((Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) - Date.UTC(now.getUTCFullYear(), 0, 0)) / 86400000)
  v.setUint16(90, doy, true); v.setUint16(92, now.getUTCFullYear(), true)
  v.setUint16(94, HEADER_SIZE, true)
  v.setUint32(96, offsetToPoints, true)
  v.setUint32(100, 1, true) // number of VLRs
  u8[104] = 2 // point format
  v.setUint16(105, RECORD_LEN, true)
  v.setUint32(107, count, true)
  byReturn.forEach((c, i) => v.setUint32(111 + i * 4, c, true))
  v.setFloat64(131, SCALE, true); v.setFloat64(139, SCALE, true); v.setFloat64(147, SCALE, true)
  v.setFloat64(155, ox, true); v.setFloat64(163, oy, true); v.setFloat64(171, 0, true)
  v.setFloat64(179, maxX, true); v.setFloat64(187, minX, true)
  v.setFloat64(195, maxY, true); v.setFloat64(203, minY, true)
  v.setFloat64(211, maxZ, true); v.setFloat64(219, minZ, true)

  // VLR: LASF_Projection / 34735
  const vh = HEADER_SIZE
  ascii(vh + 2, 'LASF_Projection', 16)
  v.setUint16(vh + 18, 34735, true)
  v.setUint16(vh + 20, geo.byteLength, true)
  ascii(vh + 22, 'GeoKeyDirectoryTag', 32)
  u8.set(geo, vh + 54)
  return buf
}

export function median(values: number[]): number | null {
  if (values.length === 0) return null
  const s = [...values].sort((a, b) => a - b)
  const m = s.length >> 1
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}
