// ─── Workspace issues ────────────────────────────────────────────────────────
// What is wrong in a model, who has it and until when. An issue is a BCF topic
// with a number and a history, so it comes from and goes to any BCF tool. One
// made from a failing rule remembers which elements failed: the next delivery
// then says by itself whether they are fixed.

import type { Round } from '../round/types'
import type { BcfTopic, BcfViewpoint } from '../../../types'
import type { Said } from '../decide/types'
import type { Lost } from '../round-affected/types'
import { homeOf, placedLast, readHome, sameHome, type Home } from '../share/home'
import { issueValues, type Agreed, type Kept } from '../share/twice'
import { renamed, streamsOf } from '../round-clash/pairs'
import { isOption, lineOf, officialOf } from '../projects/lines'
import { spoken } from '../threads/model'
import { priorityOfWord, statusOfWord, theirsOf, type Theirs } from '../bcf/words'
import { guidOf, toldAsComments } from './told'
import { emptyProperty, failCount, issueKey, latestIn, ownName, streamOf, type Delivery, type Project, type StoredIssue } from '../projects/model'

export type Status = 'open' | 'in_progress' | 'resolved' | 'closed'
export type Priority = 'low' | 'normal' | 'high' | 'critical'
export const STATUSES: readonly Status[] = ['open', 'in_progress', 'resolved', 'closed']
export const PRIORITIES: readonly Priority[] = ['low', 'normal', 'high', 'critical']

/** An element it is about: name and class when we know them, the GlobalId always. */
export interface Element { g: string; n?: string; c?: string; /** The model it is of (its chain), when somebody or a file said it. Without it, the one that has it. */ m?: string }
export interface Comment { guid: string; at: string; by: string; text: string; viewpointGuid?: string; /** Its text was changed in another program: when, and by whom if the file said it. */ edited?: string; editedBy?: string; /** Somebody else changed it there. `text` is still what `by` wrote. */ changed?: { at: string; by: string; text: string }; /** Somebody else changed it there (`of`: when), and `by` left it here as it was. */ stays?: { of: string; at: string; by: string }; /** The answer (Said.id) it replies to: it goes in the next message to who said it. The others stay here. */ re?: string; /** In a conversation (../threads/model): the first comment of it, and what it does to it. */ in?: string; does?: 'resolve' | 'reopen' | 'edit' | 'withdraw' }
export interface Event {
  at: string; by: string; what: 'created' | 'imported' | 'status' | 'assignee' | 'due' | 'priority' | 'title' | 'description'; to?: string
  /** Of a title or a description that a file or a person wrote over: the words that were here. */
  was?: string
  /** Two wrote it at once and one stayed: of whom are the words that did not. */
  of?: string
  /** Whoever they are of knows it already: they were asked, here. */
  seen?: true
  /** The file that brought it. `by` is who the file names, or '' when it names nobody: never who opened it here. */
  file?: string
  /** Of a file that came with other fields: who changed them there, or '' when it does not say it. */
  who?: string
  /** Decided from the round of a delivery: only these are opened again without asking. */
  via?: 'round'
}
/** The failing rule it was made from. `keys` tell apart problems of the file itself, which have no GlobalId. */
export interface Origin { deliveryId: string; label: string; rule: string; checkKey: string; keys?: string[]; /** `elements` are all the ones with those empty fields, and not an example of each. */ all?: true; /** Discipline of that delivery, in a project with several. */ stream?: string }

/**
 * The clashes it was made from. Not a rule: only another search says whether they
 * are still there (round-clash/follow). `pairs`: "discipline|element~discipline|element".
 */
export interface ClashOrigin { cause: string; pairs: string[]; /** The delivery of each discipline that was crossed. Absent in the ones made before it was kept. */ versions?: Record<string, string>; /** The disciplines that were moved to their place before crossing them, and where. */ placed?: Record<string, string>; /** Where the first pair crosses, metres, IFC axes, in those versions. Absent in the ones made before it was kept. */ at?: [number, number, number] }

export interface Issue {
  guid: string
  n: number
  title: string
  description: string
  status: Status
  priority: Priority
  assignee: string
  author: string
  /** ISO date and time. */
  created: string
  updated: string
  /** A day, yyyy-mm-dd. */
  due: string | null
  projectId?: string
  elements: Element[]
  /** Cameras in the file's real coordinates, scene axes. Their pictures are kept apart (store). */
  viewpoints: BcfViewpoint[]
  comments: Comment[]
  events: Event[]
  origin?: Origin
  clash?: ClashOrigin
  /** It is not about a crossing: what each element had with one that changed, and does not have any more. The search of a later version says if it is there again. */
  lost?: Lost[]
  /** What the person who has it answered (La Ronda). It changes no status by itself. */
  said?: Said[]
  /** The title as the app gave it. While it is still the title, no person has typed it. */
  auto?: string
  /** When somebody last wrote each of these: the history has no line for them, and two copies are joined by it. */
  wrote?: { title?: string; description?: string; labels?: string }
  /** Since when it is in its project, and who put it there (../share/home). Absent in the ones that nobody moved since 28 December 2026. */
  home?: Home
  type?: string
  labels?: string[]
  /** The words of the file for its status and its priority, when they are not ours. They count while ours is still the one they were taken for. */
  theirs?: Theirs
  /** The model it is about (its chain of versions), when no rule and no clash says it: something built that a version changed. It only counts it there; no version says that it is solved. */
  model?: string
  /** The models it is about, said by hand, when it has no elements that say it. */
  models?: string[]
  /** The photo of the site it was made from. Its picture, as it was sent, is the view `view`. */
  site?: SiteSpot
}
/** `walk` and `to`: in a walk of panoramas, which one and where it looked, in degrees of the project. */
export interface SiteSpot { proof: string; view?: string; walk?: string; to?: number }

export const MAX_ISSUES = 5000
const MAX_LOST = 2000
/** Of the open issues of a project, what was lost. */
export const lostIn = (issues: readonly Issue[], projectId: string): Lost[] => issues.flatMap((i) => (i.projectId === projectId && isOpen(i) ? i.lost ?? [] : []))

const clean = (s: string, max: number): string => s.trim().replace(/\s+/g, ' ').slice(0, max)
const text = (s: string, max: number): string => s.trim().slice(0, max)
export const isOpen = (i: Issue): boolean => i.status === 'open' || i.status === 'in_progress'
export const isOverdue = (i: Issue, today: string): boolean => isOpen(i) && !!i.due && i.due < today
/** The day where the person is, not in Greenwich. */
export const localDay = (d = new Date()): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export interface Draft {
  title: string; description?: string; priority?: Priority; assignee?: string; due?: string | null
  projectId?: string; elements?: Element[]; origin?: Origin; clash?: ClashOrigin; lost?: Lost[]; type?: string; model?: string; models?: string[]; site?: SiteSpot
  /** The title is a sentence of the app. */
  auto?: true
}

export function newIssue(d: Draft, n: number, by: string, at = new Date().toISOString()): Issue | null {
  const title = clean(d.title, 200)
  if (!title) return null
  return {
    guid: crypto.randomUUID(), n, title, description: text(d.description ?? '', 5000), status: 'open', priority: d.priority ?? 'normal',
    assignee: clean(d.assignee ?? '', 120), author: clean(by, 120), created: at, updated: at, due: d.due || null,
    ...(d.projectId ? { projectId: d.projectId } : {}), elements: d.elements ?? [], viewpoints: [], comments: [],
    events: [{ at, by, what: 'created' }], ...(d.origin ? { origin: d.origin } : {}), ...(d.clash ? { clash: d.clash } : {}), ...(d.lost?.length ? { lost: d.lost.slice(0, MAX_LOST) } : {}), ...(d.type ? { type: d.type } : {}), ...(d.models?.length ? { models: d.models } : {}), ...(d.model !== undefined ? { model: d.model } : {}), ...(d.auto ? { auto: title } : {}), ...(d.site ? { site: d.site } : {}),
  }
}

export interface Patch { title?: string; description?: string; status?: Status; priority?: Priority; assignee?: string; due?: string | null; projectId?: string; /** The text that goes away is of this person, who wrote at the same time: it is always kept, and they are told. */ over?: string }
/** Who goes on writing the same text does not leave a line each time that they stop. */
export const SAME_TEXT_MS = 6e5

/** Applies what really changes, and writes it in the history. The same issue back when nothing does. */
export function patchIssue(i: Issue, p: Patch, by: string, at = new Date().toISOString(), via?: Event['via']): Issue {
  const next: Issue = { ...i }
  const events: Event[] = []
  if (p.title !== undefined) next.title = clean(p.title, 200) || i.title
  if (p.description !== undefined) next.description = text(p.description, 5000)
  if (p.projectId !== undefined) { if (p.projectId) next.projectId = p.projectId; else delete next.projectId; if ((next.projectId ?? '') !== (i.projectId ?? '')) next.home = homeOf(i, at, by) }
  if (p.status && p.status !== i.status) { next.status = p.status; events.push({ at, by, what: 'status', to: p.status, ...(via ? { via } : {}) }) }
  if (p.priority && p.priority !== i.priority) { next.priority = p.priority; events.push({ at, by, what: 'priority', to: p.priority }) }
  if (p.assignee !== undefined && clean(p.assignee, 120) !== i.assignee) { next.assignee = clean(p.assignee, 120); events.push({ at, by, what: 'assignee', to: next.assignee }) }
  if (p.due !== undefined && (p.due || null) !== i.due) { next.due = p.due || null; events.push({ at, by, what: 'due', to: next.due ?? '' }) }
  for (const k of ['title', 'description'] as const) if (next[k] !== i[k]) {
    next.wrote = { ...next.wrote, [k]: at }
    const last = i.events.filter((e) => e.what === k).pop()
    if (p.over || !last || last.file || last.by !== by || Date.parse(at) - Date.parse(last.at) > SAME_TEXT_MS) events.push({ at, by, what: k, ...(i[k] ? { was: i[k] } : {}), ...(p.over?.trim() && i[k] ? { of: p.over } : {}) })
  }
  if (!events.length && next.title === i.title && next.description === i.description && next.projectId === i.projectId) return i
  return { ...next, updated: at, events: [...i.events, ...events] }
}

/** The words that a file wrote over, back in their place; the ones of the file stay in the history in their turn. */
export function putBack(i: Issue, e: Event, by: string, at = new Date().toISOString()): Issue {
  if ((e.what !== 'title' && e.what !== 'description') || e.was === undefined) return i
  const next = patchIssue(i, { [e.what]: e.was }, by, at)
  return next === i || next.events.length > i.events.length ? next : { ...next, events: [...next.events, { at, by, what: e.what, was: i[e.what] }] }
}

export function addComment(i: Issue, body: string, by: string, at = new Date().toISOString(), viewpointGuid?: string, re?: string): Issue {
  const t = text(body, 5000)
  return t ? { ...i, updated: at, comments: [...i.comments, { guid: crypto.randomUUID(), at, by, text: t, ...(viewpointGuid ? { viewpointGuid } : {}), ...(re ? { re } : {}) }] } : i
}

/** A saved view, and the element that was selected when it was taken. */
export function addView(i: Issue, vp: BcfViewpoint, picked?: Element, at = new Date().toISOString()): Issue {
  const { snapshotBase64: _, ...kept } = vp
  const elements = picked && !i.elements.some((e) => e.g === picked.g) ? [...i.elements, picked] : i.elements
  return { ...i, updated: at, elements, viewpoints: [...i.viewpoints, kept] }
}
export const removeView = (i: Issue, guid: string, at = new Date().toISOString()): Issue => ({ ...i, updated: at, viewpoints: i.viewpoints.filter((v) => v.guid !== guid) })

// ── From a delivery ───────────────────────────────────────────────────────────

/** What an issue about one failing rule of a delivery is made of. */
export function fromRule(p: Project, d: Delivery, rule: string, stored: readonly StoredIssue[]): Required<Pick<Draft, 'projectId' | 'elements' | 'origin' | 'priority'>> {
  const mine = stored.filter((i) => i.r === rule), seen = new Map<string, Element>()
  for (const i of mine) if (i.g && !seen.has(i.g)) seen.set(i.g, { g: i.g, c: i.c, ...(ownName(i) ? { n: i.n } : {}) })
  const keys = [...new Set(mine.filter((i) => !i.g || emptyProperty(i)).map(issueKey))]
  return {
    projectId: p.id, elements: [...seen.values()], priority: mine.some((i) => i.s === 'error') ? 'high' : 'normal',
    origin: { deliveryId: d.id, label: d.label, rule, checkKey: d.checkKey, ...(keys.length ? { keys } : {}), ...(d.stream ? { stream: d.stream } : {}) },
  }
}

/** The issue still open about this rule in this project, so nobody opens it twice. With the version that is looked at, only the one of its own discipline: what plumbing has open says nothing of architecture. */
export const openFor = (list: readonly Issue[], projectId: string, rule: string, of?: { p: Project; d: Pick<Delivery, 'stream'> }): Issue | undefined =>
  list.find((i) => i.projectId === projectId && i.origin?.rule === rule && i.status !== 'closed' && (!of || originStream(i.origin, of.p) === streamOf(of.d)))

/** The chain of versions an issue follows. Kept in the issue, because its delivery can be deleted. */
export function originStream(o: Origin, p: Project | undefined): string {
  const d = o.stream ? undefined : p?.deliveries.find((x) => x.id === o.deliveryId), own = o.stream ?? (d ? streamOf(d) : '')
  return p ? nowIn(p, own) : own
}
/** An option that was chosen goes on as a version: what was made on it goes on there, while that version is, or while another one came after it. */
const nowIn = (p: Project, stream: string): string => {
  const end = isOption(stream) ? lineOf(p, stream)?.end : undefined; if (end?.what !== 'chosen') return stream
  const of = officialOf(stream); return p.deliveries.some((d) => d.id === end.as || (streamOf(d) === of && d.at > end.at)) ? of : stream
}
/** The issue as the project calls its disciplines today. Only to read it: what is kept is not touched. */
export function ofToday(i: Issue, p: Project): Issue {
  const from = p.lines?.length ? streamsOf(pairsIn(i) ?? []).filter((s) => nowIn(p, s) !== s) : []
  return from.reduce((x, s) => {
    const to = officialOf(s), pair = (y: string): string => renamed(y, s, to), keys = (r: Record<string, string>): Record<string, string> => Object.fromEntries(Object.entries(r).map(([k, v]) => [k === s ? to : k, v])), c = x.clash
    return { ...x, ...(c ? { clash: { ...c, pairs: c.pairs.map(pair), ...(c.versions ? { versions: keys(c.versions) } : {}), ...(c.placed ? { placed: keys(c.placed) } : {}) } } : {}), ...(x.lost ? { lost: x.lost.map((l) => ({ ...l, pair: pair(l.pair) })) } : {}) }
  }, i)
}

export type Check =
  | { state: 'fixed' | 'still'; label: string; left: number; of: number; /** Of the ones that do not fail, those that nobody can say were put right: the check does not look at them any more, or they were not recognised. */ unsure?: number }
  /** The delivery was checked against something else, or its elements are not on this device: we do not know. */
  | { state: 'other-check' | 'unknown'; label: string }
  /** None fails because they are not in the model any more: that is not fixed. */
  | { state: 'gone'; label: string; /** The others are fixed: of how many, and how many are not there. */ rest?: { gone: number; of: number } }

/** Nothing of it fails, and part of it was deleted: that is known, and a person decides. */
const mixOf = (q: { left: number; gone: number; unknown: number; of: number }, label: string): Check =>
  !q.gone ? { state: 'unknown', label } : q.gone === q.of ? { state: 'gone', label } : q.left || q.unknown ? { state: 'unknown', label } : { state: 'gone', label, rest: { gone: q.gone, of: q.of } }

/** The version that has the last word about it: the newest of its own discipline, and never of another one. */
export const lastWord = (i: Pick<Issue, 'origin'>, p: Project | undefined): Delivery | undefined => (i.origin && p ? latestIn(p, originStream(i.origin, p)) : undefined)

/**
 * What the newest delivery says about an issue made from a rule. Null when
 * there is nothing newer to look at. Never says "fixed" on a partial list.
 * `round`: the comparison of that version, or null when it has none; not given = La Ronda is off.
 */
export function checkAgainst(i: Issue, p: Project | undefined, stored: readonly StoredIssue[] | null, round?: Round | null): Check | null {
  if (round === undefined) return byIds(i, p, stored)
  // With La Ronda on. The list of problems alone cannot tell a fixed element from one that was deleted, that got
  // another identifier or that is of another building: only the comparison of the two versions can.
  const d = lastWord(i, p), r = round && round.id === d?.id ? round : null, ids = r?.renamed, now = (g: string): string => ids?.[g] ?? g
  const says = byIds(ids ? { ...i, elements: i.elements.map((e) => ({ ...e, g: now(e.g) })) } : i, p, stored)
  if (says?.state === 'other-check' && d && r) { const on = stillAsked(i, r); return on ? { state: 'still', label: d.label, ...on } : says }
  if (!says || !d || says.state === 'other-check') return says
  const label = d.label, q = r?.proposals.find((x) => x.guid === i.guid && !x.clash)
  if (q) return q.suggest === 'resolve' ? { state: 'fixed', label, left: 0, of: q.of } : q.suggest === 'reopen' ? { state: 'still', label, left: q.left, of: q.of } : mixOf(q, label)
  if (r && i.origin?.all) {
    const keys = new Set(i.origin.keys), lines = r.items.filter((x) => x.rule === i.origin!.rule && !x.old && (x.state === 'new' || x.state === 'same' || x.state === 'unknown') && keys.has(`${x.rule}|${emptyProperty(x)}`))
    if (lines.length && lines.every((x) => x.ids)) {
      const has = new Set(lines.flatMap((x) => x.ids!)), left = i.elements.filter((e) => has.has(now(e.g))).length
      return left ? { state: 'still', label, left, of: i.elements.length } : { state: 'unknown', label }
    }
  }
  const unsure = says.state === 'still' ? r?.doubts?.[i.guid] : undefined
  return says.state === 'fixed' ? { state: 'unknown', label } : unsure ? { ...says, unsure } as Check : says
}
/**
 * Checked with other rules, and yet some of it is known: the version before was checked again with the rules of now,
 * and what is asked for the same in both and fails in both is still there. Only that: that something is fixed is never said from here.
 */
export function stillAsked(i: Issue, r: Round): { left: number; of: number } | null {
  const alike = !!i.origin && r.checkKey === i.origin.checkKey
  if (!i.origin || !(alike || r.rules?.key === i.origin.checkKey) || !i.elements.length) return null
  const has = new Set(r.items.flatMap((x) => (x.rule === i.origin!.rule && (x.state === 'same' || (alike && x.state === 'new')) ? [...(x.el ? [x.el.g] : []), ...(x.ids ?? [])] : []))), left = i.elements.filter((e) => has.has(r.renamed?.[e.g] ?? e.g)).length
  return left ? { left, of: i.elements.length } : null
}
function byIds(i: Issue, p: Project | undefined, stored: readonly StoredIssue[] | null): Check | null {
  const o = i.origin, d = lastWord(i, p)
  if (!o || !d || d.id === o.deliveryId) return null
  const label = d.label
  if (d.checkKey !== o.checkKey) return { state: 'other-check', label }
  const of = i.elements.length + (o.keys?.length ?? 0)
  const count = failCount(d, o.rule)
  if (count === null) return { state: 'unknown', label }
  if (!count) return { state: 'fixed', label, left: 0, of }
  // Made without its elements: the rule still fails, and where it did before is not known.
  if (!stored || !of) return { state: 'unknown', label }
  const now = stored.filter((x) => x.r === o.rule)
  if (now.length < count) return { state: 'unknown', label }
  const guids = new Set(now.flatMap((x) => x.g ?? [])), keys = new Set(now.map(issueKey))
  if (now.some(emptyProperty)) {
    // The elements are only examples: the properties decide. An issue from before they were kept cannot be called fixed.
    const had = o.keys ?? [], left = had.filter((k) => keys.has(k)).length
    // The check lists the most common ones and sums up the rest: not listed is not fixed then.
    if (had.length && !left && !now.every(emptyProperty)) return { state: 'unknown', label }
    if (had.length) return { state: left ? 'still' : 'fixed', label, left, of: had.length }
    const seen = i.elements.filter((e) => guids.has(e.g)).length
    return seen ? { state: 'still', label, left: seen, of } : { state: 'unknown', label }
  }
  const left = i.elements.filter((e) => guids.has(e.g)).length + (o.keys ?? []).filter((k) => keys.has(k)).length
  return { state: left ? 'still' : 'fixed', label, left, of }
}

/** What an issue follows from one element to another: its clashes, or what was lost. Only a search speaks of them. */
export const pairsIn = (i: Pick<Issue, 'clash' | 'lost'>): string[] | null => i.clash?.pairs ?? (i.lost?.length ? i.lost.map((l) => l.pair) : null)
/** The chains it is about, as they are called today: also when none of their versions is here any more. */
export function chainsOf(i: Pick<Issue, 'origin' | 'clash' | 'lost' | 'model'>, p: Project): string[] {
  const pairs = pairsIn(i)
  return i.origin ? [originStream(i.origin, p)] : pairs ? [...new Set(streamsOf(pairs).map((s) => nowIn(p, s)))] : typeof i.model === 'string' ? [nowIn(p, i.model)] : []
}
/**
 * The option an issue is of, when that option does not count: being studied, or put away. THE rule, and the only one:
 * such an issue is in no number of the project. It is told apart, with the name of its option.
 */
export const asideOf = (i: Pick<Issue, 'origin' | 'clash' | 'lost' | 'model'>, p: Project | undefined): string | null => (p ? chainsOf(i, p).find(isOption) ?? null : null)
/** The issues that count in their project, and the ones of an option that does not. */
export function countedIn<T extends Pick<Issue, 'origin' | 'clash' | 'lost' | 'model' | 'projectId'>>(issues: readonly T[], projects: readonly Project[]): { ours: T[]; aside: T[] } {
  const by = new Map(projects.map((p) => [p.id, p])), ours: T[] = [], aside: T[] = []
  for (const i of issues) (asideOf(i, by.get(i.projectId ?? '')) ? aside : ours).push(i)
  return { ours, aside }
}
/** The versions that speak of an issue: the newest of its discipline, or of each of the ones that cross. */
export function wordsOf(i: Pick<Issue, 'origin' | 'clash' | 'lost'>, p: Project | undefined): Delivery[] {
  const pairs = pairsIn(i); if (i.origin || !pairs || !p) return [lastWord(i, p)].flatMap((d) => d ?? [])
  return [...new Set(streamsOf(pairs).map((s) => nowIn(p, s)))].flatMap((s) => latestIn(p, s) ?? [])
}
/** What the last search says about an issue made from clashes. Null when nobody has looked with the versions of today, or they are the ones it was made with. */
export function clashCheck(i: Issue, p: Project | undefined, roundOf: (id: string) => Round | null | undefined): Check | null {
  if (!p || !pairsIn(i) || i.origin) return null
  const now = wordsOf(i, p), label = now.reduce<Delivery | null>((a, d) => (a && a.at >= d.at ? a : d), null)?.label ?? ''
  const today = (w: Readonly<Record<string, string>>): boolean => Object.entries(w).every(([s, id]) => (latestIn(p, s)?.id ?? '') === id)
  for (const d of now) {
    const r = roundOf(d.id), s = r?.still?.find((x) => x.guid === i.guid && today(x.with)), q = r?.proposals.find((x) => x.guid === i.guid && x.clash && today(x.clash.with))
    if (s) return { state: 'still', label, left: s.left, of: s.of, ...(s.unsure ? { unsure: s.unsure } : {}) }
    if (q) return q.suggest === 'resolve' ? { state: 'fixed', label, left: 0, of: q.of } : q.suggest === 'reopen' ? { state: 'still', label, left: q.left, of: q.of } : mixOf(q, label)
  }
  return null
}

/** The same for many. `stored`: the findings of each version, by its id; a version that is not there has not been read yet. */
export function checksOf(issues: readonly Issue[], projects: readonly Project[], stored: Readonly<Record<string, readonly StoredIssue[] | null>>, rounds?: Readonly<Record<string, Round | null>>): Map<string, Check> {
  const by = new Map(projects.map((p) => [p.id, p])), out = new Map<string, Check>()
  for (const i of issues) {
    const p = by.get(i.projectId ?? ''), d = lastWord(i, p), c = pairsIn(i) && !i.origin ? (rounds ? clashCheck(i, p, (id) => rounds[id]) : null) : d && d.id in stored ? checkAgainst(i, p, stored[d.id], rounds && (rounds[d.id] ?? null)) : null
    if (c) out.set(i.guid, c)
  }
  return out
}

// ── Lists ─────────────────────────────────────────────────────────────────────

export type Tab = 'open' | 'mine' | 'overdue' | 'done'
export function inTab(i: Issue, tab: Tab, me: string, today: string): boolean {
  if (tab === 'done') return !isOpen(i)
  if (tab === 'mine') return isOpen(i) && !!me && i.assignee.toLowerCase() === me.toLowerCase()
  return tab === 'overdue' ? isOverdue(i, today) : isOpen(i)
}

export const matches = (i: Issue, q: string, projectName = ''): boolean => {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean)
  const hay = `#${i.n} ${i.title} ${i.description} ${i.assignee} ${projectName} ${(i.labels ?? []).join(' ')}`.toLowerCase()
  return words.every((w) => hay.includes(w) || i.elements.some((e) => e.g.toLowerCase() === w))
}

/** Late first, then what is due sooner, then what weighs more, then the newest. */
export const byUrgency = (today: string) => (a: Issue, b: Issue): number =>
  Number(isOverdue(b, today)) - Number(isOverdue(a, today))
  || (a.due ?? '9999').localeCompare(b.due ?? '9999')
  || PRIORITIES.indexOf(b.priority) - PRIORITIES.indexOf(a.priority)
  || b.n - a.n

export const people = (list: readonly Issue[], me = ''): string[] =>
  [...new Set([me, ...list.map((i) => i.assignee)].filter(Boolean))].sort((a, b) => a.localeCompare(b))

// ── BCF ───────────────────────────────────────────────────────────────────────

export const statusFromBcf = (s: string | undefined): Status => statusOfWord(s) ?? statusBefore(s)
/** As the words were taken before there was a table of them: what came in then is still like that. */
export function statusBefore(s: string | undefined): Status {
  const t = (s ?? '').toLowerCase()
  if (/re-?open/.test(t)) return 'open'
  if (/progress|assigned|curso/.test(t)) return 'in_progress'
  if (/resol|resuel|fixed|ready/.test(t)) return 'resolved'
  return /close|done|won.?t|cerrad/.test(t) ? 'closed' : 'open'
}
export const priorityFromBcf = (s: string | undefined): Priority => priorityOfWord(s) ?? priorityBefore(s)
export function priorityBefore(s: string | undefined): Priority {
  const t = (s ?? '').toLowerCase()
  if (/critic|crític|urgent|block/.test(t)) return 'critical'
  if (/high|major|important|alta/.test(t)) return 'high'
  return /low|minor|baja/.test(t) ? 'low' : 'normal'
}
/** The word of the file that is told beside ours; '' when ours says the same or somebody changed it here. */
export const wordOf = (i: Pick<Issue, 'theirs' | 'status' | 'priority'>, what: 'status' | 'priority'): string => { const w = i.theirs?.[what]; return w && (what === 'status' ? statusFromBcf(w) === i.status : priorityFromBcf(w) === i.priority) ? w : '' }
const BCF_STATUS: Record<Status, string> = { open: 'Open', in_progress: 'In Progress', resolved: 'Resolved', closed: 'Closed' }
const BCF_PRIORITY: Record<Priority, string> = { low: 'Low', normal: 'Normal', high: 'High', critical: 'Critical' }

const iso = (s: string | undefined, or: string): string => { const t = s ? Date.parse(s) : NaN; return Number.isNaN(t) ? or : new Date(t).toISOString() }
const dayOf = (s: string | undefined): string | null => /^\d{4}-\d{2}-\d{2}/.exec(s ?? '')?.[0] ?? null

export function fromTopic(t: BcfTopic, n: number, by: string, projectId?: string, at = new Date().toISOString()): Issue {
  const guids = [...new Set(t.viewpoints.flatMap((v) => v.componentGuids ?? []))]
  return {
    guid: t.guid, n, title: clean(t.title, 200) || t.guid, description: text(t.description ?? '', 5000),
    status: statusFromBcf(t.status), priority: priorityFromBcf(t.priority), assignee: clean(t.assignedTo ?? '', 120), author: clean(t.creationAuthor ?? '', 120),
    created: iso(t.creationDate, at), updated: at, due: dayOf(t.dueDate), ...(projectId ? { projectId } : {}),
    elements: guids.map((g) => ({ g })), // One that only selects elements adds nothing to the list of elements.
    viewpoints: t.viewpoints.filter((v) => v.cameraPosition || v.snapshotBase64).map(({ snapshotBase64: _, ...v }) => v),
    comments: t.comments.map((c) => ({ guid: c.guid, at: iso(c.date, at), by: c.author, text: c.text, ...(c.viewpointGuid ? { viewpointGuid: c.viewpointGuid } : {}) })),
    events: [{ at, by, what: 'imported' }], ...(t.topicType ? { type: t.topicType } : {}), ...(t.labels?.length ? { labels: t.labels } : {}), ...(theirsOf(t.status, t.priority) ? { theirs: theirsOf(t.status, t.priority) } : {}),
  }
}

/** The same issue back from another tool: its comments and views join ours, and its fields replace ours when asked. */
export function mergeTopic(i: Issue, t: BcfTopic, by: string, takeFields: boolean, at = new Date().toISOString()): Issue {
  const f = fromTopic(t, i.n, by, i.projectId, at)
  const have = new Set(i.comments.map((c) => c.guid)), views = new Set(i.viewpoints.map((v) => v.guid)), els = new Set(i.elements.map((e) => e.g))
  const comments = f.comments.filter((c) => !have.has(c.guid)), viewpoints = f.viewpoints.filter((v) => !views.has(v.guid)), elements = f.elements.filter((e) => !els.has(e.g))
  const base = takeFields ? patchIssue(i, { title: f.title, description: f.description, status: f.status, priority: f.priority, assignee: f.assignee, due: f.due }, by, at) : i
  if (base === i && !comments.length && !viewpoints.length && !elements.length) return i
  return {
    ...base, updated: at, elements: [...i.elements, ...elements], viewpoints: [...i.viewpoints, ...viewpoints],
    comments: [...i.comments, ...comments].sort((a, b) => a.at.localeCompare(b.at)),
  }
}

/** As a BCF topic. Elements no view selects go in one more viewpoint, or other tools would not see them: always the same one for the same elements. */
export function toTopic(i: Issue, pictures: Readonly<Record<string, string>> = {}): BcfTopic {
  const seen = new Set(i.viewpoints.flatMap((v) => v.componentGuids ?? [])), rest = i.elements.map((e) => e.g).filter((g) => !seen.has(g))
  const viewpoints: BcfViewpoint[] = i.viewpoints.map((v) => ({ ...v, ...(pictures[v.guid] ? { snapshotBase64: pictures[v.guid] } : {}) }))
  if (rest.length) viewpoints.push({ guid: guidOf(`${i.guid}|${rest.join()}`), componentGuids: rest })
  return {
    guid: i.guid, title: i.title, description: i.description || undefined, status: BCF_STATUS[i.status], priority: BCF_PRIORITY[i.priority],
    topicType: i.type ?? 'Issue', dueDate: i.due ? `${i.due}T00:00:00Z` : undefined, creationDate: i.created, creationAuthor: i.author || undefined,
    assignedTo: i.assignee || undefined, labels: i.labels, viewpoints, source: 'generated',
    comments: [...spoken(i.comments).map((c) => ({ guid: c.guid, date: c.at, author: c.by, text: c.text, viewpointGuid: c.viewpointGuid })), ...toldAsComments(i)].sort((a, b) => a.date.localeCompare(b.date)),
  }
}

// ── Reading what was stored or restored ───────────────────────────────────────

const str = (v: unknown): v is string => typeof v === 'string'
const arr = <T>(v: unknown, ok: (x: T) => boolean): T[] => (Array.isArray(v) ? (v as T[]).filter((x) => !!x && typeof x === 'object' && ok(x)) : [])

export function readIssue(v: unknown): Issue | null {
  const i = v as Issue
  if (!i || typeof i !== 'object' || ![i.guid, i.title, i.created, i.updated].every(str) || !i.guid || !Number.isInteger(i.n)) return null
  if (!STATUSES.includes(i.status) || !PRIORITIES.includes(i.priority)) return null
  const { clash, said, site, lost: gone, home, ...rest } = i, lost = Array.isArray(gone) ? gone.filter((x) => str(x?.pair) && ['hole', 'touch', 'same'].includes(x.had)) : [], answers = readSaid(said)
  return {
    ...rest, ...readHome(home), ...(answers ? { said: answers } : {}), ...(site && str(site.proof) ? { site } : {}), ...(lost.length ? { lost } : {}), ...(clash && str(clash.cause) && Array.isArray(clash.pairs) ? { clash: { cause: clash.cause, pairs: clash.pairs.filter(str), ...(clash.versions && typeof clash.versions === 'object' ? { versions: Object.fromEntries(Object.entries(clash.versions).filter(([, d]) => str(d))) } : {}), ...(clash.placed && typeof clash.placed === 'object' ? { placed: Object.fromEntries(Object.entries(clash.placed).filter(([, d]) => str(d))) } : {}), ...(Array.isArray(clash.at) && clash.at.length === 3 && clash.at.every(Number.isFinite) ? { at: clash.at } : {}) } } : {}), description: str(i.description) ? i.description : '', assignee: str(i.assignee) ? i.assignee : '', author: str(i.author) ? i.author : '', due: dayOf(str(i.due) ? i.due : undefined),
    elements: arr<Element>(i.elements, (e) => str(e.g)), viewpoints: arr<BcfViewpoint>(i.viewpoints, (x) => str(x.guid)),
    comments: arr<Comment>(i.comments, (c) => [c.guid, c.at, c.by, c.text].every(str)).map(({ changed: x, stays: y, ...c }) => ({ ...c, ...(x && [x.at, x.by, x.text].every(str) ? { changed: x } : {}), ...(y && [y.of, y.at, y.by].every(str) ? { stays: y } : {}) })), events: arr<Event>(i.events, (e) => [e.at, e.by, e.what].every(str)),
  }
}

const readSaid = (v: unknown): Said[] | undefined => {
  const l = arr<Said>(v, (x) => [x.id, x.at, x.by, x.label, x.deliveryId].every(str) && ['done', 'question', 'not-mine'].includes(x.what) && (x.kept === undefined || str(x.kept)))
  return l.length ? l : undefined
}
/** Answers of both copies, each once, the oldest first. */
export const joinSaid = (a: readonly Said[] | undefined, b: readonly Said[] | undefined): Said[] => [...new Map([...(a ?? []), ...(b ?? [])].map((x) => [x.id, x])).values()].sort((x, y) => x.at.localeCompare(y.at))

/**
 * What each copy changed that the other does not know. Somebody who only wrote a comment, but later, would undo the
 * day that a colleague gave: so each field is of whoever changed it last, and not of whoever touched the issue last.
 */
function fieldsOf(last: Issue, other: Issue): Partial<Issue> {
  const out: Partial<Issue> = {}, key = (e: Event): string => `${e.at}|${e.by}|${e.to ?? ''}`
  for (const what of ['status', 'priority', 'assignee', 'due'] as const) {
    const a = last.events.filter((e) => e.what === what), b = other.events.filter((e) => e.what === what), e = b[b.length - 1], had = new Set(a.map(key))
    if (!e || had.has(key(e)) || (a.length > 0 && a[a.length - 1].at >= e.at)) continue
    Object.assign(out, { [what]: other[what] })
  }
  for (const what of ['title', 'description', 'labels'] as const) { const at = other.wrote?.[what]; if (at && at > (last.wrote?.[what] ?? '')) { Object.assign(out, { [what]: other[what] }); out.wrote = { ...last.wrote, ...out.wrote, [what]: at }; if (what === 'title') out.auto = other.auto } }
  return out
}

/** Written in the same thousandth, both computers have to choose the same one, or each would keep its own for ever. */
function later(a: Issue, b: Issue): boolean {
  const says = (i: Issue): string => JSON.stringify([i.title, i.description, i.status, i.assignee, i.due, i.priority])
  return a.updated === b.updated ? says(a) > says(b) : a.updated > b.updated
}
const FIELDS_OF: ReadonlyArray<readonly [Kept, ReadonlyArray<keyof Issue>]> = [['title', ['title', 'auto']], ['text', ['description']], ['due', ['due']], ['state', ['status']], ['who', ['assignee']], ['priority', ['priority']], ['labels', ['labels']], ['project', ['projectId']], ['type', ['type']], ['models', ['model', 'models']]]
/** What only one of the two changed since both agreed is of that one, whatever their clocks say. */
function known(mine: Issue, theirs: Issue, by: Issue, agreed?: Agreed): Issue {
  const of = agreed?.(`i|${mine.guid}`, issueValues(mine), issueValues(theirs)); if (!of) return by
  const out: Issue = { ...by }
  for (const [f, keys] of FIELDS_OF) {
    const who = of(f)
    if (f === 'labels' && who === 'both') { out.labels = [...new Set([...mine.labels ?? [], ...theirs.labels ?? []])].sort(); continue }
    if (who !== 'mine' && who !== 'theirs') continue
    const from = who === 'mine' ? mine : theirs
    for (const k of keys) if (from[k] === undefined) delete out[k]; else Object.assign(out, { [k]: from[k] })
    for (const k of ['title', 'description', 'labels'] as const) if ((keys as readonly string[]).includes(k)) { const { [k]: _, ...rest } = out.wrote ?? {}, at = from.wrote?.[k], w = at ? { ...rest, [k]: at } : rest; if (Object.keys(w).length) out.wrote = w; else delete out.wrote }
  }
  return out
}
/** The same issue in two copies: each field of whoever changed it last, and everything that was written, drawn or done in either. */
function joinIssue(mine: Issue, theirs: Issue, agreed?: Agreed): Issue {
  const [last, other] = later(theirs, mine) ? [theirs, mine] : [mine, theirs]
  const both = <T,>(a: readonly T[], b: readonly T[], key: (x: T) => string): T[] => { const have = new Set(a.map(key)), more = b.filter((x) => !have.has(key(x))); return more.length ? [...a, ...more] : [...a] }
  const inTime = <T extends { at: string }>(l: T[]): T[] => l.sort((x, y) => x.at.localeCompare(y.at)), said = joinSaid(mine.said, theirs.said)
  const at = placedLast(mine, theirs), out: Issue = {
    ...known(mine, theirs, { ...last, ...fieldsOf(last, other) }, agreed), n: mine.n, ...(said.length ? { said } : {}),
    comments: inTime(both(last.comments, other.comments, (c) => c.guid)), events: inTime(both(last.events, other.events, (e) => `${e.at}|${e.by}|${e.what}|${e.to ?? ''}`)),
    viewpoints: both(last.viewpoints, other.viewpoints, (v) => v.guid), elements: both(last.elements, other.elements, (e) => e.g),
  }
  return at ? sameHome(out, at) : out
}

/** As it was just before that moment: who had it and how it was. Null when it did not exist yet. */
export function asOf(i: Issue, at: string): Issue | null {
  if (i.created >= at) return null
  const before = (what: Event['what']): string | undefined => i.events.filter((e) => e.what === what && e.at < at).pop()?.to, after = (what: Event['what']): boolean => i.events.some((e) => e.what === what && e.at >= at)
  // What nobody touched later is as it is now, also in issues that came from outside without their history.
  return { ...i, ...(after('status') ? { status: (before('status') as Status | undefined) ?? 'open' } : {}), ...(after('assignee') ? { assignee: before('assignee') ?? i.assignee } : {}), events: i.events.filter((e) => e.at < at) }
}

/**
 * Two people who worked apart can have made an issue each about the same thing: nobody chooses for them which one
 * stays, but it is said. `came`: the ones that were not here. By number, the one of here first.
 */
export function sameThing(all: readonly Issue[], came: ReadonlySet<string>): Array<[number, number]> {
  const about = (i: Issue): string[] => (i.clash ? i.clash.pairs.map((p) => `c|${p}`) : i.origin && i.elements.length ? i.elements.map((e) => `r|${i.origin!.rule}|${(i.origin!.keys ?? []).join()}|${e.g}`) : []).map((x) => `${i.projectId}|${x}`)
  const open = all.filter(isOpen), mine = new Map<string, Issue>(), out: Array<[number, number]> = []
  for (const i of open) if (!came.has(i.guid)) for (const x of about(i)) if (!mine.has(x)) mine.set(x, i)
  for (const i of open) if (came.has(i.guid)) { const twin = about(i).map((x) => mine.get(x)).find(Boolean); if (twin) out.push([twin.n, i.n]) }
  return out
}

/** Joins a restored list: the same issue keeps what is written in both copies; a number already taken gets a new one. */
export function mergeIssues(here: readonly Issue[], there: readonly Issue[], next: () => number, agreed?: Agreed): Issue[] {
  const out = [...here], used = new Set(here.map((i) => i.n))
  for (const i of there) {
    const k = out.findIndex((x) => x.guid === i.guid)
    if (k >= 0) { out[k] = joinIssue(out[k], i, agreed); continue }
    if (out.length >= MAX_ISSUES) break
    const n = used.has(i.n) ? next() : i.n
    used.add(n); out.push({ ...i, n })
  }
  return out
}
