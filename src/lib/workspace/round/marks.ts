// What a version did, in the three marks of the pieces (docs/SEEN_AT_ONCE.md):
// what came, what is not as it was, and what went. Each one counts exactly the
// lines that its list has, so a figure never says more than what it opens.

import { builtIn, isBuilt } from './parts'
import type { Round, RoundChange, RoundItem } from './types'

export const MARKS3 = ['added', 'changed', 'removed'] as const
export type MarkOf = (typeof MARKS3)[number]
/** `reshaped`: of the changed ones, those with another shape, or another type and also moved, that a picture paints in another colour. */
export type Marks3 = Record<MarkOf, number> & { reshaped?: number }

/** What is something else on site, that is also what its picture paints (`changes` in lib/covers/recipes) and what the list counts first (./parts). Null: only its type or its data changed. */
export const markOf = (c: Pick<RoundChange, 'kind' | 'kinds'>): MarkOf | null => (c.kind === 'added' || c.kind === 'removed' ? c.kind : isBuilt(c as RoundChange) ? 'changed' : null)
/** Null: the two models were not compared, or one of them has another scale. */
export function marksOf(r: Pick<Round, 'model'>): Marks3 | null {
  const m = r.model, by = m.byKind; if (m.failure || m.scale || !by) return null
  // Too many to list them all: their own count.
  if (builtIn(r) === null) return { added: by.added ?? 0, changed: (by.moved ?? 0) + (by.reshaped ?? 0), removed: by.removed ?? 0, reshaped: by.reshaped ?? 0 }
  const out: Marks3 = { added: 0, changed: 0, removed: 0, reshaped: 0 }
  for (const c of m.changes) { const k = markOf(c); if (k) out[k]++; if (k === 'changed' && c.kind !== 'moved') out.reshaped!++ }
  return out
}

/** One of the problems that the version has, whatever happened to it: the ones that nobody can tell and were only in the one before are not. */
export const isNow = (i: Pick<RoundItem, 'state' | 'old'>): boolean => i.state === 'new' || i.state === 'same' || (i.state === 'unknown' && !i.old)
/** The problems of a version against the ones of the version before. */
export interface Step { fixed: number; same: number; new: number; /** Its element is not there any more: nobody fixed it. */ gone: number; /** Nobody can tell. */ unknown: number; now: number; /** Of the ones of now, the repeated names: seldom a fault. Null: not all of them are listed. */ names: number | null; /** Null: of some of them nobody knows if they were there. */ before: number | null }
export function stepOf(r: Pick<Round, 'counts' | 'items' | 'cut'>): Step | null {
  const { fixed, same, new: fresh, gone, unknown } = r.counts, loose = r.items.filter((i) => i.state === 'unknown'), old = loose.filter((i) => i.old).length
  if (loose.length !== unknown) return null
  return { fixed, same, new: fresh, gone, unknown, now: fresh + same + unknown - old, names: r.cut ? null : r.items.filter((i) => i.rule === 'RULE_DUPLICATE_NAME' && isNow(i)).length, before: unknown > old ? null : fixed + gone + same + old }
}
