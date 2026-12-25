// The list while somebody goes through it. Pure: what it shows, where one is in
// it and where to go next.

import type { ReviewItem } from '../../../../../lib/workspace/decide/types'

/**
 * The list again, after something changed: the ones that were there keep their
 * place, and the ones that came go at the end. Only on opening it, and after
 * reloading, it is in its own order.
 */
export function keepOrder(was: readonly string[] | null, now: readonly ReviewItem[]): { items: ReviewItem[]; came: number; went: number } {
  if (!was?.length) return { items: [...now], came: 0, went: 0 }
  const by = new Map(now.map((x) => [x.id, x])), old = new Set(was), stay = was.flatMap((id) => by.get(id) ?? []), came = now.filter((x) => !old.has(x.id))
  return { items: [...stay, ...came], came: came.length, went: was.length - stay.length }
}

/** The next one without a decision, after this one and then from the start. -1: there is none left. */
export function nextLeft(items: readonly ReviewItem[], from: number): number {
  for (let k = 1; k <= items.length; k++) { const n = (from + k + items.length) % items.length; if (!items[n].done) return n }
  return -1
}
/** Where to go after deciding the one at `at`. Of the ones for later one goes to the next of them, once; `items.length` is the end. */
export function afterDoing(items: readonly ReviewItem[], at: number, wasLater: boolean): number {
  const later = wasLater ? items.findIndex((x, k) => k > at && isLater(x)) : -1, k = later < 0 ? nextLeft(items, at) : later
  return k < 0 ? items.length : k
}
/** Where it opens: the one that was on screen before reloading or coming back, or the first one without a decision. `items.length` is the end. */
export function startAt(items: readonly ReviewItem[], place: string | undefined): number {
  if (place) { const k = items.findIndex((x) => x.id === place); if (k >= 0) return k }
  const k = nextLeft(items, -1)
  return k < 0 ? items.length : k
}

/** Put off is not decided: it is looked at again. */
export const isLater = (x: Pick<ReviewItem, 'done'>): boolean => x.done?.what === 'later'
export interface Tally { /** What does not ask now: `decided` and `later`. */ done: number; of: number; decided: number; later: number; left: number }
/** By a person, of what is theirs to decide. What the round settled by itself signs with its version (`label`), and is not counted here nor in Today (../today). The only place that counts them. */
export function tallyOf(items: ReadonlyArray<{ done?: { by: string; what?: string } }>, label: string): Tally {
  const mine = items.filter((x) => !x.done || x.done.by !== label), done = mine.filter((x) => x.done).length, later = mine.filter((x) => x.done?.what === 'later').length
  return { done, of: mine.length, decided: done - later, later, left: mine.length - done }
}
