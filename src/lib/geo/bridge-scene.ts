// ─── bridge-scene ─────────────────────────────────────────────────────────────
// The viaducts of a scene: features and earthworks in, a plan and then concrete
// out. All the road layer has to know of them.

import type { OsmFeature } from './osm-features'
import type { LayerMeshOptions } from './osm-scene'
import type { P2 } from './earthworks'
import * as THREE from 'three'
import { SLAB_M, type DeckEdge, type StructureSink } from './road-structures'
import type { SceneEarthworks } from './street-earthworks'
import type { StreetBridges } from './street-bridges'
import { latLonToNormalized } from './geo-math'
import { planDecksSteps, WayGrid, type BridgeDecks, type Deck, type DeckOutline, type DeckTags } from './bridge-decks'
import { appendGreatSpan, spanLine } from './bridge-spans'
import { appendMappedPier, appendViaduct, PALE } from './bridge-viaduct'
import { busRoads } from './bus-stops'
import { appendElevatedGardens } from './chinese-elevated'
import { appendMotorway, motorwaySignColour, planMotorwaySteps, type MotorwayTags } from './road-furniture-motorway'
import type { Steps } from './steps'

const inRing = (x: number, y: number, r: ReadonlyArray<P2>): boolean => {
  let c = false
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    if ((r[i].y > y) !== (r[j].y > y) && x < ((r[j].x - r[i].x) * (y - r[i].y)) / (r[j].y - r[i].y) + r[i].x) c = !c
  }
  return c
}

/** Is a point on mapped water, local metres in. */
export function waterTest(features: ReadonlyArray<OsmFeature>, local: (ring: ReadonlyArray<{ lat: number; lon: number }>) => P2[]): (x: number, y: number) => boolean {
  const list = features.filter((f) => f.kind === 'water' && f.ring && f.ring.length > 3 && f.widthM === undefined).map((f) => {
    const ring = local(f.ring!), xs = ring.map((p) => p.x), ys = ring.map((p) => p.y)
    return { ring, holes: (f.holes ?? []).map(local), x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }
  })
  return (x, y) => list.some((w) => x > w.x0 && x < w.x1 && y > w.y0 && y < w.y1 && inRing(x, y, w.ring) && !w.holes.some((h) => inRing(x, y, h)))
}

/** What keeps traffic on a deck of this class. */
export function deckEdgeOf(f: OsmFeature | undefined): DeckEdge {
  if (f?.style.timberRail) return 'timber'
  if (f?.kind !== 'road') return 'railing'
  const cls = f.style.highway
  if (cls === 'motorway' || cls === 'trunk' || cls === 'motorway_junction') return 'jersey'
  return cls === 'service' || cls === 'track' || cls === 'unclassified' ? 'guard' : f.style.link ? 'jersey' : 'railing'
}

export function* sceneDeckSteps(features: ReadonlyArray<OsmFeature>, opts: LayerMeshOptions, works: SceneEarthworks, street: StreetBridges): Steps<BridgeDecks> {
  const { mToN, origin } = works, byId = new Map(features.map((f) => [f.id, f]))
  const local = (ring: ReadonlyArray<{ lat: number; lon: number }>): P2[] => ring.map((q) => {
    const n = latLonToNormalized(q.lat, q.lon)
    return { x: (n.nx - origin.x) / mToN, y: (n.ny - origin.y) / mToN }
  })
  const none: DeckTags = { layer: 0 }, made = new Map<string, DeckTags>()
  const tags = (id: string): DeckTags => {
    const f = byId.get(id)
    if (!f) return none
    let t = made.get(id)
    if (!t) made.set(id, t = { highway: f.style.highway, link: f.style.link, evidence: f.style.bridge, layer: f.vertical?.layer ?? 0, oneway: f.style.oneway })
    return t
  }
  const drawnApart = new Set(street.list.map((b) => b.outline))
  const outlines: DeckOutline[] = features.filter((f) => f.kind === 'bridge' && f.ring && f.widthM === undefined && !drawnApart.has(f.id) && !f.style.bridge?.support)
    .map((f) => ({ ring: local(f.ring!), holes: (f.holes ?? []).filter((h) => h.length > 2).map(local), evidence: f.style.bridge, layer: f.style.bridge?.layer }))
  yield
  const lower = street.list.map((b) => ({ id: b.ways[0], line: b.slices.map((c) => {
    const p = { x: (c.a.x + c.b.x) / 2, y: (c.a.y + c.b.y) / 2 }, l = b.levelM(p)
    return { ...p, e: l.groundM + l.riseM }
  }) }))
  const piers = features.filter((f) => f.style.bridge?.support && f.ring && f.ring.length > 3).map((f) => local(f.ring!))
  return yield* planDecksSteps(works.ways, tags, (id) => street.byWay.has(id), outlines, waterTest(features, local), lower, piers,
    (x, y) => opts.waterLevelM?.(origin.x + x * mToN, origin.y + y * mToN) ?? null)
}

/**
 * The slab of a mapped outline between and beside the decks on it: its edge and
 * its underside. Its top is the bridge layer's (buildBridgeLayer).
 */
function outlineSlab(sink: StructureSink, rings: P2[][], decks: ReadonlyArray<Deck>, liftM: (id: string) => number): void {
  const m = sink.frame.mToN, dense = rings.map((r) => r.flatMap((a, i) => {
    const b = r[(i + 1) % r.length], n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 8))
    return Array.from({ length: n }, (_, k) => ({ x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n }))
  })).map((r) => (r.length > 1 && Math.hypot(r[0].x - r[r.length - 1].x, r[0].y - r[r.length - 1].y) < 0.02 ? r.slice(0, -1) : r))
  const top = (p: P2): number => {
    let best = Infinity, z = NaN
    for (const d of decks) for (const q of d.points) {
      const l = Math.hypot(q.x - p.x, q.y - p.y)
      if (l < best) { best = l; z = sink.frame.roadZ(q.e, q.g, q.x, q.y) + (liftM(d.ids[0]) - 0.03) * m }
    }
    return z
  }
  const all = dense.flat(), z = all.map(top), d = SLAB_M * m, V = (r: P2[]): THREE.Vector2[] => r.map((p) => new THREE.Vector2(p.x, p.y))
  if (z.some((v) => !Number.isFinite(v))) return
  for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(V(dense[0]), dense.slice(1).map(V))) {
    // Three points of one edge are a sliver on its side, not a piece of the underside.
    if (Math.abs((all[j].x - all[i].x) * (all[k].y - all[i].y) - (all[j].y - all[i].y) * (all[k].x - all[i].x)) > 0.05) sink.down([all[i], all[j], all[k], all[k]], [z[i] - d, z[j] - d, z[k] - d, z[k] - d], PALE)
  }
  let at = 0
  for (const [h, r] of dense.entries()) {
    let area = 0
    r.forEach((a, i) => { const b = r[(i + 1) % r.length]; area += a.x * b.y - b.x * a.y })
    const s = (area > 0) === (h === 0) ? 1 : -1
    r.forEach((a, i) => {
      const j = (i + 1) % r.length, b = r[j], l = Math.hypot(b.x - a.x, b.y - a.y)
      if (l > 0.02) sink.wall(a, b, z[at + i] - d, z[at + j] - d, z[at + i], z[at + j], { x: ((b.y - a.y) / l) * s, y: (-(b.x - a.x) / l) * s }, PALE, 0.95)
    })
    at += r.length
  }
}

/** Beams, piers and abutments of every deck this layer draws. */
export function* appendSceneDecks(sink: StructureSink, plan: BridgeDecks, liftM: (id: string) => number, rail: boolean, gardens = false): Steps<void> {
  for (const d of plan.decks) if (d.drawn) { yield* appendViaduct(sink, d, liftM(d.ids[0])); yield }
  for (const o of plan.slabs) if (o.of.some((d) => d.drawn && d.functional !== 'railway') ? !rail : rail && o.of.some((d) => d.drawn)) { outlineSlab(sink, [[...o.ring], ...o.holes.map((h) => [...h])], o.of, liftM); yield }
  if (gardens && !rail) yield* appendElevatedGardens(sink, plan.decks, liftM)
  const m = sink.frame.mToN
  if (!rail) for (const p of plan.piers) { appendMappedPier(sink, p.ring, sink.frame.roadZ(p.e, p.g, p.ring[0].x, p.ring[0].y) / m - p.underM); yield }
  for (const g of plan.spans) if (g.drawn === !rail) {
    appendGreatSpan(sink, g, spanLine(g, (c) => {
      const p = { x: (c.a.x + c.b.x) / 2, y: (c.a.y + c.b.y) / 2 }
      return { z: sink.frame.roadZ(c.e, c.g, p.x, p.y) / m + liftM(g.ids[0]), low: (c.w !== undefined ? sink.frame.z(c.w, c.w) : Math.min(sink.frame.z(c.g, c.g), sink.frame.groundZ(p.x, p.y))) / m }
    }))
    yield
  }
}

/** Barriers, gantries and lamps of the motorways. Where the ground is open, or built up, the walls there have their own. */
export function* appendSceneMotorways(sink: StructureSink, features: ReadonlyArray<OsmFeature>, opts: LayerMeshOptions, works: SceneEarthworks, liftM: number): Steps<void> {
  const fast = new Map(features.filter((f) => f.kind === 'road' && (f.style.highway === 'motorway' || f.style.highway === 'trunk')).map((f) => [f.id, f]))
  if (!fast.size) return
  const stopped = busRoads(features, [...fast.values()])
  const none: MotorwayTags = {}, tags = (id: string): MotorwayTags => {
    const s = fast.get(id)?.style
    return s ? { highway: s.highway, link: s.link, oneway: s.oneway, reverse: s.onewayReverse, lit: s.lit, signed: s.signed, lanes: s.lanes, turnLanes: s.turnLanes, sidewalk: stopped.has(id) || (!!s.sidewalk && s.sidewalk.left + s.sidewalk.right > 0) } : none
  }
  const grid = new WayGrid(works.ways)
  yield
  const within = (runs: ReadonlyArray<readonly [number, number]> | undefined, s: number): boolean => !!runs?.some(([a, b]) => s > a - 1 && s < b + 1)
  const plan = yield* planMotorwaySteps(works.ways, tags, (x, y) => grid.near(x, y), (id, s) => within(works.openOn.get(id), s))
  yield
  appendMotorway(sink, plan, liftM, motorwaySignColour(opts.anchorLat, opts.anchorLon ?? 0))
}
