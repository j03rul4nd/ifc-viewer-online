// What a person did to the agenda of a project, where the meeting is, and the
// private notes of who leads it. In this browser and nowhere else: the notes are
// in no copy, no summary and no message (docs/MEETING_AND_CLIENT.md, A).

import { isOpen, type Col, type Entry } from '../work/work-all'
import { readDecided, type Decided } from './decided'
import { endMeeting, isStale, keepGoing } from './past'
import type { Point, Touch } from './points'

export const AGENDA_KEY = 'ifc:workspace-agenda:v1'
export interface Seen {
  key: string
  title: string
  /** How it was when its meeting began. */
  was?: { who: string[]; due: string; col: Col }
  /** What was agreed, in words: of a clash, what was decided; of a line, what somebody wrote. */
  did?: string
  /** Which decision that was: said in another language it is still the same. */
  mark?: string
  /** Agreed in a meeting that nobody closed and that is over: it stays as it was said. */
  old?: true
  /** What became of it since then. */
  later?: string
}
export interface Going { start: number; /** The last time somebody touched it. */ last?: number; /** Point, or '' for the agenda. */ at: string; seen: Seen[]; /** What was changed or written on the page, whether it is a point or not. */ decided?: Decided[] }
export interface Kept { touch: Touch; notes: string; going: Going | null }
/** Its turns are the ones of that day. What was agreed in one that nobody ended waits longer for the next. */
const LASTS = 12 * 3_600_000, WAITS = 14 * 86_400_000

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {})
const strs = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [])
const all = (): Record<string, unknown> => { try { return obj(JSON.parse(localStorage.getItem(AGENDA_KEY) ?? '{}')) } catch { return {} } }
/** Its meeting is over: what was agreed in it does not change any more. */
export const aged = (seen: readonly Seen[]): Seen[] => seen.map((s) => (s.did?.trim() && !s.old ? { ...s, old: true as const } : s))
function readGoing(v: unknown, now: number): Going | null {
  const g = obj(v), start = g.start, last = typeof g.last === 'number' ? g.last : start
  if (typeof start !== 'number' || typeof last !== 'number' || start > now || now - last > WAITS || !Array.isArray(g.seen)) return null
  const seen = g.seen.flatMap((x): Seen[] => { const s = obj(x), w = obj(s.was); return typeof s.key === 'string' && typeof s.title === 'string' ? [{ key: s.key, title: s.title, ...(s.was ? { was: { who: strs(w.who), due: typeof w.due === 'string' ? w.due : '', col: (typeof w.col === 'string' ? w.col : 'todo') as Col } } : {}), ...(typeof s.did === 'string' ? { did: s.did } : {}), ...(typeof s.mark === 'string' ? { mark: s.mark } : {}), ...(s.old === true ? { old: true as const } : {}), ...(typeof s.later === 'string' ? { later: s.later } : {}) }] : [] })
  const decided = readDecided(g.decided), more = { ...(typeof g.last === 'number' ? { last: g.last } : {}), ...(decided.length ? { decided } : {}) }
  if (!isStale({ start, last }, now)) return { start, at: typeof g.at === 'string' ? g.at : '', seen, ...more }
  // Nobody was there: it goes on from the agenda, with its clock at zero and with what was agreed.
  const rest = aged(now - last > LASTS ? seen.filter((s) => s.did?.trim()).map(({ was: _, ...s }) => s) : seen)
  return rest.length || decided.length ? { ...more, start: now, last: now, at: '', seen: rest } : null
}
export function keptOf(project: string, now = Date.now()): Kept {
  const a = all(), k = obj(Object.prototype.hasOwnProperty.call(a, project) ? a[project] : null), t = obj(k.touch)
  const lines = Array.isArray(t.lines) ? t.lines.flatMap((x) => { const l = obj(x); return typeof l.key === 'string' && typeof l.text === 'string' ? [{ key: l.key, text: l.text }] : [] }) : []
  return { touch: { off: strs(t.off), first: strs(t.first), added: strs(t.added), lines }, notes: typeof k.notes === 'string' ? k.notes : '', going: readGoing(k.going, now) }
}
/** False: this browser could not write it, and it is said. */
export function keep(project: string, k: Kept): boolean { try { localStorage.setItem(AGENDA_KEY, JSON.stringify({ ...all(), [project]: k })); return true } catch { return false } }
export function dropAgendas(projects: readonly string[]): void { try { const a = all(); for (const p of projects) { delete a[p]; keepGoing(p, null) } localStorage.setItem(AGENDA_KEY, JSON.stringify(a)) } catch { /* nothing can be written: nothing was */ } }

/** The points that this meeting has had: the ones there were stay as they were, and what came is added. */
export function seenWith(seen: readonly Seen[], points: readonly Point[], title: (p: Point) => string): Seen[] {
  const has = new Set(seen.map((s) => s.key)), fresh = points.filter((p) => !has.has(p.key))
  return fresh.length ? [...seen, ...fresh.map((p): Seen => ({ key: p.key, title: title(p), ...('entry' in p.of ? { was: { who: [...p.of.entry.who], due: p.of.entry.due, col: p.of.entry.col } } : {}) }))] : [...seen]
}

export interface Result { key: string; title: string; /** Given to these; empty: taken from whoever had it. */ who?: string[]; due?: string; ended?: true; again?: true; did?: string; /** Of a meeting that nobody closed. */ old?: true; /** It changed after it was agreed. */ later?: string; /** It does not wait any more, and it was not one of the others: somebody answered. */ over?: true }
/** What came out of it, read from what there is now and not from what was pressed: undone, it is not a result. */
export function resultsOf(seen: readonly Seen[], by: ReadonlyMap<string, Entry>, points: readonly Point[], off: readonly Point[] = []): { done: Result[]; left: Seen[] } {
  const waits = new Set(points.map((p) => p.key)), away = new Set(off.map((p) => p.key)), done: Result[] = [], left: Seen[] = []
  for (const s of seen) {
    if (away.has(s.key)) continue
    const e = by.get(s.key), r: Result = { key: s.key, title: e?.title ?? s.title }
    if (s.did?.trim()) { r.did = s.did.trim(); if (s.old) r.old = true; if (s.later) r.later = s.later }
    if (e && s.was) {
      if (isOpen(e) && s.was.col === 'done') r.again = true
      if (!isOpen(e) && s.was.col !== 'done') r.ended = true
      if (e.who.length !== s.was.who.length || e.who.some((w) => !s.was!.who.includes(w))) r.who = [...e.who]
      if (e.due !== s.was.due) r.due = e.due
    }
    const changed = r.did !== undefined || r.again || r.ended || r.who || r.due !== undefined
    if (!changed && e && !waits.has(s.key)) r.over = true
    if (changed || r.over) done.push(r); else left.push(s)
  }
  return { done, left }
}
/** A project has one meeting, on whatever page it is seen: ended in one, it is over in all of them. False: it could not be written. */
export function endWhole(project: string, done: readonly Result[]): boolean {
  const agenda = keep(project, afterEnd(keptOf(project), done)), going = keepGoing(project, null)
  return endMeeting(project) && agenda && going
}
/** Ended: what was agreed goes out of the agenda, and what a person took off is asked again the next time. The notes stay until they are deleted. */
export function afterEnd(k: Kept, done: readonly Result[]): Kept {
  const over = new Set(done.map((r) => r.key)), t = k.touch
  return { notes: k.notes, going: null, touch: { off: [], first: (t.first ?? []).filter((x) => !over.has(x)), added: (t.added ?? []).filter((x) => !over.has(x)), lines: (t.lines ?? []).filter((l) => !over.has(l.key)) } }
}
