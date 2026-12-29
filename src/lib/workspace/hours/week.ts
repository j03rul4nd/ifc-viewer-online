// The lines of a week: what somebody has to see to book it in a few seconds, and
// what "the same as last week" would write. Pure.

import { localDayOf } from '../../site/local-date'
import { personKey } from '../round-send/person'
import { NO_PROJECT } from '../work/extra'
import { addDays, isBare, isOpen, ME, type Entry } from '../work/work-all'
import type { Booking, Put } from './book'
import { weekDays } from './period'

/** `thing` '' is the project itself, without a task. */
export interface Line { id: string; project: string; thing: string; title: string; hours: Record<string, number>; notes: Record<string, string> }
export const lineId = (project: string, thing: string): string => (thing ? `t:${thing}` : `p:${project}`)
export interface WeekOf {
  who: string
  /** This person is who looks: the list of work calls them `ME`. */
  mine: boolean
  bookings: readonly Booking[]
  entries: ReadonlyMap<string, Entry>
  /** Projects that can be booked, by id, in the order of the person. */
  projects: ReadonlyArray<{ id: string; name: string }>
  /** Any day of the week. */
  day: string
  today: string
}
const theirs = (w: WeekOf): Booking[] => { const k = personKey(w.who); return w.bookings.filter((b) => personKey(b.who) === k) }
export const has = (e: Entry, w: Pick<WeekOf, 'who' | 'mine'>): boolean => { const k = personKey(w.who); return e.who.some((x) => (x === ME ? w.mine : personKey(x) === k)) }
/** With this many, the ones of their projects without a task are not offered to somebody who has nothing. */
const FEW = 6
/** With this many lines a week is still seen at once. */
const SHORT = 8

/** Booked this week or the one before, on their hands now, or finished this week. `more`: added by hand. */
export function linesOf(w: WeekOf, more: ReadonlyArray<{ project: string; thing: string }> = []): Line[] {
  const days = weekDays(w.day), last = new Set(weekDays(addDays(w.day, -7))), now = new Set(days), out = new Map<string, Line>(), name = new Map(w.projects.map((p) => [p.id, p.name]))
  const line = (project: string, thing: string, title: string): Line => {
    const e = w.entries.get(thing), at = e ? e.projectId || project : project, id = lineId(at, thing), had = out.get(id); if (had) return had
    const l: Line = { id, project: at, thing, title: e?.title ?? title, hours: {}, notes: {} }; out.set(id, l); return l
  }
  for (const b of theirs(w)) {
    const e = w.entries.get(b.thing)
    if (now.has(b.day)) { const l = line(b.home, b.thing, b.title); l.hours[b.day] = (l.hours[b.day] ?? 0) + b.hours; if (b.note) l.notes[b.day] = b.note }
    else if (last.has(b.day) && (b.thing ? e && isOpen(e) : true)) line(b.home, b.thing, b.title)
  }
  for (const e of w.entries.values()) if (!isBare(e) && has(e, w) && (e.col === 'doing' || e.col === 'review' || (!isOpen(e) && now.has(localDayOf(e.ended))))) line(e.projectId || NO_PROJECT, e.key, e.title)
  const nothing = !out.size
  // This week, also what they have to do and have not said they began: the nearest day first, while the page stays short.
  if (now.has(w.today)) for (const e of [...w.entries.values()].filter((x) => !isBare(x) && isOpen(x) && has(x, w)).sort((x, y) => (x.due || '9').localeCompare(y.due || '9') || x.title.localeCompare(y.title))) { if (out.size >= SHORT) break; line(e.projectId || NO_PROJECT, e.key, e.title) }
  for (const m of more) line(m.project, m.thing, '')
  if (nothing && !more.length) {
    const own = w.projects.filter((p) => [...w.entries.values()].some((e) => e.projectId === p.id && isOpen(e) && has(e, w)))
    for (const p of own.length ? own : w.projects.slice(0, FEW)) line(p.id, '', '')
  }
  const text = (a: string, b: string): number => a.localeCompare(b), of = (l: Line): string => name.get(l.project) ?? ''
  return [...out.values()].sort((a, b) => Number(!of(a)) - Number(!of(b)) || text(of(a), of(b)) || Number(!!a.thing) - Number(!!b.thing) || text(a.title, b.title))
}

/**
 * Last week's hours for the days that are empty and have come. What has something
 * is not touched, and what was finished is not booked again: `left` says how many.
 */
export function sameAsLast(w: WeekOf): { puts: Put[]; hours: number; left: number } {
  const mine = theirs(w), days = new Set(weekDays(w.day)), full = new Set(mine.flatMap((b) => (days.has(b.day) ? [b.day] : []))), left = new Set<string>(), puts = new Map<string, Put>()
  for (const b of mine) {
    const day = addDays(b.day, 7); if (!days.has(day) || day > w.today || full.has(day)) continue
    const e = w.entries.get(b.thing); if (b.thing && (!e || !isOpen(e))) { left.add(b.thing); continue }
    const project = e ? e.projectId || b.home : b.home, k = `${day}|${lineId(project, b.thing)}`, had = puts.get(k)
    puts.set(k, { day, project, thing: b.thing, ...(e ? { title: e.title } : {}), hours: (had?.hours ?? 0) + b.hours })
  }
  const list = [...puts.values()]
  return { puts: list, hours: list.reduce((n, p) => n + p.hours!, 0), left: left.size }
}
