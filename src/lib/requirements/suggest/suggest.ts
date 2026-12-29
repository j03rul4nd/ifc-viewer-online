// ─── Rules that fit a project, and projects that fit a rule ──────────────────
// Never a guess dressed as an answer: each proposal says what it was seen in.
// "sure" is only for what the model itself carries or what the same client
// already asked; a country alone is a "maybe". At most two, and none is better
// than a poor one.

import { SOURCES, ready, type Source } from '../asks/sources'
import { inForce } from '../../workspace/rules/store'
import { stateOf } from '../../workspace/rules/team'
import type { RuleSet } from '../../../components/workspace/sections/rules/rules-lib'
import type { Project } from '../../workspace/projects/model'
import type { EirRule } from '../../eir/eir-types'
import { standardSet, type Clues, type Work } from './clues'

export type Why =
  /** The model has groups of data, or a classification, that only this asks for. */
  | { kind: 'data'; names: string[] }
  | { kind: 'client'; client: string; project: string }
  | { kind: 'country'; country: string }
export interface Proposal {
  id: string
  why: Why
  sure: boolean
  /** One of theirs, ready to be used. */
  set?: RuleSet
  /** One that we can open here. */
  source?: Source
  /** Several published there, to look at. */
  browse?: { country: string; count: number }
}
export const MOST = 2

const plain = (s: string): string => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
/** "GuBIMClass v1.2" and "GUBIMCLASS" are the same; "IFC" or "Class" alone say nothing. */
const system = (s: string): string => { const t = plain(s).replace(/ v? ?\d.*$/, '').replace(/ /g, ''); return t.length > 4 ? t : '' }

/** What a set asks for that a model only has when it was made for it. */
export function marksOf(rules: readonly EirRule[]): { sets: string[]; systems: string[] } {
  const sets = new Set<string>(), systems = new Set<string>(), x = (v: unknown): string => (typeof v === 'string' ? v : '')
  for (const r of rules) {
    const any = r as unknown as Record<string, unknown>, spec = any.spec as { requirements?: Array<{ facet: { kind: string; propertySet?: { simpleValue?: string }; system?: { simpleValue?: string } } }> } | undefined
    if (x(any.pset)) sets.add(x(any.pset))
    if (r.type === 'classification' && x(any.system)) systems.add(x(any.system))
    for (const q of spec?.requirements ?? []) { if (q.facet.kind === 'property' && q.facet.propertySet?.simpleValue) sets.add(q.facet.propertySet.simpleValue); if (q.facet.kind === 'classification' && q.facet.system?.simpleValue) systems.add(q.facet.system.simpleValue) }
  }
  return { sets: [...sets].filter((s) => !standardSet(s)), systems: [...systems] }
}

/** The names both have: at least half of what the rules ask for, or it is a coincidence. */
function shared(rules: readonly EirRule[], c: Clues): string[] {
  const m = marksOf(rules), has = new Set(c.sets.map(plain)), sys = new Set(c.systems.map(system).filter(Boolean))
  const sets = m.sets.filter((s) => has.has(plain(s)))
  if (sets.length && sets.length * 2 >= m.sets.length) return sets
  return m.sets.length ? [] : m.systems.filter((s) => system(s) && sys.has(system(s)))
}

const works = (s: Source, w: Work | undefined): boolean => !w || (w === 'rail' || w === 'road' ? !s.work || s.work === w : !s.work)

export function propose({ project, clues, sets, projects, home = '', not = [] }: {
  project: Pick<Project, 'id' | 'client' | 'check'>; clues: Clues; sets: readonly RuleSet[]; projects: readonly Project[]
  /** Where the person is, when the model does not say where it is. */ home?: string; /** Told "not for this project". */ not?: readonly string[]
}): Proposal[] {
  // It already has rules of a client: somebody chose them.
  if (project.check.kind === 'ids') return []
  const out: Proposal[] = [], put = (p: Proposal): void => { if (!not.includes(p.id) && !out.some((x) => x.id === p.id)) out.push(p) }
  const usable = sets.filter((s) => inForce(s) && stateOf(s) !== 'withdrawn')
  for (const s of usable) { const names = shared(inForce(s)!.rules, clues); if (names.length) put({ id: `set:${s.id}`, set: s, sure: true, why: { kind: 'data', names } }) }
  for (const s of SOURCES) { const names = s.marks ? clues.sets.filter((n) => s.marks!.test(n)) : []; if (names.length) put({ id: `source:${s.id}`, source: s, sure: true, why: { kind: 'data', names } }) }
  const client = plain(project.client)
  if (client.length > 2) for (const p of projects) {
    if (p.id === project.id || p.example || plain(p.client) !== client || p.check.kind !== 'ids' || !p.check.set) continue
    const id = p.check.set.id, s = usable.find((x) => x.id === id)
    if (s) put({ id: `set:${s.id}`, set: s, sure: true, why: { kind: 'client', client: project.client.trim(), project: p.name } })
  }
  // Without anything of its own, what is published where it is built. A place says where, never which.
  const country = clues.country ?? home
  if (!out.length && country) {
    const l = SOURCES.filter((s) => s.country === country && works(s, clues.work)), one = l.filter(ready)
    if (one.length === 1) put({ id: `source:${one[0].id}`, source: one[0], sure: false, why: { kind: 'country', country } })
    else if (l.length) put({ id: `browse:${country}`, browse: { country, count: l.length }, sure: false, why: { kind: 'country', country } })
  }
  return out.slice(0, MOST)
}

/** The other way round: whose projects a set fits, without the ones that already have rules. */
export function fits(set: RuleSet, projects: readonly Project[], clues: (id: string) => Clues | undefined): Array<{ project: Project; why: Why }> {
  const v = inForce(set)
  if (!v || stateOf(set) === 'withdrawn') return []
  const clients = new Map(projects.filter((p) => !p.example && p.check.kind === 'ids' && p.check.set?.id === set.id && plain(p.client).length > 2).map((p) => [plain(p.client), p]))
  return projects.filter((p) => !p.archived && !p.example && p.check.kind === 'profile').flatMap((project): Array<{ project: Project; why: Why }> => {
    const c = clues(project.id), names = c ? shared(v.rules, c) : [], other = clients.get(plain(project.client))
    return names.length ? [{ project, why: { kind: 'data', names } }] : other ? [{ project, why: { kind: 'client', client: project.client.trim(), project: other.name } }] : []
  })
}
