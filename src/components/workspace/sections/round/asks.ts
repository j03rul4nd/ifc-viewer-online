// What a version still asks for. Today and the page of a project get it here and
// nowhere else, and it is the very list that the review goes through: "7
// decisions" outside are 7 inside.

import { lookOver, type Checked, type ReviewInput } from '../../../../lib/workspace/decide/review'
import type { ReviewItem } from '../../../../lib/workspace/decide/types'
import { isFirst, roundPath } from './view'

export type Left = Pick<ReviewItem, 'id' | 'group' | 'about' | 'severity' | 'size' | 'old' | 'rule'> & { issue?: { guid: string }; /** Settled: by a person, or by the round itself. */ done?: { by: string; person: boolean } }

export function leftToDecide(i: ReviewInput): { left: Left[]; checked: Checked } {
  const { items, checked } = lookOver(i)
  return {
    checked,
    left: items.map(({ id, group, about, severity, size, old, rule, issue, done }) => {
      // Of a first version nothing is "new": it is all there is, and nobody has decided about it.
      const was = isFirst(i.round) && group === 'new' && about === 'problems' ? size : old
      return { id, group, about, severity, size, ...(was ? { old: was } : {}), ...(rule ? { rule } : {}), ...(issue ? { issue: { guid: issue.guid } } : {}), ...(done ? { done: { by: done.by, person: done.by !== i.delivery.label } } : {}) }
    }),
  }
}

/** Where what is left is decided. */
export const reviewPath = (projectId: string, deliveryId: string): string => roundPath(projectId, deliveryId)
