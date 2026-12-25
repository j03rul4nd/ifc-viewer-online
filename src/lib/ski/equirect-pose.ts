// ─── 360 photo pose (pure) ──────────────────────────────────────────────────────
// Where an equirectangular photo (Insta360 .jpg export, iPhone panorama) was
// taken and which way its centre column faces:
//   - GPS from the JPEG's EXIF GPS IFD (lat/lon/alt, optional GPSImgDirection);
//   - heading/pitch/roll from XMP GPano (PoseHeadingDegrees …) when present;
//   - the inside-out sphere's yaw so the image centre looks along that heading.
// No three.js here: the runtime lives in equirect-pin.ts.

import { altitude, degrees, num, rawPhoto, text, xmpValue } from '../evidence/meta'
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

/** Read EXIF GPS from the start of a JPEG (the first 128 KB is plenty). Null when absent. */
export function readJpegGps(buf: Uint8Array): PhotoGps | null {
  const { kind, exif } = rawPhoto(buf), g = exif?.gps
  let lat = degrees(g, 2), lon = degrees(g, 4)
  if (kind !== 'jpeg' || !Number.isFinite(lat) || !Number.isFinite(lon)) return null
  if (text(g, 1)?.[0] === 'S') lat = -lat
  if (text(g, 3)?.[0] === 'W') lon = -lon
  const dir = num(g, 0x11)
  return { lat, lon, altM: altitude(g), directionDeg: dir !== undefined && Number.isFinite(dir) ? dir : null }
}

// ── XMP GPano ────────────────────────────────────────────────────────────────

/** GPano pose from an XMP packet (attribute or element form). */
export function parseGPano(xmp: string): GPanoPose {
  const of = (k: string): number | null => {
    const v = Number(xmpValue(xmp, `GPano:${k}`) ?? NaN)
    return Number.isFinite(v) ? v : null
  }
  return {
    headingDeg: of('PoseHeadingDegrees'),
    pitchDeg: of('PosePitchDegrees'),
    rollDeg: of('PoseRollDegrees'),
    projection: xmpValue(xmp, 'GPano:ProjectionType'),
  }
}

/** The XMP packet text inside a JPEG head, or null. */
export function extractXmp(buf: Uint8Array): string | null {
  const { xmp } = rawPhoto(buf), a = xmp.indexOf('<x:xmpmeta'), b = a < 0 ? -1 : xmp.indexOf('</x:xmpmeta>', a)
  return b < 0 ? null : xmp.slice(a, b + 12)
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
