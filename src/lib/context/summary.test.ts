import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import { IfcAPI } from 'web-ifc'
import signatures from '../../knowledge/signatures.json'
import type { SignaturesPack } from '../../knowledge/types'
import { collectContextSummary, parseStepHeader } from './collect'
import { detectContext } from './detect'
import { parseValidationResultMsg } from '../worker-schemas'
import { SUMMARY_CAPS, SUMMARY_V2_CAPS, canonicalClass, createSummaryAccumulator, dupKey, hash8, summaryBytes, toSummaryV2 } from './summary'
import { isContextSummaryV2, type ContextSummaryV2 } from './types'

describe('summary accumulator', () => {
  it('applies hard caps and stays within the byte budget on a huge, noisy model', () => {
    const acc = createSummaryAccumulator()
    acc.setSchema('IFC4')
    for (let i = 0; i < 500; i++) acc.addClassCount(`IFCCLASS${i}`, 1000 + i)
    for (let i = 0; i < 1000; i++) acc.addPset(`Pset_VeryLongCustomPropertySetName_${i}_xxxxxxxxxxxxxxxx`, i)
    for (let i = 0; i < 1000; i++) acc.addSpaceName(`Room number ${i} with a very long descriptive name that goes on`)
    for (let i = 0; i < 200; i++) { acc.addProfileName(`HEA${i}`); acc.addMaterialName(`Material ${i} long name`) }
    for (let i = 0; i < 100; i++) acc.addClassification(`System ${i}`, '2015')
    const s = acc.finish()
    expect(Object.keys(s.classCounts).length).toBeLessThanOrEqual(SUMMARY_CAPS.classes + 1)
    expect(s.classCounts._other).toBeGreaterThan(0)
    expect(s.spaceNameSamples.length).toBeLessThanOrEqual(SUMMARY_CAPS.spaceNames)
    expect(s.spaceNameSamples.every((x) => x.length <= SUMMARY_CAPS.str)).toBe(true)
    expect(Object.keys(s.psetNames).length).toBeLessThanOrEqual(SUMMARY_CAPS.psets)
    expect(summaryBytes(s)).toBeLessThanOrEqual(SUMMARY_CAPS.maxBytes)
  })

  it('counts elements, proxies, roots and language hints; dedupes samples', () => {
    const acc = createSummaryAccumulator()
    acc.addClassCount('IFCWALL', 80)
    acc.addClassCount('IFCBUILDINGELEMENTPROXY', 20)
    acc.addClassCount('IFCOPENINGELEMENT', 500)
    acc.addClassCount('IFCBUILDING', 1)
    acc.addClassCount('IFCSPACE', 3)
    for (const n of ['Cocina', 'cocina', 'Dormitorio 1', 'Baño']) acc.addSpaceName(n)
    acc.addStatus('Existing'); acc.addStatus('demolish'); acc.addStatus('weird')
    const s = acc.finish()
    expect(s.totalElements).toBe(100)
    expect(s.proxyShare).toBe(0.2)
    expect(s.classCounts.IfcOpeningElement).toBeUndefined()
    expect(s.spatialRoots).toEqual(['IfcBuilding'])
    expect(s.spaceNameSamples).toEqual(['Cocina', 'Dormitorio 1', 'Baño'])
    expect(s.nameLangHints.es).toBe(3)
    expect(s.statusValues).toEqual({ EXISTING: 1, DEMOLISH: 1, OTHER: 1 })
  })

  it('canonicalises class names', () => {
    expect(canonicalClass('IFCMECHANICALFASTENER')).toBe('IfcMechanicalFastener')
    expect(canonicalClass('IFCSOMETHINGNEW')).toBe('Ifcsomethingnew')
  })

  it('parses the STEP header', () => {
    const h = parseStepHeader("FILE_NAME('a.ifc','2024-01-01',('Joe'),('ACME'),'IfcOpenShell 0.8','Tekla Structures 2024','');")
    expect(h).toEqual({ fileName: 'a.ifc', author: 'Joe', org: 'ACME', preprocessor: 'IfcOpenShell 0.8', originatingSystem: 'Tekla Structures 2024' })
  })
})

describe('collectContextSummary on a real IFC (web-ifc)', () => {
  let api: IfcAPI
  beforeAll(async () => { api = new IfcAPI(); await api.Init() })

  it('Duplex architecture → 2–5 KB summary, residential-ish building, fast', () => {
    const bytes = readFileSync(resolve(__dirname, '../../../public/Ifc2x3_Duplex_Architecture.ifc'))
    const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer
    const modelId = api.OpenModel(new Uint8Array(buffer))
    try {
      const t0 = performance.now()
      const s = collectContextSummary({ api, modelId, buffer, schema: 'IFC2X3' })
      const ms = performance.now() - t0
      expect(s.v).toBe(2)
      expect(s.totalElements).toBeGreaterThan(50)
      expect(s.classCounts.IfcWallStandardCase ?? s.classCounts.IfcWall).toBeGreaterThan(0)
      expect(s.spatialRoots).toContain('IfcBuilding')
      expect(s.storeyCount).toBeGreaterThan(0)
      expect(s.spaceNameSamples.length).toBeGreaterThan(0)
      expect(s.header.originatingSystem ?? s.header.app).toBeTruthy()
      const bytesOut = summaryBytes(s)
      expect(bytesOut).toBeLessThanOrEqual(SUMMARY_V2_CAPS.maxBytesV2)
      expect(ms).toBeLessThan(1500)
      const ctx = detectContext(s, signatures as unknown as SignaturesPack)
      expect(ctx.discipline).toBe('architecture')
      expect(ctx.authoringTool.id).toBe('revit')
      console.info(`[context] duplex summary ${bytesOut} B in ${ms.toFixed(0)} ms; types=${ctx.projectTypes.map((t) => t.id).join(',')}`)
    } finally {
      api.CloseModel(modelId)
    }
  })

  it('never throws on a broken API (best effort)', () => {
    const broken = {
      GetAllTypesOfModel: () => { throw new Error('x') },
      GetLineIDsWithType: () => { throw new Error('x') },
      GetLine: () => { throw new Error('x') },
      IsIfcElement: () => false,
    }
    const s = collectContextSummary({ api: broken, modelId: 0, buffer: new ArrayBuffer(10), schema: null })
    expect(s.v).toBe(2)
    expect(s.totalElements).toBe(0)
    expect(s.dupKeys).toEqual([])
  })
})

// ─── E-PROJECT P1: ContextSummaryV2 (D-446) ─────────────────────────────────

describe('ContextSummaryV2 caps', () => {
  it('keeps a huge, noisy fingerprint within the V2 byte budget and per-field caps', () => {
    const acc = createSummaryAccumulator()
    for (let i = 0; i < 500; i++) acc.addClassCount(`IFCCLASS${i}`, 1000 + i)
    for (let i = 0; i < 1000; i++) acc.addSpaceName(`Room number ${i} with a very long descriptive name that goes on`)
    const long = (p: string, i: number) => `${p} ${i} with a needlessly long descriptive name that keeps going on`
    const s = toSummaryV2(acc.finish(), {
      modelKey: { fileName: 'x'.repeat(500), projectName: long('Project', 0), projectGuid: '0'.repeat(40) },
      groups: {
        systemNames: Array.from({ length: 300 }, (_, i) => long('System', i)),
        zoneNames: Array.from({ length: 300 }, (_, i) => long('Zone', i)),
        groupCount: 600,
      },
      storeys: Array.from({ length: 500 }, (_, i) => ({ name: long('Level', i), elev: 500 - i * 3.1, guid: `G${i}`.padEnd(22, 'x'), count: i })),
      grids: { axisTags: Array.from({ length: 500 }, (_, i) => `AX-${i}`), count: 3, originM: [1.23456, NaN] },
      placement: { siteOriginM: [1, 2, 3], trueNorthDeg: 12.3456789 },
      georef: { epsg: 25831, eastings: 431000.123456, northings: 4582000.9, level: 'LoGeoRef50' },
      structuralSignals: { loadBearingTrue: 1, loadBearingFalse: 2, analyticalModel: false, rebar: 0, steelProfiles: 4 },
      dupKeys: Array.from({ length: 2000 }, (_, i) => dupKey('IFCCOLUMN', `guid-${i}`)),
    })
    expect(s.v).toBe(2)
    expect(summaryBytes(s)).toBeLessThanOrEqual(SUMMARY_V2_CAPS.maxBytesV2)
    expect(s.dupKeys.length).toBeLessThanOrEqual(SUMMARY_V2_CAPS.dupKeys)
    expect(s.storeys.length).toBeLessThanOrEqual(SUMMARY_V2_CAPS.storeys)
    expect(s.groups.systemNames.length).toBeLessThanOrEqual(SUMMARY_V2_CAPS.systemNames)
    expect(s.groups.zoneNames.length).toBeLessThanOrEqual(SUMMARY_V2_CAPS.zoneNames)
    expect(s.grids.axisTags.length).toBeLessThanOrEqual(SUMMARY_V2_CAPS.axisTags)
    expect(s.grids.originM).toBeUndefined() // NaN is dropped, never guessed
    expect(s.storeys.every((st, i, a) => i === 0 || a[i - 1].elev <= st.elev)).toBe(true)
    expect(s.modelKey.fileName.length).toBeLessThanOrEqual(SUMMARY_CAPS.headerStr)
  })

  it('dupKey is the GlobalId identity, family-aware for the class', () => {
    expect(dupKey('IFCWALLSTANDARDCASE', '2O2Fr$t4X7Zf8NOew3FLOH')).toEqual(dupKey('IFCWALL', '2O2Fr$t4X7Zf8NOew3FLOH'))
    expect(dupKey('IFCWALL', '2O2Fr$t4X7Zf8NOew3FLOH').k).not.toBe(dupKey('IFCWALL', '2O2Fr$t4X7Zf8NOew3FLOI').k)
    expect(dupKey('IFCCOLUMN', 'x').k).toMatch(/^[0-9a-f]{8}$/)
    expect(hash8('abc')).toBe(hash8('abc'))
  })

  it('a V2 summary passes the worker-result parse; a bare {v:2} does not', () => {
    const s = toSummaryV2(createSummaryAccumulator().finish(), {
      modelKey: { fileName: 'a.ifc' }, groups: { systemNames: [], zoneNames: [], groupCount: 0 }, storeys: [],
      grids: { axisTags: [], count: 0 }, placement: {}, georef: {},
      structuralSignals: { loadBearingTrue: 0, loadBearingFalse: 0, analyticalModel: false, rebar: 0, steelProfiles: 0 }, dupKeys: [],
    })
    const base = { issues: [], stats: { total: 0, errors: 0, warnings: 0, info: 0, byRule: {} }, durationMs: 1 }
    const r = parseValidationResultMsg({ ...base, contextSummary: s })
    expect(r.ok && r.data.contextSummary).toEqual(s)
    expect(parseValidationResultMsg({ ...base, contextSummary: { v: 2 } }).ok).toBe(false)
  })
})

describe('ContextSummaryV2 on real federated samples (web-ifc)', () => {
  let api: IfcAPI
  beforeAll(async () => { api = new IfcAPI(); await api.Init() })

  const collect = (rel: string): { s: ContextSummaryV2; ms: number } => {
    const bytes = readFileSync(resolve(__dirname, '../../../public/models', rel))
    const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer
    const modelId = api.OpenModel(new Uint8Array(buffer))
    try {
      const t0 = performance.now()
      const s = collectContextSummary({ api, modelId, buffer, schema: api.GetModelSchema(modelId) })
      return { s, ms: performance.now() - t0 }
    } finally { api.CloseModel(modelId) }
  }

  for (const [set, n, storeys] of [['hotel-vela', '0002', 30], ['poblenou', '0001', 5]] as const) {
    it(`${set}: A/S/M summaries within 8 KB with discipline signals`, () => {
      const [a, st, m] = (['A', 'S', 'M'] as const).map((r) => collect(`${set}/BCN-IVO-ZZ-XX-M3-${r}-${n}.ifc`))
      for (const { s, ms } of [a, st, m]) {
        const size = summaryBytes(s)
        console.info(`[context-v2] ${s.modelKey.fileName} ${size} B in ${ms.toFixed(0)} ms; dupKeys=${s.dupKeys.length}`)
        expect(s.v).toBe(2)
        expect(isContextSummaryV2(s)).toBe(true)
        expect(size).toBeLessThanOrEqual(SUMMARY_V2_CAPS.maxBytesV2)
        expect(s.storeys.length).toBe(storeys)
        expect(s.storeys.every((x, i, arr) => i === 0 || arr[i - 1].elev <= x.elev)).toBe(true)
        expect(s.placement.bboxM).toHaveLength(6)
        expect(s.placement.bboxM![3]).toBeGreaterThanOrEqual(s.placement.bboxM![0])
        expect(s.georef.level).toBe('LoGeoRef50')
        expect(s.georef.eastings).toBeGreaterThan(1000)
        expect(s.modelKey.projectGuid).toMatch(/^[0-9A-Za-z_$]{22}$/)
        // V1 readers keep working on a V2 summary.
        expect(detectContext(s, signatures as unknown as SignaturesPack).v).toBe(1)
      }
      expect([a, st, m].map(({ s }) => s.modelKey.iso19650?.role)).toEqual(['A', 'S', 'M'])
      // Structure: load-bearing frame, primary-element keys.
      expect(st.s.structuralSignals.loadBearingTrue).toBeGreaterThan(0)
      expect(st.s.dupKeys.some((k) => k.c === 'IfcColumn')).toBe(true)
      // MEP: named distribution system, duct keys, no load-bearing data.
      expect(m.s.groups.systemNames.length).toBeGreaterThan(0)
      expect(m.s.dupKeys.some((k) => k.c === 'IfcDuctSegment')).toBe(true)
      expect(m.s.structuralSignals.loadBearingTrue).toBe(0)
      // The three disciplines share the same storey names.
      expect(st.s.storeys.map((x) => x.name)).toEqual(a.s.storeys.map((x) => x.name))
    })
  }

  it('hotel-vela architecture carries its zones', () => {
    const { s } = collect('hotel-vela/BCN-IVO-ZZ-XX-M3-A-0002.ifc')
    expect(s.groups.zoneNames.length).toBeGreaterThan(0)
    expect(s.groups.groupCount).toBeGreaterThan(0)
  })
})

describe('project type on real samples: hospitality vs residential', () => {
  let api: IfcAPI
  beforeAll(async () => { api = new IfcAPI(); await api.Init() })
  const types = (rel: string) => {
    const bytes = readFileSync(resolve(__dirname, '../../../public', rel))
    const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer
    const modelId = api.OpenModel(new Uint8Array(buffer))
    try {
      const s = collectContextSummary({ api, modelId, buffer, schema: api.GetModelSchema(modelId) })
      return detectContext(s, signatures as unknown as SignaturesPack).projectTypes
    } finally { api.CloseModel(modelId) }
  }

  it('hotel-vela (project "Hotel Vela", guest rooms) → hospitality, not residential', () => {
    const t = types('models/hotel-vela/BCN-IVO-ZZ-XX-M3-A-0002.ifc')
    expect(t[0]?.id).toBe('hospitality')
    expect(t[0]?.confidence).toBe('high')
    expect(t[0]?.evidence.some((e) => /name:Hotel Vela/.test(e))).toBe(true)
    expect(t.some((x) => x.id === 'residential')).toBe(false)
  })

  it('FZK-Haus stays residential', () => {
    const t = types('models/fzk-haus/AC20-FZK-Haus-vielha.ifc')
    expect(t[0]?.id).toBe('residential')
    expect(t.some((x) => x.id === 'hospitality')).toBe(false)
  })

  it('Duplex is not a hotel', () => {
    const t = types('Ifc2x3_Duplex_Architecture.ifc')
    expect(t[0]?.id).toBe('residential')
    expect(t.some((x) => x.id === 'hospitality')).toBe(false)
  })
})
