// ─── The work, on the days of the job ────────────────────────────────────────
// The same entries of the list of work (../work/work-all), each on its day. Where
// it is comes from its own days when it has them, and if not from where it was
// put. A later plan moves what goes with a piece; it never moves a day that
// somebody gave their word for. Pure. docs/JOB_IN_TIME.md, "B. As it was built".

import type { Issue } from '../issues/model'
import { addDays, barOf, dayNumber, isBare, isOpen, issueIn, workIn, workMessages, type Entry } from '../work/work-all'
import type { OnPiece } from './said'
import type { Beginning, Tied } from './way'

/** What the plan in sight says of the beginnings: of a piece, and of a task of a model. */
export interface Begins { piece(p: OnPiece): string; task(m: string, name: string): string; /** The piece is in what is in sight now. */ has(p: OnPiece): boolean; /** The days of this model are in sight. */ moves(m: string | undefined): boolean }
export function beginsOf(l: readonly Beginning[], has: (m: string, g: string) => boolean, moving: readonly string[]): Begins {
  const by = new Map<string, Beginning[]>(), tasks = new Map<string, string>()
  for (const b of l) {
    const had = by.get(b.guid); if (had) had.push(b); else by.set(b.guid, [b])
    for (const t of b.tasks) { const k = `${b.model}|${t}`, d = tasks.get(k); if (!d || b.day < d) tasks.set(k, b.day) }
  }
  return {
    piece: (p) => by.get(p.g)?.find((b) => p.m === undefined || b.model === p.m)?.day ?? '', task: (m, name) => tasks.get(`${m}|${name}`) ?? '',
    has: (p) => has(p.m ?? '', p.g), moves: (m) => (m === undefined ? moving.length > 0 : moving.includes(m)),
  }
}

/** The pieces that it is about: the ones of the issue, or the ones it was put on. */
export function piecesOf(e: Pick<Entry, 'of' | 'on'>): OnPiece[] {
  const i = 'issue' in e.of ? e.of.issue : null; if (!i) return e.on?.pieces ?? []
  const m = modelOf(i), put = new Map((e.on?.pieces ?? []).map((p) => [p.g, p]))
  return i.elements.map((x) => put.get(x.g) ?? { g: x.g, ...(x.n ? { n: x.n } : {}), ...(m !== undefined ? { m } : {}) })
}
/** Undefined: it is of a crossing or of another program, and nothing says of which model. */
export const modelOf = (i: Pick<Issue, 'model' | 'origin'>): string | undefined => i.model ?? i.origin?.stream

/** `moved`: its piece begins on another day now. `by`: days, later when it is more than none. `gone`: its piece is not there any more. */
export type Moved = { is: 'moved'; was: string; now: string; by: number } | { is: 'gone' } | null
export function movedOf(e: Pick<Entry, 'on' | 'of'>, b: Begins): Moved {
  const on = e.on; if (!on || (!on.pieces?.length && !on.tasks?.length)) return null
  const l = on.pieces ?? [], m = l.length ? l[0].m : on.m
  // A model that is hidden or stands still says nothing, and nothing is said for it.
  if (!b.moves(m)) return null
  if (l.length && !l.some(b.has)) return { is: 'gone' }
  if (!on.begins) return null
  const days = (l.length ? l.map(b.piece) : (on.tasks ?? []).map((t) => b.task(on.m ?? '', t))).filter(Boolean).sort()
  // The task is not in this plan, or the piece has no day in it.
  if (!days.length) return l.length ? null : { is: 'gone' }
  const by = dayNumber(days[0]) - dayNumber(on.begins)
  return by ? { is: 'moved', was: on.begins, now: days[0], by } : null
}

export interface Where { from: string; to: string; /** The days are its own: somebody said them. */ own: boolean }
/** Null: it has no day, and none is made up. */
export function whereOf(e: Pick<Entry, 'start' | 'due' | 'on'>, moved: Moved = null): Where | null {
  const b = barOf(e); if (b) return { ...b, own: true }
  if (!e.on) return null
  const by = moved?.is === 'moved' ? moved.by : 0, at = (d: string): string => (by ? addDays(d, by) : d)
  return { from: at(e.on.day), to: at(e.on.to ?? e.on.day), own: false }
}

/** What of the work is on the bar: tasks, questions, reviews and notes. A version is not: its day is of the plan of who delivers. */
export const isOnBar = (e: Entry): boolean => !!workIn(e) && e.as !== 'stage' && !isBare(e)
export const isStage = (e: Entry): boolean => e.as === 'stage' && !!workIn(e)
/** What goes in a stage, issues too. A note is in it and is not counted: nobody finishes a note. */
export const inStage = (l: readonly Entry[], key: string): Entry[] => l.filter((e) => e.in === key && e.key !== key)
export function doneOf(its: readonly Entry[]): { done: number; of: number } { const l = its.filter((e) => e.as !== 'note' && !e.aside); return { done: l.filter((e) => !isOpen(e)).length, of: l.length } }

/** Nobody has said anything to a question yet, but who asked it. */
const unanswered = (e: Entry): boolean => { const w = workIn(e); return !w || !workMessages(w, (x) => x).some((m) => m.by !== w.author) }
/** What can be in the way: open issues, questions that nobody answered and reviews that nobody gave. A task is work, and a note asks nothing. */
export function stops(e: Entry): boolean {
  if (!isOpen(e) || e.aside || e.as === 'note' || e.as === 'stage') return false
  if (issueIn(e)) return true
  return e.kind === 'question' ? unanswered(e) : e.as === 'review' && !!workIn(e)?.reviewers.every((r) => r.state !== 'approved')
}
export const tiedOf = (e: Entry): Tied => ({ id: e.key, pieces: piecesOf(e), tasks: piecesOf(e).length ? [] : e.on?.tasks ?? [], ...(e.on?.m !== undefined ? { m: e.on.m } : {}), who: e.who })
