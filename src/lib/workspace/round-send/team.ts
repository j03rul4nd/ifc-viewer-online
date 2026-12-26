// ─── Who has work ────────────────────────────────────────────────────────────
// Pure. One line per person or company, of all the projects: what they have,
// what is late, what waits for an answer from here, and whether they know it.

import { isOpen, isOverdue, originStream, type Issue } from '../issues/model'
import { latestIn, type Project } from '../projects/model'
import { people, personKey } from './person'
import { changedSince, isAnswered, saidNow } from './talk'

export interface TeamPart {
  /** Undefined: issues of no project. */
  project: Project | undefined
  open: Issue[]
  late: number
  /** Of the late ones, those that look fixed or have an answer: nobody has to be chased for them. */
  settled: number
  /** Asked, or said to be of somebody else, and nobody has answered. */
  asked: Issue[]
  /** They say it is done, and no version has come since: the next one confirms it. */
  said: number
  closed: number
  /** When their message was taken the last time; '' when it was not from here. */
  copied: string
  /** There is something in their list that the message did not have. */
  newer: boolean
}
export interface TeamRow { who: string; me: boolean; open: number; late: number; settled: number; asked: number; parts: TeamPart[] }
export interface Team { rows: TeamRow[]; /** Open, and of nobody. */ loose: Issue[] }

const waits = (i: Issue): boolean => { const s = isOpen(i) ? saidNow(i) : null; return !!s && s.what !== 'done' && !isAnswered(i, s) }

/** A version that came after they said it and still has it open has answered already: it is not "said to be done" any more. */
function claimed(i: Issue, p: Project | undefined): boolean {
  const s = saidNow(i)
  if (s?.what !== 'done') return false
  const streams = i.origin && p ? [originStream(i.origin, p)] : Object.keys(i.clash?.versions ?? {})
  return !p || !streams.some((k) => { const d = latestIn(p, k); return !!d && d.id !== s.deliveryId && d.at > s.at })
}

/** `settled`: ../../components/workspace/sections/round/today, settledLate. Late first, then who waits for an answer, then who has more. Who has nothing left goes at the end. */
export function teamOf(o: { issues: readonly Issue[]; projects: readonly Project[]; day: string; me: string; settled?: ReadonlySet<string>; copied: (p: Project, who: string) => string }): Team {
  const home = new Map(o.projects.map((p) => [p.id, p])), mine = o.issues.filter((i) => !i.projectId || home.has(i.projectId))
  const rows = people(mine.filter((i) => i.assignee.trim())).map(({ who, list }): TeamRow => {
    const by = new Map<string, Issue[]>(); for (const i of list) { const k = i.projectId ?? '', a = by.get(k); if (a) a.push(i); else by.set(k, [i]) }
    const parts = [...by].map(([id, l]): TeamPart => {
      const project = home.get(id), open = l.filter(isOpen), copied = project ? o.copied(project, who) : ''
      return { project, open, late: open.filter((i) => isOverdue(i, o.day)).length, settled: open.filter((i) => o.settled?.has(i.guid) && isOverdue(i, o.day)).length, asked: open.filter(waits), said: open.filter((i) => claimed(i, project)).length, closed: l.length - open.length, copied, newer: !!copied && changedSince({ who, issues: open }, copied) }
    }).sort((a, b) => b.late - b.settled - a.late + a.settled || b.asked.length - a.asked.length || b.open.length - a.open.length)
    const sum = (f: (p: TeamPart) => number): number => parts.reduce((n, p) => n + f(p), 0)
    return { who, me: personKey(who) === personKey(o.me), open: sum((p) => p.open.length), late: sum((p) => p.late), settled: sum((p) => p.settled), asked: sum((p) => p.asked.length), parts }
  })
  return { rows: rows.sort((a, b) => Number(b.late > b.settled) - Number(a.late > a.settled) || b.asked - a.asked || b.open - a.open || a.who.localeCompare(b.who)), loose: mine.filter((i) => isOpen(i) && !i.assignee.trim()) }
}
