// ─── placement ────────────────────────────────────────────────────────────────
// Extraction → GeoPlacement glue (plan T10, §4.5) + per-file persistence (T13).
//
// Anchor-at-centroid: survey origins frequently sit kilometres from the
// building, so the anchor is derived for the MODEL BBOX CENTRE, not the file
// origin — the MapConversion is applied to the centroid's project plan coords
// and the result inverted to WGS84. composeGeoRootTransform (geo-math.ts) then
// lands that lat/lon exactly on the same scene point: one code path for auto
// and manual placement.
//
// Precedence (plan §4.8): a manually saved placement for this exact file
// (keyed by the OPFS cache key) ALWAYS wins over extraction-derived placement.

import { ok, err, type Result } from '../result'
import { createLogger } from '../logger'
import { resolveCrs, gridToWgs84, normalizeEpsgCode, registerCustomProj4 } from './crs'
import { MERCATOR_MAX_LAT } from './geo-math'
import { gridConvergence } from './scene-anchor'
import type { GeoPlacement, GeorefExtraction, PersistedPlacement } from './geo-types'

const log = createLogger('GeoPlacement')

const DEG = Math.PI / 180

/** Shape of viewer.getModelBounds() — kept structural to avoid a viewer import. */
export interface ModelBoundsLike {
  center: { x: number; y: number; z: number }
  size: { x: number; y: number; z: number }
  /**
   * The model's coordination (drawn = real + this), when it was shifted for
   * display — a model with map coordinates in its geometry. The MapConversion
   * applies to REAL coordinates, so it comes off the centre first.
   */
  coordination?: { x: number; y: number; z: number } | null
}

/**
 * How high the model's own origin sits above the vertical datum, from the file.
 *
 * SEMANTIC EVIDENCE: `IfcMapConversion.OrthogonalHeight` is defined as the
 * height of the origin of the engineering coordinate system above the datum —
 * so this is the model's ground floor, stated by the survey, and it is exactly
 * what `heightOffsetM` means ("raises the model relative to the map plane").
 * Extracted for a while and then dropped on the floor: the Hotel Vela states
 * 2.5 m, the extraction read 2.5 m, and the placement carried 0.
 *
 * Clamped because a mistyped datum is a real and recurrent kind of survey error,
 * and a model 8 km above its city is worse than one at sea level.
 */
const MAX_STATED_HEIGHT_M = 4000

function statedHeightOffsetM(g: GeorefExtraction): number {
  const h = g.heightM
  if (h === null || h === undefined || !Number.isFinite(h)) return 0
  return Math.max(-MAX_STATED_HEIGHT_M, Math.min(MAX_STATED_HEIGHT_M, h))
}

// ── Site coordinates: the origin, not the centre ───────────────────────────────

/**
 * Beyond this the site coordinates cannot be the file origin's in any useful
 * sense: the author gave the building's address and modelled far away from zero.
 */
const MAX_SITE_OFFSET_M = 2000

/**
 * Metres east and north from the file origin, which is the point
 * `IfcSite.RefLatitude/RefLongitude` describes, to the model's centre.
 *
 * Treating that point as the centre put every such building off by half its
 * plot: the Vienna sample (TU Wien) stood in the middle of Hochwaldweg, 18 m
 * from a plot whose corner its own coordinates hit to the metre.
 */
function siteToCentre(bounds: ModelBoundsLike | null, rotationDeg: number): { east: number; north: number } {
  if (!bounds) return { east: 0, north: 0 }
  const c = bounds.coordination
  const x = bounds.center.x - (c?.x ?? 0)
  const y = -(bounds.center.z - (c?.z ?? 0))
  if (!(Math.hypot(x, y) <= MAX_SITE_OFFSET_M)) return { east: 0, north: 0 }
  const a = rotationDeg * DEG
  return { east: x * Math.cos(a) - y * Math.sin(a), north: x * Math.sin(a) + y * Math.cos(a) }
}

/** Move a WGS84 point by metres. Good to millimetres over MAX_SITE_OFFSET_M. */
function shiftLatLon(lat: number, lon: number, by: { east: number; north: number }, sign = 1): { lat: number; lon: number } {
  if (by.east === 0 && by.north === 0) return { lat, lon }
  const A = 6378137, E2 = 0.00669437999014, sin = Math.sin(lat * DEG), w = 1 - E2 * sin * sin
  const metresPerRadLat = (A * (1 - E2)) / (w * Math.sqrt(w))
  const metresPerRadLon = (A / Math.sqrt(w)) * Math.cos(lat * DEG)
  return { lat: lat + (sign * by.north) / metresPerRadLat / DEG, lon: lon + (sign * by.east) / metresPerRadLon / DEG }
}

/**
 * The coordinates to write into `IfcSite` so that reading the file back puts the
 * model where `placement` has it: the inverse of rung 3 below. `rotationDeg` is
 * the one in the FILE, because TrueNorth is not rewritten.
 */
export function siteCoordinatesFor(
  placement: Pick<GeoPlacement, 'lat' | 'lon'>, bounds: ModelBoundsLike | null, rotationDeg: number,
): { lat: number; lon: number } {
  return shiftLatLon(placement.lat, placement.lon, siteToCentre(bounds, rotationDeg), -1)
}

// ── Extraction → placement ─────────────────────────────────────────────────────

/**
 * Derive the effective GeoPlacement from a worker extraction.
 *
 * Error codes (Error.message, mapped to i18n keys by the UI):
 *   'notGeoreferenced'   — nothing usable in the extraction
 *   'unknownCrs'         — grid coords present but EPSG unresolved → CRS picker
 *   'crsConversionFailed'— proj4 rejected the conversion
 *   'crsOutOfDomain'     — inverse landed outside the CRS's valid area (gate 3)
 *   'outOfRange'         — latitude beyond the mercator-displayable limit
 */
export function placementFromExtraction(
  g: GeorefExtraction,
  bounds: ModelBoundsLike | null,
): Result<GeoPlacement> {
  // Rung 3 — site lat/lon, already WGS84. Position is often coarse → approximate.
  // It is where the file ORIGIN stands; the map is anchored at the model's centre.
  if (g.lat !== null && g.lon !== null) {
    const at = g.siteIsCentre ? { lat: g.lat, lon: g.lon } : shiftLatLon(g.lat, g.lon, siteToCentre(bounds, g.rotationDeg))
    return ok({
      lat: at.lat,
      lon: at.lon,
      rotationDeg: g.rotationDeg,
      heightOffsetM: statedHeightOffsetM(g),
      source: 'ifc',
      confidence: g.status === 'found' ? 'high' : 'approximate',
    })
  }

  // Rung 1/2 — grid coordinates + CRS.
  if (g.eastings === null || g.northings === null) return err(new Error('notGeoreferenced'))

  const code = normalizeEpsgCode(g.epsgCode) ?? g.epsgCode
  const def = code ? resolveCrs(code) : null
  if (!def || !def.ok) return err(new Error('unknownCrs'))

  // Anchor at the building (§4.5): apply the MapConversion (rotate γ, scale s,
  // translate E₀ N₀) to the centroid's project plan coords. Scene → project:
  // x_P = scene.x − c.x, y_P = −(scene.z − c.z): undo the display shift, then
  // the loader's IFC Z-up → three Y-up turn.
  const s = g.scale ?? 1
  const gamma = g.rotationDeg * DEG
  const c = bounds?.coordination
  const xP = bounds ? bounds.center.x - (c?.x ?? 0) : 0
  const yP = bounds ? -(bounds.center.z - (c?.z ?? 0)) : 0
  const eC = g.eastings + s * (xP * Math.cos(gamma) - yP * Math.sin(gamma))
  const nC = g.northings + s * (xP * Math.sin(gamma) + yP * Math.cos(gamma))

  const conv = gridToWgs84(def.value, eC, nC)
  if (!conv.ok) return err(new Error('crsConversionFailed'))
  if (!conv.value.inDomain) return err(new Error('crsOutOfDomain'))
  if (Math.abs(conv.value.lat) > MERCATOR_MAX_LAT) return err(new Error('outOfRange'))

  // IfcMapConversion's rotation is measured from GRID east, the map's from true
  // east. Away from the projection's central meridian the two differ by the
  // meridian convergence: 0.55° at Barcelona in UTM 31N, ~1 m at the far end
  // of a 100 m model — the IFC visibly turned against its own streets.
  const convergenceDeg = gridConvergence(def.value, eC, nC) / DEG
  return ok({
    lat: conv.value.lat,
    lon: conv.value.lon,
    rotationDeg: g.rotationDeg - convergenceDeg,
    heightOffsetM: statedHeightOffsetM(g),
    source: 'ifc',
    confidence: 'high',
  })
}

// ── Persistence (T13) ───────────────────────────────────────────────────────────

const LS_PREFIX = 'ifc-geo-placement:v1:'

export function savePlacement(cacheKey: string, placement: GeoPlacement, customProj4?: string): void {
  const envelope: PersistedPlacement = {
    v: 1,
    placement,
    ...(customProj4 ? { customProj4 } : {}),
    savedAt: Date.now(),
  }
  try {
    localStorage.setItem(LS_PREFIX + cacheKey, JSON.stringify(envelope))
  } catch (e) {
    log.warn('placement persistence failed:', e)
  }
}

export function loadPlacement(cacheKey: string): PersistedPlacement | null {
  let raw: string | null = null
  try { raw = localStorage.getItem(LS_PREFIX + cacheKey) } catch { return null }
  if (!raw) return null
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!isPersistedPlacement(parsed)) return null
    return parsed
  } catch {
    return null
  }
}

export function clearPlacement(cacheKey: string): void {
  try { localStorage.removeItem(LS_PREFIX + cacheKey) } catch { /* ignore */ }
}

function isPersistedPlacement(v: unknown): v is PersistedPlacement {
  if (!v || typeof v !== 'object') return false
  const env = v as Partial<PersistedPlacement>
  if (env.v !== 1 || !env.placement || typeof env.placement !== 'object') return false
  const p = env.placement as Partial<GeoPlacement>
  return (
    typeof p.lat === 'number' && Number.isFinite(p.lat) &&
    typeof p.lon === 'number' && Number.isFinite(p.lon) &&
    typeof p.rotationDeg === 'number' && Number.isFinite(p.rotationDeg) &&
    typeof p.heightOffsetM === 'number' && Number.isFinite(p.heightOffsetM) &&
    (p.source === 'ifc' || p.source === 'manual')
  )
}

// ── Orchestration ───────────────────────────────────────────────────────────────

/**
 * Effective placement for a model: saved manual placement (per file) wins;
 * otherwise derive from the extraction. A persisted custom proj4 definition is
 * re-registered first so extraction-derived paths resolve the same CRS the
 * user configured originally.
 */
export function resolvePlacement(
  cacheKey: string | null,
  g: GeorefExtraction | null,
  bounds: ModelBoundsLike | null,
): Result<GeoPlacement> {
  if (cacheKey) {
    const saved = loadPlacement(cacheKey)
    if (saved) {
      if (saved.customProj4 && g?.epsgCode) {
        const reg = registerCustomProj4(g.epsgCode, saved.customProj4)
        if (!reg.ok) log.warn('persisted custom proj4 no longer parses — ignored')
      }
      return ok(saved.placement)
    }
  }
  if (!g) return err(new Error('notGeoreferenced'))
  return placementFromExtraction(g, bounds)
}
