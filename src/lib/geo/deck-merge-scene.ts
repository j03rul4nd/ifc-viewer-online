// ─── deck-merge-scene ─────────────────────────────────────────────────────────
// The raised roads of a scene as deck-merge wants them, and the concrete of the
// decks it gives back: sides, undersides, ramp walls, barriers.

import * as THREE from 'three'
import type { RoadNetwork, RoadSpan } from './road-network'
import type { GroundTest } from './street-plan'
import { triangulateSurface, type P2 } from './street-surface'
import { drapeSteps } from './ground-drape'
import type { FoundGore, LaneDrop } from './gore-areas'
import { mergeDecksSteps, type DeckLevel, type DeckMerge, type DeckPatch, type DeckPoint, type DeckSheet, type RaisedRun, type SheetEdge } from './deck-merge'
import { deckCornice, deckEdge, type DeckEdge, type RGB, type StructureSink } from './road-structures'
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
  /** Where a road of `net` loses a lane, on the ground or off it. */
  drops: ReadonlyArray<LaneDrop>
  street(x: number, y: number): boolean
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
      const even = Math.ceil(long / POINT_M), cuts = [0, ...s.cuts(span, a, b).filter((t) => t > 0 && t < 1).sort((p, q) => p - q), 1]
      // On the ground or off it is asked of the same pieces the street asks it of
      // (groundRuns): of finer ones, a piece near the change was in neither.
      const away = cuts.slice(1).map((t, k) => { const mid = (t + cuts[k]) / 2, x = a.x + (b.x - a.x) * mid, y = a.y + (b.y - a.y) * mid; return s.test.at(span, x, y) || s.skip(span, x, y) })
      const turns = cuts.filter((_, k) => k > 0 && k < cuts.length - 1 && away[k] !== away[k - 1])
      const fine = [...cuts.slice(1, -1), ...Array.from({ length: even - 1 }, (_, k) => (k + 1) / even)].sort((p, q) => p - q)
      const ts = [0]
      for (const t of fine) if (turns.includes(t) || ((t - ts[ts.length - 1]) * long > 0.5 && (1 - t) * long > 0.5 && !turns.some((u) => Math.abs(u - t) * long < 0.5))) { if (t > ts[ts.length - 1]) ts.push(t) }
      ts.push(1)
      for (let k = 0; k + 1 < ts.length; k++) {
        const mid = (ts[k] + ts[k + 1]) / 2, mx = a.x + (b.x - a.x) * mid, my = a.y + (b.y - a.y) * mid
        if (away[cuts.findIndex((t) => t > mid) - 1]) { run = null; continue }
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
  const id = (road: number): string => s.net.spans[road].id
  const strips = [...s.gores.flatMap((g) => g.lanes.map((l) => ({ ring: l.ring, on: l.on, runs: l.roads.map(id) }))),
    ...s.drops.map((d) => ({ ring: d.ring, on: d.on, runs: d.on.map(() => id(d.span)) }))].filter((x) => x.runs.some((r) => raised.has(r)))
  yield
  const made = yield* mergeDecksSteps({ runs, patches, strips, street: s.street,
    caps: s.net.caps.map((c) => ({ at: s.toLocal(c.at), radius: c.radius / s.mToN })) })
  const goreOn = new Map<number, DeckSheet>()
  goreAt.forEach((i, k) => { if (made.patchOf[k] >= 0) goreOn.set(i, made.sheets[made.patchOf[k]]) })
  return { ...made, goreOn }
}

const CONCRETE: RGB = [0.342, 0.33, 0.296]
const COPING: RGB = [0.502, 0.487, 0.445]
const BARRIER_H_M = 0.85
const BARRIER_W_M = 0.28
/** A barrier comes down to the road over this length where it ends, metres. */
const TAPER_M = 5
/** How far an underside may be from its level, and how often that is looked at, metres. */
const UNDERSIDE_TOLERANCE_M = 0.2
const UNDERSIDE_SAMPLE_M = 8

export interface SheetDraw {
  /** Scene z of the asphalt at a point of the sheet. */
  z(l: DeckLevel, p: P2): number
  /** From the asphalt to the underside, metres. */
  depthM: number
  /** What keeps traffic on it. */
  edge: DeckEdge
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
  else if (sink.frame.detailed) deckCornice(sink, e.a, e.b, za, zb, deep, e.out)
  else sink.wall(e.a, e.b, za - deep, zb - deep, za, zb, e.out, CONCRETE, 0.9, 1)
  if (!e.barrier) return
  const l = Math.hypot(e.b.x - e.a.x, e.b.y - e.a.y), { from, to } = e.barrier
  const high = (s: number): number => BARRIER_H_M * Math.max(0.12, Math.min(1, (from + s) / TAPER_M, (to + l - s) / TAPER_M))
  // Whole where it runs on; where it ends, a plain one that comes down to the road.
  if (sink.frame.detailed && from >= TAPER_M && to >= TAPER_M) { deckEdge(sink, d.edge, e.a, e.b, za, zb, e.out); return }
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
    // Split until it follows the deck: a triangle from one end of a long deck to the
    // other is a chord, and where the road climbs on a curve it lay over the asphalt.
    const { points, faces, heights: z } = yield* drapeSteps(tri.points, tri.faces, { heightM: (x, y) => d.z(sheet.levelAt(x, y), { x, y }) - deep, toleranceM: UNDERSIDE_TOLERANCE_M * sink.frame.mToN, sample: UNDERSIDE_SAMPLE_M })
    const dark = [0.5, 0.5, 0.5] as const
    // Lit as if it looked up and then darkened, as every underside here (road-structures).
    for (const [a, b, c] of faces) sink.tri([points[a], points[b], points[c]], [z[a], z[b], z[c]], [0, 0, -1], CONCRETE, dark, [0, 0, 1])
  }
}
