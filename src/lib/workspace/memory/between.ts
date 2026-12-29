// ─── What is different between two days ──────────────────────────────────────
// Pure, both days counted whole. What is left at the end is what is said: an
// issue that was closed and opened again in the same week is open.

import { changedBetween, type Came } from '../../evidence/again'
import { isOpen, type Issue } from '../issues/model'
import type { BuiltOne, BuiltState } from '../round-built/said'
import { dayAfter, type Kind, type Memory } from './data'
import { onDay, type DayState, type FloorOn } from './day'
import { happened, type Happened, type Thing } from './happened'

export interface BuiltStep { g: string; from: BuiltState | null; to: BuiltState; now: BuiltOne }
/** Null in a part: it could not be read. */
export interface Between {
  from: string; to: string
  /** How it was the day before the first one, and at the end of the last one. */
  before: DayState; after: DayState
  /** Everything of those days. */
  things: Thing[]
  versions: Array<Extract<Thing, { kind: 'version' }>>
  /** Disciplines with another version in force, by the id of the versions. */
  models: Came[]
  /** Pieces that somebody says are in another state. */
  built: BuiltStep[] | null
  issues: { opened: Issue[]; closed: Issue[]; reopened: Issue[]; openNow: Issue[]; /** Of an option that did not count at the end, open then: they are in none of the others. */ aside: Issue[] } | null
  /** Floors with work and without photos, at the end. */
  gaps: FloorOn[] | null
  /** Brought or written in those days, and about others of before. */
  late: Thing[]
  unread: Kind[]
}

export function between(m: Memory, from: string, to: string, h: Happened = happened(m)): Between {
  const before = onDay(m, dayAfter(from, -1), h), after = onDay(m, to, h), things = h.things.filter((t) => t.day >= from && t.day <= to)
  const force = (s: DayState): Map<string, string> => new Map(s.models.flatMap((x) => (x.d ? [[x.stream, x.d.id] as const] : [])))
  const a = force(before), b = force(after), was = before.issues && new Map([...before.issues.open, ...before.issues.closed, ...before.issues.aside].map((i) => [i.guid, isOpen(i)]))
  return {
    from, to, before, after, things, unread: h.unread,
    versions: things.filter((t): t is Extract<Thing, { kind: 'version' }> => t.kind === 'version'),
    // Before the project there was nothing, and that is known: `changedBetween` says "nobody knows" of an empty day.
    models: changedBetween(a, b) ?? [...b].map(([stream, x]) => ({ stream, from: null, to: x })),
    // Built on the 18th, denied on the 21st and built again on the 24th is news of that week, although it was built before it too.
    built: before.built && after.built && [...after.built.of].flatMap(([g, now]) => { const old = before.built!.of.get(g)?.state ?? null; return old === now.state && now.since.day < from ? [] : [{ g, from: old, to: now.state, now }] }).sort((x, y) => (x.g < y.g ? -1 : 1)),
    issues: was && after.issues && { opened: after.issues.open.filter((i) => !was.has(i.guid)), closed: after.issues.closed.filter((i) => was.get(i.guid) !== false), reopened: after.issues.open.filter((i) => was.get(i.guid) === false), openNow: after.issues.open, aside: after.issues.aside.filter(isOpen) },
    gaps: after.gaps,
    late: h.things.filter((t) => t.day < from && !!t.brought && t.brought >= from && t.brought <= to),
  }
}
