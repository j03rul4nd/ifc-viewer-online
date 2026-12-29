// Which photo of before is of the same place as this one. What somebody said wins
// (one repeats the other); if not, the last one of before that was taken near and
// looking the same way. Pure. When it is not known, there is none.

import { linksOf, lookOf, saidOf } from '../../evidence/facts'
import type { Proof } from '../../evidence/types'
import type { Taken } from './was-there'

/** Metres and degrees: from there two photos show the same. */
export const NEAR = { m: 3, deg: 30 } as const
const storey = (p: Proof): string => saidOf(p, 'storey')?.value ?? ''
const says = (p: Proof): string[] => linksOf(p).filter((l) => l.value.to === 'proof').map((l) => l.value.id)

export function sameSpot(list: readonly Taken[], p: Taken): Taken | null {
  const i = list.findIndex((x) => x.p.id === p.p.id), before = (i < 0 ? list.filter((x) => x.day <= p.day) : list.slice(0, i)).filter((x) => x.day < p.day), of = new Set(says(p.p))
  const told = [...before].reverse().find((x) => of.has(x.p.id) || says(x.p).some((id) => of.has(id) || id === p.p.id)); if (told) return told
  const w = saidOf(p.p, 'where'), l = lookOf(p.p, null); if (!w || (!l && p.p.kind !== 'panorama')) return null
  for (let k = before.length - 1; k >= 0; k--) {
    const x = before[k], a = saidOf(x.p, 'where'), b = lookOf(x.p, null)
    if (!a || x.p.kind !== p.p.kind || storey(x.p) !== storey(p.p) || a.d !== w.d || Math.hypot(a.value.x - w.value.x, a.value.y - w.value.y) > NEAR.m) continue
    if (p.p.kind === 'panorama' || (b && l && Math.abs(((b.value - l.value + 540) % 360) - 180) <= NEAR.deg)) return x
  }
  return null
}
