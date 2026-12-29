// ─── One photo laid over another ─────────────────────────────────────────────
// Two photos of one corner do not fall on each other by themselves: whoever took
// them stood half a metre away and held the phone another way. When both cameras
// are known, or somebody pressed three points in both, the new one is drawn where
// it goes over the old one. How far off it is gets measured and said: it is never
// said that they fit. Pure; `u`, `v` from 0 to 1 of the photo, as in camera.ts.

import { axesOf, inPhoto, type P3, type Pose } from '../camera'

/** Three by three, by rows. */
export type Map3 = readonly number[]
export const SAME: Map3 = [1, 0, 0, 0, 1, 0, 0, 0, 1]
export interface Uv { u: number; v: number }
/** The same three things, pressed in both. */
export interface Three { a: Uv[]; b: Uv[] }

const RAD = Math.PI / 180
export const times = (p: Map3, q: Map3): number[] => [0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => p[r * 3] * q[c] + p[r * 3 + 1] * q[3 + c] + p[r * 3 + 2] * q[6 + c]))
export function inverse(m: Map3): number[] | null {
  const [a, b, c, d, e, f, g, h, i] = m, A = e * i - f * h, B = f * g - d * i, C = d * h - e * g, det = a * A + b * B + c * C
  return Math.abs(det) < 1e-12 ? null : [A, c * h - b * i, b * f - c * e, B, a * i - c * g, c * d - a * f, C, b * g - a * h, a * e - b * d].map((x) => x / det)
}
/** Null: it is behind. */
export function through(m: Map3, p: Uv): Uv | null { const w = m[6] * p.u + m[7] * p.v + m[8]; return w <= 1e-9 ? null : { u: (m[0] * p.u + m[1] * p.v + m[2]) / w, v: (m[3] * p.u + m[4] * p.v + m[5]) / w } }
const lens = (p: Pose): number => 0.5 / Math.tan((p.field * RAD) / 2)

/** A flat thing of the building: where it is, and what way it faces. */
export interface Flat { at: P3; n: P3 }
/**
 * From a photo to another. With `flat`, what is on it falls exactly; without it,
 * what is very far does, and what is near moves by the step between both cameras.
 */
export function between(from: Pose, to: Pose, flat: Flat | null = null): number[] | null {
  const f = axesOf(from), t = axesOf(to), k = lens(from), q = lens(to)
  // The way that a point of the first one looks: a column for u, one for v and one for 1.
  const ray = [0, 1, 2].map((i) => [f.right[i] / k, -f.up[i] / (k * from.shape), f.ahead[i] - f.right[i] * 0.5 / k + f.up[i] * 0.5 / (k * from.shape)])
  let see = ray
  if (flat) {
    const step = [0, 1, 2].map((i) => from.eye[i] - to.eye[i]), far = [0, 1, 2].reduce((s, i) => s + flat.n[i] * (flat.at[i] - from.eye[i]), 0)
    if (Math.abs(far) < 0.05) return null
    const nr = [0, 1, 2].map((c) => [0, 1, 2].reduce((s, i) => s + flat.n[i] * ray[i][c], 0))
    see = ray.map((r, i) => r.map((x, c) => x + (step[i] * nr[c]) / far))
  }
  const row = (d: readonly number[]): number[] => [0, 1, 2].map((c) => d[0] * see[0][c] + d[1] * see[1][c] + d[2] * see[2][c])
  const R = row(t.right), U = row(t.up), A = row(t.ahead)
  const m = [...R.map((x, i) => x * q + A[i] * 0.5), ...U.map((x, i) => -x * q * to.shape + A[i] * 0.5), ...A]
  // Seen from behind, or almost from its edge: it cannot be drawn.
  return CORNERS.every((c) => m[6] * c.u + m[7] * c.v + m[8] > 0.12) ? m : null
}
const CORNERS: readonly Uv[] = [{ u: 0, v: 0 }, { u: 1, v: 0 }, { u: 1, v: 1 }, { u: 0, v: 1 }]

const minus = (a: P3, b: P3): P3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const cross = (a: P3, b: P3): P3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]

/** How far off it is, in parts of the width of the photo: half of the corners are within `half`, and the worst is at `most`. `n`: how many were looked at. */
export interface Off { half: number; most: number; n: number }
function offOf(m: Map3, seen: ReadonlyArray<{ a: Uv; b: Uv }>, shape: number): Off {
  const l = seen.map(({ a, b }) => { const p = through(m, b); return p ? Math.hypot(p.u - a.u, (p.v - a.v) / shape) : 1 }).sort((x, y) => x - y)
  return { half: l[Math.floor((l.length - 1) / 2)] ?? 0, most: l[l.length - 1] ?? 0, n: l.length }
}
/** With fewer in sight of both there is nothing to measure with. */
export const LEAST = 4
/** Half of the corners farther than this, in parts of the width, and it is not laid: it would say that things moved that did not. */
export const MOST_OFF = 0.04

export interface Laid { flat: Flat | null; off: Off }
/**
 * How to lay `b` over `a`, from the corners of the model that either was laid
 * with. Of the flat things through them, the one that leaves the most of them in
 * their place. Null: with these cameras it cannot be known, or it is too far off.
 */
export function layBy(a: Pose, b: Pose, corners: readonly P3[]): Laid | null {
  const inside = (p: ReturnType<typeof inPhoto>): p is NonNullable<typeof p> => !!p && p.u > -0.1 && p.u < 1.1 && p.v > -0.1 && p.v < 1.1
  const seen = corners.flatMap((c) => { const p = inPhoto(a, c), q = inPhoto(b, c); return inside(p) && inside(q) ? [{ a: p, b: q, c }] : [] }).slice(0, 14)
  if (seen.length < LEAST) return null
  let best: Laid | null = null
  const take = (flat: Flat | null): void => { const m = between(b, a, flat); if (!m) return; const off = offOf(m, seen, a.shape); if (!best || off.half < best.off.half - 1e-9 || (off.half < best.off.half + 1e-9 && off.most < best.off.most)) best = { flat, off } }
  take(null)
  for (let i = 0; i < seen.length; i++) for (let j = 0; j < i; j++) for (let k = 0; k < j; k++) {
    const n = cross(minus(seen[j].c, seen[i].c), minus(seen[k].c, seen[i].c)), l = Math.hypot(...n)
    if (l > 0.05) take({ at: seen[i].c, n: [n[0] / l, n[1] / l, n[2] / l] })
  }
  return best && (best as Laid).off.half <= MOST_OFF ? best : null
}

/** Three points in one and in the other: the only way to move, turn and stretch that takes each to its own. Null: they are almost in a line, or it would have to be turned over or made four times as big. */
export function byThree(t: Three, shapeA: number, shapeB: number): number[] | null {
  if (t.a.length !== 3 || t.b.length !== 3) return null
  const area = (l: readonly Uv[], s: number): number => ((l[1].u - l[0].u) * (l[2].v - l[0].v) - (l[2].u - l[0].u) * (l[1].v - l[0].v)) / s, p = area(t.a, shapeA), q = area(t.b, shapeB)
  if (Math.min(Math.abs(p), Math.abs(q)) < 0.01 || p * q < 0 || p / q > 16 || q / p > 16) return null
  const col = (l: readonly Uv[]): number[] => [l[0].u, l[1].u, l[2].u, l[0].v, l[1].v, l[2].v, 1, 1, 1], inv = inverse(col(t.b))
  return inv && times(col(t.a), inv)
}

// ── Going from one to the other ───────────────────────────────────────────────

/** Where each one is drawn, with the first on the screen (0), with the second (1) or on the way. In pixels of the stage. */
export type Way = (t: number) => { a: Map3; b: Map3 }
interface Box { x: number; y: number; w: number; h: number }
const mix = (a: number, b: number, t: number): number => a + (b - a) * t
const boxAt = (p: Box, q: Box, t: number): Box => ({ x: mix(p.x, q.x, t), y: mix(p.y, q.y, t), w: mix(p.w, q.w, t), h: mix(p.h, q.h, t) })
const onto = (b: Box, m: Map3): number[] => times([b.w, 0, b.x, 0, b.h, b.y, 0, 0, 1], m)

/** A photo in the middle of its stage, whole. */
export function boxOf(shape: number, w: number, h: number): Box { const k = Math.min(w / shape, h), bw = k * shape; return { x: (w - bw) / 2, y: (h - k) / 2, w: bw, h: k } }

/** Turning the head from one to the other, with what they look at still. */
export function wayBy(a: Pose, b: Pose, flat: Flat | null, stage: { w: number; h: number }): Way {
  const p = boxOf(a.shape, stage.w, stage.h), q = boxOf(b.shape, stage.w, stage.h), turn = ((((b.look - a.look) % 360) + 540) % 360) - 180
  return (t) => {
    const at: Pose = { eye: [0, 1, 2].map((i) => mix(a.eye[i], b.eye[i], t)) as P3, look: a.look + turn * t, tilt: mix(a.tilt, b.tilt, t), roll: mix(a.roll, b.roll, t), field: mix(a.field, b.field, t), shape: mix(a.shape, b.shape, t) }, box = boxAt(p, q, t)
    return { a: onto(t ? box : p, (t ? between(a, at, flat) : null) ?? SAME), b: onto(t < 1 ? box : q, (t < 1 ? between(b, at, flat) : null) ?? SAME) }
  }
}
/** The same with three points: `m` takes the second to the first. */
export function wayByThree(m: Map3, shapeA: number, shapeB: number, stage: { w: number; h: number }): Way {
  const p = boxOf(shapeA, stage.w, stage.h), q = boxOf(shapeB, stage.w, stage.h), back = inverse(m) ?? SAME
  return (t) => { const box = boxAt(p, q, t), b = m.map((x, i) => mix(x, SAME[i], t)); return { a: onto(t ? box : p, times(b, back)), b: onto(t < 1 ? box : q, b) } }
}
/** Each one in its own place: nobody knows how one goes over the other. */
export function wayPlain(shapeA: number, shapeB: number, stage: { w: number; h: number }): Way { const a = onto(boxOf(shapeA, stage.w, stage.h), SAME), b = onto(boxOf(shapeB, stage.w, stage.h), SAME); return () => ({ a, b }) }

/** For the style of something that is `w` by `h` pixels and grows from its top left corner. */
export const cssOf = (m: Map3, w: number, h: number): string => `matrix3d(${[m[0] / w, m[3] / w, 0, m[6] / w, m[1] / h, m[4] / h, 0, m[7] / h, 0, 0, 1, 0, m[2], m[5], 0, m[8]].map((x) => Number(x.toPrecision(9))).join()})`
