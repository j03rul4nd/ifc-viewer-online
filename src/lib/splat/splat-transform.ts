// ─── Splat placement (pure) ─────────────────────────────────────────────────────
// A Gaussian splat trained offline (scripts/ski/train.ps1) lives in its own
// arbitrary SfM frame. The pipeline writes a sidecar `georef.json`:
//
//   {
//     "epsg": 25831,                       // projected grid of originENU
//     "originENU": [E, N, H],              // grid easting/northing + elevation (m) of the splat origin
//     "matrix4x4": [16 numbers] | [[4],[4],[4],[4]],
//     "provenance": "colmap model_aligner + ICP to DEM"
//   }
//
// `matrix4x4` maps a splat-local point to metres east/north/up of `originENU`
// in GRID axes. A flat array is ROW-major (numpy `.flatten()`, which is what
// the Python scripts emit); a nested array is a list of rows.
//
// This module turns that into the THREE.Matrix4 that puts the splat in the
// scene's geo-anchor frame (scene x = east, y = up, z = −north, rotated by the
// anchor), reusing scene-anchor.gridToScene so a splat lands on the same
// basemap street as an IFC, scan or GeoJSON layer.

import * as THREE from 'three'
import { anchorFromGridFrame, gridToScene, type SceneAnchor } from '../geo/scene-anchor'
import { normalizeEpsgCode } from '../geo/crs'

export interface SplatGeoref {
  /** Normalised EPSG code, e.g. 'EPSG:25831'. */
  epsg: string
  originENU: [number, number, number]
  /** Row-major 4×4, splat-local → grid-axis ENU metres relative to the origin. */
  matrixRowMajor: number[]
  /** One-line summary (georef.py writes an object: camera, gpsSource, steps). */
  provenance: string
  /** The object form as written, when it was one. */
  provenanceDetail?: Record<string, unknown>
}

export type GeorefParse = { ok: true; value: SplatGeoref } | { ok: false; error: string }

const IDENTITY_ROWS = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]

function finiteArray(v: unknown, n: number): number[] | null {
  if (!Array.isArray(v) || v.length !== n) return null
  const out = v.map(Number)
  return out.every(Number.isFinite) ? out : null
}

/** A georef provenance (string, or georef.py's object) as one line. */
export function provenanceSummary(v: unknown): string {
  if (typeof v === 'string') return v
  if (!v || typeof v !== 'object' || Array.isArray(v)) return ''
  const o = v as Record<string, unknown>
  const parts: string[] = []
  const steps = Array.isArray(o.steps) ? o.steps.map((x) => (x && typeof x === 'object' ? String((x as Record<string, unknown>).step ?? '') : String(x))).filter(Boolean) : []
  if (steps.length) parts.push(steps.join(' + '))
  if (typeof o.camera === 'string' && o.camera) parts.push(o.camera)
  if (typeof o.gpsSource === 'string' && o.gpsSource) parts.push(`GPS: ${o.gpsSource}`)
  if (typeof o.created === 'string' && o.created) parts.push(o.created.slice(0, 10))
  return parts.join(' · ')
}

/** Validate a parsed georef.json. Never throws. */
export function parseSplatGeoref(json: unknown): GeorefParse {
  if (!json || typeof json !== 'object') return { ok: false, error: 'georef: not an object' }
  const o = json as Record<string, unknown>
  const epsg = normalizeEpsgCode(o.epsg == null ? null : String(o.epsg))
  if (!epsg) return { ok: false, error: 'georef: missing or invalid epsg' }
  const origin = finiteArray(o.originENU, 3)
  if (!origin) return { ok: false, error: 'georef: originENU must be [E, N, H]' }
  let m: number[] | null = IDENTITY_ROWS.slice()
  if (o.matrix4x4 != null) {
    const raw = o.matrix4x4
    m = Array.isArray(raw) && raw.length === 4 && raw.every(Array.isArray)
      ? finiteArray((raw as unknown[][]).flat(), 16)
      : finiteArray(raw, 16)
    if (!m) return { ok: false, error: 'georef: matrix4x4 must be 16 numbers or 4 rows of 4' }
    const last = m.slice(12)
    if (last[0] !== 0 || last[1] !== 0 || last[2] !== 0 || last[3] === 0) {
      return { ok: false, error: 'georef: matrix4x4 bottom row must be [0, 0, 0, w≠0]' }
    }
  }
  return {
    ok: true,
    value: {
      epsg,
      originENU: [origin[0], origin[1], origin[2]],
      matrixRowMajor: m,
      provenance: provenanceSummary(o.provenance),
      ...(o.provenance && typeof o.provenance === 'object' && !Array.isArray(o.provenance) ? { provenanceDetail: o.provenance as Record<string, unknown> } : {}),
    },
  }
}

/** Grid ENU axes (east, north, up) → scene axes (x = east, y = up, z = −north). */
const ENU_TO_SCENE = new THREE.Matrix4().set(
  1, 0, 0, 0,
  0, 0, 1, 0,
  0, -1, 0, 0,
  0, 0, 0, 1,
)

/**
 * The anchor a splat claims when nothing else anchored the scene yet: its
 * origin at scene (0, 0, 0), true north, elevation H at y = 0. Null when the
 * CRS cannot be resolved in this build.
 */
export function anchorFromSplatGeoref(g: SplatGeoref, label: string): SceneAnchor | null {
  const [e, n, h] = g.originENU
  const a = anchorFromGridFrame(
    { epsgCode: g.epsg, unitScale: 1, min: { x: e, y: n, z: h }, origin: { x: e, y: n, z: h } },
    label,
  )
  return a ? { ...a, source: 'manual' } : null
}

export interface SplatPlacement {
  matrix: THREE.Matrix4
  /** False when the CRS was unresolvable: the splat sits at the scene origin in its own frame. */
  anchored: boolean
}

/**
 * World matrix for a splat: T(origin in scene) · R_y(grid→scene yaw) · ENU→scene · matrix4x4.
 */
export function splatSceneMatrix(g: SplatGeoref, anchor: SceneAnchor): SplatPlacement {
  const local = new THREE.Matrix4().set(...(g.matrixRowMajor as Parameters<THREE.Matrix4['set']>))
  const [e, n, h] = g.originENU
  const p = gridToScene(anchor, g.epsg, e, n, h)
  if (!p) return { matrix: new THREE.Matrix4().multiplyMatrices(ENU_TO_SCENE, local), anchored: false }
  const m = new THREE.Matrix4().makeTranslation(p.origin.x, p.origin.y, p.origin.z)
  m.multiply(new THREE.Matrix4().makeRotationY(p.yawRad))
  m.multiply(ENU_TO_SCENE)
  m.multiply(local)
  return { matrix: m, anchored: true }
}
