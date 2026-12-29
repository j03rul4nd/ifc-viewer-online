// ─── The words of whoever wrote at the same time ─────────────────────────────
// Of two titles, or two texts, written at once one is on the screen. The other is
// in the history of the thing from that same moment, with whose it is, and not
// only once somebody answers: until then it was only in the question of one browser.

import type { Event, Issue } from '../issues/model'
import { changeIssue, storedIssues } from '../issues/store'
import { loadPerson } from '../projects/gate'
import { after, type WorkEvent, type WorkItem } from '../work/model'
import { loadWork, saveWork } from '../work/store'
import type { Twice } from './twice'

export type Words = 'title' | 'text'
const ME = 'm1', flat = (s: string): string => s.replace(/\s+/g, ' ').trim()
const LETTER = /[\p{L}\p{N}]/u
/** They can still be read there. A very short word inside of another one is not that word. */
export function holds(now: string, words: string): boolean {
  const n = flat(now), w = flat(words); if (!w || n === w) return true
  if (w.length > 4) return n.includes(w)
  for (let k = n.indexOf(w); k >= 0; k = n.indexOf(w, k + 1)) if (!LETTER.test(n[k - 1] ?? ' ') && !LETTER.test(n[k + w.length] ?? ' ')) return true
  return false
}
export const isWords = (x: Pick<Twice, 'field'>): x is { field: Words } => x.field === 'title' || x.field === 'text'

/** `by`: who wrote what is there now. `of`: whose are the words that are not. `seen`: they know it, because they were asked. */
interface Gone { was: string; of: string; by: string; seen: boolean; /** Not said again if it is in the history from then on. */ since: string }
/** What of the two is not there, and what this person wrote first and has written over without answering. `now`: what is there. */
export function goneOf(x: Twice, now: string, me: string): Gone[] {
  const by = flat(now) === flat(x.theirs) && flat(x.mine) !== flat(x.theirs) ? x.by : me, out: Gone[] = []
  for (const [was, own, since] of [[x.theirs, false, x.at], [x.mine, true, x.at], [x.first ?? '', true, x.from ?? x.at]] as const) if (was.trim() && !holds(now, was) && !out.some((o) => flat(o.was) === flat(was))) out.push({ was, of: own ? me : x.by, by, seen: own, since })
  return out
}

interface Line { at: string; what: string; was?: string; of?: string; seen?: true }
/** Each one once. A line of this person that says the words and not whose they are gets the name. */
function lines<E extends Line>(had: readonly E[], updated: string, l: readonly Gone[], what: E['what'], mine: (e: E) => boolean, make: (x: Gone, at: string) => E): E[] {
  let out = [...had], last = had.reduce((m, e) => (e.at > m ? e.at : m), updated)
  for (const x of l) {
    const k = out.findIndex((e) => e.what === what && e.at >= x.since && e.was !== undefined && flat(e.was) === flat(x.was))
    if (k >= 0) { const e = out[k]; if (!e.of && x.of && mine(e)) out = out.map((y, n) => (n === k ? { ...y, of: x.of, ...(x.seen ? { seen: true as const } : {}) } : y)); continue }
    last = after(new Date().toISOString(), last); out.push(make(x, last))
  }
  return out
}
const more = (x: Gone): { was: string; of?: string; seen?: true } => ({ was: x.was, ...(x.of ? { of: x.of } : {}), ...(x.seen ? { seen: true as const } : {}) })
const newest = (l: readonly { at: string }[], updated: string): string => l.reduce((m, e) => (e.at > m ? e.at : m), updated)
export function linesInIssue(i: Issue, field: Words, l: readonly Gone[], me: string): Issue {
  const what = field === 'title' ? 'title' as const : 'description' as const, events = lines<Event>(i.events, i.updated, l, what, (e) => e.by === me && !e.file, (x, at) => ({ at, by: x.by, what, ...more(x) }))
  return events.length === i.events.length && events.every((e, k) => e === i.events[k]) ? i : { ...i, updated: newest(events, i.updated), events }
}
export function linesInWork(w: WorkItem, field: Words, l: readonly Gone[], me: string): WorkItem {
  const events = lines<WorkEvent>(w.events, w.updated, l, field, (e) => e.who === ME, (x, at) => ({ at, who: x.by === me ? ME : x.by, what: field, ...more(x) }))
  return events.length === w.events.length && events.every((e, k) => e === w.events[k]) ? w : { ...w, updated: newest(events, w.updated), events }
}

/** What is not there of what two wrote at once goes to what has happened, now. False: there is no room, and the question still has it. */
export async function keepGone(project: string, list: readonly Twice[]): Promise<boolean> {
  const me = loadPerson(); let ok = true
  for (const x of list) {
    if (!isWords(x)) continue
    const id = x.thing.slice(2), gone = (now: string): Gone[] => goneOf(x, now, me)
    if (x.thing[0] === 'i') { ok = await changeIssue(id, (i) => linesInIssue(i, x.field, gone(x.field === 'title' ? i.title : i.description), me)) && ok; continue }
    const l = loadWork() ?? [], next = l.map((w) => (w.projectId === project && w.created === id ? linesInWork(w, x.field, gone(x.field === 'title' ? w.title : w.body), me) : w))
    if (next.some((w, k) => w !== l[k])) ok = saveWork(next) && ok
  }
  return ok
}

/** One text of the two. What they share is there once: whole lines, whole sentences, and what was written before both. */
export function bothTexts(x: Pick<Twice, 'mine' | 'theirs' | 'base'>): string {
  const t = x.theirs.trim(), m = x.mine.trim()
  if (!t || holds(m, t)) return m; if (!m || holds(t, m)) return t
  const from = x.base?.trim(), goesOn = (s: string): boolean => !!from && s.startsWith(from) && (!LETTER.test(s[from.length] ?? ' ') || !LETTER.test(from[from.length - 1]))
  if (from && goesOn(t) && goesOn(m)) { const add = m.slice(from.length).replace(/^[\s,;:.]+/, ''); return add && !holds(t, add) ? `${t}\n\n${add}` : t }
  const said = new Set(pieces(t).map(flat)), left = m.split('\n').map((line) => { const p = pieces(line); return p.length && p.some((s) => said.has(flat(s))) ? p.filter((s) => !said.has(flat(s))).join('').trim() : line }).join('\n').replace(/\n{3,}/g, '\n\n').trim()
  return left ? `${t}\n\n${left}` : t
}
/** Sentences and lines, with what ends them: together they are the text. */
function pieces(s: string): string[] {
  const out: string[] = []; let from = 0
  for (const m of s.matchAll(/[.!?]+(?=\s|$)\s*|[。！？]+\s*|\n+/gu)) { const to = m.index! + m[0].length; out.push(s.slice(from, to)); from = to }
  return [...out, s.slice(from)].filter((x) => x.trim())
}

/** What the text said before both of them, when it is known and both went on from it. */
function baseOf(x: Twice, was: ReadonlyArray<string | undefined>): string | undefined {
  return was.flatMap((w) => (w?.trim() && x.mine.startsWith(w.trim()) && x.theirs.startsWith(w.trim()) ? [w.trim()] : [])).sort((a, b) => b.length - a.length)[0]
}
export async function withBase(list: readonly Twice[]): Promise<Twice[]> {
  if (!list.some((x) => x.field === 'text')) return [...list]
  const issues = await storedIssues() ?? [], work = loadWork() ?? []
  return list.map((x) => {
    if (x.field !== 'text') return x
    const id = x.thing.slice(2), was = x.thing[0] === 'i' ? issues.find((i) => i.guid === id)?.events.map((e) => (e.what === 'description' ? e.was : undefined)) : work.find((w) => w.created === id)?.events.map((e) => (e.what === 'text' ? e.was : undefined)), base = baseOf(x, was ?? [])
    return base ? { ...x, base } : x
  })
}

/** For the screen: words of two at once that are kept twice (each computer wrote its line, or they went away twice) are read once, in the last one and with whose they are. */
export function once<E extends Line>(l: readonly E[]): E[] {
  const key = (e: E): string => (e.was ? `${e.what}|${flat(e.was)}` : ''), of = new Map<string, string>(); for (const e of l) if (e.of && e.was) of.set(key(e), e.of)
  const said = new Set<string>()
  return [...l].reverse().flatMap((e) => { const k = key(e), whose = of.get(k); if (!whose) return [e]; if (said.has(k)) return []; said.add(k); return [e.of ? e : { ...e, of: whose }] }).reverse()
}
/** Words of this person that went away because two wrote at once, and that they have not been asked about: the last ones of a field. */
export function goneFrom<E extends Line>(l: readonly E[], what: E['what'], now: string, me: string): E | undefined {
  const e = l.filter((x) => x.what === what).pop(), name = (s: string): string => s.trim().toLowerCase(), first = name(me).split(/\s+/)[0]
  return e?.of && e.was && !e.seen && first && (name(e.of) === name(me) || name(e.of) === first) && !holds(now, e.was) ? e : undefined
}
