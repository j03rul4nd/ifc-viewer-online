// ─── ride-track-mesh ──────────────────────────────────────────────────────────
// A roller coaster as it is built. Steel: two tubes for rails, a thick one under them that
// carries, a tie every metre and round columns on concrete feet, raked in pairs where it is
// high. Wood: laminated ledgers with a strap of steel on top, handrails, and a trestle bent
// every three metres, braced both ways. A monorail is a beam on posts, a boat ride a trough.
//
// Two layers: the structure, seen from anywhere, and the ties, straps and steps, only near.
// Supports keep off what the map has under them: paths, houses and the ride's own other passes.

import { IN_LOOP, IN_STATION, IN_TUNNEL, ON_LIFT, UNDER_ROOF, crossV, type RideTrack, type V3 } from './ride-circuit'
import { RideSolid, boxSection, roundSection, type Tone } from './ride-solid'

export interface TrackStyle { rail: Tone; post: Tone; /** 1 for a big one; a family ride's is slighter. */ size: number; form: 'coaster' | 'monorail' | 'flume' | 'sledge' }
export interface TrackPlace {
  groundAt: (x: number, y: number) => number
  /** Nothing may stand here: a path, a house, the model. */
  taken: (x: number, y: number) => boolean
  /** Another pass of a track over this point, between these heights. `self`: metres along of the one asking. */
  passes: (x: number, y: number, reach: number, z0: number, z1: number, track: number, i: number) => boolean
  /** Inside a building that is drawn. */
  housed: (x: number, y: number) => boolean
}
/** Where the parts go: `near` is asked for the solid of a place. */
export interface TrackSolids { steel: RideSolid; timber: RideSolid; near: (x: number, y: number, timber: boolean) => RideSolid }

const FOOTING: Tone = [0.42, 0.41, 0.385], WORN: Tone = [0.30, 0.31, 0.32], GRATE: Tone = [0.22, 0.23, 0.24], EARTH: Tone = [0.235, 0.21, 0.17]
const add = (p: V3, a: V3, x: number, b: V3 = [0, 0, 0], y = 0): V3 => [p[0] + a[0] * x + b[0] * y, p[1] + a[1] * x + b[1] * y, p[2] + a[2] * x + b[2] * y]

/** Points enough to follow the bends: one every few metres on the straight. */
export function thinned(t: RideTrack, from = 0, to = t.pos.length, step = 7, turn = 0.985): number[] {
  const out = [from]
  let last = from, run = 0
  for (let i = from + 1; i < to; i++) {
    run += Math.hypot(t.pos[i][0] - t.pos[i - 1][0], t.pos[i][1] - t.pos[i - 1][1], t.pos[i][2] - t.pos[i - 1][2])
    const a = t.tan[last], b = t.tan[i], u = t.up[last], v = t.up[i]
    if (i === to - 1 || run >= step || a[0] * b[0] + a[1] * b[1] + a[2] * b[2] < turn || u[0] * v[0] + u[1] * v[1] + u[2] * v[2] < turn) { out.push(i); last = i; run = 0 }
  }
  return out
}

interface Run { a: number; b: number }
function runsOf(t: RideTrack, on: (f: number, i: number) => boolean): Run[] {
  const out: Run[] = []
  let a = -1
  for (let i = 0; i <= t.pos.length; i++) { const yes = i < t.pos.length && on(t.flags[i], i); if (yes && a < 0) a = i; if (!yes && a >= 0) { out.push({ a, b: i - 1 }); a = -1 } }
  return out
}

export function buildTrack(t: RideTrack, index: number, s: TrackStyle, at: TrackPlace, out: TrackSolids): void {
  if (s.form === 'monorail') return monorail(t, index, s, at, out)
  if (s.form === 'flume') return flume(t, index, s, at, out)
  if (s.form === 'sledge') return sledge(t, s, at, out)
  if (t.wood) wooden(t, index, s, at, out); else steel(t, index, s, at, out)
  tunnels(t, at, out)
}

function lineOf(t: RideTrack, step?: number): { p: V3[]; t: V3[]; u: V3[] } {
  const k = thinned(t, 0, t.pos.length, step)
  if (t.closed && k[k.length - 1] === t.pos.length - 1) k.pop()
  return { p: k.map((i) => t.pos[i]), t: k.map((i) => t.tan[i]), u: k.map((i) => t.up[i]) }
}

/** Points every `every` metres, with their index and their share of the way. */
function* spaced(t: RideTrack, every: number | ((i: number) => number), start = 0): Generator<number> {
  let run = start
  for (let i = 1; i < t.pos.length; i++) {
    run += Math.hypot(t.pos[i][0] - t.pos[i - 1][0], t.pos[i][1] - t.pos[i - 1][1], t.pos[i][2] - t.pos[i - 1][2])
    const e = typeof every === 'number' ? every : every(i)
    if (run >= e) { run = 0; yield i }
  }
}

function steel(t: RideTrack, index: number, s: TrackStyle, at: TrackPlace, out: TrackSolids): void {
  const k = s.size, l = lineOf(t), gauge = 0.55 * k + 0.05, deep = 0.72 * k, spine = 0.27 * k, b = out.steel
  for (const x of [-gauge, gauge]) b.sweep(l.p, l.t, l.u, roundSection(0.085, 6, x, 0), s.rail, t.closed)
  b.sweep(l.p, l.t, l.u, roundSection(spine, 8, 0, -deep), s.rail, t.closed)
  // Ties: a bar across and a strut down to the spine from each rail.
  for (const i of spaced(t, 1.15 * k)) {
    const p = t.pos[i], u = t.up[i], r = crossV(t.tan[i], u), n = out.near(p[0], p[1], false), L = add(p, r, -gauge, u, -0.05), R = add(p, r, gauge, u, -0.05)
    n.beam(L, R, 0.09, 0.09, s.rail)
    n.beam(L, add(p, r, -spine * 0.6, u, -deep + spine * 0.7), 0.07, 0.11, s.rail); n.beam(R, add(p, r, spine * 0.6, u, -deep + spine * 0.7), 0.07, 0.11, s.rail)
  }
  liftWay(t, gauge, s.post, false, out)
  const top = t.pos.reduce((m, p) => Math.max(m, p[2]), -Infinity)
  let side = 1
  for (const i0 of spaced(t, (i) => { const h = t.pos[i][2] - at.groundAt(t.pos[i][0], t.pos[i][1]); return t.flags[i] & IN_LOOP ? 999 : h < 4 ? 6.5 : h < 14 ? 8.5 : 11 }, 4)) {
    if (t.flags[i0] & (IN_LOOP | IN_STATION | IN_TUNNEL)) continue
    // A little further on when there is something under this point.
    for (const d of [0, 1, -1, 2, -2, 3]) {
      const i = (i0 + d + t.pos.length) % t.pos.length, p = t.pos[i], u = t.up[i], r = crossV(t.tan[i], u)
      if (t.flags[i] & (IN_LOOP | IN_STATION)) continue
      const g = at.groundAt(p[0], p[1]), hang = add(p, u, -deep - spine * 0.6), h = hang[2] - g
      if (h < 0.25) break
      const r0 = 0.13 + 0.0085 * h * k, flat = Math.hypot(r[0], r[1]) || 1, rx = r[0] / flat, ry = r[1] / flat
      const free = (x: number, y: number): boolean => !at.taken(x, y) && !at.passes(x, y, 1.9, g - 1, hang[2] - 0.6, index, i)
      if (h < 13) {
        // One column, straight down from beside the spine; in a banked bend from its outside.
        const lean = Math.abs(u[2]) < 0.9 ? Math.sign(u[0] * rx + u[1] * ry) * -0.9 : 0, x = hang[0] + rx * lean, y = hang[1] + ry * lean
        if (!free(x, y)) continue
        const head: V3 = [x, y, hang[2] - (lean ? 0.25 : 0)]
        b.column([x, y, at.groundAt(x, y) - 0.4], head, r0, r0 * 0.9, h > 6 ? 9 : 7, s.post)
        b.beam([x, y, head[2] - 0.15], hang, 0.2, 0.28, s.post, true)
        foot(b, x, y, at.groundAt(x, y), r0)
        break
      }
      // Two raked legs and a strut between them, and on the tallest a third.
      const w = Math.min(7.5, 1.1 + h * 0.15), feet = [1, -1].map((q): V3 => { const x = hang[0] + rx * w * q, y = hang[1] + ry * w * q; return [x, y, at.groundAt(x, y) - 0.4] })
      const ok = feet.map((f) => free(f[0], f[1]) && free((f[0] + hang[0]) / 2, (f[1] + hang[1]) / 2))
      if (!ok[0] && !ok[1]) continue
      feet.forEach((f, q) => { if (!ok[q]) return; b.column(f, add(hang, [0, 0, -1], 0.1), r0, r0 * 0.72, 9, s.post); foot(b, f[0], f[1], f[2] + 0.4, r0) })
      if (!ok[0] || !ok[1]) { const x = hang[0], y = hang[1]; if (free(x, y)) { b.column([x, y, g - 0.4], hang, r0, r0 * 0.8, 9, s.post); foot(b, x, y, g, r0) } }
      else for (const q of h > 24 ? [0.36, 0.68] : [0.5]) b.column(mix(feet[0], hang, q), mix(feet[1], hang, q), r0 * 0.45, r0 * 0.45, 6, s.post)
      if (h > 26 && p[2] > top - 14) { const x = hang[0] + t.tan[i][0] * w * 1.4 * side, y = hang[1] + t.tan[i][1] * w * 1.4 * side; if (free(x, y)) { b.column([x, y, at.groundAt(x, y) - 0.4], add(hang, [0, 0, -1], 0.3), r0 * 0.9, r0 * 0.6, 8, s.post); foot(b, x, y, at.groundAt(x, y), r0) } side = -side }
      break
    }
  }
  loopFrames(t, index, s, at, out, deep, spine)
}

const mix = (a: V3, b: V3, q: number): V3 => [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q, a[2] + (b[2] - a[2]) * q]
function foot(b: RideSolid, x: number, y: number, g: number, r: number): void {
  const w = 0.35 + r * 1.6
  b.block([x, y, g], 1, 0, -w, -w, -0.6, w, w, 0.22, FOOTING)
}

/** A loop hangs in a frame: a pair of masts outside it, joined over its top and at its waist. */
function loopFrames(t: RideTrack, index: number, s: TrackStyle, at: TrackPlace, out: TrackSolids, deep: number, spine: number): void {
  const b = out.steel
  for (const { a, b: e } of runsOf(t, (f) => (f & IN_LOOP) > 0)) {
    // The highest point of each half: where the line is upside down.
    let i = a
    for (let j = a; j <= e; j++) if (t.pos[j][2] > t.pos[i][2]) i = j
    const p = t.pos[i], T = t.tan[i], l = Math.hypot(T[0], T[1]) || 1, nx = -T[1] / l, ny = T[0] / l, top = p[2] + deep + spine + 0.15
    const h = top - at.groundAt(p[0], p[1])
    if (h < 6) continue
    const r = 0.16 + 0.008 * h, w = 2.6 + h * 0.09
    const legs = [1, -1].map((q) => [0, 2.5, 5, -2.5].map((m): V3 => { const x = p[0] + nx * (w + m) * q, y = p[1] + ny * (w + m) * q; return [x, y, at.groundAt(x, y)] }).find((f) => !at.taken(f[0], f[1]) && !at.passes(f[0], f[1], 1.7, f[2] - 1, top, index, i)))
    if (!legs[0] && !legs[1]) continue
    const heads: V3[] = []
    legs.forEach((f, q) => { if (!f) return; const head: V3 = [p[0] + nx * 1.7 * (q ? -1 : 1), p[1] + ny * 1.7 * (q ? -1 : 1), top + 0.1]; heads.push(head); b.column([f[0], f[1], f[2] - 0.4], head, r, r * 0.7, 9, s.post); foot(b, f[0], f[1], f[2], r) })
    b.column(heads[0], heads[1] ?? [p[0], p[1], top], r * 0.62, r * 0.62, 7, s.post)
    b.beam([p[0], p[1], top + 0.1], [p[0], p[1], p[2] + deep], 0.24, 0.24, s.post)
    // Its feet, where it leaves the ground and comes back.
    for (const j of [a, e]) {
      const q = t.pos[j], g = at.groundAt(q[0], q[1]), z = q[2] - deep - spine * 0.7
      if (z - g > 0.4 && z - g < 14 && t.up[j][2] > 0.3 && !at.taken(q[0], q[1])) { b.column([q[0], q[1], g - 0.4], [q[0], q[1], z], 0.24, 0.22, 8, s.post); foot(b, q[0], q[1], g, 0.25) }
    }
  }
}

/** The lift: its chain between the rails, and the stair beside it with a handrail. */
function liftWay(t: RideTrack, gauge: number, tone: Tone, timber: boolean, out: TrackSolids): void {
  for (const { a, b } of runsOf(t, (f) => (f & ON_LIFT) > 0)) {
    if (b - a < 6) continue
    const k = thinned(t, a, b + 1), p = k.map((i) => t.pos[i]), T = k.map((i) => t.tan[i]), u = k.map((i) => t.up[i])
    const solid = timber ? out.timber : out.steel
    solid.sweep(p, T, u, boxSection(0.22, 0.1, 0, -0.12), WORN)
    if (timber) continue
    solid.sweep(p, T, u, boxSection(0.62, 0.05, gauge + 0.62, -0.28), GRATE)
    for (const z of [0.72, 0.24]) solid.sweep(p, T, u, boxSection(0.045, 0.045, gauge + 0.95, z), tone)
    let run = 0
    for (let i = a + 1; i <= b; i++) {
      run += Math.hypot(t.pos[i][0] - t.pos[i - 1][0], t.pos[i][1] - t.pos[i - 1][1], t.pos[i][2] - t.pos[i - 1][2])
      if (run < 1.9) continue
      run = 0
      const q = t.pos[i], r = crossV(t.tan[i], t.up[i]), n = out.near(q[0], q[1], false)
      n.beam(add(q, r, gauge + 0.95, t.up[i], -0.3), add(q, r, gauge + 0.95, t.up[i], 0.72), 0.045, 0.045, tone)
      n.beam(add(q, r, gauge * 0.9, t.up[i], -0.32), add(q, r, gauge + 0.95, t.up[i], -0.32), 0.06, 0.08, tone)
    }
  }
}

/** Metres between trestle bents, between their ledgers, and out from the middle to a post. */
const BENT_M = 3, LEDGER_M = 3.4, POST_M = 1.32

function wooden(t: RideTrack, index: number, s: TrackStyle, at: TrackPlace, out: TrackSolids): void {
  const l = lineOf(t), b = out.timber, W = s.post, light: Tone = [W[0] * 1.18, W[1] * 1.18, W[2] * 1.16]
  for (const x of [-0.68, 0.68]) {
    b.sweep(l.p, l.t, l.u, boxSection(0.26, 0.34, x, -0.2), W, t.closed)
    b.sweep(l.p, l.t, l.u, boxSection(0.13, 0.03, x * 0.92, -0.015), WORN, t.closed)
    // Walk boards and handrail on both sides: what the outline of a wooden coaster is.
    b.sweep(l.p, l.t, l.u, boxSection(0.46, 0.05, x * 1.72, -0.34), light, t.closed)
    for (const z of [0.66, 0.16]) b.sweep(l.p, l.t, l.u, boxSection(0.05, 0.1, x * 2.06, z), s.rail, t.closed)
  }
  liftWay(t, 0.6, s.post, true, out)
  for (const i of spaced(t, 1)) {
    const p = t.pos[i], u = t.up[i], r = crossV(t.tan[i], u), n = out.near(p[0], p[1], true)
    n.beam(add(p, r, -1.46, u, -0.44), add(p, r, 1.46, u, -0.44), 0.2, 0.13, light, true)
  }
  interface Bent { i: number; feet: Array<V3 | null>; heads: V3[]; h: number }
  let was: Bent | null = null, k = 0
  const lay = (i: number): Bent | null => {
    const p = t.pos[i], u = t.up[i], r = crossV(t.tan[i], u), f = Math.hypot(r[0], r[1]) || 1, rx = r[0] / f, ry = r[1] / f
    const heads = [-1, 1].map((q) => add(p, r, POST_M * q, u, -0.5)), h = Math.min(heads[0][2], heads[1][2]) - at.groundAt(p[0], p[1])
    if (h < 0.15) return null
    const spread = h > 7 ? Math.min(1.9, (h - 5) * 0.085) : 0
    const feet = [-1, 1].map((q, j): V3 | null => {
      const x = heads[j][0] + rx * spread * q, y = heads[j][1] + ry * spread * q, g = at.groundAt(x, y)
      return at.taken(x, y) || at.passes(x, y, 1.75, g - 1, heads[j][2] - 0.8, index, i) ? null : [x, y, g - 0.3]
    })
    return { i, feet, heads, h }
  }
  for (const i of spaced(t, BENT_M, 2)) {
    if (t.flags[i] & (IN_STATION | IN_TUNNEL)) { was = null; continue }
    const now = lay(i)
    k++
    if (!now) { was = null; continue }
    const near = out.near(t.pos[i][0], t.pos[i][1], true), { feet, heads, h } = now
    // The cap under the track, and the posts of the handrail on it.
    b.beam(heads[0], heads[1], 0.2, 0.3, W, true)
    { const u = t.up[i], r = crossV(t.tan[i], u); for (const q of [-1.4, 1.4]) near.beam(add(t.pos[i], r, q, u, -0.4), add(t.pos[i], r, q, u, 0.7), 0.09, 0.09, s.rail) }
    feet.forEach((f, j) => {
      if (!f) return
      b.beam(f, heads[j], 0.22, 0.22, W)
      if (h > 1) near.block([f[0], f[1], f[2] + 0.3], 1, 0, -0.28, -0.28, -0.5, 0.28, 0.28, 0.14, FOOTING)
      // A raker on every third tall one, down to the outside.
      if (h > 9 && k % 3 === 0) {
        const o = heads[1 - j], dx = f[0] - o[0], dy = f[1] - o[1], d = Math.hypot(dx, dy) || 1, w = h * 0.2, x = f[0] + (dx / d) * w, y = f[1] + (dy / d) * w, g = at.groundAt(x, y)
        if (!at.taken(x, y) && !at.passes(x, y, 1.75, g - 1, g + h * 0.6, index, i)) b.beam([x, y, g - 0.3], mix(f, heads[j], 0.72), 0.2, 0.2, W)
      }
    })
    const [f0, f1] = feet, floors = Math.floor((h - 0.6) / LEDGER_M)
    if (f0 && f1) for (let q = 1; q <= floors; q++) {
      const e = (q * LEDGER_M) / h, a = mix(heads[0], f0, e), c = mix(heads[1], f1, e), up0 = mix(heads[0], f0, e - LEDGER_M / h), up1 = mix(heads[1], f1, e - LEDGER_M / h)
      b.beam(a, c, 0.09, 0.22, light)
      if (k % 2) b.beam(up0, c, 0.07, 0.18, light); else b.beam(a, up1, 0.07, 0.18, light)
    }
    // Along the ride: ledgers from bent to bent, and a brace every other panel.
    if (was) for (const j of [0, 1]) {
      const a0 = was.heads[j], a1 = was.feet[j], c0 = heads[j], c1 = feet[j]
      if (!a1 || !c1) continue
      for (let z = LEDGER_M; z < Math.min(was.h, h) - 0.4; z += LEDGER_M) {
        const a = mix(a1, a0, z / was.h), c = mix(c1, c0, z / h)
        b.beam(a, c, 0.08, 0.2, light)
        if ((k + Math.round(z / LEDGER_M)) % 4 === 0) b.beam(mix(a1, a0, Math.max(0, (z - LEDGER_M) / was.h)), c, 0.07, 0.17, light)
      }
    }
    was = now
  }
}

/** One straddled beam at one level, on posts with a head. */
function monorail(t: RideTrack, index: number, s: TrackStyle, at: TrackPlace, out: TrackSolids): void {
  const l = lineOf(t, 5), b = out.steel
  b.sweep(l.p, l.t, l.u, boxSection(0.42, 0.62, 0, -0.35), [0.52, 0.51, 0.49], t.closed)
  b.sweep(l.p, l.t, l.u, boxSection(0.56, 0.06, 0, -0.03), s.rail, t.closed)
  for (const i of spaced(t, 8.5, 4)) for (const d of [0, 1, -1, 2, -2, 3, -3]) {
    const p = t.pos[(i + d + t.pos.length) % t.pos.length], T = t.tan[(i + d + t.pos.length) % t.pos.length], g = at.groundAt(p[0], p[1])
    if (at.taken(p[0], p[1]) || at.passes(p[0], p[1], 1.6, g - 1, p[2] - 1.5, index, i)) continue
    b.column([p[0], p[1], g - 0.4], [p[0], p[1], p[2] - 0.75], 0.2, 0.17, 10, s.post)
    b.block([p[0], p[1], p[2] - 0.95], T[0], T[1], -0.22, -0.42, 0, 0.22, 0.42, 0.3, s.post, true); foot(b, p[0], p[1], g, 0.2)
    break
  }
}

const WATER: Tone = [0.10, 0.22, 0.23]
/** A trough with water in it, on short frames. */
function flume(t: RideTrack, index: number, s: TrackStyle, at: TrackPlace, out: TrackSolids): void {
  const l = lineOf(t, 5), b = out.steel, up = l.p.map((): V3 => [0, 0, 1])
  const wall: Array<readonly [number, number, number, number]> = [[1.0, 0.55, 1, 0], [1.0, -0.35, 1, 0], [1.0, -0.35, 0, -1], [-1.0, -0.35, 0, -1], [-1.0, -0.35, -1, 0], [-1.0, 0.55, -1, 0], [-1.0, 0.55, 0, 1], [-0.88, 0.55, 0, 1], [-0.88, 0.55, 1, 0], [-0.88, 0.1, 1, 0]]
  const other: Array<readonly [number, number, number, number]> = [[0.88, 0.1, -1, 0], [0.88, 0.55, -1, 0], [0.88, 0.55, 0, 1], [1.0, 0.55, 0, 1]]
  b.sweep(l.p, l.t, up, [...wall].reverse(), s.rail, t.closed); b.sweep(l.p, l.t, up, [...other].reverse(), s.rail, t.closed)
  b.sweep(l.p, l.t, up, [[0.88, 0.12, 0, 1], [-0.88, 0.12, 0, 1]], WATER, t.closed)
  for (const i of spaced(t, 5, 2)) {
    const p = t.pos[i], T = t.tan[i], f = Math.hypot(T[0], T[1]) || 1, g = at.groundAt(p[0], p[1])
    if (p[2] - g < 0.8 || t.flags[i] & IN_STATION) continue
    const legs = [-0.85, 0.85].map((q): V3 => [p[0] + (T[1] / f) * q, p[1] - (T[0] / f) * q, g - 0.3]).filter((q) => !at.taken(q[0], q[1]) && !at.passes(q[0], q[1], 1.7, g - 1, p[2] - 1.5, index, i))
    for (const q of legs) b.beam(q, [q[0], q[1], p[2] - 0.35], 0.2, 0.2, s.post)
    if (legs.length === 2 && p[2] - g > 3) for (let z = 2.6; z < p[2] - g; z += 3) b.beam([legs[0][0], legs[0][1], g + z], [legs[1][0], legs[1][1], g + z], 0.1, 0.18, s.post)
  }
}

/** Down a hillside: two rails on low frames. */
function sledge(t: RideTrack, s: TrackStyle, at: TrackPlace, out: TrackSolids): void {
  const l = lineOf(t, 6), b = out.steel
  for (const x of [-0.24, 0.24]) b.sweep(l.p, l.t, l.u, roundSection(0.045, 5, x, 0), WORN, t.closed)
  for (const i of spaced(t, 3)) { const p = t.pos[i], r = crossV(t.tan[i], t.up[i]), n = out.near(p[0], p[1], false), g = at.groundAt(p[0], p[1]) - 0.2; n.beam(add(p, r, -0.3), add(p, r, 0.3), 0.07, 0.07, s.post); for (const q of [-0.28, 0.28]) { const h = add(p, r, q); n.beam([h[0], h[1], g], h, 0.06, 0.06, s.post) } }
}

/** What the map calls a tunnel, over ground that cannot be opened here: an arched cover with its two mouths. And a roof where it says covered. */
function tunnels(t: RideTrack, at: TrackPlace, out: TrackSolids): void {
  for (const { a, b } of runsOf(t, (f) => (f & IN_TUNNEL) > 0 && !(f & IN_STATION))) {
    const k = thinned(t, a, b + 1, 5)
    // Only where the track is as low as that: a cover nine metres high is no tunnel.
    if (k.length < 2 || k.some((i) => t.pos[i][2] - at.groundAt(t.pos[i][0], t.pos[i][1]) > 4.5)) continue
    const p = k.map((i): V3 => { const q = t.pos[i], g = at.groundAt(q[0], q[1]); return [q[0], q[1], Math.min(g, q[2] - 0.9) - 0.1] }), T = k.map((i): V3 => { const f = Math.hypot(t.tan[i][0], t.tan[i][1]) || 1; return [t.tan[i][0] / f, t.tan[i][1] / f, 0] }), u = p.map((): V3 => [0, 0, 1])
    if (k.every((i) => at.housed(t.pos[i][0], t.pos[i][1]))) continue
    const rise = Math.max(...k.map((i, j) => t.pos[i][2] - p[j][2])) + 2.5
    const shell = (r: number, flip: boolean, n = 12): Array<readonly [number, number, number, number]> => { const s = Array.from({ length: n + 1 }, (_, i) => { const g = (i / n) * Math.PI, c = Math.cos(g), q = Math.sin(g); return [Math.sign(c) * Math.pow(Math.abs(c), 0.7) * r * 2.1, q * r * rise, flip ? -c : c, flip ? -q : q] as const }); return flip ? s.reverse() : s }
    out.timber.sweep(p, T, u, shell(1.14, false), EARTH); out.timber.sweep(p, T, u, shell(1, true), [0.10, 0.095, 0.09])
    // Its ribs, a cast length apart.
    for (let i = a + 2; i < b; i += 4) { const j = k.findIndex((q) => q >= i), o = t.pos[i], base = p[Math.max(0, j)][2], d = T[Math.max(0, j)], h = 0.16; out.near(o[0], o[1], true).sweep([[o[0] - d[0] * h, o[1] - d[1] * h, base], [o[0] + d[0] * h, o[1] + d[1] * h, base]], [d, d], [[0, 0, 1], [0, 0, 1]], shell(1.17, false), FOOTING) }
    // The mouths: a ring as thick as the shell.
    for (const [j, dir] of [[0, -1], [p.length - 1, 1]] as const) {
      const o = p[j], r = crossV(T[j], u[j]), at_ = (x: number, z: number): V3 => [o[0] + r[0] * x, o[1] + r[1] * x, o[2] + z], O = shell(1.14, false), N = shell(1, false)
      for (let i = 0; i < O.length - 1; i++) { const q = [at_(O[i][0], O[i][1]), at_(O[i + 1][0], O[i + 1][1]), at_(N[i + 1][0], N[i + 1][1]), at_(N[i][0], N[i][1])] as const; if (dir > 0) out.timber.quad(q[0], q[1], q[2], q[3], FOOTING); else out.timber.quad(q[3], q[2], q[1], q[0], FOOTING) }
    }
  }
  for (const { a, b } of runsOf(t, (f, i) => (f & UNDER_ROOF) > 0 && !(f & (IN_STATION | IN_TUNNEL)) && !at.housed(t.pos[i][0], t.pos[i][1]))) {
    const k = thinned(t, a, b + 1, 4)
    if (k.length < 2 || b - a < 4 || k.some((i) => t.pos[i][2] - at.groundAt(t.pos[i][0], t.pos[i][1]) > 4)) continue
    const p = k.map((i): V3 => add(t.pos[i], [0, 0, 1], 3.1)), T = k.map((i) => t.tan[i]), u = p.map((): V3 => [0, 0, 1])
    out.steel.sweep(p, T, u, [[2.1, 0, 0.17, 0.98], [0, 0.4, 0.17, 0.98], [0, 0.4, -0.17, 0.98], [-2.1, 0, -0.17, 0.98]], GRATE); out.steel.sweep(p, T, u, [[-2.1, -0.04, 0, -1], [2.1, -0.04, 0, -1]], FOOTING)
    for (let j = 0; j < p.length; j++) for (const q of [-1.9, 1.9]) { const r = crossV(T[j], u[j]), x = p[j][0] + r[0] * q, y = p[j][1] + r[1] * q; if (!at.taken(x, y)) out.steel.beam([x, y, at.groundAt(x, y) - 0.3], [x, y, p[j][2]], 0.12, 0.12, FOOTING) }
  }
}
