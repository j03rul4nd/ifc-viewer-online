// ─── multi-placement ──────────────────────────────────────────────────────────
// PUTTING EVERY GEOREFERENCED MODEL WHERE IT ACTUALLY IS, not just the first one.
//
// ── The limit this lifts ──────────────────────────────────────────────────────
//
// `model-sites.ts` opens by stating the constraint this module removes: "Map
// mode has exactly ONE placement, because the basemap is aligned to the scene
// and the scene has one origin." That was true of the MAP — there is one
// basemap and it can only be aligned once — but it was being applied to the
// MODELS too, and that does not follow. The map is aligned to one anchor; every
// other model can then be moved to wherever the map says its own coordinates
// land.
//
// Without that step, loading the Oriental Pearl Tower and then the Shanghai
// World Financial Center puts both at the scene origin, stacked inside each
// other, three kilometres from where either of them stands.
//
// ── Why this does not break a federated set ───────────────────────────────────
//
// The worry is the normal case: several files of ONE building, which currently
// line up because they share a project origin and are drawn in scene
// coordinates. Placing each by its own georeference sounds like it would
// collapse them onto one point.
//
// It does not, and the reason is worth stating because it is what makes this
// safe. A file's placement is derived from ITS OWN BOUNDING-BOX CENTRE pushed
// through ITS OWN map conversion (see `placement.ts`, "anchor-at-centroid").
// Two files sharing an origin therefore resolve to two DIFFERENT lat/lons,
// offset by exactly the distance between their centroids. Sending each to its
// own coordinates reproduces that offset — it is the same rigid transform
// expressed geographically. The federation survives because the geometry says
// the same thing in both coordinate systems.
//
// What it does NOT survive is a file whose georeferencing is wrong. That is the
// point: it becomes visible instead of being hidden by a shared origin.
//
// PURE: numbers in, numbers out. No THREE, no scene, no viewer.

import {
  WEB_MERCATOR_WORLD_M, cosLatScale, latLonToNormalized, mapYawRad, groundAnchorY,
} from './geo-math'
import type { GeoPlacement } from './geo-types'

/** Where the map's anchor model sits in the scene, and how the map is turned. */
export interface AnchorFrame {
  /** The placement the basemap was aligned to. */
  placement: GeoPlacement
  /** Scene x/z the anchor's lat/lon was landed on. */
  anchorScene: { x: number; z: number }
  /** Scene Y of the map plane — `GeoRootTransform.position.y`. */
  groundY: number
}

export interface ScenePoint {
  x: number
  y: number
  z: number
}

/**
 * Where a given lat/lon lands in scene coordinates, on an already-placed map.
 *
 * The inverse of `composeGeoRootTransform`, and deliberately derived from it
 * rather than re-guessed: that function positions the map so the anchor's
 * normalized mercator point lands on `anchorScene`, so any OTHER normalized
 * point lands at the same place plus the rotated, scaled difference between
 * them. Same scale and same yaw — both are properties of the map, not of the
 * model being placed, which is why a model far from the anchor still lands
 * correctly.
 *
 * `heightM` is measured above the map plane, so a model states its own ground
 * floor exactly as the anchor does.
 */
export function sceneOfLatLon(
  frame: AnchorFrame, lat: number, lon: number, heightM = 0,
): ScenePoint {
  const scale = WEB_MERCATOR_WORLD_M * cosLatScale(frame.placement.lat)
  const yawRad = mapYawRad(frame.placement.rotationDeg)

  const a = latLonToNormalized(frame.placement.lat, frame.placement.lon)
  const p = latLonToNormalized(lat, lon)

  // Rx(−π/2) takes (nx, ny, 0) to (nx, 0, −ny); the difference is what matters,
  // because the anchor's own contribution is already baked into the map's
  // position.
  const ax = scale * (p.nx - a.nx)
  const az = -scale * (p.ny - a.ny)
  const cos = Math.cos(yawRad)
  const sin = Math.sin(yawRad)

  return {
    x: frame.anchorScene.x + ax * cos + az * sin,
    y: frame.groundY + heightM,
    z: frame.anchorScene.z + (-ax * sin + az * cos),
  }
}

/**
 * How much a satellite must turn (scene yaw about +Y, radians) to stand the
 * way its own georeference says. The map is turned for the ANCHOR's rotation,
 * so a model drawn in a frame rotated differently — Helsinki Cathedral sits
 * 3° off the bus terminal next to it — would otherwise be shown turned by the
 * difference: ~2 m at the ends of an 80 m building. Rotations are the
 * placements' true-north ones, counter-clockwise from east.
 */
export function satelliteYaw(anchor: GeoPlacement, satellite: GeoPlacement): number {
  let d = ((satellite.rotationDeg - anchor.rotationDeg) * Math.PI) / 180
  while (d > Math.PI) d -= 2 * Math.PI
  while (d < -Math.PI) d += 2 * Math.PI
  return d
}

/**
 * The pivot position that turns a model to `yawRad` about the world point
 * `about` (x/z) while that point stays put. Pivot yaw is about the pivot's own
 * origin; a satellite 700 m from it would otherwise swing across the city.
 */
export function pivotForYaw(
  pivot: { x: number; z: number }, currentYawRad: number, yawRad: number, about: { x: number; z: number },
): { x: number; z: number } {
  // About +Y: x' = x cos θ + z sin θ, z' = −x sin θ + z cos θ.
  const dx = about.x - pivot.x, dz = about.z - pivot.z
  const c0 = Math.cos(-currentYawRad), s0 = Math.sin(-currentYawRad)
  const lx = dx * c0 + dz * s0, lz = -dx * s0 + dz * c0
  const c1 = Math.cos(yawRad), s1 = Math.sin(yawRad)
  return { x: about.x - (lx * c1 + lz * s1), z: about.z - (-lx * s1 + lz * c1) }
}

/** The bit of a model's bounds this module needs. Structural, to avoid imports. */
export interface BoundsLike {
  center: { x: number; y: number; z: number }
  size: { x: number; y: number; z: number }
}

export interface SatelliteOptions {
  /**
   * World Y of the satellite's own origin — the ground floor its file states a
   * height for. Without it the model is stood on its bounding-box bottom,
   * which for a building with a basement is the underside of its foundations
   * (measured: the Hotel Vela's structure, -9.8 m deep, came out 9.8 m above
   * its architecture).
   */
  originY?: number | null
  /**
   * World position of that origin. With it, `floorAt` is asked about the
   * ground under the ORIGIN once moved — where the stated height applies —
   * rather than under the middle of the bounding box.
   */
  origin?: { x: number; y: number; z: number } | null
  /**
   * Scene Y the satellite's floor should land on, given the x/z it lands at.
   * Default: the map plane plus the file's stated height (the old rule).
   */
  floorAt?: (x: number, z: number, placement: GeoPlacement) => number
}

/**
 * The translation that moves a model from where the scene put it to where its
 * own georeferencing says it belongs.
 *
 * Returned as a DELTA rather than an absolute position because that is what the
 * viewer's per-model transform takes, and because a delta composes with a
 * manual nudge instead of silently discarding one.
 *
 * The vertical term uses the model's FLOOR — its origin when that is near the
 * geometry (groundAnchorY, the rule the anchor already follows), else its
 * bounding-box bottom: a building is placed by the ground it stands on, and
 * two towers of different heights sharing a centre elevation would float one
 * and bury the other.
 */
export function satelliteOffset(
  frame: AnchorFrame, placement: GeoPlacement, bounds: BoundsLike, opts: SatelliteOptions = {},
): ScenePoint {
  const target = sceneOfLatLon(frame, placement.lat, placement.lon, placement.heightOffsetM)
  const minY = bounds.center.y - bounds.size.y / 2
  const floor = groundAnchorY(minY, opts.originY)
  const dx = target.x - bounds.center.x
  const dz = target.z - bounds.center.z
  const at = opts.origin ? { x: opts.origin.x + dx, z: opts.origin.z + dz } : target
  const floorY = opts.floorAt ? opts.floorAt(at.x, at.z, placement) : target.y
  return { x: dx, y: floorY - floor, z: dz }
}

/**
 * Files of ONE project share an origin — the same IfcMapConversion (ARC, STR
 * and MEP of a building). Their geometry already agrees in scene coordinates,
 * so they move as one: whatever transform the anchor has, they get. Placing
 * each by its own bounding box instead reintroduces errors the files do not
 * have (half a metre of mercator scale between centres, and the floor rule
 * above, applied to three different bottoms).
 */
export function sameOriginOffset(
  anchorPivot: { x: number; y: number; z: number }, pivot: { x: number; y: number; z: number },
): ScenePoint {
  return { x: anchorPivot.x - pivot.x, y: anchorPivot.y - pivot.y, z: anchorPivot.z - pivot.z }
}

/** A model about to be set down: where it lands in plan, the height its file states and the floor the ground under it gives. */
export interface SeatedModel {
  modelId: string
  minX: number; maxX: number; minZ: number; maxZ: number
  /** Metres over the datum, as its file says; null when it says nothing, or a person placed it. */
  statedM: number | null
  floorY: number
}

/** Files closer than this in plan are parts of one work. */
const PARTS_GAP_M = 1
/** How far under its own ground a file may be held by one that states another height. */
const SINK_M = 1

/**
 * The floors of files that are parts of one work: a station and its entrance, a
 * mall and its shops, two lengths of a tunnel. Each has an origin of its own, and
 * the ground under one is not the ground under the next: set down one by one they
 * come apart by whatever the relief does between the two (0.57 m at Tochomae with
 * the laser relief). What their files say of each other is exact, so files that
 * touch in plan keep the difference in height they state. The first of `models` is
 * the one that stays (the anchor); a group without it follows its largest file.
 *
 * Beyond `mostM` the files do not speak of the same datum and each keeps its own
 * ground. So do two that state different heights where it would sink one of them
 * by more than SINK_M: buildings side by side whose files were never coordinated
 * (a station and the bus terminal next to it, 1.76 m). Only the floors that change
 * are returned.
 */
export function heldFloors(models: ReadonlyArray<SeatedModel>, mostM: number): Map<string, number> {
  const out = new Map<string, number>(), left = models.filter((m) => m.statedM !== null)
  const touch = (a: SeatedModel, b: SeatedModel): boolean =>
    a.minX - PARTS_GAP_M < b.maxX && b.minX - PARTS_GAP_M < a.maxX && a.minZ - PARTS_GAP_M < b.maxZ && b.minZ - PARTS_GAP_M < a.maxZ
  const area = (m: SeatedModel): number => (m.maxX - m.minX) * (m.maxZ - m.minZ)
  while (left.length > 0) {
    const group = left.splice(0, 1)
    for (let i = 0; i < group.length; i++) for (let k = left.length - 1; k >= 0; k--) if (touch(group[i], left[k])) group.push(...left.splice(k, 1))
    const ref = group[0] === models[0] ? group[0] : group.reduce((a, b) => (area(b) > area(a) ? b : a))
    for (const m of group) {
      const y = ref.floorY + (m.statedM! - ref.statedM!)
      const same = Math.abs(m.statedM! - ref.statedM!) < 0.01, up = y - m.floorY
      if (Math.abs(up) > 1e-3 && up <= mostM && up >= -(same ? mostM : SINK_M)) out.set(m.modelId, y)
    }
  }
  return out
}

/**
 * Whether a model should be moved at all.
 *
 * The anchor never is — the map was aligned to it, so it is already right, and
 * translating it would move the building away from the basemap that was fitted
 * to it. A model with no usable placement is also left alone: the scene put it
 * somewhere, that somewhere is the project origin, and inventing a location for
 * it would be exactly the fabrication the rest of this pipeline refuses.
 */
export function shouldPlaceSatellite(
  modelId: string, anchorModelId: string | null, placement: GeoPlacement | null,
): boolean {
  if (placement === null) return false
  if (anchorModelId !== null && modelId === anchorModelId) return false
  return Number.isFinite(placement.lat) && Number.isFinite(placement.lon)
}

/**
 * Which loaded model the map is aligned to for a placement.
 *
 * The model whose own coordinates lie within `matchM` of it; otherwise — a
 * placement typed or picked by hand, or deep-linked, away from where the file
 * says it is — the ACTIVE model, which is the one the user just placed. That
 * fallback has to carry the model's id: without it the active model was not
 * recognised as the anchor, placeSatellites sent it back to its file's own
 * coordinates (kilometres from the map it had just been placed on), and the
 * flood grid built around it found no OSM features (measured: a Gràcia model
 * placed by hand at the Barceloneta stood 2.1 km away from its own map).
 */
export function pickAnchorModel<M extends { modelId: string; placement: GeoPlacement }>(
  p: Pick<GeoPlacement, 'lat' | 'lon'>,
  models: readonly M[],
  activeModelId: string | null,
  distance: (aLat: number, aLon: number, bLat: number, bLon: number) => number,
  matchM: number,
): { model: M | null; modelId: string | null } {
  let best: M | null = null
  let bestD = Infinity
  for (const m of models) {
    const d = distance(p.lat, p.lon, m.placement.lat, m.placement.lon)
    if (d < bestD) { bestD = d; best = m }
  }
  if (best && bestD <= matchM) return { model: best, modelId: best.modelId }
  if (activeModelId === null) return { model: null, modelId: null }
  return { model: models.find((m) => m.modelId === activeModelId) ?? null, modelId: activeModelId }
}
