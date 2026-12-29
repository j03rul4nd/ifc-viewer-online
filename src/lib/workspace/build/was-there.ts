// ─── What was really there, by day ────────────────────────────────────────────
// Of the photos, the videos, the panoramas and the scans of the project: on a
// day, the last one that is not after it, with its own day. One without a date
// is never given one: it goes apart. Pure. docs/JOB_IN_TIME.md, truth 5.

import { hasHour, whenOf } from '../../evidence/facts'
import { dayIn } from '../../evidence/revisions'
import type { Proof } from '../../evidence/types'
import { isoDay, type Day } from './days'

export type SeenKind = 'photo' | 'video' | 'panorama' | 'scan'
export interface Taken { p: Proof; day: Day; /** As it is written, with its hour if it has one. */ at: string; /** Only its name says it. */ named: boolean }
export interface TakenOf { /** From the oldest. */ list: Taken[]; undated: Proof[] }

/** Without an hour nobody knows where in its day it goes: before the ones that have one. */
const order = (a: Taken, b: Taken): number => a.day - b.day || Number(hasHour(a.at)) - Number(hasHour(b.at)) || (a.at < b.at ? -1 : a.at > b.at ? 1 : a.p.addedAt < b.p.addedAt ? -1 : 1)
export function takenOf(proofs: readonly Proof[], kind: SeenKind): TakenOf {
  const list: Taken[] = [], undated: Proof[] = []
  for (const p of proofs) if (p.kind === kind) {
    // A scan carries no day that can be trusted: whoever names it writes it. A photo with only a day in its name is not taken as of that day anywhere else either.
    const w = whenOf(p), at = w?.value ?? (kind === 'scan' ? dayIn(p.name) : null), day = at ? isoDay(at) : null
    if (day === null) undated.push(p); else list.push({ p, day, at: at!, named: w ? w.how === 'file-name' : true })
  }
  return { list: list.sort(order), undated }
}
export interface OnDay { now: Taken | null; /** Days from it to the day that is asked. */ before: number; prev: Taken | null; next: Taken | null }
export function onDay({ list }: Pick<TakenOf, 'list'>, day: Day): OnDay {
  let a = 0, b = list.length; while (a < b) { const m = (a + b) >> 1; if (list[m].day <= day) a = m + 1; else b = m }
  const now = list[a - 1] ?? null
  return { now, before: now ? day - now.day : 0, prev: list[a - 2] ?? null, next: list[a] ?? null }
}
