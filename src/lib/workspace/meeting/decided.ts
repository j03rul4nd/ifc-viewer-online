// What was decided in a meeting: what was written there, given to somebody else
// or moved to another day. How each thing was before is kept the first time it is
// touched, and what is told is read from how it is now: changed twice it is said
// once, as it ended, and undone it is not said. Pure.

import { personKey } from '../round-send/person'
import { isOpen, type Col, type Entry } from '../work/work-all'
import type { Change } from '../work/write'

export interface Decided {
  key: string
  /** The last time it was touched. */
  at: string
  /** Written in the meeting. */
  made?: true
  /** How it was before, only of what was changed there: what changes elsewhere was not decided here. */
  who?: string[]
  due?: string
  col?: Col
}
const COL: readonly string[] = ['todo', 'doing', 'review', 'done']
export function readDecided(v: unknown): Decided[] {
  return Array.isArray(v) ? v.flatMap((x): Decided[] => {
    if (!x || typeof x !== 'object') return []
    const d = x as Record<string, unknown>
    return typeof d.key === 'string' && typeof d.at === 'string' ? [{ key: d.key, at: d.at, ...(d.made === true ? { made: true as const } : {}), ...(Array.isArray(d.who) ? { who: d.who.filter((w): w is string => typeof w === 'string') } : {}), ...(typeof d.due === 'string' ? { due: d.due } : {}), ...(typeof d.col === 'string' && COL.includes(d.col) ? { col: d.col as Col } : {}) }] : []
  }) : []
}
/** `list`: each thing as it was just before, and what is changed of it. */
export function noted(l: readonly Decided[], list: ReadonlyArray<readonly [Entry, Change]>, at: string): Decided[] {
  const out = new Map(l.map((d) => [d.key, d]))
  for (const [e, c] of list) {
    if (c.who === undefined && c.due === undefined && c.col === undefined) continue
    const had = out.get(e.key)
    out.set(e.key, { ...had, key: e.key, at, ...(had?.made ? {} : { ...(c.who && !had?.who ? { who: [...e.who] } : {}), ...(c.due !== undefined && had?.due === undefined ? { due: e.due } : {}), ...(c.col && !had?.col ? { col: e.col } : {}) }) })
  }
  return [...out.values()]
}
export const written = (l: readonly Decided[], key: string, at: string): Decided[] => [...l.filter((d) => d.key !== key), { key, at, made: true }]

/** What was decided on the two pages of one meeting. How each thing was before is what the first one saw. */
export function joined(a: readonly Decided[], b: readonly Decided[]): Decided[] {
  const out = new Map(a.map((d) => [d.key, d]))
  for (const d of b) { const had = out.get(d.key); if (!had) { out.set(d.key, d); continue } const [first, last] = had.at <= d.at ? [had, d] : [d, had]; out.set(d.key, { ...last, ...first, at: last.at }) }
  return [...out.values()]
}

export interface Outcome { e: Entry; at: string; made?: true; /** Who had it. */ who?: string[]; /** The day it had. */ due?: string; again?: true; ended?: true }
/** In the order in which each was touched first. `name`: whoever writes their name in the middle of the meeting is still who they were. */
export function outcomesOf(l: readonly Decided[], by: ReadonlyMap<string, Entry>, name: (id: string) => string): Outcome[] {
  const folk = (w: readonly string[]): string => w.map((x) => personKey(name(x))).sort().join('|')
  return l.flatMap((d): Outcome[] => {
    const e = by.get(d.key); if (!e) return []
    const o: Outcome = { e, at: d.at }
    if (d.made) o.made = true
    if (d.who && folk(d.who) !== folk(e.who)) o.who = d.who
    if (d.due !== undefined && d.due !== e.due) o.due = d.due
    if (d.col === 'done' && isOpen(e)) o.again = true
    if ((d.made || (d.col && d.col !== 'done')) && !isOpen(e)) o.ended = true
    return o.made || o.who || o.due !== undefined || o.again || o.ended ? [o] : []
  })
}
