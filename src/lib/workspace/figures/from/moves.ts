// Things that are opened, finished and sometimes opened again: issues and tasks.

import { localDayOf } from '../../../site/local-date'
import type { Fact, FactSet, Why } from '../types'

export type Moved = 'open' | 'opened' | 'closed' | 'took' | 'done' | 'late'
export interface Thing {
  key: string; of: Fact['of']; created: string
  /** When it was opened and when it was finished, in order. Empty: it came finished, and nobody has opened it here. */
  moves: ReadonlyArray<{ at: number; open: boolean }>
  open: boolean
  late: boolean
  /** It counts for nobody. */
  aside?: true
}
const DAY = 86_400_000
const dayOf = (n: number): string => (n ? localDayOf(new Date(n).toISOString()) : '')

export function movedFacts(what: Moved, things: readonly Thing[], rest: Pick<FactSet, 'since' | 'marks'>): FactSet {
  const facts: Fact[] = [], left: Array<{ why: Why; key: string; of: Fact['of'] }> = []
  for (const t of things) {
    const { key, of } = t, m = t.moves
    if (t.aside) { left.push({ why: 'aside', key, of }); continue }
    if (what === 'late') { if (t.late) facts.push({ key, of, day: localDayOf(t.created), value: 1 }); continue }
    if (!m.length) { left.push({ why: 'unsaid', key, of }); continue }
    if (what === 'open') m.forEach((x, i) => { if (!x.open) return; const end = m[i + 1]; facts.push({ key, of, value: 1, day: dayOf(x.at), ms: x.at, ...(i ? { again: true as const } : {}), ...(end ? { until: dayOf(end.at), msUntil: end.at } : {}) }) })
    else if (what === 'opened' || what === 'closed') m.forEach((x, i) => { if (x.open === (what === 'opened')) facts.push({ key, of, value: 1, day: dayOf(x.at), ms: x.at, ...(i > 1 || (i === 1 && x.open) ? { again: true as const } : {}) }) })
    else if (what === 'done') facts.push({ key, of, value: 1, day: dayOf(m[0].at), ms: m[0].at, ...(t.open ? {} : { yes: true as const }) })
    // From the day it was written to the one it was finished for good.
    else { const end = m[m.length - 1]; if (!t.open && !end.open && m[0].open) facts.push({ key, of, value: Math.max(0, end.at - m[0].at) / DAY, day: dayOf(end.at), ms: end.at }) }
  }
  return { how: what === 'open' || what === 'late' ? 'there' : what === 'took' ? 'half' : what === 'done' ? 'share' : 'count', unit: what === 'took' ? 'days' : what === 'done' ? 'share' : 'things', facts, left, ...rest }
}
