// What a version still asks for. Today and the page of a project get it here and
// nowhere else: with reviewOf() (lib/workspace/decide) this file changes, and
// the place in ./reads where it is called, because what it needs is read from
// the storage. Until then it is what the round proposes about the issues and the new
// problems nobody has, and no figure goes further than that.

import { toAssign } from '../../../../lib/workspace/round-send/send'
import type { ReviewGroup, ReviewItem } from '../../../../lib/workspace/decide/types'
import type { Issue } from '../../../../lib/workspace/issues/model'
import type { Delivery, Project } from '../../../../lib/workspace/projects/model'
import type { IssueProposal, Round } from '../../../../lib/workspace/round/types'
import { isFirst, roundPath } from './view'

export type Left = Pick<ReviewItem, 'id' | 'group' | 'about' | 'severity' | 'size' | 'rule'> & { issue?: { guid: string }; /** Settled: by a person, or by the round itself. */ done?: { by: string; person: boolean } }

const GROUP: Record<IssueProposal['suggest'], ReviewGroup> = { reopen: 'back', resolve: 'close', ask: 'unknown' }

/** `round`: up to date (round-clash/follow). A first version has nothing before it: its problems are figures, not news. */
export function leftToDecide(o: { project: Project; delivery: Delivery; round: Round; issues: readonly Issue[] }): Left[] {
  const { project, delivery, round, issues } = o, by = new Map(issues.map((i) => [i.guid, i]))
  const about = round.proposals.map((p): Left => ({
    id: `issue:${p.guid}`, group: GROUP[p.suggest], about: 'issue', severity: ['high', 'critical'].includes(by.get(p.guid)?.priority ?? '') ? 'error' : 'warning', size: p.suggest === 'resolve' ? p.of : p.left || p.of, issue: { guid: p.guid },
    ...(p.done ? { done: { by: p.done.by, person: p.done.by !== delivery.label } } : {}),
  }))
  if (isFirst(round)) return about
  return [...about, ...toAssign({ project, round, issues }).map((g): Left => ({ id: `rule:${g.rule}`, group: 'new', about: 'problems', severity: g.severity, size: g.items.length, rule: g.rule }))]
}

/** Where what is left is decided. */
export const reviewPath = (projectId: string, deliveryId: string): string => roundPath(projectId, deliveryId)
