// ─── street-pavement ──────────────────────────────────────────────────────────
// How far the pavement reaches: from the kerb to the façade.
//
// OSM gives a street a line and a mapped sidewalk another line, two metres wide
// by default. Between them, and between them and the houses, there was nothing:
// a white strip of map in the middle of the pavement. But the façades are
// surveyed, and a pavement ends at one. So each strip is measured as it goes: a
// ray to either side, to the first building or the first kerb. Where nothing
// stands near, the mapped or usual width holds.
//
// PURE: metres in, rings out.

import { reachTo, type FootprintIndex } from './road-clearance'
import type { P2 } from './street-surface'

/** Distance between two measurements along a strip, metres. */
const STATION_M = 6
/** The strip goes a little under the wall, so no light shows between them. */
const UNDER_WALL_M = 0.25

export interface PavementSide {
  /** Where the pavement starts, metres from the centreline. */
  from: number
  /** Its width where nothing says otherwise. */
  width: number
  /** The furthest it may be stretched to meet a façade. */
  reach: number
  /** The same towards a kerb, which leaves no doubt what lies between. */
  kerbReach?: number
}

/** A side may not widen faster than this along the street: a wall's recess is not a spike. */
const MAX_SLOPE = 0.6

/** One side (or both) of a line as pavement pieces. They overlap; a union joins them. */
export function pavementRings(
  centre: ReadonlyArray<P2>, left: PavementSide | null, right: PavementSide | null,
  walls: FootprintIndex, kerbs: FootprintIndex,
): P2[][] {
  const line = centre.filter((p, i) => i === 0 || Math.hypot(p.x - centre[i - 1].x, p.y - centre[i - 1].y) > 0.05)
  if (line.length < 2) return []
  // Stations share one direction per vertex, so the pieces either side of a bend
  // share an edge and no wedge opens between them.
  const at: P2[] = [], out: P2[] = [], step: number[] = []
  const unit = (p: P2, q: P2): P2 => {
    const l = Math.hypot(q.x - p.x, q.y - p.y)
    return { x: (q.x - p.x) / l, y: (q.y - p.y) / l }
  }
  for (let i = 0; i < line.length; i++) {
    const back = i > 0 ? unit(line[i - 1], line[i]) : null, on = i < line.length - 1 ? unit(line[i], line[i + 1]) : null
    const u = back ?? on!, v = on ?? back!
    let nx = -(u.y + v.y), ny = u.x + v.x
    const l = Math.hypot(nx, ny)
    if (l < 0.3) { nx = -v.y; ny = v.x } else {
      const k = Math.min(1.5, 2 / l) / l
      nx *= k; ny *= k
    }
    at.push(line[i]); out.push({ x: nx, y: ny })
    if (!on) break
    const len = Math.hypot(line[i + 1].x - line[i].x, line[i + 1].y - line[i].y)
    const n = Math.max(1, Math.round(len / STATION_M))
    for (let k = 1; k < n; k++) {
      at.push({ x: line[i].x + on.x * len * (k / n), y: line[i].y + on.y * len * (k / n) })
      out.push({ x: -on.y, y: on.x })
    }
    for (let k = 0; k < n; k++) step.push(len / n)
  }

  const rail = (side: PavementSide | null, sign: 1 | -1): number[] | null => {
    if (!side) return null
    const w = at.map((p, i) => {
      const l = Math.hypot(out[i].x, out[i].y)
      const dir = { x: (out[i].x / l) * sign, y: (out[i].y / l) * sign }
      // From just outside its own kerb: the strip's own street is not a stop.
      const o = { x: p.x + dir.x * (side.from + 0.05), y: p.y + dir.y * (side.from + 0.05) }
      const far = Math.max(side.reach, side.kerbReach ?? 0)
      const wall = reachTo(walls, o, dir, far), kerb = reachTo(kerbs, o, dir, far)
      const hit = kerb <= wall ? kerb : wall <= side.reach ? wall : Infinity
      return side.from + (hit === Infinity ? side.width : hit + UNDER_WALL_M)
    })
    const floor = side.from + side.width
    for (let i = 1; i < w.length; i++) w[i] = Math.min(w[i], Math.max(floor, w[i - 1] + step[i - 1] * MAX_SLOPE))
    for (let i = w.length - 2; i >= 0; i--) w[i] = Math.min(w[i], Math.max(floor, w[i + 1] + step[i] * MAX_SLOPE))
    return w
  }
  const l = rail(left, 1), r = rail(right, -1)
  const side = (i: number, w: number[] | null, sign: 1 | -1): P2 =>
    ({ x: at[i].x + (w ? out[i].x * w[i] * sign : 0), y: at[i].y + (w ? out[i].y * w[i] * sign : 0) })

  const rings: P2[][] = []
  /** Can the piece from `from` to `to` be one straight-sided quad? */
  const even = (from: number, to: number): boolean => {
    for (const w of [l, r]) {
      if (w) for (let k = from + 1; k < to; k++) if (Math.abs(w[k] - (w[from] + ((w[to] - w[from]) * (k - from)) / (to - from))) > 0.08) return false
    }
    for (let k = from + 1; k < to; k++) {
      if (Math.abs((at[k].x - at[from].x) * (at[to].y - at[from].y) - (at[k].y - at[from].y) * (at[to].x - at[from].x)) > 0.02 * Math.hypot(at[to].x - at[from].x, at[to].y - at[from].y)) return false
    }
    return true
  }
  for (let i = 0; i < at.length - 1;) {
    let j = i + 1
    while (j < at.length - 1 && even(i, j + 1)) j++
    const q = [side(i, r, -1), side(j, r, -1), side(j, l, 1), side(i, l, 1)]
    const dx = at[j].x - at[i].x, dy = at[j].y - at[i].y
    const forward = (p: P2, s: P2): boolean => (s.x - p.x) * dx + (s.y - p.y) * dy > 0
    if (forward(q[0], q[1]) && forward(q[3], q[2])) rings.push(q)
    // Inside a hairpin a side runs backwards and the quad crosses itself.
    else rings.push([at[i], at[j], q[2]], [at[i], q[2], q[3]], [at[i], q[1], at[j]], [at[i], q[0], q[1]])
    i = j
  }
  return rings
}
