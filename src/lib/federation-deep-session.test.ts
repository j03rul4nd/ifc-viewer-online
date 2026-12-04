import { describe, it, expect } from 'vitest'
import { summaryFromScan, alignmentSection, clashSection, clashPairs, recordsFromManifest, clashesToCsv } from './federation-deep-session'
import { manifestFromSession } from './federation-session'
import { parseManifest, serializeManifest, MAX_MANIFEST_CLASHES } from './federation-manifest'
import { FED_CHECK_TEXTS } from './federation-check-i18n'
import { runClashTests } from './clash/engine'
import type { ClashResult, ClashRecord } from './clash/model'
import type { ScanFacts } from './federation-scan'

const facts: ScanFacts = {
  schema: 'IFC4', unitName: 'MILLIMETRE', toMetres: 0.001, app: 'StructCAD 2.1', organization: 'Acme',
  mapConversion: { eastings: 1, northings: 2, height: 0, xAxisAbscissa: 1, xAxisOrdinate: 0, scale: 1, crs: 'EPSG:25831' },
  site: null, trueNorthDeg: 0, storeys: [{ name: 'G', elevation: 0 }], grid: [], counts: { IFCWALL: 3 }, elements: 3, bytes: 100,
}

const side = (modelId: string, i: number) => ({ index: i, modelId, fileName: `${modelId}.ifc`, discipline: modelId, localId: i, category: 'IFCBEAM', storey: 'L1', system: '—', guid: `g${modelId}${i}`, name: `=cmd|${i}` })
const result = (i: number, a = 'S', b = 'M'): ClashResult => ({ key: `t|${i}`, test: 't', kind: 'hard', a: side(a, i), b: side(b, i), distance: 0, depth: 0.05, point: [i, 1.23456, 2] })

const session = (extra: object = {}) => manifestFromSession({
  id: 'f1', name: 'Set', now: '2026-12-04T00:00:00.000Z',
  models: [
    { id: 'S', fileName: 'S.ifc', fileSize: 10, visible: true },
    { id: 'M', fileName: 'M.ifc', fileSize: 20, visible: true },
  ],
  parked: [], opacityById: {}, colorByDiscipline: false, ...extra,
})

describe('summary', () => {
  it('keeps shareable facts only', () => {
    expect(summaryFromScan(facts, 87.4)).toEqual({ unit: 'MILLIMETRE', app: 'StructCAD 2.1', organization: 'Acme', elements: 3, storeys: 1, georef: 'map', crs: 'EPSG:25831', score: 87 })
    expect(summaryFromScan(null, null)).toEqual({})
  })
})

describe('manifest sections', () => {
  it('round-trips summary, alignment and clash through the .ifcfed.json with refIds', () => {
    const alignment = alignmentSection(
      [{ a: 'S', b: 'M', issues: [{ code: 'base-point', severity: 'error', value: 12 }], fixes: [], suggested: null }],
      '2026-12-04T00:00:00.000Z', 'S',
      [{ modelId: 'M', against: 'S', method: 'base-point', offset: { x: 1, y: 0, z: -2 }, at: '2026-12-04T00:00:00.000Z' }],
    )
    const results = [result(1), result(2)]
    const records: Record<string, ClashRecord> = { 't|1': { status: 'approved', firstSeen: 'a', lastSeen: 'b', note: 'ok by engineer' }, 'other': { status: 'new', firstSeen: 'a', lastSeen: 'b' } }
    const clash = clashSection(results, records, null, { elements: 40, ms: 123.4, at: '2026-12-04T00:00:00.000Z' })
    const m = session({ summaryById: { S: summaryFromScan(facts, 90) }, alignment, clash })
    const back = parseManifest(serializeManifest(m))
    expect(back.ok).toBe(true)
    if (!back.ok) return
    const v = back.value
    expect(v.models[0].summary?.unit).toBe('MILLIMETRE')
    expect(v.alignment?.referenceId).toBe('m1')
    expect(v.alignment?.issues[0]).toMatchObject({ a: 'm1', b: 'm2', code: 'base-point' })
    expect(v.alignment?.applied[0]).toMatchObject({ refId: 'm2', against: 'm1', offset: [1, 0, -2] })
    expect(v.clash?.stats).toEqual({ elements: 40, clashes: 2, ms: 123, pairs: 1 })
    expect(v.clash?.results[0].a.refId).toBe('m1')
    expect(v.clash?.results[0].point).toEqual([1, 1.235, 2])
    expect(Object.keys(v.clash?.records ?? {})).toEqual(['t|1'])
    expect(recordsFromManifest(v.clash)['t|1']).toMatchObject({ status: 'approved', note: 'ok by engineer' })
  })

  it('caps the clash list and marks it truncated', () => {
    const many = Array.from({ length: MAX_MANIFEST_CLASHES + 5 }, (_, i) => result(i))
    const c = clashSection(many, {}, null, { elements: 1, ms: 1, at: 'x' })!
    expect(c.results).toHaveLength(MAX_MANIFEST_CLASHES)
    expect(c.truncated).toBe(true)
    expect(clashSection(many, {}, null, null)).toBeUndefined()
  })

  it('rejects malformed sections from an untrusted file', () => {
    const m = JSON.parse(serializeManifest(session())) as Record<string, unknown>
    expect(parseManifest({ ...m, alignment: { checkedAt: 'x', issues: [{ a: 1 }], applied: [] } }).ok).toBe(false)
    expect(parseManifest({ ...m, clash: { at: 'x', stats: {}, results: [], records: { k: { status: 3 } } } }).ok).toBe(false)
    expect(recordsFromManifest({ at: 'x', stats: { elements: 0, clashes: 0, ms: 0, pairs: 0 }, results: [], records: { k: { status: 'hacked' } } })).toEqual({})
  })
})

describe('clash CSV', () => {
  it('quotes and neutralises spreadsheet formulas', () => {
    const csv = clashesToCsv([result(1)], { 't|1': { status: 'active', firstSeen: '', lastSeen: '', note: 'a, "b"' } }, () => 'Struct × MEP')
    const [head, row] = csv.trim().split('\r\n')
    expect(head.split(',')[0]).toBe('key')
    expect(row).toContain("'=cmd|1")
    expect(row).toContain('"a, ""b"""')
    expect(row).toContain(',active,50,0,L1,')
  })
  it('counts distinct model pairs', () => {
    expect(clashPairs([result(1), result(2, 'M', 'S'), result(3, 'A', 'S')])).toBe(2)
  })
})

describe('cross-model narrow phase on synthetic geometry', () => {
  /** Axis-aligned box as 12 triangles. */
  function box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): number[] {
    const v = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]]
    const f = [[0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7], [0, 1, 5], [0, 5, 4], [2, 3, 7], [2, 7, 6], [1, 2, 6], [1, 6, 5], [0, 4, 7], [0, 7, 3]]
    return f.flatMap((t) => t.flatMap((i) => v[i]))
  }
  it('structure beam vs MEP duct: hard clash across models, clearance only within tolerance', () => {
    const items = [
      box(0, 3, 0, 10, 3.5, 0.3),        // 0 S beam
      box(4, 3.2, -1, 4.4, 3.4, 1),      // 1 M duct through the beam
      box(7, 3.55, -1, 7.4, 3.8, 1),     // 2 M duct 50 mm above the beam
      box(0, 0, 5, 10, 0.3, 5.3),        // 3 S beam far away
    ]
    const offsets = [0]
    for (const it of items) offsets.push(offsets[offsets.length - 1] + it.length)
    const positions = Float32Array.from(items.flat())
    const run = (kind: 'hard' | 'clearance', tolerance: number) => runClashTests({
      positions, offsets: Uint32Array.from(offsets), modelIndex: [0, 1, 1, 0],
      tests: [{ id: kind, kind, tolerance, skipSameModel: true, a: [0, 3], b: [1, 2] }],
    })
    expect(run('hard', 0.001).map((c) => [c.a, c.b])).toEqual([[0, 1]])
    const near = run('clearance', 0.1).filter((c) => c.b === 2)
    expect(near).toHaveLength(1)
    expect(near[0].distance).toBeCloseTo(0.05, 3)
    expect(run('clearance', 0.02).filter((c) => c.b === 2)).toHaveLength(0)
  })
})

describe('coordination check texts', () => {
  it('every locale has every key, keeps placeholders and never mentions AI', () => {
    const en = FED_CHECK_TEXTS.en
    for (const [lang, d] of Object.entries(FED_CHECK_TEXTS)) {
      for (const k of Object.keys(en) as Array<keyof typeof en>) {
        expect(d[k], `${lang}.${k}`).toBeTruthy()
        const ph = (s: string) => (s.match(/\{\{\w+\}\}/g) ?? []).sort().join()
        expect(ph(d[k]!), `${lang}.${k}`).toBe(ph(en[k]!))
        expect(d[k]).not.toMatch(/\b(AI|IA|KI|GPT|LLM)\b/)
      }
    }
  })
})
