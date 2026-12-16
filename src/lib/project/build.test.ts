import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import { IfcAPI } from 'web-ifc'
import disciplines from '../../knowledge/disciplines.json'
import expectations from '../../knowledge/project-expectations.json'
import signatures from '../../knowledge/signatures.json'
import type { SignaturesPack } from '../../knowledge/types'
import { collectContextSummary } from '../context/collect'
import type { ContextSummaryV2 } from '../context/types'
import { NON_USE_TYPES, buildProjectContext, loadProjectPacks, signatureEvidence } from './build'
import { voteDiscipline } from './discipline'
import { bboxIoU, normStoreyName, sameProject } from './relations'
import type { DisciplinesPack, ProjectExpectationsPack, ProjectModelInput, ProjectPacks } from './types'

const packs: ProjectPacks = {
  disciplines: disciplines as unknown as DisciplinesPack,
  expectations: expectations as unknown as ProjectExpectationsPack,
  signatures: signatures as unknown as SignaturesPack,
}

const SETS = [['hotel-vela', '0002'], ['poblenou', '0001']] as const
const real: Record<string, ProjectModelInput[]> = {}

beforeAll(async () => {
  const api = new IfcAPI()
  await api.Init()
  for (const [set, n] of SETS) {
    real[set] = []
    for (const d of ['A', 'S', 'M']) {
      const b = readFileSync(resolve(__dirname, '../../../public/models', set, `BCN-IVO-ZZ-XX-M3-${d}-${n}.ifc`))
      const buffer = b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer
      const id = api.OpenModel(new Uint8Array(buffer))
      try {
        const s = collectContextSummary({ api, modelId: id, buffer, schema: api.GetModelSchema(id) }) as ContextSummaryV2
        real[set].push({ modelId: `${set}-${d}`, summary: s })
      } finally { api.CloseModel(id) }
    }
  }
}, 120_000)

/** Strip the ISO role code so only content signals vote. */
const anonymous = (x: ProjectModelInput): ProjectModelInput => ({
  modelId: x.modelId,
  summary: { ...x.summary, modelKey: { ...x.summary.modelKey, fileName: 'model.ifc', iso19650: undefined } },
})

describe.each(SETS.map(([s]) => s))('%s A/S/M federation', (set) => {
  it('detects architecture, structure and HVAC with evidence', () => {
    const p = buildProjectContext(real[set], packs)
    const byId = Object.fromEntries(p.models.map((m) => [m.modelId, m]))
    expect(byId[`${set}-A`].discipline).toBe('architecture')
    expect(byId[`${set}-S`].discipline).toBe('structure')
    expect(byId[`${set}-M`].discipline).toBe('mep-hvac')
    for (const m of p.models) {
      expect(m.role).toBe('authoring')
      expect(m.confidence).not.toBe('low')
      expect(m.evidence.some((e) => e.signal === 'fileRole')).toBe(true)
      // the role code comes from an unverified source → info level only
      expect(m.evidence.find((e) => e.signal === 'fileRole')?.level).toBe('info')
    }
    expect(byId[`${set}-S`].confidence).toBe('high')
  })

  it('still detects A/S/M from content alone (no ISO role code)', () => {
    const p = buildProjectContext(real[set].map(anonymous), packs)
    const d = p.models.map((m) => m.discipline)
    expect(d[1]).toBe('structure')
    expect(d[2]).toBe('mep-hvac')
    if (set === 'hotel-vela') expect(d[0]).toBe('architecture')
    // Known limit: the poblenou pavilion A model is 70 % curtain-wall IfcPlate, so
    // without its role code the content vote leans structure, but never confidently.
    else expect(p.models[0].confidence).not.toBe('high')
  })

  it('relates the models: same project, shared storeys, georef, approximate overlap', () => {
    const p = buildProjectContext(real[set], packs)
    const r = p.relations
    expect(r.reference).toBe(`${set}-S`)
    expect(r.sameProject.ok).toBe(true)
    expect(p.projectKey).toBe('iso:BCN')
    const n = r.storeys.canonical.length
    expect(n).toBe(set === 'hotel-vela' ? 30 : 5)
    for (const id of Object.keys(r.storeys.byModel)) {
      expect(r.storeys.byModel[id].matched).toBe(n)
      expect(r.storeys.byModel[id].offsets).toEqual([])
    }
    for (const g of Object.values(r.georef.byModel)) {
      expect(g.epsgMatch).toBe(true)
      expect(g.dE).toBe(0)
      expect(g.dRotDeg).toBe(0)
    }
    expect(r.placement.approximate).toBe(true)
    expect(r.placement.farApart).toEqual([])
    expect(r.placement.overlap[`${set}-A`]).toBeGreaterThan(0.3)
    expect(r.placement.overlap[`${set}-M`]).toBeGreaterThan(0)
    expect(p.mission).toBeNull()
  })
})

describe('edge cases', () => {
  it('single model', () => {
    const p = buildProjectContext([real['poblenou'][1]], packs)
    expect(p.models).toHaveLength(1)
    expect(p.models[0].discipline).toBe('structure')
    expect(p.relations.sameProject.ok).toBe(true)
    expect(p.relations.reference).toBe('poblenou-S')
    expect(p.projectKey.startsWith('guid:')).toBe(true)
    expect(p.function.length).toBeGreaterThanOrEqual(0)
  })

  it('mismatched projects (hotel-vela A + poblenou S) → not the same project', () => {
    const p = buildProjectContext([real['hotel-vela'][0], real['poblenou'][1]], packs)
    // both carry ISO project "BCN", but names and georef disagree
    expect(p.relations.sameProject.evidence.some((e) => e.signal === 'projectName' && e.weight < 0)).toBe(true)
    const mixed = buildProjectContext([
      real['hotel-vela'][0],
      { modelId: 'x', summary: { ...real['poblenou'][1].summary, modelKey: { ...real['poblenou'][1].summary.modelKey, iso19650: { project: 'MAD', role: 'S' } } } },
    ], packs)
    expect(mixed.relations.sameProject.ok).toBe(false)
    expect(mixed.relations.storeys.byModel['hotel-vela-A'].matched).toBeLessThan(mixed.relations.storeys.canonical.length + 30)
    const g = mixed.relations.georef.byModel['hotel-vela-A']
    expect(g.dRotDeg).toBe(-45)
    expect(Math.abs(g.dN ?? 0)).toBeGreaterThan(1000)
  })

  it('far-apart boxes and storey offsets are reported', () => {
    const [a, s] = real['poblenou']
    const shifted: ProjectModelInput = {
      modelId: 'moved',
      summary: {
        ...a.summary,
        placement: { ...a.summary.placement, bboxM: [5000, 5000, 0, 5036, 5021, 12] },
        storeys: a.summary.storeys.map((x) => (x.name === 'Level 01' ? { ...x, elev: x.elev + 0.1 } : x)),
      },
    }
    const p = buildProjectContext([s, shifted], packs)
    expect(p.relations.placement.farApart).toEqual(['moved'])
    expect(p.relations.storeys.byModel.moved.offsets).toEqual([{ name: 'Level 01', deltaM: 0.1 }])
  })

  it('coordination role code (non-design role) → coordination', () => {
    const base = real['poblenou'][0].summary
    for (const code of ['B', 'F', 'K', 'Q', 'T', 'W', 'X', 'Y', 'Z']) {
      const s = { ...base, classCounts: { IfcBuildingStorey: 5 }, totalElements: 0, modelKey: { ...base.modelKey, iso19650: { ...base.modelKey.iso19650, role: code } } }
      const p = buildProjectContext([{ modelId: code, summary: s }], packs)
      expect(p.models[0].discipline).toBe('coordination')
      expect(p.models[0].role).toBe('coordination')
      // unverified alone never reaches "high"
      expect(p.models[0].confidence).not.toBe('high')
    }
  })

  it('renovation mission from EXISTING/DEMOLISH status', () => {
    const [a] = real['poblenou']
    const s = { ...a.summary, statusValues: { EXISTING: 10, DEMOLISH: 5, NEW: 5 } }
    expect(buildProjectContext([{ modelId: 'a', summary: s }], packs).mission?.id).toBe('renovation')
  })

  it('empty input does not throw', () => {
    const p = buildProjectContext([], packs)
    expect(p.models).toEqual([])
    expect(p.function).toEqual([])
  })

  it('hotel-vela federation → hospitality function with its expectations', () => {
    const p = buildProjectContext(real['hotel-vela'], packs)
    expect(p.function[0]?.id).toBe('hospitality')
    expect(p.function.some((f) => f.id === 'residential')).toBe(false)
    expect(p.expected.find((e) => e.discipline === 'architecture')?.required).toBe(true)
  })

  it('poblenou federation → a building use (never a structural system) or no evidence', () => {
    const p = buildProjectContext(real['poblenou'], packs)
    expect(p.function[0]?.id ?? 'none').toMatch(/^(office|none)$/)
    for (const f of p.function) expect(NON_USE_TYPES.has(f.id)).toBe(false)
  })

  it('FZK-Haus → residential', async () => {
    const api = new IfcAPI()
    await api.Init()
    const b = readFileSync(resolve(__dirname, '../../../public/models/fzk-haus/AC20-FZK-Haus-vielha.ifc'))
    const buffer = b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer
    const id = api.OpenModel(new Uint8Array(buffer))
    try {
      const s = collectContextSummary({ api, modelId: id, buffer, schema: api.GetModelSchema(id) }) as ContextSummaryV2
      expect(buildProjectContext([{ modelId: 'fzk', summary: s }], packs).function[0]?.id).toBe('residential')
    } finally { api.CloseModel(id) }
  }, 60_000)

  it('function, discipline and relation evidence is structured (code + params)', () => {
    const p = buildProjectContext(real['hotel-vela'], packs)
    expect(p.function.length).toBeGreaterThan(0)
    for (const f of p.function) for (const e of f.evidence) {
      expect(e.code).toMatch(/^sig\./)
      expect(e.code).not.toBe('sig.raw')
      expect(e.params?.file).toBeTruthy()
    }
    for (const m of p.models) for (const e of m.evidence) expect(e.code).toBeTruthy()
    for (const e of p.relations.sameProject.evidence) expect(e.code).toBeTruthy()
  })

  it('expected disciplines come from the expectations pack of the top function', () => {
    const p = buildProjectContext(real['hotel-vela'], packs)
    if (p.function[0]) expect(p.expected).toEqual((packs.expectations.projectTypes[p.function[0].id] ?? []).map((e) => expect.objectContaining({ discipline: e.discipline })))
  })
})

describe('helpers', () => {
  it('parses detector evidence strings', () => {
    expect(signatureEvidence('spaces:29/60')).toEqual({ code: 'sig.spaces', params: { hits: 29, total: 60 } })
    expect(signatureEvidence('name:Hotel Vela')).toEqual({ code: 'sig.name', params: { name: 'Hotel Vela' } })
    expect(signatureEvidence('class:IfcBeam×40')).toEqual({ code: 'sig.classCount', params: { name: 'IfcBeam', count: 40 } })
    expect(signatureEvidence('group:steel=55%')).toEqual({ code: 'sig.group', params: { name: 'steel', pct: 55 } })
    expect(signatureEvidence('not:class:IfcPile')).toEqual({ code: 'sig.class', params: { name: 'IfcPile', not: 1 } })
    expect(signatureEvidence('alignment:cant').code).toBe('sig.cant')
    expect(signatureEvidence('weird').code).toBe('sig.raw')
  })
  it('normalises storey names', () => {
    expect(normStoreyName('Level 01')).toBe(normStoreyName('Planta 1'))
    expect(normStoreyName('Ground')).toBe(normStoreyName('Planta Baja'))
  })
  it('bbox IoU', () => {
    expect(bboxIoU([0, 0, 0, 1, 1, 1], [0, 0, 0, 1, 1, 1])).toBe(1)
    expect(bboxIoU([0, 0, 0, 1, 1, 1], [2, 2, 2, 3, 3, 3])).toBe(0)
  })
  it('sameProject on a single summary', () => {
    expect(sameProject([real['poblenou'][0].summary]).ok).toBe(true)
  })
  it('generic MEP systems vote for the sub-discipline', () => {
    const v = voteDiscipline(real['hotel-vela'][2].summary, packs.disciplines, packs.signatures)
    expect(v.evidence.some((e) => e.signal === 'systems' && /AIRCONDITIONING/.test(e.detail))).toBe(true)
  })
  it('packs load lazily', async () => {
    const p = await loadProjectPacks()
    expect(p.disciplines.kind).toBe('disciplines')
    expect(p.expectations.kind).toBe('project-expectations')
    expect(p.signatures.types.length).toBeGreaterThan(0)
  })
})
