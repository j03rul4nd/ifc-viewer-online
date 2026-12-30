// The problems of the versions of one discipline, each as a point. The value is
// the length of the list of what is counted: there is no second count. A version
// whose list is not here, or not whole, is a gap and never a nought.

import type { Delivery } from '../projects/model'
import { isNow } from './marks'
import { standsFor, type Round } from './types'

export interface Point { key: string; label: string; /** ISO. */ at: string; value: number | null; /** What is counted, one by one. */ things: readonly string[] }

export function pointOf(d: Pick<Delivery, 'id' | 'label' | 'at'>, r: Pick<Round, 'items' | 'cut'> | null): Point {
  const things = !r || r.cut ? null : r.items.filter(isNow).flatMap((i) => { const n = standsFor(i); return n === 1 ? [i.id] : Array.from({ length: n }, (_, k) => `${i.id}#${k}`) })
  return { key: d.id, label: d.label, at: d.at, value: things?.length ?? null, things: things ?? [] }
}
/** The last ones checked with the same rules: more rules are not more problems. */
export function sameRules<T extends Pick<Delivery, 'checkKey'>>(list: readonly T[]): T[] {
  let i = list.length - 1; while (i > 0 && list[i - 1].checkKey === list[i].checkKey) i--
  return list.slice(Math.max(0, i))
}
