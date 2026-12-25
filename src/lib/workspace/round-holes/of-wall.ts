// What a search says of one wall or one slab. Pure.

import { loosePairs } from '../round-clash/place'
import type { ClashElement, ClashRun } from '../round-clash/types'
import type { HoleAnswer, Idle, Passing } from './types'

export interface WallRow extends Passing { /** The same wall is in another model, and there the answer is another one. */ other?: { d: number; says: HoleAnswer }; /** The sheet against this one, where it has no hole that is good for it. */ next?: ClashElement }
export interface WallView {
  /** By the model of what goes through it; the ones somebody has to look at first. */
  groups: Array<{ d: number; rows: WallRow[] }>
  idle: Idle[]
  /** Models of this wall with no hole for services in the whole of it: "no hole" says nothing there. */
  mute: number[]
  /** Models that are not known to be in place with this one: what crosses is not said. */
  loose: number[]
  /** Of some models nobody knows if they are together: that nothing was found is not an answer. */
  doubt: boolean
  /** The list was cut, and something of this wall may be in the part that is not kept. */
  cut: boolean
}

export const needsLook = (p: Pick<Passing, 'says'>): boolean => p.says !== 'made'
const FIRST: Record<HoleAnswer, number> = { tight: 0, none: 1, asked: 2, unseen: 3, made: 4 }

/** Null: nobody has looked at the holes of these versions. */
export function ofWall(r: Pick<ClashRun, 'holes' | 'sides' | 'seats' | 'apart'>, g: string, /** Two models can have the same identifier: the version it is of. */ delivery?: string): WallView | null {
  const h = r.holes; if (!h) return null
  const own = delivery ? r.sides.findIndex((s) => s.deliveryId === delivery) : -1, mine = (e: { d: number; g: string }): boolean => e.g === g && (own < 0 || e.d === own)
  const pairs = loosePairs(r), unsure = new Set(pairs.flat()), apart = new Set(pairs.flatMap(([a, b]) => [`${a}|${b}`, `${b}|${a}`])), by = new Map<number, WallRow[]>(), loose = new Set<number>(), hosts = new Set<number>()
  for (const p of h.list) {
    if (!mine(p.host)) continue
    if (apart.has(`${p.x.d}|${p.host.d}`)) { loose.add(p.x.d); continue }
    hosts.add(p.host.d)
    const twin = p.twin === undefined ? undefined : h.list[p.twin], other = twin && twin.says !== p.says && !apart.has(`${p.x.d}|${twin.host.d}`) ? { d: twin.host.d, says: twin.says } : undefined
    by.set(p.x.d, [...(by.get(p.x.d) ?? []), { ...p, ...(other ? { other } : {}), ...(p.layer !== undefined && h.list[p.layer] && !apart.has(`${p.x.d}|${h.list[p.layer].host.d}`) ? { next: h.list[p.layer].host } : {}) }])
  }
  const look = (l: readonly WallRow[]): number => l.filter(needsLook).length
  return {
    groups: [...by].map(([d, rows]) => ({ d, rows: rows.sort((a, b) => +!!a.way - +!!b.way || FIRST[a.says] - FIRST[b.says] || (b.short ?? 0) - (a.short ?? 0) || a.x.n.localeCompare(b.x.n)) })).sort((a, b) => look(b.rows) - look(a.rows) || a.d - b.d),
    // What would use it may be somewhere else.
    idle: h.idle.filter((x) => mine(x.host) && !unsure.has(x.d)), mute: h.mute.filter((m) => hosts.has(m.d)).map((m) => m.d), loose: [...loose], doubt: apart.size > 0, cut: h.total > h.list.length,
  }
}
