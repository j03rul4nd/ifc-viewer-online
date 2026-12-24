/**
 * Upright oriented bounding box for the selection outline.
 *
 * Buildings are vertical, so the box keeps world-up (Y) as its vertical axis and
 * only turns about it: the ground-plane footprint is the minimum-area rectangle
 * around the 2D convex hull of the points (rotating calipers over hull edges).
 * For an axis-aligned element this is exactly the axis-aligned box.
 */

export interface UprightObb {
  /** 4 footprint corners on the XZ plane, in order (x, z). */
  corners: Array<[number, number]>
  minY: number
  maxY: number
  /** Rotation of the first rectangle edge about Y, radians, in [0, PI/2). */
  angle: number
}

/** Andrew's monotone chain. Input is [x0,z0,x1,z1,...]. Returns CCW hull without repeat. */
export function convexHull2D(xz: ArrayLike<number>): Array<[number, number]> {
  const pts: Array<[number, number]> = []
  for (let i = 0; i + 1 < xz.length; i += 2) pts.push([xz[i], xz[i + 1]])
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const uniq: Array<[number, number]> = []
  for (const p of pts) {
    const l = uniq[uniq.length - 1]
    if (!l || l[0] !== p[0] || l[1] !== p[1]) uniq.push(p)
  }
  if (uniq.length < 3) return uniq
  const cross = (o: [number, number], a: [number, number], b: [number, number]) =>
    (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
  const lower: Array<[number, number]> = []
  for (const p of uniq) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop()
    lower.push(p)
  }
  const upper: Array<[number, number]> = []
  for (let i = uniq.length - 1; i >= 0; i--) {
    const p = uniq[i]
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop()
    upper.push(p)
  }
  lower.pop(); upper.pop()
  return lower.concat(upper)
}

/**
 * Minimum-area upright box around world points [x,y,z,...].
 * Null when there are no points. Ties (within 1e-9 relative) prefer the
 * axis-aligned orientation so square-ish axis-aligned items stay unchanged.
 */
export function uprightObb(positions: ArrayLike<number>): UprightObb | null {
  const n = Math.floor(positions.length / 3)
  if (n === 0) return null
  let minY = Infinity, maxY = -Infinity
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity
  const xz = new Float64Array(n * 2)
  for (let i = 0; i < n; i++) {
    const x = positions[i * 3], y = positions[i * 3 + 1], z = positions[i * 3 + 2]
    xz[i * 2] = x; xz[i * 2 + 1] = z
    if (y < minY) minY = y; if (y > maxY) maxY = y
    if (x < minX) minX = x; if (x > maxX) maxX = x
    if (z < minZ) minZ = z; if (z > maxZ) maxZ = z
  }
  const aabb: UprightObb = { corners: [[minX, minZ], [maxX, minZ], [maxX, maxZ], [minX, maxZ]], minY, maxY, angle: 0 }
  const hull = convexHull2D(xz)
  if (hull.length < 3) return aabb // point or collinear: axis box (possibly flat) is fine
  let best = aabb
  let bestArea = (maxX - minX) * (maxZ - minZ)
  for (let i = 0; i < hull.length; i++) {
    const a = hull[i], b = hull[(i + 1) % hull.length]
    let ux = b[0] - a[0], uz = b[1] - a[1]
    const len = Math.hypot(ux, uz)
    if (len === 0) continue
    ux /= len; uz /= len
    const vx = -uz, vz = ux
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity
    for (const p of hull) {
      const pu = p[0] * ux + p[1] * uz, pv = p[0] * vx + p[1] * vz
      if (pu < u0) u0 = pu; if (pu > u1) u1 = pu
      if (pv < v0) v0 = pv; if (pv > v1) v1 = pv
    }
    const area = (u1 - u0) * (v1 - v0)
    if (area < bestArea * (1 - 1e-9)) {
      bestArea = area
      const c = (u: number, v: number): [number, number] => [u * ux + v * vx, u * uz + v * vz]
      let ang = Math.atan2(uz, ux) % (Math.PI / 2)
      if (ang < 0) ang += Math.PI / 2
      best = { corners: [c(u0, v0), c(u1, v0), c(u1, v1), c(u0, v1)], minY, maxY, angle: ang }
    }
  }
  return best
}

/** Grow the footprint outward by `pad` on every side and vertically. */
export function padObb(o: UprightObb, pad: number): UprightObb {
  const cx = o.corners.reduce((s, c) => s + c[0], 0) / 4
  const cz = o.corners.reduce((s, c) => s + c[1], 0) / 4
  const e1 = [o.corners[1][0] - o.corners[0][0], o.corners[1][1] - o.corners[0][1]]
  const e2 = [o.corners[3][0] - o.corners[0][0], o.corners[3][1] - o.corners[0][1]]
  const l1 = Math.hypot(e1[0], e1[1]), l2 = Math.hypot(e2[0], e2[1])
  const u = l1 > 0 ? [e1[0] / l1, e1[1] / l1] : (l2 > 0 ? [e2[1] / l2, -e2[0] / l2] : [1, 0])
  const v = [-u[1], u[0]]
  const hu = l1 / 2 + pad, hv = l2 / 2 + pad
  const c = (su: number, sv: number): [number, number] => [cx + su * hu * u[0] + sv * hv * v[0], cz + su * hu * u[1] + sv * hv * v[1]]
  return { corners: [c(-1, -1), c(1, -1), c(1, 1), c(-1, 1)], minY: o.minY - pad, maxY: o.maxY + pad, angle: o.angle }
}

/** 12 edges as line-segment pairs: [x,y,z,...] of length 72. */
export function obbEdgeSegments(o: UprightObb): Float32Array {
  const P = (i: number, y: number) => [o.corners[i][0], y, o.corners[i][1]]
  const out: number[] = []
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4
    out.push(...P(i, o.minY), ...P(j, o.minY), ...P(i, o.maxY), ...P(j, o.maxY), ...P(i, o.minY), ...P(i, o.maxY))
  }
  return new Float32Array(out)
}

/** Keep at most `max` points by striding. */
export function samplePositions(src: ArrayLike<number>, max: number): ArrayLike<number> {
  const n = Math.floor(src.length / 3)
  if (n <= max) return src
  const step = Math.ceil(n / max)
  const out = new Float64Array(Math.ceil(n / step) * 3)
  let k = 0
  for (let i = 0; i < n; i += step) { out[k++] = src[i * 3]; out[k++] = src[i * 3 + 1]; out[k++] = src[i * 3 + 2] }
  return out.subarray(0, k)
}
