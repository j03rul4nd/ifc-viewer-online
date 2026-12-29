// "How long did it take?", after something is finished: what is offered, and when
// it is not asked any more. It is counting what was booked, and nothing else.

import { personKey } from '../round-send/person'
import { CASES, isOpen, issueIn, type Entry } from '../work/work-all'
import { STEP, type Booking } from './book'

const quarter = (h: number): number => Math.round(h / STEP) * STEP

/** Hours that similar things took, each person apart: that is what is asked. `n`: how many things. Null: less than three, and that is chance. */
export function likeIt(e: Entry, entries: ReadonlyMap<string, Entry>, bookings: readonly Booking[]): { hours: number; n: number } | null {
  const rule = issueIn(e)?.origin?.rule, by = new Map<string, number>(), things = new Set<string>()
  for (const b of bookings) {
    const x = entries.get(b.thing); if (!x || x.key === e.key || x.kind !== e.kind || isOpen(x)) continue
    if (!((rule && issueIn(x)?.origin?.rule === rule) || x.labels.some((l) => e.labels.includes(l)))) continue
    const k = `${b.thing}|${personKey(b.who)}`; by.set(k, (by.get(k) ?? 0) + b.hours); things.add(b.thing)
  }
  if (things.size < CASES) return null
  const l = [...by.values()].sort((a, b) => a - b), m = l.length >> 1
  return { hours: quarter(l.length % 2 ? l[m] : (l[m - 1] + l[m]) / 2), n: things.size }
}

export interface Choice { hours: number; why: 'planned' | 'like'; n?: number }
/** In all, and not today: `had` is what this person already booked in it, and what is not more than that is not offered. */
export function choicesFor(e: Entry, entries: ReadonlyMap<string, Entry>, bookings: readonly Booking[], who: string): { list: Choice[]; had: number } {
  const k = personKey(who), had = bookings.reduce((n, b) => (b.thing === e.key && personKey(b.who) === k ? n + b.hours : n), 0), like = likeIt(e, entries, bookings), planned = quarter(e.hours)
  const list: Choice[] = [...(planned > had ? [{ hours: planned, why: 'planned' as const }] : []), ...(like && like.hours > had && like.hours !== planned ? [{ hours: like.hours, why: 'like' as const, n: like.n }] : [])]
  return { list, had }
}

/** Not answered this many times in a row, it is not asked again until they book from the week. */
export const PATIENCE = 3
const KEY = 'ifc-ws-hours-asks'
const count = (): number => { try { return Number(localStorage.getItem(KEY)) || 0 } catch { return 0 } }
const set = (n: number): void => { try { if (n) localStorage.setItem(KEY, String(n)); else localStorage.removeItem(KEY) } catch { /* it asks once more */ } }
export const stillAsks = (): boolean => count() < PATIENCE
export const ignored = (): void => set(Math.min(PATIENCE, count() + 1))
/** Something was booked: whoever books is asked. */
export const booked = (): void => set(0)
