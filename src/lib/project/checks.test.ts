import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import { IfcAPI } from 'web-ifc'
import disciplines from '../../knowledge/disciplines.json'
import expectations from '../../knowledge/project-expectations.json'
import signatures from '../../knowledge/signatures.json'
import sourcesPack from '../../knowledge/sources.json'
import type { SignaturesPack } from '../../knowledge/types'
import en from '../../locales/en/project.json'
import es from '../../locales/es/project.json'
import { collectContextSummary } from '../context/collect'
import { dupKey } from '../context/summary'
import type { ContextSummaryV2 } from '../context/types'
import * as mut from './__fixtures__/mutations'
import { buildProjectContext } from './build'
import { capSeverity, runCrossModelChecks, type CrossFinding } from './checks'
import { sameProject } from './relations'
import type { DisciplinesPack, ProjectExpectationsPack, ProjectModelInput, ProjectPacks } from './types'

const packs: ProjectPacks = {
  disciplines: disciplines as unknown as DisciplinesPack,
  expectations: expectations as unknown as ProjectExpectationsPack,
  signatures: signatures as unknown as SignaturesPack,
}
const srcs = (sourcesPack as unknown as { sources: Record<string, { verified: boolean }> }).sources
const verifiedSources = new Set(Object.entries(srcs).filter(([, v]) => v.verified).map(([k]) => k))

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

function run(inputs: ProjectModelInput[]): CrossFinding[] {
  const ctx = buildProjectContext(inputs, packs)
  return runCrossModelChecks(ctx, new Map(inputs.map((x) => [x.modelId, x.summary])), { verifiedSources, disciplines: packs.disciplines })
}
const ids = (f: CrossFinding[]) => [...new Set(f.map((x) => x.id))].sort()

function wellFormed(f: CrossFinding) {
  expect(f.evidence.length).toBeGreaterThan(0)
  expect(f.sources.length).toBeGreaterThan(0)
  expect(typeof f.discipline).toBe('string')
  if (f.severity !== 'I') expect(f.sources.some((s) => verifiedSources.has(s))).toBe(true)
  const [ns, key] = f.messageKey.split('.')
  for (const loc of [en, es] as unknown as Record<string, Record<string, unknown>>[]) expect(typeof loc[ns]?.[key]).toBe('string')
}

describe('no false positives on the unmodified samples', () => {
  it.each(SETS.map(([s]) => s))('%s A/S/M → no cross-model findings', (set) => {
    expect(run(real[set])).toEqual([])
  })
})

describe('each mutation of hotel-vela fires its check', () => {
  const hv = () => real['hotel-vela']

  it('X-01 storey shifted by 0.5 m → error on the A model', () => {
    const f = run(mut.shiftStorey(hv()))
    expect(ids(f)).toEqual(['X-01'])
    expect(f[0]).toMatchObject({ modelId: 'hotel-vela-A', discipline: 'architecture', severity: 'E', messageKey: 'x01.storeyOffset' })
    expect(f[0].params.maxM).toBe(0.5)
    f.forEach(wellFormed)
  })

  it('X-01 small shift → warning; consistent shift of every storey → info', () => {
    expect(run(mut.shiftStorey(hv(), 0.03))[0].severity).toBe('W')
    const a = hv()[0]
    const all = { modelId: a.modelId, summary: { ...a.summary, storeys: a.summary.storeys.map((s) => ({ ...s, elev: s.elev + 0.03 })) } }
    const f = run([all, hv()[1], hv()[2]])
    expect(f.map((x) => [x.id, x.severity, x.messageKey])).toEqual([['X-01', 'I', 'x01.consistentOffset']])
  })

  it('X-02 georef changed → warning on the M model', () => {
    const f = run(mut.changeGeoref(hv()))
    expect(ids(f)).toEqual(['X-02'])
    expect(f[0]).toMatchObject({ modelId: 'hotel-vela-M', discipline: 'mep-hvac', severity: 'W' })
    expect(f[0].evidence.map((e) => e.signal)).toEqual(['dE', 'rotation'])
    f.forEach(wellFormed)
  })

  it('X-02 EPSG differs → error', () => {
    const [a, s, m] = hv()
    const f = run([a, s, { modelId: m.modelId, summary: { ...m.summary, georef: { ...m.summary.georef, epsg: 25830 } } }])
    expect(f.find((x) => x.id === 'X-02')?.severity).toBe('E')
  })

  it('X-03 origin 2 km away → error', () => {
    const f = run(mut.shiftOrigin(hv()))
    expect(ids(f)).toEqual(['X-03'])
    expect(f[0]).toMatchObject({ modelId: 'hotel-vela-M', severity: 'E', messageKey: 'x03.farApart' })
    f.forEach(wellFormed)
  })

  it('X-04 duplicated GUID (identity hash) across A and S → warning', () => {
    const f = run(mut.duplicateGuid(hv())).filter((x) => x.id === 'X-04')
    expect(f).toHaveLength(1)
    expect(f[0]).toMatchObject({ severity: 'W', params: { count: 1 } })
    expect(['hotel-vela-A', 'hotel-vela-S']).toContain(f[0].modelId)
    expect(f[0].evidence[0].detail).toMatch(/^IfcColumn /)
    f.forEach(wellFormed)
  })

  it('distinct elements of different disciplines at a storey origin → no X-04', () => {
    const [a, s, m] = hv()
    const origin = s.summary.storeys[0]
    expect(origin).toBeDefined()
    // A wall and a column with their own GlobalIds placed at the same storey origin.
    const wall = dupKey('IfcWall', '3vB2YO$MX4xv5uCqZZG05x')
    const col = dupKey('IfcColumn', '1hOSvn6df7F8_7GcBWlRGQ')
    const f = run([
      { modelId: a.modelId, summary: { ...a.summary, dupKeys: [...a.summary.dupKeys, wall] } },
      { modelId: s.modelId, summary: { ...s.summary, dupKeys: [...s.summary.dupKeys, col] } },
      m,
    ])
    expect(f.filter((x) => x.id === 'X-04')).toEqual([])
  })

  it('X-05 IfcColumn in the A model → warning (info without a structural model)', () => {
    const f = run(mut.columnInArchitecture(hv()))
    expect(ids(f)).toEqual(['X-05'])
    expect(f[0]).toMatchObject({ modelId: 'hotel-vela-A', discipline: 'architecture', severity: 'W', messageKey: 'x05.structureInArchitecture' })
    f.forEach(wellFormed)
    const alone = run(mut.dropStructure(mut.columnInArchitecture(hv()))).find((x) => x.id === 'X-05')
    expect(alone).toMatchObject({ severity: 'I', messageKey: 'x05.architectureAsStructure' })
  })

  it('X-06 structure dropped → missing discipline, info only (unverified source)', () => {
    const fn = buildProjectContext(hv(), packs).function[0]?.id
    expect((packs.expectations.projectTypes[fn ?? ''] ?? []).some((e) => e.discipline === 'structure' && e.required)).toBe(true)
    const f = run(mut.dropStructure(hv()))
    const x = f.filter((y) => y.id === 'X-06')
    expect(x.map((y) => y.discipline)).toContain('structure')
    for (const y of x) { expect(y.severity).toBe('I'); expect(y.modelId).toBe('') }
    expect(ids(f)).toEqual(['X-06'])
    f.forEach(wellFormed)
  })

  it('X-07 paired with an unrelated project → info only, gates X-01..X-06', () => {
    const f = run(mut.unrelatedProject(hv(), real['poblenou'][1]))
    expect(f[0]).toMatchObject({ id: 'X-07', severity: 'I', modelId: '' })
    expect(ids(f)).toEqual(['X-07'])
    expect(f).toHaveLength(1)
    f.forEach(wellFormed)
  })

  it('mutations do not touch the originals', () => {
    mut.shiftStorey(hv()); mut.changeGeoref(hv()); mut.duplicateGuid(hv())
    expect(run(hv())).toEqual([])
  })
})

describe('severity policy and layering', () => {
  it('W/E only with a verified source', () => {
    expect(capSeverity('E', ['practice-heuristic'], verifiedSources)).toBe('I')
    expect(capSeverity('W', ['ifc43-docs'], verifiedSources)).toBe('W')
    expect(capSeverity('I', [], verifiedSources)).toBe('I')
  })
  it('dupKeys are GlobalId identities: unique per model, none shared on the clean samples', () => {
    for (const [set] of SETS) {
      const seen = new Map<string, string>()
      for (const x of real[set]) {
        const ks = x.summary.dupKeys.map((k) => k.k)
        expect(new Set(ks).size).toBe(ks.length)
        expect(ks.length).toBeGreaterThan(0)
        for (const k of ks) { expect(seen.has(k)).toBe(false); seen.set(k, x.modelId) }
        expect(JSON.stringify(x.summary).length).toBeLessThanOrEqual(8192)
      }
    }
  })
  it('single model → no findings', () => {
    expect(run([real['hotel-vela'][0]])).toEqual([])
  })
  it('en and es have the same keys', () => {
    const keys = (o: object, p = ''): string[] => Object.entries(o).flatMap(([k, v]) => (typeof v === 'object' ? keys(v, `${p}${k}.`) : [`${p}${k}`])).sort()
    expect(keys(es)).toEqual(keys(en))
  })
})

describe('sameProject: shared site evidence counts in favour', () => {
  it('different project GUIDs, same name stem, no ISO code → same project', () => {
    const sums = real['poblenou'].map((x) => ({ ...x.summary, modelKey: { ...x.summary.modelKey, iso19650: undefined } }))
    const r = sameProject(sums)
    expect(r.evidence.find((e) => e.signal === 'projectGuid')?.weight).toBeLessThan(0)
    expect(r.evidence.map((e) => e.signal)).toEqual(expect.arrayContaining(['georef', 'storeys']))
    expect(r.ok).toBe(true)
  })
  it('unrelated project still differs', () => {
    expect(sameProject(mut.unrelatedProject(real['hotel-vela'], real['poblenou'][1]).map((x) => x.summary)).ok).toBe(false)
  })
})

describe('evidence lines are translatable', () => {
  const LOCALES = ['ca', 'de', 'en', 'es', 'fr', 'it', 'ja', 'pt', 'th', 'zh']
  const locs = LOCALES.map((l) => [l, JSON.parse(readFileSync(resolve(__dirname, '../../locales', l, 'project.json'), 'utf8')) as Record<string, unknown>] as const)
  const lookup = (o: unknown, path: string) => path.split('.').reduce<unknown>((a, k) => (a as Record<string, unknown> | undefined)?.[k], o)

  it('every evidence line of every mutation has a code present in all 10 locales', () => {
    const hv = real['hotel-vela']
    const sets = [
      mut.shiftStorey(hv), mut.shiftStorey(hv, 0.03), mut.changeGeoref(hv), mut.shiftOrigin(hv), mut.duplicateGuid(hv),
      mut.columnInArchitecture(hv), mut.dropStructure(mut.columnInArchitecture(hv)), mut.dropStructure(hv),
      mut.unrelatedProject(hv, real['poblenou'][1]),
    ]
    let n = 0
    for (const set of sets) for (const f of run(set)) for (const e of f.evidence) {
      n++
      expect(e.code, `${f.id} ${e.detail}`).toBeTruthy()
      for (const [l, p] of locs) expect(typeof lookup(p, `ev.${e.code}`), `${l} ev.${e.code}`).toBe('string')
    }
    expect(n).toBeGreaterThan(8)
  })
})
