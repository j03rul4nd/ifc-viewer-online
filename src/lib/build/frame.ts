// The camera that shows a whole building, or a bridge three hundred metres long,
// as big as the screen lets it. Pure.

export type V3 = readonly [number, number, number]
export interface Pose { position: V3; target: V3 }
const RAD = Math.PI / 180

/** Which way to look from: a long one from its side, the others from a corner. Degrees around the vertical axis. */
export function sideOf(points: ArrayLike<number>): number {
  let n = 0, mx = 0, mz = 0
  for (let i = 0; i + 2 < points.length; i += 3) { mx += points[i]; mz += points[i + 2]; n++ }
  if (!n) return 35
  mx /= n; mz /= n
  let xx = 0, zz = 0, xz = 0
  for (let i = 0; i + 2 < points.length; i += 3) { const x = points[i] - mx, z = points[i + 2] - mz; xx += x * x; zz += z * z; xz += x * z }
  const axis = Math.atan2(2 * xz, xx - zz) / 2, mid = (xx + zz) / 2, off = Math.hypot((xx - zz) / 2, xz), long = Math.sqrt((mid + off) / Math.max(1e-9, mid - off))
  return (Math.atan2(Math.cos(axis), -Math.sin(axis)) / RAD) - (long > 2.5 ? 24 : 50)
}
/** The nearest place from where all of them are seen, looking that way. */
export function fit(points: ArrayLike<number>, azimuth: number, elevation: number, fovDeg: number, aspect: number, fill = 0.88): Pose {
  const a = azimuth * RAD, e = elevation * RAD, f: V3 = [-Math.cos(a) * Math.cos(e), -Math.sin(e), -Math.sin(a) * Math.cos(e)], r: V3 = [Math.sin(a), 0, -Math.cos(a)], u: V3 = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]]
  const tv = Math.tan((fovDeg * RAD) / 2) * fill, th = tv * aspect, m = [-Infinity, -Infinity, -Infinity, -Infinity]; let near = Infinity, far = -Infinity
  const dot = (v: V3, i: number): number => v[0] * points[i] + v[1] * points[i + 1] + v[2] * points[i + 2]
  for (let i = 0; i + 2 < points.length; i += 3) {
    const x = dot(r, i), y = dot(u, i), z = dot(f, i); near = Math.min(near, z); far = Math.max(far, z)
    m[0] = Math.max(m[0], x - z * th); m[1] = Math.max(m[1], -x - z * th); m[2] = Math.max(m[2], y - z * tv); m[3] = Math.max(m[3], -y - z * tv)
  }
  const cx = (m[0] - m[1]) / 2, cy = (m[2] - m[3]) / 2, cz = Math.min(-(m[0] + m[1]) / (2 * th), -(m[2] + m[3]) / (2 * tv), near - 0.5), t = (near + far) / 2
  const to = (z: number): V3 => [r[0] * cx + u[0] * cy + f[0] * z, r[1] * cx + u[1] * cy + f[1] * z, r[2] * cx + u[2] * cy + f[2] * z]
  return { position: to(cz), target: to(t) }
}
