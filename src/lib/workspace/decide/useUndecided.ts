import { useMemo } from 'react'
import { localDay, type Issue } from '../issues/model'
import type { Delivery, Project } from '../projects/model'
import type { Round } from '../round/types'
import { useDecisions } from './log'
import { undecided, type Undecided } from './undecided'

/** What is left of a round to hand out. 'loading' until the decisions are read. */
export function useUndecided(i: { project: Project; delivery: Delivery; round: Round; issues: readonly Issue[] | null }): Undecided | 'loading' {
  const { project, delivery, round, issues } = i, decisions = useDecisions(project.id)
  return useMemo(() => (decisions === 'loading' || !issues ? 'loading' : undecided({ project, delivery, round, issues, decisions, today: localDay() })), [project, delivery, round, issues, decisions])
}
