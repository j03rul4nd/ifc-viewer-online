// ─── Two scans of the same place ─────────────────────────────────────────────
// What stands in one and not in the other. A scan is short of all that nobody
// walked by: only where the other one saw the floor is it said that
// a thing was not there. Pure.

import { Points } from './scan-against'

/** Nearer than this it is the same thing: each scan is laid by its own walls. */
const SAME_THING_M = 0.2
/** Where a thing stands now and the other scan saw the floor, nothing stood: this near of it, and along this much of it. */
const FLOOR_M = 0.3, ENOUGH = 0.5
/** What stands, and where the floor was seen: x, y in the same metres. */
export interface Scanned { walls: ArrayLike<number>; ground: ArrayLike<number> }
export interface Thing { x: number; y: number; long: number }
interface Piece extends Thing { of: number[] }
export interface Between { /** They stand now, and there was nothing. */ came: Thing[]; /** They stood, and there is nothing now. */ gone: Thing[]; /** Only in one of the two, where the other saw nothing around. */ unseen: number }

/** Pieces of what is left, joined by nearness. */
export function piecesOf(left: ArrayLike<number>, least: number, join = 0.15): Piece[] {
  const all = new Points(left), seen = new Uint8Array(left.length / 2), out: Piece[] = []
  for (let i = 0; i < seen.length; i++) {
    if (seen[i]) continue
    seen[i] = 1; const q = [i], of: number[] = []; let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
    while (q.length) { const k = q.pop()!; of.push(k); const x = left[k * 2], y = left[k * 2 + 1]; x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); all.near(x, y, join, (a, b, j) => { if (!seen[j / 2] && Math.hypot(a - x, b - y) < join) { seen[j / 2] = 1; q.push(j / 2) } }) }
    const long = Math.hypot(x1 - x0, y1 - y0); if (long >= least) out.push({ x: (x0 + x1) / 2, y: (y0 + y1) / 2, long, of })
  }
  return out.sort((a, b) => b.long - a.long)
}

/** `a`, the older, and `b`. */
export function between(a: Scanned, b: Scanned, least = 0.6): Between {
  let unseen = 0
  const only = (from: Scanned, than: Scanned): Thing[] => {
    const left: number[] = [], walls = new Points(than.walls), ground = new Points(than.ground, 0.25), w = from.walls
    const by = (p: Points, x: number, y: number, r: number): boolean => { let is = false; p.near(x, y, r, (u, v) => { if (!is && Math.hypot(u - x, v - y) < r) is = true }); return is }
    for (let i = 0; i < w.length; i += 2) if (!by(walls, w[i], w[i + 1], SAME_THING_M)) left.push(w[i], w[i + 1])
    return piecesOf(left, least).flatMap(({ of, ...t }) => { if (of.filter((k) => by(ground, left[k * 2], left[k * 2 + 1], FLOOR_M)).length >= of.length * ENOUGH) return [t]; unseen++; return [] })
  }
  return { came: only(b, a), gone: only(a, b), unseen }
}
