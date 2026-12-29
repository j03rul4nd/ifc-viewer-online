// ─── One list of work ────────────────────────────────────────────────────────
// Problems, tasks, questions and deliveries as one type of row
// (docs/ONE_WORK_LIST.md). It reads what the three stores already have and keeps
// nothing: what is written goes to the owner (./write). Pure.

import type { OwnSaid } from '../theirs/fields'
import { asideOf, isOpen as issueOpen, type Issue } from '../issues/model'
import { official, officialStreams } from '../projects/lines'
import { inStream, streamOf, type Delivery, type Project } from '../projects/model'
import { personKey } from '../round-send/person'
import { saidNow } from '../round-send/talk'
import { openThreads, type Message } from '../threads/model'
import { type Every, NO_PROJECT, type Extras, type Handover } from './extra'
import { canStart, holdOf, standOf, type Given } from './given'
import type { As, OnBar } from '../build-people/said'
import { cleanLabel, decision, isOpen as taskOpen, localDay, type WorkItem } from './model'

export type Kind = 'problem' | 'task' | 'question' | 'delivery'
export const KINDS: readonly Kind[] = ['problem', 'task', 'question', 'delivery']
export type Col = 'todo' | 'doing' | 'review' | 'done'
export const COLS: readonly Col[] = ['todo', 'doing', 'review', 'done']

/** How each browser calls its own person. */
export const ME = 'm1'

export interface Entry {
  /** The same in every computer. */
  key: string
  kind: Kind
  n: number | null
  title: string
  /** Who has it now: `ME` or a name. */
  who: string[]
  /** Who made it. */
  by: string
  col: Col
  due: string
  start: string
  hours: number
  projectId: string
  project: string
  labels: string[]
  high: boolean
  after: string[]
  /** It comes back: only of tasks and questions. */
  every?: Every
  /** Place on the board. */
  rank: number
  created: string
  updated: string
  /** When it was finished. '' while it is open. */
  ended: string
  /** The option it is of, by its chain, when that option does not count (`asideOf`): it is somebody's work, and in no number of the project. */
  aside?: string
  /** Conversations that nobody closed. */
  talk: number
  /** What was said of it so that it can be given, and who took it (./given). */
  given?: Given
  /** A note, a review or a stage of the job (../build-people/said). */
  as?: As
  /** Key of the stage it goes in. */
  in?: string
  /** Their step, inside of its column (../theirs/steps). */
  step?: string
  /** What was written in the fields of the company (../theirs/fields). */
  own?: OwnSaid
  /** Where in the days of the job it was put, and on what. */
  on?: OnBar
  of: { issue: Issue } | { work: WorkItem } | { delivery: Delivery; project: Project; handover: Handover | null; /** A later version of the same discipline, that is accepted: nobody has to do anything with this one. */ by?: Delivery }
}
const sameOn = (a: OnBar | undefined, b: OnBar | undefined): boolean => a === b || (!!a && !!b && JSON.stringify(a) === JSON.stringify(b))
/** The same thing, said the same way. Whatever changes it, changes when it was last touched. */
export const alike = (a: Entry, b: Entry): boolean => a === b || (a.key === b.key && a.updated === b.updated && a.title === b.title && a.col === b.col && a.due === b.due && a.start === b.start && a.hours === b.hours && a.every === b.every && a.rank === b.rank && a.talk === b.talk && a.high === b.high && a.n === b.n && a.by === b.by && a.ended === b.ended && a.as === b.as && a.in === b.in && a.step === b.step && (a.own === b.own || JSON.stringify(a.own) === JSON.stringify(b.own)) && sameOn(a.on, b.on) && a.projectId === b.projectId && a.project === b.project && a.aside === b.aside && a.who.join('|') === b.who.join('|') && a.labels.join('|') === b.labels.join('|') && a.after.join('|') === b.after.join('|') && (a.given === b.given || JSON.stringify(a.given) === JSON.stringify(b.given)))
export const issueIn = (e: Entry): Issue | null => ('issue' in e.of ? e.of.issue : null)
export const workIn = (e: Entry): WorkItem | null => ('work' in e.of ? e.of.work : null)
/** What is counted when somebody asks how a project is. A note asks nothing of anybody. */
export const counts = (e: Pick<Entry, 'aside' | 'as'>): boolean => !e.aside && e.as !== 'note'
export const deliveryIn = (e: Entry): { delivery: Delivery; project: Project; handover: Handover | null; by?: Delivery } | null => ('delivery' in e.of ? e.of : null)

export interface Reading { issues: readonly Issue[]; work: readonly WorkItem[]; projects: readonly Project[]; extras: Extras; /** The name of this person, or ''. */ me: string; /** Which model of its project a version is, in words: three "House v1" cannot be told apart. */ model?: (p: Project, d: Delivery) => string }

export const issueKeyOf = (i: Pick<Issue, 'guid'>): string => `i-${i.guid}`
export const deliveryKey = (id: string): string => `d-${id}`
/** Two tasks of the same instant are told apart by their title: the copy joins them that way too. */
const small = (s: string): string => { let h = 5381; for (let k = 0; k < s.length; k++) h = (Math.imul(h, 33) ^ s.charCodeAt(k)) >>> 0; return h.toString(36) }
export function workKeys(l: readonly WorkItem[]): Map<number, string> {
  const same = new Map<string, number>(), out = new Map<number, string>()
  for (const i of l) same.set(i.created, (same.get(i.created) ?? 0) + 1)
  for (const i of l) out.set(i.n, same.get(i.created)! > 1 ? `t-${i.created}-${small(i.title)}` : `t-${i.created}`)
  return out
}

const EPOCH = Date.UTC(2026, 0, 1) / 86_400_000
export const dayNumber = (d: string): number => Math.round(Date.parse(`${d}T00:00:00Z`) / 86_400_000)
export const dayAt = (n: number): string => new Date(n * 86_400_000).toISOString().slice(0, 10)
export const addDays = (d: string, n: number): string => dayAt(dayNumber(d) + n)
/** Where nobody has put it: by its day, what matters first, and then the newest. A card dropped between two others takes a number between theirs. */
const place = (due: string, high: boolean, created: string): number => {
  const at = Date.parse(created)
  return (due ? dayNumber(due) - EPOCH : 10_000) - (high ? 0.5 : 0) + 0.4 * (1 - (Number.isNaN(at) ? 0 : at) / 4e12)
}

/** Written by hand, "Marta" and "marta " are one person: the first spelling stays. */
function callers(me: string): (name: string) => string {
  const seen = new Map<string, string>(me ? [[personKey(me), ME]] : [])
  return (name) => { if (name === ME) return ME; const k = personKey(name), had = seen.get(k); if (had !== undefined) return had; const s = name.trim(); seen.set(k, s); return s }
}

export const issueMessages = (i: Issue): Message[] => i.comments.map((c) => ({ id: c.guid, by: c.by, at: c.at, text: c.text, ...(c.in ? { re: c.in } : {}), ...(c.does ? { does: c.does } : {}) }))
/** `name`: how the person of an event is called. */
export const workMessages = (i: WorkItem, name: (id: string, at: string) => string): Message[] => i.events.filter((e) => e.what === 'comment').map((e) => ({ id: e.id ?? `e-${e.at}`, by: name(e.who, e.at), at: e.at, text: e.body ?? '', ...(e.re ? { re: e.re } : {}), ...(e.does ? { does: e.does } : {}) }))
const talking = (l: Message[]): number => (l.length ? openThreads(l).length : 0)

export function issueCol(i: Issue, look = ''): Col {
  if (!issueOpen(i)) return 'done'
  const last = i.events.reduce((m, e) => (e.what === 'status' && e.at > m ? e.at : m), ''), said = saidNow(i), out = look[0] === '!' ? look.slice(1) : ''
  if ((said?.what === 'done' && said.at >= last && said.at > out) || (look && !out && look >= last)) return 'review'
  return i.status === 'in_progress' ? 'doing' : 'todo'
}
export const handoverCol = (h: Handover | null): Col => (!h || h.state === 'accepted' || h.state === 'closed' ? 'done' : h.state === 'ready' ? 'review' : 'doing')

/** Everything, in one list. A version of which nobody has said anything is there, finished, and `h` null. */
export function entriesOf(r: Reading): Entry[] {
  const call = callers(r.me), names = new Map(r.projects.map((p) => [p.id, p.name])), home = new Map(r.projects.map((p) => [p.id, p])), out: Entry[] = []
  const who = (l: readonly string[]): string[] => [...new Set(l.filter((x) => x.trim()).map(call))]
  const more = (key: string, due: string, high: boolean, created: string): Pick<Entry, 'start' | 'hours' | 'after' | 'rank' | 'every' | 'as' | 'in' | 'on' | 'given' | 'step' | 'own'> => { const x = r.extras.work.get(key), own = r.extras.own?.get(key); return { ...(own ? { own } : {}), start: x?.start ?? '', hours: x?.hours ?? 0, after: x?.after ?? [], ...(x?.every ? { every: x.every } : {}), ...(x?.as ? { as: x.as } : {}), ...(x?.in ? { in: x.in } : {}), ...(x?.step ? { step: x.step } : {}), ...(x?.on ? { on: x.on } : {}), ...(x?.given ? { given: x.given } : {}), rank: x?.rank ?? place(due, high, created) } }
  for (const i of r.issues) {
    const key = issueKeyOf(i), due = i.due ?? '', high = i.priority === 'high' || i.priority === 'critical', open = issueOpen(i), aside = asideOf(i, home.get(i.projectId ?? ''))
    out.push({
      key, kind: 'problem', n: i.n, title: i.title, who: who([i.assignee]), by: call(i.author), col: issueCol(i, r.extras.work.get(key)?.look), due, ...more(key, due, high, i.created),
      projectId: i.projectId ?? '', project: names.get(i.projectId ?? '') ?? '', labels: [...new Set((i.labels ?? []).map(cleanLabel).filter(Boolean))], high, created: i.created, updated: i.updated,
      ended: open ? '' : i.events.reduce((m, e) => (e.what === 'status' && e.at > m ? e.at : m), '') || i.updated, talk: talking(issueMessages(i)), of: { issue: i }, ...(aside ? { aside } : {}),
    })
  }
  const keys = workKeys(r.work)
  for (const i of r.work) {
    const key = keys.get(i.n)!, due = i.due ?? '', high = i.priority === 'high', projectId = i.projectId ?? i.links.find((l) => l.type === 'project')?.id ?? ''
    const waits = i.kind === 'review' ? (decision(i) === 'pending' ? i.reviewers.filter((v) => v.state === 'pending').map((v) => v.who) : [i.author]) : i.assignees
    out.push({
      key, kind: i.kind === 'review' ? 'delivery' : i.ask ? 'question' : 'task', n: i.n, title: i.title, who: who(waits), by: call(i.author), col: i.state === 'open' ? 'todo' : i.state, due, ...more(key, due, high, i.created),
      projectId, project: names.get(projectId) ?? '', labels: i.labels, high, created: i.created, updated: i.updated,
      ended: taskOpen(i) ? '' : i.events.reduce((m, e) => (e.what === 'state' && e.at > m ? e.at : m), '') || i.updated, talk: talking(workMessages(i, (x) => x)), of: { work: i },
    })
  }
  for (const p of r.projects) for (const d of official(p)) {
    const h = r.extras.handover.get(d.id) ?? null, key = deliveryKey(d.id), due = h?.due ?? '', next = h && handoverCol(h) !== 'done' ? inStream(p, streamOf(d)) : [], by = next.slice(next.indexOf(d) + 1).find((x) => r.extras.handover.get(x.id)?.state === 'accepted'), said = by && r.extras.handover.get(by.id)
    out.push({
      key, kind: 'delivery', n: null, title: [p.name, officialStreams(p).length > 1 && r.model?.(p, d), d.label].filter(Boolean).join(r.model ? ' · ' : ' '), who: !h || by ? [] : who(h.state === 'ready' ? (h.who.length ? h.who.filter((w) => !h.answers.some((a) => a.ok && personKey(a.who) === personKey(w))) : [h.by]) : [h.by]), by: call(h?.by ?? ''),
      col: by ? 'done' : handoverCol(h), due, ...more(key, due, false, d.at), projectId: p.id, project: p.name, labels: [], high: false, created: d.at, updated: h && h.at > d.at ? h.at : d.at, ended: said ? said.ended : h ? h.ended : d.at, talk: h ? talking(h.messages) : 0, of: { delivery: d, project: p, handover: h, ...(by ? { by } : {}) },
    })
  }
  return out
}
/** A version that nobody has made into a delivery: it is in the list only for who asks for deliveries. */
export const isBare = (e: Entry): boolean => 'delivery' in e.of && !e.of.handover
export const isOpen = (e: Entry): boolean => e.col !== 'done'
export const isLate = (e: Entry, today: string): boolean => isOpen(e) && !!e.due && e.due < today

// ── Filter ────────────────────────────────────────────────────────────────────

export interface Filter { mine: boolean; project: string; who: string; kind: Kind | ''; state: 'open' | 'done' | 'all'; late: boolean; label: string; find: string; /** Only what is of these models of the project (../bcf/pieces). Without it, of all of them. */ of?: string; /** What waits to be given, or to be looked at (./given). */ stand?: Wanted; /** A field of the company and what it has to say, `<field>:<value>` (../theirs/fields); `NONE`, nothing written. */ own?: string }
export type Wanted = '' | 'ready' | 'answer' | 'person' | 'handed'
const WANTED: readonly Wanted[] = ['ready', 'answer', 'person', 'handed']
export const NO_FILTER: Filter = { mine: false, project: '', who: '', kind: '', state: 'open', late: false, label: '', find: '' }
/** `own`: a field of the company and what it has to say, `<field>:<value>` (../theirs/fields). `NONE`: nothing written in it; `*`: anything. */
const ownIs = (e: Entry, own: string): boolean => { const k = own.indexOf(':'), v = e.own?.[own.slice(0, k)], want = own.slice(k + 1), none = v === undefined || v === null || v === ''; return want === NONE ? none : want === '*' ? !none : !none && (typeof v === 'boolean' ? (v ? 'yes' : 'no') : String(v)) === want }
/** For "nobody" and "no project" in the filters. */
export const NONE = '-'
const fold = (s: string): string => s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

export function filterEntries(l: readonly Entry[], f: Filter, today: string, name: (id: string) => string = (x) => x, /** What else can be looked for in it: its step and its own fields, in words. */ more?: (e: Entry) => string): Entry[] {
  const words = fold(f.find).split(/\s+/).filter(Boolean), who = f.who && f.who !== NONE && f.who !== ME ? personKey(f.who) : '', by = f.stand === 'ready' ? new Map(l.map((e) => [e.key, e])) : null
  return l.filter((e) => {
    if (f.kind && e.kind !== f.kind) return false
    if (f.project && (f.project === NONE ? !!e.projectId : e.projectId !== f.project)) return false
    if (f.state !== 'all' && (f.state === 'open') !== isOpen(e)) return false
    if (f.mine && !e.who.includes(ME)) return false
    if (f.who && (f.who === NONE ? e.who.length > 0 : f.who === ME ? !e.who.includes(ME) : !e.who.some((w) => personKey(w) === who))) return false
    if (f.late && !isLate(e, today)) return false
    if (f.stand && !(f.stand === 'ready' ? canStart(e, by!) : f.stand === 'handed' ? isOpen(e) && !!holdOf(e.given)?.handed : standOf(e) === f.stand && !holdOf(e.given))) return false
    if (f.label && !e.labels.includes(f.label)) return false
    if (f.own && !ownIs(e, f.own)) return false
    if (isBare(e) && f.kind !== 'delivery') return false
    if (!words.length) return true
    const hay = fold(`#${e.n ?? ''} ${e.title} ${e.project} ${e.labels.join(' ')} ${e.who.map(name).join(' ')}${more ? ` ${more(e)}` : ''}`)
    return words.every((w) => hay.includes(w) || !!issueIn(e)?.elements.some((x) => fold(x.g) === w))
  })
}

/** Of the address. What is not said stays out of it. */
export function toQuery(f: Filter): Record<string, string> {
  const out: Record<string, string> = {}
  if (f.mine) out.mine = '1'
  for (const k of ['project', 'who', 'kind', 'label', 'find'] as const) if (f[k]) out[k] = f[k]
  if (f.state !== 'open') out.state = f.state
  if (f.late) out.late = '1'
  if (f.of) out.of = f.of
  if (f.stand) out.stand = f.stand
  if (f.own) out.own = f.own
  return out
}
export function fromQuery(q: URLSearchParams): Filter {
  const kind = q.get('kind') as Kind, state = q.get('state'), stand = WANTED.find((x) => x === q.get('stand'))
  return { mine: q.get('mine') === '1', project: q.get('project') ?? '', who: q.get('who') ?? '', kind: KINDS.includes(kind) ? kind : '', state: state === 'done' || state === 'all' ? state : 'open', late: q.get('late') === '1', label: q.get('label') ?? '', find: q.get('find') ?? '', ...(q.get('of') ? { of: q.get('of')! } : {}), ...(stand ? { stand } : {}), ...(q.get('own') ? { own: q.get('own')! } : {}) }
}

// ── Order ─────────────────────────────────────────────────────────────────────

const text = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0)
/** Late first, then what matters more, then the nearest day, then the newest. */
export const byUrgency = (today: string) => (a: Entry, b: Entry): number =>
  Number(isLate(b, today)) - Number(isLate(a, today)) || (isLate(a, today) || !a.due || !b.due ? 0 : text(a.due, b.due)) || Number(b.high) - Number(a.high) || text(a.due || '9999', b.due || '9999') || text(b.created, a.created)

export type When = 'late' | 'today' | 'week' | 'later' | 'never' | 'notes' | 'aside' | 'done'
export const WHENS: readonly When[] = ['late', 'today', 'week', 'later', 'never', 'notes', 'aside', 'done']
/** Of an option that does not count, all together and after the others: the number of each group is of the project. */
export const whenOf = (e: Entry, today: string): When => (e.aside ? 'aside' : !isOpen(e) ? 'done' : e.as === 'note' ? 'notes' : !e.due ? 'never' : e.due < today ? 'late' : e.due === today ? 'today' : e.due <= addDays(today, 7) ? 'week' : 'later')
/** What is of today is first, and what has no day last. Empty ones are not there. */
export function byWhen(l: readonly Entry[], today: string): Array<{ when: When; list: Entry[] }> {
  const by = new Map<When, Entry[]>()
  for (const e of l) { const w = whenOf(e, today), a = by.get(w); if (a) a.push(e); else by.set(w, [e]) }
  const urgent = byUrgency(today)
  return WHENS.flatMap((when) => { const list = by.get(when); return list ? [{ when, list: list.sort(when === 'done' ? (a, b) => text(b.ended, a.ended) : urgent) }] : [] })
}

export function columns(l: readonly Entry[]): Record<Col, Entry[]> {
  const out: Record<Col, Entry[]> = { todo: [], doing: [], review: [], done: [] }
  // The board is of what is to be done: a note is in the list.
  for (const e of l) if (e.as !== 'note') out[e.col].push(e)
  for (const c of COLS) out[c].sort(c === 'done' ? (a, b) => text(b.ended, a.ended) : (a, b) => a.rank - b.rank)
  return out
}
/** The number of a card dropped before the one at `at` of a column that does not have it. */
export function rankAt(col: readonly Entry[], at: number): number {
  const a = col[at - 1]?.rank, b = col[at]?.rank
  return a === undefined ? (b ?? 0) - 1 : b === undefined ? a + 1 : (a + b) / 2
}

// ── Days ──────────────────────────────────────────────────────────────────────

export interface Bar { from: string; to: string }
export function barOf(e: Pick<Entry, 'start' | 'due'>): Bar | null {
  const to = e.due || e.start
  return to ? { from: e.start && e.start < to ? e.start : to, to } : null
}
/** What waits for it, and what waits for that. Each once, the nearest first. */
export function followers(l: readonly Entry[], key: string): Entry[] {
  const by = new Map<string, Entry[]>(), out: Entry[] = [], seen = new Set([key]), queue = [key]
  for (const e of l) for (const a of e.after) { const x = by.get(a); if (x) x.push(e); else by.set(a, [e]) }
  while (queue.length) for (const e of by.get(queue.shift()!) ?? []) if (!seen.has(e.key)) { seen.add(e.key); out.push(e); queue.push(e.key) }
  return out
}
/** Whether `key` may wait for `other`: not when `other` already waits for it. */
export const mayWait = (l: readonly Entry[], key: string, other: string): boolean => key !== other && !followers(l, key).some((e) => e.key === other)

const free = (day: string): boolean => [0, 6].includes((dayNumber(day) + 4) % 7)
/** The same days of work from another day on. Somebody who had put it on a Saturday or a Sunday works on them. */
export function laterBar(b: Bar, from: string): Bar {
  if (free(b.from) || free(b.to)) return { from, to: addDays(from, dayNumber(b.to) - dayNumber(b.from)) }
  let first = from, n = 0; while (free(first)) first = addDays(first, 1)
  for (let d = b.from; d < b.to; d = addDays(d, 1)) if (!free(d)) n++
  let to = first; while (n > 0) { to = addDays(to, 1); if (!free(to)) n-- }
  return { from: first, to }
}
/**
 * The days of the ones behind when one of them moves: each that would start
 * before what it waits for ends goes to the day after, as long as it was. What is
 * finished, or has no day, does not move. Weekends are jumped over; holidays are not known here.
 */
export function pushed(l: readonly Entry[], key: string, to: Bar, /** Somebody is saying their days now: they stay where they are put. */ said: ReadonlySet<string> = new Set()): Map<string, Bar> {
  const by = new Map(l.map((e) => [e.key, e])), now = new Map<string, Bar>([[key, to]]), out = new Map<string, Bar>()
  const bar = (k: string): Bar | null => now.get(k) ?? (by.has(k) ? barOf(by.get(k)!) : null)
  const behind = followers(l, key)
  // Twice over the list is not enough for a long chain in a bad order; as many times as there are links always is.
  for (let turn = 0, moved = true; moved && turn <= behind.length; turn++) {
    moved = false
    for (const e of behind) {
      const b = bar(e.key); if (!b || !isOpen(e) || said.has(e.key)) continue
      const end = e.after.reduce((m, a) => { const x = by.get(a), y = bar(a); return y && ((x && isOpen(x)) || a === key) && y.to > m ? y.to : m }, '')
      if (!end || b.from > end) continue
      const next = laterBar(b, addDays(end, 1))
      now.set(e.key, next); out.set(e.key, next); moved = true
    }
  }
  return out
}
/** What is late if this one is `days` late. */
export function lateIf(l: readonly Entry[], key: string, days: number): Array<{ entry: Entry; was: string; now: string }> {
  const e = l.find((x) => x.key === key), b = e && barOf(e)
  if (!b) return []
  const by = new Map(l.map((x) => [x.key, x]))
  return [...pushed(l, key, { from: b.from, to: addDays(b.to, days) })].map(([k, x]) => ({ entry: by.get(k)!, was: barOf(by.get(k)!)!.to, now: x.to })).sort((a, b2) => text(a.now, b2.now))
}
export const today = (now = new Date()): string => localDay(now)
export const extrasProject = (e: Pick<Entry, 'projectId'>): string => e.projectId || NO_PROJECT

// ── Who has done this before ──────────────────────────────────────────────────

/** Less than this is chance. */
export const CASES = 3
/** The ones who finished at least three about the same: the same check, or one of its labels. By name, and never "the best". */
export function whoKnows(l: readonly Entry[], about: { rule?: string; labels?: readonly string[] }): Array<{ who: string; n: number; list: string[] }> {
  if (!about.rule && !about.labels?.length) return []
  const by = new Map<string, string[]>()
  for (const e of l) {
    if (isOpen(e) || isBare(e)) continue
    const i = issueIn(e)
    if (!((about.rule && i?.origin?.rule === about.rule) || about.labels?.some((x) => e.labels.includes(x)))) continue
    for (const w of e.who) { const a = by.get(w); if (a) a.push(e.key); else by.set(w, [e.key]) }
  }
  return [...by].filter(([, k]) => k.length >= CASES).map(([who, list]) => ({ who, n: list.length, list })).sort((a, b) => text(a.who, b.who))
}

/** What it waits for and is still not finished the day it begins: the one that ends last. Somebody can put it there, and it is said. */
export function tooSoon(by: ReadonlyMap<string, Entry>, e: Entry, bar: Bar | null = barOf(e)): Entry | null {
  if (!bar || !isOpen(e)) return null
  const end = (x: Entry): string => barOf(x)?.to ?? ''
  return e.after.flatMap((k) => by.get(k) ?? []).filter((x) => isOpen(x) && end(x) >= bar.from).sort((x, y) => end(y).localeCompare(end(x)))[0] ?? null
}
