// ─── road-furniture-motorway ──────────────────────────────────────────────────
// What stands along a motorway: the barrier between its two carriageways, the
// steel rail on its outer side, the gantries over it, the lamps.
//
// Signs and lamps only where the map has seen them: a gantry where the way says
// where it leads (`destination`) or what each lane is for (`turn:lanes`), and its
// panels are BLANK, because their words are not ours to make up; lamps where
// `lit=yes`. The barriers are ESTIMATED: every motorway has them, and OSM writes
// down one in a hundred.
//
// Nothing stands in a carriageway. Where another road joins or leaves, its own
// asphalt is found there and the rail stops, which is what leaves the opening.

import type { EarthWay, P2 } from './earthworks'
import type { Steps } from './steps'
import { guardRail, jersey, type RGB, type StructureSink } from './road-structures'
import { chamfered, face, shaft, strut, type P3 } from './bridge-sweep'

export interface MotorwayTags { highway?: string; link?: boolean; oneway?: boolean; reverse?: boolean; lit?: boolean; signed?: boolean; lanes?: number; turnLanes?: string; sidewalk?: boolean }

/** A point beside a road: where, which way is away from it, and the road's own level there. */
export interface RailPoint extends P2 { n: P2; e: number; g: number; s: number }

export interface MotorwayPlan {
  /** Cast barrier between two carriageways that touch, or nearly. */
  medians: RailPoint[][]
  /** Steel rails, facing the road. */
  rails: RailPoint[][]
  gantries: Array<{ at: P2; n: P2; e: number; g: number; leftM: number; rightM: number; panels: number }>
  /** `arms` of 2 stand between two carriageways and light both. */
  lamps: Array<{ at: P2; n: P2; e: number; g: number; arms: 1 | 2; raised: boolean }>
}

const STEP_M = 4
/** From the edge of the asphalt to the face of the rail, metres. */
const OFF_M = 0.45
/** A rail shorter than this protects nobody, metres. */
const LEAST_RUN_M = 14
/** Carriageways further apart than this each have a rail; nearer, they share a wall. */
const SHARED_M = 3.6
/** Between two decks a wall stands on the strip that closes the gap: no wider than this. */
const DECK_SHARED_M = 2.4
const LAMP_EVERY_M = 38
const LAMP_M = 11
const GANTRY_APART_M = 150
/** Higher over its ground than this a bank has a barrier of its own (road-structures), metres. */
const BANKED_M = 0.85

const hyp = Math.hypot
const fast = (t: MotorwayTags): boolean => t.highway === 'motorway' || (t.highway === 'trunk' && !t.sidewalk)

export function* planMotorwaySteps(ways: ReadonlyArray<EarthWay>, tags: (id: string) => MotorwayTags, near: (x: number, y: number) => Iterable<{ way: EarthWay; d: number; e: number; dx: number; dy: number }>, closed: (id: string, s: number) => boolean): Steps<MotorwayPlan> {
  const plan: MotorwayPlan = { medians: [], rails: [], gantries: [], lamps: [] }
  for (const w of ways) {
    const t = tags(w.id)
    if (!w.drawn || w.functional !== 'road' || w.structure === 'tunnel' || w.structure === 'covered' || w.points.length < 2 || !fast(t) || t.oneway === false) continue
    yield
    const total = w.stationM[w.stationM.length - 1], n = Math.max(1, Math.round(total / STEP_M)), deck = w.structure === 'bridge'
    let seg = 0
    const at = (s: number): RailPoint => {
      while (seg < w.points.length - 2 && w.stationM[seg + 1] < s) seg++
      while (seg > 0 && w.stationM[seg] > s) seg--
      const a = w.points[seg], b = w.points[seg + 1], f = Math.max(0, Math.min(1, (s - w.stationM[seg]) / (w.stationM[seg + 1] - w.stationM[seg] || 1))), l = hyp(b.x - a.x, b.y - a.y) || 1, mix = (p: number, q: number): number => p + (q - p) * f
      return { x: mix(a.x, b.x), y: mix(a.y, b.y), e: mix(w.elevationM[seg], w.elevationM[seg + 1]), g: mix(w.groundM[seg], w.groundM[seg + 1]), n: { x: -(b.y - a.y) / l, y: (b.x - a.x) / l }, s }
    }
    const shared: Array<{ s: number; k: 1 | -1 }> = []
    for (const k of [1, -1] as const) {
      let rail: RailPoint[] = [], wall: RailPoint[] = []
      const flush = (which: 'rail' | 'wall'): void => {
        const run = which === 'rail' ? rail : wall
        if (run.length > 1 && run[run.length - 1].s - run[0].s >= LEAST_RUN_M) (which === 'rail' ? plan.rails : plan.medians).push(run)
        if (which === 'rail') rail = []; else wall = []
      }
      for (let i = 0; i <= n; i++) {
        const c = at((total * i) / n), out = { x: c.n.x * k, y: c.n.y * k }, edge = { x: c.x + out.x * w.halfWidthM, y: c.y + out.y * w.halfWidthM }
        let blocked = closed(w.id, c.s), gap = Infinity, other: EarthWay | null = null
        for (const o of near(edge.x, edge.y)) {
          if (o.way === w || Math.abs(o.e - c.e) > 1.2 || o.way.structure === 'tunnel') continue
          const free = o.d - o.way.halfWidthM, to = tags(o.way.id)
          // Of two one-way roads side by side the one the other way is the other carriageway.
          const against = (o.dx * c.n.y - o.dy * c.n.x) * (to.reverse ? -1 : 1) * (t.reverse ? -1 : 1) < -0.8
          if (o.way.functional === 'road' && fast(to) && to.oneway !== false && against && !to.link === !t.link) { if (free < gap) { gap = free; other = o.way } } else if (free < OFF_M + 0.5) blocked = true
        }
        const mid = gap < (deck ? DECK_SHARED_M : SHARED_M) && gap > -1.2
        if (mid && !blocked && other && !closed(other.id, 0)) {
          if (i % Math.round(LAMP_EVERY_M / STEP_M) === 4 && w.id < other.id) shared.push({ s: c.s, k })
          if (w.id < other.id) wall.push({ ...c, x: edge.x + (out.x * gap) / 2, y: edge.y + (out.y * gap) / 2, n: out })
          else flush('wall')
        } else flush('wall')
        // On a deck or a bank the edge is somebody else's (deckBay, banks).
        const rise = Math.abs(c.e - c.g), room = !blocked && !mid && gap > SHARED_M - 1.4
        if (room && !deck && rise < BANKED_M && (!t.link || rise > 0.2)) rail.push({ ...c, x: edge.x + out.x * OFF_M, y: edge.y + out.y * OFF_M, n: out })
        else flush('rail')
      }
      flush('rail'); flush('wall')
    }
    if (t.lit) {
      const middle = shared.length * LAMP_EVERY_M > total * 0.5
      if (middle) for (const { s, k } of shared) { const c = at(s); if ([...near(c.x, c.y)].some((o) => o.e - c.e > 4 && o.e - c.e < LAMP_M + 1.5 && o.d < o.way.halfWidthM + w.halfWidthM + 3)) continue; plan.lamps.push({ at: { x: c.x + c.n.x * k * (w.halfWidthM + 0.4), y: c.y + c.n.y * k * (w.halfWidthM + 0.4) }, n: { x: c.n.x * k, y: c.n.y * k }, e: c.e, g: c.g, arms: 2, raised: deck }) }
      else if (!shared.length) for (let s = LAMP_EVERY_M * 0.4; s < total - 4; s += LAMP_EVERY_M) {
        // The outer side: the right, or the left where that is where the edge is.
        const c = at(s)
        for (const k of [-1, 1] as const) {
          const off = w.halfWidthM + (deck ? -0.18 : 1.1), p = { x: c.x + c.n.x * k * off, y: c.y + c.n.y * k * off }
          // Clear of the roads beside it and of the decks over it.
          if (closed(w.id, s) || [...near(p.x, p.y)].some((o) => o.way !== w && o.e - c.e > -6 && o.e - c.e < LAMP_M + 1.5 && o.d < o.way.halfWidthM + (o.e - c.e > 4 ? 3 : 0.6))) continue
          if (!plan.lamps.some((l) => hyp(l.at.x - p.x, l.at.y - p.y) < 17)) plan.lamps.push({ at: p, n: { x: c.n.x * k, y: c.n.y * k }, e: c.e, g: c.g, arms: 1, raised: deck })
          break
        }
      }
    }
    if ((t.signed || t.turnLanes) && !deck && total > 45) {
      for (const s of [Math.min(30, total * 0.4), total * 0.5, total * 0.7]) {
        const c = at(s), leg = (k: 1 | -1): number => w.halfWidthM + (Math.abs(c.e - c.g) > 0.3 ? 0.9 : 1.2)
        if (closed(w.id, s) || Math.abs(c.e - c.g) > BANKED_M) continue
        const free = ([1, -1] as const).every((k) => { const v = leg(k), p = { x: c.x + c.n.x * k * v, y: c.y + c.n.y * k * v }; return ![...near(p.x, p.y)].some((o) => o.way !== w && o.way.structure !== 'tunnel' && o.d < o.way.halfWidthM + 0.4) })
        // Nor under a bridge it would run into.
        const under = [...near(c.x, c.y)].some((o) => o.way !== w && o.e - c.e > 2 && o.d < o.way.halfWidthM + 6)
        if (!free || under || plan.gantries.some((q) => hyp(q.at.x - c.x, q.at.y - c.y) < GANTRY_APART_M && q.n.x * c.n.x + q.n.y * c.n.y > 0.6)) continue
        const k = t.reverse ? -1 : 1, lanes = Math.max(1, t.lanes ?? Math.round((w.halfWidthM * 2) / 3.5))
        plan.gantries.push({ at: { x: c.x, y: c.y }, n: { x: c.n.x * k, y: c.n.y * k }, e: c.e, g: c.g, leftM: leg(1), rightM: leg(-1), panels: Math.min(4, t.turnLanes ? t.turnLanes.split('|').length : lanes) })
        break
      }
    }
  }
  return plan
}

const GALVANISED: RGB = [0.58, 0.60, 0.61]
const PANEL_BACK: RGB = [0.42, 0.44, 0.45]
const WHITE: RGB = [0.86, 0.87, 0.88]
const BLUE: RGB = [0.055, 0.17, 0.42]
const GREEN: RGB = [0.03, 0.25, 0.14]

/**
 * The colour of motorway signs where this is: green in the Americas, Asia and
 * Oceania and in Italy and Switzerland, blue in the rest of Europe.
 */
export function motorwaySignColour(lat: number, lon: number): RGB {
  if (lon < -30 || lon > 60) return GREEN
  const swiss = lat > 45.8 && lat < 47.7 && lon > 6 && lon < 10.4, italy = lat > 36.5 && lat < 46.4 && lon > 7.6 && lon < 18.6 && !(lat > 42.5 && lon > 14)
  return swiss || italy ? GREEN : BLUE
}

/** Height under the signs of a gantry, metres. */
const SIGN_CLEAR_M = 5.5

/** Straight stretches in one piece: a barrier every 4 m was half of a motorway's triangles. */
function thin(run: RailPoint[], ends: number): RailPoint[] {
  const out = [run[0]], last = run[run.length - 1].s
  for (let i = 1, from = 0; i < run.length - 1; i++) {
    const a = run[from], b = run[i + 1]
    let off = b.s - a.s > 26 ? 1 : 0
    if (run[i].s - run[0].s < ends || last - run[i].s < ends) off = 1
    for (let k = from + 1; k <= i && off < 0.04; k++) {
      const p = run[k], t = (p.s - a.s) / (b.s - a.s)
      off = Math.max(off, hyp(p.x - a.x - (b.x - a.x) * t, p.y - a.y - (b.y - a.y) * t), Math.abs(p.e - a.e - (b.e - a.e) * t), Math.abs(p.g - a.g - (b.g - a.g) * t))
    }
    if (off >= 0.04) { out.push(run[i]); from = i }
  }
  out.push(run[run.length - 1])
  return out
}

export function appendMotorway(sink: StructureSink, plan: MotorwayPlan, liftM: number, sign: RGB): void {
  const f = sink.frame, m = f.mToN
  const z = (p: { x: number; y: number; e: number; g: number }): number => f.roadZ(p.e, p.g, p.x, p.y) + (Math.abs(p.e - p.g) > 0.3 ? liftM : liftM * 0.4) * m
  for (const run of plan.medians.map((r) => thin(r, 0))) for (let i = 1; i < run.length; i++) {
    const a = run[i - 1], b = run[i]
    jersey(sink, a, b, z(a) - 0.06 * m, z(b) - 0.06 * m, a.n, true)
  }
  for (const run of plan.rails.map((r) => thin(r, 8))) {
    const from = run[0].s, to = run[run.length - 1].s
    // Its ends go down into the ground, so that nobody runs onto a spear.
    const sunk = (s: number): number => 0.72 * Math.max(0, 1 - Math.min(s - from, to - s) / 7) * m
    for (let i = 1; i < run.length; i++) { const a = run[i - 1], b = run[i]; guardRail(sink, a, b, z(a) - sunk(a.s), z(b) - sunk(b.s), a.n, a.s) }
  }
  for (const g of plan.gantries) {
    const base = z({ ...g.at, e: g.e, g: g.g }) / m, dir = { x: g.n.y, y: -g.n.x }, W = g.leftM + g.rightM
    const at = (v: number, k: number, h: number): P3 => ({ x: g.at.x + g.n.x * v + dir.x * k, y: g.at.y + g.n.y * v + dir.y * k, z: base + h })
    const lo = SIGN_CLEAR_M + 0.5, hi = lo + 1.15
    for (const v of [g.leftM, -g.rightM]) {
      shaft(sink, at(v, 0, 0), g.n, chamfered(0.9, 0.9, 0.1), base - 0.6, base + 0.25, [0.66, 0.65, 0.62], { top: true })
      strut(sink, at(v, 0, 0), at(v, 0, hi + 0.15), 0.34, 0.34, GALVANISED)
    }
    for (const h of [lo, hi]) for (const k of [-0.32, 0.32]) strut(sink, at(g.leftM, k, h), at(-g.rightM, k, h), 0.13, 0.13, GALVANISED)
    const bays = Math.max(4, Math.round(W / 1.7))
    for (let i = 0; i < bays; i++) for (const k of [-0.32, 0.32]) {
      const a = g.leftM - (W * i) / bays, b = g.leftM - (W * (i + 1)) / bays
      strut(sink, at(a, k, i % 2 ? hi : lo), at(b, k, i % 2 ? lo : hi), 0.07, 0.07, GALVANISED)
    }
    // Blank panels, facing whoever comes.
    const w = Math.min(4.4, (W - 2.2) / g.panels - 0.35), tall = Math.min(2.7, w * 0.72)
    for (let i = 0; i < g.panels; i++) {
      const v = g.leftM - 1.1 - ((W - 2.2) * (i + 0.5)) / g.panels, k = -0.46, h0 = SIGN_CLEAR_M, box = (e: number, d: number, back: number, c: RGB, n: 1 | -1): void =>
        face(sink, [at(v + w / 2 - e, k + back, h0 + e), at(v - w / 2 + e, k + back, h0 + e), at(v - w / 2 + e, k + back, h0 + d - e), at(v + w / 2 - e, k + back, h0 + d - e)], [dir.x * n, dir.y * n, 0], c)
      box(0, tall, 0, WHITE, -1); box(0.09, tall, -0.012, sign, -1); box(0, tall, 0.05, PANEL_BACK, 1)
    }
  }
  for (const l of plan.lamps) {
    const base = z({ ...l.at, e: l.e, g: l.g }) / m, at = (v: number, h: number): P3 => ({ x: l.at.x + l.n.x * v, y: l.at.y + l.n.y * v, z: base + h })
    shaft(sink, l.at, l.n, chamfered(0.24, 0.24, 0.07), base - 0.5, base + LAMP_M, GALVANISED, { head: chamfered(0.12, 0.12, 0.035) })
    for (const k of l.arms === 2 ? [1, -1] : [-1]) {
      strut(sink, at(0, LAMP_M - 0.1), at(2 * k, LAMP_M + 0.35), 0.08, 0.08, GALVANISED)
      strut(sink, at(1.7 * k, LAMP_M + 0.33), at(2.6 * k, LAMP_M + 0.42), 0.3, 0.1, GALVANISED)
    }
  }
}
