// ─── Where a photo was taken, from the corners it shares with the model ──────
// Pure. Somebody presses the same corner in the photo and in the model; from
// some of them the eye, the direction and the lens come out. What it is for is
// to say later "this photo sees that wall", so a place that is not sure is not
// given: it is said what is missing (docs/SITE_EVIDENCE.md, "The memory of the
// site"). In metres of the project: x, y of the plan and z up.

export type P3 = [number, number, number]
/** `u`, `v`: from 0 to 1 of the photo standing up, from its top left corner. `g`: the element whose corner it is. */
export interface CameraPair { u: number; v: number; at: P3; g?: string }
/** `tilt` up. `roll`: how much whoever held the camera turned it clockwise. `field` across, in degrees. `shape`: width over height. */
export interface Pose { eye: P3; look: number; tilt: number; roll: number; field: number; shape: number }
export interface PhotoCamera extends Pose {
  pairs: CameraPair[]
  /** How far off the pairs are, in pixels of a photo 1,000 wide, counting how little there is to check with. */
  px: number
  metres: number; degrees: number
  /** The lens came from the file, or was worked out here. */
  free: 'known' | 'found'
}

/**
 * The limits. Each one was moved until it told good from bad with photos made
 * from cameras that are known (camera.test.ts, and the table of the document).
 * Pixels are of a photo 1,000 wide.
 */
export const MAX_PX = 5
/** What a hand is off when it presses a corner, and how far that may leave the place. */
export const PRESS_PX = 3, MAX_M = 1, MAX_DEG = 5
/** Another place that fits up to here is another answer, not a worse one. */
const ALIKE_PX = 15
/** A lens wider than this bends the edges of the picture. */
export const WIDE_DEG = 85
/** Pairs that are needed, with the lens of the file and without it: the last one is to check the others with. `cut`: when they say another lens than the file. */
export const NEED = { known: 5, found: 5, cut: 7 } as const
/** The lens of a file is a whole number of millimetres, and it moves a little when it focuses. As a part of it. */
const LENS_OFF = 0.04
/** The file says the lens of the whole photo, also when it was cropped. From this on the pairs say another one; and when they could not even see a crop this big, it is not known. */
const CROP = { seen: 0.06, blind: 0.5 }
const RAD = Math.PI / 180

// ── The camera as a rotation ──────────────────────────────────────────────────

/** `r`: right, up and ahead, one after the other. `f`: in widths of the photo. */
interface Cam { c: P3; r: number[]; f: number }

const dot = (a: ArrayLike<number>, b: ArrayLike<number>): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a: ArrayLike<number>, b: ArrayLike<number>): P3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const minus = (a: ArrayLike<number>, b: ArrayLike<number>): P3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const unit = (a: ArrayLike<number>): P3 => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l] }
const focal = (field: number): number => 0.5 / Math.tan((field * RAD) / 2)

export function axesOf(p: Pick<Pose, 'look' | 'tilt' | 'roll'>): { right: P3; up: P3; ahead: P3 } {
  const l = p.look * RAD, t = p.tilt * RAD, o = p.roll * RAD, r0: P3 = [Math.cos(l), -Math.sin(l), 0], ahead: P3 = [Math.sin(l) * Math.cos(t), Math.cos(l) * Math.cos(t), Math.sin(t)], u0 = cross(r0, ahead), c = Math.cos(o), s = Math.sin(o)
  return { ahead, right: [0, 1, 2].map((i) => r0[i] * c - u0[i] * s) as P3, up: [0, 1, 2].map((i) => u0[i] * c + r0[i] * s) as P3 }
}
const camOf = (p: Pose): Cam => { const { right, up, ahead } = axesOf(p); return { c: [...p.eye], r: [...right, ...up, ...ahead], f: focal(p.field) } }
function poseOf(cam: Cam, shape: number): Pose {
  const right = cam.r.slice(0, 3), up = cam.r.slice(3, 6), a = cam.r.slice(6), flat = Math.hypot(a[0], a[1]), tilt = Math.atan2(a[2], flat) / RAD
  // Straight up or down there is no way it looks: it is the way its top points to.
  const look = flat > 1e-6 ? Math.atan2(a[0], a[1]) / RAD : Math.atan2(-Math.sign(a[2]) * up[0], -Math.sign(a[2]) * up[1]) / RAD, l = look * RAD, r0: P3 = [Math.cos(l), -Math.sin(l), 0], u0 = cross(r0, a)
  return { eye: [...cam.c], look: (look + 360) % 360, tilt, roll: Math.atan2(-dot(right, u0), dot(right, r0)) / RAD, field: (2 * Math.atan(0.5 / cam.f)) / RAD, shape }
}

/** Where a point of the project falls in the photo. Null: it is behind it. `far`: metres straight ahead. */
export function inPhoto(p: Pose, at: ArrayLike<number>): { u: number; v: number; far: number } | null {
  const { right, up, ahead } = axesOf(p), d = minus(at, p.eye), z = dot(d, ahead), f = focal(p.field)
  return z <= 1e-6 ? null : { u: 0.5 + (f * dot(d, right)) / z, v: 0.5 - ((f * dot(d, up)) / z) * p.shape, far: z }
}
/** The way that a point of the photo looks, one metre long. */
export function rayOf(p: Pose, u: number, v: number): P3 {
  const { right, up, ahead } = axesOf(p), f = focal(p.field), x = (u - 0.5) / f, y = (0.5 - v) / p.shape / f
  return unit([0, 1, 2].map((i) => ahead[i] + right[i] * x + up[i] * y))
}
/** Field from top to bottom, in degrees. */
export const fieldDown = (p: Pick<Pose, 'field' | 'shape'>): number => (2 * Math.atan(Math.tan((p.field * RAD) / 2) / p.shape)) / RAD

// ── Three pairs: up to four places ────────────────────────────────────────────

/** Real roots of a polynomial, from the highest power, by all of them at once. */
function roots(c: readonly number[]): number[] {
  let k = 0; const big = Math.max(...c.map(Math.abs)); while (k < c.length - 1 && Math.abs(c[k]) < big * 1e-12) k++
  const a = c.slice(k).map((x) => x / c[k]), n = a.length - 1; if (n < 1) return []
  const size = 1 + Math.max(...a.slice(1).map(Math.abs)), re = Array.from({ length: n }, (_, i) => Math.min(size, 2) * Math.cos((2 * Math.PI * i) / n + 0.4)), im = re.map((_, i) => Math.min(size, 2) * Math.sin((2 * Math.PI * i) / n + 0.4))
  for (let it = 0; it < 80; it++) {
    let moved = 0
    for (let i = 0; i < n; i++) {
      let pr = 1, pi = 0; for (let j = 1; j <= n; j++) { const r = pr * re[i] - pi * im[i] + a[j]; pi = pr * im[i] + pi * re[i]; pr = r }
      let dr = 1, di = 0; for (let j = 0; j < n; j++) if (j !== i) { const x = re[i] - re[j], y = im[i] - im[j], r = dr * x - di * y; di = dr * y + di * x; dr = r }
      const d = dr * dr + di * di || 1e-300, x = (pr * dr + pi * di) / d, y = (pi * dr - pr * di) / d; re[i] -= x; im[i] -= y; moved = Math.max(moved, Math.abs(x) + Math.abs(y))
    }
    if (moved < 1e-13) break
  }
  // Two that touch come out a little off the real line: the fit that follows says if they are good.
  return re.filter((x, i) => Math.abs(im[i]) < 1e-3 * (1 + Math.abs(x)))
}

/** An orthogonal frame on three points, by rows. Null: they are in a line. */
function frameOn(a: P3, b: P3, c: P3): number[] | null {
  const x = minus(b, a), y = minus(c, a), n = cross(x, y); if (Math.hypot(...n) < 1e-6 * (dot(x, x) + dot(y, y)) || !dot(x, x)) return null
  const e = unit(x), w = unit(n); return [...e, ...cross(w, e), ...w]
}

/** Where the eye may be to see three points that way: Grunert's distances. `rays`: of length one, in the axes of the camera (right, up, ahead). */
function threes(at: readonly P3[], rays: readonly P3[]): Array<{ c: P3; r: number[] }> {
  const a2 = dot(minus(at[1], at[2]), minus(at[1], at[2])), b2 = dot(minus(at[0], at[2]), minus(at[0], at[2])), c2 = dot(minus(at[0], at[1]), minus(at[0], at[1])), world = frameOn(at[0], at[1], at[2]); if (!world || !b2) return []
  const ca = dot(rays[1], rays[2]), cb = dot(rays[0], rays[2]), cg = dot(rays[0], rays[1]), q = (a2 - c2) / b2, s = (a2 + c2) / b2
  const A = [(q - 1) ** 2 - ((4 * c2) / b2) * ca * ca, 4 * (q * (1 - q) * cb - (1 - s) * ca * cg + ((2 * c2) / b2) * ca * ca * cb), 2 * (q * q - 1 + 2 * q * q * cb * cb + 2 * ((b2 - c2) / b2) * ca * ca - 4 * s * ca * cb * cg + 2 * ((b2 - a2) / b2) * cg * cg), 4 * (-q * (1 + q) * cb + ((2 * a2) / b2) * cg * cg * cb - (1 - s) * ca * cg), (1 + q) ** 2 - ((4 * a2) / b2) * cg * cg]
  return roots(A).flatMap((v) => {
    const den = 2 * (cg - v * ca), d = 1 + v * v - 2 * v * cb; if (v <= 0 || d <= 0) return []
    const s1 = Math.sqrt(b2 / d), us = Math.abs(den) > 1e-9 ? [((q - 1) * v * v - 2 * q * cb * v + 1 + q) / den] : ((): number[] => { const h = cg * cg - 1 + c2 / (s1 * s1); return h < 0 ? [] : [cg + Math.sqrt(h), cg - Math.sqrt(h)] })()
    return us.flatMap((u) => {
      if (u <= 0) return []
      const p = [s1, u * s1, v * s1].map((l, i) => rays[i].map((x) => x * l) as P3), own = frameOn(p[0], p[1], p[2]); if (!own) return []
      // From the project to the camera, turning one frame onto the other. Right, up and ahead turn the other way than x, y and z.
      const r = Array.from({ length: 9 }, (_, k) => { const i = Math.floor(k / 3), j = k % 3; return own[i] * world[j] + own[3 + i] * world[3 + j] - own[6 + i] * world[6 + j] })
      const back = [0, 1, 2].map((j) => r[j] * p[0][0] + r[3 + j] * p[0][1] + r[6 + j] * p[0][2]); return [{ c: minus(at[0], back), r }]
    })
  })
}

// ── All of them together ──────────────────────────────────────────────────────

interface Obs { x: Float64Array; y: Float64Array; at: P3[]; /** Pixels that one unit of weight is worth, for each. */ w: Float64Array; shape: number }
const toObs = (pairs: readonly CameraPair[], shape: number, wide: boolean): Obs => {
  const x = Float64Array.from(pairs, (p) => p.u - 0.5), y = Float64Array.from(pairs, (p) => (0.5 - p.v) / shape), half = Math.hypot(0.5, 0.5 / shape)
  // Near the edge of a wide lens a point is off by what the lens bends, and nobody says how much.
  return { x, y, at: pairs.map((p) => p.at), w: Float64Array.from(pairs, (_, i) => (wide ? 1 / (1 + 3 * (Math.hypot(x[i], y[i]) / half) ** 2) : 1)), shape }
}
/** Solves a small system that is the same on both sides of its diagonal. Null: it has no one answer. */
function solve(m: Float64Array, b: Float64Array, n: number): Float64Array | null {
  const l = new Float64Array(n * n), out = Float64Array.from(b)
  for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) { let s = m[i * n + j]; for (let k = 0; k < j; k++) s -= l[i * n + k] * l[j * n + k]; if (i === j) { if (!(s > 1e-14 * m[i * n + i])) return null; l[i * n + i] = Math.sqrt(s) } else l[i * n + j] = s / l[j * n + j] }
  for (let i = 0; i < n; i++) { for (let k = 0; k < i; k++) out[i] -= l[i * n + k] * out[k]; out[i] /= l[i * n + i] }
  for (let i = n - 1; i >= 0; i--) { for (let k = i + 1; k < n; k++) out[i] -= l[k * n + i] * out[k]; out[i] /= l[i * n + i] }
  return out
}
/** Seven that move: the eye, the turn and the logarithm of the lens. */
const N = 7
/** `f0`: the lens the file says. What it is off counts as one more point. Gives the error, Infinity with something behind. */
function normal(cam: Cam, o: Obs, f0: number | null, m: Float64Array | null, b: Float64Array | null): number {
  const { c, r, f } = cam; let sum = 0; m?.fill(0); b?.fill(0)
  const row = new Float64Array(N), add = (e: number): void => { sum += e * e; if (m && b) for (let i = 0; i < N; i++) { b[i] -= row[i] * e; for (let j = 0; j <= i; j++) m[i * N + j] += row[i] * row[j] } }
  for (let i = 0; i < o.at.length; i++) {
    const d = minus(o.at[i], c), X = dot(r, d), Y = r[3] * d[0] + r[4] * d[1] + r[5] * d[2], Z = r[6] * d[0] + r[7] * d[1] + r[8] * d[2]; if (Z < 0.05) return Infinity
    const px = (f * X) / Z, py = (f * Y) / Z, w = 1000 * o.w[i], k = (w * f) / Z
    for (const [n, e] of [[0, px - o.x[i]], [1, py - o.y[i]]] as const) {
      const s = n ? Y / Z : X / Z
      if (m) {
        for (let j = 0; j < 3; j++) row[j] = -k * (r[n * 3 + j] - s * r[6 + j])
        // A small turn of the camera: how what it sees moves, in its own axes.
        const g = n ? [-Z - s * Y, s * X, X] : [-s * Y, Z + s * X, -Y]; for (let j = 0; j < 3; j++) row[3 + j] = k * g[j]
        row[6] = w * (n ? py : px)
      }
      add(w * e)
    }
  }
  if (f0 !== null) { row.fill(0); row[6] = PRESS_PX / LENS_OFF; add((PRESS_PX / LENS_OFF) * Math.log(f / f0)) }
  if (m) for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) m[i * N + j] = m[j * N + i]
  return sum
}
function moved(cam: Cam, d: ArrayLike<number>): Cam {
  const w = [d[3], d[4], d[5]], a = Math.hypot(...w), k = a > 1e-12 ? w.map((x) => x / a) : [1, 0, 0], c = Math.cos(a), s = Math.sin(a), t = 1 - c
  const q = [c + k[0] * k[0] * t, k[0] * k[1] * t - k[2] * s, k[0] * k[2] * t + k[1] * s, k[1] * k[0] * t + k[2] * s, c + k[1] * k[1] * t, k[1] * k[2] * t - k[0] * s, k[2] * k[0] * t - k[1] * s, k[2] * k[1] * t + k[0] * s, c + k[2] * k[2] * t]
  return { c: [cam.c[0] + d[0], cam.c[1] + d[1], cam.c[2] + d[2]], r: Array.from({ length: 9 }, (_, i) => { const y = Math.floor(i / 3) * 3, x = i % 3; return q[y] * cam.r[x] + q[y + 1] * cam.r[3 + x] + q[y + 2] * cam.r[6 + x] }), f: cam.f * Math.exp(Math.max(-1, Math.min(1, d[6]))) }
}
/** Until the error stops going down. */
function settle(from: Cam, o: Obs, f0: number | null, turns = 60): { cam: Cam; sum: number } | null {
  const m = new Float64Array(N * N), b = new Float64Array(N); let cam = from, sum = normal(cam, o, f0, m, b), damp = 1e-3; if (!Number.isFinite(sum)) return null
  for (let i = 0; i < turns; i++) {
    const a = Float64Array.from(m); for (let k = 0; k < N; k++) a[k * N + k] = m[k * N + k] * (1 + damp) + 1e-9
    const d = solve(a, b, N), next = d && moved(cam, d), got = next && next.f > 0.12 && next.f < 12 ? normal(next, o, f0, null, null) : Infinity
    if (next && got < sum) { const less = sum - got; cam = next; sum = normal(cam, o, f0, m, b); damp = Math.max(1e-12, damp / 10); if (less < 1e-10 * (1 + sum)) break } else { damp *= 8; if (damp > 1e10) break }
  }
  return { cam, sum }
}

/** Three by three, the ones that take most room first: enough of them, and not all. */
function triples(o: Obs): Array<[number, number, number]> {
  const n = o.at.length, l: Array<[number, [number, number, number]]> = []
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) for (let k = j + 1; k < n; k++) { const s = Math.abs((o.x[j] - o.x[i]) * (o.y[k] - o.y[i]) - (o.x[k] - o.x[i]) * (o.y[j] - o.y[i])); if (s > 1e-5) l.push([s, [i, j, k]]) }
  return l.sort((a, b) => b[0] - a[0]).slice(0, 14).map((x) => x[1])
}
const turnOf = (a: Cam, b: Cam): number => Math.acos(Math.max(-1, Math.min(1, (dot(a.r, b.r) + dot(a.r.slice(3), b.r.slice(3)) + dot(a.r.slice(6), b.r.slice(6)) - 1) / 2))) / RAD
const between = (a: Cam, b: Cam): number => Math.hypot(a.c[0] - b.c[0], a.c[1] - b.c[1], a.c[2] - b.c[2])
/** Lenses to begin with when the file says none: from a telephoto to the widest of a phone. */
const LENSES = [18, 28, 40, 52, 65, 78, 92, 108]

/** All the places it may be, the one that fits best first. */
function answers(o: Obs, f0: number | null): Array<{ cam: Cam; sum: number }> {
  const tries = triples(o), begin: Array<{ cam: Cam; sum: number }> = []
  for (const f of f0 === null ? LENSES.map(focal) : [f0]) for (const t of tries) for (const s of threes(t.map((i) => o.at[i]), t.map((i) => unit([o.x[i], o.y[i], f])))) { const cam = { ...s, f }, sum = normal(cam, o, f0, null, null); if (Number.isFinite(sum)) begin.push({ cam, sum }) }
  begin.sort((a, b) => a.sum - b.sum)
  // Different ones first: many of them go to the same place.
  const apart: typeof begin = []; for (const b of begin) { if (apart.length >= 24) break; if (!apart.some((a) => between(a.cam, b.cam) < 0.1 && turnOf(a.cam, b.cam) < 2 && Math.abs(Math.log(a.cam.f / b.cam.f)) < 0.05)) apart.push(b) }
  const out: typeof begin = []
  for (const a of apart.flatMap((b) => settle(b.cam, o, f0) ?? []).sort((x, y) => x.sum - y.sum)) if (!out.some((b) => between(a.cam, b.cam) < 0.02 + 0.02 * Math.hypot(...minus(a.cam.c, o.at[0])) && turnOf(a.cam, b.cam) < 1)) out.push(a)
  return out
}

/** Pixels that each pair is off, as it was pressed. */
export const offOf = (p: Pose, pairs: readonly CameraPair[]): number[] => pairs.map((q) => { const m = inPhoto(p, q.at); return m ? 1000 * Math.hypot(m.u - q.u, (m.v - q.v) / p.shape) : Infinity })

// ── What can be said ──────────────────────────────────────────────────────────

/** Are they all on one plane? By how far they are from the best one, against what they take. */
export function onePlane(at: readonly P3[]): boolean {
  const n = at.length; if (n < 4) return true
  let best: [number, P3, P3] = [0, at[0], [0, 0, 1]]
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) for (let k = j + 1; k < n; k++) { const w = cross(minus(at[j], at[i]), minus(at[k], at[i])), l = Math.hypot(...w); if (l > best[0]) best = [l, at[i], unit(w)] }
  const wide = Math.max(...at.flatMap((a, i) => at.slice(i + 1).map((b) => Math.hypot(...minus(a, b)))), 1e-9)
  return at.every((a) => Math.abs(dot(minus(a, best[1]), best[2])) < Math.max(0.05, wide * 0.02))
}

/** With few pairs there is little to check them with: they may agree by chance, and the doubt is larger. By how many numbers are left over. */
const doubt = (spare: number): number => (spare <= 2 ? 4 : spare <= 4 ? 3.5 : 3)
const spareOf = (n: number, lens: number | null): number => 2 * n - 6 - (lens === null ? 1 : 0)

interface Found { cam: Cam; px: number; metres: number; degrees: number; /** How far off the lens may be, as a part of it. */ lens: number }
/** The places it may be, with how far off each one could be. */
function find(pairs: readonly CameraPair[], shape: number, lens: number | null): Found[] {
  const spare = spareOf(pairs.length, lens), f0 = lens === null ? null : focal(lens); if (spare < 1) return []
  const run = (wide: boolean): Found[] => {
    const o = toObs(pairs, shape, wide), m = new Float64Array(N * N)
    return answers(o, f0).map(({ cam, sum }) => {
      normal(cam, o, f0, m, new Float64Array(N))
      const cov = (k: number): number => { const e = new Float64Array(N); e[k] = 1; const x = solve(m, e, N); return x ? Math.max(0, x[k]) : Infinity }, px = Math.sqrt(sum / spare), slip = Math.max(PRESS_PX, px) * doubt(spare)
      return { cam, px, lens: slip * Math.sqrt(cov(6)), metres: slip * Math.sqrt(cov(0) + cov(1) + cov(2)), degrees: (slip * Math.sqrt(cov(3) + cov(4))) / RAD }
    })
  }
  if (lens !== null) return run(lens > WIDE_DEG)
  const l = run(false); return l[0] && poseOf(l[0].cam, shape).field > WIDE_DEG ? run(true) : l
}

/** The one that does not agree with the others: without it they do, and without any other one they do not. */
function strayOf(pairs: readonly CameraPair[], shape: number, lens: number | null): number | undefined {
  if (spareOf(pairs.length - 1, lens) < 2) return undefined
  const l = pairs.map((_, i) => ({ i, px: find(pairs.filter((_, k) => k !== i), shape, lens)[0]?.px ?? Infinity })).sort((a, b) => a.px - b.px)
  return l[0].px <= MAX_PX && l[1].px > Math.max(MAX_PX, l[0].px * 2) ? l[0].i : undefined
}

/** Why it is not placed, or what comes with it when it is. */
export type Laid =
  | { ok: true; camera: PhotoCamera; off: number[]; /** The lens bends the edges. */ wide: boolean; /** The lens that the file says is not the one of this picture: it was cropped. */ cut: boolean }
  | {
    ok: false
    /** few: more pairs are needed. close: they are together, or in a line. two: it could be from two places. off: they do not agree. loose: a small slip would move it too much. lens: nothing tells if the photo was cropped. */
    why: 'few' | 'close' | 'two' | 'off' | 'loose' | 'lens'
    /** How many more, at least. */
    more?: number
    /** All of them are on one wall. */
    flat: boolean
    /** The pair that does not agree with the others. */
    bad?: number
    /** Where it could be, the best first: to be looked at, never to be kept. */
    maybe: Pose[]
    off: number[]
  }

/** Where it was taken. `lens`: the field across that the file says, in degrees; null when it says none. */
export function lay(pairs: readonly CameraPair[], shape: number, lens: number | null): Laid {
  const n = pairs.length, need = lens === null ? NEED.found : NEED.known, flat = onePlane(pairs.map((p) => p.at)), l = find(pairs, shape, lens), a = l[0], pose = a && poseOf(a.cam, shape), off = pose ? offOf(pose, pairs) : []
  const no = (why: Exclude<Laid, { ok: true }>['why'], more: { more?: number; bad?: number; maybe?: Pose[] } = {}): Laid => ({ ok: false, why, flat, off, maybe: pose ? [pose] : [], ...more })
  const b = a && a.px <= MAX_PX && l.slice(1).find((x) => x.px < ALIKE_PX && (between(x.cam, a.cam) > 0.3 || turnOf(x.cam, a.cam) > 3)), two = b ? { maybe: [pose, poseOf(b.cam, shape)] } : undefined
  if (n < need) return two ? no('two', { ...two, more: need - n }) : no('few', { more: need - n })
  let cut = false
  if (lens !== null) {
    const own = find(pairs, shape, null)[0], far = own ? Math.abs(Math.log(own.cam.f / focal(lens))) : 0
    if (own && own.px <= MAX_PX && far > Math.max(CROP.seen, own.lens * 0.35)) {
      // It was cropped, or one of the pairs is wrong and the lens pays for it: that takes some more to tell.
      const r = lay(pairs, shape, null); return !r.ok ? r : n < NEED.cut ? { ok: false, why: 'few', more: NEED.cut - n, flat, off: r.off, maybe: [poseOf(own.cam, shape)] } : { ...r, cut: true }
    }
    cut = !own || own.lens > CROP.blind
  }
  if (!a) return no('close')
  if (a.px > MAX_PX) { const bad = strayOf(pairs, shape, lens); return no('off', bad === undefined ? {} : { bad }) }
  if (two) return no('two', two)
  if (!(a.metres < MAX_M && a.degrees < MAX_DEG)) return no('loose')
  if (cut) return no('lens')
  return { ok: true, off, wide: pose.field > WIDE_DEG, cut: false, camera: { ...pose, pairs: [...pairs], px: a.px, metres: a.metres, degrees: a.degrees, free: lens === null ? 'found' : 'known' } }
}

/** Times its margin that a photo is moved to see if what is said of it stays. With photos from cameras that are known and pairs marked badly, 1 let pass 3 wrong ones in a thousand, 2.5 still one in some thousands, and this one none (table of the document). */
const SLACK = 3
/**
 * The photo in the places where its pairs still let it be, for as much as it
 * may be off. The eye and the direction are not off each on its own: who stands
 * half a metre to a side and sees the same corners is turned too. Empty: the
 * pairs do not say it.
 */
export function slack(c: PhotoCamera, times = SLACK): Pose[] {
  if (c.pairs.length < 4) return []
  const cam = camOf(c), m = new Float64Array(N * N); if (!Number.isFinite(normal(cam, toObs(c.pairs, c.shape, c.field > WIDE_DEG), c.free === 'known' ? cam.f : null, m, new Float64Array(N)))) return []
  // The root of how they go together, by columns: a step of one in any direction is as likely as in any other.
  const l = new Float64Array(N * N); for (let k = 0; k < N; k++) { const e = new Float64Array(N); e[k] = 1; const x = solve(m, e, N); if (!x) return []; for (let i = 0; i < N; i++) l[i * N + k] = x[i] }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { if (i < j) { l[i * N + j] = 0; continue } let s = l[i * N + j]; for (let k = 0; k < j; k++) s -= l[i * N + k] * l[j * N + k]; if (i === j) { if (!(s > 0)) return []; l[i * N + i] = Math.sqrt(s) } else l[i * N + j] = s / l[j * N + j] }
  let eye = 0; for (let i = 0; i < 3; i++) for (let j = 0; j <= i; j++) eye += l[i * N + j] ** 2
  const k = (times * c.metres) / Math.sqrt(eye), go = (g: readonly number[]): Pose => { const n = Math.hypot(...g); return poseOf(moved(cam, Array.from({ length: N }, (_, i) => g.reduce((s, x, j) => s + (j <= i ? l[i * N + j] * x : 0), 0) * (k / n))), c.shape) }
  // One at a time, and all of them together, each way: the signs of a square where no two rows are alike.
  return [...Array.from({ length: N }, (_, i) => Array.from({ length: N }, (_, j) => +(i === j))), ...Array.from({ length: 8 }, (_, i) => Array.from({ length: N }, (_, j) => { let b = i & (j + 1), o = 0; while (b) { o ^= b & 1; b >>= 1 } return o ? -1 : 1 }))].flatMap((g) => [go(g), go(g.map((x) => -x))])
}
