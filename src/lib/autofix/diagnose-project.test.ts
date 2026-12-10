import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import { IfcAPI } from 'web-ifc'
import disciplines from '../../knowledge/disciplines.json'
import expectations from '../../knowledge/project-expectations.json'
import signatures from '../../knowledge/signatures.json'
import sourcesPack from '../../knowledge/sources.json'
import type { SignaturesPack } from '../../knowledge/types'
import type { ValidationIssue } from '../../types'
import enValidation from '../../locales/en/validation.json'
import { collectContextSummary } from '../context/collect'
import type { ContextSummaryV2 } from '../context/types'
import * as mut from '../project/__fixtures__/mutations'
import { buildProjectContext } from '../project/build'
import { runCrossModelChecks } from '../project/checks'
import type { DisciplinesPack, ProjectExpectationsPack, ProjectModelInput, ProjectPacks } from '../project/types'
import { diagnose } from './diagnose'
import { disciplineWhy, projectCauses, type AuthoringOrigin, type ProjectAdviceInput } from './origin'

const packs: ProjectPacks = {
  disciplines: disciplines as unknown as DisciplinesPack,
  expectations: expectations as unknown as ProjectExpectationsPack,
  signatures: signatures as unknown as SignaturesPack,
}
const srcs = (sourcesPack as unknown as { sources: Record<string, { verified: boolean }> }).sources
const verifiedSources = new Set(Object.entries(srcs).filter(([, v]) => v.verified).map(([k]) => k))

let hotel: ProjectModelInput[] = []

beforeAll(async () => {
  const api = new IfcAPI()
  await api.Init()
  for (const d of ['A', 'S', 'M']) {
    const b = readFileSync(resolve(__dirname, '../../../public/models/hotel-vela', `BCN-IVO-ZZ-XX-M3-${d}-0002.ifc`))
    const buffer = b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer
    const id = api.OpenModel(new Uint8Array(buffer))
    try {
      const s = collectContextSummary({ api, modelId: id, buffer, schema: api.GetModelSchema(id) }) as ContextSummaryV2
      hotel.push({ modelId: `hotel-vela-${d}`, summary: s })
    } finally { api.CloseModel(id) }
  }
}, 120_000)

function project(inputs: ProjectModelInput[], modelId: string): ProjectAdviceInput {
  const ctx = buildProjectContext(inputs, packs)
  const findings = runCrossModelChecks(ctx, new Map(inputs.map((x) => [x.modelId, x.summary])), { verifiedSources, disciplines: packs.disciplines })
  return { ctx, findings, modelId, verifiedSources }
}
const issue = (ruleId: string, modelId?: string) =>
  ({ id: Math.random().toString(), ruleId, severity: 'warning', message: '', modelId } as unknown as ValidationIssue)
const revit: AuthoringOrigin = { tool: 'revit', confidence: 0.9 } as AuthoringOrigin
const ISSUE_SETS: ValidationIssue[][] = [
  [],
  [issue('RULE_COORDINATE_OFFSET')],
  [issue('RULE_PROXY_OVERUSE'), issue('RULE_LOD_QUANTITY_MISSING'), issue('RULE_COORDINATE_OFFSET')],
  [issue('RULE_MISSING_STOREY'), issue('RULE_MISSING_TYPE')],
  Array.from({ length: 4 }, () => issue('RULE_DUPLICATE_GUID')),
]

describe('diagnose with project context (E-PROJECT P8)', () => {
  it('no project context: output identical to the 3-argument call', () => {
    for (const set of ISSUE_SETS) {
      expect(diagnose(set, revit, {}, undefined)).toEqual(diagnose(set, revit, {}))
    }
  })

  it('clean hotel-vela federation adds nothing: same diagnoses as single model', () => {
    for (const d of ['A', 'S', 'M']) {
      const p = project(hotel, `hotel-vela-${d}`)
      for (const set of ISSUE_SETS) expect(diagnose(set, revit, {}, p)).toEqual(diagnose(set, revit, {}))
    }
  })

  it('georef issue on the MEP model names the reference model it disagrees with', () => {
    const set = mut.changeGeoref(hotel)
    const m = set.find((x) => x.summary.modelKey.iso19650?.role === 'M')!
    const p = project(set, m.modelId)
    const ref = p.ctx.models.find((x) => x.modelId === p.ctx.relations.reference)!
    expect(ref.modelId).not.toBe(m.modelId)
    const top = diagnose([issue('RULE_COORDINATE_OFFSET', m.modelId)], { tool: 'unknown', confidence: 0 } as AuthoringOrigin, {}, p)[0]
    expect(top.id).toBe('project-georef-mismatch')
    expect(top.project?.finding.id).toBe('X-02')
    expect(top.project?.referenceFileName).toBe(ref.fileName)
    expect(top.evidenceRuleIds).toEqual(['RULE_COORDINATE_OFFSET'])
    // the reference model itself is never blamed for the federation mismatch
    expect(projectCauses({ ...p, modelId: ref.modelId })).toEqual([])
  })

  it('an existing per-model diagnosis links to the cross-model finding without changing its confidence', () => {
    const set = mut.changeGeoref(hotel)
    const m = set.find((x) => x.summary.modelKey.iso19650?.role === 'M')!
    const p = project(set, m.modelId)
    const issues = [issue('RULE_COORDINATE_OFFSET')]
    const plain = diagnose(issues, revit, {}).find((d) => d.id === 'revit-shared-coordinates')!
    const linked = diagnose(issues, revit, {}, p).find((d) => d.id === 'revit-shared-coordinates')!
    expect(linked.confidence).toBe(plain.confidence)
    expect(linked.project?.finding.id).toBe('X-02')
  })

  it('storey offset finding explains storey issues and links to X-01', () => {
    const set = mut.shiftStorey(hotel)
    const p0 = project(set, '')
    const f = p0.findings.find((x) => x.id === 'X-01' && x.messageKey === 'x01.storeyOffset')
    expect(f).toBeDefined()
    const p = { ...p0, modelId: f!.modelId }
    const ds = diagnose([issue('RULE_STOREY_ELEVATION_ORDER')], revit, {}, p)
    const d = ds.find((x) => x.id === 'project-storey-offset')
    expect(d?.project?.finding).toBe(f)
    expect(d?.evidenceRuleIds).toEqual(['RULE_STOREY_ELEVATION_ORDER'])
  })

  it('unverified findings (severity I) never raise confidence above 0.4 nor create a cause without a symptom', () => {
    const set = mut.changeGeoref(hotel)
    const m = set.find((x) => x.summary.modelKey.iso19650?.role === 'M')!
    const p = project(set, m.modelId)
    const weak = { ...p, findings: p.findings.map((f) => ({ ...f, severity: 'I' as const })) }
    for (const c of projectCauses(weak)) expect(c.confidence).toBeLessThanOrEqual(0.4)
    expect(diagnose([], revit, {}, weak).some((d) => d.id.startsWith('project-'))).toBe(false)
    // and with a source set that verifies nothing, W/E findings are not trusted either
    for (const c of projectCauses({ ...p, verifiedSources: new Set() })) expect(c.confidence).toBeLessThanOrEqual(0.4)
  })

  it('missing-type issue in the structure model cites structural practice; single model has no line', () => {
    const s = hotel.find((x) => x.summary.modelKey.iso19650?.role === 'S')!
    const p = project(hotel, s.modelId)
    expect(p.ctx.models.find((x) => x.modelId === s.modelId)?.discipline).toBe('structure')
    const why = disciplineWhy(p, ['RULE_MISSING_TYPE'])
    expect(why?.key).toBe('probableCause.why.structure.RULE_MISSING_TYPE')
    expect((enValidation as unknown as { probableCause: { why: { structure: Record<string, string> } } }).probableCause.why.structure.RULE_MISSING_TYPE).toMatch(/^Structural practice/)
    expect(verifiedSources.has(why!.source)).toBe(true)
    expect(disciplineWhy(project([s], s.modelId), ['RULE_MISSING_TYPE'])).toBeUndefined()
  })
  it('X-05 alone (flow classes in the structure model) produces a discipline-misplaced cause with localised advice', () => {
    const s = hotel.find((x) => x.summary.modelKey.iso19650?.role === 'S')!
    const p = project(hotel, s.modelId)
    const x05 = {
      id: 'X-05' as const, severity: 'W' as const, modelId: s.modelId, discipline: 'structure',
      messageKey: 'x05.flowInStructure', params: { classes: 'IfcDuctSegment', count: 3 }, evidence: [], sources: [...verifiedSources].slice(0, 1),
    }
    for (const findings of [[x05], [{ ...x05, severity: 'I' as const }]]) {
      const top = diagnose([], revit, {}, { ...p, findings })[0]
      expect(top?.id).toBe('project-discipline-misplaced')
      expect(top?.project?.finding.id).toBe('X-05')
    }
    // also without a reference model in the federation
    const noRef = { ...p, ctx: { ...p.ctx, relations: { ...p.ctx.relations, reference: '' } }, findings: [x05] }
    expect(diagnose([], revit, {}, noRef)[0]?.id).toBe('project-discipline-misplaced')
    const advice = (enValidation as unknown as { probableCause: { advice: Record<string, string> } }).probableCause.advice['project-discipline-misplaced']
    expect(advice).toMatch(/export filter/)
    expect(advice).toContain('{{classes}}')
  })
})
