// ─── The user's own rule sets ────────────────────────────────────────────────
// Written in Rules, kept in this browser, and picked by a project as what its
// deliveries are checked against. Small (text), so localStorage, like projects.

import { useSyncExternalStore } from 'react'
import type { RuleSet, RuleSetVersion } from '../../../components/workspace/sections/rules/rules-lib'
import { saveText } from '../keep/keep'
import { join, readMessages } from '../threads/model'
import type { Project, ProjectCheck } from '../projects/model'

const KEY = 'ifc:workspace-rules:v1'
export const MAX_SETS = 200

const str = (v: unknown): v is string => typeof v === 'string'
const obj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)

function readVersion(v: unknown): RuleSetVersion[] {
  if (!obj(v) || !Number.isInteger(v.version) || ![v.author, v.date, v.note].every(str) || !['draft', 'review', 'approved'].includes(v.status as string) || !Array.isArray(v.rules)) return []
  const rules = v.rules.filter((r) => obj(r) && [r.id, r.type, r.entity, r.severity].every(str))
  return [{ ...v, rules } as unknown as RuleSetVersion]
}

/** What can be trusted of stored or restored text. A set without a version is not a set. */
export function readRuleSets(v: unknown): RuleSet[] {
  if (!Array.isArray(v)) return []
  return v.flatMap((x): RuleSet[] => {
    if (!obj(x) || ![x.id, x.name, x.discipline].every(str) || !Array.isArray(x.versions)) return []
    const versions = x.versions.flatMap(readVersion)
    const comments = (Array.isArray(x.comments) ? x.comments : []).filter((c) => obj(c) && [c.author, c.date, c.text].every(str) && Number.isInteger(c.version))
    if (!versions.length) return []
    const talk = readMessages(x.talk), tags = Array.isArray(x.tags) ? x.tags.filter(str) : [], from = x.from, gone = x.withdrawn
    return [{
      id: x.id, name: x.name, discipline: x.discipline, versions, comments,
      ...(talk.length ? { talk } : {}), ...(tags.length ? { tags } : {}),
      ...(obj(from) && str(from.set) && str(from.name) && Number.isInteger(from.version) ? { from: { set: from.set, name: from.name, version: from.version, ...(Number.isInteger(from.start) ? { start: from.start as number } : {}) } } : {}),
      ...(obj(gone) && str(gone.by) && str(gone.at) ? { withdrawn: { by: gone.by, at: gone.at } } : {}),
    } as RuleSet]
  })
}

let cache: { raw: string | null; list: RuleSet[] } | null = null
const subs = new Set<() => void>()

export function loadRuleSets(): RuleSet[] {
  let raw: string | null = null
  try { raw = localStorage.getItem(KEY) } catch { return cache?.list ?? [] }
  if (cache && cache.raw === raw) return cache.list
  let list: RuleSet[] = []
  try { list = raw ? readRuleSets((JSON.parse(raw) as { sets?: unknown }).sets) : [] } catch { /* unreadable: start empty */ }
  cache = { raw, list }
  return list
}

/** False = it could not be saved and nothing changed. */
export function changeRuleSets(f: (l: RuleSet[]) => RuleSet[]): boolean {
  const list = f(loadRuleSets())
  if (list.length > MAX_SETS) return false
  const raw = JSON.stringify({ v: 1, sets: list })
  try { saveText(KEY, raw) } catch { return false }
  cache = { raw, list }
  subs.forEach((s) => s())
  return true
}

function subscribe(cb: () => void): () => void {
  subs.add(cb)
  const other = (e: StorageEvent): void => { if (e.key === KEY || e.key === null) cb() }
  addEventListener('storage', other)
  return () => { subs.delete(cb); removeEventListener('storage', other) }
}
const NONE: RuleSet[] = []
export const useRuleSets = (): RuleSet[] => useSyncExternalStore(subscribe, loadRuleSets, () => NONE)

/** Joins a backup: a set that is not here is added, and one that is here keeps the copy with more history. */
export function mergeRuleSets(here: readonly RuleSet[], there: readonly RuleSet[]): RuleSet[] {
  const out = [...here]
  for (const s of there) {
    const i = out.findIndex((x) => x.id === s.id)
    if (i < 0) { if (out.length < MAX_SETS) out.push(s) }
    else {
      // The longer history stays, and what was said is joined: it can only be added.
      const talk = join(out[i].talk ?? [], s.talk ?? []), keep = s.versions.length > out[i].versions.length ? s : out[i]
      out[i] = talk.length ? { ...keep, talk } : keep
    }
  }
  return out
}

// ── What a project checks against ─────────────────────────────────────────────

/** The version people check against: the last approved one, never a draft. */
export const inForce = (s: RuleSet): RuleSetVersion | null => [...s.versions].reverse().find((v) => v.status === 'approved') ?? null

/**
 * What of a set can be put on a project. In a company, only what its server has: an approval that is on its way, or
 * that was refused, is none. One that the company does not have was signed by nobody that counts; what a client asks
 * is of whoever keeps it, and is used as such.
 */
export function usable(s: RuleSet, /** As the company has it, or null. */ there: RuleSet | null, company: boolean): RuleSet | null {
  if (!company) return inForce(s) ? s : null
  if (there) return inForce(there) ? there : null
  const v = inForce(s)
  return v && !v.approvedBy ? s : null
}

/** What a project checks against, looked for in the rules of its company: null when there is nothing to say. */
export function unapproved(c: ProjectCheck, company: readonly RuleSet[] | null): { set: RuleSet; version: number; /** The one that it could use. */ good: number | null } | null {
  if (c.kind !== 'ids' || !c.set || !company) return null
  const { id, version } = c.set, set = company.find((s) => s.id === id)
  return !set || set.versions.some((v) => v.version === version && v.status === 'approved') ? null : { set, version, good: inForce(set)?.version ?? null }
}

/** The approved version as a project's check. The project keeps its own copy, so a later change never alters a past result. */
export async function ruleSetCheck(s: RuleSet): Promise<ProjectCheck | null> {
  const v = inForce(s)
  if (!v) return null
  const { exportSetIds } = await import('../../../components/workspace/sections/rules/rules-lib')
  return { kind: 'ids', name: `${s.name} · v${v.version}`, xml: exportSetIds(s, v, true), set: { id: s.id, version: v.version } }
}

/** The set a project uses, when a newer version than the project's has been approved. */
export function newerRules(c: ProjectCheck, sets: readonly RuleSet[]): { set: RuleSet; version: number; from: number } | null {
  if (c.kind !== 'ids' || !c.set) return null
  const { id, version: from } = c.set, set = sets.find((s) => s.id === id), v = set && inForce(set)
  return set && v && v.version > from ? { set, version: v.version, from } : null
}

export const projectsUsing = (setId: string, projects: readonly Project[]): Array<{ project: Project; version: number }> =>
  projects.flatMap((p) => (!p.archived && p.check.kind === 'ids' && p.check.set?.id === setId ? [{ project: p, version: p.check.set.version }] : []))
