// What is left to hand out: the round without what somebody accepted or left for
// later. Send offered an issue for every problem that had just been accepted.
// Pure.

import type { Issue } from '../issues/model'
import type { Delivery, Project, StoredIssue } from '../projects/model'
import type { Round } from '../round/types'
import { contextOf } from './context'
import { isNow, printsOf, standings } from './print'
import type { Decision } from './types'

const key = (rule: string, g: string | null | undefined, m: string): string => `${rule}|${g ?? ''}|${m}`

export interface Undecided { round: Round; /** How many problems of now were taken out. */ settled: number; /** Whether a finding of the check is one of them. */ has(f: Pick<StoredIssue, 'r' | 'g' | 'm'>): boolean }
export function undecided(i: { project: Project; delivery: Delivery; round: Round; issues: readonly Issue[]; decisions: readonly Decision[]; today: string }): Undecided {
  const { round } = i
  if (!i.decisions.some((x) => x.what === 'accept' || x.what === 'later')) return { round, settled: 0, has: () => false }
  const now = round.items.filter(isNow), said = standings(printsOf(now), i.decisions, contextOf({ project: i.project, delivery: i.delivery, round, issues: i.issues, today: i.today }))
  const gone = new Set(now.filter((_, k) => said[k].state === 'accepted' || said[k].state === 'later')), keys = new Set([...gone].map((x) => key(x.rule, x.el?.g, x.m)))
  return gone.size ? { round: { ...round, items: round.items.filter((x) => !gone.has(x)) }, settled: gone.size, has: (f) => keys.has(key(f.r, f.g, f.m)) } : { round, settled: 0, has: () => false }
}
