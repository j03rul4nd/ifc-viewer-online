// ─── Backup of the projects ──────────────────────────────────────────────────
// Projects live in one browser. A backup is one JSON file with every project,
// its deliveries, what failed in them, the user's rule sets, the issues they track, what was decided and what each round remembers of it; not the IFC files, which can be huge and
// are the user's own. Restoring merges: nothing already here is lost or doubled.

import { mergeLines } from './lines'
import { MAX_PROJECTS, MAX_STORED_ISSUES, readProjects, type Delivery, type Project, type StoredIssue } from './model'
import { loadCompanyBrand, normalizeBrand, saveCompanyBrand, type CompanyBrand } from '../../brand/company-brand'
import type { RuleSet } from '../../../components/workspace/sections/rules/rules-lib'
import { MAX_ISSUES, mergeIssues, readIssue, sameThing, type Issue } from '../issues/model'
import { changeIssues, getPictures, storedIssues } from '../issues/store'
import { apart, kept as onDisk } from '../keep/keep'
import { canOpen, isCleared, tellRestored } from '../keep/state'
import { endsOf } from '../round-clash/pairs'
import { joinDecisions, storedLines } from '../decide/log'
import { readDecision } from '../decide/line'
import { DECISION_VERSION } from '../decide/types'
import { getMemory, getRound, joinMemory, memoryOf, readMemory, type RoundMemory } from '../round/store'
import { copiedOf, joinCopied, readCopied } from '../round-send/copied'
import { changeRuleSets, loadRuleSets, mergeRuleSets, readRuleSets } from '../rules/store'
import { markBackup } from './last-backup'
import { changeProjects, getFindings, loadProjects, putIssues, withFindings } from './store'

const KIND = 'ifc-viewer-online/projects'

export interface Backup { kind: typeof KIND; v: 1; at: string; projects: Project[]; issues: Record<string, StoredIssue[]>; rules?: RuleSet[]; tracked?: Issue[]; pictures?: Record<string, string>
  /** The log, line by line, with the ones this version of the app cannot read. Absent = there were none. Null = there may be some, and this browser did not let us read them. */
  decisions?: unknown[] | null
  /** By delivery: what its round cannot work out again. */
  memory?: Record<string, RoundMemory>
  /** By delivery and person, when their message was copied: without it, "no answer in 10 days" would be forgotten on the other computer. */
  copied?: ReturnType<typeof copiedOf>
  /** What there may be in the browser and is not in here, because it did not let us read it. Absent = everything is in. */
  missing?: Lacking[]
  /** A copy of this project alone, made to give it to somebody: it is nobody's last backup. */
  one?: string
  /** The name, the logo and the colour of the company. Not in the copy of one project: it is given to others. */
  brand?: CompanyBrand }
export type Lacking = 'projects' | 'issues' | 'problems' | 'rounds' | 'decisions' | 'clashes' | 'files' | 'photos'
const LACKING: readonly Lacking[] = ['projects', 'issues', 'problems', 'rounds', 'decisions', 'clashes', 'files', 'photos']
/** A copy with something missing is worth having, and it is not "the last backup". */
async function lacking(projects: readonly Project[], tracked: unknown, lines: unknown): Promise<Lacking[]> {
  // What was erased is in the copy made before, and this one does not take its place.
  if (await isCleared(projects)) return ['issues', 'problems', 'rounds', 'decisions']
  // A list that could not be read, or part of it, waits apart until somebody says what to do with it.
  const damaged = apart().some((x) => x.key === 'ifc:workspace-projects:v1' && x.what !== 'back')
  return [...(damaged ? ['projects' as const] : []), ...(tracked ? [] : ['issues' as const]), ...((await withFindings()) || typeof indexedDB === 'undefined' ? [] : ['problems' as const]), ...((await canOpen('ifc-workspace-rounds')) ? [] : ['rounds' as const]), ...(lines || typeof indexedDB === 'undefined' ? [] : ['decisions' as const])]
}

export async function makeBackup(at = new Date().toISOString()): Promise<Backup> {
  const projects = loadProjects(), issues: Backup['issues'] = {}, brand = loadCompanyBrand()
  for (const d of projects.flatMap((p) => p.deliveries)) { const i = await getFindings(d.id); if (i) issues[d.id] = i }
  const tracked = await storedIssues(), lines = await storedLines(), memory: Record<string, RoundMemory> = {}, about = idsOf(tracked ?? [], lines ?? []), missing = await lacking(projects, tracked, lines), copied = copiedOf(projects.flatMap((p) => p.deliveries.map((d) => d.id)))
  // One at a time: a round can be some megabytes, and what it remembers is a few lines.
  for (const d of projects.flatMap((p) => p.deliveries)) { const r = await getRound(d.id), m = r ? memoryOf(r, about) : await getMemory(d.id); if (m) memory[d.id] = m }
  return { kind: KIND, v: 1, at, projects, issues, ...(Object.keys(copied).length ? { copied } : {}), rules: loadRuleSets(), ...(brand ? { brand } : {}), ...(tracked ? { tracked } : {}), pictures: await getPictures((tracked ?? []).flatMap((i) => i.viewpoints.map((v) => v.guid))), ...(lines?.length ? { decisions: lines } : lines || typeof indexedDB === 'undefined' ? {} : { decisions: null }), ...(Object.keys(memory).length ? { memory } : {}), ...(missing.length ? { missing } : {}) }
}
/** What a copy has of one project, and nothing of the others. Its rules go with it: they are what it is checked with. */
export function onlyProject(b: Backup, id: string): Backup {
  const projects = b.projects.filter((p) => p.id === id), of = new Set(projects.flatMap((p) => p.deliveries.map((d) => d.id))), mine = <V>(r: Record<string, V> | undefined): Record<string, V> => Object.fromEntries(Object.entries(r ?? {}).filter(([k]) => of.has(k)))
  const tracked = b.tracked?.filter((i) => i.projectId === id), seen = new Set((tracked ?? []).flatMap((i) => i.viewpoints.map((v) => v.guid))), uses = JSON.stringify(projects.map((p) => p.check))
  const { brand: _, ...rest } = b
  return {
    ...rest, one: id, projects, issues: mine(b.issues), memory: mine(b.memory), pictures: Object.fromEntries(Object.entries(b.pictures ?? {}).filter(([k]) => seen.has(k))), rules: (b.rules ?? []).filter((r) => uses.includes(JSON.stringify(r.id))),
    ...(b.copied ? { copied: mine(b.copied) } : {}), ...(tracked ? { tracked } : {}), ...(b.decisions ? { decisions: b.decisions.filter((x) => { const d = x as { projectId?: unknown; deliveryId?: unknown } | null; return d?.projectId === id || (typeof d?.deliveryId === 'string' && of.has(d.deliveryId)) }) } : {}),
  }
}
/** The elements somebody has an issue or a decision about, with whatever id they had then. */
function idsOf(issues: readonly Issue[], lines: readonly unknown[]): Set<string> {
  const out = new Set<string>()
  for (const i of issues) { for (const e of i.elements) out.add(e.g); for (const p of i.clash?.pairs ?? []) for (const e of endsOf(p) ?? []) if (e.g) out.add(e.g) }
  for (const x of lines) for (const p of readDecision(x)?.prints ?? []) if (p.k === 'clash') { out.add(p.a.g); out.add(p.b.g) } else if (p.g) for (const g of [p.g, ...p.key.slice(p.rule.length + 1).split('~')]) out.add(g)
  return out
}

const isIssue = (v: unknown): v is StoredIssue => {
  const i = v as StoredIssue
  return !!i && typeof i === 'object' && [i.r, i.c, i.n, i.m].every((x) => typeof x === 'string') && ['error', 'warning', 'info'].includes(i.s) && (i.g === null || typeof i.g === 'string')
}

/** Null when the text is not one of our backups. */
export function readBackup(text: string): Required<Pick<Backup, 'projects' | 'issues' | 'rules' | 'tracked' | 'pictures' | 'memory' | 'missing' | 'copied'>> & { at: string; decisions: unknown[]; one?: string; brand?: CompanyBrand } | null {
  let v: Backup
  try { v = JSON.parse(text) as Backup } catch { return null }
  if (v?.kind !== KIND || v.v !== 1) return null
  const projects = readProjects(v), known = new Set(projects.flatMap((p) => p.deliveries.map((d) => d.id)))
  const issues: Backup['issues'] = {}
  for (const [id, list] of Object.entries(v.issues ?? {})) if (known.has(id) && Array.isArray(list)) issues[id] = list.filter(isIssue).slice(0, MAX_STORED_ISSUES)
  const pictures = Object.fromEntries(Object.entries(v.pictures ?? {}).filter(([, x]) => typeof x === 'string' && x.startsWith('data:image/')))
  const memory = Object.fromEntries(Object.entries(v.memory && typeof v.memory === 'object' ? v.memory : {}).flatMap(([id, m]) => { const x = known.has(id) && readMemory(m); return x ? [[id, x]] : [] }))
  // A copy of before it was said: the decisions already were.
  const missing = LACKING.filter((x) => (Array.isArray(v.missing) && v.missing.includes(x)) || (x === 'decisions' && v.decisions === null))
  const brand = normalizeBrand(v.brand)
  return { ...(typeof v.one === 'string' ? { one: v.one } : {}), ...(brand ? { brand } : {}), missing, copied: readCopied(v.copied, known), decisions: linesIn(v.decisions), memory, at: typeof v.at === 'string' ? v.at : '', projects, issues, rules: readRuleSets(v.rules), tracked: (Array.isArray(v.tracked) ? v.tracked : []).flatMap((i) => readIssue(i) ?? []).slice(0, MAX_ISSUES), pictures }
}

/** More than anybody decides in a lifetime: a file that has more is not ours. */
const MAX_LINES = 200_000
/** Whole lines, and the ones of a newer version of the app: it will read them. A damaged one says nothing to anybody. */
const linesIn = (v: unknown): unknown[] => (Array.isArray(v) ? v.slice(0, MAX_LINES).filter((x) => {
  const d = x as { v?: unknown; id?: unknown; projectId?: unknown; deliveryId?: unknown } | null
  return !!readDecision(x) || (!!d && typeof d === 'object' && typeof d.v === 'number' && d.v > DECISION_VERSION && [d.id, d.projectId, d.deliveryId].every((s) => typeof s === 'string' && s !== '' && s.length <= 200) && JSON.stringify(d).length < 5e6)
}) : [])

/**
 * The versions of both copies, in one order. The one each copy has is kept: a clock that was wrong one day does not
 * turn an old version into the last one. Dates only place what one copy knows and the other does not.
 */
function joinChains(mine: readonly Delivery[], theirs: readonly Delivery[], have: ReadonlySet<string>): Delivery[] {
  const out = [...mine]
  let after = -1
  for (const d of theirs) {
    if (have.has(d.id)) { after = Math.max(after, out.findIndex((x) => x.id === d.id)); continue }
    let k = after + 1
    // Between two that both copies have, by date among what only this one has there.
    const shared = new Set(theirs.map((x) => x.id))
    while (k < out.length && !shared.has(out[k].id) && out[k].at <= d.at) k++
    out.splice(k, 0, d); after = k
  }
  return out
}

/**
 * Joins two lists: the same project keeps every delivery of both and the
 * settings changed last. A delivery moved to another project (../round/separate)
 * is in one only: where it is here.
 */
export function mergeProjects(here: readonly Project[], there: readonly Project[]): Project[] {
  const out = [...here], held = new Set(here.flatMap((p) => p.deliveries.map((d) => d.id)))
  for (const theirs of there) {
    const mineToo = new Set(here.find((x) => x.id === theirs.id)?.deliveries.map((d) => d.id)), left = theirs.deliveries.filter((d) => mineToo.has(d.id) || !held.has(d.id))
    if (!left.length && theirs.deliveries.length && !here.some((x) => x.id === theirs.id)) continue
    const p = left.length === theirs.deliveries.length ? theirs : { ...theirs, deliveries: left }
    const i = out.findIndex((x) => x.id === p.id)
    if (i < 0) { if (out.length < MAX_PROJECTS) out.push(p); continue }
    const mine = out[i], have = new Set(mine.deliveries.map((d) => d.id))
    const deliveries = joinChains(mine.deliveries, p.deliveries, have)
    const lines = mergeLines(mine.lines, p.lines)
    out[i] = { ...(p.updated > mine.updated ? p : mine), deliveries, ...(lines ? { lines } : {}) }
  }
  return out
}

export type RestoreResult = { ok: true; projects: number; deliveries: number; /** Issues that were here and are not as they were: a colleague worked on them. */ changed?: number; /** Decisions that were not here. */ decided?: number; /** Versions that were here without their problems and have them again. */ filled?: number; /** Issues that were not here, and the ones of them that are about the same as one of here: by number. */ tracked?: number; twice?: Array<[number, number]>; /** What the copy was made without: what there is here of it stays. */ without?: Lacking[] } | { ok: false; why: 'not-a-backup' | 'no-room' | 'unread' }

export async function restoreBackup(text: string): Promise<RestoreResult> {
  const b = readBackup(text)
  if (!b) return { ok: false, why: 'not-a-backup' }
  const count = (l: readonly Project[]): number => l.reduce((n, p) => n + p.deliveries.length, 0)
  // Half a copy put back would look like a whole one: nothing goes in while something cannot be read.
  const held = await storedIssues(), before = loadProjects(), empty = !before.length && !held?.length
  if (!held || !(await canOpen('ifc-workspace-projects')) || !(await canOpen('ifc-workspace-rounds')) || !(await canOpen('ifc-workspace-decisions'))) return { ok: false, why: 'unread' }
  if (!changeProjects((l) => mergeProjects(l, b.projects))) return { ok: false, why: 'no-room' }
  if (b.rules.length && !changeRuleSets((l) => mergeRuleSets(l, b.rules))) return { ok: false, why: 'no-room' }
  if (b.tracked.length && !(await changeIssues((l, next) => ({ issues: mergeIssues(l, b.tracked, next), pictures: b.pictures })))) return { ok: false, why: 'no-room' }
  const after = loadProjects(), kept = new Set(after.flatMap((p) => p.deliveries.map((d) => d.id)))
  const had = new Set(before.flatMap((p) => p.deliveries.map((d) => d.id)))
  let filled = 0
  for (const [id, list] of Object.entries(b.issues)) if (kept.has(id) && !(await getFindings(id))) { if (!(await putIssues(id, list))) return { ok: false, why: 'no-room' }; if (had.has(id)) filled++ }
  // What was decided goes to the project its version is in here, which may be another one than in the copy (../round/separate).
  const home = new Map(after.flatMap((p) => p.deliveries.map((d) => [d.id, p.id]))), ours = new Set(after.map((p) => p.id))
  const lines = b.decisions.flatMap((x) => { const d = x as { projectId: string; deliveryId: string }, projectId = home.get(d.deliveryId) ?? d.projectId; return ours.has(projectId) ? [projectId === d.projectId ? d : { ...d, projectId }] : [] })
  const ours2 = new Set(((await storedLines()) ?? []).map((x) => (x as { id?: string }).id)), decided = lines.filter((x) => !ours2.has((x as { id?: string }).id)).length
  if (!(await joinDecisions(lines))) return { ok: false, why: 'no-room' }
  if (!(await joinMemory(new Map(Object.entries(b.memory).filter(([id]) => kept.has(id)))))) return { ok: false, why: 'no-room' }
  joinCopied(b.copied)
  // The one of here stays: a copy never changes how the company looks.
  if (b.brand && !b.one && !loadCompanyBrand()) saveCompanyBrand(b.brand)
  // All there is now is what the file has.
  if (empty && !b.missing.length && !b.one) markBackup(b.at)
  const was = new Set(held.map((i) => i.guid)), all = await storedIssues() ?? [], came = new Set(all.flatMap((i) => (was.has(i.guid) ? [] : [i.guid]))), twice = sameThing(all, came)
  const then = new Map(held.map((i) => [i.guid, JSON.stringify(i)])), changed = all.filter((i) => then.has(i.guid) && then.get(i.guid) !== JSON.stringify(i)).length
  await onDisk(); tellRestored()
  return { ok: true, projects: after.length - before.length, deliveries: count(after) - count(before), ...(changed ? { changed } : {}), ...(decided ? { decided } : {}), ...(came.size ? { tracked: came.size } : {}), ...(twice.length ? { twice } : {}), ...(filled ? { filled } : {}), ...(b.missing.length ? { without: b.missing } : {}) }
}
