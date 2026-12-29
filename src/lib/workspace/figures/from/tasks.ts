// The tasks as facts: what is a task in the list of work, and nothing else.

import type { Firms } from '../../hours/book'
import type { Project } from '../../projects/model'
import { personKey } from '../../round-send/person'
import { counts, isLate, isOpen, ME, workIn, type Entry } from '../../work/work-all'
import type { WorkItem } from '../../work/model'
import type { FactSet } from '../types'
import { movedFacts, type Moved, type Thing } from './moves'
import { firmIn, ms, sinceOf } from './of'

/** Asking for changes opens it, and only the vote is written (../../work/model). */
function movesOf(i: WorkItem): Thing['moves'] {
  const said = i.events.flatMap((e) => (e.what === 'state' ? [{ at: ms(e.at), open: e.to !== 'done' }] : e.what === 'changes' ? [{ at: ms(e.at), open: true }] : [])).sort((a, b) => a.at - b.at)
  // Written as done, and nobody says when it was.
  if (!said.length && i.state === 'done') return []
  const out = [{ at: ms(i.created), open: true }]; for (const m of said) if (m.open !== out[out.length - 1].open) out.push(m)
  return out
}
export function taskThings(entries: readonly Entry[], today: string, me: string, firms?: Firms): Thing[] {
  const who = (w: string): string => personKey(w === ME ? me || ME : w)
  return entries.flatMap((e): Thing[] => {
    const i = workIn(e); if (e.kind !== 'task' || !i || e.as === 'note') return []
    const people = [...new Set(e.who.map(who))]
    return [{ key: e.key, created: e.created, moves: movesOf(i), open: isOpen(e), late: isLate(e, today), ...(counts(e) ? {} : { aside: true as const }), of: { project: e.projectId, state: e.col, label: e.labels, person: people, company: [...new Set(e.who.map((w) => firmIn(firms, w === ME ? me : w)))] } }]
  })
}
export const taskFacts = (what: Moved, entries: readonly Entry[], projects: readonly Project[], today: string, me = '', firms?: Firms): FactSet => movedFacts(what, taskThings(entries, today, me, firms), { since: sinceOf(projects) })
