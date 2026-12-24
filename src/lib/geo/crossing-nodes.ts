// ─── crossing-nodes ───────────────────────────────────────────────────────────
// A crossing mapped as one node on the road, given the line it stands for.
//
// Most cities map a zebra as `highway=crossing` on the carriageway and nothing
// else. People cross a road square to it, so that is where the stripes go.
//
// PURE: metres in a local frame.

type P2 = { x: number; y: number }

interface CrossedRoad { id: string; centre: ReadonlyArray<P2>; halfWidths: ReadonlyArray<number> }

/** The node is ON the road; further than this it belongs to something else. */
const ON_ROAD_M = 1.5
/** A node this close to the end of a road is the junction itself: no way across is stated. */
const END_M = 1.5
/** The line reaches the pavement, so the kerb there comes down. */
const OVER_KERB_M = 0.6
const CELL_M = 25

/** Two crossings this close, going the same way, are one mapped twice. */
const SAME_M = 8

/** Is this node's crossing the one already drawn from a way? */
export function sameCrossing(
  at: P2, made: { a: P2; b: P2 }, way: { a: P2; b: P2; half: number },
): boolean {
  const d = segmentDistance(at, way.a, way.b)
  if (d < way.half + 1.5) return true
  const ux = made.b.x - made.a.x, uy = made.b.y - made.a.y, vx = way.b.x - way.a.x, vy = way.b.y - way.a.y
  const cos = Math.abs(ux * vx + uy * vy) / ((Math.hypot(ux, uy) * Math.hypot(vx, vy)) || 1)
  return d < way.half + SAME_M && cos > 0.8
}

export function segmentDistance(p: P2, a: P2, b: P2): number {
  const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy
  const t = l2 > 0 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2)) : 0
  return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t)
}

export function crossingPlacer(roads: ReadonlyArray<CrossedRoad>): (at: P2) => { a: P2; b: P2; id: string } | null {
  const grid = new Map<string, Array<{ road: CrossedRoad; i: number }>>()
  for (const road of roads) {
    for (let i = 0; i < road.centre.length - 1; i++) {
      const a = road.centre[i], b = road.centre[i + 1]
      for (let x = Math.floor((Math.min(a.x, b.x) - ON_ROAD_M) / CELL_M); x <= Math.floor((Math.max(a.x, b.x) + ON_ROAD_M) / CELL_M); x++) {
        for (let y = Math.floor((Math.min(a.y, b.y) - ON_ROAD_M) / CELL_M); y <= Math.floor((Math.max(a.y, b.y) + ON_ROAD_M) / CELL_M); y++) {
          const k = `${x}:${y}`, list = grid.get(k)
          if (list) list.push({ road, i })
          else grid.set(k, [{ road, i }])
        }
      }
    }
  }
  return (at) => {
    let best: { road: CrossedRoad; i: number } | null = null, near = ON_ROAD_M
    for (const s of grid.get(`${Math.floor(at.x / CELL_M)}:${Math.floor(at.y / CELL_M)}`) ?? []) {
      const d = segmentDistance(at, s.road.centre[s.i], s.road.centre[s.i + 1])
      if (d < near) { near = d; best = s }
    }
    if (!best) return null
    const { road, i } = best, c = road.centre
    for (const e of [c[0], c[c.length - 1]]) if (Math.hypot(at.x - e.x, at.y - e.y) < END_M) return null
    // At a bend the road's direction is that of both its sides.
    let dx = c[i + 1].x - c[i].x, dy = c[i + 1].y - c[i].y
    const l = Math.hypot(dx, dy); dx /= l; dy /= l
    const j = Math.hypot(at.x - c[i].x, at.y - c[i].y) < 1 ? i - 1 : Math.hypot(at.x - c[i + 1].x, at.y - c[i + 1].y) < 1 ? i + 1 : -1
    if (j >= 0 && j < c.length - 1) {
      const ex = c[j + 1].x - c[j].x, ey = c[j + 1].y - c[j].y, m = Math.hypot(ex, ey)
      if (m > 0) { dx += ex / m; dy += ey / m }
    }
    const n = Math.hypot(dx, dy) || 1
    const h = Math.max(road.halfWidths[i], road.halfWidths[i + 1]) + OVER_KERB_M
    return {
      id: road.id,
      a: { x: at.x - (dy / n) * h, y: at.y + (dx / n) * h },
      b: { x: at.x + (dy / n) * h, y: at.y - (dx / n) * h },
    }
  }
}

/** Bands this near each other, side by side, are one crossing to anybody on it. */
const JOIN_GAP_M = 1.2
const JOIN_COS = 0.98

/**
 * Crossings mapped side by side (the walking one and the cycling one, or one per
 * direction) as ONE wide band. Painted each on its own, their stripes stood out
 * of step and the two read as a broken chequerboard. `null` where another one
 * took it in; the first of a group carries it.
 */
export function joinCrossings<T extends { a: P2; b: P2; half: number }>(list: ReadonlyArray<T>): Array<{ a: P2; b: P2; half: number } | null> {
  const out: Array<{ a: P2; b: P2; half: number } | null> = list.map((c) => ({ a: c.a, b: c.b, half: c.half }))
  const order = list.map((c, i) => ({ i, x: Math.min(c.a.x, c.b.x) })).sort((p, q) => p.x - q.x)
  for (let m = 0; m < order.length; m++) {
    for (let n = m + 1; n < order.length; n++) {
      const c = out[order[m].i], d = out[order[n].i]
      if (!c) break
      if (Math.min(list[order[n].i].a.x, list[order[n].i].b.x) > Math.max(c.a.x, c.b.x) + c.half + 6) break
      if (!d) continue
      const l = Math.hypot(c.b.x - c.a.x, c.b.y - c.a.y), k = Math.hypot(d.b.x - d.a.x, d.b.y - d.a.y)
      if (l < 1 || k < 1) continue
      const ux = (c.b.x - c.a.x) / l, uy = (c.b.y - c.a.y) / l
      if (Math.abs(ux * (d.b.x - d.a.x) + uy * (d.b.y - d.a.y)) / k < JOIN_COS) continue
      const along = (p: P2): number => (p.x - c.a.x) * ux + (p.y - c.a.y) * uy
      const off = (p: P2): number => (p.y - c.a.y) * ux - (p.x - c.a.x) * uy
      const s0 = Math.min(along(d.a), along(d.b)), s1 = Math.max(along(d.a), along(d.b))
      if (Math.min(l, s1) - Math.max(0, s0) < 0.6 * Math.min(l, k)) continue
      const t = (off(d.a) + off(d.b)) / 2
      if (Math.abs(t) > c.half + d.half + JOIN_GAP_M) continue
      const lo = Math.min(-c.half, t - d.half), hi = Math.max(c.half, t + d.half), mid = (lo + hi) / 2
      const from = Math.min(0, s0), to = Math.max(l, s1)
      const at = (s: number): P2 => ({ x: c.a.x + ux * s - uy * mid, y: c.a.y + uy * s + ux * mid })
      out[order[m].i] = { a: at(from), b: at(to), half: (hi - lo) / 2 }
      out[order[n].i] = null
    }
  }
  return out
}
