// ─── One page for who does not know what a model is ──────────────────────────
// Pure (docs/MEETING_AND_CLIENT.md, B). How it goes, by written rules, and the
// few changes a client would notice. "It goes well" is never said by default:
// only when everything it needs has been read.

import { priceKey } from '../round/cost'
import type { Round, RoundChange } from '../round/types'

// ── How it goes ──────────────────────────────────────────────────────────────

export interface Facts {
  today: string
  /** The day the job ends, when somebody said it. */
  goal: string
  /** Open: issues, tasks and questions. */
  open: number
  /** Serious, and its day has gone by. */
  seriousLate: number
  /** Anything with its day gone by, serious or not. Absent: nobody counted, and "nothing is late" is not said. */
  late?: number
  /** What is asked of the client, and is not answered. */
  asked: number
  /** Decisions of the last versions that nobody has taken. */
  undecided: number
  /** Something that this needs could not be read, or was never looked at. */
  unread: boolean
  /** No model ever came: a small job is followed by its work, and nobody has left anything without looking at it. `work`: there is some, open or finished. */
  bare?: { work: boolean }
}
export type Reason = { is: 'serious-late'; n: number } | { is: 'past-goal'; goal: string; open: number } | { is: 'asked'; n: number } | { is: 'undecided'; n: number } | { is: 'unread' } | { is: 'nothing-against'; /** Nothing at all is late. */ clean?: true } | { is: 'only-work'; clean?: true } | { is: 'nothing-yet' }
export interface HowItGoes { is: 'problem' | 'decide' | 'unknown' | 'well'; /** All the reasons there are, the ones of the sentence first. */ because: Reason[] }
export function howItGoes(f: Facts): HowItGoes {
  const problem: Reason[] = [...(f.seriousLate ? [{ is: 'serious-late' as const, n: f.seriousLate }] : []), ...(f.goal && f.goal < f.today && f.open ? [{ is: 'past-goal' as const, goal: f.goal, open: f.open }] : [])]
  const decide: Reason[] = f.asked ? [{ is: 'asked', n: f.asked }] : [], unknown: Reason[] = [...(f.undecided ? [{ is: 'undecided' as const, n: f.undecided }] : []), ...(f.unread ? [{ is: 'unread' as const }] : []), ...(f.bare && !f.bare.work ? [{ is: 'nothing-yet' as const }] : [])]
  // A problem that is known is one whatever else is not.
  const is = problem.length ? 'problem' : decide.length ? 'decide' : unknown.length ? 'unknown' : 'well'
  return { is, because: [...problem, ...decide, ...unknown, ...(is === 'well' ? [{ is: f.bare ? 'only-work' as const : 'nothing-against' as const, ...(f.late === 0 ? { clean: true as const } : {}) }] : [])] }
}

// ── What she would notice ────────────────────────────────────────────────────

/** How much somebody who walks through it notices it. What is not here is inside: pipes, foundations, layers. */
const SEEN: Readonly<Record<string, number>> = {
  IFCSPACE: 9, IFCSTAIR: 8, IFCSTAIRFLIGHT: 8, IFCRAMP: 8, IFCROOF: 8, IFCTRANSPORTELEMENT: 8, IFCDOOR: 6, IFCWINDOW: 6, IFCCURTAINWALL: 6, IFCWALL: 5, IFCCOLUMN: 4, IFCSLAB: 4, IFCRAILING: 2, IFCSANITARYTERMINAL: 2, IFCFURNITURE: 2, IFCFURNISHINGELEMENT: 2,
}
/** Nobody sees that a wall is 3 cm away from where it was. Metres. */
export const NOTICED_M = 0.1
export type What = 'added' | 'removed' | 'moved' | 'reshaped'
export interface Notice {
  /** The same in the same version: what a person takes off or chooses hangs from it. */
  key: string
  what: What
  /** IFC class, to be said in words. */
  cls: string
  storey: string
  /** All of them: one is said by its name, several by their number. */
  els: RoundChange['el'][]
  /** The farthest one, in metres. */
  far?: number
}
export interface Noticed {
  /** The first ones, by how much they are noticed. */
  first: Notice[]
  /** The others that would be noticed too, to choose from. */
  more: Notice[]
  /** Changes that nobody would notice. */
  inside: number
  /** Changes that were counted and are not in the list: nobody can say here what they are. Absent when all are. */
  unlisted?: number
}
/** How much it is noticed: what it is, and how many. */
export const weigh = (n: Notice): number => (SEEN[n.cls] ?? 1) * (1 + Math.log2(n.els.length))
/** Null: there is nothing to compare with, or it could not be compared. Then nothing is said of what changed, and why is said by who asks. */
export function noticed(r: Pick<Round, 'model'>, most = 3): Noticed | null {
  const m = r.model
  if (m.failure) return null
  const by = new Map<string, Notice>()
  let inside = 0
  const unlisted = Math.max(0, Object.entries(m.byKind).reduce((n, [k, x]) => n + (k === 'unchanged' ? 0 : x ?? 0), 0) - m.changes.length)
  for (const c of m.changes) {
    const cls = priceKey(c.el.c), all = [c.kind, ...c.kinds], what = (['added', 'removed', 'moved', 'reshaped'] as const).find((k) => all.includes(k)), far = c.delta?.moveDistance
    // Moved so little that nobody sees it, but with another shape: it is the shape that is seen.
    const is = what === 'moved' && far !== undefined && far < NOTICED_M ? (all.includes('reshaped') ? 'reshaped' : undefined) : what
    if (!is || !SEEN[cls]) { inside++; continue }
    const storey = c.el.storey ?? '', key = [is, cls, storey].join('|'), had = by.get(key)
    if (had) { had.els.push(c.el); if (is === 'moved' && far !== undefined) had.far = Math.max(had.far ?? 0, far) } else by.set(key, { key, what: is, cls, storey, els: [c.el], ...(is === 'moved' && far !== undefined ? { far } : {}) })
  }
  const list = [...by.values()].sort((a, b) => weigh(b) - weigh(a) || (a.key < b.key ? -1 : 1))
  return { first: list.slice(0, most), more: list.slice(most), inside, ...(unlisted ? { unlisted } : {}) }
}
