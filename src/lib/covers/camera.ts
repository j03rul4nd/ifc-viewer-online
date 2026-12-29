// ─── Where the camera of a cover goes ─────────────────────────────────────────
// Pure geometry: what is framed, what kind of thing it is, the directions worth
// trying and the exact place for each one. Scene axes: x east, y up, z south,
// metres. See docs/COVERS.md.

export type V3 = [number, number, number]
export interface Box { min: V3; max: V3 }

/** One element, as the camera needs it. */
export interface Item { box: Box; /** Its surface, m². */ area: number; /** Ground: terrain, earthworks, the plot. */ ground?: boolean; /** Pipes, ducts, cables and what hangs from them. */ service?: boolean; /** Walls, windows, roofs, columns: what makes it a building, and not its garden. */ core?: boolean }

export type Shape = 'tower' | 'block' | 'low' | 'line' | 'services' | 'ground' | 'buried'

const EMPTY = (): Box => ({ min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] })
export const grow = (b: Box, o: Box): void => { for (let k = 0; k < 3; k++) { if (o.min[k] < b.min[k]) b.min[k] = o.min[k]; if (o.max[k] > b.max[k]) b.max[k] = o.max[k] } }
export const boxOf = (l: readonly Box[]): Box => { const b = EMPTY(); for (const x of l) grow(b, x); return b }
export const sizeOf = (b: Box): V3 => [b.max[0] - b.min[0], b.max[1] - b.min[1], b.max[2] - b.min[2]]
export const centreOf = (b: Box): V3 => [(b.min[0] + b.max[0]) / 2, (b.min[1] + b.max[1]) / 2, (b.min[2] + b.max[2]) / 2]
export const diagonal = (b: Box): number => Math.hypot(...sizeOf(b))
export const isBox = (b: Box): boolean => b.min.every((x, k) => Number.isFinite(x) && x <= b.max[k])
/** Empty space between two boxes; 0 when they touch. */
export const gap = (a: Box, b: Box): number => Math.hypot(...[0, 1, 2].map((k) => Math.max(0, a.min[k] - b.max[k], b.min[k] - a.max[k])))

/** The value under which `share` of the weight is. */
function quantile(v: number[], w: number[], share: number): number {
  const order = v.map((_, i) => i).sort((a, b) => v[a] - v[b]), all = w.reduce((s, x) => s + x, 0)
  let sum = 0
  for (const i of order) { sum += w[i]; if (sum >= all * share) return v[i] }
  return v[order[order.length - 1]]
}

/** What may be left out for being far from the rest: never a real part of the model. */
const STRAY_SHARE = 0.04

export interface Subject { /** Indexes of what is framed. */ keep: number[]; box: Box; /** Indexes left out for being lost far away. */ lost: number[] }

/**
 * What the picture is of. The ground is not, when something stands on it. What is
 * lost far away is not either: a chair a kilometre from the house would leave the
 * house as a dot in the middle of nothing.
 */
export function subjectOf(items: readonly Item[]): Subject {
  const good = items.flatMap((x, i) => (isBox(x.box) && Number.isFinite(x.area) ? [i] : []))
  const built = good.filter((i) => !items[i].ground), use = built.length ? built : good
  if (!use.length) return { keep: [], box: EMPTY(), lost: [] }
  // Half by surface and half by number: one big plate does not decide alone, nor do a thousand screws.
  const total = use.reduce((s, i) => s + items[i].area, 0) || 1, w = use.map((i) => items[i].area / total + 1 / use.length)
  const c = use.map((i) => centreOf(items[i].box)), mid = [0, 1, 2].map((k) => quantile(c.map((x) => x[k]), w, 0.5)) as V3
  const far = c.map((x) => Math.hypot(x[0] - mid[0], x[1] - mid[1], x[2] - mid[2])), near = quantile(far, w, 0.7)
  const order = use.map((_, k) => k).sort((a, b) => far[a] - far[b]), box = EMPTY(), out = new Set<number>()
  for (const k of order) if (far[k] <= near) grow(box, items[use[k]].box)
  // From the heart outwards, each one if it is not too far from what is already in.
  let waiting = order.filter((k) => far[k] > near)
  for (let again = true; again;) {
    again = false
    const reach = Math.max(6, diagonal(box) * 0.6), next: number[] = []
    for (const k of waiting) if (gap(items[use[k]].box, box) <= reach) { grow(box, items[use[k]].box); again = true } else next.push(k)
    waiting = next
  }
  for (const k of waiting) out.add(k)
  const share = [...out].reduce((s, k) => s + w[k], 0) / 2
  if (share > STRAY_SHARE) { for (const k of out) grow(box, items[use[k]].box); out.clear() }
  return { keep: use.filter((_, k) => !out.has(k)), box, lost: [...out].map((k) => use[k]) }
}

/**
 * The building inside the subject, when the rest is a plot with its trees and its
 * parking: then the frame goes around the building, with a little of the rest.
 */
export function heartOf(items: readonly Item[], s: Subject): Box | null {
  const core = s.keep.filter((i) => items[i].core)
  if (core.length < 12) return null
  const b = subjectOf(core.map((i) => items[i])).box, size = sizeOf(b), all = sizeOf(s.box), foot = Math.hypot(size[0], size[2]), whole = Math.hypot(all[0], all[2])
  if (!(foot > 0) || foot > whole * 0.6) return null
  const pad = foot * 0.05
  return { min: [Math.max(s.box.min[0], b.min[0] - pad), b.min[1], Math.max(s.box.min[2], b.min[2] - pad)], max: [Math.min(s.box.max[0], b.max[0] + pad), b.max[1], Math.min(s.box.max[2], b.max[2] + pad)] }
}

/** The plan seen straight: the angle of the smallest rectangle that holds it, and its two sides, the long one first. */
export interface Plan { /** Of the long side, radians from x towards z. */ angle: number; long: number; short: number }
export function planOf(points: ArrayLike<number>): Plan {
  let best: Plan = { angle: 0, long: 0, short: 0 }, area = Infinity
  for (let deg = 0; deg < 90; deg += 1) {
    const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a)
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity
    for (let i = 0; i < points.length; i += 3) {
      const u = points[i] * c + points[i + 2] * s, v = points[i + 2] * c - points[i] * s
      if (u < u0) u0 = u; if (u > u1) u1 = u; if (v < v0) v0 = v; if (v > v1) v1 = v
    }
    // Straight with the file unless it is clearly better: a round tower has no angle.
    const w = u1 - u0, h = v1 - v0, size = w * h * (deg ? 1.02 : 1)
    if (size < area) { area = size; best = w >= h ? { angle: a, long: w, short: h } : { angle: a + Math.PI / 2, long: h, short: w } }
  }
  return best
}

/** `covered`: the ground goes over the most of it, or it is all under the street: seen from outside there would be only grass, or a box. */
export function shapeOf(items: readonly Item[], s: Subject, plan: Plan, covered = false): Shape {
  const kept = s.keep.map((i) => items[i]), h = s.box.max[1] - s.box.min[1]
  if (kept.length && kept.every((x) => x.ground)) return 'ground'
  if (covered) return 'buried'
  const area = kept.reduce((n, x) => n + x.area, 0) || 1
  if (kept.reduce((n, x) => n + (x.service ? x.area : 0), 0) / area > 0.75) return 'services'
  if (h > plan.long * 1.5) return 'tower'
  if (plan.long > plan.short * 3.4 && h < plan.long * 0.35) return 'line'
  return h < plan.long * 0.28 ? 'low' : 'block'
}

export interface Way { /** Where the camera is, seen from the subject: radians from x towards z. */ azimuth: number; /** Radians over the horizon. */ up: number }

const RAD = Math.PI / 180
/** Off the long front, and over the horizon, in degrees: what a photographer would try for each kind. */
const TRIES: Record<Shape, { off: number[]; up: number[] }> = {
  tower: { off: [32, 45, 58], up: [9, 16] },
  block: { off: [28, 38, 52], up: [15, 24] },
  low: { off: [28, 42, 58], up: [21, 31] },
  line: { off: [42, 56, 68], up: [15, 26] },
  services: { off: [28, 40, 54], up: [22, 34] },
  ground: { off: [30, 45, 60], up: [28, 38] },
  buried: { off: [14, 24, 32], up: [18, 28] },
}

/** Three quarters from the four corners. `off` is measured from the front of the long side. */
export function waysOf(shape: Shape, plan: Plan): Way[] {
  const front = plan.angle + Math.PI / 2, { off, up } = TRIES[shape], out: Way[] = []
  for (const side of [0, Math.PI]) for (const hand of [1, -1]) for (const o of off) for (const u of up) out.push({ azimuth: front + side + hand * o * RAD, up: u * RAD })
  return out
}

/** The view that a person chose: from where, and how near. 1 is all of it in the frame, so it also serves for the next version, that is bigger or is somewhere else. */
export interface View extends Way { near: number }
export interface Pose { eye: V3; target: V3; /** Vertical, degrees. */ fov: number }
/** A 40 mm lens on full frame: near enough to feel the size, long enough not to bend the corners. */
export const FOV = 33

export const wayVector = (w: Way): V3 => [Math.cos(w.up) * Math.cos(w.azimuth), Math.sin(w.up), Math.cos(w.up) * Math.sin(w.azimuth)]

/**
 * The nearest place from which all the points are inside the frame, with air
 * around, and in the middle of it. Exact: each side of the frame is a plane, and
 * each plane rests on one point. `air`: share of the frame left empty on each side.
 */
export function fit(points: ArrayLike<number>, way: Way, aspect: number, o: { fov?: number; air?: number; /** Extra under it, for the shadow. */ floor?: number } = {}): Pose {
  const fov = o.fov ?? FOV, air = o.air ?? 0.09, floor = o.floor ?? 0, d = wayVector(way)
  const f: V3 = [-d[0], -d[1], -d[2]], len = Math.hypot(f[0], f[2]) || 1, r: V3 = [-f[2] / len, 0, f[0] / len]
  const u: V3 = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]]
  const tan = Math.tan((fov * RAD) / 2), kx = tan * aspect * (1 - 2 * air), top = tan * (1 - 2 * air), bottom = tan * (1 - 2 * air - 2 * floor)
  let xa = -Infinity, xb = Infinity, ya = -Infinity, yb = Infinity, zMid = 0
  for (let i = 0; i < points.length; i += 3) {
    const x = points[i] * r[0] + points[i + 1] * r[1] + points[i + 2] * r[2], y = points[i] * u[0] + points[i + 1] * u[1] + points[i + 2] * u[2], z = points[i] * f[0] + points[i + 1] * f[1] + points[i + 2] * f[2]
    xa = Math.max(xa, x - kx * z); xb = Math.min(xb, x + kx * z); ya = Math.max(ya, y - top * z); yb = Math.min(yb, y + bottom * z); zMid += z
  }
  const n = points.length / 3 || 1
  zMid /= n
  const c = Math.min((xb - xa) / (2 * kx), (yb - ya) / (top + bottom))
  // The side that does not touch is centred as it is seen: what is near counts more than what is far.
  const middle = (axis: V3, lo: number, hi: number, over: number, under: number): number => {
    let a = lo, b = hi
    for (let turn = 0; turn < 28 && b - a > 1e-9; turn++) {
      const m = (a + b) / 2
      let most = -Infinity, least = Infinity
      for (let i = 0; i < points.length; i += 3) { const v = (points[i] * axis[0] + points[i + 1] * axis[1] + points[i + 2] * axis[2] - m) / (points[i] * f[0] + points[i + 1] * f[1] + points[i + 2] * f[2] - c); if (v > most) most = v; if (v < least) least = v }
      if (over - most < least + under) a = m; else b = m
    }
    return (a + b) / 2
  }
  const x = middle(r, xa + kx * c, xb - kx * c, kx, kx), y = middle(u, ya + top * c, yb - bottom * c, top, bottom), at = Math.max(diagonalOf(points) * 1e-3, zMid - c)
  const eye: V3 = [0, 1, 2].map((k) => r[k] * x + u[k] * y + f[k] * c) as V3
  return { eye, target: [eye[0] + f[0] * at, eye[1] + f[1] * at, eye[2] + f[2] * at], fov }
}

const diagonalOf = (p: ArrayLike<number>): number => { const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; for (let i = 0; i < p.length; i++) { lo[i % 3] = Math.min(lo[i % 3], p[i]); hi[i % 3] = Math.max(hi[i % 3], p[i]) } return Math.hypot(...lo.map((v, k) => hi[k] - v)) }

const AROUND: V3[] = Array.from({ length: 128 }, (_, i) => { const y = 1 - (2 * (i + 0.5)) / 128, r = Math.sqrt(1 - y * y), a = i * 2.399963; return [r * Math.cos(a), y, r * Math.sin(a)] })
/** Of a cloud of points, the ones that stick out: they are all that the frame has to hold. `each` gives them one by one. */
export function extremes(each: (take: (x: number, y: number, z: number) => void) => void): Float64Array {
  const best = AROUND.map(() => -Infinity), at = new Float64Array(AROUND.length * 3)
  let n = 0
  each((x, y, z) => { n++; for (let i = 0; i < AROUND.length; i++) { const d = AROUND[i], v = x * d[0] + y * d[1] + z * d[2]; if (v > best[i]) { best[i] = v; at[i * 3] = x; at[i * 3 + 1] = y; at[i * 3 + 2] = z } } })
  return n ? at : new Float64Array(0)
}
/** The same for boxes, when their corners are all that is known. */
export const cornersOf = (boxes: readonly Box[]): Float64Array => extremes((take) => { for (const b of boxes) for (let k = 0; k < 8; k++) take(k & 1 ? b.max[0] : b.min[0], k & 2 ? b.max[1] : b.min[1], k & 4 ? b.max[2] : b.min[2]) })

/**
 * Where the light comes from: over one shoulder of who looks, never from behind
 * it, so that one front is lit and the other keeps its shape. `hand`: which one.
 */
export function lightFor(way: Way, shape: Shape, hand: 1 | -1 = 1, /** Degrees nearer to the horizon. */ low = 0): V3 {
  const up = (shape === 'tower' ? 38 : shape === 'low' || shape === 'line' || shape === 'ground' ? 40 : 44) - low
  return wayVector({ azimuth: way.azimuth + hand * 58 * RAD, up: up * RAD })
}
/** The shoulder from which the front that is seen most is lit. `faces`: how much is seen of what looks each way, in eight parts from x towards z. */
export function shoulder(way: Way, faces: readonly number[]): 1 | -1 {
  const lit = (h: 1 | -1): number => faces.reduce((n, x, i) => n + x * Math.max(0, Math.cos((i / 8) * 2 * Math.PI - way.azimuth - h * 58 * RAD)), 0)
  return lit(1) >= lit(-1) ? 1 : -1
}

/** The points that are left when it is cut: the others are brought to the cut. */
export function cutPoints(points: Float64Array, c: { normal: V3; at: number }): Float64Array {
  const out = points.slice()
  for (let i = 0; i < out.length; i += 3) { const over = out[i] * c.normal[0] + out[i + 1] * c.normal[1] + out[i + 2] * c.normal[2] - c.at; if (over > 0) for (let k = 0; k < 3; k++) out[i + k] -= c.normal[k] * over }
  return out
}

/** Upright cut along the long side, a little before the middle, on the side of who looks: normal and distance; what is over it goes. */
export function cutFor(box: Box, plan: Plan, way: Way): { normal: V3; at: number } {
  const front = plan.angle + Math.PI / 2, n: V3 = [Math.cos(front), 0, Math.sin(front)], d = wayVector(way), s = n[0] * d[0] + n[2] * d[2] >= 0 ? 1 : -1, c = centreOf(box)
  const normal: V3 = [n[0] * s, 0, n[2] * s]
  return { normal, at: normal[0] * c[0] + normal[2] * c[2] + plan.short * 0.02 }
}

/** Where a point falls in the picture, in shares from the top left, and how tall a metre is there, in heights of the picture. Null: it is behind. */
export function falls(p: Pose, at: V3, aspect: number): { x: number; y: number; metre: number } | null {
  const f = p.target.map((v, k) => v - p.eye[k]), n = Math.hypot(...f) || 1, F = f.map((v) => v / n), l = Math.hypot(F[0], F[2]) || 1, R = [-F[2] / l, 0, F[0] / l]
  const U = [R[1] * F[2] - R[2] * F[1], R[2] * F[0] - R[0] * F[2], R[0] * F[1] - R[1] * F[0]], q = at.map((v, k) => v - p.eye[k]), z = q[0] * F[0] + q[1] * F[1] + q[2] * F[2], t = Math.tan((p.fov * RAD) / 2)
  if (!(z > 0)) return null
  return { x: 0.5 + (q[0] * R[0] + q[2] * R[2]) / (2 * z * t * aspect), y: 0.5 - (q[0] * U[0] + q[1] * U[1] + q[2] * U[2]) / (2 * z * t), metre: 1 / (2 * z * t) }
}
/** The same place seen through a longer lens, from further away: what stands in front of a facade is seen, however far it is. */
export function fromAfar(p: Pose, fov = 5): Pose {
  const k = Math.tan((p.fov * RAD) / 2) / Math.tan((fov * RAD) / 2)
  return { ...p, fov, eye: p.target.map((c, i) => c + (p.eye[i] - c) * k) as V3 }
}
/** So near the building, a thing is part of its picture. */
export const beside = (b: Box, whole: Box): boolean => isBox(b) && gap(b, whole) < diagonal(whole) * 0.25
/**
 * To see what is small in what is big, and still what the big one is: its corners come towards what matters,
 * so the frame loses at most the far side of it. `spots`: the corners of what matters, that stay inside, and `at`, all of it.
 */
export function nearer(points: Float64Array, whole: Box, spots: Float64Array, at: Box, o: { least?: number; share?: number } = {}): Float64Array {
  const size = diagonal(whole); if (!spots.length || !isBox(at) || !(size > 0)) return points
  const c = centreOf(at), k = Math.min(1, Math.max(o.least ?? 0.82, diagonal(at) / size / (o.share ?? 0.45))), out = new Float64Array(points.length + spots.length)
  for (let i = 0; i < points.length; i++) out[i] = c[i % 3] + (points[i] - c[i % 3]) * k
  out.set(spots, points.length); return out
}
export const inflate = (b: Box, side: number, up = side): Box => ({ min: [b.min[0] - side, b.min[1] - up, b.min[2] - side], max: [b.max[0] + side, b.max[1] + up, b.max[2] + side] })
export const touch = (a: Box, b: Box): boolean => [0, 1, 2].every((k) => a.min[k] <= b.max[k] && a.max[k] >= b.min[k])
