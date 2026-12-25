// ─── river-surface ────────────────────────────────────────────────────────────
// The surface of a river mapped as an area, along its fall.
//
// A lake is level and a river is not. Drawn at one level, that of its lowest reach,
// a river that comes ten metres down in five kilometres lay ten metres deep in its
// own bed at the upper end: the quays of a town stood over it like cliffs.
//
// The elevation knows the river's height reach by reach: it is the low ground along
// its banks. Read in windows, a low percentile of each, and carried smoothly from one
// to the next. A body with no fall worth drawing keeps its single level.

export interface P { x: number; y: number }

/** Between readings along the bank, metres. */
const STEP_M = 25
/** A reach: what one height is read from, metres to each side. */
const REACH_M = 160
/** Between the reaches' centres, metres. */
const EVERY_M = 80
/** The bank is not exactly on the elevation's own: the lower side of these is the water. */
const ASIDE_M = 14
/** Less fall than this is the elevation's noise, metres. */
export const RIVER_FALL_M = 1.5
/** The surface is kept on a lattice of this size and read between. */
const CELL_M = 40

/** Level at a point in the ring's own metres, or null when one level will do. */
export function riverSurface(ring: ReadonlyArray<P>, surveyM: (x: number, y: number) => number): ((x: number, y: number) => number) | null {
  const at: P[] = [], low: number[] = []
  let carry = 0
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], l = Math.hypot(b.x - a.x, b.y - a.y)
    if (l < 1e-6) continue
    const nx = -(b.y - a.y) / l, ny = (b.x - a.x) / l
    let s = carry
    for (; s < l; s += STEP_M) {
      const x = a.x + ((b.x - a.x) * s) / l, y = a.y + ((b.y - a.y) * s) / l
      at.push({ x, y })
      low.push(Math.min(surveyM(x, y), surveyM(x + nx * ASIDE_M, y + ny * ASIDE_M), surveyM(x - nx * ASIDE_M, y - ny * ASIDE_M)))
    }
    carry = s - l
  }
  if (at.length < 8) return null
  // By squares, so a long river does not ask every reading about every other.
  const near = <T>(items: ReadonlyArray<P>, r: number, pick: (i: number) => T) => {
    const cells = new Map<string, number[]>()
    items.forEach((p, i) => { const k = `${Math.floor(p.x / r)},${Math.floor(p.y / r)}`, c = cells.get(k); if (c) c.push(i); else cells.set(k, [i]) })
    return (x: number, y: number): T[] => {
      const out: T[] = [], cx = Math.floor(x / r), cy = Math.floor(y / r)
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) for (const k of cells.get(`${cx + i},${cy + j}`) ?? []) {
        if (Math.hypot(items[k].x - x, items[k].y - y) <= r) out.push(pick(k))
      }
      return out
    }
  }
  const lows = near(at, REACH_M, (i) => low[i])
  const knots: Array<P & { m: number }> = []
  for (let i = 0; i < at.length; i += Math.round(EVERY_M / STEP_M)) {
    const w = lows(at[i].x, at[i].y).sort((a, b) => a - b)
    knots.push({ ...at[i], m: w[Math.floor(w.length * 0.2)] })
  }
  const all = knots.map((k) => k.m).sort((a, b) => a - b)
  if (all[Math.floor(all.length * 0.95)] - all[Math.floor(all.length * 0.05)] < RIVER_FALL_M) return null
  const reach = 2 * REACH_M, around = near(knots, reach, (i) => knots[i])
  const level = (x: number, y: number): number => {
    let sum = 0, w = 0
    for (const k of around(x, y)) { const d = Math.hypot(k.x - x, k.y - y) / REACH_M, g = Math.exp(-2 * d * d); sum += k.m * g; w += g }
    if (w > 0) return sum / w
    let best = Infinity, m = knots[0].m
    for (const k of knots) { const d = Math.hypot(k.x - x, k.y - y); if (d < best) { best = d; m = k.m } }
    return m
  }
  const lattice = new Map<string, number>()
  const node = (i: number, j: number): number => {
    const k = `${i},${j}`
    let v = lattice.get(k)
    if (v === undefined) lattice.set(k, v = level(i * CELL_M, j * CELL_M))
    return v
  }
  return (x, y) => {
    const u = x / CELL_M, v = y / CELL_M, i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j
    return (node(i, j) * (1 - f) + node(i + 1, j) * f) * (1 - g) + (node(i, j + 1) * (1 - f) + node(i + 1, j + 1) * f) * g
  }
}
