// ─── Workspace projects: the model of record ─────────────────────────────────
// A project groups the deliveries of one model. Each delivery is a real check
// of a real file: its score, what it found, the file's SHA-256, and what
// changed against the delivery before it. Pure functions `(projects, …) →
// projects`, so the screen, the tests and a server store share the rules.

import { getRuleLabel, type ValidationIssue } from '../../../types'
import { leftOutOf } from '../../rule-cuts'
import { readPrices } from '../round/cost'
import type { PriceList } from '../round/cost-types'
import { backWith, isOption, lineOf, lineParts, official, officialOf, readLines, type Line } from './lines'

/** What every delivery of a project is checked against. */
export type ProjectCheck =
  | { kind: 'profile'; id: string }
  /** `set`: the user's own rules it was made from (see ../rules/store). */
  | { kind: 'ids'; name: string; xml: string; set?: { id: string; version: number } }

export interface IdsOutcome { passed: number; failed: number; total: number; failing: Array<{ name: string; failed: number }> }

export interface Delivery {
  id: string
  label: string
  /** ISO date and time of the check. */
  at: string
  fileName: string
  size: number
  sha256: string
  score: number
  total: number
  errors: number
  warnings: number
  byRule: Record<string, number>
  newIssues: number
  fixedIssues: number
  ids?: IdsOutcome
  /** Key of the check it ran with: two deliveries compare fairly only when it matches. */
  checkKey: string
  /** The name of the rules it was checked with. Absent in a profile, whose key says it, and in the ones checked before it was kept. */
  rules?: string
  /** When it was checked, if it was again after it arrived (../round/recheck). */
  checked?: string
  /** What it said when it was checked with other rules, the last one at the end: a check takes the place of another, and never erases it. */
  was?: PastCheck[]
  note?: string
  /** The file in Files (lib/workspace/cde), while it is kept on this device. */
  fileId?: string
  /**
   * Discipline of a project that has several ('S', 'M'…): each one is its own
   * chain of versions. Absent in the project's own chain, which is every
   * delivery saved before La Ronda (lib/workspace/round).
   */
  stream?: string
  /** Version it was made from, when it is not the one before it: a chosen option. */
  from?: string
  /** Rules that did not run to the end: no problems of theirs does not mean fixed. */
  notRun?: string[]
  /** Discipline its elements point to, for a name that does not say it (round/facts). */
  trade?: string
  /** GlobalId of its IfcProject: how the next version of the same model is recognised. */
  gid?: string
  /** The version before it is another one now (../round/separate) and the two were not compared yet: newIssues and fixedIssues say nothing. */
  recount?: true
}

/** All that a check says of a version, and nothing of the version itself. */
const CHECKED = ['checkKey', 'rules', 'score', 'total', 'errors', 'warnings', 'byRule', 'ids', 'notRun', 'newIssues', 'fixedIssues', 'recount', 'checked'] as const
export type PastCheck = Pick<Delivery, (typeof CHECKED)[number]>

/** What moving versions to another project changed, to take them back and to finish it when it was cut short (../round/separate). */
export interface Split {
  /** Projects they left and went to. The same one: they went to another discipline of it. */
  from: string
  to: string
  /** The discipline they went to, when it is another one. */
  trade?: string
  /** The project was made for them: taking them back takes it away. */
  made?: true
  at: string
  /** The versions that moved, in order. */
  ids: string[]
  /** The deliveries each project had, in order, and when it was last changed. */
  before: { from: string[]; to: string[] }
  updated: { from: string; to: string }
  /** Every version whose label, count or version before may have changed, as it was. */
  was: Record<string, Pick<Delivery, 'label' | 'newIssues' | 'fixedIssues' | 'recount' | 'stream'>>
  /** The options made from the versions that moved, that went with them: what each one was called and what it is called there. */
  options?: Array<[string, string]>
  /** Names of the two projects then: their folders in Files. */
  names: [string, string]
  /** What goes with them and does not say of which version it is: issues, tasks and scenes. */
  issues?: string[]; work?: number[]; scenes?: string[]
  /** The versions are in their place and something else is not yet. */
  todo?: true
}

/** What the project does with its issues when a delivery arrives (../issues/follow-up). */
export interface FollowUp {
  /** Which failing rules become an issue. */
  open: 'none' | 'errors' | 'all'
  assignee: string
  /** Days until they are due, or null for no date. */
  days: number | null
  /** Fixed ones become resolved, and resolved ones that still fail open again. */
  sync: boolean
}
/** Null when it would do nothing, or is not one. */
export function readFollowUp(v: unknown): FollowUp | null {
  const f = v as FollowUp
  if (!f || typeof f !== 'object') return null
  const open = f.open === 'errors' || f.open === 'all' ? f.open : 'none', sync = f.sync === true
  if (open === 'none' && !sync) return null
  return { open, sync, assignee: clean(str(f.assignee) ? f.assignee : '', 120), days: num(f.days) && f.days >= 0 ? Math.min(365, Math.round(f.days)) : null }
}

export interface Project {
  id: string
  name: string
  client: string
  discipline: string
  check: ProjectCheck
  /** Lowest Health Score a delivery may have, or null when there is no minimum. */
  minScore: number | null
  created: string
  updated: string
  archived?: boolean
  /** Made by the app to try it (../example): said wherever it appears, and no file of the person goes into it. */
  example?: true
  onDelivery?: FollowUp
  /** What the person pays for each kind of element: for the cost of a version (../round/cost). */
  prices?: PriceList
  /** The last versions that came here from another project. */
  split?: Split
  /** Versions that came back here, while the rest follows them. */
  unsplit?: Split
  /** Options being tried and parts of the building, by their chain (./lines). */
  lines?: Line[]
  deliveries: Delivery[]
}

export const MAX_PROJECTS = 200
export const MAX_DELIVERIES = 100
/** Issues kept per delivery for comparing; the counts are always complete. */
export const MAX_STORED_ISSUES = 20_000

/** One issue as stored: short keys, there can be thousands. */
export interface StoredIssue { r: string; s: 'error' | 'warning' | 'info'; g: string | null; c: string; n: string; m: string; /** The value it has, when an IDS asks for another. Not in the ones checked before it was kept. */ v?: string; /** And what it asks for: of what, and which value when it says one. */ q?: [string, string] }

/** The element's own name: the validator writes a stand-in, in English, when there is none or when one line speaks for many. */
export const ownName = (i: Pick<StoredIssue, 'n'>): string => (/^\((empty|unnamed|\d+ elements)\)$/.test(i.n) ? '' : i.n)
/** How many elements one line speaks for; 0 when it is about one. */
export const groupOf = (i: Pick<StoredIssue, 'n'>): number => Number(/^\((\d+) elements\)$/.exec(i.n)?.[1] ?? 0)

/** "Property X in Pset Y", without how many elements; '' for any other finding. */
export const emptyProperty = (i: Pick<StoredIssue, 'm'>): string => /^(Property ".*" in Pset ".*") has an empty or null value/.exec(i.m)?.[1] ?? ''

export const toStored = (i: ValidationIssue): StoredIssue => ({ r: i.ruleId, s: i.severity, g: i.globalId, c: i.ifcClass, n: i.elementName, m: i.message })

// ── What an IDS asked for and did not get ─────────────────────────────────────
// Kept next to the rule issues under the name of its specification, and apart
// from the score and its counts, which are only about the rules.

const REQ = 'ids:'
/** What is written of a requirement that has to have at least one, when the model has none: it is of no element. */
export const ABSENT = 'specRequiredButAbsent'
export const isRequirement = (rule: string): boolean => rule.startsWith(REQ)
/** A failing specification's own name, or the label of a rule. */
export const ruleName = (rule: string, locale: string): string => (isRequirement(rule) ? rule.slice(REQ.length) : getRuleLabel(rule, locale))

interface FailedSpec { name: string; failures: ReadonlyArray<{ expressId: number; ifcClass: string; name: string; globalId?: string | null; reasons: ReadonlyArray<{ code: string; found?: string; params?: Record<string, string | number> }> }> }
const askedOf = (r?: { code: string; params?: Record<string, string | number> }): Pick<StoredIssue, 'q'> => (r?.params?.what ? { q: [String(r.params.what).slice(0, 200), r.code === 'wrongValue' ? String(r.params.expected ?? '').slice(0, 300) : ''] } : {})
/** Below what a round keeps (MAX_ITEMS), so the rules of the project always have room too. */
const MAX_REQUIRED = 15_000
/** How many of each fit, so that a rule that fails everywhere does not push out the ones after it. */
export function shareOut(counts: readonly number[], max: number): number {
  let left = max, share = 0
  const sorted = [...counts].sort((a, b) => a - b)
  for (let i = 0; i < sorted.length; i++) { share = Math.floor(left / (sorted.length - i)); if (sorted[i] > share) return share; left -= sorted[i] }
  return max
}
/** An element without a name comes as its STEP number, which changes on every export: left out. */
export const fromSpecs = (specs: readonly FailedSpec[], className: (upper: string) => string | undefined = () => undefined, max = MAX_REQUIRED): StoredIssue[] => {
  const most = shareOut(specs.map((s) => s.failures.length), max)
  return specs.flatMap((s) => s.failures.slice(0, most).map((f): StoredIssue => ({ r: REQ + s.name, s: 'error', g: f.globalId || null, c: className(f.ifcClass) ?? f.ifcClass, n: /^#\d+$/.test(f.name) ? '' : f.name, m: f.reasons.map((x) => x.code).join(' '), ...((v) => (v ? { v } : {}))(f.reasons.flatMap((x) => x.found ?? []).join(' · ').slice(0, 300)), ...askedOf(f.reasons[0]) })))
}

/** Everything a delivery fails, with how many: the IDS first, then the rules by size. */
export function failing(d: Pick<Delivery, 'byRule' | 'ids'>): Array<[string, number]> {
  const specs = new Map<string, number>()
  for (const s of d.ids?.failing ?? []) specs.set(REQ + s.name, (specs.get(REQ + s.name) ?? 0) + Math.max(1, s.failed))
  return [...specs, ...Object.entries(d.byRule).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1])]
}
/** All the problems of a version: what the check found, and what its own requirements ask for and is not there. `total` is only the first, and the review of a version counts both. */
export const problemsIn = (d: Pick<Delivery, 'total' | 'ids'>): number => d.total + (d.ids?.failing ?? []).reduce((n, s) => n + Math.max(1, s.failed), 0)
/** How many times it fails one thing. Null when the delivery does not say. */
export function failCount(d: Pick<Delivery, 'byRule' | 'ids'>, rule: string): number | null {
  if (!isRequirement(rule)) return d.byRule[rule] ?? 0
  const hit = failing(d).find(([r]) => r === rule)
  if (hit) return hit[1]
  // Only the first specifications that fail are listed.
  return d.ids && d.ids.failing.length >= d.ids.failed ? 0 : null
}

/** Errors first, so a cap never hides one behind an info. */
export function storable(issues: readonly ValidationIssue[], max = MAX_STORED_ISSUES): StoredIssue[] {
  const rank = { error: 0, warning: 1, info: 2 }
  const out = issues.map(toStored)
  return out.length <= max ? out : out.sort((a, b) => rank[a.s] - rank[b.s]).slice(0, max)
}

/**
 * The same problem in two versions of a model: same rule on the same GlobalId.
 * STEP numbers change on every export, so they never take part; an issue of
 * the file itself is told apart by its text with the numbers taken out.
 * An empty property is one line for every element that has it: the element on
 * it is only the first one found, so the line is told apart by the property.
 */
export const issueKey = (i: StoredIssue): string => (emptyProperty(i) ? `${i.r}|${emptyProperty(i)}` : i.g ? `${i.r}|${i.g}` : `${i.r}|${i.c}|${i.n}|${i.m.replace(/#?\d+/g, '#')}`)

export interface IssueDiff {
  added: StoredIssue[]; fixed: StoredIssue[]; kept: number
  /** What the rules with a list that is not whole found before and now: their problems are not called new or fixed unless it is certain. */
  partial?: { before: number; after: number }
}

/** These list only their first problems, and say nothing of it when they find exactly that many. */
const LISTED: Readonly<Record<string, number>> = { RULE_ELEMENT_CLASH: 100, RULE_CLASH_MEP_STRUCTURAL: 100, RULE_PSET_BOOLEAN_AS_TEXT: 500, RULE_EMPTY_PSET: 500 }

/** The rules whose list does not hold all there is, with what each one found. A problem that is not in such a list may still be in the file. */
export function partialRules(issues: readonly StoredIssue[], d?: Pick<Delivery, 'byRule' | 'ids' | 'notRun'>): Map<string, number> {
  const listed = new Map<string, number>(), more = new Map<string, number>(), out = new Map<string, number>()
  for (const i of issues) { const n = i.g ? 0 : leftOutOf(i.m); if (n) more.set(i.r, (more.get(i.r) ?? 0) + n); else listed.set(i.r, (listed.get(i.r) ?? 0) + 1) }
  for (const r of new Set([...listed.keys(), ...more.keys(), ...Object.keys(d?.byRule ?? {}), ...(d?.notRun ?? [])])) {
    const has = listed.get(r) ?? 0, said = more.has(r) ? has + more.get(r)! : Math.max(has, (d && failCount(d, r)) ?? 0)
    if (said > has || has >= (LISTED[r] ?? Infinity) || d?.notRun?.includes(r)) out.set(r, said)
  }
  return out
}

type Said = Pick<Delivery, 'byRule' | 'ids' | 'notRun'>
/**
 * Multiset difference: two equal issues before and one after means one was fixed.
 * `was` and `now`: what each version says it found. A problem missing from a list
 * that is not whole proves nothing, so it is not called fixed, nor new.
 */
export function diffIssues(beforeAll: readonly StoredIssue[], afterAll: readonly StoredIssue[], was?: Said, now?: Said): IssueDiff {
  const cutBefore = partialRules(beforeAll, was), cutAfter = partialRules(afterAll, now), whole = (i: StoredIssue): boolean => !!i.g || !leftOutOf(i.m)
  const before = beforeAll.filter(whole), after = afterAll.filter(whole)
  const left = new Map<string, StoredIssue[]>()
  for (const i of before) { const k = issueKey(i); const a = left.get(k); if (a) a.push(i); else left.set(k, [i]) }
  const added: StoredIssue[] = []
  let kept = 0
  for (const i of after) {
    const a = left.get(issueKey(i))
    if (a?.length) { a.pop(); kept++ } else if (!cutBefore.has(i.r)) added.push(i)
  }
  const found = (list: readonly StoredIssue[], cut: ReadonlyMap<string, number>, r: string): number => cut.get(r) ?? list.reduce((n, i) => n + (i.r === r ? 1 : 0), 0)
  const cut = [...new Set([...cutBefore.keys(), ...cutAfter.keys()])]
  return {
    added, fixed: [...left.values()].flat().filter((i) => !cutAfter.has(i.r)), kept,
    ...(cut.length ? { partial: { before: cut.reduce((n, r) => n + found(before, cutBefore, r), 0), after: cut.reduce((n, r) => n + found(after, cutAfter, r), 0) } } : {}),
  }
}

export interface RuleChange { rule: string; before: number; after: number }

/** Rules whose count moved, the ones that got worse first. */
export function ruleChanges(a: Pick<Delivery, 'byRule'>, b: Pick<Delivery, 'byRule'>): RuleChange[] {
  return [...new Set([...Object.keys(a.byRule), ...Object.keys(b.byRule)])]
    .map((rule) => ({ rule, before: a.byRule[rule] ?? 0, after: b.byRule[rule] ?? 0 }))
    .filter((r) => r.before !== r.after)
    .sort((x, y) => (y.after - y.before) - (x.after - x.before) || (x.rule < y.rule ? -1 : 1))
}

/** A short stable key of the check, so a changed IDS under the same name is another check. */
export function checkKey(c: ProjectCheck): string {
  if (c.kind === 'profile') return `profile:${c.id}`
  let h = 5381
  for (let i = 0; i < c.xml.length; i++) h = ((h * 33) ^ c.xml.charCodeAt(i)) >>> 0
  return `ids:${c.xml.length}:${h.toString(36)}`
}

// ── Which rules a version was checked with ────────────────────────────────────

/** The rules of the project may have changed since: then what the version says is not an answer to them. */
export const withRulesOfNow = (p: Pick<Project, 'check'>, d: Pick<Delivery, 'checkKey'>): boolean => d.checkKey === checkKey(p.check)
/** Its rules, for a screen to name them: a profile by its id, a set by its name. Null: they were not kept. */
export function rulesUsed(p: Pick<Project, 'check'>, d: Pick<Delivery, 'checkKey' | 'rules'>): { profile: string } | { name: string } | null {
  if (d.checkKey.startsWith('profile:')) return { profile: d.checkKey.slice(8) }
  if (d.rules) return { name: d.rules }
  return p.check.kind === 'ids' && withRulesOfNow(p, d) ? { name: p.check.name } : null
}
/** The version with another check in the place of the one it had, which stays behind it. What is new and what is fixed is not known until it is compared again. */
export function withCheck(d: Delivery, f: CheckedFile, at: string, first: boolean): Delivery {
  const past = Object.fromEntries(CHECKED.flatMap((k) => (d[k] === undefined ? [] : [[k, d[k]]]))) as unknown as PastCheck, rest = without(d)
  return {
    ...rest, checkKey: f.checkKey, ...(f.rules ? { rules: f.rules } : {}), score: f.score, total: f.total, errors: f.errors, warnings: f.warnings, byRule: f.byRule,
    ...(f.ids ? { ids: f.ids } : {}), ...(f.notRun?.length ? { notRun: f.notRun } : {}), checked: at, newIssues: first ? f.total : 0, fixedIssues: 0, ...(first ? {} : { recount: true as const }), was: [...(d.was ?? []), past],
  }
}
/** The one it had before, back in its place. */
export function withoutCheck(d: Delivery): Delivery {
  const past = d.was?.[d.was.length - 1]
  if (!past) return d
  const left = d.was!.slice(0, -1), { was: _, ...rest } = without(d)
  return { ...rest, ...past, ...(left.length ? { was: left } : {}) }
}
const without = (d: Delivery): Omit<Delivery, keyof PastCheck> => { const x: Partial<Delivery> = { ...d }; for (const k of CHECKED) delete x[k]; return x as Omit<Delivery, keyof PastCheck> }
/** Where the problems of an earlier check are kept, next to the ones of now, that are under the id of the version. */
export const pastFindings = (deliveryId: string, key: string): string => `${deliveryId}~${key}`
/** Every list of problems that is of this version. */
export const findingsKeys = (d: Pick<Delivery, 'id' | 'was'>): string[] => [d.id, ...new Set((d.was ?? []).map((w) => pastFindings(d.id, w.checkKey)))]

let seq = 0
export const newId = (p: string): string => `${p}_${Date.now().toString(36)}${(seq++).toString(36)}${Math.random().toString(36).slice(2, 6)}`
const clean = (s: string, max: number): string => s.trim().replace(/\s+/g, ' ').slice(0, max)
const clampScore = (n: number | null): number | null => (n === null || !Number.isFinite(n) || n <= 0 ? null : Math.min(100, Math.round(n)))

export interface ProjectInput { name: string; client?: string; discipline?: string; check: ProjectCheck; minScore?: number | null; onDelivery?: FollowUp | null; example?: true }

export function createProject(list: readonly Project[], input: ProjectInput, now = new Date().toISOString()): [Project[], Project | null] {
  const name = clean(input.name, 120)
  if (name.length < 2 || list.length >= MAX_PROJECTS) return [[...list], null]
  const p: Project = {
    id: newId('p'), name, client: clean(input.client ?? '', 120), discipline: clean(input.discipline ?? '', 60),
    check: input.check, minScore: clampScore(input.minScore ?? null), created: now, updated: now, ...(input.example ? { example: true as const } : {}), deliveries: [],
  }
  return [[p, ...list], p]
}

const patch = (list: readonly Project[], id: string, f: (p: Project) => Project): Project[] => list.map((p) => (p.id === id ? f(p) : p))

export function updateProject(list: readonly Project[], id: string, input: Partial<ProjectInput>, now = new Date().toISOString()): Project[] {
  return patch(list, id, (p) => {
    const name = input.name === undefined ? p.name : clean(input.name, 120)
    return {
      ...p, name: name.length < 2 ? p.name : name, updated: now,
      ...(input.client !== undefined ? { client: clean(input.client, 120) } : {}),
      ...(input.discipline !== undefined ? { discipline: clean(input.discipline, 60) } : {}),
      ...(input.check ? { check: input.check } : {}),
      ...(input.minScore !== undefined ? { minScore: clampScore(input.minScore) } : {}),
      ...(input.onDelivery !== undefined ? { onDelivery: readFollowUp(input.onDelivery) ?? undefined } : {}),
    }
  })
}

export const setArchived = (list: readonly Project[], id: string, archived: boolean): Project[] => patch(list, id, (p) => ({ ...p, archived: archived || undefined }))
/** Null, or a list with nothing in it that can be read, takes the prices away. */
export const setPrices = (list: readonly Project[], id: string, prices: PriceList | null, now = new Date().toISOString()): Project[] => patch(list, id, (p) => ({ ...p, updated: now, prices: (prices && readPrices({ ...prices, updated: now })) ?? undefined }))
export const removeProject = (list: readonly Project[], id: string): Project[] => list.filter((p) => p.id !== id)

/** The last one that counts: an option being tried never is. */
export const latest = (p: Project): Delivery | undefined => p.deliveries.filter((d) => !isOption(streamOf(d))).slice(-1)[0]
/** The chain of versions a delivery is in; '' is the project's own. */
export const streamOf = (d: Pick<Delivery, 'stream'>): string => d.stream ?? ''
export const inStream = (p: Project, stream: string): Delivery[] => p.deliveries.filter((d) => streamOf(d) === stream)
export const latestIn = (p: Project, stream: string): Delivery | undefined => inStream(p, stream).slice(-1)[0]
/** What the next version of a chain is compared with: its last one; for an option that starts, the current version. */
export const beforeNext = (p: Project, stream: string): Delivery | undefined => latestIn(p, stream) ?? (isOption(stream) ? latestIn(p, officialOf(stream)) : undefined)
/** The version before it, in its own chain: a structure is never compared with a façade. The first of an option is measured against the version it was made from. */
export function previous(p: Project, id: string): Delivery | undefined {
  const d = p.deliveries.find((x) => x.id === id)
  if (!d) return undefined
  const chain = inStream(p, streamOf(d)), i = chain.indexOf(d)
  if (i === 0 && isOption(streamOf(d))) { const from = lineOf(p, streamOf(d))?.from; return p.deliveries.find((x) => x.id === from) }
  return chain[i - 1]
}

/** v1, v2… never reused: deleting v2 does not make the next one v2 again. Those of option A are A1, A2… */
export function nextLabel(p: Project, stream = ''): string {
  const l = lineParts(stream), head = l?.kind === 'option' ? l.tag : 'v'
  const n = inStream(p, stream).reduce((m, d) => Math.max(m, d.label.startsWith(head) ? Number(/^\d+$/.exec(d.label.slice(head.length))?.[0] ?? 0) : 0), 0)
  return `${head}${n + 1}`
}

/** The delivery that already holds these exact bytes, checked the same way. A chosen option is there twice: the version it became is the one to name. */
export function sameFile(p: Project, sha256: string): Delivery | undefined {
  const same = p.deliveries.filter((d) => d.sha256 === sha256 && d.checkKey === checkKey(p.check))
  return same.find((d) => !isOption(streamOf(d))) ?? same[0]
}

export interface CheckedFile {
  fileName: string; size: number; sha256: string
  score: number; total: number; errors: number; warnings: number; byRule: Record<string, number>
  ids?: IdsOutcome
  /** Key of the check that really ran, taken before it started, and its name when it is a set of rules. */
  checkKey: string; rules?: string
  fileId?: string; note?: string
  stream?: string; gid?: string; trade?: string; notRun?: string[]; from?: string
  /** Of the delivery it will be, when something of it was saved before. */
  id?: string
}

/** Adds a checked file as the next delivery. `diff` is against the delivery before it, when there is one. */
export function addDelivery(list: readonly Project[], id: string, f: CheckedFile, diff: Pick<IssueDiff, 'added' | 'fixed'> | null, at = new Date().toISOString()): [Project[], Delivery | null] {
  const p = list.find((x) => x.id === id)
  if (!p || p.deliveries.length >= MAX_DELIVERIES) return [[...list], null]
  const d: Delivery = {
    id: f.id ?? newId('d'), label: nextLabel(p, f.stream), at, fileName: f.fileName, size: f.size, sha256: f.sha256,
    score: f.score, total: f.total, errors: f.errors, warnings: f.warnings, byRule: f.byRule,
    newIssues: diff ? diff.added.length : f.total, fixedIssues: diff ? diff.fixed.length : 0,
    checkKey: f.checkKey, ...(f.rules ? { rules: f.rules } : {}), ...(f.ids ? { ids: f.ids } : {}), ...(f.fileId ? { fileId: f.fileId } : {}), ...(f.note?.trim() ? { note: clean(f.note, 500) } : {}),
    ...(f.stream ? { stream: f.stream } : {}), ...(f.gid ? { gid: f.gid } : {}), ...(f.trade ? { trade: f.trade } : {}), ...(f.from ? { from: f.from } : {}), ...(f.notRun?.length ? { notRun: f.notRun } : {}),
  }
  return [patch(list, id, (x) => ({ ...x, updated: at, deliveries: [...x.deliveries, d] })), d]
}

/** The last one of its chain that was a chosen option takes the choice with it: the option is studied again. */
export const removeDelivery = (list: readonly Project[], id: string, deliveryId: string): Project[] =>
  patch(backWith(list, id, deliveryId), id, (p) => ({ ...p, deliveries: p.deliveries.filter((d) => d.id !== deliveryId) }))

export const setDeliveryNote = (list: readonly Project[], id: string, deliveryId: string, note: string): Project[] =>
  patch(list, id, (p) => ({ ...p, deliveries: p.deliveries.map((d) => (d.id === deliveryId ? { ...d, note: clean(note, 500) || undefined } : d)) }))

export type Verdict = 'meets' | 'below' | 'unset'

/** Does a delivery meet what the project asks for? 'unset' when it asks for nothing, or for nothing that is in it. */
export function verdict(p: Project, d: Delivery): Verdict {
  const ids = p.check.kind === 'ids' && d.ids
  if (p.minScore === null && !ids) return 'unset'
  if (p.minScore !== null && d.score < p.minScore) return 'below'
  if (ids && ids.failed > 0) return 'below'
  // Its rules found nothing to look at: that is not meeting them.
  return ids && ids.total > 0 && !ids.passed ? 'unset' : 'meets'
}

/** Points lost against the delivery before it; 0 when it did not drop or they are not comparable. */
export function scoreDrop(p: Project, d: Delivery | undefined = latest(p)): number {
  const prev = d && previous(p, d.id)
  return d && prev && prev.checkKey === d.checkKey ? Math.max(0, prev.score - d.score) : 0
}

/** Measured facts of a period, for the value report: counts, never estimates. */
export function activity(list: readonly Project[], since: string): { checked: number; stopped: number; met: number; fixed: number; projects: number } {
  let checked = 0, stopped = 0, met = 0, fixed = 0, projects = 0
  for (const p of list) {
    let any = false
    // An option counts when it is chosen, as the version it became.
    official(p).forEach((d) => {
      if (d.at < since) return
      any = true
      checked++
      fixed += d.fixedIssues
      const v = verdict(p, d)
      if (v === 'below') stopped++
      else if (v === 'meets') met++
    })
    if (any) projects++
  }
  return { checked, stopped, met, fixed, projects }
}

/** Whole months of plan to set against the work: since the first delivery, never more than the report covers. */
export function monthsOfCost(list: readonly Project[], max: number, now = new Date()): { months: number; since: string | null } {
  const first = list.flatMap((p) => p.deliveries.map((d) => d.at)).sort()[0]
  if (!first) return { months: max, since: null }
  for (let n = 1; n < max; n++) { const d = new Date(now); d.setMonth(d.getMonth() - n); if (first >= d.toISOString()) return { months: n, since: first } }
  return { months: max, since: null }
}

// ── Reading what was stored ───────────────────────────────────────────────────

const str = (v: unknown): v is string => typeof v === 'string'
const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

const strs = (v: unknown): v is string[] => Array.isArray(v) && v.every(str)
/** Half a record would take back half of a move: then there is none. */
export function readSplit(v: unknown): Split | undefined {
  const s = v as Split
  if (!s || typeof s !== 'object' || ![s.from, s.to, s.at, s.updated?.from, s.updated?.to].every(str) || ![s.ids, s.before?.from, s.before?.to, s.names].every(strs) || !s.ids.length || s.names.length !== 2 || !s.was || typeof s.was !== 'object') return undefined
  return Object.values(s.was).every((w) => !!w && str(w.label) && num(w.newIssues) && num(w.fixedIssues)) && [s.issues, s.scenes, s.work].every((l) => l === undefined || Array.isArray(l)) ? s : undefined
}

function readDelivery(v: unknown): Delivery | null {
  const d = v as Delivery
  if (!d || typeof d !== 'object' || ![d.id, d.label, d.at, d.fileName, d.sha256, d.checkKey].every(str)) return null
  if (![d.size, d.score, d.total, d.errors, d.warnings, d.newIssues, d.fixedIssues].every(num)) return null
  if (!d.byRule || typeof d.byRule !== 'object') return null
  return d
}

/** Storage can be old, edited or cut short: what cannot be read is left out. */
export function readProjects(v: unknown): Project[] {
  const raw = (v as { v?: unknown; projects?: unknown })?.projects
  if (!Array.isArray(raw)) return []
  return raw.flatMap((x): Project[] => {
    const p = x as Project
    if (!p || typeof p !== 'object' || ![p.id, p.name, p.client, p.discipline, p.created, p.updated].every(str) || !Array.isArray(p.deliveries)) return []
    const check: ProjectCheck = p.check?.kind === 'ids' && str(p.check.xml) && str(p.check.name) ? { kind: 'ids', name: p.check.name, xml: p.check.xml, ...(str(p.check.set?.id) && num(p.check.set?.version) ? { set: { id: p.check.set.id, version: p.check.set.version } } : {}) } : { kind: 'profile', id: p.check?.kind === 'profile' && str(p.check.id) ? p.check.id : 'basic' }
    return [{ ...p, check, onDelivery: readFollowUp(p.onDelivery) ?? undefined, ...(p.prices === undefined ? {} : { prices: readPrices(p.prices) ?? undefined }), ...(p.split === undefined ? {} : { split: readSplit(p.split) }), ...(p.lines === undefined ? {} : { lines: readLines(p.lines) }), ...(p.unsplit === undefined ? {} : { unsplit: readSplit(p.unsplit) }), minScore: num(p.minScore) ? p.minScore : null, deliveries: p.deliveries.flatMap((d) => readDelivery(d) ?? []) }]
  })
}
