// ─── context-suppression ──────────────────────────────────────────────────────
// Which OSM context to STOP drawing because the IFC model is already there.
//
// The map layers and the model are two descriptions of the same piece of ground,
// produced by different people for different reasons. Where they overlap, one of
// them is redundant and the other is authoritative — and it is always the model:
// the user brought it, it is surveyed, and it is the subject. OSM is context.
//
// What the overlap looks like when nothing resolves it: the mapped building the
// IFC replaces stands inside it, poking out through the facades; street trees
// grow up through the slabs; and a modelled bridge deck sits a metre from the
// OSM ribbon of the same bridge, so the pair reads as a doubled, slightly wrong
// piece of infrastructure.
//
// WHAT IS SUPPRESSED DEPENDS ON WHAT THE MODEL IS, and that is the whole design.
// A building replaces the building on its plot and the trees standing in it —
// but NOT the street outside, which it does not describe. A modelled bridge
// replaces the mapped bridge and the carriageway it carries, because those are
// the same structure. Getting this backwards deletes a city block to place a
// bus shelter, so the policy is explicit per facility type rather than inferred
// from size.
//
// PURE: polygons and features in, a predicate out. No scene, no THREE materials.

import { ringTester } from './pond-carve'
import * as THREE from 'three'
import type { FeatureKind, OsmFeature, LatLonPoint } from './osm-features'
import { isCourt } from './model-courts'
import { FILLS_HULL, sharedByCount } from './plan-share'

/**
 * What the model IS, which decides what it is entitled to replace.
 *
 * Mirrors the IFC4x3 facility entities plus the IFC2x3/IFC4 default. `unknown`
 * behaves as `building`, because that is what the overwhelming majority of
 * files are and it is the conservative answer: it suppresses only what stands
 * inside the model's own plan.
 */
export type FacilityKind = 'building' | 'bridge' | 'road' | 'railway' | 'tunnel' | 'unknown'
  // Buildings to IFC, and different things to a city (model-kind).
  | 'station' | 'metro-entrance' | 'car-park' | 'mall' | 'underground' | 'ski-station'
  // One dwelling of a building that stands: it replaces nothing, its building is opened (host-building).
  | 'flat'

const BUILDING_POLICY: SuppressionPolicy = { building: true, tree: true, signal: true, furniture: true, barrier: true }

/** A model's plan outline in the normalized planar frame, as a closed polygon. */
export interface ModelFootprint {
  /** Convex or simple polygon, at least 3 points. */
  polygon: THREE.Vector2[]
  kind: FacilityKind
  /**
   * How far beyond the outline the suppression reaches, in normalized units.
   * A mapped building rarely coincides with the surveyed one to the metre, so
   * a small skirt is what stops a sliver of OSM wall surviving along an edge.
   */
  marginN: number
  /**
   * How far the model rises above the ground it stands on, metres. Omitted
   * when the host cannot say — every test then behaves as it always has.
   * See `DWARFED_SHARE`.
   */
  riseM?: number
  /**
   * What part of the model this outline is of (model-ground). A plan is not a
   * volume: what stands over the street replaces buildings, what IS the street
   * replaces what stands on it, and what lies under it replaces neither. Omitted
   * when the model's geometry could not be read: the outline then speaks for all.
   */
  level?: ModelLevel
  /** Under the ground this model is a station or a hall: it holds tracks and ways down, not the road tunnel beside it. */
  noRoads?: boolean
  /** The model's own ground, terraces and all: only a mapped court gives way to it (model-courts). */
  courtsOnly?: boolean
  /** Which model, for whoever has to say why something went. */
  modelId?: string
  /** Where the model comes up to the street, for the mapped mouth it replaces. */
  mouths?: ReadonlyArray<{ x: number; y: number }>
  /** How near a mapped mouth has to be to one of them to be the same one. */
  mouthReachN?: number
}

export type ModelLevel = 'above' | 'street' | 'below'

/** Why a mapped thing is not drawn: what the user is told, and can overrule. */
export type SuppressionReason =
  /** The model is this building, or what stands in its place. */
  | 'same'
  /** It stands where the model has its own floor, walls or an opening. */
  | 'inside'
  /** It is a way down that the model has too. */
  | 'mouth'
  /** It is the tunnel, bridge or track that the model is. */
  | 'infrastructure'
export interface Suppressed { why: SuppressionReason; modelId?: string }

/** Mapped mouths of stations and underpasses: nobody places them better than some metres. */
export const MOUTH_REACH_M = 9

/** Which part of a model a mapped thing can clash with. */
function clashesAt(feature: OsmFeature): (level: ModelLevel) => boolean {
  if (feature.kind === 'building') return (l) => l === 'above'
  const v = feature.vertical
  if (v?.structure === 'tunnel' || (v && v.layer < 0)) return (l) => l === 'below'
  return (l) => l !== 'below'
}

/**
 * Per-kind policy: what a facility of this type replaces.
 *
 * `false` is the default for everything not listed. Adding a layer here is a
 * decision that the model genuinely describes that thing.
 */
export type SuppressionPolicy = Partial<Record<FeatureKind, boolean>>

/**
 * The defaults, per facility type.
 *
 * A BUILDING takes the mapped building on its plot, and the point furniture
 * standing in its plan — trees and signals inside a building are always wrong.
 * It does NOT take roads, rail or ground cover: a tower does not describe the
 * avenue it faces, and deleting the street because a model is near it is a far
 * worse artefact than a redundant polygon.
 *
 * A BRIDGE or a TUNNEL is different in kind: it IS the piece of transport
 * infrastructure OSM has also drawn, so it takes the mapped bridge and the
 * carriageway and track along it. Otherwise the modelled deck and the mapped
 * ribbon fight for the same few centimetres of z.
 *
 * A ROAD or RAILWAY model is the alignment itself, so it takes its own class of
 * way but leaves the buildings alone.
 */
export const DEFAULT_POLICY: Record<FacilityKind, SuppressionPolicy> = {
  building: BUILDING_POLICY,
  station: BUILDING_POLICY,
  'metro-entrance': BUILDING_POLICY,
  'car-park': BUILDING_POLICY,
  mall: BUILDING_POLICY,
  underground: BUILDING_POLICY,
  'ski-station': BUILDING_POLICY,
  flat: {},
  bridge:   { bridge: true, road: true, rail: true, tree: true, signal: true, furniture: true },
  tunnel:   { bridge: true, road: true, rail: true },
  road:     { road: true, bridge: true, tree: true, signal: true, furniture: true },
  railway:  { rail: true, bridge: true, tree: true, signal: true, furniture: true },
  unknown:  BUILDING_POLICY,
}

/** A kind that stands on a plot, as a house does: not the piece of a network, nor a flat of a building. */
export const isBuildingKind = (kind: FacilityKind): boolean => DEFAULT_POLICY[kind] === BUILDING_POLICY

/** Default skirt beyond the model outline, metres. */
export const DEFAULT_MARGIN_M = 2

/**
 * Share of a way's or ring's vertices that must fall inside the footprint for
 * the whole feature to go.
 *
 * Not "any vertex": a street that merely clips the corner of a plot would
 * vanish for its whole length, which is the failure mode that makes people turn
 * a feature like this off. Not "every vertex" either — OSM outlines and
 * surveyed ones never agree exactly. A clear majority means "this feature is
 * describing the same object the model describes".
 */
const COVERAGE_FRACTION = 0.6

/**
 * The other direction: how much bigger than the model an OSM polygon may be and
 * still count as describing the same thing.
 *
 * The coverage test above only fires when the OSM feature is INSIDE the model,
 * and that is only half of reality. Mappers routinely draw one polygon around a
 * whole complex — a temple precinct, a school, a factory, an urban block — and
 * the surveyed model of one building inside it never puts a single vertex of
 * that polygon anywhere near itself. Coverage comes out at zero and the mapped
 * mass stands straight through the model, which is the failure this constant
 * exists to close.
 *
 * The ratio is what keeps it honest. "The model's centre is inside this
 * polygon" on its own would delete an entire `landuse` district because a bus
 * shelter sits in it; requiring the polygon to be within a few multiples of the
 * model's own plan means "this outline is about this building", not "this
 * outline happens to contain it".
 */
const CONTAINMENT_AREA_RATIO = 6

/**
 * The third case, and the one neither test above can see: the two outlines
 * simply OVERLAP, with neither containing the other.
 *
 * Vertex coverage cannot express it. A mapped hall next door that pushes two of
 * its four corners into the model's plan scores 0.5 — and with four corners the
 * only scores available are 0, 0.25, 0.5, 0.75 and 1, so ANY rectangular
 * neighbour that overlaps by less than three corners survives however deep it
 * reaches. Containment cannot see it either: the model's centre is still on its
 * own side of the line. The result is a mapped facade standing through the
 * model's own facade, which is exactly the artefact suppression exists to
 * prevent, arriving by the one route left open.
 *
 * So the test is area: how much of the SMALLER of the two plans the pair have
 * in common. A third is deliberately low — two descriptions of one building
 * rarely agree better than that, mapped outlines being traced from imagery —
 * and it is still far above the sliver a neighbour shares when the two merely
 * touch along a party wall, which must survive. `CONTAINMENT_AREA_RATIO` guards
 * this direction too: a block or a campus that happens to overlap a corner of
 * the model is not describing it, and deleting it would be the worse artefact.
 */
const OVERLAP_FRACTION = 0.3

/**
 * A PLAN IS NOT A VOLUME: how tall a model must be, as a share of a mapped
 * building standing in its plan, to be that building.
 *
 * Every test above compares outlines, and an outline says nothing about what
 * is inside it. A metro station is a box under a square; a set of benches and
 * lamp posts is a box around a street. Their plans cover the buildings beside
 * and above them, the buildings score full coverage, and they are deleted —
 * which is how the corner block of Passeig de Gràcia 1 (the Apple Store, 19
 * and 22 m, both heights surveyed) vanished from Plaça de Catalunya: it stands
 * inside the 49 × 64 m plan of the mobility hub modelled under the square,
 * which rises under 3 m above the pavement.
 *
 * So a model that rises less than this share of a mapped building's MEASURED
 * height is not a model of it, whatever their plans say, and the building
 * stays. Two limits keep it honest:
 *
 *   • only a height somebody measured counts (`osm`, `overture`). An estimate
 *     is the map guessing, and a guess must not keep a mapped block standing
 *     through the pavilion that replaced it;
 *   • it does not apply when the MODEL stands inside the MAPPED outline
 *     (direction two). A fit-out of one storey is a small thing inside a big
 *     one and is entitled to show itself — the reverse of this case.
 *
 * A third is deliberately stark: a podium against its tower, a ground floor
 * against its block and a low annexe against its neighbour all clear it.
 */
export const DWARFED_SHARE = 1 / 3

/** A mapped shopping centre this many times the plan of a model of one is more than the model shows. */
const HALL_PIECE_TIMES = 1.8

/** Height sources that are evidence about the building rather than a guess. */
const MEASURED_HEIGHT: ReadonlySet<string> = new Set(['osm', 'overture'])

/**
 * Shoelace area of a polygon. Sign discarded; units are the caller's.
 *
 * Measured from the first vertex rather than from the coordinate origin. Every
 * polygon that reaches here is in the NORMALIZED frame, where a building is
 * ~1e-7 across at an absolute coordinate of order 1 — so `poly[j].x + poly[i].x`
 * is a sum of two numbers whose difference carries all the information, and the
 * products cancel down to the last few bits of a double. Shifting first costs
 * one subtraction per vertex and keeps the containment ratio below meaningful.
 */
export function polygonArea(poly: ReadonlyArray<{ x: number; y: number }>): number {
  if (poly.length < 3) return 0
  const ox = poly[0].x
  const oy = poly[0].y
  let twice = 0
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    twice += (poly[j].x - ox + poly[i].x - ox) * (poly[j].y - poly[i].y)
  }
  return Math.abs(twice) / 2
}

/** Centroid of a polygon's vertices. Good enough for a containment probe. */
export function polygonCentre(
  poly: ReadonlyArray<{ x: number; y: number }>,
): { x: number; y: number } {
  let x = 0
  let y = 0
  for (const p of poly) { x += p.x; y += p.y }
  return { x: x / poly.length, y: y / poly.length }
}

/** A plain planar point. The polygons here are read, never mutated. */
interface Pt { x: number; y: number }

/**
 * Convex hull of a set of points, counter-clockwise (Andrew's monotone chain).
 *
 * The overlap test clips one outline against the model's, and clipping needs a
 * CONVEX window to be exact. A model plan is the four corners of an oriented
 * box, so it is already convex and the hull is the identity — but the footprint
 * is caller-supplied, and a concave one fed to the clipper straight would
 * report an intersection larger than the two shapes actually share. Hulling
 * first makes the answer wrong only in the direction the module already
 * chooses: slightly more of the model's plan, and the model is what wins there.
 */
export function convexHull(points: ReadonlyArray<Pt>): Pt[] {
  if (points.length < 3) return points.map((p) => ({ x: p.x, y: p.y }))
  const pts = points.map((p) => ({ x: p.x, y: p.y }))
    .sort((a, b) => (a.x === b.x ? a.y - b.y : a.x - b.x))
  const cross = (o: Pt, a: Pt, b: Pt): number =>
    (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x)

  const build = (source: ReadonlyArray<Pt>): Pt[] => {
    const out: Pt[] = []
    for (const p of source) {
      while (out.length >= 2 && cross(out[out.length - 2], out[out.length - 1], p) <= 0) out.pop()
      out.push(p)
    }
    out.pop() // the last point starts the other half
    return out
  }
  const hull = [...build(pts), ...build([...pts].reverse())]
  return hull.length >= 3 ? hull : pts
}

/**
 * Area the two plans have in common — `subject` clipped by a CONVEX `clip`
 * (Sutherland–Hodgman), then measured.
 *
 * `clip` must be counter-clockwise and convex; `convexHull` above produces
 * exactly that. `subject` may be any simple polygon.
 *
 * Both polygons arrive already shifted to a local origin by the caller. That is
 * not a nicety: in the normalized frame a building spans ~1e-7 at an absolute
 * coordinate of order 1, so every cross product here would be a difference of
 * numbers agreeing to thirteen significant digits and the clipper would cut on
 * noise. Same trap that put an inferred roof a kilometre from its building.
 */
export function overlapArea(subject: ReadonlyArray<Pt>, clip: ReadonlyArray<Pt>): number {
  if (subject.length < 3 || clip.length < 3) return 0
  let out: Pt[] = subject.map((p) => ({ x: p.x, y: p.y }))

  for (let i = 0, j = clip.length - 1; i < clip.length; j = i++) {
    if (out.length === 0) return 0
    const a = clip[j]
    const b = clip[i]
    // Left of the edge a→b is inside, the hull being counter-clockwise.
    const side = (p: Pt): number => (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)
    const input = out
    out = []
    for (let k = 0, l = input.length - 1; k < input.length; l = k++) {
      const cur = input[k]
      const prev = input[l]
      const dCur = side(cur)
      const dPrev = side(prev)
      if (dCur >= 0) {
        if (dPrev < 0) out.push(intersect(prev, cur, dPrev, dCur))
        out.push(cur)
      } else if (dPrev >= 0) {
        out.push(intersect(prev, cur, dPrev, dCur))
      }
    }
  }
  return polygonArea(out)
}

/** Where the segment p→q crosses the clip edge, from the two signed distances. */
function intersect(p: Pt, q: Pt, dp: number, dq: number): Pt {
  const t = dp / (dp - dq)
  return { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t }
}

/**
 * IFC spatial classes that say what a file is a model OF.
 *
 * IFC4x3 is what made this answerable: before it, infrastructure was modelled
 * as an IfcBuilding or an IfcBuildingElementProxy and there was nothing in the
 * file to read. Anything not listed stays `unknown` rather than being guessed —
 * `IfcFacility` on its own means "some facility", which is not enough to start
 * deleting streets over, and reading intent out of a NAME ("Tunnel North") is
 * exactly the kind of guess that surprises people.
 */
const FACILITY_BY_CLASS: Record<string, FacilityKind> = {
  IFCBUILDING: 'building',
  IFCBRIDGE: 'bridge',
  IFCBRIDGEPART: 'bridge',
  IFCROAD: 'road',
  IFCROADPART: 'road',
  IFCRAILWAY: 'railway',
  IFCRAILWAYPART: 'railway',
  // Not in IFC4x3 — reserved for 4.4. Listed so a file that already uses it
  // works the day it arrives, rather than silently falling back to `building`
  // and deleting the city over a tunnel.
  IFCTUNNEL: 'tunnel',
  IFCTUNNELPART: 'tunnel',
}

/** The minimum a facility inference needs from a spatial tree node. */
export interface SpatialNodeLike {
  ifcClass: string
  children?: SpatialNodeLike[]
}

/**
 * What kind of facility a spatial tree describes.
 *
 * Depth-first, first match wins: the tree runs project → site → facility, so
 * the first facility class encountered is the one the file is about. A site
 * holding several buildings answers `building`, which is right — they are all
 * buildings.
 */
export function facilityKindFromTree(
  nodes: ReadonlyArray<SpatialNodeLike> | null | undefined,
): FacilityKind {
  if (!nodes) return 'unknown'
  for (const node of nodes) {
    const hit = FACILITY_BY_CLASS[(node.ifcClass ?? '').toUpperCase()]
    if (hit) return hit
    const nested = facilityKindFromTree(node.children)
    if (nested !== 'unknown') return nested
  }
  return 'unknown'
}

/** A building the worker added from Catastro or Overture, not mapped in OSM. */
export function isAddedFootprint(id: string | undefined): boolean {
  return !!id && (id.startsWith('wcat-') || id.startsWith('wovt-'))
}

/** Point-in-polygon, ray casting. Boundary counts as inside often enough. */
export function pointInPolygon(
  p: { x: number; y: number }, poly: ReadonlyArray<{ x: number; y: number }>,
): boolean {
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i]
    const b = poly[j]
    if ((a.y > p.y) !== (b.y > p.y)
      && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) {
      inside = !inside
    }
  }
  return inside
}

/** Grow a convex-ish polygon outward from its centroid by `margin`. */
export function expandPolygon(
  poly: ReadonlyArray<THREE.Vector2>, margin: number,
): THREE.Vector2[] {
  if (poly.length === 0 || margin === 0) return poly.map((p) => p.clone())
  const c = new THREE.Vector2()
  for (const p of poly) c.add(p)
  c.divideScalar(poly.length)
  return poly.map((p) => {
    const d = p.clone().sub(c)
    const len = d.length()
    // A vertex sitting exactly on the centroid cannot be pushed anywhere
    // meaningful; leaving it put is harmless in a polygon this small.
    return len > 0 ? p.clone().addScaledVector(d.divideScalar(len), margin) : p.clone()
  })
}

/** A ring's box once projected, from its two corners: north stays up in every projection used here. */
function boxOf(
  ring: ReadonlyArray<LatLonPoint>, project: (p: LatLonPoint) => { x: number; y: number },
): { minX: number; minY: number; maxX: number; maxY: number } {
  let south = Infinity; let west = Infinity
  let north = -Infinity; let east = -Infinity
  for (const p of ring) {
    if (p.lat < south) south = p.lat
    if (p.lat > north) north = p.lat
    if (p.lon < west) west = p.lon
    if (p.lon > east) east = p.lon
  }
  const a = project({ lat: south, lon: west })
  const b = project({ lat: north, lon: east })
  return { minX: Math.min(a.x, b.x), minY: Math.min(a.y, b.y), maxX: Math.max(a.x, b.x), maxY: Math.max(a.y, b.y) }
}

/**
 * Build the test used by every layer builder.
 *
 * Returns a predicate that answers "draw this?". With no footprints it is a
 * constant `true`, so the flat-map and no-model paths pay nothing.
 */
export function createSuppressor(...args: Parameters<typeof explainSuppression>): (feature: OsmFeature) => boolean {
  const why = explainSuppression(...args)
  return (feature) => why(feature) === null
}

/** The same test with its reason: null draws the feature, anything else says why not. */
export function explainSuppression(
  footprints: ReadonlyArray<ModelFootprint>,
  project: (p: LatLonPoint) => { x: number; y: number },
  overrides?: SuppressionPolicy,
): (feature: OsmFeature) => Suppressed | null {
  const active = footprints.filter((f) => f.polygon.length >= 3)
  const mouths = footprints.filter((f) => f.mouths?.length)
  if (active.length === 0 && mouths.length === 0) return () => null

  // Pre-expand once, and pre-compute a bounding box per footprint: the vast
  // majority of features in a 1.4 km box are nowhere near the model, and a box
  // rejection is two comparisons against a full point-in-polygon walk.
  const prepared = active.map((f) => {
    const poly = expandPolygon(f.polygon, f.marginN)
    let minX = Infinity; let minY = Infinity
    let maxX = -Infinity; let maxY = -Infinity
    for (const p of poly) {
      if (p.x < minX) minX = p.x
      if (p.y < minY) minY = p.y
      if (p.x > maxX) maxX = p.x
      if (p.y > maxY) maxY = p.y
    }
    const centre = polygonCentre(poly)
    const hullLocal = convexHull(poly.map((p) => ({ x: p.x - centre.x, y: p.y - centre.y })))
    const holds = ringTester(poly), area = polygonArea(poly)
    // An L, a U or a garden between houses: its hull and its middle speak for ground that is not its own.
    const notched = area < polygonArea(hullLocal) * FILLS_HULL
    return {
      poly, minX, minY, maxX, maxY,
      // A long model's plan has thousands of corners: walked whole for every vertex, it held the page 16 s.
      holds,
      area,
      centre,
      notchedLocal: notched ? poly.map((p) => ({ x: p.x - centre.x, y: p.y - centre.y })) : null,
      centred: !notched || holds(centre.x, centre.y),
      // The clip window for the overlap test, hulled once and held about the
      // model's own centre so the clipper works on numbers with room in them.
      hullLocal,
      policy: { ...DEFAULT_POLICY[f.kind], ...overrides },
      riseM: f.riseM,
      level: f.level,
      mall: f.kind === 'mall',
      courtsOnly: f.courtsOnly,
      noRoads: f.noRoads,
      modelId: f.modelId,
      infrastructure: DEFAULT_POLICY[f.kind] !== BUILDING_POLICY,
    }
  })

  return (feature: OsmFeature): Suppressed | null => {
    const access = feature.style?.access
    if (access) {
      // A way down is one thing whoever drew it: by its head, its foot or its node.
      const at = [feature.point, access.head, access.foot].filter((p) => p !== undefined).map(project)
      for (const f of mouths) {
        // A lift is a box of its own beside the stairs: the stairs do not replace it.
        const reach = (f.mouthReachN ?? 0) * (access.lift ? 0.25 : 1)
        if (f.mouths!.some((m) => at.some((p) => Math.hypot(p.x - m.x, p.y - m.y) <= reach))) return { why: 'mouth', modelId: f.modelId }
      }
      // Its shaft would come down through the roof of the hall the model draws, unbroken there.
      for (const f of prepared) if (f.noRoads && at.some((p) => f.holds(p.x, p.y))) return { why: 'mouth', modelId: f.modelId }
    }
    const clashes = clashesAt(feature)
    // Projected once, and only when it comes near a model: a district has a
    // hundred thousand ring vertices and a model can bring many outlines.
    let box: ReturnType<typeof boxOf> | null = null
    let ringN: Array<{ x: number; y: number }> | null = null
    for (const f of prepared) {
      const court = f.courtsOnly === true
      if (court ? !isCourt(feature) : !f.policy[feature.kind]) continue
      if (f.level && !clashes(f.level)) continue
      if (f.noRoads && feature.kind === 'road' && feature.functional !== 'pedestrian') continue
      const same: Suppressed = { why: f.infrastructure && feature.kind !== 'building' && !feature.point ? 'infrastructure' : 'same', modelId: f.modelId }

      if (feature.point) {
        const p = project(feature.point)
        if (p.x < f.minX || p.x > f.maxX || p.y < f.minY || p.y > f.maxY) continue
        if (f.holds(p.x, p.y)) return { why: access ? 'mouth' : 'inside', modelId: f.modelId }
        continue
      }

      const ring = feature.ring
      if (!ring || ring.length === 0) continue
      // Every test below needs the two to share some ground.
      box ??= boxOf(ring, project)
      if (box.maxX < f.minX || box.minX > f.maxX || box.maxY < f.minY || box.minY > f.maxY) continue
      const projected = ringN ??= ring.map(project)

      // Direction one: the mapped feature sits inside the model's plan. The
      // ring's own bounds fall out of the same walk and pay for the cheap
      // rejection that direction two opens with.
      let inside = 0
      let rMinX = Infinity; let rMinY = Infinity
      let rMaxX = -Infinity; let rMaxY = -Infinity
      for (const p of projected) {
        if (p.x < rMinX) rMinX = p.x
        if (p.y < rMinY) rMinY = p.y
        if (p.x > rMaxX) rMaxX = p.x
        if (p.y > rMaxY) rMaxY = p.y
        if (p.x < f.minX || p.x > f.maxX || p.y < f.minY || p.y > f.maxY) continue
        if (f.holds(p.x, p.y)) inside++
      }
      // The gallery of a shopping centre is a piece of the hall mapped round it: that one is opened (host-building).
      if (f.mall && feature.kind === 'building' && (feature.style?.mall || feature.style?.use === 'retail') && f.area > 0 && polygonArea(projected) > f.area * HALL_PIECE_TIMES
        && overlapArea(projected.map((p) => ({ x: p.x - f.centre.x, y: p.y - f.centre.y })), f.hullLocal) > f.area * 0.55) continue
      // A building several times the model's height is not the model, however
      // much of it stands in the model's plan — see DWARFED_SHARE.
      const dwarfed = feature.kind === 'building' && f.riseM !== undefined
        && MEASURED_HEIGHT.has(feature.height?.source ?? '')
        && f.riseM < (feature.height.heightM - feature.height.minHeightM) * DWARFED_SHARE
      if (!dwarfed && inside / projected.length >= COVERAGE_FRACTION) return same
      if (court) continue
      // A building:PART touching the plan is a piece of the structure the model
      // replaces. The Oriental Pearl is mapped as some sixty parts and no
      // outline; the ones at the feet of its raking legs only straddle the
      // model's edge, and left standing they drew a grey second tower round it.
      if (!dwarfed && feature.isBuildingPart && inside > 0) return same

      // A footprint we ADDED from a non-OSM feed (Catastro-only `wcat-`,
      // Overture `wovt-`) is never a district that merely holds the model: any
      // overlap means it is the model's plot drawn by someone else, so the IFC
      // replaces it whatever its size. Measured: a 196-vertex Catastro port
      // shed covering the whole pier and Hotel Vela with it.
      // Not for a parapet or a stair hut: that is nobody's plot.
      if (feature.kind === 'building' && isAddedFootprint(feature.id) && projected.length >= 3 && !(f.level && (f.riseM ?? 0) < 3.5)) {
        if (inside > 0) return same
        if (f.poly.some((v) => v.x >= rMinX && v.x <= rMaxX && v.y >= rMinY && v.y <= rMaxY && pointInPolygon(v, projected))) return same
      }

      // Both remaining directions need the areas, and both refuse to touch a
      // polygon far larger than the model — see CONTAINMENT_AREA_RATIO.
      if (projected.length < 3 || f.area <= 0) continue
      const ringArea = polygonArea(projected)
      if (ringArea > f.area * CONTAINMENT_AREA_RATIO) continue

      // Direction two: the model sits inside the mapped feature.
      if (f.centred && f.centre.x >= rMinX && f.centre.x <= rMaxX
        && f.centre.y >= rMinY && f.centre.y <= rMaxY
        && pointInPolygon(f.centre, projected)) {
        return same
      }
      if (dwarfed) continue

      // Direction three: neither contains the other, but the two plans share
      // enough ground to be descriptions of the same building. Last because it
      // is the only test that clips, and the two boxes above have already sent
      // every distant feature away.
      if (rMaxX < f.minX || rMinX > f.maxX || rMaxY < f.minY || rMinY > f.maxY) continue
      const ringLocal = projected.map((p) => ({ x: p.x - f.centre.x, y: p.y - f.centre.y }))
      const enough = Math.min(ringArea, f.area) * OVERLAP_FRACTION
      const shared = overlapArea(ringLocal, f.hullLocal)
      if (shared > 0 && shared >= enough && (!f.notchedLocal || sharedByCount(ringLocal, f.notchedLocal) >= enough)) return same
    }
    return null
  }
}

/**
 * The model's plan outline as a polygon in the normalized frame.
 *
 * Takes the four ground-plan corners of a world-space AABB and maps them
 * through the caller's world→normalized conversion. An AABB is a coarse stand-in
 * for a real footprint — a diagonal building gets a box larger than itself — so
 * this is deliberately the ONLY place that assumption lives: hand
 * `createSuppressor` a tighter polygon and everything downstream improves with
 * no other change.
 */
export function footprintFromBounds(
  bounds: { center: { x: number; y: number; z: number }; size: { x: number; y: number; z: number } },
  toNormalized: (worldX: number, worldZ: number) => { x: number; y: number },
  kind: FacilityKind,
  marginN: number,
): ModelFootprint {
  const hx = Math.abs(bounds.size.x) / 2
  const hz = Math.abs(bounds.size.z) / 2
  const corners: Array<[number, number]> = [
    [bounds.center.x - hx, bounds.center.z - hz],
    [bounds.center.x + hx, bounds.center.z - hz],
    [bounds.center.x + hx, bounds.center.z + hz],
    [bounds.center.x - hx, bounds.center.z + hz],
  ]
  const polygon = corners.map(([wx, wz]) => {
    const n = toNormalized(wx, wz)
    return new THREE.Vector2(n.x, n.y)
  })
  // The mapping can flip winding; the point-in-polygon test does not care, but
  // expandPolygon's outward direction does, and it works from the centroid, so
  // winding is irrelevant here too. Left unnormalized on purpose.
  return { polygon, kind, marginN }
}

/** How close two building parts must be to count as one structure, metres. */
export const PART_CONTACT_M = 2

/**
 * The building parts still standing that touch a part the model replaced,
 * followed from part to part: one structure, so they go too.
 *
 * A model's plan is its own outline, and OSM's version of the same landmark is
 * rarely the same size. The Oriental Pearl is mapped as some sixty parts with no
 * outline; its raking legs run past the IFC's, and their outer pieces, clear of
 * the plan, stood round the model as a second, grey tower. Nothing but parts is
 * followed, so the ordinary building next door is never reached this way.
 */
export function withAttachedPartsRemoved(
  all: ReadonlyArray<OsmFeature>, kept: ReadonlyArray<OsmFeature>, mToDeg: { lat: number; lon: number },
): OsmFeature[] {
  const keptIds = new Set(kept.map((f) => f.id))
  const box = (f: OsmFeature) => {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
    for (const p of f.ring!) { x0 = Math.min(x0, p.lon); y0 = Math.min(y0, p.lat); x1 = Math.max(x1, p.lon); y1 = Math.max(y1, p.lat) }
    return { x0, y0, x1, y1 }
  }
  const parts = all.filter((f) => f.isBuildingPart && f.ring && f.ring.length >= 3)
  const removed = parts.filter((f) => !keptIds.has(f.id)).map(box)
  if (removed.length === 0) return [...kept]
  const standing = parts.filter((f) => keptIds.has(f.id)).map((f) => ({ f, b: box(f) }))
  const gx = PART_CONTACT_M * mToDeg.lon, gy = PART_CONTACT_M * mToDeg.lat
  const touches = (a: ReturnType<typeof box>, b: ReturnType<typeof box>) =>
    a.x0 - gx <= b.x1 && b.x0 - gx <= a.x1 && a.y0 - gy <= b.y1 && b.y0 - gy <= a.y1
  const drop = new Set<string>()
  let frontier = removed
  while (frontier.length > 0) {
    const next: Array<ReturnType<typeof box>> = []
    for (const s of standing) {
      if (drop.has(s.f.id)) continue
      if (frontier.some((r) => touches(r, s.b))) { drop.add(s.f.id); next.push(s.b) }
    }
    frontier = next
  }
  return drop.size === 0 ? [...kept] : kept.filter((f) => !drop.has(f.id))
}
