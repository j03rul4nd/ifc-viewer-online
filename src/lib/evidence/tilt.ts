// ─── A plan photographed at an angle ─────────────────────────────────────────
// Pure. A flat sheet seen from one side is not turned and scaled: its far end is
// smaller. Four points say how, and from the fifth on there is something to
// check with. What a lens bends is not undone: it is worse than a scan.

import type { Placement } from '../drawing/types'
import type { Pair } from './place'
import type { PlanPoint } from './types'

/** Rows of a 3 by 3, the last one is 1: from the sheet to the project. */
export type Tilt = readonly [number, number, number, number, number, number, number, number, 1]
export interface Tilted {
  tilt: Tilt
  /** Metres each pair is from where the others say. Null with four: they always fit, and that proves nothing. What is left over after fitting them all would say less than the truth: a bad point pulls the rest. */
  off: number[] | null
  /** The one that spoils the others: without it they fit five times better. Never with five: any of them could be it. */
  bad: { i: number; without: number } | null
}

const through = (h: Tilt, p: PlanPoint): { x: number; y: number; w: number } => { const w = h[6] * p.x + h[7] * p.y + 1; return { x: (h[0] * p.x + h[1] * p.y + h[2]) / w, y: (h[3] * p.x + h[4] * p.y + h[5]) / w, w } }

/** Twice the area of a triangle against its longest side: 0 is a line. */
const flat = (a: PlanPoint, b: PlanPoint, c: PlanPoint): number => { const long = Math.max(Math.hypot(a.x - b.x, a.y - b.y), Math.hypot(b.x - c.x, b.y - c.y), Math.hypot(a.x - c.x, a.y - c.y)); return long ? Math.abs((b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y)) / long ** 2 : 0 }
/** Four of them with no three in a line. */
const wide = (l: readonly PlanPoint[]): boolean => {
  const ok = (a: number, b: number, c: number): boolean => flat(l[a], l[b], l[c]) > 0.05
  for (let a = 0; a < l.length; a++) for (let b = a + 1; b < l.length; b++) for (let c = b + 1; c < l.length; c++) if (ok(a, b, c)) for (let d = c + 1; d < l.length; d++) if (ok(a, b, d) && ok(a, c, d) && ok(b, c, d)) return true
  return false
}

/** Around its middle and of size one, so that metres far from zero lose nothing. */
function even(l: readonly PlanPoint[]): { at: PlanPoint[]; x: number; y: number; k: number } {
  const x = l.reduce((n, p) => n + p.x, 0) / l.length, y = l.reduce((n, p) => n + p.y, 0) / l.length, k = l.reduce((n, p) => n + Math.hypot(p.x - x, p.y - y), 0) / l.length || 1
  return { at: l.map((p) => ({ x: (p.x - x) / k, y: (p.y - y) / k })), x, y, k }
}

function solve(m: number[][], v: number[]): number[] | null {
  const n = v.length, a = m.map((r, i) => [...r, v[i]])
  for (let i = 0; i < n; i++) {
    let best = i; for (let r = i + 1; r < n; r++) if (Math.abs(a[r][i]) > Math.abs(a[best][i])) best = r
    if (Math.abs(a[best][i]) < 1e-11) return null
    ;[a[i], a[best]] = [a[best], a[i]]
    for (let r = 0; r < n; r++) if (r !== i) { const f = a[r][i] / a[i][i]; for (let c = i; c <= n; c++) a[r][c] -= f * a[i][c] }
  }
  return a.map((r, i) => r[n] / r[i])
}

const away = (h: Tilt, p: Pair): number => { const q = through(h, p.from); return Math.hypot(q.x - p.to.x, q.y - p.to.y) }

/** Null: with these it cannot be known. */
export function tiltOf(pairs: readonly Pair[]): Tilted | null {
  const tilt = fitTilt(pairs); if (!tilt) return null
  if (pairs.length === 4) return { tilt, off: null, bad: null }
  const all = Math.max(...pairs.map((p) => away(tilt, p))); let bad: Tilted['bad'] = null
  const off = pairs.map((p, i) => {
    const others = pairs.filter((_, j) => j !== i), h = fitTilt(others); if (!h) return away(tilt, p)
    const without = Math.max(...others.map((q) => away(h, q)))
    if (pairs.length > 5 && all > 0.01 && without * 5 < all && (!bad || without < bad.without)) bad = { i, without }
    return away(h, p)
  })
  // Known which one it is, the rest are told without it: it would make them all look bad.
  if (bad) { const { i } = bad, clean = tiltOf(pairs.filter((_, j) => j !== i))?.off; if (clean) return { tilt, bad, off: [...clean.slice(0, i), off[i], ...clean.slice(i)] } }
  return { tilt, off, bad }
}

function fitTilt(pairs: readonly Pair[]): Tilt | null {
  const F = pairs.map((p) => p.from), G = pairs.map((p) => p.to)
  if (pairs.length < 4 || !wide(F) || !wide(G)) return null
  const f = even(F), g = even(G), m = Array.from({ length: 8 }, () => Array<number>(8).fill(0)), v = Array<number>(8).fill(0)
  for (let i = 0; i < pairs.length; i++) {
    const { x, y } = f.at[i], { x: X, y: Y } = g.at[i]
    for (const [r, b] of [[[x, y, 1, 0, 0, 0, -x * X, -y * X], X], [[0, 0, 0, x, y, 1, -x * Y, -y * Y], Y]] as Array<[number[], number]>) for (let a = 0; a < 8; a++) { v[a] += r[a] * b; for (let c = 0; c < 8; c++) m[a][c] += r[a] * r[c] }
  }
  const h = solve(m, v); if (!h) return null
  // Back from the even ones: G · H · F.
  const [a, b, c, d, e, q, s, t] = h, F0 = [1 / f.k, 0, -f.x / f.k, 0, 1 / f.k, -f.y / f.k, 0, 0, 1], G0 = [g.k, 0, g.x, 0, g.k, g.y, 0, 0, 1]
  const by = (A: number[], B: number[]): number[] => [0, 1, 2].flatMap((r) => [0, 1, 2].map((k) => A[r * 3] * B[k] + A[r * 3 + 1] * B[k + 3] + A[r * 3 + 2] * B[k + 6]))
  const all = by(G0, by([a, b, c, d, e, q, s, t, 1], F0)); if (Math.abs(all[8]) < 1e-12) return null
  const tilt = all.map((n) => n / all[8]) as unknown as Tilt
  // Seen from one side of the sheet, all of its points are on the same side of the horizon.
  const w = F.map((p) => through(tilt, p).w); if (w.some((n) => n * w[0] <= 0)) return null
  // Its left stays on its left: from behind nobody photographs a paper.
  if ((tilt[0] * tilt[4] - tilt[1] * tilt[3] + (tilt[1] * tilt[5] - tilt[2] * tilt[4]) * tilt[6] - (tilt[0] * tilt[5] - tilt[2] * tilt[3]) * tilt[7] <= 0) !== (w[0] < 0)) return null
  return tilt
}
export const tilted = (h: Tilt, p: PlanPoint): PlanPoint => { const { x, y } = through(h, p); return { x, y } }

export interface Straight { /** Where the straightened picture goes. */ placement: Placement; /** Its size in pixels. */ w: number; h: number; /** From a pixel of it to the sheet: rows of a 3 by 3. */ back: readonly number[] }

/** The piece of the project that the picture fills. What is far from the points pressed is guessed from very little: it stops at half their size around them. */
export function straighten(tilt: Tilt, tall: number, pairs: readonly Pair[], most = 2400): Straight | null {
  const X = pairs.map((p) => p.to.x), Y = pairs.map((p) => p.to.y), wide0 = Math.max(...X) - Math.min(...X), high0 = Math.max(...Y) - Math.min(...Y), more = Math.max(wide0, high0) / 2, side = through(tilt, pairs[0].from).w
  let [x0, x1, y0, y1] = [Math.min(...X) - more, Math.max(...X) + more, Math.min(...Y) - more, Math.max(...Y) + more]
  const corners = [[0, 0], [1, 0], [1, -tall], [0, -tall]].map(([x, y]) => through(tilt, { x, y }))
  if (corners.every((c) => c.w * side > 0)) { x0 = Math.max(x0, Math.min(...corners.map((c) => c.x))); x1 = Math.min(x1, Math.max(...corners.map((c) => c.x))); y0 = Math.max(y0, Math.min(...corners.map((c) => c.y))); y1 = Math.min(y1, Math.max(...corners.map((c) => c.y))) }
  if (!(x1 > x0) || !(y1 > y0)) return null
  const k = most / Math.max(x1 - x0, y1 - y0), w = Math.max(1, Math.round((x1 - x0) * k)), h = Math.max(1, Math.round((y1 - y0) * k)), [a, b, c, d, e, f, g, i] = tilt
  // Its inverse, up to a factor, after going from the pixel to the metres.
  const A = [e - f * i, c * i - b, b * f - c * e, f * g - d, a - c * g, c * d - a * f, d * i - e * g, b * g - a * i, a * e - b * d], sx = (x1 - x0) / w, sy = -(y1 - y0) / h
  return { placement: { scale: x1 - x0, rotation: 0, x: x0, y: y1 }, w, h, back: [0, 1, 2].flatMap((r) => [A[r * 3] * sx, A[r * 3 + 1] * sy, A[r * 3] * x0 + A[r * 3 + 1] * y1 + A[r * 3 + 2]]) }
}

interface Pixels { data: Uint8ClampedArray; width: number; height: number }
/** The picture as it would be from above. What is not on it stays clear. */
export function warp(from: Pixels, s: Straight): Uint8ClampedArray {
  const out = new Uint8ClampedArray(s.w * s.h * 4), { data, width: W, height: H } = from, [a, b, c, d, e, f, g, h, i] = s.back
  for (let y = 0, o = 0; y < s.h; y++) for (let x = 0; x < s.w; x++, o += 4) {
    const px = x + 0.5, py = y + 0.5, w = g * px + h * py + i, u = ((a * px + b * py + c) / w) * W - 0.5, v = (-(d * px + e * py + f) / w) * W - 0.5
    if (!(u >= 0 && v >= 0 && u < W - 1 && v < H - 1)) continue
    const x0 = u | 0, y0 = v | 0, fx = u - x0, fy = v - y0, n = (y0 * W + x0) * 4, m = n + W * 4
    for (let q = 0; q < 4; q++) out[o + q] = (data[n + q] * (1 - fx) + data[n + 4 + q] * fx) * (1 - fy) + (data[m + q] * (1 - fx) + data[m + 4 + q] * fx) * fy
  }
  return out
}
