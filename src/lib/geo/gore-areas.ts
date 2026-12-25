// ─── gore-areas ───────────────────────────────────────────────────────────────
// The striped wedge where a slip road leaves a fast road, or joins it.
//
// Two carriageways that part at a few degrees leave a sliver between them that
// is asphalt on the ground: too narrow for a kerb, not to be driven on, painted
// with chevrons. OSM maps neither the sliver nor its paint (`cebreado` is what
// such a place has by regulation), so both are estimated from the two edges: it
// starts where they come apart and ends where there is room for something else.
//
// PURE: metres in a local frame.

type P2 = { x: number; y: number }

export interface GoreArm {
  /** The centreline, starting AT the node. */
  line: ReadonlyArray<P2>
  halfWidths: ReadonlyArray<number>
}

export interface Gore {
  /** The sliver, as asphalt. */
  outline: P2[]
  chevrons: P2[][]
}

/** Arms further apart than this (cosine, 28°) part at a corner, not a tangent. */
const TANGENT_COS = 0.883
/** Past this gap it is a verge or an island. */
const WIDE_M = 3.4
/** A gap that never reaches this is two lanes side by side. */
const LEAST_M = 1.4
const REACH_M = 90
const STEP_M = 2
/** Chevrons: spacing and stroke along the road, and the gap they start at. */
const PITCH_M = 2.6
const STROKE_M = 0.6
const PAINT_FROM_M = 0.55
const INSET_M = 0.22

interface Walk { p: P2; half: number }

function walk(arm: GoreArm, s: number): Walk | null {
  let left = s
  for (let i = 0; i < arm.line.length - 1; i++) {
    const a = arm.line[i], b = arm.line[i + 1], len = Math.hypot(b.x - a.x, b.y - a.y)
    if (left <= len && len > 0) {
      const t = left / len
      return {
        p: { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t },
        half: arm.halfWidths[i] + (arm.halfWidths[i + 1] - arm.halfWidths[i]) * t,
      }
    }
    left -= len
  }
  return null
}

/** The nearest point of an arm's line, and its half width there. */
function nearest(arm: GoreArm, q: P2): Walk & { inside: boolean } {
  let best: Walk & { inside: boolean } = { p: arm.line[0], half: arm.halfWidths[0], inside: false }, d = Infinity
  for (let i = 0; i < arm.line.length - 1; i++) {
    const a = arm.line[i], b = arm.line[i + 1], dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy
    if (l2 === 0) continue
    const raw = ((q.x - a.x) * dx + (q.y - a.y) * dy) / l2, t = Math.max(0, Math.min(1, raw))
    const p = { x: a.x + dx * t, y: a.y + dy * t }, e = Math.hypot(q.x - p.x, q.y - p.y)
    if (e < d) {
      d = e
      best = {
        p, half: arm.halfWidths[i] + (arm.halfWidths[i + 1] - arm.halfWidths[i]) * t,
        inside: !(raw > 1 && i === arm.line.length - 2),
      }
    }
  }
  return best
}

export function goreBetween(slip: GoreArm, main: GoreArm): Gore | null {
  const s = walk(slip, 12), m = walk(main, 12), o = slip.line[0]
  if (!s || !m) return null
  const a = { x: s.p.x - o.x, y: s.p.y - o.y }, b = { x: m.p.x - o.x, y: m.p.y - o.y }
  if ((a.x * b.x + a.y * b.y) / ((Math.hypot(a.x, a.y) * Math.hypot(b.x, b.y)) || 1) < TANGENT_COS) return null

  const near: P2[] = [], far: P2[] = [], gap: number[] = []
  let open = false
  for (let at = 0; at <= REACH_M; at += STEP_M) {
    const w = walk(slip, at)
    if (!w) break
    const n = nearest(main, w.p)
    if (!n.inside) break
    const dx = w.p.x - n.p.x, dy = w.p.y - n.p.y, d = Math.hypot(dx, dy)
    const g = d - w.half - n.half
    if (g < 0.02 || d < 1e-6) { if (open) return null; continue }
    open = true
    if (g > WIDE_M) break
    near.push({ x: w.p.x - (dx / d) * w.half, y: w.p.y - (dy / d) * w.half })
    far.push({ x: n.p.x + (dx / d) * n.half, y: n.p.y + (dy / d) * n.half })
    gap.push(g)
  }
  if (gap.length < 3 || Math.max(...gap) < LEAST_M) return null

  const chevrons: P2[][] = []
  const station = (u: number): { a: P2; b: P2; g: number } => {
    const i = Math.min(gap.length - 2, Math.floor(u / STEP_M)), t = u / STEP_M - i
    const mix = (p: P2, q: P2): P2 => ({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t })
    return { a: mix(near[i], near[i + 1]), b: mix(far[i], far[i + 1]), g: gap[i] + (gap[i + 1] - gap[i]) * t }
  }
  const total = (gap.length - 1) * STEP_M
  for (let u = 0; u < total; u += PITCH_M) {
    const tip = station(u)
    if (tip.g < PAINT_FROM_M) continue
    // The arms fall back from the tip, away from the nose.
    const back = Math.min(1.6, tip.g * 0.6)
    if (u + back + STROKE_M > total) break
    const arms = station(u + back), tip2 = station(u + STROKE_M), arms2 = station(u + back + STROKE_M)
    const mid = (q: { a: P2; b: P2 }): P2 => ({ x: (q.a.x + q.b.x) / 2, y: (q.a.y + q.b.y) / 2 })
    for (const side of ['a', 'b'] as const) {
      const pull = (q: { a: P2; b: P2; g: number }): P2 => {
        const e = q[side], c = mid(q), k = Math.min(0.5, INSET_M / (q.g / 2))
        return { x: e.x + (c.x - e.x) * k, y: e.y + (c.y - e.y) * k }
      }
      chevrons.push([mid(tip), pull(arms), pull(arms2), mid(tip2)])
    }
  }
  return { outline: [...near, ...far.reverse()], chevrons }
}

export interface FoundGore extends Gore {
  /** The lanes beside the road the slip joins or leaves, until they have narrowed to nothing. */
  lanes: LaneStrip[]
  /** The two roads it lies between, by their place in the list they came in. */
  roads: [number, number]
}

export interface LaneStrip {
  ring: P2[]
  /** Its side on the road's own line, a point a step, and the road under the step from each. */
  on: P2[]
  roads: number[]
}

/** Metres along for each one across where a slip road's lane runs out. */
const LANE_SLOPE = 11
const LANE_MAX_M = 120
const LANE_STEP_M = 4

/**
 * A slip road is mapped into the middle of the road it joins, and drawn so its
 * outer edge cut across that road's lane. What is built is a lane alongside: the
 * edge goes on as it was at the nose and comes in over a long taper, past the
 * node. `on` is the road past the node, both arms starting there.
 */
export function laneBeside(slip: GoreArm, main: GoreArm, on: GoreArm): Omit<LaneStrip, 'roads'> & { split: number } | null {
  // Back along the slip to where the two are side by side.
  let from = -1, side = 0, wide = 0
  for (let s = STEP_M; s <= REACH_M; s += STEP_M) {
    const w = walk(slip, s)
    if (!w) return null
    const n = nearest(main, w.p), dx = w.p.x - n.p.x, dy = w.p.y - n.p.y, d = Math.hypot(dx, dy)
    if (!n.inside) return null
    if (d < w.half + n.half) continue
    const a = walk(main, Math.max(0, s - 1)), b = walk(main, s + 1)
    if (!a || !b) return null
    side = Math.sign((b.p.x - a.p.x) * dy - (b.p.y - a.p.y) * dx)
    from = s; wide = d + w.half
    break
  }
  if (from < 0) return null
  let room = 0
  for (let i = 1; i < on.line.length; i++) room += Math.hypot(on.line[i].x - on.line[i - 1].x, on.line[i].y - on.line[i - 1].y)
  const past = walk(on, Math.min(room * 0.9, 30))
  if (!past) return null
  const drop = wide - past.half, long = Math.min(LANE_MAX_M, drop * LANE_SLOPE, from + room * 0.95)
  // A road that takes the lane on as one of its own has nothing to lose.
  if (drop < 0.6 || long < drop * 5) return null
  const line: P2[] = [], edge: P2[] = []
  let split = 0
  for (let s = 0; s <= long + 1e-6; s += Math.min(LANE_STEP_M, Math.max(long - s, 1e-3))) {
    const back = from - s, arm = back >= 0 ? main : on, u = Math.abs(back)
    const w = walk(arm, u), a = walk(arm, Math.max(0, u - 1)), b = walk(arm, u + 1) ?? w
    if (!w || !a || !b) break
    if (back >= 0) split = line.length
    const l = Math.hypot(b.p.x - a.p.x, b.p.y - a.p.y) || 1, turn = back >= 0 ? side : -side
    const nx = (-(b.p.y - a.p.y) / l) * turn, ny = ((b.p.x - a.p.x) / l) * turn, t = s / long
    const h = Math.max(w.half, w.half + (wide - w.half) * (1 - t))
    line.push(w.p)
    edge.push({ x: w.p.x + nx * h, y: w.p.y + ny * h })
  }
  // It starts on the slip's own outer edge, a little way back, so the two make one line.
  const o = walk(slip, from + 3), q = walk(slip, from + 1)
  if (o && q && edge.length) {
    const dx = o.p.x - q.p.x, dy = o.p.y - q.p.y, l = Math.hypot(dx, dy) || 1
    edge[0] = { x: o.p.x - (dy / l) * side * o.half, y: o.p.y + (dx / l) * side * o.half }
  }
  return line.length > 2 ? { ring: [...line, ...edge.reverse()], on: line, split } : null
}

/** Which way an arm goes, taken over a stretch and not from its first yard. */
const heading = (a: GoreArm): P2 => {
  const o = a.line[0], q = walk(a, 45)?.p ?? a.line[a.line.length - 1], l = Math.hypot(q.x - o.x, q.y - o.y) || 1
  return { x: (q.x - o.x) / l, y: (q.y - o.y) / l }
}

export interface GoreRoad {
  centre: ReadonlyArray<P2>
  halfWidths: ReadonlyArray<number>
  /** `*_link`. One of the two has to be: two streets at a fork have an island. */
  link: boolean
  /** A motorway: where two of them part there is a gore too. */
  fast?: boolean
}

const SNAP_M = 0.4

/** Every gore among the fast roads on the ground. */
export function findGores(roads: ReadonlyArray<GoreRoad>): FoundGore[] {
  interface Arm { road: GoreRoad; atStart: boolean; at: P2 }
  const nodes = new Map<string, Arm[]>()
  const cell = (v: number): number => Math.round(v / SNAP_M)
  for (const road of roads) {
    for (const atStart of [true, false]) {
      const at = atStart ? road.centre[0] : road.centre[road.centre.length - 1]
      const k = `${cell(at.x)}:${cell(at.y)}`, list = nodes.get(k)
      if (list) list.push({ road, atStart, at })
      else nodes.set(k, [{ road, atStart, at }])
    }
  }
  const at = (p: P2): Arm[] => {
    const out: Arm[] = []
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      for (const a of nodes.get(`${cell(p.x) + i}:${cell(p.y) + j}`) ?? []) {
        if (Math.hypot(a.at.x - p.x, a.at.y - p.y) <= SNAP_M) out.push(a)
      }
    }
    return out
  }
  const away = (a: Arm): P2 => {
    const c = a.road.centre, n = c.length
    const p = a.atStart ? c[0] : c[n - 1], q = a.atStart ? c[1] : c[n - 2], l = Math.hypot(q.x - p.x, q.y - p.y) || 1
    return { x: (q.x - p.x) / l, y: (q.y - p.y) / l }
  }
  /** The road from this end on, through the nodes that only cut it in two. */
  const follow = (first: Arm): GoreArm => {
    const line: P2[] = [], halfWidths: number[] = []
    let arm: Arm | undefined = first, run = 0
    for (let hops = 0; arm && hops < 6 && run < REACH_M; hops++) {
      const c: ReadonlyArray<P2> = arm.atStart ? arm.road.centre : [...arm.road.centre].reverse()
      const w: ReadonlyArray<number> = arm.atStart ? arm.road.halfWidths : [...arm.road.halfWidths].reverse()
      c.forEach((p, i) => {
        if (line.length && i === 0) return
        if (line.length) run += Math.hypot(p.x - line[line.length - 1].x, p.y - line[line.length - 1].y)
        line.push(p); halfWidths.push(w[i])
      })
      const from: GoreRoad = arm.road
      const next: Arm[] = at(c[c.length - 1]).filter((o) => o.road !== from)
      arm = next.length === 1 ? next[0] : undefined
    }
    return { line, halfWidths }
  }
  const out: FoundGore[] = []
  for (const list of nodes.values()) {
    const arms = at(list[0].at)
    if (arms.length < 3 || arms[0] !== list[0]) continue
    for (let i = 0; i < arms.length; i++) for (let j = i + 1; j < arms.length; j++) {
      const p = arms[i], q = arms[j]
      if (p.road === q.road || (!p.road.link && !q.road.link && !(p.road.fast && q.road.fast))) continue
      const u = away(p), v = away(q)
      // Cheap first: most pairs at a node leave in different directions.
      if (u.x * v.x + u.y * v.y < 0.6) continue
      // Of two of a kind the slip is the one that turns off: judged a way along,
      // since at the node itself both leave as the road they come from.
      const others = arms.filter((o) => o !== p && o !== q).map((o) => heading(follow(o)))
      const straight = (a: Arm): number => { const d = heading(follow(a)); return Math.max(-1, ...others.map((e) => -(d.x * e.x + d.y * e.y))) }
      const [slip, main] = p.road.link !== q.road.link ? (p.road.link ? [p, q] : [q, p]) : straight(p) < straight(q) ? [p, q] : [q, p]
      const sa = follow(slip), ma = follow(main), gore = goreBetween(sa, ma)
      if (!gore) continue
      const w = away(main), next = arms.filter((o) => o !== p && o !== q).filter((o) => { const d = away(o); return -(d.x * w.x + d.y * w.y) > 0.9 })
      const at = (a: Arm): number => roads.indexOf(a.road), lanes: LaneStrip[] = []
      // Two of a kind part evenly: the road widens on both its sides.
      if (next.length === 1) for (const [x, y, side] of p.road.link === q.road.link ? [[sa, ma, main], [ma, sa, slip]] as const : [[sa, ma, main]] as const) {
        const lane = laneBeside(x, y, follow(next[0]))
        if (lane) lanes.push({ ring: lane.ring, on: lane.on, roads: lane.on.map((_, k) => (k < lane.split ? at(side) : at(next[0]))) })
      }
      out.push({ ...gore, roads: [at(p), at(q)], lanes })
    }
  }
  return out
}

// ── Where a street loses lanes ───────────────────────────────────────────────

/** Two ways this straight (cosine, 32°) are one street going on. */
const ONWARD_COS = 0.848
/** A smaller step in the kerb is smoothed with the rest of the outline. */
const DROP_M = 0.5
/** Metres along the street for each one across, and the most it takes. */
const TAPER_SLOPE = 3.5
const TAPER_MAX_M = 18
/** The same where traffic is fast. */
const FAST_TAPER_SLOPE = 12
const FAST_TAPER_MAX_M = 60

export interface LaneDrop {
  ring: P2[]
  /** The street it lies on, by its place in the list, and the points of it on that street's line. */
  span: number
  on: P2[]
}

/**
 * OSM changes the number of lanes AT a node, so a street of five lanes met one
 * of two with its kerb jumping four metres sideways. On the ground the edge
 * comes in over some length: the wedge that does it, as asphalt, on each side
 * where the narrower street is the outermost one going on.
 */
export function laneDropTapers(spans: ReadonlyArray<{ centre: ReadonlyArray<P2>; halfWidths: ReadonlyArray<number>; fast?: boolean }>): LaneDrop[] {
  const nodes = new Map<string, { at: P2; arms: Array<GoreArm & { fast?: boolean; span: number }> }>()
  for (const [span, s] of spans.entries()) {
    if (s.centre.length < 2) continue
    for (const back of [false, true]) {
      const line = back ? [...s.centre].reverse() : s.centre, halfWidths = back ? [...s.halfWidths].reverse() : s.halfWidths
      const k = `${Math.round(line[0].x * 5)}:${Math.round(line[0].y * 5)}`, node = nodes.get(k)
      if (node) node.arms.push({ line, halfWidths, fast: s.fast, span })
      else nodes.set(k, { at: line[0], arms: [{ line, halfWidths, fast: s.fast, span }] })
    }
  }
  const out: LaneDrop[] = []
  for (const { at, arms } of nodes.values()) {
    if (arms.length < 2) continue
    const wide = arms.reduce((a, b) => (b.halfWidths[0] > a.halfWidths[0] ? b : a))
    const dir = (a: GoreArm): P2 => {
      const l = Math.hypot(a.line[1].x - at.x, a.line[1].y - at.y) || 1
      return { x: (a.line[1].x - at.x) / l, y: (a.line[1].y - at.y) / l }
    }
    const w = dir(wide), on = arms.filter((a) => a !== wide)
      .map((a) => ({ a, d: dir(a) })).filter(({ d }) => -(d.x * w.x + d.y * w.y) > ONWARD_COS)
    if (on.length === 0 || on.length > 2) continue
    const across = (d: P2): number => -w.x * d.y + w.y * d.x
    for (const side of [1, -1]) {
      // Something else leaving on that side is a corner, and has its own kerb.
      if (arms.some((a) => a !== wide && !on.some((o) => o.a === a) && across(dir(a)) * side > 0)) continue
      // Left of the way ahead is +1: the outermost branch turns most to it.
      const { a } = on.reduce((p, q) => (across(q.d) * side > across(p.d) * side ? q : p))
      const drop = wide.halfWidths[0] - a.halfWidths[0]
      if (drop < DROP_M) continue
      let total = 0
      for (let i = 1; i < a.line.length; i++) total += Math.hypot(a.line[i].x - a.line[i - 1].x, a.line[i].y - a.line[i - 1].y)
      const long = Math.min(a.fast ? FAST_TAPER_MAX_M : TAPER_MAX_M, drop * (a.fast ? FAST_TAPER_SLOPE : TAPER_SLOPE), total * 0.8)
      if (long < 2) continue
      const near: P2[] = [], far: P2[] = [], n = Math.max(2, Math.ceil(long / 2))
      for (let i = 0; i <= n; i++) {
        const s = (long * i) / n, p = walk(a, s), q = walk(a, Math.min(total * 0.99, s + 0.5)), o = walk(a, Math.max(0, Math.min(total * 0.99, s + 0.5) - 1))
        if (!p || !q || !o) break
        const l = Math.hypot(q.p.x - o.p.x, q.p.y - o.p.y) || 1, nx = (-(q.p.y - o.p.y) / l) * side, ny = ((q.p.x - o.p.x) / l) * side
        // Eased at both ends, as it is set out: no corner where it starts.
        const t = i / n, h = p.half + drop * (1 - t * t * (3 - 2 * t))
        near.push(p.p)
        far.push({ x: p.p.x + nx * h, y: p.p.y + ny * h })
      }
      if (near.length > 1) out.push({ ring: [...near, ...far.reverse()], span: a.span, on: near })
    }
  }
  return out
}

/** The stretches of a taper where its street is where it is asked for: on the ground, or on a deck. */
export function dropWhere<D extends { ring: P2[]; on: P2[] }>(d: D, here: (p: P2, step: number) => boolean): D[] {
  const out: D[] = [], n = d.on.length
  let from = -1
  for (let i = 0; i < n; i++) {
    const a = d.on[i], b = d.on[i + 1], yes = b !== undefined && here({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, i)
    if (yes && from < 0) from = i
    if (yes || from < 0) continue
    const on = d.on.slice(from, i + 1)
    // The far side runs back.
    out.push({ ...d, on, ring: [...on, ...d.ring.slice(2 * n - 1 - i, 2 * n - from)] })
    from = -1
  }
  return out
}
