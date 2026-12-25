import { describe, expect, it, vi } from 'vitest'
import { storeyIdsOf, readStoreyNames } from './storey-index'
import { collectProgressElements } from './progress-collect'
import { aggregateProgress, headlinePercent, progressTotals, setProgress, type ProgressElement } from './progress'
import {
  createSnag, distinctUnits, filterSnags, resolveUnitInput, selectionLabel, snagsToCsv, unitLabels, unitNameOf, SNAG_CSV_HEADER,
} from './snags'
import { createLatest, debounce } from './latest'
import { createHandover, markItem, updateHandover } from './handover'
import { buildInspectionPdf } from './site-records-pdf'
import { spaceArea } from './units'

// Duplex-like tree: storey -> space -> furniture; storey -> wall; category GROUP nodes without ids.
const tree = {
  category: 'IFCPROJECT', localId: 1, children: [{
    category: 'IFCBUILDING', localId: 2, children: [
      { category: 'IFCBUILDINGSTOREY', children: [
        { localId: 10, children: [
          { category: 'IFCSPACE', children: [{ localId: 100, children: [{ category: 'IFCFURNISHINGELEMENT', children: [{ localId: 1000 }] }] }] },
          { category: 'IFCWALL', localId: 1001 },
        ] },
        { localId: 20, children: [{ category: 'IFCSPACE', localId: 200, children: [{ category: 'IFCDOOR', localId: 2000 }] }] },
      ] },
    ],
  }],
}
const names: Record<number, string> = { 10: 'Level 1', 20: 'Level 2' }
const frag = (itemStorey: Record<number, string>) => ({
  getSpatialStructure: async () => tree,
  getItemsIdsWithGeometry: async () => [1000, 1001, 2000],
  getItemsData: async (ids: number[], cfg: unknown) => ids.map((id) =>
    (cfg as { attributesDefault?: boolean }).attributesDefault === false
      ? { Name: { value: names[id] } }
      : { _category: { value: 'IFCWALL' }, _localId: { value: id }, Name: { value: `E${id}` }, ContainedInStructure: [{ Name: { value: itemStorey[id] } }] }),
})

describe('#2 real storey through the spatial chain', () => {
  it('maps every item below a storey (also through spaces and group nodes) to it', () => {
    const m = storeyIdsOf(tree)
    expect(m.get(100)).toBe(10)
    expect(m.get(1000)).toBe(10)
    expect(m.get(1001)).toBe(10)
    expect(m.get(200)).toBe(20)
    expect(m.get(2000)).toBe(20)
    expect(m.has(10)).toBe(false)
    expect(m.has(2)).toBe(false)
  })
  it('reads storey names; empty without getSpatialStructure', async () => {
    const n = await readStoreyNames(frag({}))
    expect(n.get(1000)).toBe('Level 1')
    expect((await readStoreyNames({ getItemsData: async () => [] })).size).toBe(0)
  })
  it('progress groups by storey, not by the space an element sits in', async () => {
    const els = await collectProgressElements([{ id: 'm', fragments: frag({ 1000: 'A102', 1001: 'Level 1', 2000: 'B204' }) }])
    expect(els.map((e) => e.storey)).toEqual(['Level 1', 'Level 1', 'Level 2'])
  })
})

describe('#3 unit area from property sets', () => {
  it('falls back to a pset area when there is no quantity', () => {
    expect(spaceArea([], [{ expressId: 1, name: 'PSet_Revit_Dimensions', properties: [{ expressId: 2, name: 'Area', value: '12,5' }] }], 'm²')).toBe(12.5)
    expect(spaceArea([], [{ expressId: 1, name: 'P', properties: [{ expressId: 2, name: 'Area', value: 0 }] }])).toBeNull()
  })
})

describe('#4 snag units by name', () => {
  const T0 = new Date('2026-11-10T10:00:00Z')
  const a = createSnag({ title: 'a', unitId: 'GUID-B', unitName: 'Vivienda B' }, T0, 'a')
  const b = createSnag({ title: 'b', unitId: 'GUID-A', unitName: 'Vivienda A' }, T0, 'b')
  const legacy = createSnag({ title: 'c', unitId: 'GUID-C' }, T0, 'c')
  const known = new Map([['GUID-C', 'Vivienda C']])

  it('sorts units by name and names legacy records through the model', () => {
    expect(distinctUnits([a, b, legacy], known)).toEqual(['GUID-A', 'GUID-B', 'GUID-C'])
    expect(unitLabels([legacy], known).get('GUID-C')).toBe('Vivienda C')
    expect(unitNameOf(legacy)).toBe('GUID-C')
    expect(unitNameOf(legacy, known)).toBe('Vivienda C')
  })
  it('searches by unit name', () => {
    expect(filterSnags([a, b], { text: 'vivienda a' }).map((s) => s.id)).toEqual(['b'])
  })
  it('resolves the typed name to the unit key, free text otherwise', () => {
    const k = new Map([['GUID-A', 'Vivienda A']])
    expect(resolveUnitInput(' vivienda a ', k)).toEqual({ unitId: 'GUID-A', unitName: 'Vivienda A' })
    expect(resolveUnitInput('GUID-A', k)).toEqual({ unitId: 'GUID-A', unitName: 'Vivienda A' })
    expect(resolveUnitInput('Ático', k)).toEqual({ unitId: 'Ático', unitName: 'Ático' })
    expect(resolveUnitInput('  ', k)).toEqual({ unitId: undefined, unitName: undefined })
  })
  it('CSV: unit = name, unit_id = key, model_id without the load timestamp', () => {
    const s = createSnag({ title: 'x', unitId: 'GUID-A', unitName: 'Vivienda A', location: { modelId: 'Duplex.ifc-1796237279661', globalId: 'g' } }, T0, 'x')
    const [head, row] = snagsToCsv([s], T0).replace(/^﻿/, '').split('\r\n')
    const cols = head.split(',')
    const cells = row.split(',')
    expect(cells[cols.indexOf('unit')]).toBe('Vivienda A')
    expect(cells[cols.indexOf('unit_id')]).toBe('GUID-A')
    expect(cells[cols.indexOf('model_id')]).toBe('Duplex.ifc')
    expect(SNAG_CSV_HEADER).toContain('unit_id')
  })
  it('element label for people', () => {
    expect(selectionLabel('Puerta 900', 'IfcDoor')).toBe('Puerta 900 · IfcDoor')
    expect(selectionLabel('', '')).toBeUndefined()
  })
})

describe('#5 inspection PDF names the snag', () => {
  it('uses the title when given', () => {
    const ins = {
      id: 'i', templateId: 't', templateName: 'Tpl', trade: '', date: '2026-11-10', inspector: 'X', status: 'draft', target: {},
      items: [{ id: 'i1', text: 'Item', result: 'fail', photoIds: [], snagId: 'snag-123' }], createdAt: '', updatedAt: '',
    }
    const labels = new Proxy({}, { get: (_t, k) => (k === 'results' ? { ok: 'ok', fail: 'fail', na: 'na' } : String(k)) })
    const pdf = buildInspectionPdf(ins as never, labels as never, { snagTitles: new Map([['snag-123', 'Grieta salon']]) })
    const txt = new TextDecoder('latin1').decode(pdf)
    expect(txt).toContain('Grieta salon')
    expect(txt).not.toContain('snag-123')
  })
})

describe('#6 handover: patches build on the newest record', () => {
  it('two marks in one tick both land', () => {
    const h0 = createHandover({ id: 'u', name: 'U', rooms: ['Salon'] })
    const [i1, i2] = h0.checklist
    const cell = createLatest(h0)
    cell.update((h) => markItem(h, i1.id, 'ok', { title: 't', trade: 'x' }).handover)
    cell.update((h) => markItem(h, i2.id, 'defect', { title: 't', trade: 'x' }).handover)
    const r = cell.get().checklist
    expect(r.find((i) => i.id === i1.id)?.result).toBe('ok')
    expect(r.find((i) => i.id === i2.id)?.result).toBe('defect')
  })
  it('buyer name saves after a pause and flushes on demand', () => {
    vi.useFakeTimers()
    try {
      const cell = createLatest(createHandover({ id: 'u', name: 'U' }))
      const save = debounce((p: { buyerName: string }) => { cell.update((h) => updateHandover(h, p)) }, 400)
      save({ buyerName: 'María' }); save({ buyerName: 'María Ibáñez Łódź' })
      expect(cell.get().buyerName).toBe('')
      vi.advanceTimersByTime(400)
      expect(cell.get().buyerName).toBe('María Ibáñez Łódź')
      save({ buyerName: 'Otro' }); save.flush()
      expect(cell.get().buyerName).toBe('Otro')
    } finally { vi.useRealTimers() }
  })
})

describe('#8 headline percent', () => {
  const el = (id: number, volume?: number): ProgressElement => ({ modelId: 'm', expressId: id, globalId: `G${id}`, ifcClass: 'X', name: null, storey: 'L', volume })
  it('1 door done of 50 with partial volumes reads 2 % by count, not 0 %', () => {
    const els = [el(0), ...Array.from({ length: 49 }, (_, i) => el(i + 1, i % 2 ? 5 : undefined))]
    const st = setProgress(new Map(), [els[0]], { status: 'done' })
    const row = progressTotals(aggregateProgress(els, st, 'storey'))
    const h = headlinePercent(row)
    expect(h.basis).toBe('count')
    expect(h.percent).toBeCloseTo(2)
    expect(h.other).toBeCloseTo(0)
  })
  it('volume leads when every element has one', () => {
    const els = [el(1, 10), el(2, 30)]
    const st = setProgress(new Map(), [els[0]], { status: 'done' })
    const h = headlinePercent(aggregateProgress(els, st, 'storey')[0])
    expect(h).toEqual({ percent: 25, basis: 'volume', other: 50 })
  })
})
