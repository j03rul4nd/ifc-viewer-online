// ─── How deep two elements cross, along their own sides ──────────────────────
// The engine measures on boxes along the axes of the file. In a building that is
// not square to them a 6 cm crossing reads 30, and a graze reads 20. Here it is
// measured along the sides of the two elements: the same figure in a building
// square to its axes, and the same figure however the building is turned.

/** Sides kept of each element, the biggest first. A round pipe has many, all alike. */
const MAX_SIDES = 24
/** Two sides this close (cosine) are one: about 1.5 degrees. */
const ALIKE = 0.99966

export interface Solid { /** Its corners, each once. */ points: Float32Array; /** Directions of its sides, x y z. */ sides: Float32Array }

/** `t`: triangles, nine numbers each. Null when it has no side that can be measured. */
export function solidOf(t: Float32Array): Solid | null {
  const seen = new Set<string>(), points: number[] = [], sides: Array<{ x: number; y: number; z: number; area: number }> = []
  for (let q = 0; q + 8 < t.length; q += 9) {
    for (let k = q; k < q + 9; k += 3) {
      const key = `${Math.round(t[k] * 1e4)},${Math.round(t[k + 1] * 1e4)},${Math.round(t[k + 2] * 1e4)}`
      if (!seen.has(key)) { seen.add(key); points.push(t[k], t[k + 1], t[k + 2]) }
    }
    const ax = t[q + 3] - t[q], ay = t[q + 4] - t[q + 1], az = t[q + 5] - t[q + 2], bx = t[q + 6] - t[q], by = t[q + 7] - t[q + 1], bz = t[q + 8] - t[q + 2]
    let x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx
    const area = Math.hypot(x, y, z)
    if (!(area > 1e-10)) continue
    x /= area; y /= area; z /= area
    const same = sides.find((s) => Math.abs(s.x * x + s.y * y + s.z * z) > ALIKE)
    // The biggest triangle of a side says best which way it looks.
    if (!same) { if (sides.length < 400) sides.push({ x, y, z, area }) } else { if (area > same.area) { same.x = x; same.y = y; same.z = z }; same.area += area }
  }
  if (!sides.length) return null
  return { points: Float32Array.from(points), sides: Float32Array.from(sides.sort((a, b) => b.area - a.area).slice(0, MAX_SIDES).flatMap((s) => [s.x, s.y, s.z])) }
}

function reach(p: Float32Array, x: number, y: number, z: number): [number, number] {
  let low = Infinity, high = -Infinity
  for (let i = 0; i < p.length; i += 3) { const d = p[i] * x + p[i + 1] * y + p[i + 2] * z; if (d < low) low = d; if (d > high) high = d }
  return [low, high]
}

/** Metres they share along the side where they share least. */
export function depthOf(a: Solid, b: Solid): number {
  let least = Infinity
  for (const s of [a.sides, b.sides]) for (let i = 0; i < s.length; i += 3) {
    const p = reach(a.points, s[i], s[i + 1], s[i + 2]), q = reach(b.points, s[i], s[i + 1], s[i + 2])
    least = Math.min(least, Math.min(p[1], q[1]) - Math.max(p[0], q[0]))
  }
  return Math.max(0, least)
}

// ── With an opening in it ─────────────────────────────────────────────────────
// Seen from its sides a wall has no opening: a pipe that leaves its hole by 8 cm
// read 12, which is all the pipe. There it is measured on what the two share.

/** Pairs of side and edge looked at, at most; and what is taken for touching, in metres. */
const MAX_PAIRS = 6e6, EPS = 1e-6, FLAT = 1e-3

/** Something of it is on both sides of one of its faces: an opening, or an L. `closed`: without that, nobody can say what is inside. */
export function shapeOf(t: Float32Array, s: Solid): { hollow: boolean; closed: boolean } {
  let sx = 0, sy = 0, sz = 0, all = 0, hollow = false
  const seen = new Set<string>()
  for (let q = 0; q + 8 < t.length; q += 9) {
    const [x, y, z] = normal(t, q), area = Math.hypot(x, y, z)
    sx += x; sy += y; sz += z; all += area
    if (hollow || !(area > 1e-10) || s.points.length * (t.length / 9) > MAX_PAIRS) continue
    const n = [x / area, y / area, z / area], d = n[0] * t[q] + n[1] * t[q + 1] + n[2] * t[q + 2], key = [...n, d].map((v) => Math.round(v * 1e3)).join()
    if (seen.has(key)) continue
    seen.add(key)
    const [low, high] = reach(s.points, n[0], n[1], n[2]); hollow = low < d - FLAT && high > d + FLAT
  }
  return { hollow, closed: all > 0 && Math.hypot(sx, sy, sz) < 1e-3 * all }
}

const normal = (t: Float32Array, q: number): [number, number, number] => {
  const ax = t[q + 3] - t[q], ay = t[q + 4] - t[q + 1], az = t[q + 5] - t[q + 2], bx = t[q + 6] - t[q], by = t[q + 7] - t[q + 1], bz = t[q + 8] - t[q + 2]
  return [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx]
}

/** Where the line p + k·d goes through the triangle; null when it does not, or runs along it. */
function through(t: Float32Array, q: number, px: number, py: number, pz: number, dx: number, dy: number, dz: number): number | null {
  const ax = t[q + 3] - t[q], ay = t[q + 4] - t[q + 1], az = t[q + 5] - t[q + 2], bx = t[q + 6] - t[q], by = t[q + 7] - t[q + 1], bz = t[q + 8] - t[q + 2]
  const hx = dy * bz - dz * by, hy = dz * bx - dx * bz, hz = dx * by - dy * bx, det = ax * hx + ay * hy + az * hz
  if (Math.abs(det) < 1e-14) return null
  const wx = px - t[q], wy = py - t[q + 1], wz = pz - t[q + 2], u = (wx * hx + wy * hy + wz * hz) / det
  if (u < -EPS || u > 1 + EPS) return null
  const vx = wy * az - wz * ay, vy = wz * ax - wx * az, vz = wx * ay - wy * ax, v = (dx * vx + dy * vy + dz * vz) / det
  return v < -EPS || u + v > 1 + EPS ? null : (bx * vx + by * vy + bz * vz) / det
}

/** Inside: what goes in and what comes out of it, along a line that is square to nothing, do not cancel. */
function inside(t: Float32Array, x: number, y: number, z: number): boolean {
  let n = 0
  for (let q = 0; q + 8 < t.length; q += 9) { const k = through(t, q, x, y, z, 0.5377, 0.2939, 0.7903); if (k !== null && k > 0) { const [a, b, c] = normal(t, q); n += Math.sign(a * 0.5377 + b * 0.2939 + c * 0.7903) } }
  return n !== 0
}

/** Corners of what the two share. Null when it is too much to look at. */
function shared(a: Float32Array, b: Float32Array): Float32Array | null {
  const box = (t: Float32Array): number[] => { const m = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]; for (let i = 0; i < t.length; i++) { const k = i % 3; if (t[i] < m[k]) m[k] = t[i]; if (t[i] > m[k + 3]) m[k + 3] = t[i] } return m }
  const p = box(a), q = box(b), low = [0, 1, 2].map((k) => Math.max(p[k], q[k]) - EPS), high = [0, 1, 2].map((k) => Math.min(p[k + 3], q[k + 3]) + EPS)
  const near = (t: Float32Array): number[] => { const l: number[] = []; for (let i = 0; i + 8 < t.length; i += 9) if ([0, 1, 2].every((k) => Math.min(t[i + k], t[i + 3 + k], t[i + 6 + k]) <= high[k] && Math.max(t[i + k], t[i + 3 + k], t[i + 6 + k]) >= low[k])) l.push(i); return l }
  const out: number[] = [], na = near(a), nb = near(b)
  if (na.length * nb.length * 6 > MAX_PAIRS) return null
  for (const [t, mine, other, theirs] of [[a, na, b, nb], [b, nb, a, na]] as const) {
    const seen = new Set<string>()
    for (const i of mine) for (let e = 0; e < 3; e++) {
      const s = i + e * 3, f = i + ((e + 1) % 3) * 3, x = t[s], y = t[s + 1], z = t[s + 2], dx = t[f] - x, dy = t[f + 1] - y, dz = t[f + 2] - z
      for (const j of theirs) { const k = through(other, j, x, y, z, dx, dy, dz); if (k !== null && k >= -EPS && k <= 1 + EPS) out.push(x + dx * k, y + dy * k, z + dz * k) }
      const key = `${x},${y},${z}`
      if (seen.has(key) || x < low[0] || y < low[1] || z < low[2] || x > high[0] || y > high[1] || z > high[2]) continue
      seen.add(key); if (seen.size * other.length / 9 > MAX_PAIRS) return null
      if (inside(other, x, y, z)) out.push(x, y, z)
    }
  }
  return Float32Array.from(out)
}

/** Metres of what they share, along the side where it is thinnest. Never more than `most`, which is what they share seen from outside. */
export function sharedDepth(a: { t: Float32Array; solid: Solid }, b: { t: Float32Array; solid: Solid }, most: number): number {
  const p = shared(a.t, b.t); if (!p || !p.length) return most
  let least = most
  for (const s of [a.solid.sides, b.solid.sides]) for (let i = 0; i < s.length; i += 3) { const [low, high] = reach(p, s[i], s[i + 1], s[i + 2]); least = Math.min(least, high - low) }
  return least
}
