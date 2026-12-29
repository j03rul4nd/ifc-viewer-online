// ─── What has been done ──────────────────────────────────────────────────────
// Pure. For who signs the bill: only what was kept, counted. No hours and no
// money come out of here: nobody measured them.

import { liveOf } from '../decide/line'
import type { Decision } from '../decide/types'
import { countedIn, isOpen, isOverdue, type Issue } from '../issues/model'
import { isOption, official } from '../projects/lines'
import { previous, type Project } from '../projects/model'
import { personKey } from './person'

export interface Done {
  versions: number
  /** Of them, the ones that had one before, and the ones of these that were compared with it here. */
  next: number
  compared: number
  /** Decided and not taken back: a decision about 1,787 walls is one. */
  assigned: number
  accepted: number
  made: number
  closed: number
  /** Days from being written to being closed: the one in the middle. Null when none was closed. */
  days: number | null
  /** What came back from people with their link, and from how many. */
  answers: number
  people: number
  /** Now, not in the period. */
  open: number
  late: number
  /** Of the late ones, those that look fixed or have an answer. */
  settled: number
}
const middle = (l: number[]): number | null => { if (!l.length) return null; const s = [...l].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2 }
/** The moment it was closed, when it still is: opened again, it was not. */
const closedAt = (i: Issue): string => (isOpen(i) ? '' : [...i.events].reverse().find((e) => e.what === 'status' && (e.to === 'resolved' || e.to === 'closed'))?.at ?? '')

/** `since`: '' is from the beginning. `compared`: the versions with a comparison kept. */
export function doneIn(o: { project: Project; issues: readonly Issue[]; decisions: readonly Decision[]; compared: ReadonlySet<string>; since: string; day: string; settled?: ReadonlySet<string> }): Done {
  const mine = countedIn(o.issues.filter((i) => i.projectId === o.project.id), [o.project]).ours, at = (x: string): boolean => !!x && x >= o.since
  const versions = official(o.project).filter((d) => at(d.at)), closed = mine.filter((i) => at(closedAt(i))), said = mine.flatMap((i) => (i.said ?? []).filter((s) => at(s.kept ?? s.at)))
  // One decision can be kept in several lines ("x.1-3").
  const told = (what: Decision['what']): number => new Set(liveOf(o.decisions).filter((d) => d.what === what && at(d.at) && !isOption(d.stream)).map((d) => d.id.replace(/\.\d{1,4}-\d{1,4}$/, ''))).size
  return {
    versions: versions.length, next: versions.filter((d) => previous(o.project, d.id)).length, compared: versions.filter((d) => o.compared.has(d.id) && previous(o.project, d.id)).length, assigned: told('assign'), accepted: told('accept'),
    made: mine.filter((i) => at(i.created)).length, closed: closed.length, days: middle(closed.map((i) => Math.max(0, Date.parse(closedAt(i)) - Date.parse(i.created)) / 864e5)),
    answers: said.length, people: new Set(said.map((s) => personKey(s.by))).size, open: mine.filter(isOpen).length, late: mine.filter((i) => isOverdue(i, o.day)).length, settled: mine.filter((i) => isOverdue(i, o.day) && o.settled?.has(i.guid)).length,
  }
}
export const anything = (d: Done): boolean => d.versions + d.assigned + d.accepted + d.made + d.closed + d.answers > 0
