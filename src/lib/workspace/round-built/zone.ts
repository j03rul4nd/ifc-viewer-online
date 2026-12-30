// ─── What is built of a zone ─────────────────────────────────────────────────
// A zone is drawn by somebody on the plan of a floor. A piece is of the zone when
// the model says that floor and its middle is inside: a wall between two zones
// is of one of them, and it is not counted twice. Pure.

import type { ModelSnapshot } from '../../compare/types'
import { placed, type Placing } from '../../evidence/fit'
import { inside } from '../../evidence/rooms'
import type { Floor, Piece } from './pieces'

export interface Zoned { floors: Floor[]; /** Of that floor, the ones that nobody knows where they are. */ blind: number }

/** `isIts`: that floor of the model is the one of the zone. */
export function zoned(floors: readonly Floor[], snap: Pick<ModelSnapshot, 'elements'>, ring: readonly number[], isIts: (floor: string) => boolean, move: Placing | null): Zoned {
  const boxes = new Map(snap.elements.flatMap((e) => (e.globalId && e.geo?.m && e.geo.s ? [[e.globalId, { m: e.geo.m, s: e.geo.s }] as const] : [])))
  let blind = 0
  const has = (p: Piece): boolean => {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
    // A stair is where all its parts are together.
    for (const g of p.ids) { const b = boxes.get(g); if (!b) continue; x0 = Math.min(x0, b.m[0]); x1 = Math.max(x1, b.m[0] + b.s[0]); y1 = Math.max(y1, -b.m[2]); y0 = Math.min(y0, -b.m[2] - b.s[2]) }
    if (x1 < x0) { blind++; return false }
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, [x, y] = move ? placed(move, cx, cy) : [cx, cy]
    return inside(ring, { x, y })
  }
  return { floors: floors.filter((f) => f.name && isIts(f.name)).flatMap((f) => { const kinds = f.kinds.map((k) => ({ c: k.c, pieces: k.pieces.filter(has) })).filter((k) => k.pieces.length); return kinds.length ? [{ name: f.name, kinds, pieces: kinds.flatMap((k) => k.pieces) }] : [] }), blind }
}
