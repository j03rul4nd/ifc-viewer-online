// E-PROJECT P3: per-model discipline + role by weighted vote (design T-470 §3.1). Pure.

import { detectDiscipline, detectPhase } from '../context/detect'
import type { ContextSummaryV2, Discipline } from '../context/types'
import type { SignaturesPack } from '../../knowledge/types'
import type { Conf, DisciplinesPack, Ev, ModelRole, ModelRoleKind, ProjectDiscipline } from './types'

/** Header signal weight (design §3.1: +2); the pack has no slot for it yet. */
export const HEADER_WEIGHT = 2

/** Non-element classes that must not dilute entity-mix shares. */
const NON_ELEMENT = new Set([
  'ifcproject', 'ifcsite', 'ifcbuilding', 'ifcbuildingstorey', 'ifcfacility', 'ifcfacilitypart', 'ifczone',
  'ifcdistributionsystem', 'ifcsystem', 'ifcgroup', 'ifcdistributionport', 'ifcopeningelement', '_other',
])

const HEADER_RULES: { re: RegExp; d: ProjectDiscipline; label: string; code: string }[] = [
  { re: /tekla|advance\s*steel|sds\/?2|robot|etabs|scia|sap2000/i, d: 'structure', label: 'structural authoring tool', code: 'headerStructure' },
  { re: /magicad|dds-cad|plancal|revit\s*mep|cadmep|stabicad/i, d: 'mep', label: 'MEP authoring tool', code: 'headerMep' },
  { re: /civil\s*3d|openroads|openrail|openbridge|novapoint|istram/i, d: 'civil-infra', label: 'civil authoring tool', code: 'headerCivil' },
]

const FROM_MODEL_DETECT: Record<Discipline, ProjectDiscipline | null> = {
  architecture: 'architecture', structure: 'structure', mep: 'mep', infra: 'civil-infra', site: 'site-landscape', mixed: null,
}

function elementCounts(s: ContextSummaryV2): { byLower: Map<string, number>; total: number } {
  const byLower = new Map<string, number>()
  let total = 0
  for (const [k, n] of Object.entries(s.classCounts)) {
    const l = k.toLowerCase()
    if (NON_ELEMENT.has(l)) continue
    byLower.set(l, (byLower.get(l) ?? 0) + n)
    total += n
  }
  return { byLower, total }
}

/** System names arrive as "Name [PREDEFINEDTYPE]", possibly truncated at the cap. */
function systemTypeOf(name: string): string | null {
  const m = /\[([A-Z_]+)\]?\s*$/i.exec(name)
  return m ? m[1].toUpperCase() : null
}
const systemMatches = (t: string, wanted: string) => t === wanted || (t.length >= 6 && wanted.startsWith(t))

export interface DisciplineVote {
  discipline: ProjectDiscipline
  confidence: Conf
  evidence: Ev[]
  scores: Partial<Record<ProjectDiscipline, number>>
}

export function voteDiscipline(s: ContextSummaryV2, pack: DisciplinesPack, sig: Pick<SignaturesPack, 'classGroups'>): DisciplineVote {
  const w = pack.weights
  const raw = new Map<ProjectDiscipline, number>()
  const verifiedHit = new Set<ProjectDiscipline>()
  const evidence: Ev[] = []
  const add = (d: ProjectDiscipline, ev: Ev, verified: boolean) => {
    raw.set(d, (raw.get(d) ?? 0) + ev.weight)
    if (verified) verifiedHit.add(d)
    evidence.push({ ...ev, params: { ...ev.params, discipline: d }, level: verified ? 'evidence' : 'info', detail: `${d}: ${ev.detail}` })
  }

  // 1. ISO 19650 role code (already parsed into modelKey by the collector).
  const role = s.modelKey.iso19650?.role?.toUpperCase()
  const rc = role ? pack.roleCodes[role] : undefined
  if (role && rc) add(rc.discipline, { signal: 'fileRole', weight: w.fileRole, detail: `role code "${role}" in file name`, code: 'fileRole', params: { role }, source: rc.sources[0] }, rc.verified)

  const { byLower, total } = elementCounts(s)
  const systems = s.groups.systemNames.map(systemTypeOf).filter((x): x is string => !!x)
  const psets = new Set(Object.keys(s.psetNames))

  for (const def of pack.disciplines) {
    // 2. Distribution systems.
    const sys = systems.filter((t) => def.systemTypes.some((x) => systemMatches(t, x)))
    if (sys.length) add(def.id, { signal: 'systems', weight: w.systems, detail: `systems ${[...new Set(sys)].join(', ')}`, code: 'systems', params: { list: [...new Set(sys)].join(', ') }, source: def.sources[0] }, def.verified)
    // 3. Entity mix.
    if (total > 0 && def.entityMix.classes.length) {
      const n = def.entityMix.classes.reduce((a, c) => a + (byLower.get(c.toLowerCase()) ?? 0), 0)
      const share = n / total
      if (share >= def.entityMix.minShare) {
        add(def.id, { signal: 'entityMix', weight: w.entityMix, detail: `${Math.round(share * 100)}% of elements ≥ ${Math.round(def.entityMix.minShare * 100)}%`, code: 'entityMix', params: { pct: Math.round(share * 100), min: Math.round(def.entityMix.minShare * 100) }, source: def.sources[0] }, def.verified)
      }
    }
    // 5. Psets.
    const hit = def.psets.filter((p) => psets.has(p))
    if (hit.length) add(def.id, { signal: 'psets', weight: w.psets, detail: hit.slice(0, 3).join(', '), code: 'psets', params: { list: hit.slice(0, 3).join(', ') }, source: def.sources[0] }, def.verified)
  }

  // 4. Header (originating application).
  const app = `${s.header.originatingSystem ?? ''} ${s.header.app ?? ''}`
  for (const r of HEADER_RULES) if (r.re.test(app)) add(r.d, { signal: 'header', weight: HEADER_WEIGHT, detail: r.label, code: r.code }, true)

  // 5b. Structural signals.
  const ss = s.structuralSignals
  if ((ss.loadBearingTrue > 0 && ss.loadBearingTrue > ss.loadBearingFalse) || ss.rebar > 0 || ss.analyticalModel || ss.steelProfiles > 0) {
    add('structure', { signal: 'structuralSignals', weight: w.psets, detail: `load-bearing ${ss.loadBearingTrue}/${ss.loadBearingTrue + ss.loadBearingFalse}, rebar ${ss.rebar}`, code: 'structuralSignals', params: { lb: ss.loadBearingTrue, total: ss.loadBearingTrue + ss.loadBearingFalse, rebar: ss.rebar } }, true)
  }

  // 6. Model-level detect.ts, tie-breaker.
  const md = FROM_MODEL_DETECT[detectDiscipline(s, sig)]
  if (md) add(md, { signal: 'modelDetect', weight: w.modelDetect, detail: 'model-level detector', code: 'modelDetect' }, true)

  const ranked = [...raw.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
  const top = ranked[0]?.[1] ?? 0
  const scores: Partial<Record<ProjectDiscipline, number>> = {}
  for (const [d, v] of ranked) scores[d] = top ? Math.round((v / top) * 100) / 100 : 0
  if (!ranked.length) return { discipline: 'mixed', confidence: 'low', evidence, scores }

  const [d1, s1] = ranked[0]
  const s2 = ranked[1]?.[1] ?? 0
  // A generic "mep" runner-up does not make an MEP sub-discipline model "mixed".
  const competing = ranked[1] && !(d1.startsWith('mep') && ranked[1][0].startsWith('mep'))
  if (competing && (s1 - s2) / s1 < pack.mixedMargin) return { discipline: 'mixed', confidence: 'low', evidence, scores }

  let confidence: Conf = s1 >= 7 ? 'high' : s1 >= 4 ? 'medium' : 'low'
  // Unverified sources stay at info level: they can never alone make it "high".
  if (confidence === 'high' && !verifiedHit.has(d1)) confidence = 'medium'
  return { discipline: d1, confidence, evidence, scores }
}

export function inferRole(s: ContextSummaryV2, discipline: ProjectDiscipline, pack: DisciplinesPack): ModelRoleKind {
  const code = s.modelKey.iso19650?.role?.toUpperCase()
  if (discipline === 'coordination' || (code && pack.roleCodes[code]?.discipline === 'coordination')) return 'coordination'
  if (detectPhase(s) === 'as-built') return 'as-built'
  const { byLower, total } = elementCounts(s)
  const terrain = (byLower.get('ifcgeographicelement') ?? 0) + (byLower.get('ifcbuildingelementproxy') ?? 0)
  const geo = s.georef.level && s.georef.level !== 'none'
  if (total > 0 && terrain / total > 0.6 && geo) return 'survey'
  if (/referenceview/i.test(`${s.header.preprocessor ?? ''} ${s.header.app ?? ''}`)) return 'reference'
  return 'authoring'
}

export function modelRole(modelId: string, s: ContextSummaryV2, pack: DisciplinesPack, sig: Pick<SignaturesPack, 'classGroups'>): ModelRole {
  const v = voteDiscipline(s, pack, sig)
  const iso = s.modelKey.iso19650
  const st = s.storeys
  const scope: ModelRole['scope'] = {}
  if (st.length) scope.storeys = [st[0].name, st[st.length - 1].name]
  if (iso?.volume && !/^(ZZ|XX)$/i.test(iso.volume)) { scope.volume = iso.volume; scope.zone = iso.volume }
  return {
    modelId, fileName: s.modelKey.fileName, discipline: v.discipline, role: inferRole(s, v.discipline, pack),
    confidence: v.confidence, evidence: v.evidence, scores: v.scores, scope,
  }
}
