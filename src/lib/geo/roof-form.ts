// ─── roof-form ────────────────────────────────────────────────────────────────
// The slopes of a pitched roof over ANY outline, exactly.
//
// The outline is shrunk at an even pace, as rain would find it from the eaves in: every
// wall sweeps the slope that stands on it, two slopes meet in a hip, a valley or a ridge,
// and what is left at the end is the ridge (the straight skeleton). A wall that does not
// move while the others do is a GABLE: the slopes beside it run on over it, and its own
// share of the roof is the triangle of wall under them. So one method gives hips, gables,
// half hips, the crossed gables of an L or a T, and, with the height bent on its way up,
// mansards, gambrels and barrels.
//
// It either covers the whole outline or says no (null): a caller then keeps a flat or a
// simpler roof. A hole or a spike is never an answer.
//
// PURE: metres in, metres out. The ring runs counter-clockwise, no repeated last point.

import * as THREE from 'three'
import type { P2 } from './building-soup'

export type P3 = [number, number, number]

/** The forms this module builds. */
export type RoofFormShape =
  | 'hipped' | 'gabled' | 'half-hipped' | 'gambrel' | 'mansard' | 'truncated' | 'barrel' | 'skillion' | 'saltbox'

export interface RoofFace {
  /** The corners, counter-clockwise from above; z is 0 at the eaves and 1 at the ridge. */
  p: P3[]
  /** The wall this slope drains to. */
  edge: number
}

export interface RoofCrease { a: P3; b: P3; kind: 'ridge' | 'valley' }

export interface RoofForm {
  /** The outline the roof was built on: the one given, without points in the middle of a wall. */
  ring: P2[]
  faces: RoofFace[]
  /** By wall: null where the roof starts at the eaves, else the line of its top, first corner to last. */
  gables: Array<P3[] | null>
  creases: RoofCrease[]
  /** Distance from the eaves to the ridge in plan, metres: the rise over it is the pitch. */
  runM: number
  /** Share of the rise won over the first metre from the wall. */
  footSlope: number
}

export interface RoofFormInput {
  ring: ReadonlyArray<P2>
  shape: RoofFormShape
  /** Walls shared with a neighbour: no slope should drain to them when it can be helped. */
  party?: (a: P2, b: P2) => boolean
  /** Unit direction of the ridge, where the survey states it. */
  ridge?: P2
  /** For a skillion: unit direction pointing downhill. */
  downhill?: P2
}

const EPS = 1e-7
const sub = (a: P2, b: P2): P2 => ({ x: a.x - b.x, y: a.y - b.y })
const cross = (a: P2, b: P2): number => a.x * b.y - a.y * b.x
const dot = (a: P2, b: P2): number => a.x * b.x + a.y * b.y
export function ringAreaM2(r: ReadonlyArray<P2>): number {
  let s = 0
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) s += cross(r[j], r[i])
  return s / 2
}

/** Corners that are none: a point in the middle of a wall, a step of a few centimetres. */
export function plainRing(ring: ReadonlyArray<P2>, tolM = 0.12): P2[] {
  // Repeated corners go first: beside a twin that goes too, a true corner looks like none.
  let r = ring.filter((p, i) => { const q = ring[(i + 1) % ring.length]; return Math.hypot(p.x - q.x, p.y - q.y) >= tolM * 1.5 })
  if (r.length < 3) return ring.slice()
  for (let pass = 0; pass < 4; pass++) {
    const out: P2[] = []
    for (let i = 0; i < r.length; i++) {
      const a = out.length ? out[out.length - 1] : r[(i + r.length - 1) % r.length], p = r[i], b = r[(i + 1) % r.length]
      const ab = sub(b, a), l = Math.hypot(ab.x, ab.y), ap = sub(p, a)
      if (Math.hypot(ap.x, ap.y) < tolM * 1.5) continue
      if (l > 1e-6 && Math.abs(cross(ab, ap)) / l < tolM && dot(ab, ap) > 0 && dot(ab, ap) < l * l) continue
      out.push(p)
    }
    if (out.length === r.length || out.length < 3) return out.length < 3 ? r : out
    r = out
  }
  return r
}

interface Strand { edge: number; wall: boolean; left: P3[]; right: P3[]; mid: P3[] }
interface Item { p: P2; s: Strand }

interface Sweep { strands: Strand[]; creases: RoofCrease[]; endT: number }

/**
 * Shrink the ring until nothing is left. `speed` gives each wall its pace, and from
 * `changeAt` on `speedLater` does. Null when the outline defeats it.
 */
function sweep(ring: P2[], speed: number[], changeAt = Infinity, speedLater = speed): Sweep | null {
  const n = ring.length
  const dir = ring.map((p, i) => { const d = sub(ring[(i + 1) % n], p), l = Math.hypot(d.x, d.y); return { x: d.x / l, y: d.y / l } })
  const inn = dir.map((d) => ({ x: -d.y, y: d.x }))
  let pace = speed, t = 0
  const strands: Strand[] = [], creases: RoofCrease[] = []
  const open = (edge: number, a: P2, b: P2, at: number): Strand => {
    const s: Strand = { edge, wall: pace[edge] === 0, left: [[a.x, a.y, at]], right: [[b.x, b.y, at]], mid: [] }
    strands.push(s); return s
  }
  let loops: Item[][] = [ring.map((p, i) => ({ p, s: open(i, p, ring[(i + 1) % n], 0) }))]
  let endT = 0
  for (let guard = 0; loops.length && guard < 20 * n + 60; guard++) {
    // Loops that have come down to a line are the ridge.
    loops = loops.filter((L) => {
      const area = L.length < 3 ? 0 : ringAreaM2(L.map((v) => v.p))
      let long = 0
      for (const v of L) for (const w of L) long = Math.max(long, Math.hypot(v.p.x - w.p.x, v.p.y - w.p.y))
      if (L.length >= 3 && area > Math.max(1e-5, long * 2e-4)) return true
      endT = Math.max(endT, t)
      if (long > 0.02) {
        let a = L[0], b = L[0], d = 0
        for (const v of L) for (const w of L) { const q = Math.hypot(v.p.x - w.p.x, v.p.y - w.p.y); if (q > d) { d = q; a = v; b = w } }
        creases.push({ a: [a.p.x, a.p.y, t], b: [b.p.x, b.p.y, t], kind: 'ridge' })
      }
      return false
    })
    if (!loops.length) break
    // Two walls that have met back to back: that stretch of them is ridge already.
    let folded = false
    for (const L of loops) for (let i = 0; i < L.length && L.length > 2; i++) {
      const m = L.length, before = L[(i + m - 1) % m], v = L[i], next = L[(i + 1) % m]
      const d0 = dir[before.s.edge], d1 = dir[v.s.edge]
      if (Math.abs(cross(d0, d1)) > 1e-5 || dot(d0, d1) > 0) continue
      const back = Math.hypot(before.p.x - v.p.x, before.p.y - v.p.y), on = Math.hypot(next.p.x - v.p.x, next.p.y - v.p.y)
      const to = on <= back ? next : before
      creases.push({ a: [v.p.x, v.p.y, t], b: [to.p.x, to.p.y, t], kind: 'ridge' })
      if (to === next) { before.s.right.push([next.p.x, next.p.y, t]); L.splice(i, 1) }
      else { v.s.left.push([before.p.x, before.p.y, t]); v.p = before.p; L.splice((i + m - 1) % m, 1) }
      folded = true
      break
    }
    if (folded) continue
    // Everybody's velocity, and the first thing that happens to anybody.
    let dt = changeAt > t ? changeAt - t : Infinity
    let hit: { L: number; i: number; j: number } | null = null
    const vel: P2[][] = []
    for (const [li, L] of loops.entries()) {
      const m = L.length
      const V = L.map((v, i) => {
        const e0 = L[(i + m - 1) % m].s.edge, e1 = v.s.edge, a = inn[e0], b = inn[e1], w0 = pace[e0], w1 = pace[e1]
        const det = cross(a, b)
        if (Math.abs(det) < 1e-5) {
          if (dot(a, b) > 0) return { x: b.x * Math.max(w0, w1), y: b.y * Math.max(w0, w1) }
          return { x: NaN, y: NaN }
        }
        return { x: (w0 * b.y - w1 * a.y) / det, y: (a.x * w1 - b.x * w0) / det }
      })
      if (V.some((v) => !Number.isFinite(v.x))) return null
      vel.push(V)
      for (let i = 0; i < m; i++) {
        const j = (i + 1) % m, d = dir[L[i].s.edge]
        const len = dot(sub(L[j].p, L[i].p), d), rate = dot(sub(V[j], V[i]), d)
        if (rate < -EPS) {
          const at = Math.max(0, -len / rate)
          if (at < dt - 1e-9) { dt = at; hit = { L: li, i, j: -1 } }
        }
      }
      if (m < 4) continue
      for (let i = 0; i < m; i++) {
        const before = L[(i + m - 1) % m].s.edge
        if (cross(dir[before], dir[L[i].s.edge]) > -1e-4) continue
        for (let j = 0; j < m; j++) {
          if (j === i || j === (i + m - 1) % m) continue
          const e = L[j].s.edge, k = (j + 1) % m
          const gap = dot(sub(L[i].p, L[j].p), inn[e]), close = pace[e] - dot(V[i], inn[e])
          if (close < EPS || gap < -1e-6) continue
          const at = Math.max(0, gap / close)
          if (at >= dt - 1e-9) continue
          const q = { x: L[i].p.x + V[i].x * at, y: L[i].p.y + V[i].y * at }
          const a = { x: L[j].p.x + V[j].x * at, y: L[j].p.y + V[j].y * at }, b = { x: L[k].p.x + V[k].x * at, y: L[k].p.y + V[k].y * at }
          if (dot(sub(q, a), dir[e]) < -1e-5 || dot(sub(b, q), dir[e]) < -1e-5) continue
          dt = at; hit = { L: li, i, j }
        }
      }
    }
    if (!Number.isFinite(dt)) return null
    t += dt
    for (const [li, L] of loops.entries()) {
      const m = L.length, was = L.map((v) => v.p)
      for (let i = 0; i < m; i++) L[i].p = { x: was[i].x + vel[li][i].x * dt, y: was[i].y + vel[li][i].y * dt }
      if (dt > 1e-9) for (let i = 0; i < m; i++) {
        const s = L[i].s, q = L[(i + 1) % m], before = L[(i + m - 1) % m].s
        s.left.push([L[i].p.x, L[i].p.y, t]); s.right.push([q.p.x, q.p.y, t])
        if (!s.wall && !before.wall) creases.push({
          a: [was[i].x, was[i].y, t - dt], b: [L[i].p.x, L[i].p.y, t],
          kind: cross(dir[before.edge], dir[s.edge]) > 0 ? 'ridge' : 'valley',
        })
      }
    }
    if (!hit) {
      // The gables lean in from here.
      pace = speedLater
      for (const L of loops) for (let i = 0; i < L.length; i++) L[i].s = open(L[i].s.edge, L[i].p, L[(i + 1) % L.length].p, t)
      continue
    }
    const L = loops[hit.L], m = L.length
    if (hit.j < 0) {
      // A wall has run out: its neighbours meet.
      const j = (hit.i + 1) % m, a = L[hit.i].p, b = L[j].p
      if (Math.hypot(a.x - b.x, a.y - b.y) > 0.05) return null
      L.splice(hit.i, 1)
      continue
    }
    // An inside corner has reached the wall across: two rooms from here on.
    const q = L[hit.i].p, s = L[hit.j].s
    s.mid.push([q.x, q.y, t])
    const run = (from: number, to: number): Item[] => { const r: Item[] = []; for (let k = from; ; k = (k + 1) % m) { r.push(L[k]); if (k === to) return r } }
    const one = run(hit.i, hit.j), two = run((hit.j + 1) % m, (hit.i + m - 1) % m)
    const first: Item[] = one.map((v) => ({ ...v })), second: Item[] = [{ p: q, s }, ...two.map((v) => ({ ...v }))]
    first[first.length - 1].s = open(s.edge, first[first.length - 1].p, q, t)
    second[0].s = open(s.edge, q, second[1]?.p ?? q, t)
    loops.splice(hit.L, 1, first, second)
  }
  return loops.length ? null : { strands, creases, endT }
}

const lerp3 = (a: P3, b: P3, k: number): P3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]

/** The part of a polygon between two heights. */
function between(poly: P3[], lo: number, hi: number): P3[] {
  const cut = (ps: P3[], keep: (z: number) => boolean, z: number): P3[] => {
    const out: P3[] = []
    for (let i = 0; i < ps.length; i++) {
      const a = ps[i], b = ps[(i + 1) % ps.length], ka = keep(a[2]), kb = keep(b[2])
      if (ka) out.push(a)
      if (ka !== kb) { const c = lerp3(a, b, (z - a[2]) / (b[2] - a[2])); c[2] = z; out.push(c) }
    }
    return out
  }
  return cut(cut(poly, (z) => z >= lo - 1e-9, lo), (z) => z <= hi + 1e-9, hi)
}

/** The height won by share of the way in: straight, or bent. Pairs of (way, height). */
const PROFILES: Partial<Record<RoofFormShape, ReadonlyArray<readonly [number, number]>>> = {
  gambrel: [[0, 0], [0.42, 0.72], [1, 1]],
  truncated: [[0, 0], [0.55, 1], [1, 1]],
  barrel: Array.from({ length: 7 }, (_, i) => { const a = (i / 6) * (Math.PI / 2); return [1 - Math.cos(a), Math.sin(a)] as const }),
}
/** A mansard's steep side takes about this much of the plan, whatever the depth of the house. */
const MANSARD_RUN_M = 1.5

function shapeProfile(shape: RoofFormShape, runM: number): ReadonlyArray<readonly [number, number]> {
  if (shape === 'mansard') { const k = Math.min(0.6, MANSARD_RUN_M / runM); return [[0, 0], [k, 0.8], [1, 1]] }
  return PROFILES[shape] ?? [[0, 0], [1, 1]]
}

function bend(prof: ReadonlyArray<readonly [number, number]>, k: number): number {
  for (let i = 1; i < prof.length; i++) if (k <= prof[i][0] + 1e-9) {
    const [x0, y0] = prof[i - 1], [x1, y1] = prof[i]
    return y0 + ((y1 - y0) * (k - x0)) / Math.max(1e-9, x1 - x0)
  }
  return 1
}

/** Which walls carry a gable, once the roof with every wall sloping is known. */
function gableWalls(ring: P2[], hips: Sweep, party: boolean[], ridge: P2 | undefined, loose = false): boolean[] {
  const n = ring.length
  const dir = ring.map((p, i) => { const d = sub(ring[(i + 1) % n], p), l = Math.hypot(d.x, d.y); return { x: d.x / l, y: d.y / l, l } })
  const box = n === 4 || (n < 7 && Math.abs(ringAreaM2(ring)) > 0)
  // A wall whose slope is a triangle is the end of a wing.
  const ends = ring.map((_, i) => {
    const mine = hips.strands.filter((s) => s.edge === i && !s.wall)
    if (mine.length !== 1) return false
    const s = mine[0], a = s.left[s.left.length - 1], b = s.right[s.right.length - 1]
    const before = dir[(i + n - 1) % n], after = dir[(i + 1) % n]
    return Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.25 && cross(before, dir[i]) > 0.5 && cross(dir[i], after) > 0.5 && dot(before, after) < -0.8
  })
  if (n === 4 && box) {
    // Ends or sides: what is said, then where the neighbours stand, then the longer way.
    let along: boolean
    if (ridge) along = Math.abs(dot(dir[0], ridge)) >= Math.abs(dot(dir[1], ridge))
    else {
      const p02 = +party[0] + +party[2], p13 = +party[1] + +party[3]
      along = p02 !== p13 ? p13 > p02 : dir[0].l + dir[2].l >= dir[1].l + dir[3].l
    }
    return along ? [false, true, false, true] : [true, false, true, false]
  }
  // A front with a step or a bay in it has its gable on the longest piece.
  if (ridge && loose) {
    const across = dir.map((d) => (Math.abs(dot(d, ridge)) < 0.35 ? d.l * Math.sign(cross(ridge, d)) : 0))
    const to = Math.max(...across), fro = Math.min(...across)
    return across.map((l) => Math.abs(l) > 2 && (l === to || l === fro))
  }
  if (ridge) return ring.map((_, i) => Math.abs(dot(dir[i], ridge)) < 0.35 && cross(dir[(i + n - 1) % n], dir[i]) > 0.3 && cross(dir[i], dir[(i + 1) % n]) > 0.3)
  // A shared wall is a gable too, while two walls that face apart are left to drain to.
  const out = ends.map((e, i) => e || party[i])
  const free = dir.filter((_, i) => !out[i])
  const opposed = free.some((a) => free.some((b) => dot(a, b) < -0.7 && a.l > 2 && b.l > 2))
  return opposed ? out : ends
}

/** The way the ridge of a house that is all but a rectangle runs: a chamfer or a step does not turn its roof. */
function boxAxis(ring: P2[], party: boolean[]): P2 | undefined {
  const walls = ring.map((p, i) => { const d = sub(ring[(i + 1) % ring.length], p), l = Math.hypot(d.x, d.y); return { x: d.x / l, y: d.y / l, l, shared: party[i] } })
  const u = walls.reduce((p, q) => (q.l > p.l ? q : p)), v = { x: -u.y, y: u.x }
  const a = ring.map((p) => dot(p, u)), c = ring.map((p) => dot(p, v))
  const long = Math.max(...a) - Math.min(...a), wide = Math.max(...c) - Math.min(...c)
  if (ringAreaM2(ring) < 0.86 * long * wide) return undefined
  // From one shared wall to the other, else the longer way.
  const shared = (d: P2): number => walls.reduce((s, w) => s + (w.shared && Math.abs(dot(w, d)) < 0.35 ? w.l : 0), 0)
  const pu = shared(u), pv = shared(v)
  return Math.abs(pu - pv) > 2 ? (pu > pv ? u : v) : long >= wide ? { x: u.x, y: u.y } : v
}

/**
 * The roof of `shape` over the ring, or null when it cannot be made whole.
 */
export function roofForm({ ring: given, shape, party, ridge, downhill }: RoofFormInput): RoofForm | null {
  const ring = plainRing(given)
  const n = ring.length, area = ringAreaM2(ring), all = ringAreaM2(given)
  if (n < 3 || n > 60 || !(area > 4) || Math.abs(area - all) > Math.max(0.6, all * 0.03)) return null
  if (shape === 'skillion') return leanTo(ring, downhill ?? { x: 0, y: -1 })
  const even = ring.map(() => 1)
  const hips = sweep(ring, even)
  if (!hips) return null
  let done = hips
  const wantsGables = shape === 'gabled' || shape === 'half-hipped' || shape === 'gambrel' || shape === 'barrel' || shape === 'saltbox'
  if (wantsGables) {
    const own = ring.map((p, i) => party?.(p, ring[(i + 1) % n]) ?? false)
    // Two walls in one line at two paces have no corner between them.
    const axis = n > 4 ? ridge ?? boxAxis(ring, own) : undefined
    // The simple way first, then what the outline itself says.
    for (const loose of axis ? [true, false] : [false]) {
    const g = gableWalls(ring, hips, own, loose ? axis : ridge, loose)
    const line = (i: number): boolean => { const a = sub(ring[(i + 1) % n], ring[i]), b = sub(ring[(i + 2) % n], ring[(i + 1) % n]); return Math.abs(cross(a, b)) < 0.12 * Math.hypot(a.x, a.y) * Math.hypot(b.x, b.y) && dot(a, b) > 0 }
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i < n; i++) if (line(i) && g[i] !== g[(i + 1) % n]) g[i] = g[(i + 1) % n] = false
    if (g.some(Boolean) && !g.every(Boolean)) {
      const still = g.map((x): number => (x ? 0 : 1))
      // A ridge nearer to one side: that slope is the steep one, and both start level.
      if (shape === 'saltbox' && n === 4) still[g[0] ? 1 : 0] = 0.5
      const full = sweep(ring, still)
      // A gable that lets the ridge climb far past the hipped one is a slope with no other side.
      if (full && whole(full, area) && full.endT < hips.endT * (shape === 'saltbox' ? 4 : 2.6) + 0.5) {
        done = shape === 'half-hipped' ? sweep(ring, still, full.endT * 0.55, even) ?? full : full
        break
      }
    }
    }
  }
  if (!whole(done, area)) return null
  const runM = done.endT
  if (!(runM > 0.3)) return null
  const prof = shapeProfile(shape, runM)
  const h = (t: number): number => bend(prof, Math.min(1, t / runM))
  const faces: RoofFace[] = []
  const gables: Array<P3[] | null> = ring.map(() => null)
  for (const s of done.strands) {
    if (s.wall) {
      const line = gables[s.edge]
      const mine = bent([...s.left, ...s.mid, ...s.right.slice().reverse()], prof, runM)
      if (!line) gables[s.edge] = mine
      continue
    }
    const poly = tidy([...s.left.slice().reverse(), ...s.right, ...s.mid.slice().reverse()])
    if (poly.length < 3) continue
    for (let k = 1; k < prof.length; k++) {
      const part = prof.length === 2 ? poly : tidy(between(poly, prof[k - 1][0] * runM, prof[k][0] * runM))
      if (part.length >= 3) faces.push({ p: part.map((q) => [q[0], q[1], h(q[2])]), edge: s.edge })
    }
  }
  const creases = done.creases.flatMap((c) => {
    const line = bent([c.a, c.b], prof, runM)
    return line.slice(1).map((b, i): RoofCrease => ({ a: line[i], b, kind: c.kind }))
  }).filter((c) => Math.hypot(c.a[0] - c.b[0], c.a[1] - c.b[1]) > 0.05)
  return { ring, faces, gables, creases, runM, footSlope: prof[1][1] / (prof[1][0] * runM) }
}

/** A line with heights in metres of way, given its bends and turned into shares of the rise. */
function bent(line: P3[], prof: ReadonlyArray<readonly [number, number]>, runM: number): P3[] {
  const out: P3[] = []
  for (let i = 0; i < line.length; i++) {
    out.push(line[i])
    const a = line[i], b = line[i + 1]
    if (!b) continue
    const at = prof.slice(1, -1).map(([x]) => (x * runM - a[2]) / (b[2] - a[2])).filter((k) => k > 1e-6 && k < 1 - 1e-6).sort((p, q) => p - q)
    for (const k of at) out.push(lerp3(a, b, k))
  }
  return tidy(out, false).map((q) => [q[0], q[1], bend(prof, Math.min(1, q[2] / runM))])
}

/** Without repeated points. */
function tidy(p: P3[], closed = true): P3[] {
  const out: P3[] = []
  for (const q of p) {
    const o = out[out.length - 1]
    if (!o || Math.hypot(q[0] - o[0], q[1] - o[1]) + Math.abs(q[2] - o[2]) > 2e-4) out.push(q)
  }
  if (closed && out.length > 1) {
    const a = out[0], b = out[out.length - 1]
    if (Math.hypot(a[0] - b[0], a[1] - b[1]) + Math.abs(a[2] - b[2]) <= 2e-4) out.pop()
  }
  return out
}

/** Whether the slopes cover the outline, all of it and once. */
function whole(s: Sweep, area: number): boolean {
  let sum = 0
  for (const q of s.strands) {
    if (q.wall) continue
    const a = ringAreaM2([...q.left.slice().reverse(), ...q.right, ...q.mid.slice().reverse()].map(([x, y]) => ({ x, y })))
    if (!Number.isFinite(a) || a < -0.02) return false
    sum += a
  }
  return Math.abs(sum - area) < Math.max(0.08, area * 0.004)
}

/** One plane from a low side to a high one. */
function leanTo(ring: P2[], down: P2): RoofForm {
  const way = ring.map((p) => -dot(p, down)), lo = Math.min(...way), run = Math.max(0.3, Math.max(...way) - lo)
  const z = way.map((w) => (w - lo) / run)
  const face: P3[] = ring.map((p, i) => [p.x, p.y, z[i]])
  return {
    ring, faces: [{ p: face, edge: 0 }], creases: [], runM: run, footSlope: 1 / run,
    gables: ring.map((_, i) => [face[i], face[(i + 1) % ring.length]]),
  }
}

/** A face cut into triangles, each counter-clockwise from above. */
export function faceTriangles(p: ReadonlyArray<P3>): Array<[number, number, number]> {
  if (p.length === 3) return [[0, 1, 2]]
  const flat = p.map(([x, y]) => new THREE.Vector2(x, y))
  return THREE.ShapeUtils.triangulateShape(flat, []).map(([a, b, c]) => {
    const up = (flat[b].x - flat[a].x) * (flat[c].y - flat[a].y) - (flat[b].y - flat[a].y) * (flat[c].x - flat[a].x)
    return up >= 0 ? [a, b, c] : [a, c, b]
  })
}
