// ─── Whether something goes through a hole of a wall or a slab ───────────────
// The hole is not read from the file (step 7): it is seen in the shape. Half way
// through the thickness, where the pipe is, there is wall to the sides of it. A
// door is open below, so three of the four sides are enough.

import { solidOf } from '../round-clash/depth'

/** The direction it is thinnest in, and the middle of it. */
function thin(t: Float32Array): { n: number[]; at: number } | null {
  const s = solidOf(t)
  if (!s) return null
  let best: { n: number[]; at: number } | null = null, least = Infinity
  for (let i = 0; i < s.sides.length; i += 3) {
    const n = [s.sides[i], s.sides[i + 1], s.sides[i + 2]]
    let low = Infinity, high = -Infinity
    for (let q = 0; q < s.points.length; q += 3) { const d = s.points[q] * n[0] + s.points[q + 1] * n[1] + s.points[q + 2] * n[2]; if (d < low) low = d; if (d > high) high = d }
    if (high - low < least - 1e-4) { least = high - low; best = { n, at: (low + high) / 2 } }
  }
  return best
}

const cross = (a: readonly number[], b: readonly number[]): number[] => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const dot = (a: readonly number[], b: readonly number[]): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const unit = (a: readonly number[]): number[] => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l) }

function hits(t: Float32Array, p: readonly number[], d: readonly number[]): boolean {
  for (let o = 0; o + 8 < t.length; o += 9) {
    const a = [t[o + 3] - t[o], t[o + 4] - t[o + 1], t[o + 5] - t[o + 2]], b = [t[o + 6] - t[o], t[o + 7] - t[o + 1], t[o + 8] - t[o + 2]]
    const h = cross(d, b), det = dot(a, h)
    if (Math.abs(det) < 1e-12) continue
    const s = [p[0] - t[o], p[1] - t[o + 1], p[2] - t[o + 2]], u = dot(s, h) / det
    if (u < 0 || u > 1) continue
    const q = cross(s, a), v = dot(d, q) / det
    if (v >= 0 && u + v <= 1 && dot(b, q) / det > 1e-6) return true
  }
  return false
}

/** `x` and `host`: triangles around the same origin, y up. Only for two that do not cross. */
export function goesThrough(x: Float32Array, host: Float32Array): boolean {
  const w = thin(host)
  if (!w) return false
  // Where x is cut by the plane in the middle of the thickness.
  const low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity]
  let some = false
  for (let o = 0; o + 8 < x.length; o += 9) for (let e = 0; e < 3; e++) {
    const i = o + e * 3, j = o + ((e + 1) % 3) * 3
    const a = x[i] * w.n[0] + x[i + 1] * w.n[1] + x[i + 2] * w.n[2] - w.at, b = x[j] * w.n[0] + x[j + 1] * w.n[1] + x[j + 2] * w.n[2] - w.at
    if (a * b > 0 || a === b) continue
    const f = a / (a - b)
    some = true
    for (let k = 0; k < 3; k++) { const v = x[i + k] + (x[j + k] - x[i + k]) * f; low[k] = Math.min(low[k], v); high[k] = Math.max(high[k], v) }
  }
  if (!some) return false
  const p = low.map((v, k) => (v + high[k]) / 2)
  // A little askew, so that a ray does not run along the edge between two triangles.
  const up = Math.abs(w.n[1]) > 0.9 ? [1, 0, 0.013] : [0, 1, 0], u = unit(cross(up, w.n)), v = cross(w.n, u)
  const ways = [[1, 0.0113], [-1, 0.0127], [0.0131, 1], [0.0109, -1]].map(([a, b]) => u.map((c, k) => c * a + v[k] * b))
  return ways.filter((d) => hits(host, p, d)).length >= 3
}
