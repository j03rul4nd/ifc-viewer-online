// ─── The hours that people book ──────────────────────────────────────────────
// Rows of a project (../../evidence/rows), so they travel in its copy and with
// whoever shares it. One row for each person and week, and not one for each
// booking: a year of twenty people is a thousand rows and not twenty-five. What
// is said is a cell (a day and a thing): said twice, in two computers, it is one
// booking and not double. Nothing is written over: each line can be taken back.

import { placesOf, tellRows, untellRows, type Row, type Telling } from '../../evidence/rows'
import { personKey } from '../round-send/person'
import { NO_PROJECT } from '../work/extra'
import { addDays, dayNumber } from '../work/work-all'

/** What is not said stays as it was. `h` 0: it was taken off. */
export interface CellSaid { h?: number; note?: string; /** What the thing was called: it can still be named when it is deleted. */ title?: string }
export interface HoursSaid { who: string; /** By `cellOf`. */ cells: Record<string, CellSaid> }
/** The company of a person, '' for the own team. */
export interface FirmSaid { who: string; firm: string }

export interface Booking {
  /** By name, and never `m1`: other people read it. */
  who: string
  day: string
  /** Key of the thing in the list of work. '' = of the project, without a task. */
  thing: string
  /** The project in whose rows it is kept. */
  home: string
  hours: number
  note: string
  title: string
  /** Who wrote it last. */
  by: string
  /** Every time its hours were said, in order: on the day a thing comes back they tell what was before. */
  turns: Array<{ at: string; hours: number }>
}

export const STEP = 0.25, DAY = 24
const isDay = (v: string): boolean => /^\d{4}-\d{2}-\d{2}$/.test(v)
/** The Monday of its week. Days are counted without hours, so the change of the clock moves nothing. */
export const weekOf = (day: string): string => addDays(day, -(((dayNumber(day) + 3) % 7 + 7) % 7))
export const cellOf = (day: string, thing: string): string => `${day}|${thing}`
const slug = (who: string): string => personKey(who).replace(/\|/g, ' ')
export const hoursRow = (who: string, day: string): string => `b:${weekOf(day)}:${slug(who)}`
export const firmRow = (who: string): string => `f:${slug(who)}`

/** In front of a project that was deleted, in what was booked in it without a task (./orphans). */
export const OF_PROJECT = 'p:'

const inOrder = <T extends { at: string }>(l: readonly T[]): T[] => [...l].sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0))

export function bookingsOf(rows: readonly Row[]): Booking[] {
  const out: Booking[] = [], from = new Map<Booking, Set<string>>()
  for (const r of rows) {
    if (r.kind !== 'hours') continue
    const cells = new Map<string, Booking>()
    for (const l of inOrder((r as Row<'hours'>).said.filter((s) => !s.undone))) {
      const who = l.set.who; if (typeof who !== 'string' || !who.trim() || !l.set.cells || typeof l.set.cells !== 'object') continue
      for (const [k, c] of Object.entries(l.set.cells)) {
        const day = k.slice(0, 10); if (!isDay(day) || k[10] !== '|' || !c || typeof c !== 'object') continue
        const b = cells.get(k) ?? { who, day, thing: k.slice(11), home: r.projectId, hours: 0, note: '', title: '', by: l.by, turns: [] }
        if (typeof c.h === 'number' && Number.isFinite(c.h) && c.h >= 0) { b.hours = c.h; b.by = l.by; b.turns = [...b.turns, { at: l.at, hours: c.h }] }
        if (typeof c.note === 'string') b.note = c.note
        if (typeof c.title === 'string' && c.title) b.title = c.title
        cells.set(k, b); const ids = from.get(b); if (ids) ids.add(l.id); else from.set(b, new Set([l.id]))
      }
    }
    out.push(...cells.values())
  }
  return once(out, from).filter((b) => b.hours > 0)
}
/** A project that was deleted and came back in a copy: its hours are there and where they were kept meanwhile. They are the same if some line of them is, and the last one written counts. */
function once(l: Booking[], from: ReadonlyMap<Booking, ReadonlySet<string>>): Booking[] {
  if (!l.some((b) => b.home === NO_PROJECT) || !l.some((b) => b.home !== NO_PROJECT)) return l
  const key = (b: Booking): string => `${personKey(b.who)}|${b.day}|${b.thing || OF_PROJECT + b.home}`, at = (b: Booking): string => b.turns[b.turns.length - 1]?.at ?? '', kept = new Map(l.flatMap((b) => (b.home === NO_PROJECT ? [[key(b), b] as const] : []))), gone = new Set<Booking>()
  for (const b of l) {
    if (b.home === NO_PROJECT) continue
    const o = kept.get(key(b)); if (o && !gone.has(o) && [...from.get(b)!].some((id) => from.get(o)!.has(id))) gone.add(at(o) > at(b) ? b : o)
  }
  return l.filter((b) => !gone.has(b))
}

export type Firms = ReadonlyMap<string, FirmSaid>
/** By person key. The last thing said in any project counts, as with the hours of a week. */
export function firmsOf(rows: readonly Row[]): Firms {
  const out = new Map<string, FirmSaid>(), when = new Map<string, string>()
  for (const r of rows) {
    if (r.kind !== 'firm') continue
    const l = inOrder((r as Row<'firm'>).said.filter((s) => !s.undone)).pop(); if (!l || typeof l.set.who !== 'string' || typeof l.set.firm !== 'string') continue
    const k = personKey(l.set.who); if (l.at < (when.get(k) ?? '')) continue
    when.set(k, l.at); if (l.set.firm.trim()) out.set(k, { who: l.set.who, firm: l.set.firm.trim() }); else out.delete(k)
  }
  return out
}

// ── Writing ───────────────────────────────────────────────────────────────────

/** Hours in a cell: what is there is changed to this, not added to it. */
export interface Put { day: string; project: string; thing: string; title?: string; hours?: number; note?: string }
/** `step`: not in quarters. `day`: more than a day has (`total` with it). `future`: that day has not come. `full`: it could not be read or kept. */
export type No = { why: 'step' | 'future' | 'full' | 'name' } | { why: 'day'; day: string; total: number }
export type Booked = { ok: true; /** Null: there was nothing to change. */ undo: (() => Promise<boolean>) | null } | ({ ok: false } & No)

export const inSteps = (h: number): boolean => Number.isFinite(h) && h >= 0 && Number.isInteger(h / STEP)
/** Of one person in one day, whatever the project. */
export const dayTotal = (l: readonly Booking[], who: string, day: string): number => { const k = personKey(who); return l.reduce((n, b) => (b.day === day && personKey(b.who) === k ? n + b.hours : n), 0) }

/** Why it may not be written, or null. Nothing is cut or rounded without saying it. */
export function mayBook(now: readonly Booking[], who: string, puts: readonly Put[], today: string): No | null {
  if (!who.trim()) return { why: 'name' }
  const k = personKey(who), more = new Map<string, number>()
  for (const p of puts) {
    if (p.hours === undefined) continue
    if (!inSteps(p.hours)) return { why: 'step' }
    if (p.hours > 0 && p.day > today) return { why: 'future' }
    const had = now.reduce((n, b) => (b.day === p.day && b.thing === p.thing && personKey(b.who) === k && (p.thing || b.home === p.project) ? n + b.hours : n), 0)
    more.set(p.day, (more.get(p.day) ?? 0) + p.hours - had)
  }
  // Two computers joined can already give more than a day: taking hours off is always possible.
  for (const [day, n] of more) { const total = dayTotal(now, who, day) + n; if (n > 0 && total > DAY) return { why: 'day', day, total } }
  return null
}

/**
 * All of it or nothing, and one undo for all. `projects`: every project there is,
 * since a day has 24 hours for all of them together. `now`: only for what was read a
 * moment ago; it is read again here, because another tab may have written.
 */
export function book(who: string, by: string, puts: readonly Put[], c: { projects: readonly string[]; today: string }): Promise<Booked> {
  // One after another: two cells left at once would each find the day half empty.
  const next = queue.then(() => write(who, by, puts, c)); queue = next.catch(() => undefined); return next
}
let queue: Promise<unknown> = Promise.resolve()
async function write(who: string, by: string, puts: readonly Put[], c: { projects: readonly string[]; today: string }): Promise<Booked> {
  const ids = [...new Set([NO_PROJECT, ...c.projects])], read = await Promise.all(ids.map((id) => placesOf(id)))
  if (read.some((p) => !p.ok)) return { ok: false, why: 'full' }
  const rows = read.flatMap((p) => p.rows), now = bookingsOf(rows), firm = firmsOf(rows).get(personKey(who)), k = personKey(who), no = mayBook(now, who, puts, c.today)
  if (no) return { ok: false, ...no }
  const tell = new Map<string, Map<string, HoursSaid>>()
  const put = (home: string, p: Put, cell: CellSaid): void => {
    const of = tell.get(home) ?? new Map<string, HoursSaid>(), id = hoursRow(who, p.day), said = of.get(id) ?? { who: who.trim(), cells: {} }
    said.cells[cellOf(p.day, p.thing)] = cell; of.set(id, said); tell.set(home, of)
  }
  for (const p of puts) {
    // A thing that went to another project keeps its hours where they were written: there they are changed.
    const had = now.filter((b) => b.day === p.day && b.thing === p.thing && personKey(b.who) === k && (p.thing || b.home === p.project)), first = had[0], was = had.reduce((n, b) => n + b.hours, 0)
    const cell: CellSaid = { ...(p.hours !== undefined && p.hours !== was ? { h: p.hours } : {}), ...(p.note !== undefined && p.note.trim() !== (first?.note ?? '') ? { note: p.note.trim() } : {}) }
    if (!Object.keys(cell).length) continue
    put(first?.home ?? p.project, p, { ...cell, ...(p.title && p.title !== first?.title ? { title: p.title } : {}) })
    if (cell.h !== undefined) for (const b of had.slice(1)) put(b.home, p, { h: 0 })
  }
  const undos: Array<() => Promise<boolean>> = [], undo = async (): Promise<boolean> => { let ok = true; for (const f of [...undos].reverse()) ok = (await f()) && ok; return ok }
  for (const [home, said] of tell) {
    const what: Telling[] = [...said].map(([id, set]) => ({ id, kind: 'hours', set }))
    // Whoever shares this project has to see of which company they are too.
    if (firm && !rows.some((r) => r.projectId === home && r.id === firmRow(who))) what.push({ id: firmRow(who), kind: 'firm', set: firm })
    const id = await tellRows(home, by, 'person', what)
    if (id === null) { await undo(); return { ok: false, why: 'full' } }
    undos.push(() => untellRows(home, id))
  }
  return { ok: true, undo: undos.length ? undo : null }
}

/** In each project they have hours or work in (`projects`), so that whoever shares it sees the same. Null: it was not kept. */
export async function sayFirm(who: string, firm: string, by: string, projects: readonly string[]): Promise<(() => Promise<boolean>) | null> {
  const undos: Array<() => Promise<boolean>> = [], undo = async (): Promise<boolean> => (await Promise.all(undos.map((f) => f()))).every(Boolean)
  for (const p of projects.length ? new Set(projects) : [NO_PROJECT]) {
    const id = await tellRows(p, by, 'person', [{ id: firmRow(who), kind: 'firm', set: { who: who.trim(), firm: firm.trim() } }])
    if (id === null) { await undo(); return null }
    undos.push(() => untellRows(p, id))
  }
  return undo
}
