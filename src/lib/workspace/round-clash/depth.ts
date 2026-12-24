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
