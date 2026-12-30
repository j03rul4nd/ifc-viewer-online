// ─── The round: what happened to every problem ───────────────────────────────
// Pure: two deliveries, what failed in each, their snapshots → a Round.
//
// Every problem of the version before gets exactly one answer, and "fixed" is
// the last one left: the element is still here, the same check ran to its end,
// its list is complete, and the problem is not in it. If any of that is missing
// the answer is `gone` or `unknown`, with its reason. The same the other way
// round for `new`.

import { VALIDATION_PROFILES, type RulesConfig } from '../../../types'
import type { ModelSnapshot, SnapElement } from '../../compare/types'
import type { Issue } from '../issues/model'
import { emptyProperty, failCount, failing, groupOf, isRequirement, issueKey, ownName, streamOf, type Delivery, type Project, type StoredIssue } from '../projects/model'
import { canonClass } from '../../ids/ids-engine-facets'
import { asksOf, type Asks } from './asked'
import { causesOf, namesOf, type AskedThen, type Causes, type RoundRules } from './causes'
import { matchElements, type Elements, type Now, type Was } from './elements'
import { proposeIssues, type Verdict } from './issues'
import { MAX_IDS, MAX_ITEMS, MAX_SOLVED, ROUND_STATES, ROUND_VERSION, type CompareFailure, type Round, type RoundCounts, type RoundElement, type RoundItem, type RoundTimings, type UnknownWhy } from './types'

export interface RoundSide { delivery: Delivery; findings: StoredIssue[] | null; snapshot: ModelSnapshot | null }
export interface RoundInput {
  project: Project
  from: RoundSide | null
  to: RoundSide
  /** Why there are no two snapshots, when there are not. */
  failure?: CompareFailure
  detail?: string
  issues: readonly Issue[]
  at?: string
  timings: RoundTimings
  /** `Round.renamed` of the round before: the ids issues were made with → the ids in `from`. */
  renamed?: Readonly<Record<string, string>>
  /** `Round.gone` of the round before. */
  gone?: readonly string[]
  /** `Round.solved` of the round before. */
  solved?: readonly string[]
  /** Elements to follow besides the ones of the issues, with an id of any version before this one: what somebody decided about, what crossed another model. */
  follow?: readonly string[]
  /** Two versions with others in between (./free): GlobalId in `from` → in `to`, as the versions of the way say it. */
  known?: ReadonlyMap<string, string>
  /** `from` is as the rules of `to` see it, and this is what its own ones said. */
  then?: AskedThen
  /** Why it is not, when the rules were others. */
  notSplit?: RoundRules['why']
}

// ── How each rule writes its findings (workers/validator.worker) ──────────────

const EMPTY_PROPERTY = 'RULE_EMPTY_PROPERTY_VALUE', DUPLICATE = 'RULE_DUPLICATE_GUID'
/** About the file or about a line that is not an element: told apart by the rule alone, their texts carry names and numbers that change. */
const OF_THE_FILE = new Set(['RULE_BROKEN_AGGREGATE', 'RULE_MISSING_PROJECT', 'RULE_MISSING_BUILDING', 'RULE_FILE_DESCRIPTION_MISSING', 'RULE_FILE_AUTHOR_MISSING', 'RULE_ISO19650_AUTHOR_INFO', 'RULE_ISO19650_FILENAME', 'RULE_COORDINATE_OFFSET', 'RULE_INVALID_IFC_VERSION', 'RULE_FILE_SIZE_ANOMALY', 'RULE_UNIT_CONSISTENCY'])
/** One line for the whole model when NO element has it, one line per element when some do. */
const ALL_OR_EACH = new Set(['RULE_MEP_SYSTEM_MISSING', 'RULE_CONNECTED_MEP'])
/** One line per pair of elements; both stop looking at 100 pairs or 800 elements. */
const CLASHES: Readonly<Record<string, RegExp[]>> = {
  RULE_ELEMENT_CLASH: [/^IFC(WALL|SLAB|BEAM|COLUMN|ROOF|FOOTING|PILE|MEMBER|PLATE)(STANDARDCASE)?$/i],
  RULE_CLASH_MEP_STRUCTURAL: [/^IFC(FLOW\w+|PIPESEGMENT|DUCTSEGMENT)$/i, /^IFC(WALL|SLAB|BEAM|COLUMN|FOOTING|PILE|MEMBER|PLATE)(STANDARDCASE)?$/i],
}
const MAX_CLASHES = 100, MAX_CLASH_ELEMENTS = 800
/** These two stop at 500 and do not say so. */
const OPTIONAL = new Set(['RULE_PSET_BOOLEAN_AS_TEXT', 'RULE_EMPTY_PSET']), MAX_OPTIONAL = 500
/** What a rule is set up with: two profiles compare on it only when these are the same. */
const SETTINGS: Readonly<Record<string, ReadonlyArray<keyof RulesConfig>>> = {
  RULE_NAMING_CONVENTION: ['namingConventionPatterns'], RULE_MISSING_PROPERTY_SET: ['requiredPsets'], RULE_MISSING_CLASSIFICATION: ['classificationSystems'], RULE_ISO19650_FILENAME: ['iso19650FilenamePattern'],
  RULE_LOD_PSET_MISSING: ['lodLevel'], RULE_LOD_QUANTITY_MISSING: ['lodLevel'], RULE_LOD_MATERIAL_LAYER_MISSING: ['lodLevel'],
  RULE_PROXY_OVERUSE: ['thresholds'], RULE_COORDINATE_OFFSET: ['thresholds'], RULE_FILE_SIZE_ANOMALY: ['thresholds'],
}

const MEP = /^IFC(FLOW\w+|PIPE\w+|DUCT\w+|CABLE\w+)$/i
/** Elements of an empty field that are described, to say where it is. */
const MAX_SOME = 20

type Kind = 'element' | 'pair' | 'property' | 'file' | 'nameless' | 'more' | 'all'
/** One finding, with what tells it apart. `g`: its element; `h`: the other one of a clash. */
interface Problem { f: StoredIssue; kind: Kind; g: string; h?: string }

const mask = (m: string): string => m.replace(/#?\d+/g, '#')
const firstNumber = (m: string): number | null => { const n = /\d+/.exec(m)?.[0]; return n ? Number(n) : null }

function read(f: StoredIssue, side: 'before' | 'now', els: Elements): Problem {
  if (f.r === EMPTY_PROPERTY) return emptyProperty(f) ? { f, kind: 'property', g: emptyProperty(f) } : { f, kind: 'more', g: '' }
  if (!f.g && ALL_OR_EACH.has(f.r) && f.n === '(model)') return { f, kind: 'all', g: '' }
  // There is one IfcProject: what is wrong in it is wrong in the file, whatever its GlobalId.
  if (OF_THE_FILE.has(f.r) || f.c === 'IfcProject' || (!f.g && (!f.c || f.n === '(model)'))) return { f, kind: 'file', g: '' }
  if (f.r in CLASHES && f.g) {
    // The text names both by STEP number, which is only good inside its own file.
    const steps = [...f.m.matchAll(/\(#(\d+)\)/g)].map((m) => Number(m[1])), other = steps.length === 2 ? els.byStep(side, steps[1])?.globalId : null
    return other ? { f, kind: 'pair', g: f.g, h: other } : { f, kind: 'element', g: f.g }
  }
  if (f.g) return { f, kind: 'element', g: f.g }
  if (f.r === 'RULE_STOREY_ELEVATION_ORDER') {
    // It says the storey by name only.
    const same = els.all(side).filter((e) => e.name === f.n && /^IFCBUILDINGSTOREY$/i.test(e.ifcClass))
    if (same.length === 1 && same[0].globalId) return { f, kind: 'element', g: same[0].globalId }
  }
  return { f, kind: 'nameless', g: '' }
}

// ── What each side can prove about a rule ─────────────────────────────────────

interface List { problems: Problem[]; /** All it found; null = not said. */ total: number | null; kept: number; /** Why "not in the list" proves nothing, or null when it does. */ blind: UnknownWhy | null }

function listOf(s: RoundSide, side: 'before' | 'now', rule: string, mine: Problem[], els: Elements): List {
  const total = failCount(s.delivery, rule), kept = mine.length
  const blind = ((): UnknownWhy | null => {
    if (s.delivery.notRun?.includes(rule)) return 'not-run'
    if (!s.findings && total !== 0) return 'no-findings'
    if (total === null || kept < total || mine.some((p) => p.kind === 'more') || (OPTIONAL.has(rule) && kept >= MAX_OPTIONAL)) return 'list-cut'
    if (rule in CLASHES) {
      const all = els.all(side)
      if (kept >= MAX_CLASHES || !all.length || CLASHES[rule].some((c) => all.filter((e) => c.test(e.ifcClass)).length >= MAX_CLASH_ELEMENTS)) return 'list-cut'
    }
    return null
  })()
  return { problems: mine, total, kept, blind }
}

const profileOf = (key: string): RulesConfig | null => (key.startsWith('profile:') ? VALIDATION_PROFILES.find((p) => `profile:${p.id}` === key)?.rules ?? null : null)
/** Did both versions ask the same about this rule? Two different IDS never do, even under one name. */
export function sameQuestion(a: string, b: string, rule: string): boolean {
  if (a === b) return true
  const x = profileOf(a) as Record<string, unknown> | null, y = profileOf(b) as Record<string, unknown> | null
  if (!x || !y || isRequirement(rule) || x[rule] !== true || y[rule] !== true) return false
  const set = (r: Record<string, unknown>, k: string): string => JSON.stringify(r[k] ?? (k === 'lodLevel' ? 300 : null)).replace(/^(\{\}|\[\])$/, 'null')
  return (SETTINGS[rule] ?? []).every((k) => set(x, k) === set(y, k))
}

// ── One rule ──────────────────────────────────────────────────────────────────

/** Several elements must agree: one gone and it is gone, one unknown and we do not know. */
const allNow = (all: Now[]): Now => all.find((x) => x.at === 'gone') ?? all.find((x) => x.at === 'unknown') ?? all[0]
const allWas = (all: Was[]): Was => all.find((x) => x.at === 'added') ?? all.find((x) => x.at === 'unknown') ?? all[0]
const idsOf = (p: Problem): string[] => (p.h ? [p.g, p.h] : [p.g])

type Out = Omit<RoundItem, 'id'> & { /** The other element of a pair: it goes in the id, or two crossings of one element read the same. */ pair?: string }

function judgeRule(rule: string, before: List | null, after: List, asked: boolean, els: Elements, other: boolean, looks: (g: string, ids: readonly string[], c: string) => boolean, causes: Causes | null = null): Out[] {
  const out: Out[] = []
  const put = (is: RoundItem['state'], now: Problem | null, old: Problem | null, more: Partial<Out> = {}): void => {
    let state = is
    if (old && causes) {
      const asked = causes.asked.has(old.f), unsure = causes.unsure.has(old.f)
      // Nobody had been told of it: that it is not there now is no news to anybody.
      if ((asked || unsure) && !now) return
      if (state === 'same' && asked) { state = 'new'; more = { ...more, asked: true } }
      else if (state === 'same' && unsure) { state = 'unknown'; more = { ...more, why: 'other-check' } }
    }
    const p = (now ?? old)!, x = now ? now.g : null, own = ownName(p.f)
    let el: RoundElement | null = null
    if (p.kind === 'nameless') el = { g: '', n: own, c: p.f.c }
    else if (p.kind === 'element' || p.kind === 'pair') {
      const at = old && !now ? els.now(old.g) : null
      el = els.describe(x ?? (at?.at === 'here' ? at.ids[0] : null), old?.g ?? (now ? was(now.g) : null), p.f, own)
    }
    const changed = el?.g ? els.kindOf(el.g) : undefined
    const h = p.h && (now ? p.h : ((x) => (x.at === 'here' ? x.ids[0] : p.h))(els.now(p.h)))
    out.push({ state, rule, severity: p.f.s, el, m: p.f.m, ...(p.f.v ? { v: p.f.v } : {}), ...(p.f.q ? { q: p.f.q } : {}), ...(h ? { pair: h } : {}), ...(state === 'unknown' && !now ? { old: true as const } : {}), ...more, ...(changed && changed !== 'unchanged' ? { changed } : {}) })
  }
  const was = (h: string): string | null => { const w = els.was(h); return w.at === 'was' ? w.ids[0] : null }
  const size = (p: Problem): number => groupOf(p.f) || 1

  // An empty field is one line for all that have it: which ones they are is in the models.
  const fields = new Map<Problem, Field | null>()
  const fieldOf = (p: Problem): Field | null => { let f = fields.get(p); if (f === undefined) { f = other ? null : fieldIn(els, p.g); fields.set(p, f) } return f }
  const line = (ids: readonly string[], n: number, m: string): Partial<Out> => ({ m: withCount(m, n), ids: [...ids], some: ids.slice(0, MAX_SOME).map((g) => els.describe(g, null, { c: '' }, '')) })

  const news = after.problems
  if (!before) { for (const p of news) put('new', p, null, p.kind === 'property' ? { count: { before: null, after: size(p) }, ...((f) => (f?.now.length ? line(f.now, size(p), p.f.m) : {}))(fieldOf(p)) } : p.kind === 'all' || p.kind === 'more' ? { count: { before: null, after: firstNumber(p.f.m) } } : {}); return out }

  // 1. The same problem in both.
  const takenOld = new Set<Problem>(), takenNew = new Set<Problem>()
  const pair = (a: Problem, b: Problem): void => { takenOld.add(a); takenNew.add(b) }
  const by = (list: Problem[], key: (p: Problem) => string | null): Map<string, Problem[]> => { const m = new Map<string, Problem[]>(); for (const p of list) { const k = key(p); if (k === null) continue; const a = m.get(k); if (a) a.push(p); else m.set(k, [p]) } return m }
  const same: Array<[Problem, Problem]> = [], unclear: Array<[Problem, Problem]> = []
  if (!other) {
    const sameKey = (kinds: Kind[], key: (p: Problem) => string): void => {
      const is = (p: Problem): string | null => (kinds.includes(p.kind) ? key(p) : null), now = by(news, is)
      for (const [k, list] of by(before.problems, is)) for (const a of list) { const b = now.get(k)?.shift(); if (b) { pair(a, b); same.push([a, b]) } }
    }
    sameKey(['property'], (p) => p.g); sameKey(['file'], () => ''); sameKey(['nameless'], (p) => issueKey(p.f))
    // Elements: by where the old one is now. Same text first, then whatever is left on the same element.
    const now = by(news, (p) => (p.kind === 'element' ? p.g : null)), pairs = by(news, (p) => (p.h ? [p.g, p.h].sort().join('|') : null))
    for (const exact of [true, false]) for (const a of before.problems) {
      if (takenOld.has(a) || (a.kind !== 'element' && a.kind !== 'pair')) continue
      const places = idsOf(a).map(els.now)
      // Nobody can say which of the copies was which, but it is one problem, not two.
      const repeated = places.some((x) => x.at === 'unknown' && x.why === 'repeated-id') && rule !== DUPLICATE
      const ids = repeated || rule === DUPLICATE ? [[a.g], [a.h ?? '']] : places.map((x) => (x.at === 'here' ? x.ids : []))
      const found = a.h
        ? ids[0].flatMap((x) => ids[1].flatMap((y) => pairs.get([x, y].sort().join('|')) ?? []))
        : ids[0].flatMap((x) => now.get(x) ?? [])
      const b = found.find((p) => !takenNew.has(p) && (!exact || mask(p.f.m) === mask(a.f.m)))
      // A missing property set is one line for each set: another one missing is another problem.
      if (!b || (!exact && rule === 'RULE_MISSING_PROPERTY_SET')) continue
      pair(a, b); (repeated ? unclear : same).push([a, b])
    }
  }
  for (const [a, b] of same) {
    const f = a.kind === 'property' ? fieldOf(b) : null
    if (!f?.now.length || !f.before.length) { put('same', b, a, a.kind === 'property' ? { count: { before: size(a), after: size(b) } } : {}); continue }
    // "222 before, 222 now" can be two filled in and two new ones.
    const n = Math.max(0, size(b) - f.fresh.length)
    if (f.still.length) put('same', b, a, { count: { before: size(a), after: n }, ...line(f.still, n, b.f.m) })
    if (f.fresh.length) put('new', b, null, { count: { before: 0, after: f.fresh.length }, ...line(f.fresh, f.fresh.length, b.f.m) })
    if (f.filled.length) put('fixed', null, a, { count: { before: f.filled.length, after: 0 }, m: withCount(a.f.m, f.filled.length) })
    if (f.dropped.length) put('unknown', null, a, { why: 'field-gone', count: { before: f.dropped.length, after: null }, m: withCount(a.f.m, f.dropped.length) })
    if (f.nothing.length) put('unknown', null, a, { why: 'says-nothing', count: { before: f.nothing.length, after: null }, m: withCount(a.f.m, f.nothing.length) })
  }
  for (const [a, b] of unclear) put('unknown', b, a, { why: 'repeated-id' })

  // 2. "None of them has it" against "these do not have it": the line for all speaks for each.
  const allOld = before.problems.find((p) => p.kind === 'all'), allNew = news.find((p) => p.kind === 'all')
  if ((allOld || allNew) && !other) {
    const each = (l: List, all: Problem | undefined): number => (all ? firstNumber(all.f.m) ?? 0 : l.problems.length)
    const count = { before: before.blind ? null : each(before, allOld), after: after.blind ? null : each(after, allNew) }
    // Without a pipe left in the file, nobody connected them.
    const all = els.all('now'), anyMep = !all.length || all.some((e) => MEP.test(e.ifcClass))
    if (allOld) takenOld.add(allOld)
    if (allNew) takenNew.add(allNew)
    if (allOld && allNew) put('same', allNew, allOld, { count })
    else if (allOld) put(!asked || after.blind ? 'unknown' : news.length ? 'same' : anyMep ? 'fixed' : 'unknown', null, allOld, { count, ...(!asked ? { why: 'other-check' as const } : after.blind ? { why: after.blind } : news.length || anyMep ? {} : { why: 'not-asked' as const }) })
    else if (allNew) put(before.problems.length ? 'same' : !asked || before.blind ? 'unknown' : 'new', allNew, null, { count, ...(before.problems.length ? {} : !asked ? { why: 'other-check' as const } : before.blind ? { why: before.blind } : {}) })
    if (asked && allOld && !allNew) for (const b of news) if (!takenNew.has(b) && els.was(b.g).at === 'was') { takenNew.add(b); put('same', b, null) }
    if (asked && allNew && !allOld) for (const a of before.problems) if (!takenOld.has(a) && els.now(a.g).at === 'here') { takenOld.add(a); put('same', null, a) }
  }

  // 3. Failed before and is not in the list now.
  let lost = 0
  const blindNow: UnknownWhy | null = !asked ? 'other-check' : after.blind, blindBefore: UnknownWhy | null = !asked ? 'other-check' : before.blind
  for (const a of before.problems) {
    if (takenOld.has(a)) continue
    let x: Now = { at: 'here', ids: [] }, count: RoundItem['count']
    if (a.kind === 'more') { put('unknown', null, a, { why: 'list-cut', count: { before: firstNumber(a.f.m), after: firstNumber(news.find((p) => p.kind === 'more')?.f.m ?? '') ?? (after.blind ? null : 0) } }); lost++; continue }
    if (other) x = { at: 'unknown', why: 'other-model' }
    else if (a.kind === 'property') {
      // The line is of everything that had it: one of them still here is enough, the list says nobody fails.
      const all = fieldOf(a)?.before ?? [], at = (all.length ? all : a.f.g ? [a.f.g] : []).map(els.now)
      x = at.find((y) => y.at === 'here') ?? at.find((y) => y.at === 'unknown') ?? at[0] ?? { at: 'unknown', why: 'no-snapshot' }
    } else if (a.kind === 'nameless') x = { at: 'unknown', why: 'not-recognised' }
    else if (a.kind === 'element' && rule === DUPLICATE) {
      const n = els.times(a.g).now, y = els.now(a.g)
      x = n === 1 ? { at: 'here', ids: [a.g] } : n === 0 && y.at === 'unknown' && y.why === 'repeated-id' ? (els.model.guidRegenerated || els.model.notCompared.notRecognised?.before ? { at: 'unknown', why: 'not-recognised' } : { at: 'gone' }) : y
    } else if (a.kind === 'element' || a.kind === 'pair') x = allNow(idsOf(a).map(els.now))
    const f = a.kind === 'property' && !blindNow ? fieldOf(a) : null
    if (f?.before.length) {
      if (f.filled.length) put('fixed', null, a, { count: { before: f.filled.length, after: 0 }, m: withCount(a.f.m, f.filled.length) })
      if (f.dropped.length) put('unknown', null, a, { why: 'field-gone', count: { before: f.dropped.length, after: null }, m: withCount(a.f.m, f.dropped.length) })
      if (f.nothing.length) put('unknown', null, a, { why: 'says-nothing', count: { before: f.nothing.length, after: null }, m: withCount(a.f.m, f.nothing.length) })
      if (f.filled.length || f.dropped.length || f.nothing.length) continue
    }
    if (a.kind === 'property') count = { before: size(a), after: x.at === 'gone' ? 0 : blindNow || x.at === 'unknown' ? null : 0 }
    const extra = count ? { count } : {}
    if (x.at === 'gone') put('gone', null, a, extra)
    else if (blindNow || x.at === 'unknown') { lost++; put('unknown', null, a, { why: blindNow ?? (x as { why: UnknownWhy }).why, ...extra }) }
    else if (a.kind === 'property' && !f?.before.length) put('unknown', null, a, { why: 'no-snapshot', ...extra, count: { before: size(a), after: 0 } })
    else if ((a.kind === 'element' || a.kind === 'pair') && (!looks(a.g, x.ids, a.f.c) || (!!a.h && !looks(a.h, ((y) => (y.at === 'here' ? y.ids : []))(els.now(a.h)), '')))) put('unknown', null, a, { why: 'not-asked' })
    else if (rule === 'RULE_EMPTY_NAME' && x.at === 'here' && x.ids.some((g) => saysNothing(els.describe(g, null, { c: '' }, '').n))) put('unknown', null, a, { why: 'says-nothing' })
    else put('fixed', null, a, extra)
  }
  lost += unclear.length

  // 4. Fails now and was not in the list before.
  for (const b of news) {
    if (takenNew.has(b)) continue
    if (b.kind === 'more') { if (!before.problems.some((p) => p.kind === 'more')) put('unknown', b, null, { why: 'list-cut', count: { before: before.blind ? null : 0, after: firstNumber(b.f.m) } }); continue }
    const x: Was = other ? { at: 'unknown', why: 'other-model' }
      : b.kind === 'element' && rule === DUPLICATE ? { at: 'was', ids: [] }
        : b.kind === 'element' || b.kind === 'pair' ? allWas(idsOf(b).map(els.was)) : b.kind === 'nameless' ? { at: 'unknown', why: 'not-recognised' } : { at: 'was', ids: [] }
    const extra = b.kind === 'property' ? { count: { before: blindBefore ? null : 0, after: size(b) }, ...((f) => (f?.now.length ? line(f.now, size(b), b.f.m) : {}))(fieldOf(b)) } : {}
    // It did not exist: it cannot have failed, whatever was asked then.
    if (x.at === 'added') put('new', b, null, extra)
    else if (blindBefore) put('unknown', b, null, { why: blindBefore, ...extra })
    // Not recognised, and one that failed before is missing: it may be that one.
    else if (x.at === 'unknown' && lost) put('unknown', b, null, { why: x.why, ...extra })
    else put('new', b, null, extra)
  }
  return out
}

const PROPERTY = /^Property "(.*)" in Pset "(.*)"$/
type Cell = 'empty' | 'filled' | 'none' | 'nothing'
/** "-", "?", "...": written, without a letter or a number in it. */
const saysNothing = (v: unknown): boolean => typeof v === 'string' && !!v.trim() && !/[\p{L}\p{N}]/u.test(v)
/** What an element has in a field, written 'Property "x" in Pset "y"'. */
function cellOf(e: SnapElement | undefined, set: string, name: string): Cell {
  const has = e?.psets[set]
  if (!has || !Object.prototype.hasOwnProperty.call(has, name)) return 'none'
  const v = has[name]
  return v === null || (typeof v === 'string' && (!v.trim() || v === 'Unknown')) ? 'empty' : saysNothing(v) ? 'nothing' : 'filled'
}
interface Field {
  /** GlobalIds that have it empty: in the version before (with the ones of then), and now. */
  before: string[]; now: string[]
  /** Empty then and now; empty only now; filled in since; without the field since; with something in it that says nothing. With the ids of now. */
  still: string[]; fresh: string[]; filled: string[]; dropped: string[]; nothing: string[]
}
/** Null when one of the two models, or the only one there is, could not be read. */
function fieldIn(els: Elements, key: string): Field | null {
  const m = PROPERTY.exec(key), was = els.all('before'), is = els.all('now')
  if (!m || !is.length) return null
  const empty = (l: readonly SnapElement[]): string[] => [...new Set(l.flatMap((e) => (e.globalId && cellOf(e, m[2], m[1]) === 'empty' ? [e.globalId] : [])))]
  const f: Field = { before: empty(was), now: empty(is), still: [], fresh: [], filled: [], dropped: [], nothing: [] }, then = new Set(f.before), by = new Map(is.map((e) => [e.globalId ?? '', e]))
  for (const g of f.now) { const w = els.was(g); (w.at === 'was' ? w.ids.some((x) => then.has(x)) : w.at === 'unknown' ? then.size > 0 : false) ? f.still.push(g) : f.fresh.push(g) }
  for (const g of f.before) { const x = els.now(g); if (x.at !== 'here') continue; const c = x.ids.map((y) => cellOf(by.get(y), m[2], m[1])); if (c.includes('empty')) continue; f[c.includes('nothing') ? 'nothing' : c.includes('filled') ? 'filled' : 'dropped'].push(x.ids[0]) }
  return f
}
/** The checker's sentence, for another number of elements. */
const withCount = (m: string, n: number): string => m.replace(/(?: \(\d+ elements\))?\.?$/, n > 1 ? ` (${n} elements).` : '.')

// ── Elements followed from one version to the next ────────────────────────────

type Way = Required<Pick<Round, 'renamed' | 'gone' | 'lost'>>
/** Nothing is taken for certain because nobody complained: an id that is in neither file is lost, with its reason, until it is seen again. */
function follow(i: RoundInput, els: Elements): Way {
  const out: Way = { renamed: {}, gone: [], lost: {} }, { from, to } = i, had = new Set(i.gone)
  if (!from || !i.follow?.length) return out
  const idsOf = (s: RoundSide): Set<string> => new Set([...(s.snapshot?.elements ?? []).flatMap((e) => e.globalId || []), ...(s.findings ?? []).flatMap((f) => f.g || [])])
  const before = idsOf(from), now = idsOf(to)
  for (const g of new Set(i.follow)) {
    const was = i.renamed?.[g] ?? g
    // An id born in this very version (decided in it, and compared again): there is no way to walk.
    if (was === g && now.has(g) && !before.has(g) && !had.has(g)) continue
    const x = els.now(was)
    if (x.at === 'here' && x.ids.length === 1) { if (x.ids[0] !== g) out.renamed[g] = x.ids[0]; continue }
    if (was !== g) out.renamed[g] = was
    if (x.at === 'gone' || (x.at === 'unknown' && had.has(was) && !now.has(was))) out.gone.push(was)
    else out.lost[g] = x.at === 'unknown' ? x.why : 'not-recognised'
  }
  return out
}

// ── All of it ─────────────────────────────────────────────────────────────────

const RANK = { error: 0, warning: 1, info: 2 }

export interface Comparison { round: Round; /** The proposals again, for the issues as they are stored now. */ propose(issues: readonly Issue[]): Round; /** How many problems of some rules have a state, all of them and not only the ones kept. */ count(state: RoundItem['state'], ofRule: (rule: string) => boolean): number }

/** The work of a round once; the issues can be looked at again without repeating it. */
export function compareVersions(i: RoundInput): Comparison {
  const { from, to, project } = i, failure = i.failure ?? (!from ? 'first' : from.snapshot && to.snapshot ? null : 'unreadable')
  const guids = (s: RoundSide | null): Set<string> => new Set((s?.findings ?? []).flatMap((f) => f.g || []))
  const els = matchElements({ before: from?.snapshot ?? null, after: to.snapshot, failedBefore: guids(from), failsNow: guids(to), failure, detail: i.detail, known: i.known })
  const other = els.model.failure === 'other-model'

  const group = (s: RoundSide, side: 'before' | 'now'): Map<string, Problem[]> => {
    const m = new Map<string, Problem[]>()
    for (const f of s.findings ?? []) { const p = read(f, side, els), a = m.get(f.r); if (a) a.push(p); else m.set(f.r, [p]) }
    return m
  }
  const old = from ? group(from, 'before') : null, now = group(to, 'now')
  const rules = new Set([...(old?.keys() ?? []), ...now.keys(), ...(from ? failing(from.delivery).map(([r]) => r) : []), ...failing(to.delivery).map(([r]) => r)])
  const lists = new Map<string, List>(), listNow = (rule: string): List => { let l = lists.get(rule); if (!l) { l = listOf(to, 'now', rule, now.get(rule) ?? [], els); lists.set(rule, l) } return l }

  // What the checks look at: with the element as it is now or, when the model could not be read, with the class it has in another problem.
  const asks: Asks = asksOf(project.check), isNowAt = new Map(els.all('now').map((e) => [e.globalId ?? '', e])), failed = new Map((to.findings ?? []).map((f) => [f.g ?? '', f.c])), wasClass = new Map(els.all('before').map((e) => [e.globalId ?? '', e.ifcClass]))
  // A repeated name is looked for among the same class: with the other one exported as another class, it is still repeated.
  const named = new Map<string, Set<string>>(), nameOf = (e: SnapElement): string => `${e.storey ?? ''}|${e.name?.trim() ?? ''}`
  for (const e of isNowAt.values()) if (e.name?.trim()) { const k = nameOf(e); named.set(k, (named.get(k) ?? new Set()).add(canonClass(e.ifcClass))) }
  // It is looked for storey by storey: two that are in none now, and still have one name, are repeated and nobody looks.
  const adrift = new Map<string, number>(), looseOf = (e: SnapElement): string => `${canonClass(e.ifcClass)}|${e.name?.trim() ?? ''}`
  for (const e of isNowAt.values()) if (!e.storey && e.name?.trim()) adrift.set(looseOf(e), (adrift.get(looseOf(e)) ?? 0) + 1)
  const asksNow = (rule: string, c: string, ids: readonly string[]): boolean => !(rule === 'RULE_DUPLICATE_NAME' && ids.some((x) => { const e = isNowAt.get(x); return !!e && ((named.get(nameOf(e))?.size ?? 0) > 1 || (!e.storey && (adrift.get(looseOf(e)) ?? 0) > 1)) })) && (!ids.length || ids.some((x) => asks(rule, c, isNowAt.get(x) ?? failed.get(x))))
  // The ids of an empty field are kept while they are not too many for this browser.
  let room = MAX_IDS
  const slim = (o: Out): Out => { if (!o.ids || (room -= o.ids.length) >= 0) return o; const { ids: _, ...rest } = o; return rest }

  const causes = i.then && from?.findings ? causesOf(i.then, { delivery: from.delivery, findings: from.findings }) : null
  const items: RoundItem[] = [], used = new Map<string, number>()
  const add = ({ pair, ...o }: Out, k: string): void => { const key = pair ? `${k}~${pair}` : k, n = used.get(key) ?? 0; used.set(key, n + 1); items.push({ id: n ? `${key}|${n}` : key, ...o }) }
  for (const rule of rules) {
    const before = from && old ? listOf(from, 'before', rule, old.get(rule) ?? [], els) : null, after = listNow(rule)
    const looks = (g: string, ids: readonly string[], c: string): boolean => asksNow(rule, wasClass.get(g) || c, ids)
    for (const o of judgeRule(rule, before, after, !from || sameQuestion(from.delivery.checkKey, to.delivery.checkKey, rule), els, other, looks, causes))
      add(slim(o), `${rule}|${o.el?.g || o.el?.n || (o.count && emptyProperty(o)) || ''}`)
    // The ones that were counted and not kept: one line says how many.
    const missing = (l: List | null): number => Math.max(0, (l?.total ?? l?.kept ?? 0) - (l?.kept ?? 0)), a = missing(before), b = missing(after)
    if (a || b) {
      const none = (a && !from?.findings) || (b && !to.findings)
      add({ state: 'unknown', why: none ? 'no-findings' : 'list-cut', rule, severity: after.problems[0]?.f.s ?? before?.problems[0]?.f.s ?? (isRequirement(rule) ? 'error' : 'warning'), el: null, m: '', count: { before: before ? a : null, after: b } }, `${rule}|not-kept`)
    }
  }
  // Half a file does not show what was fixed: what is missing may be in the other half.
  const torn = i.detail === 'cut-short'
  if (torn) for (const x of items) if (x.state === 'fixed') { x.state = 'unknown'; x.why = 'no-snapshot' }
  const order = Object.fromEntries(ROUND_STATES.map((s, n) => [s, n])) as RoundCounts
  items.sort((a, b) => order[a.state] - order[b.state] || RANK[a.severity] - RANK[b.severity] || (a.rule < b.rule ? -1 : a.rule > b.rule ? 1 : 0))
  // Fixed once, by its id of now: an export can change it.
  const solved = new Set((i.solved ?? []).map((k) => { const at = k.lastIndexOf('|'), [g, ...rest] = k.slice(at + 1).split('~'), x = els.now(g); return x.at === 'here' && x.ids.length === 1 ? [k.slice(0, at + 1) + x.ids[0], ...rest].join('~') : k }))
  for (const x of items) if (x.el?.g) { if (x.state === 'fixed') solved.add(x.id); else if (x.state === 'new' && solved.has(x.id) && !x.asked) x.again = true; if (x.state === 'new' || x.state === 'same' || x.state === 'gone') solved.delete(x.id) }
  const counts: RoundCounts = { fixed: 0, same: 0, new: 0, gone: 0, unknown: 0 }
  for (const x of items) counts[x.state]++

  const were = i.then?.delivery ?? (from && from.delivery.checkKey !== to.delivery.checkKey ? from.delivery : null)
  const told: Round['rules'] = were ? { key: were.checkKey, ...(were.rules ? { name: were.rules } : {}), split: !!causes, asked: items.filter((x) => x.asked).length, ...(causes ? causes.dropped.length ? { dropped: causes.dropped.length, from: namesOf(causes.dropped) } : {} : { why: i.notSplit ?? 'no-rules' }) } : undefined

  // ── What the issues ask: does this still fail on this element? ──
  const failsOn = new Map<string, Set<string>>()
  const failsAt = (rule: string): Set<string> => { let s = failsOn.get(rule); if (!s) { s = new Set((now.get(rule) ?? []).flatMap((p) => (p.kind === 'property' ? p.f.g ?? [] : p.kind === 'element' || p.kind === 'pair' ? idsOf(p) : []))); failsOn.set(rule, s) } return s }
  const verdict: Verdict = {
    isGone: (g) => els.now(g).at === 'gone',
    isHere: (g) => els.now(g).at === 'here',
    blind: (rule) => listNow(rule).blind,
    count: (rule) => listNow(rule).total,
    isProperty: (rule) => rule === EMPTY_PROPERTY,
    field(rule, keys, g) {
      const x = els.now(g)
      if (x.at !== 'here') return { state: x.at, ids: [] }
      const said = keys.flatMap((k) => { const m = PROPERTY.exec(k.slice(rule.length + 1)); return m ? x.ids.map((y) => cellOf(isNowAt.get(y), m[2], m[1])) : [] })
      return { state: said.includes('empty') ? 'left' : listNow(rule).blind === 'not-run' || torn || !said.includes('filled') ? 'unknown' : 'fixed', ids: x.ids }
    },
    element(rule, g, c) {
      const x = els.now(g)
      if (rule === DUPLICATE) return failsAt(rule).has(g) ? { state: 'left', ids: [g] } : els.times(g).now === 1 && !listNow(rule).blind ? { state: 'fixed', ids: [g] } : { state: 'unknown', ids: [] }
      if (x.at === 'gone') return { state: 'gone', ids: [] }
      if (x.at === 'unknown') return { state: 'unknown', ids: [] }
      return { state: x.ids.some((y) => failsAt(rule).has(y)) ? 'left' : listNow(rule).blind || torn || !asksNow(rule, c, x.ids) ? 'unknown' : 'fixed', ids: x.ids }
    },
    key(rule, key) {
      const list = listNow(rule).problems, rest = key.slice(rule.length + 1)
      if (rule === EMPTY_PROPERTY && rest.startsWith('Property "')) {
        if (other) return 'unknown'
        const f = fieldIn(els, rest), listed = list.some((p) => p.kind === 'property' && p.g === rest)
        // All that had it empty in the version before have it now, and others do not: it is not the same problem.
        if (listed && f?.before.length && f.filled.length && f.now.length && !f.still.length && !f.dropped.length) return 'fixed'
        if (listed) return 'left'
        if (f?.before.length && f.before.every((x) => els.now(x).at === 'gone')) return 'gone'
        // Filled in, and in none of them taken out instead.
        return !listNow(rule).blind && f?.filled.length && !f.dropped.length ? 'fixed' : 'unknown'
      }
      const c = rest.slice(0, Math.max(0, rest.indexOf('|'))), ofFile = OF_THE_FILE.has(rule) || !c || c === 'IfcProject' || rest.split('|')[1] === '(model)'
      if (list.some((p) => (ofFile ? p.kind === 'file' || p.kind === 'all' : issueKey(p.f) === key))) return 'left'
      return !ofFile || other || torn || listNow(rule).blind || (ALL_OR_EACH.has(rule) && list.length > 0) ? 'unknown' : 'fixed'
    },
    follow: (g) => { const x = els.now(g); return x.at === 'here' && x.ids.length === 1 ? x.ids[0] : null },
  }

  const base: Round = {
    v: ROUND_VERSION, id: to.delivery.id, projectId: project.id, fromId: from?.delivery.id ?? null, checkKey: to.delivery.checkKey, stream: streamOf(to.delivery), at: i.at ?? new Date().toISOString(),
    items: items.slice(0, MAX_ITEMS), counts, ...(items.length > MAX_ITEMS ? { cut: true } : {}), ...(solved.size ? { solved: [...solved].slice(-MAX_SOLVED) } : {}), model: els.model, proposals: [], quantities: els.quantities ?? null, ...(told ? { rules: told } : {}), timings: i.timings,
  }
  const way = follow(i, els)
  const propose = (issues: readonly Issue[]): Round => {
    const said = proposeIssues({ project, delivery: to.delivery, issues, verdict, renamed: i.renamed ?? {}, gone: i.gone }), renamed = { ...way.renamed, ...said.renamed }, gone = [...new Set([...said.gone, ...way.gone])]
    return { ...base, proposals: said.proposals, ...(Object.keys(said.doubts).length ? { doubts: said.doubts } : {}), ...(Object.keys(renamed).length ? { renamed } : {}), ...(gone.length ? { gone } : {}), ...(Object.keys(way.lost).length ? { lost: way.lost } : {}) }
  }
  return { round: propose(i.issues), propose, count: (state, ofRule) => items.filter((x) => x.state === state && ofRule(x.rule)).length }
}

export const buildRound = (i: RoundInput): Round => compareVersions(i).round
