// ─── What the booked hours became ────────────────────────────────────────────
// Effective, done twice, in progress or without a task (docs/WORK_FAST.md,
// "Hours"). It comes from the history of each thing and from nothing else, and
// the four always add up to what is booked. Pure.

import { localDayOf } from '../../site/local-date'
import type { Issue } from '../issues/model'
import { personKey } from '../round-send/person'
import type { Handover } from '../work/extra'
import type { WorkItem } from '../work/model'
import { deliveryIn, isOpen, issueIn, workIn, type Entry } from '../work/work-all'
import type { Booking, Firms } from './book'

/** A change taken back by the same person this soon was a slip of the hand (or its Undo), and not work that came back. */
export const SLIP_MS = 10 * 60_000

export interface Life { done: boolean; /** When it was first opened again after being finished. '' = never. */ back: string }
interface Turn { at: string; by: string; done: boolean }

const issueTurns = (i: Issue): Turn[] => i.events.flatMap((e) => (e.what === 'status' ? [{ at: e.at, by: e.by, done: e.to === 'resolved' || e.to === 'closed' }] : []))
/** Asking for changes opens it, and only the vote is written (../work/model `vote`). */
const workTurns = (i: WorkItem): Turn[] => i.events.flatMap((e) => (e.what === 'state' ? [{ at: e.at, by: e.who, done: e.to === 'done' }] : e.what === 'changes' ? [{ at: e.at, by: e.who, done: false }] : []))
/** Finished is accepted by everybody asked, or closed. Sent back before that is not coming back: it had not ended. */
function handoverTurns(h: Handover): Turn[] {
  const yes = new Map<string, boolean>(), need = (h.who.length ? h.who : [h.by]).map(personKey), out: Turn[] = []
  let sent = false
  for (const e of h.history) {
    if (e.what === 'ok' || e.what === 'back') { yes.set(personKey(e.by), e.what === 'ok'); out.push({ at: e.at, by: e.by, done: sent && [...yes.values()].every(Boolean) && need.every((w) => yes.get(w)) }) }
    else { sent = e.what === 'ready'; if (sent) yes.clear(); out.push({ at: e.at, by: e.by, done: e.what === 'closed' }) }
  }
  return out
}

/** Opened and closed again at once, with nothing to do in between. */
const BLINK_MS = 60_000

/** `booked`: when hours were written for it. The ones written while it was open again, or as it was finished, say that it was not a slip, however short it was. */
export function lifeOf(e: Entry, booked: readonly string[] = []): Life {
  const issue = issueIn(e), work = workIn(e), handover = deliveryIn(e)?.handover, turns = issue ? issueTurns(issue) : work ? workTurns(work) : handover ? handoverTurns(handover) : []
  const flips: Turn[] = []
  for (const t of [...turns].sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0))) {
    const last = flips[flips.length - 1]
    if ((last?.done ?? false) === t.done) continue
    const gap = last ? Date.parse(t.at) - Date.parse(last.at) : Infinity, slip = !!last && last.by === t.by && gap <= SLIP_MS && !(t.done && flips.length > 1 && gap > BLINK_MS && booked.some((x) => x >= last.at && Date.parse(x) <= Date.parse(t.at) + BLINK_MS))
    if (slip) flips.pop(); else flips.push(t)
  }
  return { done: !isOpen(e), back: flips.find((t, k) => !t.done && k > 0)?.at ?? '' }
}

export type Fate = 'effective' | 'twice' | 'open' | 'loose'
export const FATES: readonly Fate[] = ['effective', 'twice', 'open', 'loose']
/** A booking, or the piece of it that has one end. */
export interface Part { b: Booking; hours: number; fate: Fate; /** Where it counts: the project the thing is in now. */ project: string; /** Undefined: without a task, or the task is not here any more. */ entry?: Entry; /** Called done, and the last version still has it: its hours do not stand yet. */ still?: true }

/** How many of its hours are of before it came back. On that same day, the ones that were written by then. */
function before(b: Booking, back: string): number {
  const day = localDayOf(back)
  if (b.day !== day) return b.day < day ? b.hours : 0
  return Math.min(b.hours, b.turns.reduce((n, t) => (t.at < back ? t.hours : n), 0))
}

export function partsOf(bookings: readonly Booking[], entries: ReadonlyMap<string, Entry>, still: ReadonlySet<string> = new Set()): Part[] {
  const lives = new Map<string, Life>(), when = new Map<string, string[]>()
  for (const b of bookings) if (b.thing) when.set(b.thing, [...(when.get(b.thing) ?? []), ...b.turns.map((t) => t.at)])
  return bookings.flatMap((b): Part[] => {
    const entry = b.thing ? entries.get(b.thing) : undefined
    if (!entry) return [{ b, hours: b.hours, fate: 'loose', project: b.home }]
    const life = lives.get(b.thing) ?? lifeOf(entry, when.get(b.thing)); lives.set(b.thing, life)
    const project = entry.projectId || b.home, first = life.back ? before(b, life.back) : b.hours, one = (hours: number, fate: Fate): Part[] => (hours > 0 ? [{ b, hours, fate, project, entry, ...(fate === 'open' && life.done ? { still: true as const } : {}) }] : [])
    // What is done again is known from the moment it comes back; whether the first hours stand, only when it is finished.
    return [...one(first, life.done && !still.has(b.thing) ? 'effective' : 'open'), ...one(b.hours - first, 'twice')]
  })
}

export interface Sum { booked: number; effective: number; twice: number; open: number; loose: number; planned: number; /** The things with hours here, each one once. */ things: Entry[]; /** How many of them nobody said how long they take. */ unsaid: number }
export function sumOf(parts: readonly Part[]): Sum {
  const s = { booked: 0, effective: 0, twice: 0, open: 0, loose: 0 }, things = new Map<string, Entry>()
  for (const p of parts) { s.booked += p.hours; s[p.fate] += p.hours; if (p.entry) things.set(p.entry.key, p.entry) }
  const l = [...things.values()]
  return { ...s, things: l, planned: l.reduce((n, e) => n + e.hours, 0), unsaid: l.filter((e) => !e.hours).length }
}

export type By = 'person' | 'project' | 'firm'
export const BYS: readonly By[] = ['person', 'project', 'firm']
export interface Group { id: string; /** '' for the own team, and for what is of no project. */ name: string; parts: Part[] }
const text = (a: string, b: string): number => a.localeCompare(b)
/** By name, and never by who has more. The own team, and what is of no project, go first and last. */
export function groupsOf(parts: readonly Part[], by: By, c: { firms: Firms; project: (id: string) => string }): Group[] {
  const out = new Map<string, Group>()
  for (const p of parts) {
    const firm = by === 'firm' ? c.firms.get(personKey(p.b.who))?.firm ?? '' : '', id = by === 'person' ? personKey(p.b.who) : by === 'project' ? p.project : personKey(firm)
    const g = out.get(id); if (g) g.parts.push(p); else out.set(id, { id, name: by === 'person' ? p.b.who.trim() : by === 'project' ? c.project(p.project) : firm, parts: [p] })
  }
  return [...out.values()].sort((a, b) => (by === 'project' ? Number(!a.name) - Number(!b.name) : Number(!!a.name) - Number(!!b.name)) || text(a.name, b.name))
}
