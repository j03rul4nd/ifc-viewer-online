import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import { IfcAPI } from 'web-ifc'
import signatures from '../../knowledge/signatures.json'
import type { SignaturesPack } from '../../knowledge/types'
import { collectContextSummary, parseStepHeader } from './collect'
import { detectContext } from './detect'
import { SUMMARY_CAPS, canonicalClass, createSummaryAccumulator, summaryBytes } from './summary'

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
      expect(s.v).toBe(1)
      expect(s.totalElements).toBeGreaterThan(50)
      expect(s.classCounts.IfcWallStandardCase ?? s.classCounts.IfcWall).toBeGreaterThan(0)
      expect(s.spatialRoots).toContain('IfcBuilding')
      expect(s.storeyCount).toBeGreaterThan(0)
      expect(s.spaceNameSamples.length).toBeGreaterThan(0)
      expect(s.header.originatingSystem ?? s.header.app).toBeTruthy()
      const bytesOut = summaryBytes(s)
      expect(bytesOut).toBeLessThanOrEqual(SUMMARY_CAPS.maxBytes)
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
    expect(s.v).toBe(1)
    expect(s.totalElements).toBe(0)
  })
})
