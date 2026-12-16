// E-PROJECT P4 (D-446): cross-model checks X-01..X-07 (design T-470 §3.4). Pure
// functions over ProjectContext + the per-model summaries. This layer is optional:
// it is NOT part of RULE_COUNT (44) and never feeds the health score.
//
// X-04 is the free variant only: the same GlobalId (hash8) in two models, i.e. the same
// element exported twice. Geometric clash detection stays Pro (D-371).

import type { SeverityLetter } from '../../knowledge/types'
import type { ContextSummaryV2 } from '../context/types'
import type { DisciplinesPack, Ev, ProjectContext, ProjectDiscipline } from './types'

export type CrossCheckId = 'X-01' | 'X-02' | 'X-03' | 'X-04' | 'X-05' | 'X-06' | 'X-07'

export interface CrossFinding {
  id: CrossCheckId
  severity: SeverityLetter
  /** Model the finding is attributed to ('' = project level). */
  modelId: string
  discipline: ProjectDiscipline | string
  /** i18n key in the `project` namespace, with interpolation params. */
  messageKey: string
  params: Record<string, string | number>
  evidence: Ev[]
  /** Knowledge source ids (src/knowledge/sources.json). */
  sources: string[]
  /** X-04: the other model holding the same elements (P7 isolates both copies). */
  relatedModelId?: string
}

export interface CrossCheckOptions {
  /** Ids of verified knowledge sources; severity above I requires one of them. */
  verifiedSources: ReadonlySet<string>
  disciplines: DisciplinesPack
}

export const STOREY_WARN_M = 0.01
export const STOREY_ERROR_M = 0.05
export const GEOREF_TOL_M = 0.01
export const GEOREF_ROT_TOL_DEG = 0.01
export const GRID_ORIGIN_TOL_M = 0.01
/** Classes that only a structural model should author. */
export const CORE_STRUCTURAL = ['IfcColumn', 'IfcFooting', 'IfcPile', 'IfcReinforcingBar', 'IfcReinforcingMesh', 'IfcTendon']
/** Distribution flow classes that do not belong in a structural model. */
export const FLOW_CLASSES = ['IfcDuctSegment', 'IfcPipeSegment', 'IfcCableSegment', 'IfcCableCarrierSegment', 'IfcFlowSegment', 'IfcDuctFitting', 'IfcPipeFitting']

const SPATIAL_SOURCES = ['ifc43-docs']
const RANK: Record<SeverityLetter, number> = { I: 0, W: 1, E: 2 }
const SAMPLE = 5

/** W/E only with at least one verified source; otherwise capped to I. */
export function capSeverity(want: SeverityLetter, sources: string[], verified: ReadonlySet<string>): SeverityLetter {
  return RANK[want] > 0 && !sources.some((s) => verified.has(s)) ? 'I' : want
}

const isMep = (d: string) => d === 'mep' || d.startsWith('mep-')

export function runCrossModelChecks(ctx: ProjectContext, summaries: Map<string, ContextSummaryV2>, opts: CrossCheckOptions): CrossFinding[] {
  const out: CrossFinding[] = []
  const disc = new Map(ctx.models.map((m) => [m.modelId, m.discipline]))
  const push = (f: Omit<CrossFinding, 'severity'> & { want: SeverityLetter }) => {
    const { want, ...rest } = f
    out.push({ ...rest, severity: capSeverity(want, f.sources, opts.verifiedSources) })
  }
  if (ctx.models.length < 2) return out
  const r = ctx.relations
  const ref = r.reference

  // X-07 gates X-01..X-06: unrelated files would only produce noise.
  if (!r.sameProject.ok) {
    push({ id: 'X-07', want: 'I', modelId: '', discipline: 'coordination', messageKey: 'x07.notSameProject', params: { count: ctx.models.length }, evidence: r.sameProject.evidence, sources: ['practice-heuristic'] })
    return out
  }

  for (const m of ctx.models) {
    const id = m.modelId
    if (id === ref) continue
    const d = m.discipline

    // X-01 storeys
    const st = r.storeys.byModel[id]
    if (st && st.offsets.length) {
      const max = st.offsets.reduce((a, o) => Math.max(a, Math.abs(o.deltaM)), 0)
      const consistent = st.matched >= 2 && st.offsets.length === st.matched && st.offsets.every((o) => Math.abs(o.deltaM - st.offsets[0].deltaM) < 1e-3)
      const want: SeverityLetter = consistent ? 'I' : max > STOREY_ERROR_M ? 'E' : max > STOREY_WARN_M ? 'W' : 'I'
      if (max > STOREY_WARN_M || consistent) {
        push({
          id: 'X-01', want, modelId: id, discipline: d,
          messageKey: consistent ? 'x01.consistentOffset' : 'x01.storeyOffset',
          params: { count: st.offsets.length, maxM: max, storey: st.offsets[0].name },
          evidence: st.offsets.slice(0, SAMPLE).map((o) => ({ signal: 'storey', weight: o.deltaM, detail: `${o.name}: Δ ${o.deltaM} m`, code: 'check.storey', params: { name: o.name, deltaM: o.deltaM }, source: SPATIAL_SOURCES[0] })),
          sources: SPATIAL_SOURCES,
        })
      }
    }

    // X-02 georef
    const g = r.georef.byModel[id]
    const s = summaries.get(id)
    const rs = summaries.get(ref)
    if (g && s && rs) {
      const ev: Ev[] = []
      let want: SeverityLetter | null = null
      const raise = (w: SeverityLetter) => { if (!want || RANK[w] > RANK[want]) want = w }
      if (g.epsgMatch === false) { raise('E'); ev.push({ signal: 'epsg', weight: -1, detail: `EPSG ${s.georef.epsg ?? s.geo.epsg} ≠ ${rs.georef.epsg ?? rs.geo.epsg}`, code: 'check.epsg', params: { value: String(s.georef.epsg ?? s.geo.epsg), reference: String(rs.georef.epsg ?? rs.geo.epsg) } }) }
      for (const [k, v] of [['dE', g.dE], ['dN', g.dN], ['dH', g.dH]] as const) {
        if (v != null && Math.abs(v) > GEOREF_TOL_M) { raise('W'); ev.push({ signal: k, weight: v, detail: `${k} = ${v} m`, code: `check.${k}`, params: { value: v } }) }
      }
      if (g.dRotDeg != null && Math.abs(g.dRotDeg) > GEOREF_ROT_TOL_DEG) { raise('W'); ev.push({ signal: 'rotation', weight: g.dRotDeg, detail: `Δrot = ${g.dRotDeg}°`, code: 'check.rotation', params: { value: g.dRotDeg } }) }
      if (s.georef.scale != null && rs.georef.scale != null && Math.abs(s.georef.scale - rs.georef.scale) > 1e-9) { raise('W'); ev.push({ signal: 'scale', weight: -1, detail: `scale ${s.georef.scale} ≠ ${rs.georef.scale}`, code: 'check.scale', params: { value: s.georef.scale, reference: rs.georef.scale } }) }
      const strong = (l?: string) => l === 'LoGeoRef40' || l === 'LoGeoRef50'
      if ((s.georef.level ?? 'none') === 'none' && strong(rs.georef.level)) { raise('W'); ev.push({ signal: 'level', weight: -1, detail: `no georeference; reference is ${rs.georef.level}`, code: 'check.noGeoref', params: { level: String(rs.georef.level) } }) }
      if (want) push({ id: 'X-02', want, modelId: id, discipline: d, messageKey: 'x02.georefMismatch', params: { reference: rs.modelKey.fileName }, evidence: ev.map((e) => ({ ...e, source: 'ifc43-docs' })), sources: SPATIAL_SOURCES })
    }

    // X-03 coordinates
    const gr = r.grids.byModel[id]
    if (r.grids.sharedTags.length && gr?.originDeltaM != null && gr.originDeltaM > GRID_ORIGIN_TOL_M) {
      push({ id: 'X-03', want: 'E', modelId: id, discipline: d, messageKey: 'x03.gridOrigin', params: { deltaM: gr.originDeltaM }, evidence: [{ signal: 'grid', weight: -gr.originDeltaM, detail: `grid origin Δ ${gr.originDeltaM} m`, code: 'check.gridOrigin', params: { deltaM: gr.originDeltaM }, source: 'ifc43-docs' }], sources: SPATIAL_SOURCES })
    }
    if (r.placement.farApart.includes(id)) {
      push({ id: 'X-03', want: 'E', modelId: id, discipline: d, messageKey: 'x03.farApart', params: {}, evidence: [{ signal: 'placement', weight: -1, detail: 'no overlap with the reference and far apart (approximate placement boxes)', code: 'check.farApart', params: {}, source: 'ifc43-docs' }], sources: SPATIAL_SOURCES })
    }
  }

  // X-04 same GlobalId (identity hash) across models of different disciplines
  const owner = new Map<string, { modelId: string; cls: string }>()
  const dups = new Map<string, { other: string; keys: { k: string; c: string }[] }>()
  for (const m of ctx.models) {
    for (const k of summaries.get(m.modelId)?.dupKeys ?? []) {
      const prev = owner.get(k.k)
      if (!prev) { owner.set(k.k, { modelId: m.modelId, cls: k.c }); continue }
      if (prev.modelId === m.modelId || disc.get(prev.modelId) === m.discipline) continue
      const key = `${m.modelId}\u0000${prev.modelId}`
      const e = dups.get(key) ?? { other: prev.modelId, keys: [] }
      e.keys.push(k)
      dups.set(key, e)
    }
  }
  for (const [key, e] of dups) {
    const id = key.split('\u0000')[0]
    push({
      id: 'X-04', want: 'W', modelId: id, discipline: disc.get(id) ?? 'mixed', messageKey: 'x04.duplicates',
      params: { count: e.keys.length, other: summaries.get(e.other)?.modelKey.fileName ?? e.other },
      evidence: e.keys.slice(0, SAMPLE).map((k) => ({ signal: 'dupKey', weight: 1, detail: `${k.c} ${k.k}`, code: 'check.dupKey', params: { name: k.c, key: k.k }, source: 'ifc43-docs' })),
      sources: SPATIAL_SOURCES,
      relatedModelId: e.other,
    })
  }

  // X-05 discipline-misplaced elements
  const hasStructure = ctx.models.some((m) => m.discipline === 'structure')
  const defSources = (id: ProjectDiscipline) => opts.disciplines.disciplines.find((x) => x.id === id)?.sources ?? []
  for (const m of ctx.models) {
    const cc = summaries.get(m.modelId)?.classCounts ?? {}
    const found = (classes: string[]) => classes.filter((c) => (cc[c] ?? 0) > 0)
    if (m.discipline === 'architecture') {
      const hit = found(CORE_STRUCTURAL)
      if (hit.length) push({
        id: 'X-05', want: hasStructure ? 'W' : 'I', modelId: m.modelId, discipline: m.discipline,
        messageKey: hasStructure ? 'x05.structureInArchitecture' : 'x05.architectureAsStructure',
        params: { classes: hit.join(', '), count: hit.reduce((a, c) => a + cc[c], 0) },
        evidence: hit.map((c) => ({ signal: 'class', weight: cc[c], detail: `${c} × ${cc[c]}`, code: 'check.class', params: { name: c, count: cc[c] }, source: 'ifc43-docs' })),
        sources: defSources('structure'),
      })
    }
    if (m.discipline === 'structure') {
      const hit = found(FLOW_CLASSES)
      if (hit.length) push({
        id: 'X-05', want: 'W', modelId: m.modelId, discipline: m.discipline, messageKey: 'x05.flowInStructure',
        params: { classes: hit.join(', '), count: hit.reduce((a, c) => a + cc[c], 0) },
        evidence: hit.map((c) => ({ signal: 'class', weight: cc[c], detail: `${c} × ${cc[c]}`, code: 'check.class', params: { name: c, count: cc[c] }, source: 'ifc43-docs' })),
        sources: defSources('mep'),
      })
    }
  }

  out.push(...missingDisciplines(ctx, opts))
  return out
}

/** X-06: a required discipline of the detected project type has no model. */
function missingDisciplines(ctx: ProjectContext, opts: CrossCheckOptions): CrossFinding[] {
  const have = new Set(ctx.models.map((m) => m.discipline))
  const present = (d: string) => have.has(d as ProjectDiscipline) || (isMep(d) && [...have].some(isMep))
  const fn = ctx.function[0]?.id ?? ''
  return ctx.expected.filter((e) => e.required && !present(e.discipline)).map((e) => {
    const sources = e.source ? [e.source] : []
    return {
      id: 'X-06' as const,
      severity: capSeverity(e.verified ? 'W' : 'I', e.verified ? sources : [], opts.verifiedSources),
      modelId: '', discipline: e.discipline, messageKey: 'x06.missingDiscipline',
      params: { discipline: e.discipline, projectType: fn },
      evidence: [{ signal: 'expected', weight: 1, detail: `${fn} expects ${e.discipline}`, code: 'check.expected', params: { projectType: fn, expected: e.discipline }, source: e.source, level: e.verified ? 'evidence' as const : 'info' as const }],
      sources,
    }
  })
}
