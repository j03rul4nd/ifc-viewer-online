// ─── Which issues were open on a day ─────────────────────────────────────────
// From the history of each one, never from how it is now. A day is the one of the
// clock of this computer: 23:30 in Greenwich is already tomorrow in Madrid. Pure.

import { isOpen, localDay, type Issue } from '../issues/model'

/** `shut`: it is closed, and nobody says since when. Null: it had not been made. */
export type OnDay = 'open' | 'closed' | 'shut' | null
const dayOf = (iso: string): string => localDay(new Date(iso))
interface Turn { day: string; how: 'open' | 'closed' | 'shut' }
export interface Told { made: string; /** What each change left, in order. The first one is how it began. */ turns: Turn[]; now: 'open' | 'closed' | 'shut' }

/** Once for each issue: asking for a day is then a look at a few days. */
export function toldOf(i: Issue): Told {
  const made = dayOf(i.created), lines = i.events.filter((e) => e.what === 'status' && e.to).sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0)), open = isOpen(i)
  // It came from another program already closed, or a copy without its history: how it is now, and no day for it.
  if (!lines.length) { const how = open ? 'open' : 'shut'; return { made, turns: [{ day: made, how }], now: how } }
  const turns: Turn[] = [{ day: made, how: 'open' }]
  for (const e of lines) turns.push({ day: dayOf(e.at), how: e.to === 'open' || e.to === 'in_progress' ? 'open' : e.file ? 'shut' : 'closed' })
  const last = turns[turns.length - 1]
  // How it is counts more than its history: something changed it and did not write it there.
  if ((last.how === 'open') !== open) { const how = open ? 'open' : 'shut'; turns.push({ day: dayOf(i.updated), how }) }
  return { made, turns, now: turns[turns.length - 1].how }
}
/** How it was at the end of that day; of a day that has not come yet, how it is now. */
export function onDay(t: Told, day: string): OnDay {
  if (t.made > day) return null
  let how: OnDay = t.turns[0].how
  for (const x of t.turns) if (x.day <= day) how = x.how
  return how
}
/** The day it was closed and stays closed. '' when it is open, or when nobody knows. */
export const closedOn = (t: Told): string => { if (t.now !== 'closed') return ''; let day = ''; for (const x of t.turns) day = x.how === 'closed' ? day || x.day : ''; return day }

/** How many were open in each week, on its last day, from a Monday to the one of today: nobody knows how many there will be. */
export function openByWeek(l: readonly Told[], monday: string, last: string, today: string, add: (d: string, n: number) => string): number[] {
  const out: number[] = []
  for (let m = monday; m <= last && m <= today; m = add(m, 7)) { const end = add(m, 6), d = end > today ? today : end; out.push(l.reduce((n, t) => n + (onDay(t, d) === 'open' ? 1 : 0), 0)) }
  return out
}
