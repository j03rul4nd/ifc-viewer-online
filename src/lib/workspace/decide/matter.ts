// ─── Decisions about the same matter ─────────────────────────────────────────
// Pure. "The finish crosses 9 fixings", nine times with nine finishes, is one
// thing to think about and nine cards. They are not joined: each one keeps its
// line and can be undone alone. It is only said that there are more, to decide
// them in one go.

import type { ClashRun } from '../round-clash/types'
import type { ReviewItem } from './types'

const up = (x: string): string => x.toUpperCase()
/** The same two kinds of element, of the same two models; a thing drawn twice only goes with others drawn twice. '' when there is nothing to gather it by. */
export function matterOf(i: Pick<ReviewItem, 'about' | 'cause' | 'prints'>, run: Pick<ClashRun, 'causes'> | null): string {
  const c = i.about === 'cause' && run ? run.causes[i.cause!] : undefined
  // A model that has moved whole is one thing already, and is not like any other.
  if (!c || c.kind === 'moved-model') return ''
  const n = new Map<string, number>()
  for (const p of i.prints) if (p.k === 'clash') { const k = [`${p.a.s}:${up(p.a.c)}`, `${p.b.s}:${up(p.b.c)}`].sort().join('|'); n.set(k, (n.get(k) ?? 0) + 1) }
  // All its crossings are of one kind, or it is not only about that.
  return n.size === 1 ? `${c.kind === 'duplicates' ? '=' : 'x'}${[...n.keys()][0]}` : ''
}

/** The ones without a decision about the same as this one, itself among them, in the order of the list. Empty when it is the only one. */
export function alikeOf(i: ReviewItem, items: readonly ReviewItem[], run: Pick<ClashRun, 'causes'> | null): ReviewItem[] {
  const m = i.actions.includes('assign') ? matterOf(i, run) : ''; if (!m) return []
  const l = items.filter((x) => x.id === i.id || (!x.done && x.actions.includes('assign') && matterOf(x, run) === m))
  return l.length > 1 ? l : []
}
