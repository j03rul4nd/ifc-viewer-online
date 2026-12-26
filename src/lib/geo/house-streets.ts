// ─── house-streets ────────────────────────────────────────────────────────────
// Where the street is, asked from a wall: a house has its door, its best windows and its
// gable on that side, and OSM says nothing of which one it is.
//
// PURE: metres in and out.

export interface StreetHit { dx: number; dy: number; d: number }
export type StreetFinder = (x: number, y: number) => StreetHit | null

const CELL_M = 30
/** Further than this a road is somebody else's. */
const REACH_M = 34

/** Lines in metres; answers the way to the nearest one, or null. */
export function streetFinder(lines: Iterable<ReadonlyArray<{ x: number; y: number }>>): StreetFinder {
  // One number a cell: asked twenty-five times a wall, names made of text were a tenth of the building work.
  const cell = (gx: number, gy: number): number => gx * 2_000_003 + gy
  const grid = new Map<number, number[]>()
  const seg: number[] = []
  for (const line of lines) for (let i = 0; i + 1 < line.length; i++) {
    const a = line[i], b = line[i + 1], l = Math.hypot(b.x - a.x, b.y - a.y), n = Math.max(1, Math.ceil(l / CELL_M))
    for (let k = 0; k < n; k++) {
      const x0 = a.x + ((b.x - a.x) * k) / n, y0 = a.y + ((b.y - a.y) * k) / n, x1 = a.x + ((b.x - a.x) * (k + 1)) / n, y1 = a.y + ((b.y - a.y) * (k + 1)) / n
      const key = cell(Math.floor((x0 + x1) / 2 / CELL_M), Math.floor((y0 + y1) / 2 / CELL_M))
      const at = grid.get(key)
      if (at) at.push(seg.length); else grid.set(key, [seg.length])
      seg.push(x0, y0, x1, y1)
    }
  }
  return (x, y) => {
    let best: StreetHit | null = null
    const cx = Math.floor(x / CELL_M), cy = Math.floor(y / CELL_M)
    for (let gx = cx - 2; gx <= cx + 2; gx++) for (let gy = cy - 2; gy <= cy + 2; gy++) for (const i of grid.get(cell(gx, gy)) ?? []) {
      const ax = seg[i], ay = seg[i + 1], ex = seg[i + 2] - ax, ey = seg[i + 3] - ay, l2 = ex * ex + ey * ey
      const t = l2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / l2)) : 0
      const dx = ax + ex * t - x, dy = ay + ey * t - y, d = Math.hypot(dx, dy)
      if (d < REACH_M && (!best || d < best.d)) best = { dx, dy, d }
    }
    return best
  }
}

/** How far the street is in front of a wall whose middle is (x, y) and that looks along (nx, ny); Infinity when it is not. */
export function streetBefore(find: StreetFinder, x: number, y: number, nx: number, ny: number): number {
  const h = find(x + nx * 1.5, y + ny * 1.5)
  return h && (h.d < 1 || (h.dx * nx + h.dy * ny) / h.d > 0.62) ? h.d : Infinity
}

interface RoadLike {
  kind: string
  ring?: ReadonlyArray<{ lat: number; lon: number }>
  style: { highway?: string; roadClass?: string }
  vertical?: { structure?: string }
}
/** The streets a house may stand on: not a yard's service road, a path across a park or a tunnel. */
export function houseStreets(features: ReadonlyArray<RoadLike>, toMetres: (lat: number, lon: number) => { x: number; y: number }): StreetFinder {
  const lines: Array<Array<{ x: number; y: number }>> = []
  for (const f of features) {
    if (f.kind !== 'road' || !f.ring || f.ring.length < 2 || f.vertical?.structure === 'tunnel') continue
    const h = f.style.highway
    if (h === 'service' || !(f.style.roadClass === 'vehicular' || h === 'pedestrian' || h === 'living_street')) continue
    lines.push(f.ring.map((p) => toMetres(p.lat, p.lon)))
  }
  return streetFinder(lines)
}
