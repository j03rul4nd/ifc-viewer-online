// E-PROJECT P3 (D-446): per-model ContextSummaryV2[] → ProjectContext. The reducer is
// pure; packs are passed in. `loadProjectPacks` loads them lazily (own Vite chunks).

import { loadSignatures } from '../../knowledge/loader'
import { detectPhase, scoreProjectTypes } from '../context/detect'
import type { ContextSummaryV2 } from '../context/types'
import { modelRole } from './discipline'
import { buildRelations, projectKeyOf } from './relations'
import type {
  Conf, DisciplinesPack, Ev, EvParams, MissionId, ModelRole, ProjectContext, ProjectExpectationsPack, ProjectModelInput, ProjectPacks,
} from './types'

const pick = <T>(m: unknown) => ((m as { default?: T }).default ?? m) as T
let packsP: Promise<ProjectPacks> | null = null

/** Lazy, cached; rejected loads are retried next time. */
export function loadProjectPacks(): Promise<ProjectPacks> {
  if (!packsP) {
    packsP = Promise.all([
      import('../../knowledge/disciplines.json').then((m) => pick<DisciplinesPack>(m)),
      import('../../knowledge/project-expectations.json').then((m) => pick<ProjectExpectationsPack>(m)),
      loadSignatures(),
    ]).then(([disciplines, expectations, signatures]) => ({ disciplines, expectations, signatures }))
    packsP.catch(() => { packsP = null })
  }
  return packsP
}

const CONF_RANK: Record<Conf, number> = { low: 0, medium: 1, high: 2 }
const ARCH_OR_CIVIL = new Set(['architecture', 'civil-infra'])
/**
 * Signature types that describe how the building is built or serviced (structural
 * system, MEP density), not what it is used for. They never name the project function.
 */
export const NON_USE_TYPES = new Set(['steel_structure', 'concrete_precast_modular', 'mep_heavy'])

/** detect.ts evidence string ("spaces:29/60", "not:class:IfcPile") → i18n code + params. */
export function signatureEvidence(raw: string): { code: string; params: EvParams } {
  const neg = raw.startsWith('not:')
  const s = neg ? raw.slice(4) : raw
  const out = (code: string, params: EvParams = {}) => ({ code: `sig.${code}`, params: neg ? { ...params, not: 1 } : params })
  let m: RegExpExecArray | null
  if ((m = /^spaces:(\d+)\/(\d+)$/.exec(s))) return out('spaces', { hits: +m[1], total: +m[2] })
  if ((m = /^class:(.+)×(\d+)$/.exec(s))) return out('classCount', { name: m[1], count: +m[2] })
  if ((m = /^group:(.+)=(\d+)%$/.exec(s))) return out('group', { name: m[1], pct: +m[2] })
  if ((m = /^storeys:(\d+)$/.exec(s))) return out('storeys', { count: +m[1] })
  if ((m = /^proxies:(\d+)%$/.exec(s))) return out('proxies', { pct: +m[1] })
  if ((m = /^status:(.+)$/.exec(s))) return out('status', { values: m[1].replace(/\+/g, ', ') })
  if (s === 'alignment') return out('alignment')
  if (s === 'alignment:cant') return out('cant')
  if (s === 'linear-placement') return out('linear')
  if (s === 'user') return out('user')
  if ((m = /^(class|pset|profile|material|name|root):(.*)$/.exec(s))) return out(m[1], { name: m[2] })
  return out('raw', { text: s })
}

function projectFunction(inputs: ProjectModelInput[], roles: ModelRole[], packs: ProjectPacks): ProjectContext['function'] {
  const agg = new Map<string, { score: number; conf: Conf; evidence: Ev[] }>()
  inputs.forEach(({ summary: s }, i) => {
    const mult = ARCH_OR_CIVIL.has(roles[i].discipline) ? 1.5 : 1
    const weight = Math.log10(10 + s.totalElements) * mult
    for (const t of scoreProjectTypes(s, packs.signatures)) {
      if (NON_USE_TYPES.has(t.id)) continue
      const e = agg.get(t.id) ?? { score: 0, conf: 'low' as Conf, evidence: [] }
      e.score += t.score * weight
      if (CONF_RANK[t.confidence] > CONF_RANK[e.conf]) e.conf = t.confidence
      for (const d of t.evidence.slice(0, 3)) {
        const { code, params } = signatureEvidence(d)
        e.evidence.push({ signal: 'signature', weight: t.score, detail: `${s.modelKey.fileName}: ${d}`, code, params: { ...params, file: s.modelKey.fileName } })
      }
      agg.set(t.id, e)
    }
  })
  const ranked = [...agg.entries()].sort((a, b) => b[1].score - a[1].score || a[0].localeCompare(b[0]))
  const max = ranked[0]?.[1].score ?? 0
  return ranked
    .filter(([, e]) => e.score >= max * packs.signatures.keepRatioOfMax)
    .map(([id, e]) => ({ id, confidence: e.conf, evidence: e.evidence.slice(0, 8) }))
}

function projectMission(inputs: ProjectModelInput[]): ProjectContext['mission'] {
  const sums = inputs.map((x) => x.summary)
  let existing = 0
  let total = 0
  for (const s of sums) for (const [k, n] of Object.entries(s.statusValues)) {
    total += n
    if (k === 'EXISTING' || k === 'DEMOLISH') existing += n
  }
  const renovating = sums.filter((s) => detectPhase(s) === 'renovation').map((s) => s.modelKey.fileName)
  if (renovating.length || (total > 0 && existing / total > 0.2)) {
    const ev: Ev[] = [{ signal: 'status', weight: 2, detail: `${existing}/${total} elements EXISTING/DEMOLISH`, code: 'mission.status', params: { existing, total } }]
    if (renovating.length) ev.push({ signal: 'phase', weight: 2, detail: `renovation phase: ${renovating.join(', ')}`, code: 'mission.renovation', params: { files: renovating.join(', ') } })
    const infra = sums.some((s) => s.hasAlignment.any)
    return { id: (infra ? 'infrastructure-upgrade' : 'renovation') as MissionId, evidence: ev }
  }
  const asBuilt = sums.filter((s) => detectPhase(s) === 'as-built').map((s) => s.modelKey.fileName)
  if (asBuilt.length && asBuilt.length * 2 >= sums.length) {
    return { id: 'as-built-handover', evidence: [{ signal: 'phase', weight: 2, detail: `as-built: ${asBuilt.join(', ')}`, code: 'mission.asBuilt', params: { files: asBuilt.join(', ') } }] }
  }
  return null // no evidence → no guess
}

export interface BuildOptions { referenceModelId?: string }

export function buildProjectContext(inputs: ProjectModelInput[], packs: ProjectPacks, opts: BuildOptions = {}): ProjectContext {
  const roles = inputs.map(({ modelId, summary }) => modelRole(modelId, summary, packs.disciplines, packs.signatures))
  const summaries = new Map<string, ContextSummaryV2>(inputs.map((x) => [x.modelId, x.summary]))
  const fn = projectFunction(inputs, roles, packs)
  const top = fn[0]?.id
  const expected = top
    ? (packs.expectations.projectTypes[top] ?? []).map((e) => ({ discipline: e.discipline, required: e.required, source: e.sources[0] ?? '', verified: e.verified }))
    : []
  return {
    v: 1,
    projectKey: projectKeyOf(inputs.map((x) => x.summary)),
    function: fn,
    mission: projectMission(inputs),
    models: roles,
    relations: buildRelations(roles, summaries, opts.referenceModelId),
    expected,
    overridden: {},
  }
}
