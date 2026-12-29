// ─── vertical-network ─────────────────────────────────────────────────────────
// Turning per-way structural INTENT into one continuous elevation field over a
// connected road network.
//
// ── Why this cannot be done a way at a time ───────────────────────────────────
//
// A bridge knows it wants to be five metres up. The street feeding it knows it
// wants to be on the ground. Solved separately, both get what they asked for
// and the result is a five-metre cliff at the abutment — which is precisely the
// picture the old code produced, a flat slab hanging over a road that ran
// underneath it and met it nowhere.
//
// The ramp is not a property of either way. It is a property of the JOIN, and
// it can only be computed by something that can see both. So the unit of
// solving here is the CHAIN: a maximal run of ways through degree-2 nodes, so
// that
//
//     street …… bridge …… street
//
// is one problem with one answer, and the climb lands wherever the geometry has
// room for it rather than wherever a way boundary happens to fall.
//
// ── How the ramp appears ─────────────────────────────────────────────────────
//
// Nobody generates it. The deck's interior is pinned as HARD, the surrounding
// ground is SOFT, and `lipschitzEnvelope` is asked for the closest profile to
// those wishes that never exceeds the maximum grade. The ramp is what that
// constraint produces on its own — at exactly the design gradient, over exactly
// as much length as it needs, with no ramp-length constant anywhere. Where
// there is not enough room, the envelope reports it rather than stepping.
//
// ── Junctions ────────────────────────────────────────────────────────────────
//
// Chains end at junctions, and every arm of a junction has to arrive at the
// same height or the crossroads tears. So chains are solved twice: once free,
// to find out what each arm wants at the shared node; then the node is fixed to
// the mean of those wishes and the chains are re-solved with it pinned. Two
// passes, no convergence loop, no dependence on which arm was processed first.
//
// PURE: geometry and numbers in, geometry and numbers out.

import * as THREE from 'three'
import {
  type StructureType, type VerticalConfidence, type FunctionalType,
  type ProfileVertex, type VerticalTags,
  lipschitzEnvelope, resolveStructureElevationM,
  bestConfidence, MAX_GRADE, CROSSING_CLEARANCE_M,
} from './vertical'
import { corridorHighM } from './terrain-truth'
import { solveSunkWays } from './sunk-ways'
import { alignLevels, type AlignedWay } from './road-alignment-levels'
import { runToEnd, type Steps } from './steps'

// ── Level crossings ────────────────────────────────────────────────────────────

/** A way as the vertical solver needs to see it: plan geometry plus semantics. */
export interface VerticalWay {
  id: string
  /** Planar centreline in NORMALIZED units. */
  points: ReadonlyArray<THREE.Vector2>
  functional: FunctionalType
  tags: VerticalTags
  /** What kind of road it is: with it, its long profile is set out (road-alignment-levels). */
  road?: { halfWidthM: number; link: boolean; rank: number }
}

/**
 * The level a way is ordered at against what it crosses. `layer` where the
 * mapper gave one; a bridge or a bore without it still passes over or under
 * the street it crosses, which is all this has to say.
 */
export function orderingLevel(tags: VerticalTags): number {
  if (tags.layer !== 0) return tags.layer
  return tags.structure === 'bridge' ? 0.5 : tags.structure === 'tunnel' ? -0.5 : 0
}

/** One place two ways overlap in plan while sitting on different levels. */
export interface LevelCrossing {
  /** The way on top. */
  overId: string
  /** The way underneath. */
  underId: string
  /** Station along the OVER way where the crossing happens, metres. */
  stationM: number
  /** The same point along the UNDER way, metres. */
  underStationM: number
  /** What the lower way is, which is what sets the headroom required. */
  underFunctional: FunctionalType
}

/** 2D segment intersection, or null when they do not properly cross. */
function segmentCross(
  a0: THREE.Vector2, a1: THREE.Vector2, b0: THREE.Vector2, b1: THREE.Vector2,
): { t: number } | null {
  const rx = a1.x - a0.x
  const ry = a1.y - a0.y
  const sx = b1.x - b0.x
  const sy = b1.y - b0.y
  const denom = rx * sy - ry * sx
  if (Math.abs(denom) < 1e-18) return null
  const qpx = b0.x - a0.x
  const qpy = b0.y - a0.y
  const t = (qpx * sy - qpy * sx) / denom
  const u = (qpx * ry - qpy * rx) / denom
  if (t <= 0 || t >= 1 || u <= 0 || u >= 1) return null
  return { t }
}

/**
 * Find where ways at DIFFERENT levels overlap in plan.
 *
 * This is the evidence behind an `inferred` clearance, and it is also the
 * answer to a question the road solver never asks: two ways that merely cross
 * are not a junction. OSM's own convention already guarantees the topology —
 * ways at different layers do not share a node, so the junction solver, which
 * snaps COINCIDENT VERTICES and does no segment intersection at all, has never
 * been able to weld them. What it could not do is know that a crossing exists,
 * and therefore how much room the upper way needs.
 *
 * Bucketed on a uniform grid so a district of thousands of ways is not O(n²).
 * Results are sorted, so the output does not depend on input order.
 */
export function findLevelCrossings(
  ways: ReadonlyArray<VerticalWay>,
  opts: { mToN: number; cellM?: number },
): LevelCrossing[] {
  const cell = Math.max(1e-12, (opts.cellM ?? 60) * opts.mToN)
  type Seg = { wayIdx: number; segIdx: number; a: THREE.Vector2; b: THREE.Vector2 }
  const buckets = new Map<string, Seg[]>()

  const keysFor = (a: THREE.Vector2, b: THREE.Vector2): string[] => {
    const x0 = Math.floor(Math.min(a.x, b.x) / cell)
    const x1 = Math.floor(Math.max(a.x, b.x) / cell)
    const y0 = Math.floor(Math.min(a.y, b.y) / cell)
    const y1 = Math.floor(Math.max(a.y, b.y) / cell)
    const out: string[] = []
    // A segment longer than the whole patch would blow this up; ways are split
    // long before that, and the bbox is bounded, so the span stays small.
    for (let x = x0; x <= x1 && out.length < 4096; x++) {
      for (let y = y0; y <= y1 && out.length < 4096; y++) out.push(`${x}:${y}`)
    }
    return out
  }

  for (let w = 0; w < ways.length; w++) {
    const pts = ways[w].points
    for (let s = 0; s < pts.length - 1; s++) {
      const seg: Seg = { wayIdx: w, segIdx: s, a: pts[s], b: pts[s + 1] }
      for (const k of keysFor(seg.a, seg.b)) {
        const list = buckets.get(k)
        if (list) list.push(seg)
        else buckets.set(k, [seg])
      }
    }
  }

  /** Station of a segment's start along its way, metres. */
  const stationCache = new Map<number, number[]>()
  const stationsFor = (w: number): number[] => {
    const hit = stationCache.get(w)
    if (hit) return hit
    const pts = ways[w].points
    const out = [0]
    for (let i = 1; i < pts.length; i++) {
      out.push(out[i - 1] + pts[i].distanceTo(pts[i - 1]) / opts.mToN)
    }
    stationCache.set(w, out)
    return out
  }

  const seen = new Set<string>()
  const found: LevelCrossing[] = []

  for (const list of buckets.values()) {
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const A = list[i]
        const B = list[j]
        if (A.wayIdx === B.wayIdx) continue
        const wa = ways[A.wayIdx]
        const wb = ways[B.wayIdx]
        // Same level: whatever happens here, it is not a grade separation.
        if (orderingLevel(wa.tags) === orderingLevel(wb.tags)) continue

        const hit = segmentCross(A.a, A.b, B.a, B.b)
        if (!hit) continue

        const aOver = orderingLevel(wa.tags) > orderingLevel(wb.tags)
        const over = aOver ? A : B
        const under = aOver ? B : A
        const overWay = ways[over.wayIdx]
        const underWay = ways[under.wayIdx]

        const key = `${overWay.id}|${underWay.id}|${over.segIdx}`
        if (seen.has(key)) continue
        seen.add(key)

        const stations = stationsFor(over.wayIdx)
        const segLenM =
          overWay.points[over.segIdx + 1].distanceTo(overWay.points[over.segIdx]) / opts.mToN
        const other = segmentCross(B.a, B.b, A.a, A.b)?.t ?? 0.5
        const t = aOver ? hit.t : other
        const underLenM =
          underWay.points[under.segIdx + 1].distanceTo(underWay.points[under.segIdx]) / opts.mToN
        found.push({
          overId: overWay.id,
          underId: underWay.id,
          stationM: stations[over.segIdx] + t * segLenM,
          underStationM: stationsFor(under.wayIdx)[under.segIdx] + (aOver ? other : hit.t) * underLenM,
          underFunctional: underWay.functional,
        })
      }
    }
  }

  // Deterministic regardless of bucket iteration order.
  found.sort((a, b) =>
    a.overId.localeCompare(b.overId) ||
    a.underId.localeCompare(b.underId) ||
    a.stationM - b.stationM)
  return found
}

/**
 * Clearance demanded by the crossings under one way, metres.
 *
 * The maximum over everything it passes over: a viaduct that crosses a footpath
 * and a railway is built for the railway.
 */
export function clearanceFromCrossings(
  crossings: ReadonlyArray<LevelCrossing>,
): number | undefined {
  let best: number | undefined
  for (const c of crossings) {
    const need = CROSSING_CLEARANCE_M[c.underFunctional]
    if (best === undefined || need > best) best = need
  }
  return best
}

/** What a vertex is doing vertically — for materials, and for the debug overlay. */
export type VerticalPhase =
  /** On the ground, following it. */
  | 'surface'
  /** Climbing or descending between the ground and a structure. */
  | 'ramp'
  /** At the structure's own height: the deck, or the bored section. */
  | 'core'

export interface SolvedProfile {
  wayId: string
  /** Densified plan points the profile is defined on, normalized units. */
  points: THREE.Vector2[]
  /** Distance along the way at each point, metres. */
  stationM: number[]
  /** ABSOLUTE elevation at each point, metres, in the DEM's own datum. */
  elevationM: number[]
  /** Resolved bare ground at each point, metres — for soffits and piers. */
  groundM: number[]
  phase: VerticalPhase[]
  /**
   * Stations, in metres, that the final mesh MUST have a vertex at.
   *
   * The distinction this exists to enforce: a MANDATORY BREAKPOINT is a place
   * where the profile changes what it is doing — a ramp starts, a deck begins
   * or ends, a carriageway crosses the ground on its way into a bore. An
   * ADAPTIVE SUBDIVISION is an extra sample inserted for smoothness. The second
   * is negotiable against a budget; the first never is, because dropping it
   * does not make the road coarser, it makes it a different road. A deck whose
   * two ends are kept and whose middle is dropped is not an approximation of a
   * bridge — it is a flat quad between two ramp ends, which is exactly the bug
   * this field exists to make impossible.
   */
  breakpoints: number[]
  structure: StructureType
  functional: FunctionalType
  confidence: VerticalConfidence
  /** True where the maximum grade had to be exceeded to stay continuous. */
  relaxed: boolean
  /** Leads down to a tunnel or a cutting, or is one: its ground is opened. */
  sunk?: boolean
}

export interface VerticalNetworkOptions {
  /** Metres → normalized planar units. */
  mToN: number
  /** RESOLVED ground in metres — never the raw raster. See `terrain-truth`. */
  groundM: (nx: number, ny: number) => number
  /** Whether the ground at a point is worth differencing an `ele` against. */
  groundTrusted?: (nx: number, ny: number) => boolean
  /**
   * How close two endpoints must be to count as the same node, metres.
   * Mirrors `road-network`'s DEFAULT_SNAP_M so the two graphs agree on what is
   * connected — a vertical profile that joined ways the ribbon solver did not
   * would put a ramp where there is no road.
   */
  snapM?: number
  /**
   * Station spacing the profile is resolved at, metres. A ramp needs vertices
   * to bend on, and terrain-following needs them to follow terrain with.
   */
  stepM?: number
  /** Cap on inserted stations per segment — an unbounded way is unbounded work. */
  maxStationsPerSegment?: number
}

export const DEFAULT_SNAP_M = 0.3
export const DEFAULT_STEP_M = 9.5
const DEFAULT_MAX_STATIONS = 64

/** A node this close to the ground is part of the street, metres. */
const ON_STREET_M = 0.03

/** Rounds of easing: a curve some twenty metres either side of a change of slope. */
const EASE_PASSES = 6

/**
 * Slope change that counts as a bend, as a rise/run difference.
 *
 * 0.2 % — below the resolution of anything a viewer can see, and far above the
 * floating-point noise of a profile that is meant to be straight. A threshold
 * of exactly zero would make every rounding error a mandatory vertex.
 */
const BEND_EPSILON = 0.002

/** Height of a deck that needs none: level with the street it carries, metres. */
const LEVEL_DECK_M = 0.3
/** The same for a deck in line with the streets at both its ends, metres. */
const IN_LINE_M = 0.1
/** What a road gains on a steep hillside as it comes out of the ground, metres per metre. */
const HILL_GAIN = 0.05
/** The ground has to fall this far under a span to count as holding it up, metres. */
const DIP_M = 1.5
/** A bridge no longer than this, over nothing mapped, has nothing to climb over, metres. */
const SHORT_BRIDGE_M = 32
/** A cover this long is one bridge deck or one building, metres. */
const SHORT_COVER_M = 60
/** What lies between a street and the top of the bank it runs through, metres. */
const BANK_DECK_M = 1.1

/** Within this of the ground, a vertex is ON the ground rather than ramping. */
const SURFACE_TOLERANCE_M = 0.5
/** Within this of the structure's level, a vertex is deck rather than ramp. */
const CORE_TOLERANCE_M = 0.25

// ── Node index ─────────────────────────────────────────────────────────────────

/** Quantised endpoint index: OSM ways at a shared node share its coordinates. */
class NodeIndex {
  private readonly cell: number
  private readonly map = new Map<string, number>()
  private next = 0

  constructor(snapN: number) {
    // A cell exactly the snap size can put two coincident points either side of
    // a boundary. Sampling the 3×3 neighbourhood is what makes it reliable.
    this.cell = Math.max(1e-15, snapN)
  }

  /** How many nodes have been handed out. */
  get size(): number { return this.next }

  private key(x: number, y: number): string {
    return `${Math.round(x / this.cell)}:${Math.round(y / this.cell)}`
  }

  id(p: THREE.Vector2): number {
    const cx = Math.round(p.x / this.cell)
    const cy = Math.round(p.y / this.cell)
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const hit = this.map.get(`${cx + dx}:${cy + dy}`)
        if (hit !== undefined) return hit
      }
    }
    const made = this.next++
    this.map.set(this.key(p.x, p.y), made)
    return made
  }
}

// ── Densification ──────────────────────────────────────────────────────────────

interface Densified {
  points: THREE.Vector2[]
  stationM: number[]
  /** Index of each ORIGINAL vertex: where other ways may be joined to this one. */
  vertexAt: number[]
}

function densify(
  points: ReadonlyArray<THREE.Vector2>, stepN: number, mToN: number, maxPer: number,
): Densified {
  const out: THREE.Vector2[] = [points[0].clone()]
  const stationM: number[] = [0]
  const vertexAt: number[] = [0]
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i]
    const b = points[i + 1]
    const lenN = a.distanceTo(b)
    const extra = lenN > stepN ? Math.min(maxPer, Math.floor(lenN / stepN)) : 0
    for (let s = 1; s <= extra + 1; s++) {
      const t = s / (extra + 1)
      const p = a.clone().lerp(b, t)
      out.push(p)
      stationM.push(stationM[stationM.length - 1] + (p.distanceTo(out[out.length - 2]) / mToN))
    }
    vertexAt.push(out.length - 1)
  }
  return { points: out, stationM, vertexAt }
}

// ── Chains ─────────────────────────────────────────────────────────────────────

interface ChainLink {
  wayIdx: number
  /** True when the way is traversed from its last point to its first. */
  reversed: boolean
}

/**
 * Link ways into maximal runs through degree-2 nodes.
 *
 * Deterministic by construction: ways are visited in the order given (callers
 * sort by id), and each chain is grown from an end node before any interior
 * node is considered, so the same input always produces the same chains.
 */
function buildChains(
  ways: ReadonlyArray<VerticalWay>, index: NodeIndex,
): { chains: ChainLink[][]; endsOf: Array<[number, number]>; degree: Map<number, number> } {
  const endsOf: Array<[number, number]> = ways.map((w) =>
    [index.id(w.points[0]), index.id(w.points[w.points.length - 1])])

  const degree = new Map<number, number>()
  const atNode = new Map<number, number[]>()
  for (let i = 0; i < ways.length; i++) {
    for (const n of endsOf[i]) {
      degree.set(n, (degree.get(n) ?? 0) + 1)
      const list = atNode.get(n)
      if (list) list.push(i)
      else atNode.set(n, [i])
    }
  }

  const used = new Array<boolean>(ways.length).fill(false)
  const chains: ChainLink[][] = []

  /** The single way continuing through `node` from `fromWay`, or null. */
  const through = (node: number, fromWay: number): number | null => {
    if ((degree.get(node) ?? 0) !== 2) return null
    const list = atNode.get(node) ?? []
    for (const w of list) if (w !== fromWay && !used[w]) return w
    return null
  }

  const grow = (seed: number): void => {
    used[seed] = true
    const chain: ChainLink[] = [{ wayIdx: seed, reversed: false }]

    // Forward from the seed's tail.
    let tail = endsOf[seed][1]
    for (;;) {
      const nxt = through(tail, chain[chain.length - 1].wayIdx)
      if (nxt === null) break
      used[nxt] = true
      const reversed = endsOf[nxt][1] === tail
      chain.push({ wayIdx: nxt, reversed })
      tail = reversed ? endsOf[nxt][0] : endsOf[nxt][1]
    }
    // Backward from the seed's head.
    let head = endsOf[seed][0]
    for (;;) {
      const prv = through(head, chain[0].wayIdx)
      if (prv === null) break
      used[prv] = true
      const reversed = endsOf[prv][0] === head
      chain.unshift({ wayIdx: prv, reversed })
      head = reversed ? endsOf[prv][1] : endsOf[prv][0]
    }
    chains.push(chain)
  }

  // Ways touching a non-degree-2 node first, so chains start at real ends.
  for (let i = 0; i < ways.length; i++) {
    if (used[i]) continue
    const [a, b] = endsOf[i]
    if ((degree.get(a) ?? 0) !== 2 || (degree.get(b) ?? 0) !== 2) grow(i)
  }
  // Anything left is a closed loop; seed it anywhere.
  for (let i = 0; i < ways.length; i++) if (!used[i]) grow(i)

  return { chains, endsOf, degree }
}

// ── The solve ──────────────────────────────────────────────────────────────────

interface WayPlan {
  densified: Densified
  ground: number[]
  /** Where the structure wants to be, absolute metres, per vertex. */
  targetM: number[]
  /** Vertices that are structural intent rather than terrain-following. */
  hard: boolean[]
  phase: VerticalPhase[]
  /** The structure's own level, metres — null for ways on the ground. */
  core: number | null
  confidence: VerticalConfidence
  /** Steepest grade this way was laid out at, where it is steeper than the norm. */
  gradeM?: number
}

/**
 * Resolve every way's elevation profile, continuous across the network.
 *
 * The pipeline, in order — the same order the architecture document states:
 *   1. densify, so ramps and terrain have vertices to live on
 *   2. resolve ground (already filtered; this module never sees a raster)
 *   3. detect level crossings, which is the best evidence for a clearance
 *   4. resolve each way's structural target from the hierarchy
 *   5. chain ways so transitions are one problem
 *   6. enforce the grade limit, which is what creates the ramps
 *   7. reconcile junctions so every arm meets at one height
 */
export function solveVerticalNetwork(
  ways: ReadonlyArray<VerticalWay>,
  opts: VerticalNetworkOptions,
): SolvedProfile[] {
  return runToEnd(verticalNetworkSteps(ways, opts))
}

/**
 * `solveVerticalNetwork`, pausable between ways and between chains — see
 * `steps`. On a district (Poblenou, ~2 200 profiles) the solve is 200-400 ms,
 * spread over every way and every pass, so it pauses rather than hurries.
 */
export function* verticalNetworkSteps(
  ways: ReadonlyArray<VerticalWay>,
  opts: VerticalNetworkOptions,
): Steps<SolvedProfile[]> {
  if (ways.length === 0) return []

  const mToN = opts.mToN
  const stepN = Math.max(1e-12, (opts.stepM ?? DEFAULT_STEP_M) * mToN)
  const snapN = Math.max(1e-15, (opts.snapM ?? DEFAULT_SNAP_M) * mToN)
  const maxPer = opts.maxStationsPerSegment ?? DEFAULT_MAX_STATIONS
  const trusted = opts.groundTrusted ?? ((): boolean => true)

  // Order-independence: everything downstream keys off this order.
  const sorted = [...ways]
    .filter((w) => w.points.length >= 2)
    .sort((a, b) => a.id.localeCompare(b.id))
  if (sorted.length === 0) return []

  // ── 3. Crossings ────────────────────────────────────────────────────────────
  // Below a bridge to a gate is its ditch, which the elevation does not have: it owes that path no headroom.
  const atGate = new Set(sorted.filter((w) => w.tags.atGate).map((w) => w.id)), found = findLevelCrossings(sorted, { mToN })
  const crossings = atGate.size ? found.filter((c) => !atGate.has(c.overId)) : found
  yield
  const overIndex = new Map<string, LevelCrossing[]>()
  const stackedUnder = new Map<string, number>()
  for (const c of crossings) {
    const list = overIndex.get(c.overId)
    if (list) list.push(c)
    else overIndex.set(c.overId, [c])
  }
  for (const w of sorted) {
    const list = overIndex.get(w.id)
    if (!list) continue
    const carriedLevels = new Set<number>()
    for (const c of list) {
      const under = sorted.find((x) => x.id === c.underId)
      if (!under) continue
      // Negative tunnel layers and arbitrary OSM layer gaps are not extra
      // above-ground decks. Only an actual bridge beneath adds a level.
      if (under.tags.structure === 'bridge') carriedLevels.add(under.tags.layer)
    }
    stackedUnder.set(w.id, 1 + carriedLevels.size)
  }

  // ── 1, 2. Ground under every way ────────────────────────────────────────────
  const sampled: Array<{ densified: Densified; ground: number[] }> = []
  for (const w of sorted) {
    yield
    const densified = densify(w.points, stepN, mToN, maxPer)
    sampled.push({ densified, ground: densified.points.map((p) => opts.groundM(p.x, p.y)) })
  }
  const wayIndex = new Map(sorted.map((w, i) => [w.id, i] as const))

  // ── AN UNDERPASS THROUGH AN EMBANKMENT IS LEVEL ─────────────────────────────
  // `tunnel=yes` under a line on an embankment is a hole through the bank: the
  // street runs straight on and the line stands above it (the Yamanote line
  // over Tamagawa-dori). Sinking the street instead took its approaches off the
  // map for seventy metres on both sides.
  const carriedAs = sorted.map((w) => w.tags.structure)
  const raisedBy = new Map<number, number>()
  {
    const over = new Map<number, { banked: number[]; plain: number }>()
    for (const c of crossings) {
      const u = wayIndex.get(c.underId)!, o = wayIndex.get(c.overId)!
      if (sorted[u].tags.structure !== 'tunnel' || sorted[o].tags.structure !== 'ground') continue
      const list = over.get(u) ?? { banked: [], plain: 0 }
      if (sorted[o].tags.embanked) list.banked.push(o); else list.plain++
      over.set(u, list)
    }
    // Tagged a tunnel with no layer: a short piece, and either everything over
    // it is a bridge or nothing is mapped over it. The bridges are what gives
    // it its roof (a line under a motorway junction), so it runs level.
    for (let u = 0; u < sorted.length; u++) {
      const { structure, layer } = sorted[u].tags
      if (structure !== 'tunnel' || layer !== 0 || sampled[u].densified.stationM[sampled[u].densified.stationM.length - 1] > SHORT_COVER_M) continue
      const above = crossings.filter((c) => c.underId === sorted[u].id).map((c) => sorted[wayIndex.get(c.overId)!].tags.structure)
      if (above.every((s) => s === 'bridge')) carriedAs[u] = 'covered'
    }
    for (const [u, list] of over) {
      if (list.banked.length <= list.plain) continue
      carriedAs[u] = 'covered'
      const need = CROSSING_CLEARANCE_M[sorted[u].functional] + BANK_DECK_M
      for (const o of list.banked) raisedBy.set(o, Math.max(raisedBy.get(o) ?? 0, need))
    }
  }

  // ── Ways below the street, and the ramps that lead down to them ─────────────
  const topo = new NodeIndex(snapN)
  const nodeOf = sampled.map(({ densified }, k) => {
    const out = new Array<number>(densified.points.length)
    densified.vertexAt.forEach((i, v) => { out[i] = topo.id(sorted[k].points[v]) })
    return out
  })
  let nextNode = topo.size
  for (const list of nodeOf) for (let i = 0; i < list.length; i++) list[i] ??= nextNode++
  const underGround = new Map<number, number[]>()
  const underSunk = new Map<number, Array<{ way: number; stationM: number; underStationM: number }>>()
  for (const c of crossings) {
    const u = wayIndex.get(c.underId)!
    const s = carriedAs[wayIndex.get(c.overId)!]
    if (s === 'tunnel' || s === 'trench') {
      const list = underSunk.get(u), at = { way: wayIndex.get(c.overId)!, stationM: c.stationM, underStationM: c.underStationM }
      if (list) list.push(at); else underSunk.set(u, [at])
    }
    if (s !== 'ground' && s !== 'covered') continue
    const list = underGround.get(u)
    if (list) list.push(c.underStationM); else underGround.set(u, [c.underStationM])
  }
  // A path mapped below what it crosses, but under nothing except bridges, is
  // a path on the ground: a quay, a riverside walk.
  for (let k = 0; k < sorted.length; k++) {
    if (carriedAs[k] === 'trench' && sorted[k].functional === 'pedestrian' && !underGround.has(k)) carriedAs[k] = 'ground'
  }
  const sunk = solveSunkWays(sorted.map((w, k) => ({
    functional: w.functional,
    structure: carriedAs[k],
    points: sampled[k].densified.points.map((p) => ({ x: (p.x - sorted[0].points[0].x) / mToN, y: (p.y - sorted[0].points[0].y) / mToN })),
    stationM: sampled[k].densified.stationM,
    groundM: sampled[k].ground,
    node: nodeOf[k],
    underGroundWayAt: underGround.get(k) ?? [],
    underSunk: underSunk.get(k),
    layer: w.tags.layer,
    carPark: w.tags.carPark,
  })), (x, y) => opts.groundM(sorted[0].points[0].x + x * mToN, sorted[0].points[0].y + y * mToN))
  yield

  /** Level of the lower way where a crossing is, as it is planned to run. */
  const plannedUnder = (c: LevelCrossing): number => {
    const u = wayIndex.get(c.underId)!
    const { densified, ground } = sampled[u]
    let j = 0
    while (j < densified.stationM.length - 1 && densified.stationM[j + 1] <= c.underStationM) j++
    const e = sunk.elevationM[u][j]
    return Number.isFinite(e) ? e : ground[j]
  }

  // ── 4. Per-way plans ────────────────────────────────────────────────────────
  /**
   * A short bridge between two ways on the ground, over nothing the map has: a ditch, a moat, a
   * brook. It runs from bank to bank. With the default clearance the twelve metres into Nijo
   * castle climbed four, over a path that is level.
   */
  const meets = new Map<number, { bridges: number; ground: number }>()
  const tips = (k: number): number[] => [nodeOf[k][0], nodeOf[k][nodeOf[k].length - 1]]
  // Ways are cut where they meet or not: any station of a way on the ground may be where the bridge lands.
  nodeOf.forEach((all, k) => { for (const n of new Set(carriedAs[k] === 'bridge' ? tips(k) : all)) { const m = meets.get(n) ?? { bridges: 0, ground: 0 }; if (carriedAs[k] === 'bridge') m.bridges++; else if (carriedAs[k] === 'ground') m.ground++; meets.set(n, m) } })
  const bankToBank = (w: VerticalWay, k: number, lengthM: number): boolean => carriedAs[k] === 'bridge' && lengthM <= SHORT_BRIDGE_M && (w.tags.layer === 0 || (w.tags.layer === 1 && w.functional === 'pedestrian'))
    && tips(k)[0] !== tips(k)[1] && tips(k).every((n) => { const m = meets.get(n)!; return m.bridges === 1 && m.ground > 0 })
  /** The straight deck between two banks where streets carry on, if it clears all it has to; else null. */
  const bankLine = (k: number, ground: ReadonlyArray<number>, stationM: ReadonlyArray<number>, under: ReadonlyArray<LevelCrossing>): number[] | null => {
    const n = ground.length, length = stationM[n - 1], a = ground[0] + IN_LINE_M, b = ground[n - 1] + IN_LINE_M
    if (carriedAs[k] !== 'bridge' || !(length > 0) || Math.abs(b - a) > length * MAX_GRADE[sorted[k].functional] * 0.9) return null
    if (tips(k)[0] === tips(k)[1] || !tips(k).every((t) => { const m = meets.get(t)!; return m.bridges === 1 && m.ground > 0 })) return null
    const at = (s: number): number => a + ((b - a) * s) / length
    if (ground.some((g, i) => g > at(stationM[i]) + 0.01)) return null
    if (under.some((c) => at(c.stationM) < plannedUnder(c) + CROSSING_CLEARANCE_M[c.underFunctional])) return null
    return stationM.map(at)
  }
  /** Decks in line with their streets: straight already, there is no crest to round off. */
  const inLine = new Set<number>()
  /** Offsets found for bridge pieces that know what they cross. */
  const known = new Map<number, number>()
  const planWay = (w: VerticalWay, k: number): WayPlan => {
    const { densified, ground } = sampled[k]
    const anyTrusted = densified.points.some((p) => trusted(p.x, p.y))
    const structure = carriedAs[k]
    const n = densified.points.length
    const targetM = new Array<number>(n)
    const hard = new Array<boolean>(n)
    const phase = new Array<VerticalPhase>(n)

    if (structure === 'ground' || structure === 'covered' || structure === 'tunnel' || structure === 'trench') {
      const below = sunk.elevationM[k]
      const down = structure === 'tunnel' || structure === 'trench'
      for (let i = 0; i < n; i++) {
        const z = below[i]
        // The top of a ramp lies on the street. Held there it would hold the
        // streets round it to a ramp's slope too, over a bank as steep as it is.
        hard[i] = Number.isFinite(z) && (down || Math.abs(z - ground[i]) > ON_STREET_M)
        targetM[i] = Number.isFinite(z) ? z : ground[i]
        phase[i] = hard[i] ? (down ? 'core' : 'ramp') : 'surface'
      }
      const estimate = down || hard.some(Boolean)
      return {
        densified, ground, targetM, hard, phase,
        core: down ? targetM[n >> 1] : null,
        confidence: !estimate ? 'tagged' : (underGround.has(k) ? 'inferred' : 'assumed'),
        gradeM: sunk.grade[k] > 0 ? sunk.grade[k] * 1.001 : undefined,
      }
    }

    // THE ROBUST DATUM. `max over the whole span` is what let one moored ship
    // lift a viaduct; the trimmed statistic keeps the intent — clear the high
    // ground — while refusing to let the extreme sample decide.
    const datumM = corridorHighM(ground)
    const under = overIndex.get(w.id) ?? []
    let clearance: number | undefined
    for (const c of under) {
      // Headroom is owed from where the lower way RUNS. Over a street in a
      // cutting the bridge is level with its own street, not a storey up.
      const need = plannedUnder(c) + CROSSING_CLEARANCE_M[c.underFunctional] - datumM
      clearance = Math.max(clearance ?? LEVEL_DECK_M, need)
    }
    if (clearance === undefined) {
      // Nothing crossed. Over a river or a dip the banks already hold the deck
      // up: what the ground falls by under the span is clearance it has.
      const mid = [...ground].sort((a, b) => a - b)[n >> 2]
      const fall = Math.min(ground[0], ground[n - 1]) - mid
      if (fall >= DIP_M) clearance = Math.max(LEVEL_DECK_M, CROSSING_CLEARANCE_M.water - fall)
      else if (bankToBank(w, k, densified.stationM[n - 1])) clearance = LEVEL_DECK_M
    }
    const target = resolveStructureElevationM(w.tags, w.functional, {
      crossingClearanceM: clearance,
      stackedLevels: stackedUnder.get(w.id),
      groundM: datumM,
      groundTrusted: anyTrusted,
    })
    if (clearance !== undefined || target.confidence === 'surveyed') known.set(k, target.offsetM)

    // A deck is LEVEL relative to its own datum, not draped: that is what
    // makes it read as a structure rather than as a road with a hill in it.
    const core = datumM + target.offsetM
    // …unless its own street climbs over it. Owing nothing to what is below, it goes in one
    // line from bank to bank: level with the upper bank it was a step at the lower one.
    const line = clearance === LEVEL_DECK_M && target.confidence !== 'surveyed' ? bankLine(k, ground, densified.stationM, under) : null
    if (line) inLine.add(k)
    for (let i = 0; i < n; i++) {
      // The ENDS are left soft on purpose. That is the whole mechanism: the
      // interior holds the deck height, the ends are free to be pulled toward
      // the ground on either side, and the grade limit decides where the ramp
      // actually falls. Pinning the ends would reinstate the cliff.
      const closedDeck = structure === 'bridge' && w.points[0].distanceToSquared(w.points[w.points.length - 1]) < snapN * snapN
      hard[i] = closedDeck || (i > 0 && i < n - 1)
      // …and a soft end WISHES FOR THE GROUND, not for the deck. It is a ramp
      // end, and a ramp wants to reach the terrain; the envelope then lifts
      // it exactly as far as the grade forces and no further. Wishing for the
      // deck instead makes the join asymmetric — the entry ramp inherits the
      // approach's ground target while the exit ramp inherits the deck's, so
      // one side ramps correctly and the other leaves at deck height and
      // drops at twice the legal gradient.
      targetM[i] = hard[i] ? (line ? line[i] : core) : ground[i]
      phase[i] = hard[i] ? 'core' : 'ramp'
    }
    // A two-point way has no interior at all. Pin both ends, or the structure
    // collapses to the ground and vanishes entirely.
    if (n === 2) { hard[0] = true; hard[1] = true; targetM[0] = line ? line[0] : core; targetM[1] = line ? line[1] : core }

    return { densified, ground, targetM, hard, phase, core, confidence: target.confidence }
  }
  const plans: WayPlan[] = []
  for (let k = 0; k < sorted.length; k++) {
    yield
    plans.push(planWay(sorted[k], k))
  }

  /** Laid out by sunk-ways, all of it. */
  const laidOut = plans.map((p, k) => carriedAs[k] === 'tunnel' || carriedAs[k] === 'trench' || (carriedAs[k] !== 'bridge' && carriedAs[k] !== 'floating' && p.hard.some(Boolean)))

  // A BRIDGE IS ONE THING IN MANY PIECES. A three-metre piece at the end of a
  // river bridge crosses nothing and dips over nothing, so alone it asked for
  // the default five metres and stood up as a hump. A piece that knows nothing
  // takes the level of the nearest piece of the same structure that does.
  if (known.size > 0) {
    const atEnd = new Map<number, number[]>()
    const ends = (k: number): number[] => [nodeOf[k][0], nodeOf[k][nodeOf[k].length - 1]]
    for (let k = 0; k < sorted.length; k++) {
      if (carriedAs[k] !== 'bridge') continue
      for (const n of ends(k)) { const l = atEnd.get(n); if (l) l.push(k); else atEnd.set(n, [k]) }
    }
    const queue = [...known.keys()].sort((a, b) => a - b)
    for (let q = 0; q < queue.length; q++) {
      const from = queue[q]
      for (const n of ends(from)) for (const k of atEnd.get(n) ?? []) {
        if (known.has(k) || plans[k].confidence === 'surveyed') continue
        const offset = known.get(from)!
        known.set(k, offset)
        queue.push(k)
        const p = plans[k], core = corridorHighM(p.ground) + offset
        for (let i = 0; i < p.targetM.length; i++) if (p.hard[i]) p.targetM[i] = core
        p.core = core
        p.confidence = 'inferred'
      }
    }
  }

  // ── 5. Chains ───────────────────────────────────────────────────────────────
  const index = new NodeIndex(snapN)
  // A branch may terminate on an INTERIOR vertex of an unsplit closed skywalk.
  // Endpoint-only chains cannot see that attachment. Pin the branch to the
  // carried interior station, without connecting mere segment crossings.
  const interiorDecks = new Map<number, { elevationM: number; functional: FunctionalType }>()
  const attachmentSeeds = new Map<string, number>()
  for (let w = 0; w < sorted.length; w++) {
    if (carriedAs[w] !== 'bridge') continue
    const plan = plans[w]
    for (let i = 1; i < sorted[w].points.length - 1; i++) {
      const p = sorted[w].points[i]
      interiorDecks.set(index.id(p), {elevationM: plan.core!, functional: sorted[w].functional})
    }
  }
  for (let w = 0; w < sorted.length; w++) {
    const plan = plans[w], n = plan.densified.points.length
    for (const i of [0, n - 1]) {
      const deck = interiorDecks.get(index.id(plan.densified.points[i]))
      if (!deck || deck.functional !== sorted[w].functional) continue
      plan.targetM[i] = deck.elevationM
      plan.hard[i] = true
      attachmentSeeds.set(`${w}:${i}`, deck.elevationM)
    }
  }
  const { chains, endsOf, degree } = buildChains(sorted, index)

  // ── Clearance floors at every crossing a STRUCTURE makes ──────────────────
  // The crossing clearance above sets the height of a deck's CORE. It says
  // nothing about where along the deck the crossing is — and in Barcelona's
  // data a flyover is cut into pieces of 10 to 20 m, so the piece that crosses
  // a street is often one whose ends are pulled toward its ground-level
  // approaches by the junction reconciliation. Measured at Plaça d'Espanya and
  // the Nus de la Trinitat: decks 0.5 to 2.7 m above the carriageway they
  // cross. So each crossing also leaves a FLOOR at its own station: the lower
  // way's level plus the headroom it needs. It is applied like a deck
  // attachment — raised, and spread along the chain at the legal grade — so it
  // lifts the approach smoothly instead of putting a step in it.
  const crossingFloors = new Map<string, number>()
  /** Ways carrying at least one crossing floor. */
  const floorWays = new Set<number>()
  // A line raised on its embankment over a street: the whole mapped bank stands
  // at that height, and the line comes down beyond it at its own legal grade.
  for (const [k, height] of raisedBy) {
    for (let i = 0; i < plans[k].ground.length; i++) crossingFloors.set(`${k}:${i}`, plans[k].ground[i] + height)
    plans[k].confidence = 'inferred'
    floorWays.add(k)
  }
  /**
   * (Re)derive the floors from what the lower ways stand at. First from their
   * INTENT; then, after a solve, from where they actually ended up — a slip
   * road passing under a flyover is often itself climbing to another deck, and
   * a floor taken from its ground level leaves the flyover 2.7 m above it
   * (measured on the Ronda de Dalt at the Nus de la Trinitat).
   * Returns whether any floor rose.
   */
  const deriveFloors = (underLevel: (u: number, j: number) => number): boolean => {
  let rose = false
  for (const c of crossings) {
    const w = wayIndex.get(c.overId)
    const u = wayIndex.get(c.underId)
    if (w === undefined || u === undefined) continue
    if (sorted[w].tags.structure !== 'bridge') continue
    const over = plans[w].densified
    // The two stations either side of the crossing: the mesh interpolates
    // between them, so BOTH have to clear it for the crossing point to.
    let i = 0
    while (i < over.stationM.length - 2 && over.stationM[i + 1] < c.stationM) i++
    const bracket = over.stationM.length > 1 ? [i, i + 1] : [0]
    const at = over.points[Math.abs(over.stationM[i] - c.stationM) <= Math.abs((over.stationM[i + 1] ?? Infinity) - c.stationM) ? i : i + 1]
    const under = plans[u]
    let j = 0
    for (let k = 1; k < under.densified.points.length; k++) {
      if (under.densified.points[k].distanceToSquared(at) < under.densified.points[j].distanceToSquared(at)) j = k
    }
    const floorM = underLevel(u, j) + CROSSING_CLEARANCE_M[c.underFunctional]
    for (const k of bracket) {
      const key = `${w}:${k}`
      const was = crossingFloors.get(key) ?? -Infinity
      if (floorM > was + 0.05) { crossingFloors.set(key, floorM); rose = true }
      floorWays.add(w)
    }
  }
  return rose
  }
  deriveFloors((u, j) => Math.max(plans[u].targetM[j], plans[u].ground[j]))

  const solved: number[][] = plans.map((p) => [...p.targetM])
  const relaxedWay = new Array<boolean>(sorted.length).fill(false)

  /** Assemble a chain into one station-indexed profile, solve it, scatter back. */
  const solveChain = (chain: ChainLink[], pinned: Map<number, number>): void => {
    const verts: ProfileVertex[] = []
    // A chain vertex can belong to MORE THAN ONE way: where two ways meet, the
    // shared node is one point in the profile and two entries in the geometry,
    // and BOTH have to receive the solved height. Writing only one of them is
    // how a five-metre step appeared at every abutment — the deck's end vertex
    // got the answer and the approach's coincident vertex kept its raw target.
    const owners: Array<Array<{ way: number; idx: number }>> = []
    let station = 0
    let grade = Infinity
    /** A ramp laid out steeper than the norm keeps its shape: see sunk-ways. */
    let steepest = 0
    let lastPoint: THREE.Vector2 | null = null

    for (let c = 0; c < chain.length; c++) {
      const { wayIdx, reversed } = chain[c]
      const plan = plans[wayIdx]
      const n = plan.densified.points.length
      grade = Math.min(grade, MAX_GRADE[sorted[wayIdx].functional])
      steepest = Math.max(steepest, plan.gradeM ?? 0)

      for (let k = 0; k < n; k++) {
        const i = reversed ? n - 1 - k : k
        const here = plan.densified.points[i]

        if (c > 0 && k === 0) {
          // The join. Same point, second owner — and the stiffer of the two
          // wishes wins, so a deck meeting an approach keeps the deck's intent.
          const at = owners[owners.length - 1]
          at.push({ way: wayIdx, idx: i })
          if (plan.hard[i] && !verts[verts.length - 1].hard) {
            verts[verts.length - 1] = {
              ...verts[verts.length - 1], targetM: plan.targetM[i], hard: true,
            }
          }
          lastPoint = here
          continue
        }

        if (lastPoint) station += lastPoint.distanceTo(here) / mToN
        verts.push({ stationM: station, targetM: plan.targetM[i], hard: plan.hard[i] })
        owners.push([{ way: wayIdx, idx: i }])
        lastPoint = here
      }
    }

    // Junction nodes fixed by the previous pass become hard seeds.
    if (pinned.size > 0) {
      const headNode = chain[0].reversed ? endsOf[chain[0].wayIdx][1] : endsOf[chain[0].wayIdx][0]
      const last = chain[chain.length - 1]
      const tailNode = last.reversed ? endsOf[last.wayIdx][0] : endsOf[last.wayIdx][1]
      const head = pinned.get(headNode)
      const tail = pinned.get(tailNode)
      const holds = (z: number, way: number, idx: number): boolean => Math.abs(z - plans[way].ground[idx]) > ON_STREET_M
      if (head !== undefined) { verts[0] = { ...verts[0], targetM: head, hard: verts[0].hard || holds(head, owners[0][0].way, owners[0][0].idx) } }
      if (tail !== undefined) {
        const o = owners[owners.length - 1][0], v = verts[verts.length - 1]
        verts[verts.length - 1] = { ...v, targetM: tail, hard: v.hard || holds(tail, o.way, o.idx) }
      }
    }

    // A road that leaves a ramp in the ground lies on its hillside again: held to the grade of a
    // level place it stayed under a slope steeper than that, all the way up, between walls.
    const fromBelow = verts.some((v, k) => v.hard && v.targetM < plans[owners[k][0].way].ground[owners[k][0].idx] - ON_STREET_M)
    if (fromBelow) for (let v = 1; v < verts.length; v++) {
      const b = owners[v][0], a = owners[v - 1][owners[v - 1].length - 1]
      if (a.way !== b.way || carriedAs[b.way] !== 'ground') continue
      const run = verts[v].stationM - verts[v - 1].stationM, rise = Math.abs(plans[b.way].ground[b.idx] - plans[b.way].ground[a.idx])
      if (rise > run * grade * 0.5) verts[v] = { ...verts[v], climbM: rise + run * HILL_GAIN }
    }
    grade = Math.max(grade, steepest)
    const { elevationM, relaxed } = lipschitzEnvelope(verts, grade)
    // The general envelope can relax conflicting hard seeds. An existing deck
    // attachment is a boundary condition: lift the approach, never detach it.
    const floor = owners.map(list => Math.max(-Infinity, ...list.map(o => Math.max(
      attachmentSeeds.get(`${o.way}:${o.idx}`) ?? -Infinity,
      crossingFloors.get(`${o.way}:${o.idx}`) ?? -Infinity,
    ))))
    for (let i = 1; i < floor.length; i++) floor[i] = Math.max(floor[i], floor[i-1] - grade * (verts[i].stationM - verts[i-1].stationM))
    for (let i = floor.length-2; i >= 0; i--) floor[i] = Math.max(floor[i], floor[i+1] - grade * (verts[i+1].stationM - verts[i].stationM))
    for (let i = 0; i < elevationM.length; i++) elevationM[i] = Math.max(elevationM[i], floor[i])
    for (let v = 0; v < verts.length; v++) {
      for (const o of owners[v]) {
        solved[o.way][o.idx] = elevationM[v]
        if (relaxed) relaxedWay[o.way] = true
      }
    }
  }

  function* runPasses(): Steps<void> {
    // ── 6. First pass: chains solved free ───────────────────────────────────────
    const noPins = new Map<number, number>()
    for (const chain of chains) {
      yield
      solveChain(chain, noPins)
    }

    // ── 7. Junction reconciliation ──────────────────────────────────────────────
    // Every arm of a crossroads must arrive at ONE height, or the junction tears
    // open — the most visible discontinuity there is. Collect what each arm came
    // to, average them, and re-solve with the node pinned. The MEAN is the
    // continuous choice: taking the maximum would jack the junction up to its
    // most ambitious arm and put a step in all the others.
    //
    // Iterated, because a pin is not always achievable: an arm that is a bridge
    // deck right up to the junction cannot come down to meet the others at any
    // legal grade, and the first consensus will be one it cannot reach. Each pass
    // moves the consensus toward what the stiff arm can actually do. Three passes
    // is not a convergence criterion but a budget — cheap, and enough in practice.

    /** Every (way, vertex) that touches a junction node, in a fixed order. */
    const armsAt = new Map<number, Array<{ way: number; idx: number }>>()
    for (let w = 0; w < sorted.length; w++) {
      const n = plans[w].densified.points.length
      for (const [node, idx] of [[endsOf[w][0], 0], [endsOf[w][1], n - 1]] as const) {
        if ((degree.get(node) ?? 0) < 3) continue
        const list = armsAt.get(node)
        if (list) list.push({ way: w, idx })
        else armsAt.set(node, [{ way: w, idx }])
      }
    }

    if (armsAt.size > 0) {
      const nodesInOrder = [...armsAt.keys()].sort((a, b) => a - b)
      const pinned = new Map<number, number>()
      for (let pass = 0; pass < 3; pass++) {
        for (const node of nodesInOrder) {
          const arms = armsAt.get(node)!
          let sum = 0
          let owed = -Infinity
          for (const a of arms) {
            sum += solved[a.way][a.idx]
            // A deck that has a crossing to clear just past this node holds the
            // junction up: averaging it down would drop the deck onto the street
            // it crosses. The slips meeting it ramp up instead.
            if (floorWays.has(a.way)) owed = Math.max(owed, solved[a.way][a.idx])
          }
          pinned.set(node, Math.max(sum / arms.length, owed))
        }
        for (const chain of chains) {
          yield
          solveChain(chain, pinned)
        }
      }
      // Guarantee, not hope. Whatever the last pass achieved, every arm leaves
      // the junction from the SAME vertex height. Any residual is a fraction of
      // a metre spread along an arm, which is a slope; a mismatch here would be a
      // hole in the road surface, which is not.
      for (const node of nodesInOrder) {
        const target = pinned.get(node)!
        for (const a of armsAt.get(node)!) solved[a.way][a.idx] = target
      }
    }
  }

  /**
   * VERTICAL CURVES. The envelope is made of straight ramps, and where one ends
   * the road broke like a sheet of paper. Each station of a raised way goes to
   * the mean of its neighbours, a few times over, across the joints between ways
   * too: a merge is one surface. Nothing goes under what it has to clear, and
   * what lies on the ground or below it stays.
   */
  function* easeProfiles(): Steps<void> {
    const nodes: Array<{ z: number; low: number; held: boolean; fixed: boolean; high: number; near: Array<[number, number]> }> = []
    const nodeOf: number[][] = [], byPlace = new Map<string, number[]>()
    for (let w = 0; w < sorted.length; w++) {
      if (w % 64 === 0) yield
      const { points, stationM } = plans[w].densified, z = solved[w], ground = plans[w].ground
      // A ramp into the ground has been laid out already, by sunk-ways.
      const still = carriedAs[w] !== 'bridge' && carriedAs[w] !== 'floating' && (carriedAs[w] === 'tunnel' || carriedAs[w] === 'trench' || plans[w].hard.some(Boolean))
      nodeOf[w] = points.map((p, i) => {
        const key = `${Math.round(p.x / mToN / 0.2)}:${Math.round(p.y / mToN / 0.2)}`, here = byPlace.get(key) ?? []
        const low = Math.max(ground[i], crossingFloors.get(`${w}:${i}`) ?? -Infinity)
        const fixed = still || attachmentSeeds.has(`${w}:${i}`), held = fixed || inLine.has(w) || z[i] - ground[i] < SURFACE_TOLERANCE_M
        let id = here.find((k) => Math.abs(nodes[k].z - z[i]) < 0.02)
        if (id === undefined) {
          id = nodes.push({ z: z[i], low, held, fixed, high: Infinity, near: [] }) - 1
          byPlace.set(key, [...here, id])
        } else { nodes[id].low = Math.max(nodes[id].low, low); nodes[id].held ||= held; nodes[id].fixed ||= fixed }
        return id
      })
      for (let i = 1; i < points.length; i++) {
        const a = nodeOf[w][i - 1], b = nodeOf[w][i], k = 1 / Math.max(2, stationM[i] - stationM[i - 1])
        if (a === b) continue
        nodes[a].near.push([b, k]); nodes[b].near.push([a, k])
      }
    }
    // What passes under a deck may come down and not up: the deck was given its
    // clearance over it as it stood.
    for (let c0 = 0; c0 < crossings.length; c0++) {
      if (c0 % 64 === 0) yield
      const c = crossings[c0]
      const u = wayIndex.get(c.underId), w = wayIndex.get(c.overId)
      if (u === undefined || w === undefined) continue
      const over = plans[w].densified, k = over.stationM.reduce((b, s, i) => (Math.abs(s - c.stationM) < Math.abs(over.stationM[b] - c.stationM) ? i : b), 0)
      plans[u].densified.points.forEach((p, i) => {
        if (p.distanceTo(over.points[k]) < 2 * stepN) nodes[nodeOf[u][i]].high = nodes[nodeOf[u][i]].z
      })
    }
    // Averaging takes a hand off every crest, and there is where the clearance is
    // needed: so every ramp starts a station further out, its foot too if the
    // street there is nothing but this road.
    yield
    const wider = nodes.map((n) => {
      if (n.fixed || n.high < Infinity || n.near.length !== 2 || (n.held && n.near.some(([k]) => nodes[k].fixed || nodes[k].near.length !== 2))) return n.z
      return Math.max(n.z, ...n.near.map(([k]) => (nodes[k].held ? -Infinity : nodes[k].z)))
    })
    nodes.forEach((n, i) => { if (wider[i] > n.z) { n.z = wider[i]; n.held = false } })
    const free = nodes.filter((n) => !n.held && n.near.length > 1)
    for (let pass = 0; pass < EASE_PASSES; pass++) {
      yield
      const next = free.map((n) => {
        let sum = 0, all = 0
        for (const [k, w] of n.near) {
          // The foot of a ramp cannot sink into the street: the ramp hollows instead.
          const pull = nodes[k].held && !nodes[k].fixed ? w * 1.5 : w
          sum += nodes[k].z * pull; all += pull
        }
        return Math.max(n.low, Math.min(n.high, n.z + (sum / all - n.z) * 0.5))
      })
      free.forEach((n, i) => { n.z = next[i] })
    }
    for (let w = 0; w < sorted.length; w++) for (let i = 0; i < solved[w].length; i++) {
      const n = nodes[nodeOf[w][i]]
      if (!n.held) solved[w][i] = n.z
    }
  }

  /** The roads' long profiles, over what was found possible. */
  function* setOutRoads(): Steps<void> {
    const o = sorted[0].points[0], roads: AlignedWay[] = []
    const high = new Map<string, number>()
    for (const c of crossings) {
      const u = wayIndex.get(c.underId), w = wayIndex.get(c.overId)
      if (u === undefined || w === undefined || !sorted[u].road || sorted[w].road) continue
      // Under a line or a footbridge a road may come down and not up: they are
      // not set out again. Another road is (below).
      const s = plans[u].densified.stationM
      s.forEach((d, i) => { if (Math.abs(d - c.underStationM) < 12) high.set(`${u}:${i}`, solved[u][i]) })
    }
    const at = new Map<number, number>()
    sorted.forEach((w, k) => { if (w.road && solved[k].length > 1) at.set(k, at.size) })
    const crosses = new Map<number, Array<{ stationM: number; way: number }>>()
    for (const c of crossings) {
      const u = wayIndex.get(c.underId)!, w = wayIndex.get(c.overId)!
      for (const [a, b, s] of [[u, w, c.underStationM], [w, u, c.stationM]] as const) {
        const other = at.get(b), list = crosses.get(a) ?? []
        if (other !== undefined) { list.push({ stationM: s, way: other }); crosses.set(a, list) }
      }
    }
    sorted.forEach((w, k) => {
      if (!w.road || solved[k].length < 2) return
      const { points, stationM } = plans[k].densified
      roads.push({
        points: points.map((p) => ({ x: (p.x - o.x) / mToN, y: (p.y - o.y) / mToN })), stationM, levelM: solved[k], groundM: plans[k].ground,
        lowM: points.map((_, i) => crossingFloors.get(`${k}:${i}`) ?? -Infinity),
        highM: points.map((_, i) => high.get(`${k}:${i}`) ?? Infinity),
        fixed: points.map((_, i) => laidOut[k] && (carriedAs[k] !== 'ground' || solved[k][i] < plans[k].ground[i] + ON_STREET_M)),
        crosses: crosses.get(k) ?? [], ...w.road,
      })
    })
    if (!roads.length) return
    // A road set out higher than it was solved lifts the one over it, which is
    // set out again from where it started: twice is as deep as roads are stacked.
    const from = roads.map((r) => [...r.levelM])
    for (let round = 0; round < 3; round++) {
      if (round) {
        if (!deriveFloors((u, j) => solved[u][j])) break
        roads.forEach((r, i) => from[i].forEach((z, j) => { r.levelM[j] = z }))
        for (const [k, i] of at) roads[i].lowM = plans[k].densified.points.map((_, j) => crossingFloors.get(`${k}:${j}`) ?? -Infinity)
      }
      yield* alignLevels(roads)
    }
  }

  yield* runPasses()
  // One more round when a lower way turned out to stand higher than intended:
  // the floors it implies are re-derived from the SOLVED profiles and the
  // network solved again from its intent, so nothing of the first answer's
  // compromises is baked in.
  if (crossings.length > 0 && deriveFloors((u, j) => solved[u][j])) {
    for (let w = 0; w < plans.length; w++) solved[w] = [...plans[w].targetM]
    relaxedWay.fill(false)
    yield* runPasses()
  }

  yield* easeProfiles()
  yield* setOutRoads()

  // ── Assemble ────────────────────────────────────────────────────────────────
  const assemble = (w: VerticalWay, i: number): SolvedProfile => {
    const plan = plans[i]
    const elevationM = solved[i]
    // Phase is re-derived from where the vertex ACTUALLY ended up, not from
    // where it wished to be: a deck vertex the solver had to bring down to the
    // ground is a ramp, whatever it was tagged, and the debug overlay must show
    // what happened rather than what was intended.
    // Applied to EVERY way, including ways tagged as being on the ground: the
    // approach to a bridge is an ordinary street that happens to be climbing,
    // and it is the single most useful thing for a debug overlay to show. A
    // vertex is on the surface if it is on the ground, at the core if it is at
    // the structure's own level, and ramping in between.
    const phase = plan.phase.map((_p, k): VerticalPhase => {
      if (Math.abs(elevationM[k] - plan.ground[k]) < SURFACE_TOLERANCE_M) return 'surface'
      if (plan.core !== null && Math.abs(elevationM[k] - plan.core) < CORE_TOLERANCE_M) {
        return 'core'
      }
      return 'ramp'
    })
    // WHERE THE PROFILE BENDS.
    //
    // The solved profile is piecewise LINEAR over its own stations, so it bends
    // in exactly one kind of place: a station where the slope changes. Put a
    // mandatory breakpoint at each of those and the mesh reproduces the profile
    // EXACTLY — no error, and not one vertex more than the shape requires. A
    // dead-flat street bends nowhere and costs nothing; a bridge bends four
    // times (ramp start, deck start, deck end, ramp end) and costs four.
    //
    // This subsumes the phase changes it replaced, and catches what they missed:
    // the crest where a ramp meets a deck is a bend whether or not the phase
    // classifier happened to draw its boundary there.
    const stations = plan.densified.stationM
    const breakpoints: number[] = []
    for (let k = 1; k < elevationM.length - 1; k++) {
      const runA = stations[k] - stations[k - 1]
      const runB = stations[k + 1] - stations[k]
      if (runA <= 1e-9 || runB <= 1e-9) continue
      const slopeA = (elevationM[k] - elevationM[k - 1]) / runA
      const slopeB = (elevationM[k + 1] - elevationM[k]) / runB
      if (Math.abs(slopeB - slopeA) > BEND_EPSILON) breakpoints.push(stations[k])
    }

    return {
      wayId: w.id,
      points: plan.densified.points,
      stationM: plan.densified.stationM,
      elevationM,
      groundM: plan.ground,
      phase,
      breakpoints: [...new Set(breakpoints)].sort((a, b) => a - b),
      structure: carriedAs[i],
      functional: w.functional,
      confidence: relaxedWay[i]
        ? bestConfidence(plan.confidence, 'assumed') === 'assumed'
          ? 'assumed' : plan.confidence
        : plan.confidence,
      relaxed: relaxedWay[i],
      ...(carriedAs[i] !== 'bridge' && carriedAs[i] !== 'floating' && plan.hard.some(Boolean) ? { sunk: true } : {}),
    }
  }
  const profiles: SolvedProfile[] = []
  for (let i = 0; i < sorted.length; i++) {
    yield
    profiles.push(assemble(sorted[i], i))
  }
  return profiles
}

// ── Sampling a solved profile ──────────────────────────────────────────────────

/**
 * Elevation lookup for points that are NEAR a way but not ON its vertices.
 *
 * The road solver does not hand back the centreline it was given. It trims ends
 * into junctions, mitres borders, tapers widths and fans junction surfaces, so
 * by the time geometry is emitted the vertices are new points that no profile
 * has an entry for. Projecting them back onto the profile polyline is what lets
 * the whole downstream machine — camber, kerbs, lane markings, junction fans —
 * inherit the vertical solution without any of it knowing that bridges exist.
 *
 * The hint makes it O(1) amortised: geometry is emitted in order along a way,
 * so the segment that answered the last query is almost always the right place
 * to start looking for the next.
 */
export interface ProfileSampler {
  /** Elevation in metres at the point of the profile nearest (x, y). */
  at(x: number, y: number): number
  /** Bare ground in metres at that same point — for soffits, piers and debug. */
  groundAt(x: number, y: number): number
  /**
   * Both, from ONE projection — and they must be used together.
   *
   * Scene z is NOT `zAtElevationM(elevation)`. That would exaggerate the whole
   * answer, structure included, and a 5 m clearance would become 15 m at the x3
   * slider. The ground is exaggerated because it is the surface the user is
   * looking at; the structure standing on it is a TRUE METRE and stays one:
   *
   *     z = frame.zAtElevationM(groundM) + (elevationM - groundM) * mToN
   *
   * This is the same rule `ground-frame` states for object heights, applied to
   * the one quantity that is half ground and half structure.
   */
  sample(x: number, y: number): { elevationM: number; groundM: number }
  /** Distance along the way of the profile point nearest (x, y), metres. */
  stationAt(x: number, y: number): number
  /**
   * THE PROFILE AS A CONTINUOUS FUNCTION of distance along the way.
   *
   * This is the form everything downstream should prefer — ribbons, kerbs,
   * markings, junction fans, parapets, and whatever is built next. It replaces
   * per-consumer reasoning of the shape "if this vertex belongs to a bridge,
   * raise it" with one question asked of one source, so a kerb cannot end up
   * following the terrain while the asphalt beside it follows a deck.
   */
  atStation(d: number): { elevationM: number; groundM: number }
  /** Stations the mesh must have a vertex at. Never dropped. See SolvedProfile. */
  readonly breakpoints: ReadonlyArray<number>
  /**
   * The stations to place vertices at strictly between `s0` and `s1`.
   *
   * Mandatory breakpoints first, then adaptive samples wherever a straight line
   * between neighbours would misrepresent the profile by more than
   * `maxErrorM`. Error-bound rather than fixed-interval, so a kilometre of
   * dead-straight embankment costs two vertices and a 40 m ramp gets the half
   * dozen it actually needs.
   */
  stationsBetween(
    s0: number, s1: number,
    opts?: { maxErrorM?: number; maxSegmentM?: number; maxSamples?: number },
  ): number[]
  /**
   * The profile's own station spacing, in normalized units.
   *
   * Geometry laid along a way has to be subdivided at least this finely or the
   * profile is invisible to it. That used to be the DEM's job alone — and with
   * the terrain switched OFF the DEM asks for no subdivision at all, so a
   * bridge was drawn as a single quad from one ramp end to the other and its
   * deck simply did not appear. The vertical model is a second, independent
   * reason to subdivide, and it exists in both terrain modes.
   */
  readonly resolutionN: number
}

export function sampleProfile(p: SolvedProfile): ProfileSampler {
  const pts = p.points
  const elev = p.elevationM
  const grnd = p.groundM
  let hint = 0

  // The shortest real station spacing: what the geometry has to match to see
  // every bend in the profile.
  let resolutionN = Infinity
  for (let i = 1; i < pts.length; i++) {
    const d = pts[i].distanceTo(pts[i - 1])
    if (d > 0 && d < resolutionN) resolutionN = d
  }
  if (!Number.isFinite(resolutionN)) resolutionN = 0

  /** Closest point on segment i, as {d2, t}. */
  const project = (i: number, x: number, y: number): { d2: number; t: number } => {
    const a = pts[i]
    const b = pts[i + 1]
    const dx = b.x - a.x
    const dy = b.y - a.y
    const len2 = dx * dx + dy * dy
    const t = len2 <= 0 ? 0 : Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / len2))
    const px = a.x + dx * t
    const py = a.y + dy * t
    return { d2: (x - px) ** 2 + (y - py) ** 2, t }
  }

  /** Exhaustive nearest segment. The definition, and the reference answer. */
  const scanAll = (x: number, y: number): { i: number; t: number } => {
    let bestI = 0
    let bestT = 0
    let bestD2 = Infinity
    for (let i = 0; i < pts.length - 1; i++) {
      const got = project(i, x, y)
      if (got.d2 < bestD2) { bestD2 = got.d2; bestI = i; bestT = got.t }
    }
    return { i: bestI, t: bestT }
  }

  /**
   * Uniform grid over the profile's segments, built on first use.
   *
   * Without it every query is O(segments), and a query happens per emitted
   * vertex — so a long way costs O(n^2) in the shape of a road that renders
   * fine and takes a second to build. The grid is only ever an accelerator:
   * when its candidate set is empty or the answer is not clearly interior, the
   * full scan runs, so the result is identical to `scanAll` by construction.
   */
  let grid: Map<string, number[]> | null = null
  const cellN = resolutionN > 0 ? resolutionN * 2 : 0

  const buildGrid = (): Map<string, number[]> => {
    const g = new Map<string, number[]>()
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i]
      const b = pts[i + 1]
      const x0 = Math.floor(Math.min(a.x, b.x) / cellN)
      const x1 = Math.floor(Math.max(a.x, b.x) / cellN)
      const y0 = Math.floor(Math.min(a.y, b.y) / cellN)
      const y1 = Math.floor(Math.max(a.y, b.y) / cellN)
      for (let x = x0; x <= x1 && x - x0 < 256; x++) {
        for (let y = y0; y <= y1 && y - y0 < 256; y++) {
          const k = `${x}:${y}`
          const list = g.get(k)
          if (list) list.push(i)
          else g.set(k, [i])
        }
      }
    }
    return g
  }

  /**
   * EXACT nearest segment, from a second grid searched in growing rings.
   *
   * The two lookups above only trust a winner that is strictly INTERIOR to its
   * segment, so a point that sits on one of the profile's own vertices always
   * fell through to the full scan. That is not a corner case, it is the common
   * one: a ribbon is cut at the stations this profile placed, so nearly every
   * corner of every quad lands on a vertex. That made each vertex O(segments)
   * and a way O(n²): querying a 5 km alignment the way a ribbon does took
   * 19 ms, against 5 ms with this. (A profiler put it at 91 % of the rail
   * layer; that was per-call profiling overhead, not the cost.)
   *
   * Searching outward ring by ring, a result is final once no unsearched cell
   * could hold anything closer, and ties go to the LOWEST index, as they do in
   * `scanAll`. So this returns the scan's answer, not an approximation of it.
   * Where it cannot promise that — non-finite input, or a search that has grown
   * past what the scan would cost — it returns null and the scan runs.
   */
  let rings: RingIndex | null | undefined
  const buildRings = (): RingIndex | null => {
    const n = pts.length - 1
    let total = 0
    let widest = 0
    for (let i = 0; i < n; i++) {
      const a = pts[i]
      const b = pts[i + 1]
      if (!Number.isFinite(a.x + a.y + b.x + b.y)) return null
      total += Math.hypot(b.x - a.x, b.y - a.y)
      widest = Math.max(widest, Math.abs(b.x - a.x), Math.abs(b.y - a.y))
    }
    // About one segment per cell, coarsened until no segment spans more than
    // RING_MAX_SPAN cells a side — which bounds what registering it costs.
    const cell = Math.max(total / n, widest / RING_MAX_SPAN)
    if (!(cell > 0) || !Number.isFinite(cell)) return null
    const cells = new Map<number, Map<number, number[]>>()
    let loX = Infinity
    let hiX = -Infinity
    let loY = Infinity
    let hiY = -Infinity
    for (let i = 0; i < n; i++) {
      const a = pts[i]
      const b = pts[i + 1]
      const x0 = Math.floor(Math.min(a.x, b.x) / cell)
      const x1 = Math.floor(Math.max(a.x, b.x) / cell)
      const y0 = Math.floor(Math.min(a.y, b.y) / cell)
      const y1 = Math.floor(Math.max(a.y, b.y) / cell)
      loX = Math.min(loX, x0); hiX = Math.max(hiX, x1)
      loY = Math.min(loY, y0); hiY = Math.max(hiY, y1)
      for (let cx = x0; cx <= x1; cx++) {
        let column = cells.get(cx)
        if (!column) { column = new Map(); cells.set(cx, column) }
        for (let cy = y0; cy <= y1; cy++) {
          const list = column.get(cy)
          if (list) list.push(i)
          else column.set(cy, [i])
        }
      }
    }
    return { cell, cells, loX, hiX, loY, hiY }
  }

  const ringNearest = (x: number, y: number): { i: number; t: number } | null => {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null
    if (rings === undefined) rings = buildRings()
    if (!rings) return null
    const { cell, cells, loX, hiX, loY, hiY } = rings
    const qx = Math.floor(x / cell)
    const qy = Math.floor(y / cell)
    let bestI = -1
    let bestT = 0
    let bestD2 = Infinity
    let work = 0
    const budget = 4 * (pts.length - 1) + 64

    const visit = (cx: number, cy: number): void => {
      work++
      const list = cells.get(cx)?.get(cy)
      if (!list) return
      for (const i of list) {
        work++
        const got = project(i, x, y)
        if (got.d2 < bestD2 || (got.d2 === bestD2 && i < bestI)) {
          bestD2 = got.d2; bestI = i; bestT = got.t
        }
      }
    }

    // Rings wholly outside the indexed cells are empty: start at the first
    // one that is not.
    for (let k = Math.max(0, loX - qx, qx - hiX, loY - qy, qy - hiY); ; k++) {
      // The cells at Chebyshev distance exactly k, clipped to the indexed ones.
      const xa = Math.max(qx - k, loX)
      const xb = Math.min(qx + k, hiX)
      const ya = Math.max(qy - k, loY)
      const yb = Math.min(qy + k, hiY)
      for (let cx = xa; cx <= xb; cx++) {
        if (cx === qx - k || cx === qx + k) {
          for (let cy = ya; cy <= yb; cy++) visit(cx, cy)
        } else {
          if (qy - k >= ya) visit(cx, qy - k)
          if (k > 0 && qy + k <= yb) visit(cx, qy + k)
        }
      }
      if (work > budget) return null
      // Everything unsearched lies at least k cells from the query point. The
      // margin absorbs float rounding in the cell indices, so a segment that
      // truly ties can never be one this search left out.
      const covered = qx - k <= loX && qx + k >= hiX && qy - k <= loY && qy + k >= hiY
      if (covered || bestD2 < (k * cell * RING_MARGIN) ** 2) break
    }
    return bestI >= 0 ? { i: bestI, t: bestT } : null
  }

  const nearest = (x: number, y: number): { i: number; t: number } => {
    if (pts.length < 2) return { i: 0, t: 0 }
    const n = pts.length - 1

    // FAST PATH: the segment that answered last time, and its neighbours.
    // Geometry is emitted in order along a way, so this is almost always right.
    // It is only taken when the point lands strictly INSIDE the segment, which
    // is the case where no other segment can be closer.
    for (const i of [hint, hint + 1, hint - 1]) {
      if (i < 0 || i >= n) continue
      const got = project(i, x, y)
      if (got.t > 0 && got.t < 1) { hint = i; return { i, t: got.t } }
    }

    // GRID: only the segments in the surrounding cells, and only trusted when
    // the winner is strictly interior — an endpoint hit means the true nearest
    // may be a segment in a cell this ring did not reach.
    if (cellN > 0 && n > GRID_WORTH_IT) {
      grid ??= buildGrid()
      const cx = Math.floor(x / cellN)
      const cy = Math.floor(y / cellN)
      let bestI = -1
      let bestT = 0
      let bestD2 = Infinity
      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          const list = grid.get(`${cx + dx}:${cy + dy}`)
          if (!list) continue
          for (const i of list) {
            const got = project(i, x, y)
            if (got.d2 < bestD2) { bestD2 = got.d2; bestI = i; bestT = got.t }
          }
        }
      }
      if (bestI >= 0 && bestT > 0 && bestT < 1) { hint = bestI; return { i: bestI, t: bestT } }

      // RINGS: the same answer as the scan below, found without scanning.
      const exact = ringNearest(x, y)
      if (exact) { hint = exact.i; return exact }
    }

    // Otherwise scan. An early-out on "the last few segments stopped improving"
    // was tried and is WRONG: a polyline doubles back, and the true nearest
    // segment is regularly behind the hint rather than ahead of it. The symptom
    // was a deck sampled from its own approach ramp — a bridge 0.7 m lower than
    // it should be, with nothing in the geometry to say why.
    const got = scanAll(x, y)
    hint = got.i
    return got
  }

  const lerpAt = (src: ReadonlyArray<number>, x: number, y: number): number => {
    if (pts.length === 0) return 0
    if (pts.length === 1) return src[0]
    const { i, t } = nearest(x, y)
    return src[i] + (src[i + 1] - src[i]) * t
  }

  const station = p.stationM
  const totalM = station.length > 0 ? station[station.length - 1] : 0

  /** Binary search: the segment containing station `d`. */
  const segmentAt = (d: number): number => {
    if (station.length < 2) return 0
    let lo = 0
    let hi = station.length - 2
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1
      if (station[mid] <= d) lo = mid
      else hi = mid - 1
    }
    return lo
  }

  const atStation = (d: number): { elevationM: number; groundM: number } => {
    if (station.length === 0) return { elevationM: 0, groundM: 0 }
    if (station.length === 1) return { elevationM: elev[0], groundM: grnd[0] }
    const clamped = Math.max(0, Math.min(totalM, d))
    const i = segmentAt(clamped)
    const span = station[i + 1] - station[i]
    const t = span > 0 ? (clamped - station[i]) / span : 0
    return {
      elevationM: elev[i] + (elev[i + 1] - elev[i]) * t,
      groundM: grnd[i] + (grnd[i + 1] - grnd[i]) * t,
    }
  }

  const stationAt = (x: number, y: number): number => {
    if (pts.length < 2) return 0
    const { i, t } = nearest(x, y)
    return station[i] + (station[i + 1] - station[i]) * t
  }

  const breakpoints = p.breakpoints

  const stationsBetween = (
    s0: number, s1: number,
    o?: { maxErrorM?: number; maxSegmentM?: number; maxSamples?: number },
  ): number[] => {
    const lo = Math.min(s0, s1)
    const hi = Math.max(s0, s1)
    if (!(hi - lo > 1e-9)) return []
    const maxErrorM = o?.maxErrorM ?? DEFAULT_PROFILE_ERROR_M
    const maxSegmentM = o?.maxSegmentM ?? DEFAULT_PROFILE_SEGMENT_M
    const maxSamples = o?.maxSamples ?? DEFAULT_PROFILE_MAX_SAMPLES

    const out: number[] = []
    // MANDATORY first, and unconditionally — they are not part of the budget.
    for (const b of breakpoints) if (b > lo + 1e-9 && b < hi - 1e-9) out.push(b)

    // ADAPTIVE: bisect where a straight line would lie about the profile.
    //
    // Tested at the quarter points as well as the midpoint. Testing the middle
    // alone is blind to a symmetric shape — a hump or a dip centred on the span
    // has ZERO midpoint error and is completely invisible to it. That blindness
    // is why an unconditional "cut every 40 m" backstop was here instead, and
    // that backstop cost 40x the vertex count on a grid city whose streets are
    // dead flat and have nothing to express.
    const refine = (a: number, b: number, depth: number): void => {
      if (out.length >= maxSamples || depth <= 0) return
      const run = b - a
      if (run <= 1e-9) return
      const za = atStation(a).elevationM
      const zb = atStation(b).elevationM
      let worst = 0
      for (const f of [0.25, 0.5, 0.75]) {
        const straight = za + (zb - za) * f
        worst = Math.max(worst, Math.abs(atStation(a + run * f).elevationM - straight))
      }
      if (worst <= maxErrorM && run <= maxSegmentM) return
      const mid = (a + b) / 2
      out.push(mid)
      refine(a, mid, depth - 1)
      refine(mid, b, depth - 1)
    }
    const fences = [lo, ...out.slice().sort((a, b) => a - b), hi]
    for (let i = 0; i < fences.length - 1; i++) refine(fences[i], fences[i + 1], 8)

    out.sort((a, b) => a - b)
    return out
  }

  return {
    resolutionN,
    breakpoints,
    at: (x, y) => lerpAt(elev, x, y),
    groundAt: (x, y) => lerpAt(grnd, x, y),
    stationAt,
    atStation,
    stationsBetween,
    sample: (x, y) => {
      if (pts.length === 0) return { elevationM: 0, groundM: 0 }
      if (pts.length === 1) return { elevationM: elev[0], groundM: grnd[0] }
      const { i, t } = nearest(x, y)
      return {
        elevationM: elev[i] + (elev[i + 1] - elev[i]) * t,
        groundM: grnd[i] + (grnd[i + 1] - grnd[i]) * t,
      }
    },
  }
}

/**
 * Vertical error a straight mesh segment may hide before it must be split.
 *
 * 12 cm is under the thickness of the asphalt it is drawn with, so a viewer
 * cannot see the approximation; it is also loose enough that a dead-straight
 * kilometre costs nothing.
 */
export const DEFAULT_PROFILE_ERROR_M = 0.12
/**
 * Longest mesh segment regardless of error. OFF by default, and that is correct.
 *
 * Once mandatory breakpoints sit at every SLOPE CHANGE, the mesh reproduces the
 * profile exactly between them — the profile is piecewise linear, so a straight
 * mesh segment between two consecutive bends has zero error by construction.
 * There is nothing left for a length cap to catch, and every value it takes
 * costs vertices for shape that is not there: at 40 m a flat grid city went
 * from 2 700 vertices to 113 700, and even at 400 m a straight 2.4 km street
 * still paid eight times over.
 *
 * Kept as an option because a caller with a non-linear profile would need it.
 */
export const DEFAULT_PROFILE_SEGMENT_M = Infinity
/** Ceiling on adaptive samples in one span. Mandatory breakpoints do NOT count. */
export const DEFAULT_PROFILE_MAX_SAMPLES = 48

/** Below this many segments a full scan is cheaper than indexing them. */
const GRID_WORTH_IT = 24

/** Most cells a single segment may span a side in the exact ring index. */
const RING_MAX_SPAN = 16

/** Safety factor on the ring search's stopping distance — see `ringNearest`. */
const RING_MARGIN = 1 - 1e-6

/** The exact nearest-segment index behind `ProfileSampler`. */
interface RingIndex {
  cell: number
  /** Segment indices by cell column, then row. */
  cells: Map<number, Map<number, number[]>>
  /** Extent of the cells that hold anything. */
  loX: number
  hiX: number
  loY: number
  hiY: number
}

/**
 * The junction rule, in one place.
 *
 * A junction surface has no way of its own: it is the asphalt several arms
 * share. The vertical solver has already forced every arm to ONE elevation at
 * that node, so any arm's answer is the junction's answer — but only arms that
 * actually END there may be asked. Averaging whatever profile happens to pass
 * nearby would drag a crossroads up towards the flyover crossing above it.
 */
export function junctionElevationM(
  profiles: ReadonlyArray<SolvedProfile>, x: number, y: number, snapN: number,
): number | null {
  let sum = 0
  let n = 0
  const snap2 = snapN * snapN
  for (const p of profiles) {
    const last = p.points.length - 1
    if (last < 0) continue
    for (const idx of [0, last]) {
      const q = p.points[idx]
      if ((q.x - x) ** 2 + (q.y - y) ** 2 <= snap2) { sum += p.elevationM[idx]; n++ }
    }
  }
  return n === 0 ? null : sum / n
}

// ── Debug ──────────────────────────────────────────────────────────────────────

/**
 * A readable account of how ONE way ended up at the height it did.
 *
 * The question this answers is always the same and always urgent: a road is
 * floating, or buried, or has a kink in it, and the geometry cannot say why.
 * The geometry is the LAST step of a chain — tags, structure, resolved ground,
 * evidence, target, slope constraint, junction agreement — and by the time it
 * is a triangle every one of those decisions has been forgotten.
 *
 * Reachable in dev as `__geoVertical.describe('w51')`.
 */
export function describeProfile(p: SolvedProfile, maxRows = 24): string {
  const rows: string[] = []
  rows.push(`way ${p.wayId}`)
  rows.push(`  functional  ${p.functional}`)
  rows.push(`  structure   ${p.structure}`)
  rows.push(`  confidence  ${p.confidence}${p.relaxed ? '  (GRADE RELAXED)' : ''}`)
  const total = p.stationM[p.stationM.length - 1] ?? 0
  rows.push(`  length      ${total.toFixed(1)} m over ${p.points.length} stations`)
  rows.push(`  breakpoints ${p.breakpoints.map((b) => b.toFixed(1)).join(', ') || '(none)'}`)
  rows.push('  station   ground   elevation   offset   phase')

  const stride = Math.max(1, Math.ceil(p.stationM.length / maxRows))
  for (let i = 0; i < p.stationM.length; i += stride) {
    const offset = p.elevationM[i] - p.groundM[i]
    rows.push(
      `  ${p.stationM[i].toFixed(1).padStart(7)}` +
      `  ${p.groundM[i].toFixed(2).padStart(7)}` +
      `  ${p.elevationM[i].toFixed(2).padStart(10)}` +
      `  ${(offset >= 0 ? '+' : '') + offset.toFixed(2)}`.padStart(9) +
      `   ${p.phase[i]}`,
    )
  }
  return rows.join('\n')
}

/** A one-line census of a solved scene, for spotting the odd one out. */
export function summariseProfiles(profiles: Iterable<SolvedProfile>): string {
  const byStructure = new Map<StructureType, number>()
  const byConfidence = new Map<VerticalConfidence, number>()
  let relaxed = 0
  let n = 0
  for (const p of profiles) {
    n++
    byStructure.set(p.structure, (byStructure.get(p.structure) ?? 0) + 1)
    byConfidence.set(p.confidence, (byConfidence.get(p.confidence) ?? 0) + 1)
    if (p.relaxed) relaxed++
  }
  const fmt = (m: Map<string, number>): string =>
    [...m.entries()].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k}=${v}`).join(' ')
  return `${n} ways · ${fmt(byStructure as Map<string, number>)}` +
    ` · ${fmt(byConfidence as Map<string, number>)}` +
    (relaxed > 0 ? ` · ${relaxed} grade-relaxed` : '')
}
