// ─── How it goes ─────────────────────────────────────────────────────────────
// By discipline: how many issues are open, how many were closed and how long that
// takes, and what each version found and left. It is worked out again from the
// history of each issue, so it cannot disagree with it. No people in it.
//
// How long it takes is only said from five closed ones: with fewer, one that took
// a month would be "what it takes". A half of them took that or less (the median).

import { asideOf, chainsOf, isOpen, type Issue } from '../issues/model'
import { officialStreams } from '../projects/lines'
import { inStream, type Project } from '../projects/model'

/** Closed ones that are needed to say how long it takes. */
export const ENOUGH = 5
/** Versions that are needed to draw a line. */
export const LINE_FROM = 4
/** Days without anybody touching it, to say that it is still. */
export const STILL_FROM = 7
const DAY = 86_400_000

/** What happened while that version was the last one of its discipline. */
export interface Turn { id: string; label: string; at: string; /** Found, or opened again. */ opened: number; closed: number; /** The ones there were when the next one came; in the last one, now. */ open: number }
export interface Going {
  /** A discipline; 'between' = crossings of two of them; 'none' = of no model; 'aside' = of options that do not count. */
  of: { stream: string } | 'between' | 'none' | 'aside'
  open: number; closed: number
  /** Days that a half of the closed ones took, at the most. Null: there are too few. */
  days: number | null
  /** How many it is measured with. One that came closed from another program does not say when. */
  timed: number
  turns: Turn[]
}
export interface Still { issue: Issue; days: number }

const ms = (iso: string): number => Date.parse(iso) || 0
const openAs = (s: string): boolean => s === 'open' || s === 'in_progress'

/** When it was opened and closed, in order. Empty = it came closed, and nobody has opened it here. */
export function movesOf(i: Pick<Issue, 'created' | 'events' | 'status'>): Array<{ at: number; open: boolean }> {
  const said = i.events.filter((e) => e.what === 'status' && e.to).sort((a, b) => ms(a.at) - ms(b.at)), first = said[0]
  // Written here it was born open. One that came from another program: its first change says how it was.
  const began = first ? !openAs(first.to!) || first.to === 'in_progress' || i.events.some((e) => e.what === 'created') : openAs(i.status)
  const out: Array<{ at: number; open: boolean }> = began ? [{ at: ms(i.created), open: true }] : []
  let now = began
  for (const e of said) { const open = openAs(e.to!); if (open !== now) { out.push({ at: ms(e.at), open }); now = open } }
  return out
}

/** From the day it was written to the one it was closed for good. Null: it is open, or nobody knows. */
function took(i: Issue): number | null {
  const m = movesOf(i), end = m[m.length - 1]
  return isOpen(i) || !end || end.open || !m[0].open ? null : Math.max(0, end.at - m[0].at) / DAY
}

export function median(l: readonly number[]): number { const s = [...l].sort((a, b) => a - b), k = s.length >> 1; return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2 }

function groupOf(i: Issue, p: Project): string {
  if (asideOf(i, p) !== null) return 'aside'
  // A wall that left two beams without support is of the two of them, though it crosses nothing.
  const l = chainsOf(i, p)
  return i.clash || l.length > 1 ? 'between' : l.length ? `s:${l[0]}` : 'none'
}

export function goingOf(p: Project, issues: readonly Issue[]): Going[] {
  const by = new Map<string, Issue[]>(officialStreams(p).map((s) => [`s:${s}`, []]))
  for (const i of issues) if (i.projectId === p.id) { let k = groupOf(i, p); if (k.startsWith('s:') && !by.has(k)) k = 'none'; by.set(k, [...(by.get(k) ?? []), i]) }
  const one = ([k, l]: [string, Issue[]]): Going => {
    const days = l.map(took).filter((d): d is number => d !== null), stream = k.slice(2), of = k === 'between' || k === 'none' || k === 'aside' ? k : { stream }
    const chain = typeof of === 'string' ? [] : inStream(p, stream), moves = l.flatMap(movesOf)
    let open = 0
    const turns = chain.map((d, n): Turn => {
      // What was written before the first version is told with it.
      const from = n ? ms(d.at) : -Infinity, to = n + 1 < chain.length ? ms(chain[n + 1].at) : Infinity, here = moves.filter((m) => m.at >= from && m.at < to)
      const opened = here.filter((m) => m.open).length, closed = here.length - opened
      open += opened - closed
      return { id: d.id, label: d.label, at: d.at, opened, closed, open }
    })
    return { of, open: l.filter(isOpen).length, closed: l.filter((i) => !isOpen(i)).length, days: days.length >= ENOUGH ? median(days) : null, timed: days.length, turns }
  }
  const all = [...by].map(one).filter((g) => g.open + g.closed > 0), last = (g: Going): number => (g.of === 'between' ? 1 : g.of === 'none' ? 2 : g.of === 'aside' ? 3 : 0)
  return all.sort((a, b) => last(a) - last(b))
}

/** The open one that nobody has touched for the longest, when that is a week or more. */
export function stillest(p: Project, issues: readonly Issue[], now: number): Still | null {
  let out: Still | null = null
  for (const issue of issues) {
    if (issue.projectId !== p.id || !isOpen(issue) || asideOf(issue, p) !== null) continue
    const at = Math.max(ms(issue.created), ...issue.events.map((e) => ms(e.at)), ...issue.comments.map((c) => ms(c.at)), ...(issue.said ?? []).map((s) => ms(s.at)))
    const days = Math.floor((now - at) / DAY)
    if (days >= STILL_FROM && (!out || days > out.days)) out = { issue, days }
  }
  return out
}
