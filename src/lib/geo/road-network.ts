// ─── road-network ─────────────────────────────────────────────────────────────
// Turns a bag of independent OSM road centrelines into a CONNECTED network, and
// from that network into surfaces that meet properly.
//
// The old model was `road segment → road segment`: every way was buffered to a
// fixed width on its own and the pieces were left to overlap. That is fine on a
// straight and wrong everywhere else — a fork leaves a wedge of missing asphalt,
// a merge crosses two kerbs in the middle of the carriageway, a roundabout gets
// its ring painted over by every approach, and a change of width is a
// perpendicular step.
//
// This module implements `road segment → intersection node → road segment`:
//
//   1. TOPOLOGY.  Overpass `out geom` hands us coordinates but no node ids, so
//      shared nodes are recovered by snapping vertices to a grid. Ways are then
//      SPLIT at every shared interior node, so each edge runs node → node.
//   2. NODE SOLVER.  At a node of degree >= 3 the outgoing directions are sorted
//      by heading; for each adjacent pair the left border of one is intersected
//      with the right border of the next. That single intersection yields both
//      how far each arm must be pulled BACK and the fillet vertex between them.
//      Walking the pairs closes a polygon, and that polygon is the junction.
//   3. RIBBONS.  What is left of each edge is offset along the ANGLE BISECTOR
//      with a miter limit, and carries a half-width PER VERTEX, so a change of
//      width becomes a flare instead of a step.
//
// Roundabouts get no special case, deliberately. Once the topology is real the
// circular way is split into arcs between entries, and each entry is an ordinary
// degree-3 node where two of the three arms happen to be tangent to the ring.
// The generic solver then produces the tangential merge for free — which is the
// whole reason for solving nodes generically instead of enumerating junction
// types one by one.
//
// PURE: geometry in, geometry out. No materials, no scene, no I/O.

import * as THREE from 'three'
import { alignEdges } from './road-alignment'
import { runToEnd, type Steps } from './steps'

/** One centreline handed to the network builder, already in the planar frame. */
export interface NetworkWay {
  id: string
  /**
   * The FEATURE this centreline came from.
   *
   * The builder splits a way at every shared node, so one source alignment
   * becomes several ribbons. Anything that has to look something up about the
   * original — its vertical profile, its tags, its identity in a picked-feature
   * event — needs to know which one it was, and reconstructing that by parsing
   * the generated id (`w51#2` → `w51`) is exactly the kind of string surgery
   * that breaks the first time an id legitimately contains a `#`. Carried
   * explicitly instead. Defaults to `id` for callers that do not split.
   */
  sourceId?: string
  points: ReadonlyArray<THREE.Vector2>
  elevations?: ReadonlyArray<number>
  smooth?: boolean
  /** Driven at speed: one curve through its points and over its nodes (road-alignment). */
  fast?: boolean
  /** Half the carriageway width, in the same units as `points`. */
  halfWidth: number
  tone: [number, number, number]
  /** Markings belong to the edge, never to the junction it runs into. */
  centreLine?: boolean
  /** Lane count when mapped — drives interior lane dividers. */
  lanes?: number
  /** One-way carriageways have no centre line to divide opposing traffic. */
  oneway?: boolean
  /** One-way against the way's own direction — flips the arrows, not the lanes. */
  onewayReverse?: boolean
  /** Raw `turn:lanes`; validated against `lanes` where it is drawn. */
  turnLanes?: string
  /**
   * `junction=roundabout|circular`. Only the island solver reads it: the arcs of
   * a roundabout are ordinary edges and are solved as such — see splitWays.
   */
  roundabout?: boolean
}

/** A node-to-node stretch of carriageway, already pulled back from its ends. */
export interface RoadRibbon {
  startNode: THREE.Vector2
  endNode: THREE.Vector2
  /** Identity of THIS piece of geometry — unique, and not a feature id. */
  id: string
  /** Identity of the FEATURE it was cut from. See `NetworkWay.sourceId`. */
  sourceId: string
  /** Trimmed centreline. Always >= 2 points. */
  centre: THREE.Vector2[]
  /** Half-width at each centreline point — tapered where widths change. */
  halfWidths: number[]
  /** Mitred borders. Same length as `centre`. */
  left: THREE.Vector2[]
  right: THREE.Vector2[]
  /**
   * Triangles closing the outside of a turn too sharp to mitre. Each is a wedge
   * anchored on its centreline vertex.
   */
  joins: THREE.Vector2[][]
  tone: [number, number, number]
  centreLine: boolean
  lanes?: number
  oneway?: boolean
  onewayReverse?: boolean
  turnLanes?: string
  /** True where a junction consumed the end — no end cap belongs there. */
  trimmedStart: boolean
  trimmedEnd: boolean
}

/** The surface that fills a node where three or more carriageways meet. */
export interface RoadJunctionSurface {
  /** Actual incident features; proximity is insufficient at stacked crossings. */
  sourceIds: string[]
  /** Open arm boundaries, which must never acquire a wall or railing. */
  mouths: Array<[THREE.Vector2, THREE.Vector2]>
  at: THREE.Vector2
  /** CCW polygon, star-shaped about `at`, ready to fan-triangulate. */
  polygon: THREE.Vector2[]
  tone: [number, number, number]
  /** Half-width of the widest arm — what the kerb drop should match. */
  halfWidth: number
}

/**
 * The centre of a roundabout.
 *
 * WHY IT NEEDED ITS OWN THING. The solver treats a roundabout correctly as a
 * ring of ordinary edges, and that is the right call for the carriageway. But a
 * ring of ribbons has a HOLE in the middle, and nothing was ever drawn into it —
 * so every roundabout in the scene showed the basemap through its own centre.
 * That is not a shading problem or a junction problem; it is a missing surface,
 * and no amount of tuning the node solver would have produced it.
 */
export interface RoadIsland {
  /** Inner kerb, CCW and ready to fan-triangulate about `centre`. */
  polygon: THREE.Vector2[]
  centre: THREE.Vector2
  /** Mean inner radius, in the units `points` are in. */
  radius: number
}

/**
 * The whole of an edge, node to node, before any junction pulls it back.
 *
 * What `street-surface` joins into one carriageway: overlapping at the nodes is
 * the point there, so nothing is trimmed and nothing can be left missing.
 */
export interface RoadSpan {
  id: string
  sourceId: string
  centre: THREE.Vector2[]
  halfWidths: number[]
  /** What the node solver took off each end for this edge's ribbon. */
  trimStart: number
  trimEnd: number
  /** How many arms meet at each end. */
  armsStart: number
  armsEnd: number
}

/** Closes the outside of the turn where spans meet at a node. */
export interface NodeCap { at: THREE.Vector2; radius: number; sourceIds: string[] }

export interface RoadNetwork {
  ribbons: RoadRibbon[]
  spans: RoadSpan[]
  caps: NodeCap[]
  junctions: RoadJunctionSurface[]
  /** Centres of roundabouts. Empty where the patch has none. */
  islands: RoadIsland[]
  /** Ways that survived as drawable geometry — the layer's feature count. */
  count: number
}

/**
 * How close two vertices must be to count as the same node. OSM ways that share
 * a node share its coordinates EXACTLY, so this only has to absorb the rounding
 * of the lat/lon → planar projection. Generous enough to also catch the near
 * misses of hand-drawn data, small enough that the two carriageways of a dual
 * road never collapse into one node.
 */
export const DEFAULT_SNAP_M = 0.3

/**
 * A junction may never eat more than this share of an edge. Short links between
 * two big junctions are common — the stub between the halves of a dual
 * carriageway — and an unclamped trim would consume one whole.
 */
const MAX_TRIM_FRACTION = 0.42

/**
 * Nor more than this many half-widths. Two nearly parallel roads meeting at a
 * sliver angle have their border intersection hundreds of metres away: the
 * geometrically exact answer, and a visually absurd one.
 */
const MAX_TRIM_WIDTHS = 5

/** Beyond this the miter spike is longer than it is useful; bevel instead. */
const MITER_LIMIT = 2.5

/** Over how many half-widths a change of carriageway width is blended. */
const TAPER_WIDTHS = 5
/** Stations a flare is sampled at. */
const FLARE_STATIONS = 12

/** A turn smaller than this (cosine, about 5°) leaves nothing to cap. */
const CAP_MIN_TURN_COS = 0.996
/** Two arms within this of a straight line (cosine, 25°) are one road going on. */
const ONWARD_COS = 0.906
/** Past this difference in width it is a side street that happens to line up. */
const ONWARD_MAX_RATIO = 2.5

/** Below this |sin| between two headings the arms count as parallel. */
const PARALLEL_EPS = 1e-3

/** Turn sharper than this leaves a gap the miter alone will not cover. */
const JOIN_FAN_SIN = 0.02

// ── Small vector helpers ───────────────────────────────────────────────────────

/** Left-hand unit normal of a unit direction. */
function leftOf(d: THREE.Vector2): THREE.Vector2 {
  return new THREE.Vector2(-d.y, d.x)
}

function cross(a: THREE.Vector2, b: THREE.Vector2): number {
  return a.x * b.y - a.y * b.x
}

/** Cumulative arc length of a polyline. */
function arcLengths(points: ReadonlyArray<THREE.Vector2>): number[] {
  const cum = [0]
  for (let i = 1; i < points.length; i++) cum.push(cum[i - 1] + points[i - 1].distanceTo(points[i]))
  return cum
}

// ── 1. Topology ────────────────────────────────────────────────────────────────

interface RawEdge {
  wayIndex: number
  points: THREE.Vector2[]
  from: number
  to: number
}

interface HalfEdge {
  edge: number
  /** True when this end is the edge's start. */
  atStart: boolean
  /** Unit direction pointing AWAY from the node, along the edge. */
  dir: THREE.Vector2
  halfWidth: number
}

/**
 * Index every vertex of every way onto a snapping grid.
 *
 * Grid buckets alone would separate two vertices that straddle a cell boundary,
 * so each lookup probes the eight neighbouring cells too. That costs nine map
 * reads per vertex and removes the entire class of bug where two roads meet on
 * paper and miss in the mesh.
 *
 * Keyed by column, then row, as numbers. It was one `${ix}:${iy}` string per
 * probe — nine string builds and hashes per vertex, in the busiest loop of the
 * topology pass. The probe order is unchanged, so the node a vertex snaps to is
 * the same one it always was.
 */
class NodeIndex {
  private readonly cells = new Map<number, Map<number, number[]>>()
  readonly positions: THREE.Vector2[] = []
  /** How many way-vertices landed on each node. */
  readonly uses: number[] = []
  private readonly elevations: Array<number | undefined> = []

  constructor(private readonly snap: number) {}

  /** Node id for a point, creating one when nothing sits within `snap`. */
  add(p: THREE.Vector2, elevation?: number): number {
    const ix = Math.floor(p.x / this.snap)
    const iy = Math.floor(p.y / this.snap)
    const snapSq = this.snap * this.snap
    for (let dx = -1; dx <= 1; dx++) {
      const column = this.cells.get(ix + dx)
      if (!column) continue
      for (let dy = -1; dy <= 1; dy++) {
        const bucket = column.get(iy + dy)
        if (!bucket) continue
        for (const id of bucket) {
          const existing = this.elevations[id]
          if (elevation !== undefined && existing !== undefined && Math.abs(existing-elevation)>this.snap*3) continue
          if (this.positions[id].distanceToSquared(p) <= snapSq) {
            this.uses[id]++
            return id
          }
        }
      }
    }
    const id = this.positions.length
    this.positions.push(p.clone())
    this.elevations.push(elevation)
    this.uses.push(1)
    let column = this.cells.get(ix)
    if (!column) {
      column = new Map()
      this.cells.set(ix, column)
    }
    const bucket = column.get(iy)
    if (bucket) bucket.push(id)
    else column.set(iy, [id])
    return id
  }
}

/**
 * Split every way at the nodes it shares with another, so the result is a graph
 * of node-to-node edges.
 *
 * A closed way with no shared node (an isolated loop) stays one edge that begins
 * and ends on the same node. A closed way WITH shared nodes is rotated to start
 * on one of them, so the seam closes as an ordinary edge rather than being left
 * un-joined — which is exactly the notch a roundabout used to show at whichever
 * vertex the mapper happened to start drawing from.
 */
function* splitWays(ways: ReadonlyArray<NetworkWay>, index: NodeIndex): Steps<RawEdge[]> {
  // Pass 1 registers every vertex, so `uses` is complete before we decide where
  // to cut. Node ids are stable, so pass 2 re-reads them for free.
  const nodeIds: number[][] = []
  for (const w of ways) {
    yield
    nodeIds.push(w.points.map((p,i) => index.add(p,w.elevations?.[i])))
  }

  const edges: RawEdge[] = []
  for (let wi = 0; wi < ways.length; wi++) {
    yield
    const way = ways[wi]
    let ids = nodeIds[wi]
    let pts = way.points.map((p) => p.clone())
    if (ids.length < 2) continue

    const closed = ids[0] === ids[ids.length - 1] && ids.length > 2
    if (closed) {
      ids = ids.slice(0, -1)
      pts = pts.slice(0, -1)
      // The closing vertex counted this way's own start twice, hence `> 2` there.
      let start = ids.findIndex((id, i) => index.uses[id] > (i === 0 ? 2 : 1))
      if (start < 0) start = 0
      ids = [...ids.slice(start), ...ids.slice(0, start), ids[start]]
      pts = [...pts.slice(start), ...pts.slice(0, start), pts[start].clone()]
    }

    let runPts: THREE.Vector2[] = [pts[0]]
    let runFrom = ids[0]
    for (let i = 1; i < ids.length; i++) {
      runPts.push(pts[i])
      const shared = index.uses[ids[i]] > 1
      const last = i === ids.length - 1
      if ((shared || last) && runPts.length >= 2) {
        edges.push({ wayIndex: wi, points: runPts, from: runFrom, to: ids[i] })
        if (last) break
        runPts = [pts[i].clone()]
        runFrom = ids[i]
      }
    }
  }
  return edges
}

// ── 2. Node solver ─────────────────────────────────────────────────────────────

/** Unit direction leaving a polyline from one end, skipping degenerate steps. */
export function endDirection(
  points: ReadonlyArray<THREE.Vector2>, atStart: boolean,
): THREE.Vector2 | null {
  if (atStart) {
    for (let i = 1; i < points.length; i++) {
      const d = points[i].clone().sub(points[0])
      if (d.lengthSq() > 0) return d.normalize()
    }
    return null
  }
  const n = points.length - 1
  for (let i = n - 1; i >= 0; i--) {
    const d = points[i].clone().sub(points[n])
    if (d.lengthSq() > 0) return d.normalize()
  }
  return null
}

export interface Fillet {
  /** Where the two borders actually meet, or null when they are parallel. */
  point: THREE.Vector2 | null
  /** Arc length each arm must give up for its border to reach that meeting. */
  trimA: number
  trimB: number
}

/**
 * Where the left border of arm `a` meets the right border of arm `b`.
 *
 * Both borders are rays leaving the node, and solving them as LINES rather than
 * segments is what makes one formula cover every topology. A wide open wedge
 * meets BEHIND the node, which clamps to no trim at all (a plain T-junction). A
 * tight wedge meets far down both arms, which is the flare a fork or a merge
 * needs. A sliver wedge — a slip road peeling off almost parallel — meets near
 * infinity, which is detected here and clamped by the caller.
 */
export function solveFillet(
  at: THREE.Vector2,
  dirA: THREE.Vector2, halfA: number,
  dirB: THREE.Vector2, halfB: number,
): Fillet {
  const originA = at.clone().addScaledVector(leftOf(dirA), halfA)
  const originB = at.clone().addScaledVector(leftOf(dirB), -halfB)
  const denom = cross(dirA, dirB)
  if (Math.abs(denom) < PARALLEL_EPS) return { point: null, trimA: 0, trimB: 0 }

  const delta = originB.clone().sub(originA)
  const tA = cross(delta, dirB) / denom
  const tB = cross(delta, dirA) / denom
  return { point: originA.clone().addScaledVector(dirA, tA), trimA: tA, trimB: tB }
}

// ── 3. Ribbons ─────────────────────────────────────────────────────────────────

/**
 * Cut `start` off the head and `end` off the tail of a polyline, inserting an
 * interpolated vertex at each cut. Null when nothing usable is left.
 */
export function trimPolyline(
  points: ReadonlyArray<THREE.Vector2>, start: number, end: number,
): THREE.Vector2[] | null {
  if (points.length < 2) return null
  const cum = arcLengths(points)
  const total = cum[cum.length - 1]
  const s = Math.max(0, start)
  const e = total - Math.max(0, end)
  if (!(total > 0) || e - s <= 0) return null

  /** Point at arc length `d`. */
  const at = (d: number): THREE.Vector2 => {
    let i = 1
    while (i < cum.length - 1 && cum[i] < d) i++
    const seg = cum[i] - cum[i - 1]
    const t = seg > 0 ? (d - cum[i - 1]) / seg : 0
    return points[i - 1].clone().lerp(points[i], t)
  }

  const out: THREE.Vector2[] = [at(s)]
  for (let i = 0; i < points.length; i++) {
    if (cum[i] > s && cum[i] < e) out.push(points[i].clone())
  }
  out.push(at(e))
  return out.length >= 2 ? out : null
}

/**
 * Blend a half-width from `target` at one end back to the edge's own width.
 *
 * This is what turns "a 6 m street becomes a 12 m avenue" from a perpendicular
 * step into a flare. Applied at degree-2 nodes only: where three arms meet, the
 * junction polygon already provides the transition.
 */
export function taperHalfWidths(
  halfWidths: number[], cum: ReadonlyArray<number>,
  fromStart: boolean, target: number, distance: number,
): void {
  if (!(distance > 0) || !(target > 0)) return
  const total = cum[cum.length - 1]
  for (let i = 0; i < halfWidths.length; i++) {
    const d = fromStart ? cum[i] : total - cum[i]
    if (d >= distance) continue
    const t = d / distance
    // Smoothstep: a linear blend lands with a visible crease.
    const k = 1 - t * t * (3 - 2 * t)
    halfWidths[i] = halfWidths[i] + Math.max(0, target - halfWidths[i]) * k
  }
}

/** A centreline with its half-widths, widened towards the ends that ask for it. */
function flareCentre(
  points: ReadonlyArray<THREE.Vector2>, halfWidth: number, flareStart: number, flareEnd: number,
): { centre: THREE.Vector2[]; halfWidths: number[] } {
  let centre = points.map((p) => p.clone())
  // A two-vertex OSM segment still needs stations inside its width transition.
  // Sample only the flare, keeping long constant-width spans inexpensive.
  if (flareStart > 0 || flareEnd > 0) {
    const lengths = arcLengths(centre)
    const total = lengths[lengths.length - 1]
    const stations = new Set(lengths)
    for (const [target, reverse] of [[flareStart, false], [flareEnd, true]] as const) {
      if (!(target > 0)) continue
      const reach = Math.min(total, TAPER_WIDTHS * target)
      for (let s = 1; s <= FLARE_STATIONS; s++) stations.add(reverse ? total - reach * s / FLARE_STATIONS : reach * s / FLARE_STATIONS)
    }
    const original = centre
    centre = [...stations].sort((a, b) => a - b).map((s) => {
      let i = 1
      while (i < lengths.length - 1 && lengths[i] < s) i++
      const t = (s - lengths[i - 1]) / Math.max(1e-15, lengths[i] - lengths[i - 1])
      return original[i - 1].clone().lerp(original[i], t)
    })
  }
  const cum = arcLengths(centre)
  const halfWidths = new Array<number>(centre.length).fill(halfWidth)
  // On an edge shorter than the taper it still has to be over by the next node.
  const reachOf = (target: number): number => Math.min(cum[cum.length - 1], TAPER_WIDTHS * target)
  if (flareStart > 0) taperHalfWidths(halfWidths, cum, true, flareStart, reachOf(flareStart))
  if (flareEnd > 0) taperHalfWidths(halfWidths, cum, false, flareEnd, reachOf(flareEnd))
  return { centre, halfWidths }
}

/**
 * Mitred borders for a centreline of varying half-width.
 *
 * Each interior vertex is offset along the ANGLE BISECTOR, scaled by 1/cos(θ/2)
 * so the border stays parallel to both segments. That is what removes the wedge
 * a per-segment buffer leaves on the outside of every turn, and it is why a wide
 * curve now reads as a curve rather than as a chain of rectangles. Past the
 * miter limit the spike is cut back and the remaining gap is closed by an
 * explicit fan, which keeps hairpins continuous without self-intersecting.
 */
export function mitredBorders(
  centre: ReadonlyArray<THREE.Vector2>, halfWidths: ReadonlyArray<number>,
): { left: THREE.Vector2[]; right: THREE.Vector2[]; joins: THREE.Vector2[][] } {
  const left: THREE.Vector2[] = []
  const right: THREE.Vector2[] = []
  const joins: THREE.Vector2[][] = []

  const dirs: (THREE.Vector2 | null)[] = []
  for (let i = 0; i < centre.length - 1; i++) {
    const d = centre[i + 1].clone().sub(centre[i])
    dirs.push(d.lengthSq() > 0 ? d.normalize() : null)
  }

  for (let i = 0; i < centre.length; i++) {
    const h = halfWidths[i] ?? halfWidths[halfWidths.length - 1]
    const prev = i > 0 ? dirs[i - 1] : null
    const next = i < dirs.length ? dirs[i] : null
    const a = prev ?? next
    const b = next ?? prev
    if (!a || !b) {
      // Fully degenerate vertex: collapse the station so the strip stays valid.
      left.push(centre[i].clone())
      right.push(centre[i].clone())
      continue
    }

    const nA = leftOf(a)
    const nB = leftOf(b)
    const bis = nA.clone().add(nB)
    let normal = nB
    let scale = 1
    if (bis.lengthSq() > 1e-12) {
      bis.normalize()
      const cosHalf = bis.dot(nB)
      scale = Math.abs(cosHalf) > 1e-6 ? 1 / cosHalf : MITER_LIMIT
      normal = bis
    }

    const clamped = Math.min(Math.abs(scale), MITER_LIMIT)
    const l = centre[i].clone().addScaledVector(normal, h * clamped)
    const r = centre[i].clone().addScaledVector(normal, -h * clamped)
    left.push(l)
    right.push(r)

    // Where the miter was cut back — or the turn is simply sharp — the outside
    // of the corner is short of asphalt. Fanning the vertex out to both segment
    // normals covers that gap whatever the angle, including a switchback where
    // no miter exists at all.
    const turn = cross(a, b)
    if (prev && next && (Math.abs(scale) > MITER_LIMIT || Math.abs(turn) > JOIN_FAN_SIN)) {
      // A left turn opens the gap on the right, and the reverse.
      const outward = turn > 0 ? -1 : 1
      const p0 = centre[i].clone().addScaledVector(nA, outward * h)
      const p1 = centre[i].clone().addScaledVector(nB, outward * h)
      const tip = outward > 0 ? l : r
      joins.push([centre[i].clone(), p0, tip])
      joins.push([centre[i].clone(), tip, p1])
    }
  }
  return { left, right, joins }
}

// ── 6. Curve smoothing ─────────────────────────────────────────────────────────

/**
 * Above this turn at a vertex, the corner is INTENTIONAL and is left alone.
 *
 * The distinction this constant draws is the whole point of the pass. A mapper
 * tracing a bend puts down a run of small turns, and drawing those as facets is
 * what makes a wide curved carriageway look like it was cut from a hexagon. The
 * same mapper tracing a street corner puts down ONE large turn, and rounding
 * that is not a smoothing artefact — it is deleting the corner.
 *
 * 35° is comfortably above what a traced curve produces per vertex at OSM's
 * usual spacing and comfortably below a junction turn.
 */
const SMOOTH_MAX_TURN = Math.cos((35 * Math.PI) / 180)

/** Chaikin passes. Two is the knee: three is invisible and costs 4x the points. */
const SMOOTH_PASSES = 2

/** Corners closer together than this are already dense enough to read as curved. */
const SMOOTH_MIN_SEGMENT_WIDTHS = 0.75

/**
 * Round the gentle corners of a centreline, leaving the sharp ones alone.
 *
 * ENDPOINTS NEVER MOVE. They are graph nodes: the junction solver has already
 * agreed on where they are, and a smoothing pass that nudged them would open a
 * gap between a carriageway and the junction surface it runs into — which is a
 * far more visible defect than the facets this removes.
 *
 * Chaikin rather than a spline through the points, because Chaikin's limit curve
 * stays INSIDE the original polyline's hull. A road that bulges outside the
 * vertices the mapper surveyed is a road that has moved.
 */
export function smoothCurve(
  points: ReadonlyArray<THREE.Vector2>, halfWidth: number,
): THREE.Vector2[] {
  if (points.length < 3) return points.map((p) => p.clone())
  const minSeg = halfWidth * SMOOTH_MIN_SEGMENT_WIDTHS

  let cur = points.map((p) => p.clone())
  for (let pass = 0; pass < SMOOTH_PASSES; pass++) {
    const next: THREE.Vector2[] = [cur[0].clone()]
    for (let i = 1; i < cur.length - 1; i++) {
      const a = cur[i - 1]
      const b = cur[i]
      const c = cur[i + 1]
      const d0 = b.clone().sub(a)
      const d1 = c.clone().sub(b)
      const l0 = d0.length()
      const l1 = d1.length()
      if (l0 < 1e-12 || l1 < 1e-12) { next.push(b.clone()); continue }
      const turnCos = d0.dot(d1) / (l0 * l1)
      // Sharp corner, or segments already shorter than the road is wide: keep.
      if (turnCos < SMOOTH_MAX_TURN || (l0 < minSeg && l1 < minSeg)) {
        next.push(b.clone())
        continue
      }
      next.push(
        new THREE.Vector2(b.x - d0.x * 0.25, b.y - d0.y * 0.25),
        new THREE.Vector2(b.x + d1.x * 0.25, b.y + d1.y * 0.25),
      )
    }
    next.push(cur[cur.length - 1].clone())
    cur = next
  }
  return cur
}

// ── 5. Roundabout islands ──────────────────────────────────────────────────────

/**
 * Smallest island worth drawing, as a share of the roundabout's own half-width.
 * Below this the "island" is a painted mini-roundabout, not a kerbed one, and a
 * raised disc where the paint is would be wrong rather than merely small.
 */
const MIN_ISLAND_RADIUS_RATIO = 0.35

/**
 * Find the closed rings the roundabout ways form, and inset them to the kerb.
 *
 * INSET IS RADIAL, not a general polygon offset, and that is a deliberate
 * simplification with a reason: a roundabout is a circle in all but name, so
 * moving every vertex toward the centroid by the carriageway's half-width is
 * exact for the circular case and degrades smoothly for the oval ones. A true
 * offset would buy nothing here and would bring self-intersection handling with
 * it — for a shape that is, in practice, a circle.
 *
 * A ring whose half-width swallows its own radius produces NO island. That is
 * the mini-roundabout case, and drawing one would put a kerb where the real
 * thing is a painted dome.
 */
export function solveIslands(ways: ReadonlyArray<NetworkWay>, snap: number): RoadIsland[] {
  const loops = ways.filter((w) => w.roundabout && w.points.length > 3)
  if (loops.length === 0) return []

  const out: RoadIsland[] = []
  const near = (a: THREE.Vector2, b: THREE.Vector2): boolean => a.distanceTo(b) <= snap
  const used = new Set<number>()

  loops.forEach((w, wi) => {
    if (used.has(wi)) return
    // A roundabout drawn as ONE closed way is the common encoding, and the only
    // one handled here. A roundabout split across several ways stays a ring of
    // ribbons with no island — visibly the old behaviour, not a wrong island.
    const pts = w.points
    if (!near(pts[0], pts[pts.length - 1])) return
    used.add(wi)

    const ring = pts.slice(0, -1).map((p) => p.clone())
    if (ring.length < 4) return

    let cx = 0
    let cy = 0
    for (const p of ring) { cx += p.x; cy += p.y }
    const centre = new THREE.Vector2(cx / ring.length, cy / ring.length)

    let sum = 0
    for (const p of ring) sum += p.distanceTo(centre)
    const radius = sum / ring.length
    const inner = radius - w.halfWidth
    if (!(inner > 0) || inner < radius * MIN_ISLAND_RADIUS_RATIO) return

    // Each vertex pulled toward the centre by the carriageway half-width, so an
    // oval roundabout keeps its own shape rather than being replaced by a disc.
    const polygon = ring.map((p) => {
      const dx = p.x - centre.x
      const dy = p.y - centre.y
      const len = Math.hypot(dx, dy)
      if (len <= w.halfWidth) return centre.clone()
      const k = (len - w.halfWidth) / len
      return new THREE.Vector2(centre.x + dx * k, centre.y + dy * k)
    })

    // CCW, so the caller can fan it without checking which way the mapper drew.
    let area = 0
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
      area += polygon[j].x * polygon[i].y - polygon[i].x * polygon[j].y
    }
    if (area < 0) polygon.reverse()

    out.push({ polygon, centre, radius: inner })
  })

  return out
}

/**
 * Build the drawable network.
 *
 * `snap` is in the same units as the way coordinates; callers working in the
 * normalized planar frame pass `mToN` and let the default metric snap scale.
 */
export function buildRoadNetwork(
  ways: ReadonlyArray<NetworkWay>, opts: { snap?: number; mToN?: number } = {},
): RoadNetwork {
  return runToEnd(roadNetworkSteps(ways, opts))
}

/**
 * `buildRoadNetwork`, pausable between ways, edges and nodes — see `steps`.
 * On a district (Poblenou, ~2 900 ways) it is 150–250 ms of the road layer.
 */
export function* roadNetworkSteps(
  ways: ReadonlyArray<NetworkWay>, opts: { snap?: number; mToN?: number } = {},
): Steps<RoadNetwork> {
  const snap = opts.snap ?? DEFAULT_SNAP_M * (opts.mToN ?? 1)
  if (ways.length === 0 || !(snap > 0) || !Number.isFinite(snap)) {
    return { ribbons: [], spans: [], caps: [], junctions: [], islands: [], count: 0 }
  }

  const index = new NodeIndex(snap)
  const edges = yield* splitWays(ways, index)
  if (edges.length === 0) return { ribbons: [], spans: [], caps: [], junctions: [], islands: [], count: 0 }

  // Smooth BEFORE anything measures the edges. Trims, tapers and mitres all read
  // `points`, and smoothing afterwards would leave each of them describing a
  // centreline that no longer exists.
  alignEdges(edges, (i) => !!ways[edges[i].wayIndex].fast, opts.mToN ?? 1)
  yield
  for (const e of edges) {
    yield
    if (ways[e.wayIndex].smooth !== false && !ways[e.wayIndex].fast) e.points = smoothCurve(e.points, ways[e.wayIndex].halfWidth)
  }

  // Half-edges per node: the local picture the solver needs.
  const incident = new Map<number, HalfEdge[]>()
  const push = (node: number, he: HalfEdge): void => {
    const list = incident.get(node)
    if (list) list.push(he)
    else incident.set(node, [he])
  }
  const edgeLength = edges.map((e) => arcLengths(e.points).pop() ?? 0)
  yield
  for (let i = 0; i < edges.length; i++) {
    const e = edges[i]
    const halfWidth = ways[e.wayIndex].halfWidth
    const dStart = endDirection(e.points, true)
    const dEnd = endDirection(e.points, false)
    if (dStart) push(e.from, { edge: i, atStart: true, dir: dStart, halfWidth })
    if (dEnd) push(e.to, { edge: i, atStart: false, dir: dEnd, halfWidth })
  }
  yield

  /** What a node worked out, held until the ribbons exist to close it against. */
  interface SolvedNode {
    at: THREE.Vector2
    sorted: HalfEdge[]
    need: number[]
    fillets: (THREE.Vector2 | null)[]
    widest: number
  }
  const solved: SolvedNode[] = []

  const trimStart = new Array<number>(edges.length).fill(0)
  const trimEnd = new Array<number>(edges.length).fill(0)
  /** Half-width forced on an edge end by a wider neighbour at a degree-2 node. */
  const flareStart = new Array<number>(edges.length).fill(0)
  const flareEnd = new Array<number>(edges.length).fill(0)
  /** The same, for the arm that carries straight on through a junction. */
  const onwardStart = new Array<number>(edges.length).fill(0)
  const onwardEnd = new Array<number>(edges.length).fill(0)
  const caps: NodeCap[] = []
  const junctions: RoadJunctionSurface[] = []

  for (const [node, arms] of incident) {
    yield
    const at = index.positions[node]
    if (arms.length >= 2) {
      // The second widest: a cap never bulges past the road that runs through.
      const radius = arms.map((a) => a.halfWidth).sort((p, q) => q - p)[1]
      const bent = arms.length > 2 || arms[0].dir.dot(arms[1].dir) > -CAP_MIN_TURN_COS
      if (bent) {
        caps.push({ at: at.clone(), radius, sourceIds: arms.map((a) => {
          const way = ways[edges[a.edge].wayIndex]
          return way.sourceId ?? way.id
        }) })
      }
    }
    if (arms.length > 2) {
      // A lane gained or lost at a side street is still a taper, not a step.
      const onRing = (arm: (typeof arms)[number]): boolean => !!ways[edges[arm.edge].wayIndex].roundabout
      for (const a of arms) {
        let on = 0
        for (const b of arms) {
          // Round a ring the way on is the ring, however tight it turns.
          const straight = onRing(a) && onRing(b) ? 0 : ONWARD_COS
          if (b !== a && a.dir.dot(b.dir) < -straight && b.halfWidth > a.halfWidth
            && b.halfWidth < a.halfWidth * ONWARD_MAX_RATIO) on = Math.max(on, b.halfWidth)
        }
        if (a.atStart) onwardStart[a.edge] = on
        else onwardEnd[a.edge] = on
      }
    }

    if (arms.length === 2) {
      // A plain continuation: no junction surface. But when the two carriageways
      // differ in width, each end takes on the wider one and blends back.
      const maxHalf = Math.max(arms[0].halfWidth, arms[1].halfWidth)
      for (const arm of arms) {
        if (maxHalf <= arm.halfWidth) continue
        if (arm.atStart) flareStart[arm.edge] = maxHalf
        else flareEnd[arm.edge] = maxHalf
      }
      continue
    }
    if (arms.length < 3) continue

    // Sorted by heading, so "adjacent arms" means adjacent in space.
    const sorted = [...arms].sort(
      (p, q) => Math.atan2(p.dir.y, p.dir.x) - Math.atan2(q.dir.y, q.dir.x),
    )
    const k = sorted.length
    const widest = sorted.reduce((m, s) => Math.max(m, s.halfWidth), 0)
    const cap = MAX_TRIM_WIDTHS * widest

    // What each wedge demands of the two arms bounding it.
    const need = new Array<number>(k).fill(0)
    const fillets: (THREE.Vector2 | null)[] = new Array(k).fill(null)
    for (let i = 0; i < k; i++) {
      const a = sorted[i]
      const b = sorted[(i + 1) % k]
      const f = solveFillet(at, a.dir, a.halfWidth, b.dir, b.halfWidth)
      // The fillet is only usable while the arms are pulled back far enough to
      // reach it. Once either trim is capped — a slip road peeling away almost
      // parallel puts the exact meeting hundreds of metres downstream — keeping
      // the point would drag one corner of the junction off down the road. The
      // polygon then closes corner to corner instead, which is a straight bevel.
      fillets[i] = (f.trimA <= cap && f.trimB <= cap) ? f.point : null
      need[i] = Math.max(need[i], Math.min(Math.max(0, f.trimA), cap))
      need[(i + 1) % k] = Math.max(need[(i + 1) % k], Math.min(Math.max(0, f.trimB), cap))
    }

    // Never eat more of an arm than it can spare. Without this a junction
    // swallows a short link whole and leaves a hole where a road used to be.
    for (let i = 0; i < k; i++) {
      const arm = sorted[i]
      const room = edgeLength[arm.edge] * MAX_TRIM_FRACTION
      need[i] = Math.max(0, Math.min(need[i], room))
      if (arm.atStart) trimStart[arm.edge] = Math.max(trimStart[arm.edge], need[i])
      else trimEnd[arm.edge] = Math.max(trimEnd[arm.edge], need[i])
    }

    // The surface itself is NOT built here. It is built after the ribbons, from
    // the ends the ribbons actually have — see closeJunction. Everything the
    // node solved is kept until then.
    solved.push({ at: at.clone(), sorted, need, fillets, widest })
  }

  const spans: RoadSpan[] = []
  for (let i = 0; i < edges.length; i++) {
    yield
    const e = edges[i]
    const way = ways[e.wayIndex]
    if (!(edgeLength[i] > 0)) continue
    const f = flareCentre(e.points, way.halfWidth,
      Math.max(flareStart[i], onwardStart[i]), Math.max(flareEnd[i], onwardEnd[i]))
    spans.push({
      id: `${way.id}#${i}`, sourceId: way.sourceId ?? way.id,
      centre: f.centre, halfWidths: f.halfWidths,
      trimStart: trimStart[i], trimEnd: trimEnd[i],
      armsStart: incident.get(e.from)?.length ?? 1, armsEnd: incident.get(e.to)?.length ?? 1,
    })
  }

  const ribbons: RoadRibbon[] = []
  const ribbonByEdge = new Array<RoadRibbon | null>(edges.length).fill(null)
  const drawn = new Set<number>()
  for (let i = 0; i < edges.length; i++) {
    yield
    const e = edges[i]
    const way = ways[e.wayIndex]
    let centre = trimPolyline(e.points, trimStart[i], trimEnd[i])
    if (!centre) continue

    const flared = flareCentre(centre, way.halfWidth, flareStart[i], flareEnd[i])
    centre = flared.centre
    const halfWidths = flared.halfWidths

    const { left, right, joins } = mitredBorders(centre, halfWidths)
    const ribbon: RoadRibbon = {
      startNode: e.points[0].clone(), endNode: e.points[e.points.length-1].clone(),
      id: `${way.id}#${i}`,
      sourceId: way.sourceId ?? way.id,
      centre, halfWidths, left, right, joins,
      tone: way.tone,
      centreLine: way.centreLine ?? false,
      lanes: way.lanes,
      oneway: way.oneway,
      onewayReverse: way.onewayReverse,
      turnLanes: way.turnLanes,
      trimmedStart: trimStart[i] > 0,
      trimmedEnd: trimEnd[i] > 0,
    }
    ribbons.push(ribbon)
    ribbonByEdge[i] = ribbon
    drawn.add(e.wayIndex)
  }

  for (const node of solved) {
    yield
    junctions.push(closeJunction(node, ribbonByEdge, edges, ways, snap))
  }
  yield

  return { ribbons, spans, caps, junctions, islands: solveIslands(ways, snap), count: drawn.size }
}

/**
 * Close a solved node into a surface, using the ends the RIBBONS actually have.
 *
 * This used to be built from `at + dir * trim`, with `dir` measured on the
 * UNTRIMMED centreline — the heading towards the way's next original vertex.
 * The ribbon, meanwhile, is mitred on the centreline AFTER trimming, and that
 * one starts at an interpolated cut point. On a straight approach the two agree
 * exactly. On a curve they do not: a trim routinely runs past several vertices,
 * so the junction's corner and the carriageway's corner come from different
 * headings, and the pair opens a wedge of missing asphalt on one side of the
 * road while overlapping on the other. The deeper the trim and the tighter the
 * bend, the wider the gap — which is why it showed up on precisely the
 * junctions that matter, the ones approached on a curve or a flare.
 *
 * Reading the corners off the ribbon removes the disagreement by construction:
 * there is one answer for where a carriageway ends and both surfaces use it. It
 * also picks up the width taper for free, since `left`/`right` already carry the
 * blended half-width.
 */
function closeJunction(
  node: {
    at: THREE.Vector2
    sorted: HalfEdge[]
    need: number[]
    fillets: (THREE.Vector2 | null)[]
    widest: number
  },
  ribbonByEdge: ReadonlyArray<RoadRibbon | null>,
  edges: ReadonlyArray<RawEdge>,
  ways: ReadonlyArray<NetworkWay>,
  snap: number,
): RoadJunctionSurface {
  const { at, sorted, need, fillets } = node
  const k = sorted.length
  const polygon: THREE.Vector2[] = []
  const mouths: Array<[THREE.Vector2, THREE.Vector2]> = []

  for (let i = 0; i < k; i++) {
    const arm = sorted[i]
    const ribbon = ribbonByEdge[arm.edge]

    if (ribbon) {
      // Walking away from the node, the arm's RIGHT border comes first. At the
      // far end of an edge the ribbon runs towards the node, so its own left
      // and right are swapped relative to the arm.
      const j = arm.atStart ? 0 : ribbon.centre.length - 1
      polygon.push(
        (arm.atStart ? ribbon.right[j] : ribbon.left[j]).clone(),
        (arm.atStart ? ribbon.left[j] : ribbon.right[j]).clone(),
      )
    } else {
      // The edge was consumed entirely and has no ribbon to read. Fall back to
      // the analytic corner so the node still closes rather than opening a hole.
      const n = leftOf(arm.dir)
      const base = at.clone().addScaledVector(arm.dir, need[i])
      polygon.push(
        base.clone().addScaledVector(n, -arm.halfWidth),
        base.clone().addScaledVector(n, arm.halfWidth),
      )
    }

    mouths.push([polygon[polygon.length - 2].clone(), polygon[polygon.length - 1].clone()])
    const f = fillets[i]
    // Keep only a fillet genuinely on this wedge's side of the node; a meeting
    // behind it belongs to the opposite wedge and would fold the polygon.
    const bisector = arm.dir.clone().add(sorted[(i + 1) % k].dir)
    if (f && f.clone().sub(at).dot(bisector) > 0) polygon.push(f.clone())
  }

  // Sort the boundary by heading about the node before handing it over.
  //
  // The walk above already produces it in order in the common case, but a
  // clamped trim breaks that: the arm's corner and the fillet it should have
  // met no longer coincide, and one can overshoot its neighbour by a few
  // centimetres. Fanned from the node, that inversion is a folded sliver —
  // a dark self-overlapping triangle right in the middle of the junction.
  // Sorting by angle makes the fan valid for ANY set of arms, which is the
  // only guarantee worth having when the input is somebody else's map data.
  const ordered = polygon
    .map((p) => ({ p, a: Math.atan2(p.y - at.y, p.x - at.x) }))
    .sort((l, r) => l.a - r.a)
    .map((e) => e.p)
    .filter((p, i, all) => i === 0 || p.distanceToSquared(all[i - 1]) > snap * snap * 1e-4)

  const widestArm = sorted.reduce(
    (best, s, i) => (s.halfWidth > sorted[best].halfWidth ? i : best), 0,
  )
  return {
    sourceIds: [...new Set(sorted.map((arm) => {
      const way = ways[edges[arm.edge].wayIndex]
      return way.sourceId ?? way.id
    }))],
    mouths,
    at: at.clone(),
    polygon: ordered,
    tone: ways[edges[sorted[widestArm].edge].wayIndex].tone,
    halfWidth: node.widest,
  }
}
