// What this team usually does, counted from the list of work. Pure, and nothing
// leaves the browser. It is counting: with less than three cases there is
// nothing to say, and what is said goes with how many times.

import { localDayOf } from '../../site/local-date'
import type { Every } from '../work/extra'
import { addDays, CASES, dayNumber, isBare, isOpen, type Entry, type Kind } from '../work/work-all'

export interface Hint<T> { value: T; /** So many of the last `of` were exactly this. */ n: number; /** All the ones that were looked at: also the ones that say nothing of it. */ of: number }
export interface Like { projectId?: string; kind?: Kind; title?: string; labels?: readonly string[] }
const LAST = 8, WEEKS = 26
/** The work of the example is nobody's custom: it is only counted while writing in it. */
export const notExample = (l: readonly Entry[], projects: ReadonlyArray<{ id: string; example?: true }>, at: string): readonly Entry[] => { const ex = new Set(projects.filter((p) => p.example && p.id !== at).map((p) => p.id)); return ex.size ? l.filter((e) => !ex.has(e.projectId)) : l }
/** The only project there is takes what is written, but not the example: what is in it goes away with it. */
export const onlyProject = (projects: ReadonlyArray<{ id: string; example?: true }>): string => (projects.length === 1 && !projects[0].example ? projects[0].id : '')

const fold = (s: string): string => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase()
/** The words that say what it is, without the ones that change every time: "Minutes 12/3" and "Minutes 19/3" are one thing. */
export const gist = (s: string): string => fold(s).split(/[^\p{L}\p{N}]+/u).filter((w) => w && !/\d/.test(w)).join(' ')
const newest = (a: Entry, b: Entry): number => (a.created < b.created ? 1 : a.created > b.created ? -1 : 0)

/** The last ones that were like it: the same thing said the same way if there are enough; else of its project and kind. */
export function likeIt(l: readonly Entry[], w: Like, today: string): Entry[] {
  const from = addDays(today, -7 * WEEKS), all = l.filter((e) => !isBare(e) && e.created.slice(0, 10) >= from).sort(newest), g = w.title ? gist(w.title) : ''
  const same = g ? all.filter((e) => gist(e.title) === g) : []
  if (same.length >= CASES) return same.slice(0, LAST)
  const near = all.filter((e) => (!w.kind || e.kind === w.kind) && (!w.projectId || e.projectId === w.projectId)), tagged = w.labels?.length ? near.filter((e) => e.labels.some((x) => w.labels!.includes(x))) : []
  return (tagged.length >= CASES ? tagged : near).slice(0, LAST)
}
const most = <T>(l: readonly T[], of: number, limit: number): Array<Hint<T>> => { const by = new Map<T, number>(); for (const x of l) by.set(x, (by.get(x) ?? 0) + 1); return [...by].filter(([, n]) => n >= CASES).sort((a, b) => b[1] - a[1]).slice(0, limit).map(([value, n]) => ({ value, n, of })) }

/** Who usually has these. */
export function whoUsually(l: readonly Entry[], w: Like, today: string, limit = 2): Array<Hint<string>> { const some = likeIt(l, w, today); return most(some.flatMap((e) => [...new Set(e.who)]), some.length, limit) }
/** Where this same thing is usually written: by its words only, since a project is what the rest is counted in. */
export function projectUsually(l: readonly Entry[], title: string, today: string): Hint<string> | null { const g = gist(title), some = g ? likeIt(l, { title }, today).filter((e) => gist(e.title) === g) : []; return most(some.flatMap((e) => (e.projectId ? [e.projectId] : [])), some.length, 1)[0] ?? null }
/** In how many days these are usually wanted: only when most of them were wanted in exactly as many. One that falls on a week-end when those did not is not the same any more, and nothing is said. */
export function dayUsually(l: readonly Entry[], w: Like, today: string): (Hint<string> & { days: number }) | null {
  const like = likeIt(l, w, today), some = like.filter((e) => e.due && dayNumber(e.due) - dayNumber(localDayOf(e.created)) >= 0), by = most(some.map((e) => dayNumber(e.due) - dayNumber(localDayOf(e.created))), like.length, 1)[0]
  if (!by || by.value > 90 || by.n * 2 <= like.length) return null
  const value = addDays(today, by.value), free = (d: string): boolean => [0, 6].includes((dayNumber(d) + 4) % 7)
  if (free(value) && !some.some((e) => free(e.due) && dayNumber(e.due) - dayNumber(localDayOf(e.created)) === by.value)) return null
  return { value, n: by.n, of: by.of, days: by.value }
}
/** What the ones like it took: the middle one, and from how little to how much. That they were all alike is not said unless they were. */
export function hoursUsually(l: readonly Entry[], w: Like, today: string): (Hint<number> & { low: number; high: number }) | null { const h = likeIt(l, w, today).flatMap((e) => (e.hours > 0 ? [e.hours] : [])).sort((a, b) => a - b); return h.length < CASES ? null : { value: h[Math.floor((h.length - 1) / 2)], n: h.length, of: h.length, low: h[0], high: h[h.length - 1] } }
export function labelsUsually(l: readonly Entry[], w: Like, today: string, limit = 3): Array<Hint<string>> { const some = likeIt(l, w, today); return most(some.flatMap((e) => e.labels), some.length, limit + (w.labels?.length ?? 0)).filter((x) => !w.labels?.includes(x.value)).slice(0, limit) }

// ── Again ─────────────────────────────────────────────────────────────────────

export type { Every }
export interface Again { title: string; every: Every; times: number; who: string[]; projectId: string; labels: string[]; hours: number; due: string }
const everyOf = (days: number): Every | null => (days <= 1.5 ? 'day' : days >= 6 && days <= 8 ? 'week' : days >= 13 && days <= 16 ? '2weeks' : days >= 26 && days <= 33 ? 'month' : null)
/** What was written three times or more, with the same time between them, and whose turn has come. */
export function again(l: readonly Entry[], today: string, limit = 3): Again[] {
  const by = new Map<string, Entry[]>()
  for (const e of l) { if (e.kind !== 'task' && e.kind !== 'question') continue; const g = gist(e.title); if (!g) continue; const k = `${e.projectId}|${g}`; by.set(k, [...(by.get(k) ?? []), e]) }
  const out: Array<Again & { at: number }> = []
  for (const some of by.values()) {
    const s = [...some].sort(newest).slice(0, LAST), days = [...new Set(s.map((e) => dayNumber(e.created.slice(0, 10))))]; if (days.length < CASES) continue
    const gaps = days.slice(0, -1).map((d, k) => d - days[k + 1]).sort((a, b) => a - b), every = everyOf(gaps[Math.floor((gaps.length - 1) / 2)]); if (!every) continue
    const since = dayNumber(today) - days[0], wait = every === 'day' ? 1 : every === 'week' ? 5 : 24
    // Its turn has not come, it was left long ago, or the last one is still to be done.
    if (since < wait || since > (every === 'day' ? 4 : every === 'week' ? 21 : 70) || isOpen(s[0])) continue
    const e = s[0], lead = e.due ? Math.max(0, dayNumber(e.due) - days[0]) : 0
    // The number or the date of the last one is not the one of this one.
    out.push({ title: e.title.split(/\s+/).filter((w) => !/\d/.test(w)).join(' '), every, times: some.length, who: e.who, projectId: e.projectId, labels: e.labels, hours: e.hours, due: e.due ? addDays(today, lead) : '', at: days[0] })
  }
  return out.sort((a, b) => b.times - a.times || b.at - a.at).slice(0, limit).map(({ at: _, ...x }) => x)
}

/** What was written before and begins the same: to take it instead of writing it. */
export function begun(l: readonly Entry[], text: string, limit = 3): string[] {
  const t = fold(text.trim()); if (t.length < 3) return []
  const seen = new Map<string, { title: string; n: number }>()
  for (const e of [...l].sort(newest)) { if (e.kind === 'delivery') continue; const f = fold(e.title); if (!f.startsWith(t) || f === t) continue; const had = seen.get(f); if (had) had.n++; else seen.set(f, { title: e.title, n: 1 }) }
  return [...seen.values()].sort((a, b) => b.n - a.n).slice(0, limit).map((x) => x.title)
}
