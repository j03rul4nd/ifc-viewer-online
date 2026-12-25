// ─── chinese-elevated ─────────────────────────────────────────────────────────
// WHAT AN ELEVATED ROAD WEARS IN A CHINESE CITY: a trough of concrete hung outside each
// barrier for its whole length, and a hedge of roses or evergreens in it. From the street
// it is the one thing that tells a ring road there from a motorway anywhere else.
//
// The road, its width and its levels are the solver's. The plants are SCENERY, seeded by
// the place along the deck, and only on city roads in the air, away from other decks.

import type { P2 } from './earthworks'
import type { RGB, StructureSink } from './road-structures'
import type { Deck } from './bridge-decks'
import { deckWay } from './bridge-viaduct'
import { sweep, type TrackPoint } from './bridge-sweep'

const TROUGH: RGB = [0.60, 0.595, 0.57]
const HEDGES: readonly RGB[] = [[0.115, 0.20, 0.065], [0.14, 0.235, 0.075], [0.10, 0.175, 0.07]]
const FLOWERS: RGB = [0.46, 0.12, 0.17]
const STEP_M = 2.6
/** Under this it is a ramp by the kerb, metres. */
const HIGH_M = 3.4
/** Enough for the ring roads of a district; past it the rest go without. */
const MAX_PIECES = 5200

const isUrban = (d: Deck): boolean => d.drawn && d.functional === 'road' && /^(motorway|trunk|primary)$/.test(d.highway ?? '')
/** The same place always has the same plant. */
const seeded = (x: number, y: number): number => { const v = Math.sin(Math.round(x) * 12.9898 + Math.round(y) * 78.233) * 43758.5453; return v - Math.floor(v) }

/** Is a point over, or right beside, another deck at about this level? */
function besideTest(decks: ReadonlyArray<Deck>): (p: P2, e: number, own: Deck) => boolean {
  const CELL = 30, grid = new Map<string, Array<{ d: Deck; i: number }>>(), key = (x: number, y: number): string => `${Math.floor(x / CELL)},${Math.floor(y / CELL)}`
  for (const d of decks) for (let i = 0; i + 1 < d.points.length; i++) {
    const a = d.points[i], b = d.points[i + 1], n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / CELL))
    const seen = new Set<string>()
    for (let k = 0; k <= n; k++) seen.add(key(a.x + ((b.x - a.x) * k) / n, a.y + ((b.y - a.y) * k) / n))
    for (const q of seen) (grid.get(q) ?? grid.set(q, []).get(q)!).push({ d, i })
  }
  return (p, e, own) => {
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (const { d, i } of grid.get(key(p.x + dx * CELL, p.y + dy * CELL)) ?? []) {
      if (d === own) continue
      const a = d.points[i], b = d.points[i + 1], vx = b.x - a.x, vy = b.y - a.y, l = vx * vx + vy * vy, t = l > 0 ? Math.max(0, Math.min(1, ((p.x - a.x) * vx + (p.y - a.y) * vy) / l)) : 0
      if (Math.abs(a.e + (b.e - a.e) * t - e) < 3 && Math.hypot(p.x - a.x - vx * t, p.y - a.y - vy * t) < a.half + (b.half - a.half) * t + 1.1) return true
    }
    return false
  }
}

/** The troughs and hedges of every elevated road. Returns how many pieces it hung. */
export function appendElevatedGardens(sink: StructureSink, decks: ReadonlyArray<Deck>, liftM: (id: string) => number): number {
  const roads = decks.filter(isUrban)
  if (!roads.length) return 0
  const beside = besideTest(decks.filter((d) => d.functional === 'road'))
  let hung = 0
  for (const d of roads) {
    const way = deckWay(sink, d, liftM(d.ids[0]))
    for (const r of d.runs) {
      if (r.solid || r.to - r.from < 12) continue
      const n = Math.max(2, Math.round((r.to - r.from) / STEP_M)), at = Array.from({ length: n + 1 }, (_, i) => way.at(r.from + ((r.to - r.from) * i) / n))
      for (const k of [1, -1]) {
        const out = (p: (typeof at)[number]): P2 => ({ x: p.x + p.nx * k * (p.half + 0.5), y: p.y + p.ny * k * (p.half + 0.5) })
        const free = at.map((p) => p.z - p.ground > HIGH_M && !beside(out(p), p.z, d))
        for (let i = 0; i < n; i++) {
          if (!free[i] || !free[i + 1] || hung >= MAX_PIECES) continue
          hung++
          const pair: TrackPoint[] = [at[i], at[i + 1]], h = (j: number): number => at[i + j].half * k, s = seeded(at[i].x, at[i].y), top = 1.12 + s * 0.34
          sweep(sink, pair, (j) => [[h(j) + 0.14 * k, 0.42], [h(j) + 0.14 * k, 0.86], [h(j) + 0.52 * k, 0.86], [h(j) + 0.52 * k, 0.42]], TROUGH, { bare: [0, 1] })
          const tone = s > 0.82 ? FLOWERS : HEDGES[Math.floor(s * 97) % 3]
          sweep(sink, pair, (j) => [[h(j) + 0.02 * k, 0.8], [h(j) + 0.1 * k, top], [h(j) + 0.44 * k, top - 0.06], [h(j) + 0.68 * k, 0.72]], tone, { bare: [3] })
        }
      }
    }
  }
  return hung
}
