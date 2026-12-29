// The issues as facts. When each one was opened and finished is read as "How it
// goes" reads it (../../round/going): they cannot say two things.

import type { Firms } from '../../hours/book'
import { asideOf, chainsOf, isOpen, isOverdue, type Issue } from '../../issues/model'
import type { Project } from '../../projects/model'
import { personKey } from '../../round-send/person'
import { movesOf } from '../../round/going'
import { cleanLabel } from '../../work/model'
import { issueKeyOf } from '../../work/work-all'
import type { FactSet } from '../types'
import { movedFacts, type Moved, type Thing } from './moves'
import { BETWEEN, disciplineIn, firmIn, marksOf, sinceOf, streamId } from './of'

export function issueThings(issues: readonly Issue[], projects: readonly Project[], today: string, firms?: Firms): Thing[] {
  const by = new Map(projects.map((p) => [p.id, p]))
  return issues.map((i) => {
    const p = by.get(i.projectId ?? ''), chains = p ? chainsOf(i, p) : [], between = !!i.clash || chains.length > 1, one = !between && p && chains.length ? chains[0] : null
    return {
      key: issueKeyOf(i), created: i.created, moves: movesOf(i), open: isOpen(i), late: isOverdue(i, today), ...(asideOf(i, p) !== null ? { aside: true as const } : {}),
      of: { project: i.projectId ?? '', discipline: between ? BETWEEN : one !== null && p ? disciplineIn(p, one) : '', stream: one !== null && p ? streamId(p.id, one) : '', state: i.status, label: [...new Set((i.labels ?? []).map(cleanLabel).filter(Boolean))], person: personKey(i.assignee), company: i.assignee ? firmIn(firms, i.assignee) : '' },
    }
  })
}
export const issueFacts = (what: Moved, issues: readonly Issue[], projects: readonly Project[], today: string, firms?: Firms): FactSet => movedFacts(what, issueThings(issues, projects, today, firms), { since: sinceOf(projects), marks: marksOf(projects) })
