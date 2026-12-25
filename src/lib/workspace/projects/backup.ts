// ─── Backup of the projects ──────────────────────────────────────────────────
// Projects live in one browser. A backup is one JSON file with every project,
// its deliveries, what failed in them, the user's rule sets and the issues they track; not the IFC files, which can be huge and
// are the user's own. Restoring merges: nothing already here is lost or doubled.

import { MAX_PROJECTS, MAX_STORED_ISSUES, readProjects, type Delivery, type Project, type StoredIssue } from './model'
import type { RuleSet } from '../../../components/workspace/sections/rules/rules-lib'
import { MAX_ISSUES, mergeIssues, readIssue, type Issue } from '../issues/model'
import { allIssues, changeIssues, getPictures } from '../issues/store'
import { changeRuleSets, loadRuleSets, mergeRuleSets, readRuleSets } from '../rules/store'
import { markBackup } from './last-backup'
import { changeProjects, getFindings, loadProjects, putIssues } from './store'

const KIND = 'ifc-viewer-online/projects'

export interface Backup { kind: typeof KIND; v: 1; at: string; projects: Project[]; issues: Record<string, StoredIssue[]>; rules?: RuleSet[]; tracked?: Issue[]; pictures?: Record<string, string> }

export async function makeBackup(at = new Date().toISOString()): Promise<Backup> {
  const projects = loadProjects(), issues: Backup['issues'] = {}
  for (const d of projects.flatMap((p) => p.deliveries)) { const i = await getFindings(d.id); if (i) issues[d.id] = i }
  const tracked = await allIssues()
  return { kind: KIND, v: 1, at, projects, issues, rules: loadRuleSets(), tracked, pictures: await getPictures(tracked.flatMap((i) => i.viewpoints.map((v) => v.guid))) }
}

const isIssue = (v: unknown): v is StoredIssue => {
  const i = v as StoredIssue
  return !!i && typeof i === 'object' && [i.r, i.c, i.n, i.m].every((x) => typeof x === 'string') && ['error', 'warning', 'info'].includes(i.s) && (i.g === null || typeof i.g === 'string')
}

/** Null when the text is not one of our backups. */
export function readBackup(text: string): Required<Pick<Backup, 'projects' | 'issues' | 'rules' | 'tracked' | 'pictures'>> & { at: string } | null {
  let v: Backup
  try { v = JSON.parse(text) as Backup } catch { return null }
  if (v?.kind !== KIND || v.v !== 1) return null
  const projects = readProjects(v), known = new Set(projects.flatMap((p) => p.deliveries.map((d) => d.id)))
  const issues: Backup['issues'] = {}
  for (const [id, list] of Object.entries(v.issues ?? {})) if (known.has(id) && Array.isArray(list)) issues[id] = list.filter(isIssue).slice(0, MAX_STORED_ISSUES)
  const pictures = Object.fromEntries(Object.entries(v.pictures ?? {}).filter(([, x]) => typeof x === 'string' && x.startsWith('data:image/')))
  return { at: typeof v.at === 'string' ? v.at : '', projects, issues, rules: readRuleSets(v.rules), tracked: (Array.isArray(v.tracked) ? v.tracked : []).flatMap((i) => readIssue(i) ?? []).slice(0, MAX_ISSUES), pictures }
}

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

/** Joins two lists: the same project keeps every delivery of both and the settings changed last. */
export function mergeProjects(here: readonly Project[], there: readonly Project[]): Project[] {
  const out = [...here]
  for (const p of there) {
    const i = out.findIndex((x) => x.id === p.id)
    if (i < 0) { if (out.length < MAX_PROJECTS) out.push(p); continue }
    const mine = out[i], have = new Set(mine.deliveries.map((d) => d.id))
    const deliveries = joinChains(mine.deliveries, p.deliveries, have)
    out[i] = { ...(p.updated > mine.updated ? p : mine), deliveries }
  }
  return out
}

export type RestoreResult = { ok: true; projects: number; deliveries: number } | { ok: false; why: 'not-a-backup' | 'no-room' }

export async function restoreBackup(text: string): Promise<RestoreResult> {
  const b = readBackup(text)
  if (!b) return { ok: false, why: 'not-a-backup' }
  const count = (l: readonly Project[]): number => l.reduce((n, p) => n + p.deliveries.length, 0)
  const before = loadProjects(), empty = !before.length && !(await allIssues()).length
  if (!changeProjects((l) => mergeProjects(l, b.projects))) return { ok: false, why: 'no-room' }
  if (b.rules.length && !changeRuleSets((l) => mergeRuleSets(l, b.rules))) return { ok: false, why: 'no-room' }
  if (b.tracked.length && !(await changeIssues((l, next) => ({ issues: mergeIssues(l, b.tracked, next), pictures: b.pictures })))) return { ok: false, why: 'no-room' }
  const after = loadProjects(), kept = new Set(after.flatMap((p) => p.deliveries.map((d) => d.id)))
  for (const [id, list] of Object.entries(b.issues)) if (kept.has(id) && !(await getFindings(id))) await putIssues(id, list)
  // All there is now is what the file has.
  if (empty) markBackup(b.at)
  return { ok: true, projects: after.length - before.length, deliveries: count(after) - count(before) }
}
