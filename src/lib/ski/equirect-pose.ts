// ─── 360 photo pose (pure) ──────────────────────────────────────────────────────
// Where an equirectangular photo (Insta360 .jpg export, iPhone panorama) was
// taken and which way its centre column faces:
//   - GPS from the JPEG's EXIF GPS IFD (lat/lon/alt, optional GPSImgDirection);
//   - heading/pitch/roll from XMP GPano (PoseHeadingDegrees …) when present;
//   - the inside-out sphere's yaw so the image centre looks along that heading.
// No three.js here: the runtime lives in equirect-pin.ts.

import { lonLatToScene, type SceneAnchor, type ScenePoint } from '../geo/scene-anchor'

const DEG = Math.PI / 180

export interface PhotoGps {
  lat: number
  lon: number
  altM: number | null
  /** GPSImgDirection, degrees clockwise from north (true or magnetic, as written). */
  directionDeg: number | null
}

export interface GPanoPose {
  headingDeg: number | null
  pitchDeg: number | null
  rollDeg: number | null
  projection: string | null
}

// ── EXIF GPS ─────────────────────────────────────────────────────────────────

function findExifTiff(buf: Uint8Array): number | null {
  if (buf[0] !== 0xff || buf[1] !== 0xd8) return null
  let p = 2
  while (p + 4 <= buf.length) {
    if (buf[p] !== 0xff) return null
    const marker = buf[p + 1]
    if (marker === 0xda || marker === 0xd9) return null
    const len = (buf[p + 2] << 8) | buf[p + 3]
    if (marker === 0xe1 && p + 10 <= buf.length
      && buf[p + 4] === 0x45 && buf[p + 5] === 0x78 && buf[p + 6] === 0x69 && buf[p + 7] === 0x66) {
      return p + 10
    }
    p += 2 + len
  }
  return null
}

/** Read EXIF GPS from the start of a JPEG (the first 128 KB is plenty). Null when absent. */
export function readJpegGps(buf: Uint8Array): PhotoGps | null {
  const t = findExifTiff(buf)
  if (t === null || t + 8 > buf.length) return null
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength)
  const le = buf[t] === 0x49
  const u16 = (o: number) => dv.getUint16(t + o, le)
  const u32 = (o: number) => dv.getUint32(t + o, le)
  const inRange = (o: number, n: number) => t + o + n <= buf.length
  const rational = (o: number) => { const d = u32(o + 4); return d === 0 ? NaN : u32(o) / d }

  const ifd0 = u32(4)
  if (!inRange(ifd0, 2)) return null
  let gpsOff = -1
  for (let i = 0, n = u16(ifd0); i < n; i++) {
    const e = ifd0 + 2 + i * 12
    if (!inRange(e, 12)) return null
    if (u16(e) === 0x8825) gpsOff = u32(e + 8)
  }
  if (gpsOff < 0 || !inRange(gpsOff, 2)) return null

  const tags = new Map<number, { type: number; count: number; valueOff: number }>()
  for (let i = 0, n = u16(gpsOff); i < n; i++) {
    const e = gpsOff + 2 + i * 12
    if (!inRange(e, 12)) break
    const type = u16(e + 2), count = u32(e + 4)
    const size = (type === 5 ? 8 : type === 3 ? 2 : 1) * count
    tags.set(u16(e), { type, count, valueOff: size <= 4 ? e + 8 : u32(e + 8) })
  }
  const ref = (id: number) => { const v = tags.get(id); return v ? String.fromCharCode(buf[t + v.valueOff]) : '' }
  const rationals = (id: number, n: number): number[] | null => {
    const v = tags.get(id)
    if (!v || v.type !== 5 || v.count < n || !inRange(v.valueOff, 8 * n)) return null
    return Array.from({ length: n }, (_, k) => rational(v.valueOff + 8 * k))
  }
  const dms = (a: number[] | null) => (a ? a[0] + a[1] / 60 + a[2] / 3600 : NaN)

  let lat = dms(rationals(2, 3))
  let lon = dms(rationals(4, 3))
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null
  if (ref(1) === 'S') lat = -lat
  if (ref(3) === 'W') lon = -lon
  const alt = rationals(6, 1)
  const altRef = tags.get(5)
  let altM = alt && Number.isFinite(alt[0]) ? alt[0] : null
  if (altM !== null && altRef && buf[t + altRef.valueOff] === 1) altM = -altM
  const dir = rationals(0x11, 1)
  return { lat, lon, altM, directionDeg: dir && Number.isFinite(dir[0]) ? dir[0] : null }
}

// ── XMP GPano ────────────────────────────────────────────────────────────────

/** GPano pose from an XMP packet (attribute or element form). */
export function parseGPano(xmp: string): GPanoPose {
  const num = (k: string): number | null => {
    const m = new RegExp(`GPano:${k}\\s*=\\s*"([^"]*)"|<GPano:${k}>([^<]*)<`).exec(xmp)
    const v = m ? Number(m[1] ?? m[2]) : NaN
    return Number.isFinite(v) ? v : null
  }
  const pm = /GPano:ProjectionType\s*=\s*"([^"]*)"|<GPano:ProjectionType>([^<]*)</.exec(xmp)
  return {
    headingDeg: num('PoseHeadingDegrees'),
    pitchDeg: num('PosePitchDegrees'),
    rollDeg: num('PoseRollDegrees'),
    projection: pm ? (pm[1] ?? pm[2]) : null,
  }
}

/** The XMP packet text inside a JPEG head, or null. */
export function extractXmp(buf: Uint8Array): string | null {
  const text = new TextDecoder('latin1').decode(buf)
  const a = text.indexOf('<x:xmpmeta')
  if (a < 0) return null
  const b = text.indexOf('</x:xmpmeta>', a)
  return b < 0 ? null : text.slice(a, b + 12)
}

/** Equirect images are 2:1 (allow a little rounding). */
export function looksEquirect(width: number, height: number): boolean {
  return height > 0 && Math.abs(width / height - 2) < 0.02
}

// ── Pose math ────────────────────────────────────────────────────────────────

/** Unit scene direction (x, z) of a true-north heading, honouring the anchor's plan rotation. */
export function headingToSceneDir(headingDeg: number, anchorRotationDeg: number): { x: number; z: number } {
  const h = headingDeg * DEG, g = anchorRotationDeg * DEG
  const e = Math.sin(h), n = Math.cos(h)
  const xP = e * Math.cos(g) + n * Math.sin(g)
  const yP = -e * Math.sin(g) + n * Math.cos(g)
  return { x: xP, z: -yP }
}

/**
 * Yaw (rotation about scene +Y, radians) of the inside-out sphere so the image
 * centre column (local −X for a THREE.SphereGeometry scaled by (−1, 1, 1))
 * faces `headingDeg`. `userOffsetDeg` is the manual correction, clockwise.
 */
export function sphereYaw(headingDeg: number, anchorRotationDeg: number, userOffsetDeg = 0): number {
  const d = headingToSceneDir(headingDeg + userOffsetDeg, anchorRotationDeg)
  return Math.atan2(d.z, -d.x)
}

/** Direction (scene) the sphere's image centre faces for a given yaw — the inverse check. */
export function sphereCentreDir(yawRad: number): { x: number; z: number } {
  return { x: -Math.cos(yawRad), z: Math.sin(yawRad) }
}

/** Heading to use: GPano pose, else EXIF image direction, else 0 (user adjusts). */
export function resolveHeading(gpano: GPanoPose | null, gps: PhotoGps | null): { headingDeg: number; fromMetadata: boolean } {
  const h = gpano?.headingDeg ?? gps?.directionDeg ?? null
  return h === null ? { headingDeg: 0, fromMetadata: false } : { headingDeg: ((h % 360) + 360) % 360, fromMetadata: true }
}

/** Scene position of the camera: on the map at (lon, lat), at its GPS altitude when the anchor has an elevation. */
export function pinScenePosition(anchor: SceneAnchor, gps: PhotoGps, eyeHeightM = 1.6): ScenePoint {
  const p = lonLatToScene(anchor, gps.lon, gps.lat, gps.altM)
  // Without a known altitude the pin stands at eye height over the anchor's ground.
  return gps.altM === null || anchor.elevationM === null ? { ...p, y: p.y + eyeHeightM } : p
}
