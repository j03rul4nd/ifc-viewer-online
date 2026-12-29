// ─── One decision after another ──────────────────────────────────────────────
// Pure. What there is to decide in one version, in the order it is decided:
// one rule or one cause is one item, whatever its size, and what was accepted
// and is the same is not here.
//
// The list does not move while somebody goes through it: it is worked out
// without what is decided in this very version, and that only marks each item as
// `done`. So "3 of 7" is always of the same 7, after reloading too.
//
// What fails since before and nobody has said anything about is asked too, in its
// place by how serious it is and not by when it came: a beam 30 cm into a wall
// was the 14th, under a list of repeated names, only for being old. 1,787 of one rule are one decision, and accepting it
// once ends it. It was counted apart until 24 Dec 2026: the list said "decided"
// with things below that nobody had decided, and two screens said two numbers.
//
// An empty list means "nothing to decide" only when `Checked.sure`.

import type { Issue } from '../issues/model'
import { isOpen, originStream, wordsOf } from '../issues/model'
import { officialOf } from '../projects/lines'
import { emptyProperty, latestIn, streamOf, type Delivery, type Project } from '../projects/model'
import { inGround } from '../round-clash/basics'
import { endsOf, joined } from '../round-clash/pairs'
import { loosePairs, looseSides } from '../round-clash/place'
import type { ClashCause, ClashElement, ClashRun } from '../round-clash/types'
import { levelOf, placesOf } from '../round-clash/where'
import { upToDate } from '../round-clash/follow'
import { isStale } from '../round/stale'
import { BUILT_CHANGED, printOfBuilt, type BuiltCheck } from '../round-built/changed'
import { standsFor, type ClashWhy, type CompareFailure, type IssueProposal, type Round, type RoundElement, type RoundItem, type UnknownWhy } from '../round/types'
import { contextOf } from './context'
import { byTime, isBlind, liveOf, partsOf } from './line'
import { acceptedOf, familyOf, isNow, pairNow, printOfClash, printsOf, standings, type Accepting, type Ctx } from './print'
import { PLACES, REVIEW_ORDER, type ClashPrint, type ClashTrend, type ClashUnknownWhy, type Decision, type Print, type PrintDiff, type Proof, type ReviewAction, type ReviewGroup, type ReviewItem, type Said, type Standing } from './types'
import { NOT_WRITTEN } from '../round-send/rule-words'

export interface ReviewInput {
  project: Project
  delivery: Delivery
  round: Round
  /** The crossings this version is part of (./scope). */
  clashes: ClashRun | null
  /** They were looked for, and a model has been put in another place since: then `clashes` is null, and what that search said of an issue does not count either. */
  elsewhere?: true
  /** Of the same search, between two other disciplines. */
  others?: number
  /** This version could not be measured: it has no clashes here because nobody could look. */
  unseen?: true
  trend: ClashTrend | null
  issues: readonly Issue[]
  decisions: readonly Decision[]
  today: string
  /** With the rounds of the other disciplines (./open makes it). Without it, an element of another discipline is known by its id alone. */
  ctx?: Ctx
  /** What is built, against this version (../round-built/check). Absent: nobody has said anything of this model, or it could not be read (`unbuilt`). */
  built?: BuiltCheck
  /** What is built could not be read: nobody can say that this version leaves it alone. */
  unbuilt?: true
}

/** What was looked at and what was not, to be said next to the list and, above all, when the list is empty. */
export interface Checked {
  problems: {
    /** 'stale': the round compares with a version that is not the one before any more. */
    state: 'compared' | 'first' | 'not-compared' | 'stale'
    why?: CompareFailure
    /** In this version, all of them; and of those, the ones that do not ask for anything. */
    now: number; accepted: number; later: number; assigned: number; /** Marked as done after this version came: the next one confirms it. */ told?: number
    /** Counted by the check and not kept: nobody can see which they are. */
    unseen: number
    /** Of the version before, and nothing says if they still fail. */
    unknown: number
    /** Of `now`, what was only not written (round-send/rule-words): absent when there is none. */
    data?: number
  }
  clashes: {
    /** 'partial': a model was not measured. 'out-of-date': another discipline has a newer version since. */
    state: 'searched' | 'partial' | 'out-of-date' | 'not-searched'
    /** Not looked for as the models are now: one was in another place. */
    elsewhere?: true
    now: number; accepted: number; later: number; assigned: number; /** Marked as done after this version came: the next one confirms it. */ told?: number
    /** Of the same search, between two other disciplines: each one asks about its own. */
    others: number
    /** This version could not be measured: 0 is not an answer. */
    unseen?: true
    /** Groups against a model that is out of its place: they are not true, and nobody is asked about them. */
    out: number
    /** Compared with the search of a version before: without it nothing is new or solved. */
    compared: boolean
  }
  /** Degrees the whole building has turned since something was accepted: nothing changed inside it, and it is still accepted. */
  turned?: number
  /** Issues made from clashes that wait for somebody to look for clashes. */
  waiting: number
  /** "Marta said it was done in v3", and here it still fails. */
  still: Array<{ guid: string; n: number; title: string; assignee: string; said: Said }>
  /** What is built, when somebody has said something. `changed`: pieces this version changes; of those, the settled ones. `blind`: nobody could compare them. `lost`: not found any more. */
  built?: { changed: number; settled: number; same: number; data: number; blind: number; lost: number; unread?: true }
  /** Everything could be checked: then, and only then, an empty list is "nothing to decide". */
  sure: boolean
  /** This many times bigger than the version before (under 1: smaller). */
  scale?: number
}

const RANK = { error: 0, warning: 1, info: 2 } as const
type Severity = ReviewItem['severity']
/** More than a camera can show apart. */
const MAX_ELS = 1000
/** What is wrong is where they are: a value proves nothing. */
const OF_PLACE = new Set(['RULE_ELEMENT_CLASH', 'RULE_CLASH_MEP_STRUCTURAL', 'RULE_ORPHAN_ELEMENT', 'RULE_COORDINATE_OFFSET', 'RULE_ORPHAN_OPENING'])

type Kind = 'due' | 'changed' | 'new' | 'unsure' | 'old' | 'settled'
/** One thing that is there now, with what holds about it before this version was reviewed and after. */
interface Entry { k: number; kind: Kind; before: Standing; now: Standing; issue?: Issue }

const oldIn = (list: readonly Entry[]): { old?: number } => { const n = list.filter((e) => e.kind === 'old').length; return n ? { old: n } : {} }

/** What somebody has settled and counts here, whatever version it was said in. */
export interface Held {
  what: 'accept' | 'later' | 'assign'
  /** The line that says so. Without one, only an issue does: it was made in another screen. */
  line?: Decision
  issue?: Pick<Issue, 'guid' | 'n' | 'assignee' | 'created' | 'author'>
  /** What it is about: by index in `round.items` and in `clashes.clashes`. */
  problems: number[]; clashes: number[]
}

/** What is already settled does not ask; what is settled HERE is what `done` says. */
function kindOf(state: 'new' | 'same' | 'unknown', s: Standing, held: Issue | undefined, mine: (i: Issue) => boolean): Kind {
  if (held && !mine(held)) return 'settled'
  if (s.state === 'accepted' || s.state === 'later' || s.state === 'assigned') return 'settled'
  if (s.state === 'due') return 'due'
  if (s.state === 'changed') return 'changed'
  return s.why ? 'unsure' : state === 'new' ? 'new' : state === 'same' ? 'old' : 'unsure'
}

const DONE: Record<string, ReviewAction> = { accept: 'accept', later: 'later', assign: 'assign' }
/** Settled when every one of them is: by what was decided about it here, or because somebody has it. */
function doneOf(list: readonly Entry[], here: string, ending?: (x: Issue) => { at: string; by: string } | undefined): ReviewItem['done'] {
  let last: ReviewItem['done']
  for (const { now, issue } of list) {
    const end = issue && ending?.(issue), ok = now.by && now.by.deliveryId === here && (now.state === 'accepted' || now.state === 'later' || now.state === 'assigned')
    const x: ReviewItem['done'] = ok ? { what: DONE[now.by!.what], at: now.by!.at, by: now.by!.by, decision: now.by!.id } : end ? { what: 'close', at: end.at, by: end.by } : issue ? { what: 'assign', at: issue.created, by: issue.author } : undefined
    if (!x) return undefined
    if (!last || x.at > last.at) last = x
  }
  return last
}

const groupOf = (has: (k: Kind) => boolean, more: boolean): ReviewGroup => (has('due') ? 'back' : has('changed') || (more && has('new')) ? 'changed' : has('new') || has('old') ? 'new' : 'unknown')
const weight = (d: PrintDiff): number => (d.what === 'deeper' ? 1e6 + d.to - d.from : d.what === 'moved' ? 1e3 + d.by : d.what === 'bigger' ? 5e2 + d.to - d.from : d.what === 'more' ? 1e2 + d.to - (d.stay ?? d.from) : d.what === 'value' ? 10 : d.what === 'asks' ? 5 : 1)
const worst = (list: readonly Entry[]): Entry => list.reduce((a, b) => (weight(b.before.diff!) > weight(a.before.diff!) ? b : a))
const most = <T,>(l: readonly T[]): T | undefined => { const n = new Map<T, number>(); for (const x of l) n.set(x, (n.get(x) ?? 0) + 1); return [...n].sort((a, b) => b[1] - a[1])[0]?.[0] }

/** How many things they are: an empty field is as many as the elements that have it empty. */
function many(prints: readonly Print[]): number {
  const seen = new Set<string>()
  let more = 0
  for (const p of prints) {
    if (p.k === 'clash') seen.add(`${p.kind}:${p.a.s}|${p.a.g || p.a.n}~${p.b.s}|${p.b.g || p.b.n}`)
    else if (p.ids) for (const g of p.ids) seen.add(g)
    else if (p.count && !p.g) more += p.count
    else seen.add(`${p.key}|${p.rule === 'RULE_MISSING_PROPERTY_SET' ? p.m : ''}`)
  }
  return seen.size + more
}
interface Whole { by: Decision; /** Everything accepted of that group that nobody decided again later, also when it was split in several lines or said in several versions. */ prints: Print[]; /** Of them, what nobody can say whether it is here. */ lost: Print[]; several: boolean }
function wholeOf(lines: readonly Accepting[]): Whole | undefined {
  const by = lines.reduce<Decision | undefined>((a, { d }) => (a && a.at >= d.at ? a : d), undefined)
  return by && { by, prints: lines.flatMap((x) => x.prints), lost: lines.flatMap((x) => x.lost), several: lines.some(({ d }) => d.at !== by.at || d.by !== by.by) }
}
/**
 * `stay`: the ones of the group that are there now and still accepted. What is not
 * there may be fixed or deleted, and it is not said to be either. "None of them is
 * there" is only said when it is known: `dark` are others that this version cannot
 * tell, and Infinity when it is not even known which.
 */
function wasOf(changed: readonly Entry[], added: readonly Print[], whole: Whole | undefined, stay: readonly Print[], dark = 0): ReviewItem['was'] | undefined {
  if (changed.length) { const w = worst(changed).before; return { by: w.by!, diff: w.diff!, back: changed.length, added: many(added) } }
  if (!whole) return undefined
  const n = many(added), left = many(stay), from = many(whole.prints), lost = Math.max(0, Math.min(from - left, many(whole.lost) + dark))
  return { by: whole.by, diff: { what: 'more', from, to: left + n, stay: left, ...(lost ? { lost } : {}) }, back: 0, added: n, ...(whole.several ? { several: true as const } : {}) }
}

// ── Proof ─────────────────────────────────────────────────────────────────────

/** What a data rule asks for, and what this element says. */
function valueIn({ m, v, q }: Pick<RoundItem, 'm' | 'v' | 'q'>): { field: string; after: string | null; asked?: string } {
  // An IDS says a code in `m`: the words are in the other two.
  if (v || q) return { field: q ? (/"(.*)"$/.exec(q[0])?.[1] ?? q[0].replace(/^(property|entity|material|classification) /, '')) : '', after: v ?? null, ...(q?.[1] ? { asked: q[1] } : {}) }
  const prop = /^Property "(.*)" in Pset "(.*)"$/.exec(emptyProperty({ m }))
  if (prop) return { field: `${prop[2]}.${prop[1]}`, after: null }
  const set = /^Missing required property set "(.*)"/.exec(m)?.[1]
  if (set) return { field: set, after: null }
  const name = /^(\w+) "(.*)" (?:does not|is not)/.exec(m)
  if (name) return { field: name[1], after: name[2] }
  const none = / has no (?:associated )?(\w+)/.exec(m)?.[1]
  return none ? { field: none, after: null } : { field: '', after: m || null }
}
const sameField = (a: string, b: string): boolean => { const [x, y] = [a, b].map((s) => s.toLowerCase()); return x === y || x.endsWith(`.${y}`) || y.endsWith(`.${x}`) }
function proofOf(i: RoundItem, e: Entry | undefined, r: Round, changes: ReadonlyMap<string, Round['model']['changes'][number]>): Proof {
  const d = e?.before.diff
  if (d?.what === 'value') return { kind: 'value', ...valueIn(i), before: d.from, after: d.to }
  if (d?.what === 'asks') return { kind: 'value', field: valueIn(i).field || d.of, before: d.from, after: d.to }
  if (d?.what === 'more') return { kind: 'value', field: '', before: String(d.from), after: String(d.to) }
  const now = [i.el?.g || []].flat(), was = i.el?.was ?? i.el?.g
  if (OF_PLACE.has(i.rule) && now.length) return { kind: 'views', now, before: i.changed === 'added' || !r.fromId || !was ? [] : [was] }
  const v = valueIn(i), c = i.el?.g ? changes.get(i.el.g) : undefined
  // Only when it is that one that changed: the width of a door proves nothing about its name.
  if (c?.summary.key === 'property_changed' && v.field && sameField(String(c.summary.params.key), v.field)) return { kind: 'value', field: String(c.summary.params.key), before: String(c.summary.params.before) || null, after: String(c.summary.params.after) || null }
  // The first version, or an element that was not there: before there was nothing. If not, there was something and it is not kept.
  return { kind: 'value', ...v, before: null, ...(i.changed === 'added' || !r.fromId || i.state === 'same' ? {} : { unsure: true as const }) }
}

const CLASH_WHY: Partial<Record<ClashWhy, UnknownWhy | ClashUnknownWhy>> = { 'no-version': 'side-missing', 'no-file': 'side-not-measured', 'too-big': 'side-not-measured', unreadable: 'side-not-measured', units: 'side-not-measured', apart: 'apart', 'model-moved': 'model-moved', cut: 'list-cut', 'no-shape': 'no-shape', 'repeated-id': 'repeated-id', 'not-recognised': 'not-recognised', normal: 'normal' }

// ── All of it ─────────────────────────────────────────────────────────────────

export function lookOver(i: ReviewInput): { items: ReviewItem[]; checked: Checked; held: Held[] } {
  const { project: p, delivery: d, issues, decisions, clashes: run } = i, stream = streamOf(d), stale = isStale(p, i.round), round = upToDate(i.round, p, i.elsewhere)
  const ctx = i.ctx ?? contextOf({ project: p, delivery: d, round, issues, today: i.today })
  // What was known on arriving here, and what is known now. The undo of something older is about that: it opens it here.
  const here = decisions.some((x) => x.deliveryId === d.id), known = here ? decisions.filter((x) => x.deliveryId !== d.id) : decisions, said = known.some((x) => x.what === 'accept') ? acceptedOf(known, ctx) : []
  // One that was solved and whose problem is back is asked about as an issue, and not once more as a new problem.
  const back = new Set(round.proposals.filter((q) => q.suggest === 'reopen').map((q) => q.guid)), ofIt = issues.filter((x) => x.projectId === p.id), mineIn = ofIt.filter((x) => isOpen(x) || back.has(x.guid))
  // Marked as done after this file came: the file cannot say whether it is true, so it is not asked again until the next one. The open ones go last and win.
  const ending = (x: Issue): Issue['events'][number] | undefined => (isOpen(x) || back.has(x.guid) ? undefined : x.events.filter((y) => y.what === 'status').pop()), told = ofIt.filter((x) => (ending(x)?.at ?? '') > d.at), holding = [...told, ...mineIn]
  const out: ReviewItem[] = [], order = new Map<string, number>()
  const put = (x: ReviewItem): void => { order.set(x.id, out.length); out.push(x) }
  const checked: Checked = {
    problems: { state: stale ? 'stale' : round.model.failure === 'first' || !round.fromId ? 'first' : round.model.failure ? 'not-compared' : 'compared', ...(round.model.failure ? { why: round.model.failure } : {}), now: 0, accepted: 0, later: 0, assigned: 0, unseen: 0, unknown: 0 },
    clashes: { state: 'not-searched', now: 0, others: 0, accepted: 0, later: 0, assigned: 0, out: 0, compared: !!i.trend?.fromId, ...(i.elsewhere ? { elsewhere: true as const } : {}) }, waiting: 0, still: [], sure: false, ...(!stale && round.model.scale ? { scale: round.model.scale } : {}),
  }
  const tally = (t: { accepted: number; later: number; assigned: number; told?: number }, e: Entry): void => { const s = e.now.state; if (e.now.turned !== undefined) checked.turned ??= e.now.turned; if (s === 'accepted') t.accepted++; else if (s === 'later') t.later++; else if (e.issue && told.includes(e.issue)) t.told = (t.told ?? 0) + 1; else if (s === 'assigned' || e.issue) t.assigned++ }

  const held = new Map<string, Held>(), byGuid = new Map(issues.map((x) => [x.guid, x]))
  const hold = (e: Entry, of: 'problems' | 'clashes'): void => {
    const s = e.now, line = s.state === 'accepted' || s.state === 'later' || s.state === 'assigned' ? s.by : undefined, issue = line ? line.issue ? byGuid.get(line.issue) : undefined : e.issue
    if ((!line && !issue) || (!line && told.includes(issue!))) return
    // One decision split in several lines is one.
    const id = line ? partsOf(line.id)[0] : issue!.guid, had = held.get(id) ?? { what: line ? (line.what as Held['what']) : 'assign', ...(line ? { line } : {}), ...(issue ? { issue: { guid: issue.guid, n: issue.n, assignee: issue.assignee, created: issue.created, author: issue.author } } : {}), problems: [], clashes: [] }
    had[of].push(e.k); held.set(id, had)
  }

  // ── Rules ──
  built(); if (!stale) rules(); proposals(); if (run && !checked.scale) causes(run) // In other units nothing it measured is true.

  /** Whoever answers for the site answers for all the ones that changed in the same way, and in its list they can be told apart. */
  function built(): void {
    const b = i.built
    if (!b) { if (i.unbuilt) checked.built = { changed: 0, settled: 0, same: 0, data: 0, blind: 0, lost: 0, unread: true }; return }
    const c = checked.built = { changed: b.changed.length, settled: 0, same: b.same, data: b.data.length, blind: b.blind.reduce((n, x) => n + x.n, 0), lost: b.lost.length }
    if (!b.changed.length) return
    // What was taken out is called nothing here, and what was decided of it was decided with the id it had.
    const out = new Set(b.changed.flatMap((x) => (x.kind === 'gone' ? [x.el.g] : []))), own: Ctx = { ...ctx, rename: (g, s) => ctx.rename(g, s) ?? (out.has(g) ? g : null) }
    const prints = b.changed.map(printOfBuilt), before = standings(prints, known, own), now = here ? standings(prints, decisions, own) : before
    // Its issue was closed by somebody who knows the site, and it is still as it was then: that was the answer.
    const answered = new Set(liveOf(known).flatMap((x) => (x.what === 'assign' && x.group?.kind === 'rule' && x.group.rule === BUILT_CHANGED && x.issue && byGuid.has(x.issue) && !isOpen(byGuid.get(x.issue)!) ? x.prints.map((q) => (q.k === 'problem' && q.g ? `${own.rename(q.g, x.stream) ?? q.g}|${q.m}` : '')) : [])))
    const all = b.changed.map((_, k): Entry => ({ k, kind: before[k].state === 'open' && answered.has(`${prints[k].g}|${prints[k].m}`) ? 'settled' : kindOf('new', before[k], undefined, () => true), before: before[k], now: now[k] }))
    const list = all.filter((e) => e.kind !== 'settled'); c.settled = all.length - list.length
    if (!list.length) return
    // One taken out and one put 20 cm away do not have the same answer: each way of changing is one question.
    let settled = c.settled
    for (const kind of ['gone', 'moved', 'shape', 'type'] as const) {
      const its = list.filter((e) => b.changed[e.k].kind === kind); if (!its.length) continue
      const els = its.map((e) => b.changed[e.k].el), changed = its.filter((e) => e.kind === 'changed'), was = changed.length ? wasOf(changed, [], undefined, []) : undefined, done = doneOf(its, d.id)
      put({
        id: `built:${kind}`, group: 'built', about: 'built', severity: 'error', size: its.length, ...(settled ? { settled } : {}), rule: BUILT_CHANGED, prints: its.map((e) => prints[e.k]), els: els.slice(0, MAX_ELS), storeys: [...new Set(els.flatMap((x) => x.storey || []))],
        proof: { kind: 'views', now: its.flatMap((e) => (b.changed[e.k].kind === 'gone' ? [] : [b.changed[e.k].el.g])), before: its.map((e) => b.changed[e.k].built.g) }, ...(was ? { was } : {}), actions: [...PLACES.decide], propose: 'assign', ...(done ? { done } : {}),
      }); settled = 0
    }
  }

  function rules(): void {
    const items = round.items, prints = printsOf(items)
    const before = standings(prints, known, ctx), now = here ? standings(prints, decisions, ctx) : before
    const changes = new Map(round.model.changes.map((c) => [c.el.g, c])), held = heldBy(holding, p, stream, round), mine = (x: Issue): boolean => x.origin?.deliveryId === d.id || told.includes(x)
    const byRule = new Map<string, { list: Entry[]; old: number[]; blind: number[] }>()
    items.forEach((x, k) => {
      if (x.state === 'fixed' || x.state === 'gone') return
      let r = byRule.get(x.rule)
      if (!r) { r = { list: [], old: [], blind: [] }; byRule.set(x.rule, r) }
      if (isBlind(prints[k])) { if (x.count?.after) { r.blind.push(k); checked.problems.unseen += x.count.after } else { r.old.push(k); checked.problems.unknown += x.count?.before ?? 1 } return }
      if (!isNow(x)) { r.old.push(k); checked.problems.unknown++; return }
      const issue = held(x)
      const e: Entry = { k, kind: kindOf(x.state as 'new' | 'same' | 'unknown', before[k], issue, mine), before: before[k], now: now[k], ...(issue ? { issue } : {}) }
      r.list.push(e); checked.problems.now++; if (NOT_WRITTEN.has(x.rule)) checked.problems.data = (checked.problems.data ?? 0) + 1; tally(checked.problems, e); hold(e, 'problems')
    })
    checked.problems.now += checked.problems.unseen
    const accepted = new Map<string, Accepting[]>()
    for (const x of said) if (x.d.group?.kind === 'rule' && x.d.stream === stream) accepted.set(x.d.group.rule, [...(accepted.get(x.d.group.rule) ?? []), x])
    for (const [rule, r] of byRule) {
      // What was marked as done is seen when nothing else of the rule is asked; if not, only the rest is.
      const live = r.list.filter((e) => e.kind !== 'settled'), rest = live.filter((e) => !e.issue || e.now.by || !told.includes(e.issue)), list = rest.length ? rest : live
      const has = (k: Kind): boolean => list.some((e) => e.kind === k), changed = list.filter((e) => e.kind === 'changed'), id = `rule:${rule}`
      if (!list.length) {
        // Nothing of it is known to fail now. What cannot be told is one line, and there is nothing to accept in it.
        const some = [...r.old, ...r.blind]
        if (!some.length) continue
        const open = some.map((k): Entry => ({ k, kind: 'unsure', before: before[k], now: now[k] })).filter((e) => e.before.state === 'open' || e.before.state === 'due')
        if (!open.length) continue
        const its = open.map((e) => items[e.k]), done = doneOf(open, d.id)
        put({ id, group: 'unknown', about: 'problems', severity: heaviest(its), size: its.reduce((n, x) => n + (x.m ? 1 : x.count?.after ?? x.count?.before ?? 0), 0), rule, prints: open.map((e) => prints[e.k]), ...shown(its), proof: { kind: 'unknown', why: most(its.map((x) => x.why ?? 'list-cut')) ?? 'list-cut' }, actions: ['later'], propose: 'later', ...(done ? { done } : {}) })
        continue
      }
      const rank: Record<Kind, number> = { due: 0, changed: 1, new: 2, unsure: 3, old: 4, settled: 5 }, sorted = [...list].sort((a, b) => rank[a.kind] - rank[b.kind] || RANK[items[a.k].severity] - RANK[items[b.k].severity])
      const its = sorted.map((e) => items[e.k]), w = wholeOf(accepted.get(rule) ?? []), group = groupOf(has, !!w), severity = heaviest(its), done = doneOf(sorted, d.id, ending)
      const printed = (l: readonly Entry[]): Print[] => l.map((e) => prints[e.k]), was = group === 'changed' ? wasOf(changed, printed(list.filter((e) => e.kind !== 'changed')), w, printed(r.list.filter((e) => e.before.state === 'accepted' && e.before.by?.group?.kind === 'rule')), r.blind.length ? Infinity : many(r.old.filter((k) => before[k].state === 'accepted').map((k) => prints[k]))) : undefined
      const show = changed.length ? worst(changed) : sorted[0]
      put({
        id, group, about: 'problems', severity, size: checked.problems.state === 'compared' ? list.length : list.reduce((n, e) => n + standsFor(items[e.k]), 0), ...oldIn(list), ...(checked.problems.state === 'compared' ? { fresh: list.filter((e) => items[e.k].state === 'new').length, ...((n) => (n ? { again: n } : {}))(list.filter((e) => items[e.k].again).length), ...((n) => (n ? { asked: n } : {}))(list.filter((e) => items[e.k].asked).length) } : {}), rule, prints: sorted.map((e) => prints[e.k]), ...shown(its),
        proof: group === 'unknown' ? { kind: 'unknown', why: most(list.map((e) => e.before.why ?? items[e.k].why ?? 'not-recognised'))! } : proofOf(items[show.k], show, round, changes),
        ...(was ? { was } : {}), actions: [...PLACES.decide], propose: group === 'unknown' ? 'later' : severity === 'info' && group === 'new' ? 'accept' : 'assign', ...(done ? { done } : {}),
      })
    }
  }

  // ── Issues ──
  function proposals(): void {
    const by = new Map(issues.map((x) => [x.guid, x])), known = new Map(round.items.flatMap((x) => (x.el?.g ? [[x.el.g, x.el] as const] : [])))
    const removed = new Set(round.model.changes.flatMap((c) => (c.kind === 'removed' && c.el.g ? [c.el.g] : [])))
    for (const q of round.proposals) {
      if (stale && !q.clash) continue
      const issue = by.get(q.guid)
      if (!issue || issue.projectId !== p.id) continue
      if (q.clash && !q.done && Object.keys(q.clash.why ?? {}).every((w) => w === 'not-searched') && q.clash.why?.['not-searched']) { checked.waiting++; continue }
      const group: ReviewGroup = q.suggest === 'reopen' ? 'back' : q.suggest === 'resolve' ? 'close' : 'unknown', said = issue.said?.[issue.said.length - 1]
      const names = new Map(issue.elements.map((e) => [e.g, e])), el = (g: string): RoundElement => known.get(g) ?? { g, n: names.get(g)?.n ?? '', c: names.get(g)?.c ?? '' }, els = (q.now.length ? q.now : q.before).slice(0, MAX_ELS).map(el)
      const done = doneIssue(q, issue)
      put({
        id: `issue:${q.guid}`, group, about: 'issue', severity: issue.priority === 'critical' || issue.priority === 'high' ? 'error' : issue.priority === 'low' ? 'info' : 'warning', size: q.of,
        issue: { guid: q.guid, n: issue.n, title: issue.title, assignee: issue.assignee, priority: issue.priority, ...(said ? { said } : {}) }, ...(issue.origin ? { rule: issue.origin.rule } : {}),
        prints: [], els, storeys: [...new Set(els.flatMap((x) => x.storey || []))], ...(group === 'unknown' && q.gone ? { gone: q.gone } : {}), proof: group !== 'unknown' ? { kind: 'views', now: q.now, before: q.before } : q.gone && !q.unknown ? { kind: 'gone', before: q.before, where: q.before.some((g) => removed.has(g)) ? 'here' : q.clash && q.before.length && q.now.length >= q.before.length ? 'other' : 'earlier' } : { kind: 'unknown', why: whyIssue(q, issue) },
        actions: group === 'back' ? ['reopen', 'keep'] : ['close', 'keep'], propose: group === 'back' ? 'reopen' : group === 'close' ? 'close' : 'keep', ...(done ? { done } : {}),
      })
    }
    // Nothing is proposed about an open issue that still fails: what its person said is worth telling.
    const asked = new Set(round.proposals.map((q) => q.guid))
    if (!stale && latestIn(p, stream)?.id === d.id) for (const x of mineIn) if (isOpen(x)) {
      const said = x.said?.[x.said.length - 1]
      if (said?.what === 'done' && !asked.has(x.guid) && x.origin && originStream(x.origin, p) === stream && x.origin.checkKey === d.checkKey && x.origin.deliveryId !== d.id && ctx.after(said.deliveryId)) checked.still.push({ guid: x.guid, n: x.n, title: x.title, assignee: said.by || x.assignee, said })
    }
    const says = new Set((round.still ?? []).map((s) => s.guid))
    for (const x of mineIn) if (isOpen(x) && says.has(x.guid)) {
      const said = x.said?.[x.said.length - 1], at = p.deliveries.find((y) => y.id === said?.deliveryId)?.at ?? said?.at ?? ''
      if (said?.what === 'done' && wordsOf(x, p).some((y) => y.at > at)) checked.still.push({ guid: x.guid, n: x.n, title: x.title, assignee: said.by || x.assignee, said })
    }
  }
  function doneIssue(q: IssueProposal, x: Issue): ReviewItem['done'] {
    if (q.done) return { what: q.done.what === 'resolved' ? 'close' : q.done.what === 'reopened' ? 'reopen' : 'keep', at: q.done.at, by: q.done.by }
    // Closed, or opened again, from its own page.
    const e = x.events.filter((y) => y.what === 'status').pop()
    if (q.suggest === 'reopen' ? isOpen(x) : !isOpen(x)) return { what: q.suggest === 'reopen' ? 'reopen' : 'close', at: e?.at ?? x.updated, by: e?.by ?? '' }
    return undefined
  }
  function whyIssue(q: IssueProposal, x: Issue): UnknownWhy | ClashUnknownWhy {
    if (q.clash) { const w = Object.entries(q.clash.why ?? {}).filter(([k]) => k !== 'not-searched').sort((a, b) => b[1] - a[1])[0]?.[0] as ClashWhy | undefined; return (w && CLASH_WHY[w]) || 'not-recognised' }
    const mine = new Set([...q.now, ...q.before])
    return most(round.items.flatMap((y) => (y.rule === x.origin?.rule && y.why && (!y.el?.g || mine.has(y.el.g)) ? [y.why] : []))) ?? (round.model.failure === 'other-model' ? 'other-model' : round.model.failure ? 'no-snapshot' : 'not-recognised')
  }

  // ── Causes ──
  function causes(r: ClashRun): void {
    const t = i.trend, prints = r.clashes.map((_, k) => printOfClash(r, k)), before = standings(prints, known, ctx), now = here ? standings(prints, decisions, ctx) : before
    // Closed by hand, and the clash is there: "nobody has decided about it" would be false.
    const ended = heldPairs(issues.filter((x) => x.projectId === p.id && !isOpen(x) && !back.has(x.guid) && !told.includes(x)), r, ctx), shutOf = (l: readonly Entry[]): Pick<ReviewItem, 'shut'> => { const x = l.map((e) => ended(prints[e.k])).find(Boolean); return x ? { shut: { guid: x.guid, n: x.n, by: x.events.filter((y) => y.what === 'status').pop()?.by ?? '' } } : {} }
    const held = heldPairs(holding, r, ctx), mine = (x: Issue): boolean => Object.values(x.clash?.versions ?? {}).includes(d.id) && x.created >= d.at || told.includes(x)
    const c = checked.clashes
    const at = r.sides.findIndex((s) => s.deliveryId === d.id), loose = loosePairs(r).some((x) => at < 0 || x.includes(at))
    c.state = r.notChecked.length || r.apart?.length || r.steel?.length || loose ? 'partial' : 'searched'
    if ([...r.sides, ...r.notChecked.map((x) => x.side)].some((s) => officialOf(s.stream) !== officialOf(stream) && p.deliveries.some((x) => x.id === s.deliveryId) && latestIn(p, s.stream)?.id !== s.deliveryId)) c.state = 'out-of-date'
    c.now = r.total; c.others = i.others ?? 0; if (i.unseen) c.unseen = true
    const entries = prints.map((pr, k): Entry => {
      const n = t?.fromId ? t.now[k] : undefined, issue = held(pr)
      // Nobody had looked, or that discipline was not there: whoever reviews has never seen them.
      const state = !n || (n.state === 'unknown' && (n.why === 'first-run' || n.why === 'side-missing' || n.why === 'model-moved')) ? 'new' : n.state
      const e: Entry = { k, kind: kindOf(state, before[k], issue, mine), before: before[k], now: now[k], ...(issue ? { issue } : {}) }
      tally(c, e); hold(e, 'clashes')
      return e
    })
    const families = new Map<string, Accepting[]>(), sides = new Set(r.sides.map((s) => officialOf(s.stream))), untold = new Set(t?.untold)
    // Its other model was not measured, or the search could not tell: that it is not in the list does not say that it is not there.
    const dim = (p: Print, d: Decision): boolean => p.k === 'clash' && (!sides.has(p.a.s) || !sides.has(p.b.s) || untold.has(pairNow(p, d, ctx)))
    for (const x of said) if (x.d.group?.kind === 'cause') { const f = familyNow(x.d.group.family, ctx); families.set(f, [...(families.get(f) ?? []), { ...x, lost: x.prints.filter((p) => x.lost.includes(p) || dim(p, x.d)) }]) }
    const famOf = (e: Entry): string | null => { const g = e.before.state === 'accepted' ? e.before.by?.group : undefined; return g?.kind === 'cause' ? familyNow(g.family, ctx) : null }
    const away = new Set(looseSides(r).out)
    r.causes.forEach((cause, n) => {
      const all = cause.clashes.map((k) => entries[k]), left = all.filter((e) => e.kind !== 'settled'), given = left.filter((e) => e.issue && !e.now.by)
      // Some were given to somebody already, from another list of this version: only the rest is asked. When all of them were, it stays as done.
      const list = given.length && given.length < left.length ? left.filter((e) => !given.includes(e)) : left
      if (!list.length) return
      const { a, b } = r.clashes[cause.show]; if (a.d !== b.d && (away.has(a.d) || away.has(b.d))) { c.out++; return }
      const has = (k: Kind): boolean => list.some((e) => e.kind === k), changed = list.filter((e) => e.kind === 'changed')
      // Some of these were accepted as a group, or it is a group of the same family: these are more of the same.
      const fam = all.map(famOf).find((f) => f !== null) ?? familyOf(cause, r), w = wholeOf(families.get(fam) ?? [])
      const group = groupOf(has, !!w), was = group === 'changed' ? wasOf(changed, list.filter((e) => e.kind !== 'changed').map((e) => prints[e.k]), w, entries.filter((e) => famOf(e) === fam).map((e) => prints[e.k]), r.cut ? Infinity : 0) : undefined, done = doneOf(list, d.id, ending)
      const deep = (e: Entry): number => r.clashes[e.k].depth ?? 0, best = (l: readonly Entry[]): Entry => l.reduce((a, b) => (deep(b) > deep(a) ? b : a)), show = changed.length ? worst(changed) : has('new') ? best(list.filter((e) => e.kind === 'new')) : best(list)
      put({
        id: `cause:${cause.id}`, group, about: 'cause', severity: cause.kind === 'duplicates' ? 'warning' : 'error', size: list.length, ...oldIn(list), ...shutOf(list), ...(all.length > list.length ? { settled: all.length - list.length } : {}), ...(t?.fromId && !list.some((e) => t.now[e.k]?.state === 'unknown') ? freshOf(list, t) : {}), cause: n, ...((m) => (m ? { most: m } : {}))(Math.max(...list.map(deep))), prints: list.map((e) => prints[e.k]), ...ends(r, cause, [show, ...list.filter((e) => e !== show)], list.length === all.length),
        proof: group === 'unknown' ? { kind: 'unknown', why: most(list.map((e) => e.before.why ?? t?.now[e.k]?.why ?? 'not-recognised'))! } : { kind: 'clash', clash: show.k },
        ...(was ? { was } : {}), actions: [...PLACES.decide], propose: 'assign', ...(done ? { done } : {}),
      })
    })
  }

  const place = new Map(REVIEW_ORDER.map((g, n) => [g, n]))
  // Two that cross by 14 cm are worse than ten that touch by 1.
  const shownOf = (x: ReviewItem): number | undefined => (x.proof.kind === 'clash' ? x.proof.clash : x.cause === undefined ? undefined : run?.causes[x.cause]?.show)
  const depth = (x: ReviewItem): number => run?.clashes[shownOf(x) ?? -1]?.depth ?? 0
  // Of a crossing that is there now, only whether it is new could not be told: it waits for a person like the new ones.
  // And an issue about data that fails again waits for what crosses: a name that is missing once more is not worse than a duct in a wall.
  const light = (x: ReviewItem): boolean => x.about === 'issue' && x.group === 'back' && x.severity !== 'error'
  const at = (x: ReviewItem): number => place.get(light(x) || (x.about === 'cause' && x.group === 'unknown') ? 'new' : x.group)!
  const rank = (x: ReviewItem): number => (light(x) ? 0.5 : RANK[x.severity])
  // What goes into the ground goes deep, and it is the least surprising: after what crosses in the building.
  const ground = (x: ReviewItem): number => { const c = run?.clashes[shownOf(x) ?? -1]; return Number(!!c && inGround(c)) }
  out.sort((a, b) => at(a) - at(b) || rank(a) - rank(b) || Number(b.about === 'cause') - Number(a.about === 'cause') || ground(a) - ground(b) || depth(b) - depth(a) || b.size - a.size || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
  // A project of one discipline has nothing to be crossed with, and its clashes are only its own copies: not looking for them is still said.
  checked.sure = (checked.problems.state === 'compared' || checked.problems.state === 'first') && !checked.problems.unseen && !checked.problems.unknown && !round.cut && checked.clashes.state === 'searched' && !run?.cut && !checked.waiting && !checked.scale && !checked.built?.unread && !checked.built?.blind && !checked.built?.lost
  return { items: out, checked, held: [...held.values()] }
}

export const reviewOf = (i: ReviewInput): ReviewItem[] => lookOver(i).items
export const checkedOf = (i: ReviewInput): Checked => lookOver(i).checked

/** Of a cause, what is new and, of that, what an earlier version already had. */
function freshOf(list: readonly Entry[], t: ClashTrend): Pick<ReviewItem, 'fresh' | 'against'> {
  const fresh = list.flatMap((e) => (t.now[e.k]?.state === 'new' ? [t.now[e.k]] : [])), back = fresh.flatMap((x) => x.back ?? [])
  return { fresh: fresh.length, ...(fresh.length && t.against ? { against: { ...t.against, ...(back.length ? { back: back.length, in: back[0] } : {}) } } : {}) }
}

// ── Pieces ────────────────────────────────────────────────────────────────────

const heaviest = (l: readonly RoundItem[]): Severity => l.reduce<Severity>((s, x) => (RANK[x.severity] < RANK[s] ? x.severity : s), 'info')
const shown = (l: readonly RoundItem[]): Pick<ReviewItem, 'els' | 'storeys'> => ({ els: l.flatMap((x) => (x.el ? [x.el] : x.some ?? [])).slice(0, MAX_ELS), storeys: [...new Set(l.flatMap((x) => x.el?.storey || []))] })

function ends(r: ClashRun, cause: ClashCause, list: readonly Entry[], whole: boolean): Pick<ReviewItem, 'els' | 'storeys'> {
  const el = (e: ClashElement): RoundElement => ({ g: e.g, n: e.n, c: e.c, ...(e.s ? { storey: e.s } : {}) }), seen = new Set<string>(), els: RoundElement[] = []
  for (const { k } of list) for (const e of [r.clashes[k].a, r.clashes[k].b]) { const id = `${e.d}|${e.g || `${e.n}@${k}`}`; if (els.length < MAX_ELS && !seen.has(id)) { seen.add(id); els.push(el(e)) } }
  return { els, storeys: placesOf(whole ? cause : { ...cause, clashes: list.map(({ k }) => k), storeys: [...new Set(list.flatMap(({ k }) => levelOf(r.clashes[k]) || []))] }, r) }
}

/** The open issue a problem is already in: by its element, its property or, for one of the file, by the rule. */
function heldBy(issues: readonly Issue[], p: Project, stream: string, r: Round): (x: RoundItem) => Issue | undefined {
  const els = new Map<string, Issue>(), keys = new Map<string, Issue>(), file = new Map<string, Issue>(), cells = new Map<string, Issue>()
  for (const i of issues) {
    if (!i.origin || originStream(i.origin, p) !== stream) continue
    if (i.origin.all) for (const k of i.origin.keys ?? []) for (const e of i.elements) cells.set(`${k}|${r.renamed?.[e.g] ?? e.g}`, i)
    for (const e of i.elements) els.set(`${i.origin.rule}|${r.renamed?.[e.g] ?? e.g}`, i)
    for (const k of i.origin.keys ?? []) { if (k.includes('|Property "')) keys.set(k, i); else file.set(i.origin.rule, i) }
  }
  return (x) => {
    const prop = emptyProperty(x)
    if (prop) {
      // Somebody has these elements, not the field: others that have it empty since are asked about.
      const key = `${x.rule}|${prop}`, i = keys.get(key)
      if (!i || !x.ids?.length) return i
      if (x.ids.every((g) => cells.has(`${key}|${g}`))) return cells.get(`${key}|${x.ids[0]}`)
      return i.origin!.all || (x.state === 'new' && i.origin!.deliveryId !== r.id) ? undefined : i
    }
    return x.el?.g ? els.get(`${x.rule}|${x.el.g}`) ?? (x.el.was ? els.get(`${x.rule}|${x.el.was}`) : undefined) : file.get(x.rule)
  }
}
/** The open issue a crossing is already in, by its two elements. */
function heldPairs(issues: readonly Issue[], r: ClashRun, ctx: Ctx): (x: ClashPrint) => Issue | undefined {
  const out = new Map<string, Issue>()
  for (const i of issues) for (const pair of i.clash?.pairs ?? []) {
    const two = endsOf(pair)
    if (!two || two.some((e) => !e.g)) continue
    const id = (e: typeof two[0]): string => `${officialOf(e.stream)}|${r.renamed?.[e.g] ?? ctx.rename(e.g, e.stream) ?? e.g}`
    out.set(joined(id(two[0]), id(two[1])), i)
  }
  return (x) => (out.size ? out.get(joined(`${x.a.s}|${x.a.g}`, `${x.b.s}|${x.b.g}`)) : undefined)
}
/** A family is called after its main element, which may have another id now. */
function familyNow(family: string, ctx: Ctx): string {
  const m = /^(one-element\|[^|]*\|([^|]*)\|)(.*)$/s.exec(family)
  return m ? `${m[1]}${ctx.rename(m[3], m[2]) ?? m[3]}` : family
}

/** Two lines about the same thing written at the same time by two people or in two tabs: both stay, and the screen says that there were two. */
export const atOnce = (d: Decision, log: readonly Decision[], within = 60_000): Decision[] => {
  // A problem of the file has the same key in every model: it is of the discipline it was said in.
  const slot = (x: Decision, p: Print): string => JSON.stringify(p.k === 'problem' ? [x.stream, p.key] : [p.a.s, p.a.g, p.b.s, p.b.g]), slots = new Set(d.prints.map((p) => slot(d, p)))
  return liveOf(log).filter((x) => x.id !== d.id && x.at !== d.at && x.what !== 'undo' && Math.abs(Date.parse(x.at) - Date.parse(d.at)) <= within && (x.what !== d.what || x.by !== d.by || x.why !== d.why) && x.prints.some((p) => slots.has(slot(x, p)))).sort(byTime)
}
