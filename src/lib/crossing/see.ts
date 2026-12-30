// Where to stand so that a crossing is understood: both elements seen, each in
// its colour, and the place where they meet in sight. It is measured and not
// guessed: the two are drawn very small from many places and the dots of each
// one are counted. Pure, without a graphics card, so a test can say if the
// floor hides the bolt.

import { buildBvh, bvhDistance, nearestOn } from '../clash/geometry'

export type V3 = readonly [number, number, number]
/** Triangles, nine numbers each, metres. */
export type Tris = Float32Array | Float64Array
export interface Stand { p: V3; t: V3 }
/** How the pair is drawn: both solid, or the first (0) or the second (1) see-through because it hides the other. */
export type How = 'solid' | 0 | 1
export interface Look {
  of: number
  /** Dots of each one that are in sight, both solid. */
  seen: [number, number]
  /** Dots of each one as if the other were not there. */
  whole: [number, number]
  /** Dots of each one where the other is neither in front nor behind. */
  alone: [number, number]
  /** Nothing of the two is in front of the point where they meet. */
  clear: boolean
  /** Dots where one ends and the other starts. */
  line: number
  /** With `gap`: how much of the way from one to the other has nothing drawn over it or behind it, is long enough to be seen and has room around. 0 to 1. */
  open: number
}
export interface Choice extends Stand { how: How; look: Look; /** Share of the picture that each one has, 0 to 1. */ share: [number, number] }

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const unit = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l] }
const NEAR = 0.05, far = Infinity, STEPS = 12

interface Eye { p: V3; r: V3; u: V3; f: V3; kx: number; ky: number; w: number; h: number }
function eyeOf(s: Stand, fovDeg: number, aspect: number, w: number): Eye {
  const f = unit(sub(s.t, s.p)), side = Math.abs(f[1]) > 0.999 ? [1, 0, 0] as const : unit(cross(f, [0, 1, 0])), h = Math.max(8, Math.round(w / aspect)), k = 1 / Math.tan((fovDeg * Math.PI) / 360)
  return { p: s.p, r: side, u: cross(side, f), f, kx: (k / aspect) * (w / 2), ky: k * (h / 2), w, h }
}
/** One over the distance of the nearest surface at each dot; 0 where there is none. */
function draw(tris: Tris, e: Eye, out: Float32Array): void {
  const q = new Float64Array(12), { p, r, u, f } = e
  for (let i = 0; i + 8 < tris.length; i += 9) {
    let behind = 0
    for (let k = 0; k < 3; k++) {
      const x = tris[i + k * 3] - p[0], y = tris[i + k * 3 + 1] - p[1], z = tris[i + k * 3 + 2] - p[2]
      q[k * 3] = x * r[0] + y * r[1] + z * r[2]; q[k * 3 + 1] = x * u[0] + y * u[1] + z * u[2]; q[k * 3 + 2] = x * f[0] + y * f[1] + z * f[2]
      if (q[k * 3 + 2] < NEAR) behind++
    }
    if (behind === 3) continue
    if (!behind) { fill(q, 0, 3, 6, e, out); continue }
    // Part of it is behind the eye: what is in front is one triangle or two.
    const pts: number[] = []
    for (let k = 0; k < 3; k++) {
      const a = k * 3, b = ((k + 1) % 3) * 3, za = q[a + 2], zb = q[b + 2]
      if (za >= NEAR) pts.push(q[a], q[a + 1], za)
      if (za >= NEAR !== zb >= NEAR) { const t = (NEAR - za) / (zb - za); pts.push(q[a] + (q[b] - q[a]) * t, q[a + 1] + (q[b + 1] - q[a + 1]) * t, NEAR) }
    }
    for (let k = 3; k + 5 < pts.length; k += 3) fill(pts, 0, k, k + 3, e, out)
  }
}
function fill(q: ArrayLike<number>, a: number, b: number, c: number, e: Eye, out: Float32Array): void {
  const { kx, ky, w, h } = e, ia = 1 / q[a + 2], ib = 1 / q[b + 2], ic = 1 / q[c + 2]
  const ax = w / 2 + q[a] * ia * kx, ay = h / 2 - q[a + 1] * ia * ky, bx = w / 2 + q[b] * ib * kx, by = h / 2 - q[b + 1] * ib * ky, cx = w / 2 + q[c] * ic * kx, cy = h / 2 - q[c + 1] * ic * ky
  const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)
  if (!area) return
  const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - 0.5)), x1 = Math.min(w - 1, Math.floor(Math.max(ax, bx, cx) - 0.5)), y0 = Math.max(0, Math.ceil(Math.min(ay, by, cy) - 0.5)), y1 = Math.min(h - 1, Math.floor(Math.max(ay, by, cy) - 0.5))
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const px = x + 0.5, py = y + 0.5, wb = ((px - ax) * (cy - ay) - (py - ay) * (cx - ax)) / area, wc = ((bx - ax) * (py - ay) - (by - ay) * (px - ax)) / area
    if (wb < 0 || wc < 0 || wb + wc > 1) continue
    const z = ia + wb * (ib - ia) + wc * (ic - ia), k = y * w + x
    if (z > out[k]) out[k] = z
  }
}

export interface Lens { fovDeg: number; aspect: number; slack?: number; w?: number; /** The air between the two. */ gap?: Gap; /** The other ones of the same decision, by colour: they tint what is behind them. */ veil?: readonly [Tris | null, Tris | null] }
/** What is seen of `a` and `b` from there. `at`: where they cross; `slack`: metres of the two that may be in front of it. */
export function lookFrom(a: Tris, b: Tris, s: Stand, at: V3, o: Lens): Look {
  const e = eyeOf(s, o.fovDeg, o.aspect, o.w ?? 64), n = e.w * e.h, za = new Float32Array(n), zb = new Float32Array(n)
  draw(a, e, za); draw(b, e, zb)
  const veil = (o.veil ?? []).map((t) => { if (!t?.length) return null; const z = new Float32Array(n); draw(t, e, z); return z })
  /** Behind one of the other colour it is not in its own colour any more. */
  const clean = (k: number, side: 0 | 1): boolean => !(veil[1 - side] && veil[1 - side]![k] > (side ? zb : za)[k])
  const seen: [number, number] = [0, 0], whole: [number, number] = [0, 0], alone: [number, number] = [0, 0]
  let line = 0
  const who = (k: number): number => (za[k] || zb[k] ? (za[k] >= zb[k] ? 1 : 2) : 0)
  for (let k = 0; k < n; k++) {
    const x = who(k)
    if (za[k] && clean(k, 0)) { whole[0]++; if (x === 1) seen[0]++; if (!zb[k]) alone[0]++ }
    if (zb[k] && clean(k, 1)) { whole[1]++; if (x === 2) seen[1]++; if (!za[k]) alone[1]++ }
    if (x && k % e.w && who(k - 1) === 3 - x) line++
    if (x && k >= e.w && who(k - e.w) === 3 - x) line++
  }
  const dotOf = (q: V3): { x: number; y: number; z: number; in: boolean } => { const d = sub(q, e.p), z = dot(d, e.f), x = e.w / 2 + (dot(d, e.r) / z) * e.kx, y = e.h / 2 - (dot(d, e.u) / z) * e.ky; return { x: Math.floor(x), y: Math.floor(y), z, in: z > NEAR && x >= 0 && y >= 0 && x < e.w && y < e.h } }
  let open = 0
  if (o.gap) {
    const { from, to } = o.gap, ends = [dotOf(from), dotOf(to)]
    // Not its two ends, that are on the pieces.
    for (let i = 1; i <= STEPS; i++) { const m = i / (STEPS + 1), q = dotOf(from.map((c, k) => c + (to[k] - c) * m) as unknown as V3); if (q.in && !za[q.y * e.w + q.x] && !zb[q.y * e.w + q.x]) open += 1 / STEPS }
    const long = Math.hypot(ends[0].x - ends[1].x, ends[0].y - ends[1].y)
    open *= Math.min(1, long / (0.07 * e.w))
    // Room around it too: seen level, a duct that goes round a post still looks as if it went across it, and the way is a slit over its edge.
    if (open) {
      const mx = Math.round((ends[0].x + ends[1].x) / 2), my = Math.round((ends[0].y + ends[1].y) / 2), want = Math.max(1, Math.min(0.3 * long, 0.12 * e.w)), r = Math.ceil(want)
      let room = want
      for (let y = Math.max(0, my - r); y <= Math.min(e.h - 1, my + r); y++) for (let x = Math.max(0, mx - r); x <= Math.min(e.w - 1, mx + r); x++) if (za[y * e.w + x] || zb[y * e.w + x]) room = Math.min(room, Math.hypot(x - mx, y - my))
      open *= 0.3 + 0.7 * (room / want)
    }
  }
  const { x, y, z, in: inside } = dotOf(at), front = inside ? Math.max(za[y * e.w + x], zb[y * e.w + x]) : 0
  return { of: n, seen, whole, alone, clear: inside && (!front || 1 / front >= z - (o.slack ?? 0.15)), line, open }
}

/** Only what can be in the picture or in front of it: a terrain has a hundred thousand triangles far from here. */
export function near(tris: Tris, at: V3, r: number, most = 24_000): Tris {
  const keep: number[] = []
  for (let i = 0; i + 8 < tris.length; i += 9) {
    let ok = true
    for (let k = 0; k < 3 && ok; k++) ok = Math.min(tris[i + k], tris[i + 3 + k], tris[i + 6 + k]) <= at[k] + r && Math.max(tris[i + k], tris[i + 3 + k], tris[i + 6 + k]) >= at[k] - r
    if (ok) keep.push(i)
  }
  if (keep.length > most) {
    const size = (i: number): number => { let m = 0; for (let k = 0; k < 3; k++) m += Math.max(tris[i + k], tris[i + 3 + k], tris[i + 6 + k]) - Math.min(tris[i + k], tris[i + 3 + k], tris[i + 6 + k]); return m }
    keep.sort((x, y) => size(y) - size(x)); keep.length = most
  }
  const out = new Float32Array(keep.length * 9)
  keep.forEach((i, k) => out.set(tris.subarray(i, i + 9), k * 9))
  return out
}
export function boxOf(tris: Tris): { min: V3; max: V3 } | null {
  if (tris.length < 9) return null
  const min = [far, far, far], max = [-far, -far, -far]
  for (let i = 0; i < tris.length; i++) { const k = i % 3; if (tris[i] < min[k]) min[k] = tris[i]; if (tris[i] > max[k]) max[k] = tris[i] }
  return { min: min as unknown as V3, max: max as unknown as V3 }
}

/** Share of the picture that each one needs to be found at a glance. */
export const ENOUGH = 0.03
/** Below this it is a dot: another way has to be found. */
export const LEAST_SHARE = 0.004
/** Two that do not touch: the air between them, from where to where. */
export interface Gap { d: number; from: V3; to: V3 }
/** They as they are when there is air between them. */
export interface Free { a: Tris; b: Tris; gap: Gap }
const AROUND = [0, 30, -30, 60, -60, 95, -95, 130, -130, 180], UP: ReadonlyArray<readonly [number, number]> = [[28, 0], [14, 0.1], [48, 0.1], [74, 0.45], [-22, 1.7]], FAR: ReadonlyArray<readonly [number, number]> = [[1, 0], [0.55, 0.25], [1.9, 0.2], [3, 0.45]]
/** Dots of each one that keep its own colour. The see-through one, only where it is alone: behind the other it is hidden, in front it is a mix. */
export const shown = (l: Look, how: How): [number, number] => (how === 'solid' ? l.seen : how === 0 ? [l.alone[0], l.whole[1]] : [l.whole[0], l.alone[1]])
const sat = (n: number, enough: number): number => Math.min(1, n / enough)

function mark(l: Look, how: How): number {
  const need = ENOUGH * l.of, got = shown(l, how)
  const fills = Math.max(...got) / l.of, least = Math.min(...got) / l.of
  return 2 * sat(got[0], need) + 2 * sat(got[1], need) + (least < LEAST_SHARE ? -3 : 0) + (how !== 'solid' ? 0.6 : l.clear ? 1.5 : 0) + 0.8 * sat(l.line, 10) - (how === 'solid' ? 4 * Math.max(0, fills - 0.5) : 2 * Math.max(0, fills - 0.7)) - (how === 'solid' ? 0 : 0.4)
}

/** How to draw two that do not touch: solid, or it would look as if one still went into the other. Only when one hides the other, see-through: a thin pipe takes few dots and nobody hides it. */
export function howFrom(l: Look): How { return [0, 1].every((k) => l.seen[k] >= (ENOUGH / 2) * l.of || (l.whole[k] > 0 && l.seen[k] >= 0.6 * l.whole[k])) ? 'solid' : mark(l, 0) >= mark(l, 1) ? 0 : 1 }

/** From here, is the air between them seen? The way from one to the other with nothing on it, and one beside the other rather than behind. A duct that goes round a post is partly behind it from anywhere: what tells is the empty place. 0 to 2. */
function air(l: Look): number {
  const least = Math.min(...l.whole)
  if (least < LEAST_SHARE * l.of) return 0
  return (1.6 * l.open + 0.4 * (1 - Math.min(1, (4 * (l.whole[0] - l.alone[0])) / least))) * sat(least, ENOUGH * l.of)
}

/** Degrees over (or under) the air from which a way round is seen as one. */
const OVER = 18
/** Air that goes sideways, seen level: what goes round is a line in front of the other, as if it still went across it. 1 when level, 0 from high enough. */
function level(p: V3, g: Gap): number {
  if (Math.abs(g.to[1] - g.from[1]) > 0.5 * g.d) return 0
  const d = sub(p, g.from.map((c, k) => (c + g.to[k]) / 2) as unknown as V3), up = (Math.atan2(Math.abs(d[1]), Math.hypot(d[0], d[2])) * 180) / Math.PI
  return Math.max(0, 1 - up / OVER)
}

/**
 * The best place to look from. `from`: degrees of the side to prefer (the one
 * outside the building); `r`: metres around the point that have to fit; `free`:
 * the same two in the version where they do not touch, which is seen from the
 * same place: there the air between them has to be in sight.
 */
export function choose(a: Tris, b: Tris, at: V3, o: Lens & { from: number; r: number; free?: Free }): Choice | null {
  const half = Math.atan(Math.tan((o.fovDeg * Math.PI) / 360) * Math.min(1, o.aspect)), back = (o.r * 1.15) / Math.sin(half), all = back * 3 + o.r
  const na = near(a, at, all), nb = near(b, at, all), veil = (o.veil ?? []).map((x) => x && near(x, at, all, 4000)) as unknown as Lens['veil']
  if (!na.length || !nb.length) return null
  const fa = o.free && near(o.free.a, at, all), fb = o.free && near(o.free.b, at, all)
  // The middle of the small one and where they meet: both in the picture.
  const boxes = [na, nb].map((x) => boxOf(x)!), size = boxes.map((x) => Math.hypot(...sub(x.max, x.min))), s = boxes[size[0] <= size[1] ? 0 : 1]
  const t = at.map((c, k) => c + Math.max(-o.r * 0.5, Math.min(o.r * 0.5, ((s.min[k] + s.max[k]) / 2 - c) * 0.6))) as unknown as V3
  // Many triangles, fewer places: it has to be answered before anybody notices.
  const turns = na.length + nb.length > 90_000 ? AROUND.filter((_, k) => !(k % 3)) : AROUND
  type Try = Choice & { score: number; turn: number; up: readonly [number, number] }
  const list: Try[] = [], test = (turn: number, up: readonly [number, number], reach: readonly [number, number]): void => {
    const az = ((o.from + turn) * Math.PI) / 180, el = (up[0] * Math.PI) / 180, d = back * reach[0], p: V3 = [t[0] + d * Math.cos(el) * Math.cos(az), t[1] + d * Math.sin(el), t[2] + d * Math.cos(el) * Math.sin(az)]
    const look = lookFrom(na, nb, { p, t }, at, { ...o, veil, w: 56 }), cost = 0.35 * (Math.abs(turn) / 90) + up[1] + reach[1] - (fa?.length && fb?.length ? 1.5 * air(lookFrom(fa, fb, { p, t }, at, { fovDeg: o.fovDeg, aspect: o.aspect, w: 96, gap: o.free!.gap })) - 2 * level(p, o.free!.gap) : 0)
    for (const how of ['solid', 0, 1] as const) list.push({ p, t, how, look, turn, up, share: shown(look, how).map((x) => x / look.of) as [number, number], score: mark(look, how) - cost })
  }
  for (const turn of turns) for (const up of UP) test(turn, up, FAR[0])
  // The best ones, also from closer and from further away.
  const done = new Set<string>()
  for (const x of [...list].sort((m, n) => n.score - m.score)) {
    if (done.size >= 5) break
    const key = `${x.turn}|${x.up[0]}`
    if (!done.has(key)) { done.add(key); for (const reach of FAR.slice(1)) test(x.turn, x.up, reach) }
  }
  return list.reduce((x, y) => (y.score > x.score ? y : x))
}

/** Is the point in the solid? Three ways of looking, two have to say so: a mesh that is not closed misleads one. */
function inside(t: Tris, p: V3): boolean {
  const ways: V3[] = [[1, 1.3e-4, 2.7e-4], [1.7e-4, 1, 3.1e-4], [2.3e-4, 1.1e-4, 1]]
  return ways.filter((d) => {
    let hits = 0
    for (let i = 0; i + 8 < t.length; i += 9) {
      const o: V3 = [t[i], t[i + 1], t[i + 2]], u = sub([t[i + 3], t[i + 4], t[i + 5]], o), v = sub([t[i + 6], t[i + 7], t[i + 8]], o), n = cross(d, v), k = dot(u, n)
      if (Math.abs(k) < 1e-12) continue
      const s = sub(p, o), x = dot(s, n) / k, q = cross(s, u), y = dot(d, q) / k
      if (x >= 0 && y >= 0 && x + y <= 1 && dot(v, q) / k > 0) hits++
    }
    return hits % 2 === 1
  }).length >= 2
}
/** One of the two is not there where they are said to meet: nothing of it within `gap` metres and the point is not in it. The search reads the file, the picture reads the model on the screen, and they may differ. */
export const apart = (a: Tris, b: Tris, at: V3, gap = 0.5): boolean => [a, b].some((t) => !near(t, at, gap).length && !inside(t, at))

/** Metres: further than this nobody asks how far. Triangles: more are not measured while somebody waits. */
const FAR_APART = 5, MOST_MEASURED = 100_000 * 9
/** The air between the two as they are drawn, whole. Null when they touch, when one is in the other, or when it is not known. */
export function gapOf(a: Tris, b: Tris): Gap | null {
  if (a.length < 9 || b.length < 9 || a.length > MOST_MEASURED || b.length > MOST_MEASURED) return null
  const got = bvhDistance(buildBvh(a as Float32Array), buildBvh(b as Float32Array), FAR_APART)
  if (!got || got.distance < 0.001 || inside(b, [a[0], a[1], a[2]]) || inside(a, [b[0], b[1], b[2]])) return null
  const from = nearestOn(a, got.point), to = nearestOn(b, got.point)
  return from && to ? { d: got.distance, from, to } : null
}

/** Where the surfaces of the two cut each other, as segments (six numbers each), near the point. Nothing for faces that only touch. */
export function cutLines(a: Tris, b: Tris, at: V3, r: number, most = 1500): Float32Array {
  const A = near(a, at, r, most), B = near(b, at, r, most), out: number[] = [], bb = new Float64Array((B.length / 9) * 6)
  for (let j = 0; j < B.length; j += 9) for (let k = 0; k < 3; k++) { const o = (j / 9) * 6 + k; bb[o] = Math.min(B[j + k], B[j + 3 + k], B[j + 6 + k]); bb[o + 3] = Math.max(B[j + k], B[j + 3 + k], B[j + 6 + k]) }
  const at3 = (t: Tris, i: number): V3 => [t[i], t[i + 1], t[i + 2]]
  /** Where the plane of one goes through the sides of the other. */
  const through = (t: readonly V3[], n: V3, c: V3): V3[] => {
    const d = t.map((x) => dot(sub(x, c), n)), cut: V3[] = []
    for (let k = 0; k < 3; k++) { const m = (k + 1) % 3; if (d[k] > 0 !== d[m] > 0) { const s = d[k] / (d[k] - d[m]); cut.push([0, 1, 2].map((q) => t[k][q] + (t[m][q] - t[k][q]) * s) as unknown as V3) } }
    return cut
  }
  for (let i = 0; i < A.length; i += 9) {
    const ta = [at3(A, i), at3(A, i + 3), at3(A, i + 6)], lo = [0, 1, 2].map((k) => Math.min(ta[0][k], ta[1][k], ta[2][k])), hi = [0, 1, 2].map((k) => Math.max(ta[0][k], ta[1][k], ta[2][k])), na = cross(sub(ta[1], ta[0]), sub(ta[2], ta[0]))
    for (let j = 0, o = 0; j < B.length; j += 9, o += 6) {
      if (bb[o] > hi[0] || bb[o + 3] < lo[0] || bb[o + 1] > hi[1] || bb[o + 4] < lo[1] || bb[o + 2] > hi[2] || bb[o + 5] < lo[2]) continue
      const tb = [at3(B, j), at3(B, j + 3), at3(B, j + 6)], nb = cross(sub(tb[1], tb[0]), sub(tb[2], tb[0])), dir = cross(na, nb), l = Math.hypot(...dir)
      if (l < 1e-9 * Math.hypot(...na) * Math.hypot(...nb) || l === 0) continue
      const p = through(ta, nb, tb[0]), q = through(tb, na, ta[0])
      if (p.length < 2 || q.length < 2) continue
      const [p0, p1] = dot(p[0], dir) <= dot(p[1], dir) ? p : [p[1], p[0]], [q0, q1] = dot(q[0], dir) <= dot(q[1], dir) ? q : [q[1], q[0]]
      const s = dot(p0, dir) >= dot(q0, dir) ? p0 : q0, e = dot(p1, dir) <= dot(q1, dir) ? p1 : q1
      if (dot(e, dir) - dot(s, dir) > 1e-4 * l) out.push(...s, ...e)
    }
  }
  return new Float32Array(out)
}
