// ─── The meeting that prepares itself ────────────────────────────────────────
// What has to be decided among several, read from what is already here
// (docs/MEETING_AND_CLIENT.md, A). What one person settles alone is not a point:
// it is counted, and it stays in the list. Every point says why it is one. Pure.

import { byUrgency, counts, deliveryIn, isBare, isLate, isOpen, issueIn, type Entry } from '../work/work-all'
import { isAnswered, saidNow } from '../round-send/talk'
import { waitOf } from './meeting'

/** Why it is here, the first one that is true. */
export type Why =
  /** Two disciplines cross, and nobody has said whose it is. */
  | 'clash'
  /** Two solutions of the same thing are being studied. */
  | 'option'
  /** Whoever had it says that it is not theirs. */
  | 'not-mine'
  /** Somebody asked something, and nobody has answered. */
  | 'asks'
  /** Called done, and the last version still has it. */
  | 'still'
  /** A delivery that somebody did not accept. */
  | 'back'
  /** Its person cannot go on until somebody else ends something. */
  | 'waits'
  | 'late'
  /** Serious, and of nobody. */
  | 'serious'
const SEVERAL: ReadonlySet<Why> = new Set<Why>(['clash', 'option', 'not-mine', 'asks', 'still', 'back', 'waits'])

/** A cause of clashes that nobody has decided about. It is of two models and it is one: `key` is its id in the review. */
export interface Crossing { key: string; deliveryId: string; title: string; size: number; severity: 'error' | 'warning' | 'info' }
export interface Studied { stream: string; title: string }
export type Of = { entry: Entry; /** What has to end first. */ on?: Entry[] } | { crossing: Crossing } | { option: Studied } | { line: string }
export interface Point { key: string; why: Why | 'added'; of: Of; late: boolean; high: boolean }

/** What a person did to the agenda. It stays though the agenda is made again. */
export interface Touch { off?: readonly string[]; /** Those that were moved or added, in their order; the rest go after, in theirs. */ first?: readonly string[]; /** Entries, by their key. */ added?: readonly string[]; lines?: ReadonlyArray<{ key: string; text: string }> }
export interface Agenda {
  points: Point[]
  /** Open, and settled by one person alone: they are in the list of work. */
  alone: number
  /** Points that were taken off by hand, and still would be here. */
  off: Point[]
}

function whyOf(e: Entry, by: ReadonlyMap<string, Entry>, still: ReadonlySet<string>, today: string): { why: Why; on?: Entry[] } | null {
  if (isBare(e)) return null
  // Accepted is the decision of a meeting: only what is called done and is not comes back.
  if (!isOpen(e)) return still.has(e.key) ? { why: 'still' } : null
  const i = issueIn(e), said = i && saidNow(i)
  if (i && said && said.what !== 'done' && !isAnswered(i, said)) return { why: said.what === 'not-mine' ? 'not-mine' : 'asks' }
  if (deliveryIn(e)?.handover?.state === 'returned') return { why: 'back' }
  const w = waitOf(e, by)
  if (w?.how === 'answer') return { why: 'asks' }
  // One who waits for themselves needs no meeting.
  if (w?.how === 'after' && w.on.some((x) => !x.who.length || x.who.some((n) => !e.who.includes(n)))) return { why: 'waits', on: w.on }
  if (isLate(e, today)) return { why: 'late' }
  return e.high && !e.who.length ? { why: 'serious' } : null
}

export function agendaOf(o: { entries: readonly Entry[]; crossings?: readonly Crossing[]; options?: readonly Studied[]; still?: ReadonlySet<string>; today: string; touch?: Touch }): Agenda {
  const { today, touch = {} } = o, by = new Map(o.entries.map((e) => [e.key, e])), all: Point[] = [], urgent = byUrgency(today), still = o.still ?? new Set<string>()
  const crossings = [...new Map((o.crossings ?? []).map((c) => [c.key, c])).values()].sort((a, b) => Number(b.severity === 'error') - Number(a.severity === 'error') || b.size - a.size)
  for (const c of crossings) all.push({ key: `x:${c.key}`, why: 'clash', of: { crossing: c }, late: false, high: c.severity === 'error' })
  for (const s of o.options ?? []) all.push({ key: `o:${s.stream}`, why: 'option', of: { option: s }, late: false, high: false })
  let alone = 0
  for (const e of [...o.entries].sort(urgent)) {
    const w = whyOf(e, by, still, today)
    if (w) all.push({ key: e.key, why: w.why, of: { entry: e, ...(w.on ? { on: w.on } : {}) }, late: isLate(e, today), high: e.high })
    // Of an option that does not count: it is in no number of the project.
    else if (isOpen(e) && !isBare(e) && counts(e)) alone++
  }
  // What needs several people, then what has waited, then what is serious; and what is late of an option that does not count, the last. Among equals, the order they came in.
  const rank = (p: Point): number => (p.why !== 'added' && !SEVERAL.has(p.why) && 'entry' in p.of && !!p.of.entry.aside ? 12 : 0) + (p.why !== 'added' && SEVERAL.has(p.why) ? 0 : p.late ? 4 : 8) + (p.late ? 0 : p.high ? 1 : 2)
  all.sort((a, b) => rank(a) - rank(b))

  for (const k of touch.added ?? []) { const e = by.get(k); if (e && !all.some((p) => p.key === k)) { all.push({ key: k, why: 'added', of: { entry: e }, late: isLate(e, today), high: e.high }); if (isOpen(e) && !isBare(e) && counts(e)) alone-- } }
  for (const l of touch.lines ?? []) all.push({ key: l.key, why: 'added', of: { line: l.text }, late: false, high: false })
  const off = new Set(touch.off ?? []), at = new Map((touch.first ?? []).map((k, n) => [k, n])), kept = all.filter((p) => !off.has(p.key))
  const placed = kept.map((p, n) => ({ p, n, k: at.get(p.key) })).sort((a, b) => (a.k ?? Infinity) - (b.k ?? Infinity) || a.n - b.n)
  return { points: placed.map((x) => x.p), alone, off: all.filter((p) => off.has(p.key)) }
}

/** A point one place up or down, as it is seen now: from then on the order is the one of the person. */
export function moved(shown: readonly Point[], key: string, by: -1 | 1): string[] {
  const l = shown.map((p) => p.key), i = l.indexOf(key), j = i + by
  if (i < 0 || j < 0 || j >= l.length) return l
  ;[l[i], l[j]] = [l[j], l[i]]
  return l
}
