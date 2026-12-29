// ─── Whether the company has a thing of a shared project ─────────────────────
// Passing something is passing where it is: whoever gets it finds nothing until
// the thing itself has gone out. Said by what was agreed with the server the last
// time (`was`), and never by what this browser has. Pure.

import type { Thing } from '../links/link'
import type { Shared } from './state'

/** `held`: it stays only here, because this person may not change the project. `soon`: it is on its way, or waits for the net. */
export type Out = 'yes' | 'soon' | 'held'
const DELIVERY: ReadonlySet<Thing['kind']> = new Set<Thing['kind']>(['version', 'review', 'compare'])
export function keyOf(t: Pick<Thing, 'kind' | 'id'>): string | null {
  if (!t.id) return null
  return t.kind === 'issue' ? `i|${t.id}` : t.kind === 'task' || t.kind === 'question' ? `t|${t.id.replace(/^t-/, '')}` : DELIVERY.has(t.kind) ? `d|${t.id}` : null
}
export function outOf(t: Pick<Thing, 'kind' | 'project' | 'id'>, mine: Readonly<Record<string, Pick<Shared, 'was' | 'held'> | undefined>>): Out {
  const s = mine[t.project], k = keyOf(t)
  // Not shared, or it has not come down here: nothing of it is waiting in this browser.
  if (!s || !k) return 'yes'
  if (s.held?.some((x) => x.thing === k) && s.was?.[k] === undefined) return 'held'
  return !s.was || s.was[k] !== undefined ? 'yes' : 'soon'
}
