// ─── deck-merge-scene ─────────────────────────────────────────────────────────
// The raised roads of a scene as deck-merge wants them, and the concrete of the
// decks it gives back: sides, undersides, ramp walls, barriers.

import * as THREE from 'three'
import type { RoadNetwork, RoadSpan } from './road-network'
import type { GroundTest } from './street-plan'
import { triangulateSurface, type P2 } from './street-surface'
import { laneDropTapers, type FoundGore } from './gore-areas'
import { mergeDecksSteps, type DeckLevel, type DeckMerge, type DeckPatch, type DeckPoint, type DeckSheet, type RaisedRun, type SheetEdge } from './deck-merge'
import type { RGB, StructureSink } from './road-structures'
import type { Steps } from './steps'

/** Lower than this there is no air to speak of under a deck: it is filled, metres. */
const FILLED_UNDER_M = 1.1
/** Between two points of a road, metres: what a level bends over. */
const POINT_M = 8

export interface DeckMergeScene {
  net: RoadNetwork
  test: GroundTest
  mToN: number
  toLocal(p: P2): P2
  /** Where the profile or the ground bends between two points, 0..1. */
  cuts(span: RoadSpan, a: THREE.Vector2, b: THREE.Vector2): number[]
  /** Not seen, or in a cutting: somebody else's. */
  skip(span: RoadSpan, x: number, y: number): boolean
  /** Is a way at a point carried over something, or a bridge? */
  carried(span: RoadSpan, x: number, y: number): boolean
  /** Gores among all the roads of `net`, and which are drawn on the ground. */
  gores: ReadonlyArray<FoundGore>
  street(x: number, y: number): boolean
  /** Driven at speed: a lane ends over a longer stretch. */
  fast(span: RoadSpan): boolean
}

export interface SceneDecks extends DeckMerge {
  /** The sheet of each gore that is on one, by its place in the list. */
  goreOn: Map<number, DeckSheet>
}

/** Stretches of the network that are off the ground, in the local frame. */
export function raisedRuns(s: Pick<DeckMergeScene, 'net' | 'test' | 'mToN' | 'toLocal' | 'cuts' | 'skip' | 'carried'>): RaisedRun[] {
  const out: RaisedRun[] = []
  for (const span of s.net.spans) {
    if (s.test.whole(span)) continue
    const prof = s.test.profileOf(span)
    if (!prof) continue
    let run: DeckPoint[] | null = null
    for (let i = 0; i + 1 < span.centre.length; i++) {
      const a = span.centre[i], b = span.centre[i + 1], long = a.distanceTo(b) / s.mToN
      if (long < 0.01) continue
      const even = Math.ceil(long / POINT_M), at = [...s.cuts(span, a, b), ...Array.from({ length: even - 1 }, (_, k) => (k + 1) / even)].sort((p, q) => p - q)
      const ts = [0, ...at.filter((t, k) => t * long > 0.5 && (1 - t) * long > 0.5 && (k === 0 || (t - at[k - 1]) * long > 0.25)), 1]
      for (let k = 0; k + 1 < ts.length; k++) {
        const mid = (ts[k] + ts[k + 1]) / 2, mx = a.x + (b.x - a.x) * mid, my = a.y + (b.y - a.y) * mid
        if (s.test.at(span, mx, my) || s.skip(span, mx, my)) { run = null; continue }
        const m = prof.sample(mx, my), bank = m.elevationM - m.groundM < FILLED_UNDER_M || !s.carried(span, mx, my)
        const point = (t: number): DeckPoint => {
          const x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t
          return { ...s.toLocal({ x, y }), ...prof.sample(x, y), halfWidthM: (span.halfWidths[i] + (span.halfWidths[i + 1] - span.halfWidths[i]) * t) / s.mToN, bank }
        }
        if (!run) { run = [point(ts[k])]; out.push({ id: span.id, points: run }) }
        run[run.length - 1].bank = bank
        run.push(point(ts[k + 1]))
      }
    }
  }
  return out.filter((r) => r.points.length > 1)
}

export function* sceneDeckMergeSteps(s: DeckMergeScene): Steps<SceneDecks> {
  const runs = raisedRuns(s)
  yield
  const raised = new Set(runs.map((r) => r.id)), patches: DeckPatch[] = [], goreAt: number[] = []
  s.gores.forEach((g, i) => {
    if (!g.roads.some((r) => raised.has(s.net.spans[r].id))) return
    goreAt.push(i)
    patches.push({ ring: g.outline, on: g.outline })
  })
  // A deck loses its lanes over some length, as a street does.
  const strips = s.net.spans.filter((x) => raised.has(x.id)).map((x) => ({ centre: x.centre.map(s.toLocal), halfWidths: x.halfWidths.map((h) => h / s.mToN), fast: s.fast(x) }))
  for (const ring of laneDropTapers(strips)) patches.push({ ring, on: ring.slice(0, Math.floor(ring.length / 2)) })
  yield
  const made = yield* mergeDecksSteps({ runs, patches, street: s.street,
    caps: s.net.caps.map((c) => ({ at: s.toLocal(c.at), radius: c.radius / s.mToN })) })
  const goreOn = new Map<number, DeckSheet>()
  goreAt.forEach((i, k) => { if (made.patchOf[k] >= 0) goreOn.set(i, made.sheets[made.patchOf[k]]) })
  return { ...made, goreOn }
}

const CONCRETE: RGB = [0.60, 0.59, 0.56]
const COPING: RGB = [0.72, 0.71, 0.68]
const BARRIER_H_M = 0.85
const BARRIER_W_M = 0.28
/** A barrier comes down to the road over this length where it ends, metres. */
const TAPER_M = 5

export interface SheetDraw {
  /** Scene z of the asphalt at a point of the sheet. */
  z(l: DeckLevel, p: P2): number
  /** From the asphalt to the underside, metres. */
  depthM: number
}

/** One piece of a deck's outline: what closes it, and what keeps cars on it. */
export function appendSheetEdge(sink: StructureSink, e: SheetEdge, d: SheetDraw): void {
  if (e.on) return
  const m = sink.frame.mToN, za = d.z(e.la, e.a), zb = d.z(e.lb, e.b), deep = d.depthM * m
  const ga = sink.frame.groundZ(e.a.x, e.a.y) - 0.3 * m, gb = sink.frame.groundZ(e.b.x, e.b.y) - 0.3 * m
  if (e.kind === 'inner') {
    if (za - deep > ga || zb - deep > gb) sink.wall(e.a, e.b, ga, gb, Math.max(ga, za - deep), Math.max(gb, zb - deep), e.out, CONCRETE, 0.7, 0.85)
    return
  }
  if (e.kind === 'bank') sink.wall(e.a, e.b, Math.min(ga, za - 0.1 * m), Math.min(gb, zb - 0.1 * m), za, zb, e.out, CONCRETE, 0.78, 1)
  else sink.wall(e.a, e.b, za - deep, zb - deep, za, zb, e.out, CONCRETE, 0.9, 1)
  if (!e.barrier) return
  const l = Math.hypot(e.b.x - e.a.x, e.b.y - e.a.y), { from, to } = e.barrier
  const high = (s: number): number => BARRIER_H_M * Math.max(0.12, Math.min(1, (from + s) / TAPER_M, (to + l - s) / TAPER_M))
  const inn = (p: P2, n: P2): P2 => ({ x: p.x - n.x * (BARRIER_W_M / 2 - 0.04), y: p.y - n.y * (BARRIER_W_M / 2 - 0.04) })
  sink.beam(inn(e.a, e.outA), inn(e.b, e.outB), za - 0.02 * m, zb - 0.02 * m, high(0), BARRIER_W_M, COPING, true, high(l))
}

export function* appendSheet(sink: StructureSink, sheet: DeckSheet, d: SheetDraw): Steps<void> {
  let k = 0
  for (const e of sheet.edges) { if (++k % 400 === 0) yield; appendSheetEdge(sink, e, d) }
  const deep = d.depthM * sink.frame.mToN
  for (const p of sheet.open) {
    yield
    const tri = triangulateSurface(p)
    if (!tri) continue
    const z = tri.points.map((q) => d.z(sheet.levelAt(q.x, q.y), q) - deep), dark = [0.5, 0.5, 0.5] as const
    // Lit as if it looked up and then darkened, as every underside here (road-structures).
    for (const [a, b, c] of tri.faces) sink.tri([tri.points[a], tri.points[b], tri.points[c]], [z[a], z[b], z[c]], [0, 0, -1], CONCRETE, dark, [0, 0, 1])
  }
}
