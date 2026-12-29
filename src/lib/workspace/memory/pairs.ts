// ─── The same place on two days ──────────────────────────────────────────────
// Pure. Two photos go on top of each other only when somebody linked them, or
// when a person put both in their place and it is nearly the same. A phone does
// not know well enough where it was: that is not enough.

import { linksOf, lookOf, placedByHand, whenOf, whereOf } from '../../evidence/facts'
import type { Proof } from '../../evidence/types'
import { floorOfPhoto, type Memory } from './data'

type Floors = Pick<Memory, 'floorOf' | 'under'>

/** Metres and degrees from one to the other. */
export const PAIR_M = 1.5, PAIR_DEG = 15
export interface Pair { p: Proof; /** yyyy-mm-dd. */ day: string; by: 'linked' | 'placed' }

const turnOf = (a: number, b: number): number => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d }
const linked = (a: Proof, b: Proof): boolean => linksOf(a).some((l) => l.from === 'person' && l.value.to === 'proof' && l.value.id === b.id)
function near(a: Proof, b: Proof, m: Floors): boolean {
  if (!placedByHand(a) || !placedByHand(b)) return false
  const floor = (p: Proof): string | undefined => floorOfPhoto(m, p)?.key
  const x = whereOf(a, null)?.value, y = whereOf(b, null)?.value, u = lookOf(a, null)?.value, v = lookOf(b, null)?.value, f = floor(a)
  return !!x && !!y && u !== undefined && v !== undefined && !!f && f === floor(b) && Math.hypot(x.x - y.x, x.y - y.y) <= PAIR_M && turnOf(u, v) <= PAIR_DEG
}

/** The photos of other days that can go over this one, the oldest first. */
export function pairsOf(p: Proof, all: readonly Proof[], m: Floors): Pair[] {
  const own = whenOf(p)?.value.slice(0, 10)
  if (p.kind !== 'photo' || !own) return []
  return all.flatMap((x): Pair[] => {
    const day = x.id === p.id || x.kind !== 'photo' ? undefined : whenOf(x)?.value.slice(0, 10)
    if (!day || day === own) return []
    return linked(p, x) || linked(x, p) ? [{ p: x, day, by: 'linked' }] : near(p, x, m) ? [{ p: x, day, by: 'placed' }] : []
  }).sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : a.p.id < b.p.id ? -1 : 1))
}
