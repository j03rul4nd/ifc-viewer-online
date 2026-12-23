/**
 * Which building of the map is under the cursor, quickly enough to ask on every
 * press. Raycasting the loaded city takes half a second, and the far cells keep
 * no triangles to raycast (city-lod). So each building is kept as the box around
 * it cut at the corners: eight walls and two lids, ten numbers. Unlike a plain
 * box it also fits the blocks that stand at 45 degrees to the axes, as
 * Barcelona's do.
 */

/** Numbers per hull: min and max along x, y, z, x + y and x - y. */
export const HULL = 10

/** Write the hull of vertices [start, end) of `pos` into `out`, z up. */
export function writeHull(
  pos: ArrayLike<number>, start: number, end: number, out: Float32Array, at: number, index?: ArrayLike<number> | null,
): void {
  for (let k = 0; k < HULL; k += 2) { out[at + k] = Infinity; out[at + k + 1] = -Infinity }
  const grow = (k: number, v: number): void => {
    if (v < out[at + k]) out[at + k] = v
    if (v > out[at + k + 1]) out[at + k + 1] = v
  }
  for (let i = start; i < end; i++) {
    const v = (index ? index[i] : i) * 3
    const x = pos[v]
    const y = pos[v + 1]
    grow(0, x); grow(2, y); grow(4, pos[v + 2]); grow(6, x + y); grow(8, x - y)
  }
}

/** The hull around all of `hulls`: a ray that misses it misses every one. */
export function wrapHulls(hulls: Float32Array): Float32Array {
  const out = new Float32Array(HULL)
  for (let k = 0; k < HULL; k += 2) { out[k] = Infinity; out[k + 1] = -Infinity }
  for (let i = 0; i < hulls.length; i += 2) {
    const k = i % HULL
    if (hulls[i] < out[k]) out[k] = hulls[i]
    if (hulls[i + 1] > out[k + 1]) out[k + 1] = hulls[i + 1]
  }
  return out
}

export interface Ray6 { x: number; y: number; z: number; dx: number; dy: number; dz: number }

/** Where along the ray it enters hull `at`, or Infinity; 0 when it starts inside. */
export function enterHull(h: Float32Array, at: number, r: Ray6): number {
  let near = -Infinity
  let far = Infinity
  for (let k = 0; k < HULL; k += 2) {
    const o = k === 0 ? r.x : k === 2 ? r.y : k === 4 ? r.z : k === 6 ? r.x + r.y : r.x - r.y
    const d = k === 0 ? r.dx : k === 2 ? r.dy : k === 4 ? r.dz : k === 6 ? r.dx + r.dy : r.dx - r.dy
    const lo = h[at + k]
    const hi = h[at + k + 1]
    if (d === 0) {
      if (o < lo || o > hi) return Infinity
      continue
    }
    const a = (lo - o) / d
    const b = (hi - o) / d
    near = Math.max(near, Math.min(a, b))
    far = Math.min(far, Math.max(a, b))
    if (near > far) return Infinity
  }
  return far > 0 ? Math.max(0, near) : Infinity
}

/**
 * The nearest hull the ray enters before `limit`, as a distance along it. One it
 * starts in does not count: that is a courtyard, not a wall.
 */
export function castHulls(hulls: Float32Array, r: Ray6, limit = Infinity): number {
  let best = limit
  for (let at = 0; at < hulls.length; at += HULL) {
    const t = enterHull(hulls, at, r)
    if (t > 0 && t < best) best = t
  }
  return best < limit ? best : Infinity
}

/** Where the ray meets triangles [start, end) of `pos`, either side, before `limit`. */
export function castTriangles(
  pos: ArrayLike<number>, start: number, end: number, r: Ray6, limit = Infinity, index?: ArrayLike<number> | null,
): number {
  let best = limit
  for (let i = start; i + 2 < end; i += 3) {
    const a = (index ? index[i] : i) * 3
    const b = (index ? index[i + 1] : i + 1) * 3
    const c = (index ? index[i + 2] : i + 2) * 3
    const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2]
    const vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2]
    const px = r.dy * vz - r.dz * vy, py = r.dz * vx - r.dx * vz, pz = r.dx * vy - r.dy * vx
    const det = ux * px + uy * py + uz * pz
    if (det === 0) continue
    const sx = r.x - pos[a], sy = r.y - pos[a + 1], sz = r.z - pos[a + 2]
    const u = (sx * px + sy * py + sz * pz) / det
    if (u < 0 || u > 1) continue
    const qx = sy * uz - sz * uy, qy = sz * ux - sx * uz, qz = sx * uy - sy * ux
    const v = (r.dx * qx + r.dy * qy + r.dz * qz) / det
    if (v < 0 || u + v > 1) continue
    const t = (vx * qx + vy * qy + vz * qz) / det
    if (t > 0 && t < best) best = t
  }
  return best < limit ? best : Infinity
}
