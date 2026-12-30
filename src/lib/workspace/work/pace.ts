// ─── How the people and the projects are doing ───────────────────────────────
// Counted from the list and from nothing else. Nobody gets a mark and there is
// no order of best: by name, with the hours each one said. A day is only said
// when there is a history to say it from (docs/ONE_WORK_LIST.md, "People and
// projects"). Pure.

import { personKey } from '../round-send/person'
import type { Extras } from './extra'
import { addDays, barOf, counts, dayNumber, isBare, isLate, isOpen, ME, type Entry } from './work-all'

export const WEEKS = 8, AHEAD = 4, MIN_WEEKS = 4, MIN_ENDED = 8

export interface PersonNow {
  who: string
  open: Entry[]
  late: Entry[]
  /** Open too, and of an option that does not count: it is theirs, and in none of the other lists. Its hours are in what they have to do. */
  aside: Entry[]
  /** Finished in the last four weeks. */
  ended: Entry[]
  /** Hours a week they said, or null. */
  room: number | null
  /** Hours still to do of what is open that falls in the next four weeks, late included: what is already booked is done. */
  planned: number
  /** Open and without an estimate: the hours do not count them. */
  unsaid: number
  /** Open, and with as many hours booked as it was going to take, or more: nobody knows how many are left, and they are not counted. */
  over: Entry[]
  /** Hours free in the four weeks. Null: they said no hours. */
  free: number | null
  /** The first day by which more hours are due than they have until then. The four weeks can have room and this week none. */
  tight: { day: string; need: number; have: number; /** Only of what cannot be begun before this day. */ from?: string } | null
}

export function peopleNow(all: readonly Entry[], x: Extras, today: string, me = '', name: (id: string) => string = (s) => s, /** By thing, by whoever. */ booked: ReadonlyMap<string, number> = new Map()): PersonNow[] {
  const passed = (e: Entry): boolean => e.hours > 0 && (booked.get(e.key) ?? 0) >= e.hours, real = new Map(all.map((e) => [e.key, e]))
  const l = booked.size ? all.map((e) => (e.hours && booked.has(e.key) && isOpen(e) ? { ...e, hours: Math.max(0, e.hours - booked.get(e.key)!) } : e)) : all
  const by = new Map<string, Entry[]>(), end = addDays(today, AHEAD * 7), since = addDays(today, -AHEAD * 7), keyOf = (w: string): string => (w === ME ? ME : personKey(w)), spelled = new Map<string, string>()
  const add = (w: string, e?: Entry): void => { const k = keyOf(w); if (!spelled.has(k)) spelled.set(k, w); const a = by.get(k) ?? []; if (e) a.push(e); by.set(k, a) }
  for (const e of l) if (!isBare(e)) for (const w of e.who) add(w, e)
  for (const r of x.room.values()) add(me && personKey(r.who) === personKey(me) ? ME : r.who)
  return [...by].map(([k, list]): PersonNow => {
    const open = list.filter(isOpen), over = open.flatMap((e) => { const r = real.get(e.key)!; return passed(r) ? [r] : [] }), room = x.room.get(k === ME ? personKey(me) : k)?.hours ?? null
    const soon = open.filter((e) => { const b = barOf(e); return !b || b.from <= end }), planned = soon.reduce((n, e) => n + share(e, today, end), 0)
    return { who: spelled.get(k)!, open: open.filter(counts).map((e) => real.get(e.key)!), aside: open.filter((e) => !counts(e)).map((e) => real.get(e.key)!), over, late: open.filter((e) => counts(e) && isLate(e, today)).map((e) => real.get(e.key)!), ended: list.filter((e) => counts(e) && !isOpen(e) && e.ended.slice(0, 10) >= since), room, planned: Math.round(planned * 10) / 10, unsaid: open.filter((e) => !real.get(e.key)!.hours).length, free: room === null ? null : Math.round((room * AHEAD - planned) * 10) / 10, tight: room === null ? null : tightest(open, room, today, end, real) }
  }).sort((a, b) => name(a.who).localeCompare(name(b.who)))
}
/** Working days from one day to another, both in: Monday to Friday. */
export function workdays(from: string, to: string): number { let n = 0; for (let d = from; d <= to; d = addDays(d, 1)) { const w = new Date(`${d}T00:00:00Z`).getUTCDay(); if (w !== 0 && w !== 6) n++ } return n }
/** Each day something is due, with all that is due by then, late included, against the hours there are until it. Then the same from each day before which nothing can be begun, because it waits for something else. */
function tightest(open: readonly Entry[], room: number, today: string, end: string, by: ReadonlyMap<string, Entry>): PersonNow['tight'] {
  const l = open.flatMap((e) => (e.hours && e.due ? [{ day: e.due, hours: e.hours, from: firstDay(e, by) }] : [])).sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0))
  for (const from of ['', ...new Set(l.map((x) => x.from).filter((d) => d > today))].sort()) {
    const its = l.filter((x) => x.from >= from); let need = 0
    for (const [i, x] of its.entries()) {
      need += x.hours; if (x.day > end) break; if (x.day < (from || today) || its[i + 1]?.day === x.day) continue
      const have = (room / 5) * workdays(from || today, x.day); if (need > have + 0.05) return { day: x.day, need: Math.round(need * 10) / 10, have: Math.round(have * 10) / 10, ...(from ? { from } : {}) }
    }
  }
  return null
}
/** The working day after the last thing it waits for. '' when it waits for nothing that has a day. */
function firstDay(e: Entry, by: ReadonlyMap<string, Entry>): string {
  const last = e.after.flatMap((k) => { const x = by.get(k); return x && isOpen(x) ? [barOf(x)?.to ?? ''] : [] }).sort().pop(); if (!last) return ''
  let d = addDays(last, 1); while (!workdays(d, d)) d = addDays(d, 1); return d
}
/** The part of its hours that falls between today and that day. What is late, or has no day, is all of it now. */
function share(e: Entry, today: string, end: string): number {
  const b = barOf(e); if (!b || b.to <= today || b.to <= end) return e.hours
  const from = b.from > today ? b.from : today, all = dayNumber(b.to) - dayNumber(from) + 1
  return e.hours * Math.min(1, Math.max(0, (dayNumber(end) - dayNumber(from) + 1) / all))
}

export type Health = 'on-time' | 'risk' | 'late' | 'unknown' | 'done'
export type Why =
  | { what: 'past-goal'; day: string }
  | { what: 'after-goal'; from: string; to: string; goal: string }
  | { what: 'may-pass'; to: string; goal: string }
  | { what: 'late-things'; n: number }
  | { what: 'things-after'; n: number; goal: string }
  | { what: 'no-goal' }
  | { what: 'fits' }
export interface ProjectNow {
  id: string; name: string; open: Entry[]; late: Entry[]; ended: Entry[]; goal: string
  health: Health; why: Why
  /** When it will end at the pace it has. */
  likely: { from: string; to: string } | 'growing' | 'not-known'
  /** Of the last eight, oldest first: what came in and what was finished. */
  weeks: Array<{ came: number; ended: number }>
}

/**
 * The day by the pace of its last eight weeks: with the best half of them and
 * with the worst half. If more comes in than is finished there is no day to say.
 */
export function likelyEnd(open: number, weeks: ReadonlyArray<{ came: number; ended: number }>, today: string): ProjectNow['likely'] {
  const first = weeks.findIndex((w) => w.came || w.ended), lived = first < 0 ? [] : weeks.slice(first), ended = lived.reduce((n, w) => n + w.ended, 0)
  if (!open || lived.length < MIN_WEEKS || ended < MIN_ENDED) return 'not-known'
  // What comes in counts against it: finishing five a week while four arrive is a pace of one.
  // When its first week is seen, what was written down in it is what there was to do, not what came in later.
  const net = lived.map((w, i) => w.ended - (i === 0 && first > 0 ? 0 : w.came)), all = net.reduce((n, x) => n + x, 0) / net.length
  if (all <= 0) return 'growing'
  const s = [...net].sort((a, b) => b - a), half = Math.ceil(s.length / 2), mean = (l: number[]): number => l.reduce((n, x) => n + x, 0) / l.length
  const fast = Math.max(all, mean(s.slice(0, half))), slow = (all + Math.max(0, mean(s.slice(-half)))) / 2
  return { from: addDays(today, Math.ceil((open / fast) * 7)), to: addDays(today, Math.ceil((open / slow) * 7)) }
}

export function projectsNow(l: readonly Entry[], projects: ReadonlyArray<{ id: string; name: string; closed?: unknown }>, x: Extras, today: string): ProjectNow[] {
  const by = new Map<string, Entry[]>()
  for (const e of l) if (e.projectId && !isBare(e) && counts(e)) { const a = by.get(e.projectId); if (a) a.push(e); else by.set(e.projectId, [e]) }
  const monday = dayNumber(today) - 7 * WEEKS + 1
  return projects.map((p): ProjectNow => {
    const list = by.get(p.id) ?? [], open = list.filter(isOpen), late = open.filter((e) => isLate(e, today)), ended = list.filter((e) => !isOpen(e)), weeks = Array.from({ length: WEEKS }, () => ({ came: 0, ended: 0 }))
    const week = (iso: string): number => Math.floor((dayNumber(iso.slice(0, 10)) - monday) / 7)
    for (const e of list) { const c = weeks[week(e.created)], d = e.ended ? weeks[week(e.ended)] : undefined; if (c) c.came++; if (d) d.ended++ }
    const goal = x.goal.get(p.id) ?? '', likely = likelyEnd(open.length, weeks, today), after = goal ? open.filter((e) => (barOf(e)?.to ?? '') > goal).length : 0
    const say = (health: Health, why: Why): ProjectNow => ({ id: p.id, name: p.name, open, late, ended, goal, health, why, likely, weeks })
    if (!open.length) return say(ended.length ? 'done' : 'unknown', goal ? { what: 'fits' } : { what: 'no-goal' })
    if (!goal) return late.length ? say('risk', { what: 'late-things', n: late.length }) : say('unknown', { what: 'no-goal' })
    if (goal < today) return say('late', { what: 'past-goal', day: goal })
    if (typeof likely === 'object' && likely.from > goal) return say('late', { what: 'after-goal', from: likely.from, to: likely.to, goal })
    if (after) return say('risk', { what: 'things-after', n: after, goal })
    if (typeof likely === 'object' && likely.to > goal) return say('risk', { what: 'may-pass', to: likely.to, goal })
    if (late.length) return say('risk', { what: 'late-things', n: late.length })
    return say('on-time', { what: 'fits' })
  }).sort((a, b) => a.name.localeCompare(b.name))
}
