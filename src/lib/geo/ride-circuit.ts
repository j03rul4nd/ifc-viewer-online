// ─── ride-circuit ─────────────────────────────────────────────────────────────
// How a roller coaster goes up and down, worked out from its plan.
//
// The map gives the line, the layer of each piece and hardly ever a height. What it does say:
//  · where the station is, and which long straight after it can be the lift;
//  · how much height a layout can have: a straight has to climb it and the rest to spend it;
//  · which of two passes is on top where the line crosses itself;
//  · where there is a loop: the line doubles back on itself (ride-line `tips`), and the loop is
//    about as tall as it is long in plan.
// From the top on every hill is lower than the one before, no slope is steeper than such rides
// have, nothing goes under the ground, and riders lean as their speed asks. All of it is an
// estimate unless `height` is tagged, and every object made of it says so.
//
// PURE: metres in a local plane, heights in metres of the scene's own z.

import { runToEnd, type Steps } from './steps'
import { bends, crossingsOf, wrap, type Crossing, type P, type RideChain, type RidePlan } from './ride-line'
import { variate } from './feature-variation'

export type V3 = [number, number, number]

export interface RideTrack {
  /** Centre of the rails, about a metre apart. */
  pos: V3[]
  /** Along, and out of the floor of the car. */
  tan: V3[]
  up: V3[]
  closed: boolean
  /** The way each point is of, index in the chain's `ways`. */
  of: number[]
  /** `1` on the lift, `2` in the station, `4` in a loop, `8` in a tunnel, `16` covered. */
  flags: number[]
  /** How high it stands over the ground under it, where that is most, metres. */
  topM: number
  wood: boolean
}
export const ON_LIFT = 1, IN_STATION = 2, IN_LOOP = 4, IN_TUNNEL = 8, UNDER_ROOF = 16

export interface CircuitInput {
  chain: RideChain
  plan: RidePlan
  /** Inside of the station's building, when there is one. */
  station?: (x: number, y: number) => boolean
  heightM?: number
  wood: boolean
  /** At one level on a beam: a monorail. */
  level?: boolean
  /** Boats in a trough: near the ground but for one climb and its drop. */
  low?: boolean
  /** Down a hillside: as the ground goes. */
  follow?: boolean
  groundAt: (x: number, y: number) => number
}
/** What a line has to stay over: a roof, a path. `z` is the least height of the rails there. */
export interface Below { x: number; y: number; r: number; z: number; layer?: number }

/** Rail to rail where two passes cross: a car, its riders and the structure of the upper one. */
export const CLEAR_M = 4.4
const G = 9.81
/** Rails over the ground: in the station, and at the foot of a drop. */
const STOP_M = 1.5, FOOT_M = 1.9, LEAST_M = 1.0, TUNNEL_M = 1.8

interface Loop { i0: number; i1: number; tips: number[]; reach: number[]; h: number; high: boolean }
interface Work {
  c: CircuitInput; pts: P[]; s: number[]; L: number; n: number; of: number[]; k: number[]; g: number[]; z: number[]; w: number[]; sig: number[]
  loops: Loop[]; lift: [number, number]; stop: [number, number]; want: Array<{ i: number; up: 1 | -1 }>; seed: string; inLoop: Int8Array
  /** The height the map gives, as a level; no part goes over it. */
  roof?: number
}

/** Height a layout can have, metres: half from its longest straight, half from its length. */
export function usualHeightM(lengthM: number, straightM: number): number {
  return Math.max(4, Math.min(62, 0.15 * straightM + 0.014 * lengthM))
}

/** All the circuits of a park together: they cross one another too. */
export const solveCircuits = (list: ReadonlyArray<CircuitInput>, below: ReadonlyArray<Below> = []): RideTrack[] => runToEnd(circuitSteps(list, below))

/** The same in slices: a large park is a tenth of a second and more. */
export function* circuitSteps(list: ReadonlyArray<CircuitInput>, below: ReadonlyArray<Below> = []): Steps<RideTrack[]> {
  const works = list.map(prepare)
  const X = crossingsOf(works.map((w) => ({ pts: w.pts, closed: w.c.plan.closed }))).filter((x) => !(x.la === x.lb && sameLoop(works[x.la], x.a, x.b)))
  yield
  const layer = (w: Work, i: number): number => w.c.chain.ways[w.of[i]].ride.layer ?? 0
  const over = X.map((x) => Math.sign(layer(works[x.la], x.a) - layer(works[x.lb], x.b)))
  const ask = (): void => {
    for (const w of works) w.want = []
    X.forEach((x, i) => { if (over[i]) { works[x.la].want.push({ i: x.a, up: over[i] > 0 ? 1 : -1 }); works[x.lb].want.push({ i: x.b, up: over[i] > 0 ? -1 : 1 }) } })
    for (const w of works) w.pts.forEach((_, i) => { if (i % 6 === 0 && w.c.chain.ways[w.of[i]].ride.tunnel) w.want.push({ i, up: -1 }) })
  }
  ask(); works.forEach(raise)
  // Of two passes of one layer, the one that is higher already is the one on top.
  X.forEach((x, i) => { if (!over[i]) over[i] = works[x.la].z[x.a] >= works[x.lb].z[x.b] ? 1 : -1 })
  ask(); works.forEach(raise)
  yield
  yield* settle(works, X, over, below, layer)
  const out: RideTrack[] = []
  for (const w of works) { yield; out.push(track(w)) }
  return out
}

function sameLoop(w: Work, a: number, b: number): boolean { return w.inLoop[a] > 0 && w.inLoop[a] === w.inLoop[b] }

function prepare(c: CircuitInput): Work {
  let { pts, of, tips } = c.plan
  const n = pts.length, closed = c.plan.closed
  // Begun in the middle of the station, or of the longest straight when nobody mapped one.
  const k0 = bends(c.plan), inside = pts.map((p, i) => !!c.chain.ways[of[i]].ride.stop || (c.station?.(p.x, p.y) ?? false))
  const runs = (on: (i: number) => boolean): Array<[number, number]> => {
    const out: Array<[number, number]> = [], first = closed ? Math.max(0, pts.findIndex((_, i) => !on(i))) : 0
    for (let j = 0; j < n;) {
      const i = first + j
      if (!on(i % n) || (!closed && i >= n)) { j++; continue }
      let e = j
      while (e < n && on((first + e) % n) && (closed || first + e < n)) e++
      out.push([i, first + e - 1]); j = e
    }
    return out.sort((a, b) => b[1] - b[0] - (a[1] - a[0]))
  }
  const st = runs((i) => inside[i])[0], sheltered = st ? undefined : runs((i) => !!c.chain.ways[of[i]].ride.covered && !c.chain.ways[of[i]].ride.tunnel)[0]
  const straight = (i: number): boolean => Math.abs(k0[i]) < 1 / 55
  const home = st ?? sheltered ?? runs((i) => straight(i) && !(c.chain.ways[of[i]].ride.layer ?? 0))[0] ?? runs(straight)[0] ?? [0, 10]
  const half = Math.min(13, Math.max(6, (home[1] - home[0]) / 2))
  if (closed) {
    const mid = Math.round((home[0] + home[1]) / 2) % n, turn = <T,>(a: ReadonlyArray<T>): T[] => [...a.slice(mid), ...a.slice(0, mid)]
    pts = turn(pts); of = turn(of); tips = tips.map((t) => (t - mid + n) % n).sort((a, b) => a - b)
  }
  const s = [0]
  for (let i = 1; i < n; i++) s.push(s[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y))
  const k = bends({ ...c.plan, pts, s, of, tips }), g = pts.map((p) => c.groundAt(p.x, p.y))
  const w: Work = { c, pts, s, L: c.plan.lengthM, n, of, k, g, z: [], w: [], sig: [], loops: [], lift: [0, 0], stop: [closed ? half : 0, closed ? half : 0], want: [], seed: c.chain.ways.map((x) => x.id).sort()[0], inLoop: new Int8Array(n) }
  w.loops = loopsOf(w, tips)
  w.loops.forEach((l, i) => { for (let j = l.i0; j <= l.i1; j++) w.inLoop[j] = i + 1 })
  // A loop is moved as one, and the station not at all: along `sig` each loop is one point.
  let q = 0
  for (let i = 0; i < n; i++) { if (i > 0 && !(w.inLoop[i] && w.inLoop[i] === w.inLoop[i - 1])) q += s[i] - s[i - 1]; w.sig.push(q) }
  return w
}

const idx = (w: Work, s: number): number => { let lo = 0, hi = w.n - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (w.s[m] < s) lo = m + 1; else hi = m } return lo }

function loopsOf(w: Work, tips: ReadonlyArray<number>): Loop[] {
  const out: Loop[] = [], near = w.stop[0] + 20
  for (let i = 0; i < tips.length; i++) {
    const a = tips[i], b = tips[i + 1], pair = b !== undefined && w.s[b] - w.s[a] < 80
    const before = i > 0 ? w.s[a] - w.s[tips[i - 1]] : 99, last = pair ? b : a, after = tips[i + (pair ? 2 : 1)] !== undefined ? w.s[tips[i + (pair ? 2 : 1)]] - w.s[last] : 99
    const D = pair ? w.s[b] - w.s[a] : 0, folded = pair && D < 28
    const reach = folded ? D / 2 : Math.min(8, before / 2.2, after / 2.2, pair ? D / 3 : 99)
    if (reach < 2 || w.s[a] - reach < near || w.s[last] + reach > w.L - near) { continue }
    const h = Math.max(5, folded ? D * 1.25 + 1.5 : reach * 2.1)
    out.push({ i0: idx(w, w.s[a] - reach), i1: idx(w, w.s[last] + reach), tips: pair ? [a, b] : [a], reach: pair ? [reach, reach] : [reach], h, high: !pair })
    if (pair) i++
  }
  return out
}

interface Knot { s: number; z: number; lift?: boolean }

/** The heights before anything is moved out of the way. */
function raise(w: Work): void {
  const { c, L, s, k, n } = w, wood = c.wood, closed = c.plan.closed
  const gAt = (x: number): number => w.g[idx(w, Math.max(0, Math.min(L, x)))]
  const z0 = w.g[0] + STOP_M
  if (c.level || c.follow) { w.z = levelled(w.g, closed, c.follow ? 4 : 45).map((g) => g + (c.follow ? 0.75 : 3.3)); w.lift = [0, 0]; return }
  // How far along a metre of fall takes: cosine slopes are steepest in their middle, by π/2.
  const run = wood ? 2.1 : 1.45
  // The hills after the first drop are broader: riders float over them for as long as they last.
  const wide = run * 1.45
  const straight: Array<[number, number]> = []
  let from = -1
  for (let i = 0; i <= n; i++) {
    const on = i < n && Math.abs(k[i]) < 1 / 55
    if (on && from < 0) from = i
    if (!on && from >= 0) { straight.push([s[from], s[i - 1]]); from = -1 }
  }
  const exit = w.stop[1] + 4, longest = Math.max(12, ...straight.map(([a, b]) => b - a))
  const runs = straight.map(([a, b]) => [Math.max(a, exit), b] as [number, number]).filter(([a, b]) => b - a > 12 && a < L * 0.55 && !w.loops.some((l) => s[l.i0] < b + 5 && s[l.i1] > a))
  const best = runs.sort((p, q) => (q[1] - q[0]) * (1 - 0.6 * (q[0] / L)) - (p[1] - p[0]) * (1 - 0.6 * (p[0] / L)))[0] ?? [exit, Math.min(L * 0.4, exit + 34)]
  const steep = wood ? 0.44 : 0.55, tagged = c.heightM
  let H = tagged ?? Math.min(usualHeightM(L, longest) * (wood ? 0.95 : 1), 4 + 0.62 * (best[1] - best[0]))
  if (!tagged) H = Math.min(H, 4 + (best[1] - exit) * 0.6, c.low ? 12 : Infinity)
  const base = Math.min(...w.g), top = (tagged ? gAt(Math.min(best[1], best[0] + 3 + H / steep)) : z0 - STOP_M) + H
  w.roof = tagged ? top : Infinity
  const climb = (top - z0) / steep, liftEnd = Math.min(best[1] - 2, best[0] + 3 + climb), liftAt = Math.max(exit, Math.min(best[0] + 3, liftEnd - climb))
  w.lift = [liftAt, liftEnd]
  const K: Knot[] = [{ s: 0, z: z0 }, { s: exit - 2, z: z0 }]
  if (liftAt - exit > 14) K.push({ s: liftAt, z: Math.max(gAt(liftAt) + FOOT_M, z0 - 0.4) }); else K.push({ s: liftAt, z: z0 })
  K.push({ s: liftEnd, z: top, lift: true })
  // A bend right after the top is taken slowly, up there.
  let crest = liftEnd + 4
  for (let i = idx(w, liftEnd); i < n && s[i] < liftEnd + 70; i++) if (Math.abs(k[i]) > 1 / 45 && s[i] < crest + 12) crest = s[i] + 2
  const next = (x: number): Loop | undefined => w.loops.find((l) => s[l.i0] > x - 1)
  const end = closed ? L - w.stop[0] - 6 : L, brake = Math.max(liftEnd + 20, end - Math.min(28, L * 0.06)), zBrake = closed ? z0 + Math.min(2.4, H * 0.12) : gAt(L) + FOOT_M
  if (crest > (next(liftEnd) ? s[next(liftEnd)!.i0] : brake) - (top - z0) * run) crest = liftEnd + 3
  K.push({ s: crest, z: top - Math.min(1, (crest - liftEnd) * 0.02) })
  let at = crest, z = top, peak = top, hill = 0
  /** From a high or a low point to a given one, over as many hills as there is room for. */
  const go = (to: number, zTo: (z: number) => number): void => {
    for (let guard = 0; guard < 40; guard++) {
      const low = gAt(at + (z - gAt(at)) * run) + FOOT_M
      if (z - low > 2) {
        // Down first. No room for all of it: as far as it gets.
        const r = hill ? wide : run, d = Math.max(12, (z - low) * r), goal = zTo(z)
        if (at + d + 4 > to) { const reach = Math.max(goal, z - (to - at) / run); K.push({ s: to, z: reach }); at = to; z = reach; return }
        at += d; z = low; K.push({ s: at, z })
      }
      const room = to - at, goal = zTo(z), keep = (0.66 + 0.2 * variate(w.seed, 20 + hill)) * (1 - 0.25 * (at / L)), aim = Math.max(gAt(at) + 4, base + (peak - base) * keep)
      const zp = Math.min(aim, (room / wide + z + goal) / 2)
      if (zp - Math.max(z, goal) < 2.2 || room < 16 || c.low) { K.push({ s: to, z: goal }); at = to; z = goal; return }
      hill++
      // Where the crest helps: over what it has to be over, away from what it has to pass under.
      const up = Math.max(11, (zp - z) * wide), slack = Math.max(0, Math.min(room - up - (zp - goal) * wide, up * 0.9))
      let sp = at + up, score = -Infinity
      for (let q = 0; q <= 8; q++) {
        const x = at + up + (slack * q) / 8
        let v = -q * 0.02
        for (const d of w.want) { const e = Math.abs(s[d.i] - x) / (up * 1.1); if (e < 1) v += d.up * (1 - e) }
        if (v > score) { score = v; sp = x }
      }
      K.push({ s: sp, z: zp }); at = sp; z = zp; peak = zp
    }
  }
  for (const l of w.loops) {
    const a = s[l.i0], b = s[l.i1]
    if (a < at + 6) { l.h = 0; continue }
    const foot = (): number => gAt(a) + FOOT_M + 0.4
    go(a, () => (l.high ? foot() + l.h : foot()))
    if (l.high && z < foot() + l.h * 0.6) l.high = false
    if (!l.high && z > top - l.h - 2) l.h = Math.max(4, top - z - 2)
    if (l.tips.length === 1) z = l.high ? foot() : z + l.h
    at = b; K.push({ s: b, z })
    if (l.tips.length === 1 && !l.high) peak = z
  }
  if (at < brake) go(brake, () => zBrake)
  if (closed) K.push({ s: end, z: z0 }, { s: L + 1, z: z0 })
  // ── Read off ──
  w.z = []
  let j = 0
  for (let i = 0; i < n; i++) {
    while (j < K.length - 2 && K[j + 1].s < s[i]) j++
    const a = K[j], b = K[j + 1], t = Math.max(0, Math.min(1, (s[i] - a.s) / Math.max(1e-6, b.s - a.s)))
    w.z.push(a.z + (b.z - a.z) * (b.lift ? ramp(t) : (1 - Math.cos(Math.PI * t)) / 2))
  }
}

/** Straight up, with its foot and its crest rounded over an eighth of it. */
function ramp(t: number): number {
  const r = 0.12, m = 1 / (1 - r)
  return t < r ? (m * t * t) / (2 * r) : t > 1 - r ? 1 - (m * (1 - t) * (1 - t)) / (2 * r) : m * (t - r / 2)
}

function levelled(g: ReadonlyArray<number>, closed: boolean, reach: number): number[] {
  const n = g.length, R = Math.min(reach, n >> 2)
  return g.map((_, i) => { let v = 0, c = 0; for (let j = -R; j <= R; j += reach > 9 ? 3 : 1) { const q = closed ? (i + j + n) % n : i + j; if (q >= 0 && q < n) { v += g[q]; c++ } } return Math.max(v / c, g[i] - (reach > 9 ? 1 : 0.3)) })
}

/** Everything that is too near something moved up or down, a little and smoothly, until it clears. */
function* settle(works: ReadonlyArray<Work>, X: ReadonlyArray<Crossing>, over: ReadonlyArray<number>, below: ReadonlyArray<Below>, layer: (w: Work, i: number) => number): Steps<void> {
  const pinned = (w: Work, i: number): number => {
    if (w.c.level || w.c.follow) return 0
    if (!w.c.plan.closed) return 1
    const d = Math.min(w.s[i], w.L - w.s[i]) - w.stop[0]
    return Math.max(0, Math.min(1, d / 14))
  }
  const push = (w: Work, i: number, d: number): void => {
    const R = Math.max(18, Math.abs(d) * (w.c.wood ? 4.6 : 3.7)), q = w.sig[i]
    const move = (j: number): boolean => { const e = Math.abs(w.sig[j] - q); if (e > R) return false; const v = d * 0.5 * (1 + Math.cos((Math.PI * e) / R)) * pinned(w, j); w.z[j] = d < 0 ? Math.max(Math.min(w.z[j], w.g[j] + LEAST_M), w.z[j] + v) : w.z[j] + v; return true }
    for (let j = i; j >= 0 && move(j); j--);
    for (let j = i + 1; j < w.n && move(j); j++);
  }
  const fixed = below.flatMap((b) => works.flatMap((w, wi) => {
    // Its nearest point only: one push there clears the rest.
    let at = -1, d = b.r
    for (let i = 0; i < w.n; i++) { const e = Math.hypot(w.pts[i].x - b.x, w.pts[i].y - b.y); if (e < d) { d = e; at = i } }
    if (at < 0) return []
    const r = w.c.chain.ways[w.of[at]].ride
    return r.tunnel || (r.covered && b.layer === undefined) || (b.layer !== undefined && b.layer > layer(w, at)) ? [] : [{ wi, i: at, z: b.z }]
  }))
  // A height the map gives is where the circuit ends, whatever it crosses.
  const roof = (w: Work): number => w.roof ?? Infinity
  // What the map calls a tunnel runs low: it is under something.
  const low = works.flatMap((w, wi) => w.pts.flatMap((_, i) => (i % 5 === 0 && w.c.chain.ways[w.of[i]].ride.tunnel ? [{ wi, i }] : [])))
  for (let pass = 0; pass < 60; pass++) {
    if (pass % 8 === 0) yield
    let worst = 0
    if (pass < 40) for (const t of low) { const w = works[t.wi], high = w.z[t.i] - w.g[t.i] - TUNNEL_M; if (high > 0.3) push(w, t.i, -high) }
    X.forEach((x, k) => {
      const [hi, i, lo, j] = over[k] > 0 ? [works[x.la], x.a, works[x.lb], x.b] : [works[x.lb], x.b, works[x.la], x.a]
      const lack = CLEAR_M - (hi.z[i] - lo.z[j])
      if (lack < 0.05) return
      const roomDown = Math.max(0, lo.z[j] - lo.g[j] - LEAST_M - 0.3) * pinned(lo, j), down = Math.min(roomDown, Math.max(lack * 0.45, hi.z[i] + lack - roof(hi)))
      if (down > 0.02) push(lo, j, -down)
      push(hi, i, lack - down)
      // Where the upper one cannot move, the order was wrong: it is the other way about.
      if (pass === 30 && CLEAR_M - (hi.z[i] - lo.z[j]) > 1) (over as number[])[k] *= -1
      worst = Math.max(worst, lack)
    })
    for (const f of fixed) { const w = works[f.wi], lack = f.z - w.z[f.i]; if (lack > 0.05) { push(w, f.i, lack); worst = Math.max(worst, lack) } }
    if (worst < 0.05) break
  }
  for (const w of works) {
    if (w.c.level || w.c.follow) continue
    const most = roof(w)
    for (let i = 0; i < w.n; i++) w.z[i] = Math.max(Math.min(w.z[i], most), w.g[i] + LEAST_M)
    // Kinks left by the pushes; loops keep their feet level.
    for (let pass = 0; pass < 8; pass++) {
      const was = w.z.slice()
      for (let i = 1; i < w.n - 1; i++) if (!w.inLoop[i] && !w.inLoop[i - 1] && !w.inLoop[i + 1]) w.z[i] = Math.max(w.g[i] + LEAST_M, was[i] * 0.5 + (was[i - 1] + was[i + 1]) * 0.25)
    }
  }
}

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const crossV = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const unit = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l] }

/** The line in space, with its loops, and how riders sit on it. */
function track(w: Work): RideTrack {
  const { pts, s, n, L } = w, pos: V3[] = [], of: number[] = [], flags: number[] = [], loopAt: number[] = []
  const put = (p: P, z: number, i: number, more = 0, loop = 0): void => {
    const r = w.c.chain.ways[w.of[i]].ride, home = w.c.plan.closed && Math.min(s[i], L - s[i]) <= w.stop[0]
    pos.push([p.x, p.y, z]); of.push(w.of[i]); loopAt.push(loop)
    flags.push(more | (home ? IN_STATION : 0) | (s[i] >= w.lift[0] && s[i] <= w.lift[1] ? ON_LIFT : 0) | (r.tunnel ? IN_TUNNEL : 0) | (r.covered ? UNDER_ROOF : 0))
  }
  const along = (x: number): P => { const i = Math.max(1, idx(w, x)), t = (x - s[i - 1]) / (s[i] - s[i - 1] || 1); return { x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * t, y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * t } }
  for (let i = 0; i < n;) {
    const l = w.inLoop[i] ? w.loops[w.inLoop[i] - 1] : null
    if (!l || l.h < 3) { put(pts[i], w.z[i], i); i++; continue }
    const id = w.inLoop[i], zIn = w.z[l.i0], zOut = w.z[l.i1], levels = l.tips.length === 2 ? [zIn, Math.max(zIn, zOut) + l.h, zOut] : [zIn, zOut]
    l.tips.forEach((t, q) => {
      const a = l.reach[q], za = levels[q], zb = levels[q + 1], m = Math.max(8, Math.ceil((Math.PI * (a + Math.abs(zb - za) / 2)) / 2 / 0.9))
      for (let j = q === 0 || w.s[t] - w.s[l.tips[0]] > a * 2.1 ? 0 : 1; j <= m; j++) {
        const th = -Math.PI / 2 + (Math.PI * j) / m, d = a * (1 - Math.cos(th))
        put(along(s[t] + (th < 0 ? -d : d)), za + ((zb - za) * (1 + Math.sin(th))) / 2, t, IN_LOOP, id * 2 + (zb > za ? 0 : 1))
      }
      // The stretch between two tips, up there.
      const u = l.tips[q + 1]
      if (u !== undefined) for (let i2 = idx(w, s[t] + a) + 1; s[i2] < s[u] - l.reach[q + 1] - 0.5; i2++) put(pts[i2], zb, i2, IN_LOOP, 0)
    })
    i = l.i1 + 1
  }
  const m = pos.length, closed = w.c.plan.closed, I = (i: number): number => (closed ? ((i % m) + m) % m : Math.max(0, Math.min(m - 1, i)))
  const tan = pos.map((_, i) => unit(sub(pos[I(i + 1)], pos[I(i - 1)])))
  const top = Math.max(...pos.map((p) => p[2]))
  // ── Leaning ── the angle from a frame carried along without turning, so that it holds upside down.
  const ref: V3[] = []
  let r: V3 = unit(sub([0, 0, 1], scale(tan[0], tan[0][2])))
  for (let i = 0; i < m; i++) { r = unit(sub(r, scale(tan[i], dot(r, tan[i])))); ref.push(r) }
  const most = w.c.level || w.c.low ? 0.04 : w.c.wood ? 0.26 : 1.2, angle: number[] = []
  let was = 0
  for (let i = 0; i < m; i++) {
    const a = pos[I(i - 3)], b = pos[i], c = pos[I(i + 3)], l1 = Math.hypot(...sub(b, a)) || 1, l2 = Math.hypot(...sub(c, b)) || 1
    const bend: V3 = scale(sub(scale(sub(c, b), 1 / l2), scale(sub(b, a), 1 / l1)), 2 / (l1 + l2))
    const t = tan[i], slow = flags[i] & (ON_LIFT | IN_STATION), v2 = slow ? 6 : Math.max(16, 2 * G * (top - b[2]) * 0.82)
    let want: V3
    if (flags[i] & IN_LOOP && loopAt[i] > 0 && Math.hypot(...bend) > 0.02) want = bend
    else {
      // Only sideways: over the crest of a hill riders leave their seats, they are not hung from it.
      const across = unit([-t[1], t[0], 0]), side = dot(bend, across) * v2, tilt = Math.max(-Math.tan(most), Math.min(Math.tan(most), side / G))
      want = [across[0] * tilt, across[1] * tilt, 1]
    }
    want = sub(want, scale(t, dot(want, t)))
    const q = crossV(t, ref[i]), raw = Math.atan2(dot(want, q), dot(want, ref[i]))
    was += wrap(raw - was); angle.push(was)
  }
  // Rolled over some ten metres, the way it is built, and joined where the circuit closes.
  const e = unit(sub(ref[m - 1], scale(tan[0], dot(ref[m - 1], tan[0])))), carried = Math.atan2(dot(e, crossV(tan[0], ref[0])), dot(e, ref[0]))
  const shift = closed ? was + wrap(angle[0] - carried - was) - angle[0] : 0
  let roll = angle
  for (let pass = 0; pass < 3; pass++) {
    const R = w.c.wood ? 3 : 4, prev = roll
    roll = prev.map((_, i) => {
      let v = 0
      for (let j = -R; j <= R; j++) { const q = i + j; v += closed ? (q < 0 ? prev[q + m] - shift : q >= m ? prev[q - m] + shift : prev[q]) : prev[I(q)] }
      return v / (2 * R + 1)
    })
  }
  const up = pos.map((_, i): V3 => { const q = crossV(tan[i], ref[i]), a = roll[i]; return unit([ref[i][0] * Math.cos(a) + q[0] * Math.sin(a), ref[i][1] * Math.cos(a) + q[1] * Math.sin(a), ref[i][2] * Math.cos(a) + q[2] * Math.sin(a)]) })
  return { pos, tan, up, closed, of, flags, topM: Math.max(...pos.map((p) => p[2] - w.c.groundAt(p[0], p[1]))), wood: w.c.wood }
}
const scale = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k]

/** Two circuits side by side for most of their length race each other. */
export function racing(a: RidePlan, b: RidePlan): boolean {
  if (!a.closed || !b.closed || Math.abs(a.lengthM - b.lengthM) > 0.15 * Math.max(a.lengthM, b.lengthM)) return false
  let near = 0, all = 0
  for (let i = 0; i < a.pts.length; i += 4) { all++; const p = a.pts[i]; for (let j = 0; j < b.pts.length; j += 2) if (Math.abs(b.pts[j].x - p.x) < 7 && Math.abs(b.pts[j].y - p.y) < 7) { near++; break } }
  return near > all * 0.6
}
