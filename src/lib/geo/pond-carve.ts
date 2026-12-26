// ─── pond carve ───────────────────────────────────────────────────────────────
// The bed of an inland pond, cut into the terrain under its water.
//
// A pond's water is drawn flat at the low ground of its shore (osm-scene's
// waterLevelM). The DEM inside a small pond is not flat: it smears the banks
// and the planting across it, so parts of the terrain stand above the water and
// pierce it. Which surface wins then changes as the camera moves, and the pond
// reads as a patchwork of water and ground — the Plaça de Gaudí pond in front
// of the Sagrada Família was the case that showed it.
//
// The answer is the beach-carve one: correct the ground where the map knows
// better. Inside each pond the terrain is held a little under the water level
// that pond is drawn at, so the water always lies over its own bed.

export interface P { x: number; y: number }

/** How far under the water the bed is held, metres: clear of depth precision. */
export const POND_BED_DEPTH_M = 1.5

function inRing(p: P, ring: ReadonlyArray<P>): boolean {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i], b = ring[j]
    if ((a.y > p.y) !== (b.y > p.y) && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside
  }
  return inside
}

/** Below this many vertices the plain even-odd scan is already cheap. */
const BANDED_MIN_VERTICES = 32

/**
 * `inRing` for one ring, asked many times (every terrain sample under a pond,
 * T-361b: a reservoir outline at Vielha held the main thread for 2 s).
 * The ring's edges are filed into horizontal bands; an edge can only flip the
 * parity at height y if it spans y, so only y's band is read — with the same
 * per-edge test, hence the same answer.
 */
export function ringTester(ring: ReadonlyArray<P>): (x: number, y: number) => boolean {
  const n = ring.length
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
  for (const p of ring) {
    if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) return (x, y) => inRing({ x, y }, ring)
    x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y)
  }
  // Outside the ring's box first: a lagoon asks each of its islands about every point.
  if (n < BANDED_MIN_VERTICES) return (x, y) => x >= x0 && x <= x1 && y >= y0 && y <= y1 && inRing({ x, y }, ring)
  const bands = Math.max(1, Math.min(4096, n >> 1))
  const h = (y1 - y0) / bands
  if (!(h > 0)) return (x, y) => inRing({ x, y }, ring)
  const bandOf = (y: number): number => Math.min(bands - 1, Math.max(0, Math.floor((y - y0) / h)))
  const lists: number[][] = Array.from({ length: bands }, () => [])
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const lo = Math.min(ring[i].y, ring[j].y), hi = Math.max(ring[i].y, ring[j].y)
    // One band of slack each side: the binning rounds, an edge must not be lost.
    const b0 = Math.max(0, bandOf(lo) - 1), b1 = Math.min(bands - 1, bandOf(hi) + 1)
    for (let b = b0; b <= b1; b++) lists[b].push(i)
  }
  return (x, y) => {
    if (!(y >= y0 && y <= y1 && x >= x0 && x <= x1)) return false
    let inside = false
    for (const i of lists[bandOf(y)]) {
      const a = ring[i], b = ring[i === 0 ? n - 1 : i - 1]
      if ((a.y > y) !== (b.y > y) && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) inside = !inside
    }
    return inside
  }
}

/**
 * The water level of a pond, as osm-scene draws it: a low percentile of the
 * ground under its outline, so one bad DEM pixel does not sink it.
 */
export function pondLevelM(ring: ReadonlyArray<P>, groundM: (x: number, y: number) => number): number {
  const samples = ring.map((p) => groundM(p.x, p.y)).sort((a, b) => a - b)
  return samples[Math.min(samples.length - 1, Math.round(0.05 * (samples.length - 1)))]
}

/**
 * The corrected ground: inside a pond, never above its bed; elsewhere the
 * measurement. Rings and levels are parallel arrays, in local metres.
 */
export function carvePonds(
  rings: ReadonlyArray<ReadonlyArray<P>>,
  /** One level each, or the surface of a river with a fall. */
  levelsM: ReadonlyArray<number | ((x: number, y: number) => number)>,
  /** The islands of each pond, parallel: their ground is not a bed. */
  islands: ReadonlyArray<ReadonlyArray<ReadonlyArray<P>>> = [],
): (x: number, y: number, measuredM: number) => number {
  if (rings.length === 0) return (_x, _y, h) => h
  const boxes = rings.map((r) => {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
    for (const p of r) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y) }
    return { x0, x1, y0, y1 }
  })
  const tests = rings.map(ringTester)
  const isles = rings.map((_, k) => (islands[k] ?? []).map(ringTester))
  return (x, y, h) => {
    for (let k = 0; k < rings.length; k++) {
      const b = boxes[k]
      if (x < b.x0 || x > b.x1 || y < b.y0 || y > b.y1) continue
      if (tests[k](x, y) && !isles[k].some((on) => on(x, y))) {
        const level = levelsM[k]
        return Math.min(h, (typeof level === 'number' ? level : level(x, y)) - POND_BED_DEPTH_M)
      }
    }
    return h
  }
}
