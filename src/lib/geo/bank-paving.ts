// ─── bank-paving ──────────────────────────────────────────────────────────────
// Paving that ends at the water's edge ends at the height of the bank.
//
// Pavements and squares are cut exactly along the mapped water, and that is the line
// where the ground falls to the bed: a corner on it read the bank or the bed as the
// last millimetre had it, and slabs of paving hung down into the river like teeth.
// So a point on the water, or a hand from it, asks the land beside it.
//
// Pure: no three, no scene.

import { pointInRing, type FootprintIndex } from './road-clearance'

type P2 = { x: number; y: number }

/** How far from the line the ground may already be falling, metres. */
const EDGE_M = 0.6
/** Less than this between the point and the land beside it is a slope, metres. */
const STEP_M = 0.4
const AROUND = Array.from({ length: 8 }, (_, k) => [EDGE_M * Math.cos((k * Math.PI) / 4), EDGE_M * Math.sin((k * Math.PI) / 4)] as const)

/** Ground heights for paving inside `ring`: the same function where no water is near it. */
export function bankGround(groundM: (x: number, y: number) => number, water: FootprintIndex, ring: ReadonlyArray<P2>): (x: number, y: number) => number {
  if (!water.size) return groundM
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (const p of ring) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y) }
  const near = water.query(x0 - EDGE_M, y0 - EDGE_M, x1 + EDGE_M, y1 + EDGE_M)
  if (!near.length) return groundM
  // The pieces of shore by this paving: most of what lies in a river's box is streets away from it.
  const shore: number[] = []
  for (const { pts } of near) for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[j], b = pts[i]
    if (Math.max(a.x, b.x) > x0 - EDGE_M && Math.min(a.x, b.x) < x1 + EDGE_M && Math.max(a.y, b.y) > y0 - EDGE_M && Math.min(a.y, b.y) < y1 + EDGE_M) shore.push(a.x, a.y, b.x, b.y)
  }
  if (!shore.length) return groundM
  const atShore = (x: number, y: number): boolean => {
    for (let i = 0; i < shore.length; i += 4) {
      const ax = shore[i], ay = shore[i + 1], dx = shore[i + 2] - ax, dy = shore[i + 3] - ay
      const t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)))
      if (Math.hypot(ax + dx * t - x, ay + dy * t - y) < EDGE_M) return true
    }
    return false
  }
  const wet = (x: number, y: number): boolean =>
    near.some((w) => x >= w.minX && x <= w.maxX && y >= w.minY && y <= w.maxY && pointInRing({ x, y }, w.pts))
  return (x, y) => {
    const h = groundM(x, y)
    if (!atShore(x, y)) return h
    let land = -Infinity
    for (const [dx, dy] of AROUND) if (!wet(x + dx, y + dy)) land = Math.max(land, groundM(x + dx, y + dy))
    return land - h > STEP_M ? land : h
  }
}
