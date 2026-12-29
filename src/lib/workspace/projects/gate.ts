// ─── The quality gate on workspace projects ──────────────────────────────────
// One set of house rules judges every delivery, with the same engine as
// delivery control (lib/quality-gate). Publishing, withdrawing, exceptions and
// rule changes are written to a log; what is published is read from that log,
// so the two can never disagree. All on this device.

import { useSyncExternalStore } from 'react'
import { inCompany, tagOf } from '../share/number'
import { DEFAULT_RULES, VALIDATION_PROFILES } from '../../../types'
import { defaultPolicy, evaluateGate, type GateCheck, type GateEvidence, type GateOutcome, type GatePolicy, type GateResult, type GateWaiver } from '../../quality-gate/gate'
import { hasStoredPolicy, loadPolicy, loadWaivers, savePolicy, setWaiver } from '../../quality-gate/policy-store'
import { DELIVERY_REPORT_KIND } from '../../delivery/submission'
import { saveText } from '../keep/keep'
import { isOption } from './lines'
import { streamOf, type Delivery, type Project } from './model'

export const HOUSE = 'workspace-house'
const GUID = 'RULE_DUPLICATE_GUID'

export interface HouseRules { minScore: number; guids: boolean; ids: boolean }

const policyOf = (r: HouseRules, base: GatePolicy = defaultPolicy(HOUSE)): GatePolicy => ({
  ...base, name: 'House rules',
  checks: [
    { id: 'score', kind: 'min_score', min: Math.min(100, Math.max(0, Math.round(r.minScore) || 0)), severity: 'blocking' },
    ...(r.guids ? [{ id: 'guids', kind: 'rule_max', ruleId: GUID, max: 0, severity: 'blocking' } satisfies GateCheck] : []),
    ...(r.ids ? [{ id: 'ids', kind: 'ids_pass', severity: 'blocking' } satisfies GateCheck] : []),
  ],
})

export const housePolicy = (): GatePolicy => (hasStoredPolicy(HOUSE) ? loadPolicy(HOUSE) : policyOf({ minScore: 70, guids: true, ids: true }))

export function houseRules(p: GatePolicy = housePolicy()): HouseRules {
  const s = p.checks.find((c) => c.kind === 'min_score')
  return { minScore: s?.kind === 'min_score' ? s.min : 0, guids: p.checks.some((c) => c.kind === 'rule_max' && c.ruleId === GUID), ids: p.checks.some((c) => c.kind === 'ids_pass') }
}

/** What a delivery recorded, in the shape the gate reads. */
export function evidenceOf(d: Delivery): GateEvidence {
  const id = /^profile:(.+)$/.exec(d.checkKey)?.[1]
  const rules = (id ? VALIDATION_PROFILES.find((p) => p.id === id)?.rules : undefined) ?? DEFAULT_RULES
  return {
    notRun: rules.RULE_DUPLICATE_GUID ? [] : [GUID],
    report: {
      kind: DELIVERY_REPORT_KIND, version: 1, package: { id: HOUSE, title: '' }, file: { name: d.fileName, sha256: d.sha256, size: d.size },
      checkedAt: d.at, app: '', verdict: 'pass', fingerprint: '',
      score: { state: 'pass', value: d.score, min: 0 },
      ...(d.ids ? { ids: { state: d.ids.failed ? 'fail' : 'pass', passed: d.ids.passed, failed: d.ids.failed, na: 0, total: d.ids.total, failing: [] } } : {}),
      fixes: Object.entries(d.byRule).filter(([, n]) => n > 0).map(([ruleId, count]) => ({ ruleId, count, severity: 'error' as const })),
    },
  }
}

export function judge(p: Project, d: Delivery, policy: GatePolicy = housePolicy(), waivers: GateWaiver[] = loadWaivers(HOUSE, d.sha256)): Promise<GateResult> {
  // A project with no IDS has nothing to fail there; one that has it and was not checked with it is "missing".
  const checks = policy.checks.filter((c) => c.kind !== 'ids_pass' || p.check.kind === 'ids' || !!d.ids)
  return evaluateGate({ ...policy, checks }, evidenceOf(d), waivers)
}

// ── Log ───────────────────────────────────────────────────────────────────────

/** The last ones: a version, an issue or a task that somebody deleted, and brought back. */
export type GateEventType = 'published' | 'withdrawn' | 'exception' | 'exception_removed' | 'rules' | 'version_deleted' | 'issue_deleted' | 'task_deleted' | 'issue_back' | 'task_back'

export interface GateEvent {
  at: string
  type: GateEventType
  by: string
  note?: string
  projectId?: string
  project?: string
  deliveryId?: string
  label?: string
  /** The task (`t-` and when it was written) or the issue (`i-` and its guid): its title may be another one by then. */
  thing?: string
  /** Its chain, since there are several disciplines in a project: known also once the version is deleted. */
  stream?: string
  file?: string
  outcome?: GateOutcome
}

const KEY = 'ifc:workspace-gate-log:v1'
export const MAX_EVENTS = 2000
const TYPES: readonly string[] = ['published', 'withdrawn', 'exception', 'exception_removed', 'rules', 'version_deleted', 'issue_deleted', 'task_deleted', 'issue_back', 'task_back']

let cache: { raw: string | null; list: GateEvent[] } | null = null
const subs = new Set<() => void>()

/** Newest first. */
export function loadLog(): GateEvent[] {
  let raw: string | null = null
  try { raw = localStorage.getItem(KEY) } catch { return cache?.list ?? [] }
  if (cache && cache.raw === raw) return cache.list
  let list: GateEvent[] = []
  try {
    const v = raw ? (JSON.parse(raw) as { events?: unknown }).events : []
    list = Array.isArray(v) ? (v as GateEvent[]).filter((e) => !!e && typeof e.at === 'string' && typeof e.by === 'string' && TYPES.includes(e.type)) : []
  } catch { /* unreadable: start empty */ }
  cache = { raw, list }
  return list
}

/** False = the browser could not save it. */
function append(e: Omit<GateEvent, 'at'>, at = new Date().toISOString()): boolean {
  const list = [{ at, ...e }, ...loadLog()].slice(0, MAX_EVENTS), raw = JSON.stringify({ v: 1, events: list })
  try { saveText(KEY, raw) } catch { return false }
  cache = { raw, list }
  subs.forEach((s) => s())
  return true
}

const ofIssue = (i: { guid?: string }): { thing?: string } => (i.guid ? { thing: `i-${i.guid}` } : {}), ofTask = (i: { created?: string }): { thing?: string } => (i.created ? { thing: `t-${i.created}` } : {})
/** To be called when it is already deleted. That it cannot be written does not bring it back. */
export const versionDeleted = (p: Project, d: Delivery, by = loadPerson()): boolean => append({ type: 'version_deleted', by, projectId: p.id, project: p.name, deliveryId: d.id, label: d.label, stream: streamOf(d), file: d.fileName })
export const issueDeleted = (i: { n: number; title: string; projectId?: string; guid?: string }, project: string | undefined, by = loadPerson()): boolean => append({ type: 'issue_deleted', by, ...ofIssue(i), ...(i.projectId ? { projectId: i.projectId } : {}), ...(project ? { project } : {}), label: `${tagOf(i)}${i.title}` })
export const taskDeleted = (i: { n: number; title: string; projectId?: string; created?: string }, project: string | undefined, by = loadPerson()): boolean => append({ type: 'task_deleted', by, ...ofTask(i), ...(i.projectId ? { projectId: i.projectId } : {}), ...(project ? { project } : {}), label: i.title })

/** It came back: the last line that says it was deleted would not be true any more. In a project of the company others have read it already, and it is said that it came back. */
export function issueBack(i: { n: number; title: string; projectId?: string; guid?: string }, project?: string, by = loadPerson()): void { const label = `${tagOf(i)}${i.title}`; if (inCompany(i.projectId)) append({ type: 'issue_back', by, ...ofIssue(i), projectId: i.projectId, ...(project ? { project } : {}), label }); else unsay('issue_deleted', label, i.projectId) }
export function taskBack(i: { title: string; projectId?: string; created?: string }, project?: string, by = loadPerson()): void { if (inCompany(i.projectId)) append({ type: 'task_back', by, ...ofTask(i), projectId: i.projectId, ...(project ? { project } : {}), label: i.title }); else unsay('task_deleted', i.title, i.projectId) }
function unsay(type: GateEventType, label: string, projectId: string | undefined): void {
  const l = loadLog(), k = l.findIndex((e) => e.type === type && e.label === label && e.projectId === (projectId || undefined))
  if (k < 0) return
  const list = l.filter((_, n) => n !== k), raw = JSON.stringify({ v: 1, events: list })
  try { saveText(KEY, raw) } catch { return }
  cache = { raw, list }
  subs.forEach((s) => s())
}

/** What a copy brings: the lines of both, each one once. False = it could not be saved. */
export function joinEvents(v: unknown): boolean {
  const theirs = (Array.isArray(v) ? (v as GateEvent[]) : []).filter((e) => !!e && typeof e.at === 'string' && typeof e.by === 'string' && TYPES.includes(e.type)), key = (e: GateEvent): string => [e.at, e.type, e.projectId ?? '', e.deliveryId ?? '', e.by, /* Several deleted at once are of the same instant. */ /^(issue|task)_/.test(e.type) ? e.label : ''].join('|')
  const had = new Set(loadLog().map(key)), fresh = theirs.filter((e) => !had.has(key(e)))
  if (!fresh.length) return true
  const list = [...loadLog(), ...fresh].sort((a, b) => b.at.localeCompare(a.at)).slice(0, MAX_EVENTS), raw = JSON.stringify({ v: 1, events: list })
  try { saveText(KEY, raw) } catch { return false }
  cache = { raw, list }
  subs.forEach((s) => s())
  return true
}

/** Versions that changed project take what was published and excepted with them. Who and when stay as they were. False = it could not be saved. */
export function moveEvents(where: (deliveryId: string) => { p: Project; d: Delivery } | null): boolean {
  let any = false
  const list = loadLog().map((e) => {
    const x = e.deliveryId ? where(e.deliveryId) : null
    if (!x || (e.projectId === x.p.id && e.label === x.d.label)) return e
    any = true
    return { ...e, projectId: x.p.id, project: x.p.name, label: x.d.label, ...(e.stream === undefined ? {} : { stream: streamOf(x.d) }) }
  })
  if (!any) return true
  const raw = JSON.stringify({ v: 1, events: list })
  try { saveText(KEY, raw) } catch { return false }
  cache = { raw, list }
  subs.forEach((s) => s())
  return true
}

/** What was said of projects that never were the person's (../example). */
export function forgetProjects(ids: ReadonlySet<string>): void {
  const list = loadLog().filter((e) => !ids.has(e.projectId ?? ''))
  if (list.length === loadLog().length) return
  const raw = JSON.stringify({ v: 1, events: list })
  try { saveText(KEY, raw) } catch { return }
  cache = { raw, list }
  subs.forEach((s) => s())
}

function subscribe(cb: () => void): () => void {
  subs.add(cb)
  const other = (e: StorageEvent): void => { if (e.key === KEY || e.key === null) cb() }
  addEventListener('storage', other)
  return () => { subs.delete(cb); removeEventListener('storage', other) }
}

export const useGateLog = (): GateEvent[] => useSyncExternalStore(subscribe, loadLog, loadLog)

/**
 * The delivery that counts as published in one discipline (`stream`): the last
 * one published, unless it was withdrawn or deleted. Publishing the interiors
 * does not take back the structure. One that is gone and did not say of which
 * discipline it was could be of this one: then nothing is called published.
 */
export function publishedIn(log: readonly GateEvent[], p: Project, stream: string): { d: Delivery; e: GateEvent } | null {
  const of = (e: GateEvent): string | undefined => { const d = p.deliveries.find((x) => x.id === e.deliveryId); return d ? streamOf(d) : e.stream }
  const e = log.find((x) => x.projectId === p.id && (x.type === 'published' || x.type === 'withdrawn') && (of(x) ?? stream) === stream)
  const d = e?.type === 'published' ? p.deliveries.find((x) => x.id === e.deliveryId) : undefined
  return e && d ? { d, e } : null
}

// ── Actions ───────────────────────────────────────────────────────────────────

export type ActionResult = 'ok' | 'blocked' | 'needs-name' | 'needs-reason' | 'no-room'

const about = (p: Project, d: Delivery): Partial<GateEvent> => ({ projectId: p.id, project: p.name, deliveryId: d.id, label: d.label, stream: streamOf(d), file: d.fileName })
const tidy = (s: string): string => s.trim().slice(0, 500)

/** Judged again here, with the rules of this moment: a screen left open never publishes on an old result. */
export async function publish(p: Project, d: Delivery, by: string, note = ''): Promise<ActionResult> {
  if (!tidy(by)) return 'needs-name'
  // An option is published when it is chosen, as the version it becomes.
  if (isOption(streamOf(d))) return 'blocked'
  const { outcome } = await judge(p, d)
  if (outcome === 'rejected' || outcome === 'processing_error') return 'blocked'
  if (outcome === 'pending_review' && !tidy(note)) return 'needs-reason'
  return append({ type: 'published', by: tidy(by), outcome, ...about(p, d), ...(tidy(note) ? { note: tidy(note) } : {}) }) ? 'ok' : 'no-room'
}

export function withdraw(p: Project, d: Delivery, by: string, note: string): ActionResult {
  if (!tidy(by)) return 'needs-name'
  if (!tidy(note)) return 'needs-reason'
  return append({ type: 'withdrawn', by: tidy(by), note: tidy(note), ...about(p, d) }) ? 'ok' : 'no-room'
}

/** For these exact bytes only: the next delivery is judged without it. */
export function except(p: Project, d: Delivery, checkId: string, by: string, reason: string): ActionResult {
  if (!tidy(by)) return 'needs-name'
  if (!tidy(reason)) return 'needs-reason'
  const at = new Date().toISOString()
  if (!setWaiver(HOUSE, d.sha256, { checkId, reason: tidy(reason), by: tidy(by), at }).some((w) => w.checkId === checkId) || !loadWaivers(HOUSE, d.sha256).some((w) => w.checkId === checkId && w.at === at)) return 'no-room'
  return append({ type: 'exception', by: tidy(by), note: `${checkId}: ${tidy(reason)}`, ...about(p, d) }, at) ? 'ok' : 'no-room'
}

export function removeException(p: Project, d: Delivery, checkId: string, by: string): ActionResult {
  if (!tidy(by)) return 'needs-name'
  setWaiver(HOUSE, d.sha256, { checkId, reason: '', by: '', at: '' })
  return append({ type: 'exception_removed', by: tidy(by), note: checkId, ...about(p, d) }) ? 'ok' : 'no-room'
}

export function saveHouseRules(r: HouseRules, by: string): ActionResult {
  if (!tidy(by)) return 'needs-name'
  const want = policyOf(r, housePolicy())
  savePolicy(HOUSE, want)
  if (JSON.stringify(houseRules()) !== JSON.stringify(houseRules(want))) return 'no-room'
  const n = houseRules()
  return append({ type: 'rules', by: tidy(by), note: `score ≥ ${n.minScore} · GUID ${n.guids ? 'on' : 'off'} · IDS ${n.ids ? 'on' : 'off'}` }) ? 'ok' : 'no-room'
}

const WHO = 'ifc:workspace-person'
/** Fired when the user changes how they are called. */
export const PERSON_EVENT = 'ifc:workspace-person-changed'
export const loadPerson = (): string => { try { return localStorage.getItem(WHO) ?? '' } catch { return '' } }
const NAMES = 'ifc:workspace-person-names', TYPING = 120_000
interface Named { name: string; /** '' = since always. */ at: string }
const named = (v: unknown): Named[] => (Array.isArray(v) ? v.filter((x) => typeof x?.name === 'string' && typeof x.at === 'string') : [])
const names = (): Named[] => { try { return named(JSON.parse(localStorage.getItem(NAMES) ?? '[]')) } catch { return [] } }
const called = (l: readonly Named[], now: string, at: string): string => (!l.length || !now ? now : ([...l].reverse().find((x) => x.at <= at) ?? l[0]).name)
/** What "me" was called at that moment: a file that Omar brought is still of Omar when Pilar sits down here. */
export const personAt = (at: string): string => called(names(), loadPerson(), at)
/** The same in a copy of another browser, with the names that it kept. */
export const personThen = (kept: unknown, now: string) => { const l = named(kept); return (at: string): string => called(l, now, at) }
export const personNames = (): unknown[] => names()
/** For a copy of a part: the ones that sign something in it. Of the others stays the day, and not who. */
export function namesIn(kept: unknown, now: string, v: unknown): unknown[] {
  const l = named(kept), days = JSON.stringify(v ?? null).match(/"(?:at|created)":"[^"]+"/g) ?? [], used = new Set(days.map((d) => called(l, now, d.slice(d.indexOf(':') + 2, -1))))
  return l.map((x) => (used.has(x.name) ? x : { name: '', at: x.at }))
}
/** The same person on another computer: what they were called before comes too. */
export const namesCame = (v: unknown): void => { const l = named(v); if (l.length) try { localStorage.setItem(NAMES, JSON.stringify(l)) } catch { /* only what they were called before */ } }
export const savePerson = (s: string): void => {
  const name = s.trim().slice(0, 120), was = loadPerson()
  try {
    localStorage.setItem(WHO, name)
    if (name && name !== was) {
      const l = names(), at = new Date().toISOString(), last = l[l.length - 1]
      if (!l.length && was) l.push({ name: was, at: '' })
      // Letter by letter it is one name, and not one for each letter.
      if (last?.at && Date.parse(at) - Date.parse(last.at) < TYPING) last.name = name
      else l.push({ name, at })
      localStorage.setItem(NAMES, JSON.stringify(l.slice(-50)))
    }
    dispatchEvent(new Event(PERSON_EVENT))
  } catch { /* asked again next time */ }
}
