// ─── The same place on another day ──────────────────────────────────────────
// Pure. Two walks were never made by the same steps: for a picture of one, the
// nearest of the other is looked for on the plan. When there is none near, that
// is what is said, and not another place as if it were the same.

import type { At, Walked } from './route'

/** Farther than this on the plan, in metres, one is not looking at the same place. */
export const NEAR_M = 5
/** Between two that are this near, the one in the same room, or the one whose place is known better, is first. */
const ALIKE_M = 1

export interface Match { /** Which picture of the other walk. */ k: number; d: number; margin: number; /** The plan has them in two rooms. */ apart: boolean }
export interface Floors {
  /** The same floor, when its level was written in more than one model. */ floorOf: (level: string) => string | undefined
  /** The room of a point, when the model has them. */ roomOf?: (level: string, x: number, y: number) => string | null
}

/** The nearest one in the other walk. Null: it did not go by this level, nor by this stair. */
export function matchOf(p: At | null, others: ReadonlyArray<At | null>, w: Floors): Match | null {
  if (!p?.at) return null
  const at = p.at, floor = p.level && (w.floorOf(p.level) ?? p.level), room = p.level && w.roomOf ? w.roomOf(p.level, at.x, at.y) : null
  const l = others.flatMap((o, k): Match[] => {
    if (!o?.at || (p.via ? o.via !== p.via : !o.level || (w.floorOf(o.level) ?? o.level) !== floor)) return []
    const his = o.level && w.roomOf ? w.roomOf(o.level, o.at.x, o.at.y) : null
    return [{ k, d: Math.hypot(o.at.x - at.x, o.at.y - at.y), margin: o.margin, apart: !!room && !!his && room !== his }]
  })
  if (!l.length) return null
  // In the same room, a little farther, one sees the same thing; through a wall, no.
  const near = l.filter((m) => m.d <= NEAR_M), among = near.some((m) => !m.apart) ? near.filter((m) => !m.apart) : near.length ? near : l
  const least = Math.min(...among.map((m) => m.d))
  return among.filter((m) => m.d <= least + ALIKE_M).sort((a, b) => a.margin - b.margin || a.d - b.d || a.k - b.k)[0]
}
export const isNear = (m: Match | null): m is Match => !!m && m.d <= NEAR_M

/** The photos of a round and its video are the same round: half of the shorter one was in the hours of the other. */
export function sameRound(a: readonly [string, string] | null, b: readonly [string, string] | null): boolean {
  if (!a || !b) return false
  const x = a.map((s) => Date.parse(s)), y = b.map((s) => Date.parse(s)), both = Math.min(x[1], y[1]) - Math.max(x[0], y[0]), one = Math.min(x[1] - x[0], y[1] - y[0])
  return one > 0 && both > one / 2
}
/** The walks that can be put beside this one: with their way drawn. First the one before it, then the nearest in time. */
export function besides(r: Pick<Walked, 'id' | 'day'>, all: readonly Walked[]): Walked[] {
  const t = Date.parse(r.day), away = (x: Walked): number => { const d = t - Date.parse(x.day); return Number.isNaN(d) ? Infinity : d >= 0 ? d : 1e15 - d }
  return all.filter((x) => x.id !== r.id && x.legs.length > 0).sort((a, b) => away(a) - away(b) || (a.id < b.id ? -1 : 1))
}

export interface Came { stream: string; from: string | null; to: string | null }
/** What changed in the project between the two days: each discipline with another version. Null: of one of them nobody knows what counted. */
export function changedBetween(before: ReadonlyMap<string, string>, after: ReadonlyMap<string, string>): Came[] | null {
  if (!before.size || !after.size) return null
  return [...new Set([...before.keys(), ...after.keys()])].flatMap((stream) => { const from = before.get(stream) ?? null, to = after.get(stream) ?? null; return from === to ? [] : [{ stream, from, to }] })
}

/** A walk goes by a wall with many pictures: only the best of each one, and how many more there are. What is of no walk stays. */
export function perWalk<T>(all: readonly T[], walkOf: (x: T) => string | undefined, better: (a: T, b: T) => number): Array<T & { more?: number }> {
  const best = new Map<string, { x: T; more: number }>(), out: T[] = []
  for (const x of all) { const w = walkOf(x), b = w ? best.get(w) : undefined; if (!w) out.push(x); else if (!b) best.set(w, { x, more: 0 }); else best.set(w, { x: better(x, b.x) < 0 ? x : b.x, more: b.more + 1 }) }
  return [...(out as Array<T & { more?: number }>), ...[...best.values()].map(({ x, more }) => ({ ...x, more }))]
}
