// ─── The daily ───────────────────────────────────────────────────────────────
// What there is to say, read from the one list of work and from nothing else:
// first everything together, then one person or one project at a time, by name.
// Nobody is counted nor compared (docs/LINKS.md, M1–M4). Pure.

import { addDays, byUrgency, counts, isBare, isLate, isOpen, NONE, type Entry } from '../work/work-all'

export type By = 'people' | 'projects'
export interface Wait {
  e: Entry
  /** Something else has to end first, somebody has to look at it, or somebody has to answer. */
  how: 'after' | 'look' | 'answer'
  /** Whom it waits for. Empty: nobody has it, and that is said. */
  who: string[]
  /** What has to end first. */
  on: Entry[]
}
export interface Said {
  ended: Entry[]
  /** Called done, and the last version still has it: it is not finished, whatever its box says, and it is told until somebody opens it again. */
  back: Entry[]
  late: Entry[]
  doing: Entry[]
  waiting: Wait[]
  /** For whoever has the turn to look at or to answer, and what is for one of the next seven days. */
  next: Entry[]
  /** Open, and in none of the others: later than that, or without a day. */
  rest: Entry[]
  /** Of an option that does not count: said after the others, with its option, and never as something of the project. */
  aside: Entry[]
  /** Problems written since then that are open, and that nothing above says already: the leak of this morning is what everybody asks about. */
  made: Entry[]
}
export interface Turn extends Said { /** A person, a project, or NONE for what has none. */ id: string }

export function waitOf(e: Entry, by: ReadonlyMap<string, Entry>): Wait | null {
  if (!isOpen(e)) return null
  const on = e.after.flatMap((k) => { const x = by.get(k); return x && isOpen(x) ? [x] : [] })
  if (on.length) return { e, how: 'after', who: [...new Set(on.flatMap((x) => x.who))], on }
  // A delivery, or a review, is of whoever has to look at it. The rest goes back to who asked for it.
  if (e.col === 'review') return { e, how: 'look', who: e.kind === 'delivery' ? e.who : e.by ? [e.by] : [], on: [] }
  return e.kind === 'question' ? { e, how: 'answer', who: e.who, on: [] } : null
}
/** What is for this week is said in the daily: whoever has it may need somebody before its day comes. */
export const SOON_DAYS = 7
const lately = (a: Entry, b: Entry): number => (a.ended < b.ended ? 1 : a.ended > b.ended ? -1 : 0)
/** Somebody made it: a version that nobody has said anything of is not work. */
const real = (l: readonly Entry[]): Entry[] => l.filter((e) => !isBare(e))
export const endedSince = (l: readonly Entry[], since: string): Entry[] => real(l).filter((e) => !isOpen(e) && e.ended > since).sort(lately)

function sorted(l: readonly Entry[], by: ReadonlyMap<string, Entry>, since: string, today: string, /** Whose turn it is. Null: of nobody in particular. */ person: string | null, still: ReadonlySet<string>): Omit<Said, 'aside'> {
  const sort = byUrgency(today), out: Omit<Said, 'aside'> = { ended: endedSince(l, since).filter((e) => !still.has(e.key)), back: real(l).filter((e) => !isOpen(e) && still.has(e.key)).sort(lately), late: [], doing: [], waiting: [], next: [], rest: [], made: [] }, soon = addDays(today, SOON_DAYS)
  for (const e of real(l).filter(isOpen).sort(sort)) {
    const w = waitOf(e, by), has = person === null || e.who.includes(person), mine = !!w && w.how !== 'after' && person !== null && w.who.includes(person)
    // Late is said first of all, also when it waits: it says for whom next to it.
    if (isLate(e, today) && (has || mine)) out.late.push(e)
    else if (mine) out.next.push(e)
    else if (w) out.waiting.push(w)
    else if (e.col === 'doing') out.doing.push(e)
    else if (e.due && e.due <= soon) out.next.push(e)
    else out.rest.push(e)
  }
  out.made = [...out.doing, ...out.next, ...out.rest].filter((e) => e.kind === 'problem' && e.created > since).sort((a, b) => (a.created < b.created ? 1 : -1))
  return out
}
function say(l: readonly Entry[], by: ReadonlyMap<string, Entry>, since: string, today: string, person: string | null, still: ReadonlySet<string>, /** Everything together: what is only on or for later is not said. */ brief = false): Said {
  const its = sorted(l.filter((e) => !!e.aside), by, since, today, person, still)
  return { ...sorted(l.filter(counts), by, since, today, person, still), aside: [...its.late, ...its.back, ...its.waiting.map((w) => w.e), ...(brief ? [] : [...its.doing, ...its.next, ...its.rest]), ...its.ended] }
}
export const mapOf = (l: readonly Entry[]): ReadonlyMap<string, Entry> => new Map(l.map((e) => [e.key, e]))
/** Everything together. */
export const whole = (l: readonly Entry[], since: string, today: string, still: ReadonlySet<string> = new Set()): Said => say(l, mapOf(l), since, today, null, still, true)
const something = (s: Said): boolean => s.ended.length + s.back.length + s.late.length + s.doing.length + s.waiting.length + s.next.length + s.rest.length + s.aside.length > 0

/**
 * One turn for each one that has something, by name, and at the end what is of
 * nobody. `keep`: the ones that had a turn already do not lose it in the middle.
 */
export function turns(l: readonly Entry[], o: { by: By; since: string; today: string; name: (id: string) => string; projects?: ReadonlyArray<{ id: string; name: string }>; keep?: ReadonlySet<string>; still?: ReadonlySet<string> }): Turn[] {
  const map = mapOf(l), all = real(l), of = new Map<string, Entry[]>(), put = (id: string, e: Entry): void => { const a = of.get(id); if (!a) of.set(id, [e]); else if (!a.includes(e)) a.push(e) }
  const known = new Map((o.projects ?? []).map((p) => [p.id, p.name]))
  for (const e of all) {
    if (o.by === 'projects') { put(known.has(e.projectId) ? e.projectId : NONE, e); continue }
    e.who.forEach((w) => put(w, e)); if (!e.who.length) put(NONE, e)
    // What somebody asked for, or gave to be looked at, is also theirs: it is what they wait for.
    const w = waitOf(e, map); if (w && w.how !== 'after') { w.who.forEach((x) => put(x, e)); if (e.by && !e.who.includes(e.by)) put(e.by, e) }
  }
  for (const id of o.keep ?? []) if (!of.has(id)) of.set(id, [])
  const called = (id: string): string => (o.by === 'projects' ? known.get(id) ?? id : o.name(id))
  return [...of].map(([id, list]): Turn => ({ id, ...say(list, map, o.since, o.today, o.by === 'people' && id !== NONE ? id : null, o.still ?? new Set()) }))
    .filter((t) => something(t) || o.keep?.has(t.id))
    .sort((a, b) => Number(a.id === NONE) - Number(b.id === NONE) || called(a.id).localeCompare(called(b.id)))
}

// ── Since when ────────────────────────────────────────────────────────────────

/** One that was not closed goes on until nobody has touched it for this long. */
export const SAME_MS = 2 * 3_600_000
export interface Since { at: string; /** The last meeting, or the last working day when there was none. */ how: 'meeting' | 'day' }
/** `now`: when this one began. The last one that was closed before it is what it counts from, also when it was a while ago. */
export function sinceOf(past: readonly string[], now = new Date()): Since {
  const last = [...past].sort().reverse().find((x) => Date.parse(x) <= now.getTime())
  if (last) return { at: last, how: 'meeting' }
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  do d.setDate(d.getDate() - 1); while (d.getDay() === 0 || d.getDay() === 6)
  return { at: d.toISOString(), how: 'day' }
}
