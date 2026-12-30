// ─── A shape cut by a plane, seen flat ───────────────────────────────────────
// Everything about a hole is seen in the plane of its wall: what is wall there,
// what is hole, and where the pipe goes.

/** Of a wall: `n`, the way it is thin; `u` and `v`, along it; from `low` to `high` along `n`. */
export interface Frame { n: number[]; u: number[]; v: number[]; low: number; high: number }
/** Edges: from (0,1) to (2,3), and the way out of the shape (4,5). */
export type Cut = Float64Array

const dot = (a: readonly number[], t: ArrayLike<number>, i: number): number => a[0] * t[i] + a[1] * t[i + 1] + a[2] * t[i + 2]

/** `box`, in u and v (low u, low v, high u, high v): what is out of it is not looked at. */
export function cutAt(t: Float32Array, f: Frame, d: number, box?: readonly number[]): Cut {
  const out: number[] = []
  for (let q = 0; q + 8 < t.length; q += 9) {
    const h = [dot(f.n, t, q) - d, dot(f.n, t, q + 3) - d, dot(f.n, t, q + 6) - d]
    if ((h[0] > 0) === (h[1] > 0) && (h[1] > 0) === (h[2] > 0)) continue
    const p: number[] = []
    for (let e = 0; e < 3; e++) {
      const a = h[e], b = h[(e + 1) % 3]; if ((a > 0) === (b > 0)) continue
      const i = q + e * 3, j = q + ((e + 1) % 3) * 3, k = a / (a - b)
      p.push(dot(f.u, t, i) * (1 - k) + dot(f.u, t, j) * k, dot(f.v, t, i) * (1 - k) + dot(f.v, t, j) * k)
    }
    if (p.length < 4 || (box && (Math.max(p[0], p[2]) < box[0] || Math.max(p[1], p[3]) < box[1] || Math.min(p[0], p[2]) > box[2] || Math.min(p[1], p[3]) > box[3]))) continue
    const a = [t[q + 3] - t[q], t[q + 4] - t[q + 1], t[q + 5] - t[q + 2]], b = [t[q + 6] - t[q], t[q + 7] - t[q + 1], t[q + 8] - t[q + 2]]
    const m = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
    out.push(p[0], p[1], p[2], p[3], m[0] * f.u[0] + m[1] * f.u[1] + m[2] * f.u[2], m[0] * f.v[0] + m[1] * f.v[1] + m[2] * f.v[2])
  }
  return Float64Array.from(out)
}

/** Edges met on the way from the point along (dx, dy): how many go out less how many go in, and whether there is any. */
export function meets(c: Cut, x: number, y: number, dx: number, dy: number): { n: number; any: boolean } {
  let n = 0, any = false
  for (let i = 0; i < c.length; i += 6) {
    const ex = c[i + 2] - c[i], ey = c[i + 3] - c[i + 1], det = dx * ey - dy * ex; if (Math.abs(det) < 1e-14) continue
    const wx = c[i] - x, wy = c[i + 1] - y, k = (wx * ey - wy * ex) / det, s = (wx * dy - wy * dx) / det
    if (k > 0 && s >= 0 && s < 1) { any = true; n += Math.sign(dx * c[i + 4] + dy * c[i + 5]) }
  }
  return { n, any }
}
/** Along a line that is square to nothing. */
export const isIn = (c: Cut, x: number, y: number): boolean => meets(c, x, y, 0.8537, 0.5207).n > 0
/** To its nearest edge. */
export function toEdge(c: Cut, x: number, y: number): number {
  let least = Infinity
  for (let i = 0; i < c.length; i += 6) {
    const ex = c[i + 2] - c[i], ey = c[i + 3] - c[i + 1], l = ex * ex + ey * ey, k = l ? Math.min(1, Math.max(0, ((x - c[i]) * ex + (y - c[i + 1]) * ey) / l)) : 0
    least = Math.min(least, (x - c[i] - ex * k) ** 2 + (y - c[i + 1] - ey * k) ** 2)
  }
  return Math.sqrt(least)
}
/** Its corners and the middle of its edges, each once. */
export function pointsOf(c: Cut): Array<[number, number]> {
  const seen = new Map<string, [number, number]>()
  for (let i = 0; i < c.length; i += 6) for (const [x, y] of [[c[i], c[i + 1]], [c[i + 2], c[i + 3]], [(c[i] + c[i + 2]) / 2, (c[i + 1] + c[i + 3]) / 2]]) seen.set(`${Math.round(x * 1e4)},${Math.round(y * 1e4)}`, [x, y])
  return [...seen.values()]
}
