// ─── paint-plan ───────────────────────────────────────────────────────────────
// Where each street's paint ends, and what holds traffic there.
//
// A junction in OSM is rarely one node. An avenue with two carriageways and a
// side lane is six of them, joined by links a few metres long, and painting each
// link as if it were a street is what filled junctions with arrows and stop
// lines. Here a road goes on through a node where only lesser roads touch it,
// paint stays off ground another road uses, and a link too short to queue on
// gets none.
//
// PURE: metres in a local frame.

import type { CrossingAxis } from './street-kerbs'
import type { Hold, Owns } from './road-paint'

type P2 = { x: number; y: number }

export interface PlanSpan {
  id: string
  sourceId: string
  centre: ReadonlyArray<P2>
  halfWidths: ReadonlyArray<number>
  trimStart: number
  trimEnd: number
  /** OSM `highway` without `_link`, and whether it is one. */
  highway: string
  link: boolean
  roundabout: boolean
  /** What carries it. Roads on different levels do not share asphalt. */
  level: string
  /** How far off the ground it is at a point, metres; on it where absent. */
  riseM?: (x: number, y: number) => number
}

/** Something mapped on the road that stops traffic. */
export interface HoldPoint { at: P2; hold: Hold; direction?: 'forward' | 'backward' | 'both' }

export interface PaintEnd { junction: boolean; hold?: Hold; back: number }

export interface PaintPlan {
  ends(span: PlanSpan): { start: PaintEnd; end: PaintEnd } | null
  owns(span: PlanSpan): Owns
}

/** Nodes this close are the same one, metres. */
const SNAP_M = 0.4
/** Two arms this straight (cosine, 25°) are one road going on. */
const ONWARD_COS = 0.906
/** A road this many tiers below does not interrupt the one it joins. */
const LESSER = 2
/** A stop line mapped further from the junction than this is another one's. */
const HOLD_REACH_M = 32
/** A crossing this close to the junction is part of it: traffic waits behind it. */
const CROSSING_REACH_M = 14
const CROSSING_GAP_M = 1
/** Fewer metres than this between two junctions is no place to queue. */
const MIN_FREE_M = 12
const CELL_M = 14

const TIER: Record<string, number> = {
  motorway: 7, trunk: 6, primary: 5, secondary: 4, tertiary: 3,
  unclassified: 2, residential: 2, living_street: 1, service: 0,
}

/** A slip road is not the avenue it leaves, whatever its name says. */
export const tierOf = (s: Pick<PlanSpan, 'highway' | 'link'>): number =>
  Math.max(0, (TIER[s.highway] ?? 1) - (s.link ? LESSER : 0))

/** Closer in level than this, two roads are one asphalt, metres. */
const LEVEL_M = 1

/**
 * Do two roads share asphalt at a point? By level, not by tag: a slip road tagged
 * as a street and the viaduct it leaves are one deck where they part.
 */
const together = (a: PlanSpan, b: PlanSpan, x: number, y: number): boolean => a.level === b.level
  && (!a.riseM && !b.riseM || Math.abs((a.riseM?.(x, y) ?? 0) - (b.riseM?.(x, y) ?? 0)) < LEVEL_M)

interface Arm { span: PlanSpan; atStart: boolean; at: P2; dir: P2 }

export function paintPlan(
  spans: ReadonlyArray<PlanSpan>, holds: ReadonlyArray<HoldPoint>, crossings: ReadonlyArray<CrossingAxis>,
): PaintPlan {
  // ── nodes ──
  const nodes = new Map<string, Arm[]>()
  const key = (x: number, y: number): string => `${x}:${y}`
  const around = <T>(map: Map<string, T[]>, p: P2, cell: number): T[] => {
    const out: T[] = []
    const i = Math.round(p.x / cell), j = Math.round(p.y / cell)
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) out.push(...(map.get(key(i + dx, j + dy)) ?? []))
    return out
  }
  const put = <T>(map: Map<string, T[]>, p: P2, cell: number, v: T): void => {
    const k = key(Math.round(p.x / cell), Math.round(p.y / cell)), list = map.get(k)
    if (list) list.push(v)
    else map.set(k, [v])
  }
  const arms = new Map<string, [Arm, Arm]>()
  for (const span of spans) {
    const c = span.centre, n = c.length
    if (n < 2) continue
    const arm = (atStart: boolean): Arm => {
      const a = atStart ? c[0] : c[n - 1], b = atStart ? c[1] : c[n - 2]
      const l = Math.hypot(b.x - a.x, b.y - a.y) || 1
      return { span, atStart, at: a, dir: { x: (b.x - a.x) / l, y: (b.y - a.y) / l } }
    }
    const pair: [Arm, Arm] = [arm(true), arm(false)]
    arms.set(span.id, pair)
    for (const a of pair) put(nodes, a.at, SNAP_M, a)
  }
  const meeting = (arm: Arm): Arm[] => around(nodes, arm.at, SNAP_M)
    .filter((o) => (o.span.id !== arm.span.id || o.atStart !== arm.atStart) && together(o.span, arm.span, arm.at.x, arm.at.y)
      && Math.hypot(o.at.x - arm.at.x, o.at.y - arm.at.y) <= SNAP_M)
  /** The road this one goes on as, past the node. */
  const onward = (arm: Arm, others: ReadonlyArray<Arm>): Arm | undefined => {
    if (others.length === 1) return others[0]
    let best: Arm | undefined, straight = ONWARD_COS
    for (const o of others) {
      const cos = -(o.dir.x * arm.dir.x + o.dir.y * arm.dir.y)
      if (arm.span.roundabout !== o.span.roundabout) continue
      // Round a ring the way on is the ring, however tight it turns.
      if (arm.span.roundabout ? cos > 0 && (!best || cos > straight) : cos > straight) { best = o; straight = cos }
    }
    return best
  }
  const lesser = (self: PlanSpan, other: PlanSpan): boolean => (self.roundabout
    ? !other.roundabout : !other.roundabout && tierOf(other) <= tierOf(self) - LESSER)

  // ── what traffic meets, on the span itself ──
  const holdGrid = new Map<string, HoldPoint[]>()
  for (const h of holds) put(holdGrid, h.at, CELL_M, h)
  const crossGrid = new Map<string, CrossingAxis[]>()
  for (const c of crossings) {
    const n = Math.max(1, Math.ceil(Math.hypot(c.b.x - c.a.x, c.b.y - c.a.y) / CELL_M))
    for (let i = 0; i <= n; i++) put(crossGrid, { x: c.a.x + ((c.b.x - c.a.x) * i) / n, y: c.a.y + ((c.b.y - c.a.y) * i) / n }, CELL_M, c)
  }
  const lengthOf = (c: ReadonlyArray<P2>): number => {
    let l = 0
    for (let i = 1; i < c.length; i++) l += Math.hypot(c[i].x - c[i - 1].x, c[i].y - c[i - 1].y)
    return l
  }

  const endOf = (arm: Arm, total: number): PaintEnd => {
    const { span, atStart } = arm
    const others = meeting(arm)
    const trim = atStart ? span.trimStart : span.trimEnd
    if (others.length === 0) return { junction: false, back: 0 }
    const line = atStart ? span.centre : [...span.centre].reverse()

    let hold: Hold | undefined, back = trim, mapped = 0
    const nodeSignal = around(holdGrid, arm.at, CELL_M).some((h) => Math.hypot(h.at.x - arm.at.x, h.at.y - arm.at.y) < 2.5)
    let walked = 0
    for (let i = 0; i < line.length - 1 && walked < HOLD_REACH_M; i++) {
      const a = line[i], b = line[i + 1], len = Math.hypot(b.x - a.x, b.y - a.y)
      if (len < 1e-6) continue
      const reach = Math.min(len, HOLD_REACH_M - walked)
      for (let s = 0; s <= reach + CELL_M; s += CELL_M) {
        const p = { x: a.x + ((b.x - a.x) * Math.min(s, reach)) / len, y: a.y + ((b.y - a.y) * Math.min(s, reach)) / len }
        for (const h of around(holdGrid, p, CELL_M)) {
          const u = ((h.at.x - a.x) * (b.x - a.x) + (h.at.y - a.y) * (b.y - a.y)) / len
          const off = Math.abs((h.at.x - a.x) * (b.y - a.y) - (h.at.y - a.y) * (b.x - a.x)) / len
          if (u < -0.5 || u > reach || off > 1.2) continue
          // Said to face the other way, it is not this end's.
          if ((h.direction === 'forward' && atStart) || (h.direction === 'backward' && !atStart)) continue
          const d = walked + u
          if (d > total / 2 && total > 2 * MIN_FREE_M) continue
          if (hold !== 'stop') hold = h.hold
          mapped = Math.max(mapped, d)
        }
        for (const c of around(crossGrid, p, CELL_M)) {
          const at = crossAt(a, b, c)
          if (at === null) continue
          const d = walked + at * len
          if (d < trim + CROSSING_REACH_M && d < total * 0.6) back = Math.max(back, d + c.half + CROSSING_GAP_M)
        }
        if (s >= reach) break
      }
      walked += len
    }
    // The surveyed place wins where it is further back than the geometry says.
    back = Math.max(back, Math.min(mapped, trim + CROSSING_REACH_M))

    const on = onward(arm, others)
    // A lesser road that only ends here does not cut it; one that crosses does.
    const cross = others.filter((o) => o !== on)
    const through = on !== undefined && cross.every((o) => lesser(span, o.span))
      && (span.roundabout || cross.filter((o) => tierOf(o.span) > 0).length < 2)
    if (through && !(nodeSignal || hold)) return { junction: false, back: 0 }
    if (through && others.length === 1) return { junction: false, back: 0 }
    // Whoever enters a roundabout gives way: that is what the tag means.
    if (!hold && !span.roundabout && others.some((o) => o.span.roundabout)) hold = 'yield'
    return { junction: true, hold, back }
  }

  // ── whose ground ──
  interface Seg { span: PlanSpan; a: P2; b: P2; ha: number; hb: number }
  const segs = new Map<string, Seg[]>()
  for (const span of spans) {
    for (let i = 0; i < span.centre.length - 1; i++) {
      const a = span.centre[i], b = span.centre[i + 1]
      const s: Seg = { span, a, b, ha: span.halfWidths[i], hb: span.halfWidths[i + 1] }
      const r = Math.max(s.ha, s.hb), len = Math.hypot(b.x - a.x, b.y - a.y)
      const n = Math.max(1, Math.ceil(len / (CELL_M / 2))), m = Math.ceil(r / (CELL_M / 2))
      const seen = new Set<string>()
      const nx = -(b.y - a.y) / (len || 1), ny = (b.x - a.x) / (len || 1)
      for (let k = 0; k <= n; k++) for (let j = -m; j <= m; j++) {
        const x = a.x + ((b.x - a.x) * k) / n + (nx * r * j) / m, y = a.y + ((b.y - a.y) * k) / n + (ny * r * j) / m
        const id = key(Math.round(x / CELL_M), Math.round(y / CELL_M))
        if (seen.has(id)) continue
        seen.add(id)
        const list = segs.get(id)
        if (list) list.push(s)
        else segs.set(id, [s])
      }
    }
  }
  const within = (s: Seg, x: number, y: number): boolean => {
    const dx = s.b.x - s.a.x, dy = s.b.y - s.a.y, l2 = dx * dx + dy * dy
    if (l2 < 1e-9) return false
    const t = ((x - s.a.x) * dx + (y - s.a.y) * dy) / l2
    if (t < 0 || t > 1) return false
    return Math.abs((x - s.a.x) * dy - (y - s.a.y) * dx) < (s.ha + (s.hb - s.ha) * t - 0.05) * Math.sqrt(l2)
  }

  return {
    ends(span) {
      const pair = arms.get(span.id)
      if (!pair) return null
      const total = lengthOf(span.centre)
      const start = endOf(pair[0], total), end = endOf(pair[1], total)
      const free = total - (start.junction ? start.back : 0) - (end.junction ? end.back : 0)
      if (free < (start.junction && end.junction ? MIN_FREE_M : 3)) return null
      return { start, end }
    },
    owns(span) {
      const pair = arms.get(span.id)
      const mine = new Set([span.id])
      for (const arm of pair ?? []) {
        const on = onward(arm, meeting(arm))
        if (on) mine.add(on.span.id)
      }
      return (x, y) => {
        // Half a stripe either way is still the crossing.
        for (const c of around(crossGrid, { x, y }, CELL_M)) {
          const dx = c.b.x - c.a.x, dy = c.b.y - c.a.y, l = Math.hypot(dx, dy) || 1
          const t = ((x - c.a.x) * dx + (y - c.a.y) * dy) / l
          if (t > -1 && t < l + 1 && Math.abs((x - c.a.x) * dy - (y - c.a.y) * dx) / l < c.half + 0.5) return false
        }
        for (const s of segs.get(key(Math.round(x / CELL_M), Math.round(y / CELL_M))) ?? []) {
          if (mine.has(s.span.id) || s.span.level !== span.level || lesser(span, s.span)) continue
          if (within(s, x, y) && together(span, s.span, x, y)) return false
        }
        return true
      }
    },
  }
}

/** Where a crossing's line, a little lengthened, cuts a piece of road; a fraction of it. */
function crossAt(a: P2, b: P2, c: CrossingAxis): number | null {
  const l = Math.hypot(c.b.x - c.a.x, c.b.y - c.a.y) || 1
  const ex = ((c.b.x - c.a.x) / l) * 1.5, ey = ((c.b.y - c.a.y) / l) * 1.5
  const p = { x: c.a.x - ex, y: c.a.y - ey }, q = { x: c.b.x + ex, y: c.b.y + ey }
  const rx = b.x - a.x, ry = b.y - a.y, sx = q.x - p.x, sy = q.y - p.y
  const den = rx * sy - ry * sx
  // Along the road is not across it.
  if (Math.abs(den) < 0.35 * Math.hypot(rx, ry) * Math.hypot(sx, sy)) return null
  const t = ((p.x - a.x) * sy - (p.y - a.y) * sx) / den, u = ((p.x - a.x) * ry - (p.y - a.y) * rx) / den
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? t : null
}
