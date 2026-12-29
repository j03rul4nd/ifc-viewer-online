// ─── What was put on a drawing before there was a model ──────────────────────
// Pure. Without a model, the metres of a level are the ones of its drawing. The
// day the model comes and the drawing is laid again, on the model, what somebody
// put on it is still in the metres of before. It does not move by itself: it is
// counted, and somebody says whether it goes along. All of it is said on top of
// what was said, so it can be taken back.

import type { Leg, Pin, Route } from './route'
import { layPairs, type Pair } from './place'
import { valueOf, type Row, type Telling } from './rows'
import { saidOf } from './facts'
import type { PlanPoint, Proof, Said, SiteMap, Zone } from './types'

export interface Carry { move: (p: PlanPoint) => PlanPoint; /** Degrees clockwise. */ turn: number; scale: number }
/** Null: one of the two has no place, or they are the same one. */
export function carryOf(was: readonly Pair[], now: readonly Pair[]): Carry | null {
  const a = layPairs(was)?.placement, b = layPairs(now)?.placement; if (!a || !b) return null
  const scale = b.scale / a.scale, r = b.rotation - a.rotation, c = Math.cos(r) * scale, s = Math.sin(r) * scale
  const move = (p: PlanPoint): PlanPoint => { const x = p.x - a.x, y = p.y - a.y; return { x: b.x + c * x - s * y, y: b.y + s * x + c * y } }
  // The corners of the sheet stay where they were: there is nothing to move.
  if ([[0, 0], [a.scale, 0]].every(([x, y]) => { const p = { x: a.x + x, y: a.y + y }, q = move(p); return Math.hypot(p.x - q.x, p.y - q.y) < 0.01 })) return null
  return { move, turn: (-r * 180) / Math.PI, scale }
}

type Saying = Said extends infer T ? (T extends unknown ? Omit<T, 'id' | 'at' | 'by' | 'undone'> : never) : never
export interface Carried {
  photos: Map<string, Saying[]>; zones: Zone[]; rows: Telling[]
  /** Photos, zones, stairs and walks that are on it. */
  n: { photos: number; zones: number; joins: number; walks: number }
}
const turned = (deg: number, by: number): number => (((deg + by) % 360) + 360) % 360

/**
 * `ids`: every name of the level. `floorOf`: the one a photo is on. `since`: when the first model came; what
 * was said after it is in its metres. `d`: the version whose metres they are from now on.
 */
export function carried(c: Carry, on: { ids: readonly string[]; floorOf: (p: Proof) => string | null }, proofs: readonly Proof[], map: SiteMap | null, rows: readonly Row[], since: string, d: string): Carried {
  const here = (level: string | null | undefined): boolean => !!level && on.ids.includes(level), out: Carried = { photos: new Map(), zones: [], rows: [], n: { photos: 0, zones: 0, joins: 0, walks: 0 } }
  for (const p of proofs) {
    const l: Saying[] = [], where = saidOf(p, 'where'), look = saidOf(p, 'look'), walk = saidOf(p, 'walk')
    if (where && !where.d && here(on.floorOf(p))) {
      const { id: _i, at: _a, by: _b, undone: _u, ...w } = where; l.push({ ...w, value: c.move(where.value), d, margin: where.margin * c.scale })
      if (look && look.at < since) { const { id: _i2, at: _a2, by: _b2, undone: _u2, ...k } = look; l.push({ ...k, value: turned(look.value, c.turn) }) }
    }
    if (walk && !walk.d && here(walk.value.storey)) l.push({ what: 'walk', value: { ...walk.value, path: walk.value.path.map(c.move) }, d })
    if (l.length) out.photos.set(p.id, l)
  }
  out.n.photos = out.photos.size
  out.zones = (map?.zones ?? []).filter((z) => !z.d && here(z.storey)).map((z) => ({ ...z, d, ring: z.ring.flatMap((x, i) => { if (i % 2) return []; const q = c.move({ x, y: z.ring[i + 1] }); return [q.x, q.y] }) }))
  out.n.zones = out.zones.length
  /** When the points of a row were said. */
  const before = (r: Row, what: string): boolean => { const l = r.said.filter((s) => !s.undone && what in s.set).pop(); return !!l && l.from === 'person' && l.at < since }
  for (const r of rows) {
    if (r.kind === 'connector') {
      const v = valueOf(r as Row<'connector'>); if (!v || v.off || !v.stops?.some((s) => here(s.level)) || !before(r, 'stops')) continue
      out.rows.push({ id: r.id, kind: 'connector', set: { stops: v.stops.map((s) => (here(s.level) ? { ...s, ...c.move(s) } : s)) } }); out.n.joins++
    } else if (r.kind === 'axis') {
      const v = valueOf(r as Row<'axis'>); if (!v || v.off || !v.path || !here(v.level) || !before(r, 'path')) continue
      out.rows.push({ id: r.id, kind: 'axis', set: { path: v.path.map(([x, y]) => { const q = c.move({ x, y }); return [q.x, q.y] }) } })
    } else if (r.kind === 'route') {
      const v = valueOf(r as Row<'route'>); if (!v || v.off || !v.legs?.some((g) => here(g.level)) || !before(r, 'legs')) continue
      const first = v.legs.find((g) => g.level), legs = v.legs.map((g): Leg => (here(g.level) ? { ...g, path: g.path.map(([x, y]) => { const q = c.move({ x, y }); return [q.x, q.y] }) } : g))
      const pins = (v.pins ?? []).map((p): Pin => { if (!here(v.legs![p.leg]?.level)) return p; const q = p.at && c.move({ x: p.at[0], y: p.at[1] }); return { ...p, s: p.s * c.scale, ...(q ? { at: [q.x, q.y] as [number, number] } : {}) } })
      // One north for all the walk: it turns once, with the level where it begins.
      const set: Partial<Route> = { legs, pins, ...(typeof v.north === 'number' && here(first?.level) ? { north: turned(v.north, c.turn) } : {}), ...(v.looks && here(first?.level) ? { looks: Object.fromEntries(Object.entries(v.looks).map(([k, x]) => [k, turned(x, c.turn)])) } : {}) }
      out.rows.push({ id: r.id, kind: 'route', set }); out.n.walks++
    }
  }
  return out
}
export const nothingIn = (x: Carried): boolean => !x.photos.size && !x.zones.length && !x.rows.length
