import { describe, expect, it } from 'vitest'
import { buildMeasureReport, type ReportInput, type ReportRow } from './report-pdf'
import { boundsOfItems, groupByStorey, measureEntities, planShape, planWindow } from './plan-sheet'
import { assembleCut } from '../drawing/plan-cut'
import type { MeasureItem } from './measure-types'

const p = (x: number, y: number, z: number) => ({ x, y, z })
const dist = (id: string, a: ReturnType<typeof p>, b: ReturnType<typeof p>) => ({ id, seq: 1, name: null, visible: true, kind: 'distance', points: [a, b], value: 1, perpendicular: false, components: { dx: 0, dy: 0, dz: 0, horizontal: 0 } }) as MeasureItem
const levels = [{ name: 'P1', y: 3 }, { name: 'PB', y: 0 }, { name: 'P2', y: 6 }]

describe('groupByStorey', () => {
  it('puts each measurement on the floor it stands on, bottom up', () => {
    const g = groupByStorey([dist('c', p(0, 3.9, 0), p(1, 4.5, 0)), dist('a', p(0, 0.02, 0), p(4, 0.02, 0)), dist('b', p(0, 2.9, 0), p(4, 5, 0)), dist('z', p(0, -1, 0), p(1, -1, 0))], levels)
    expect(g.map((x) => [x.name, x.items.map((i) => i.id)])).toEqual([['PB', ['a', 'z']], ['P1', ['c', 'b']]])
  })
  it('works without storeys, one plan per height', () => {
    const g = groupByStorey([dist('a', p(0, 0, 0), p(1, 0, 0)), dist('b', p(0, 0.5, 0), p(1, 0, 0)), dist('c', p(0, 8, 0), p(1, 8, 0))], [])
    expect(g.map((x) => x.items.length)).toEqual([2, 1])
  })
})

describe('plan', () => {
  it('frames the corner being measured in a large plan, the whole of a small one', () => {
    const m = { minX: 10, minY: 10, maxX: 12, maxY: 11 }
    expect(planWindow({ minX: 0, minY: 0, maxX: 200, maxY: 80 }, m).cropped).toBe(true)
    expect(planWindow({ minX: 8, minY: 8, maxX: 16, maxY: 14 }, m)).toMatchObject({ cropped: false })
  })
  it('draws plan coordinates as IFC X and Y, and a clear height as a spot', () => {
    expect(boundsOfItems([dist('a', p(1, 0, -2), p(4, 0, -6))])).toEqual({ minX: 1, minY: 2, maxX: 4, maxY: 6 })
    expect(planShape(dist('h', p(1, 0, -2), p(1, 2.5, -2))).vertical).toBe(true)
    const e = measureEntities([dist('h', p(1, 0, -2), p(1, 2.5, -2))], () => 'x')
    expect(e.entities.map((x) => x.kind)).toEqual(['circle', 'text'])
  })
})

const row = (item: MeasureItem, over: Partial<ReportRow> = {}): ReportRow => ({ item, name: `Distancia ${item.id}`, value: '1,20 m', detail: 'X', on: '', note: '', requirement: '', status: null, ...over })
const input = (rows: ReportRow[], over: Partial<ReportInput> = {}): ReportInput => ({
  labels: { title: 'Informe', models: '', date: '', name: 'Nombre', value: 'Valor', check: 'Requisito', note: 'Nota', pass: 'Cumple', fail: 'No cumple', plan: '', scale: 'Escala', detailView: 'zona medida', noPlan: 'sin plano', page: (n, t) => `Pag ${n} de ${t}` },
  models: ['casa.ifc'], date: '16/12/2026', totals: [{ label: 'Mediciones', value: String(rows.length) }], rows, plans: [], ...over,
})
const latin = (b: Uint8Array) => new TextDecoder('latin1').decode(b)

describe('buildMeasureReport', () => {
  it('writes the table, the notes and the checks', () => {
    const s = latin(buildMeasureReport(input([row(dist('a', p(0, 0, 0), p(1, 0, 0)), { note: 'Puerta de emergencia', requirement: 'min 1,50 m', status: 'fail' })])))
    expect(s.startsWith('%PDF-1.4')).toBe(true)
    for (const t of ['Puerta de emergencia', 'No cumple', 'casa.ifc', 'Pag 1 de 1']) expect(s).toContain(t)
  })
  it('runs a long list over several pages', () => {
    const rows = Array.from({ length: 120 }, (_, i) => row(dist(String(i), p(0, 0, 0), p(1, 0, 0))))
    const s = latin(buildMeasureReport(input(rows)))
    expect(Number(/\/Count (\d+)/.exec(s)![1])).toBeGreaterThan(3)
    expect(s).toContain('Distancia 119')
  })
  it('draws a plan to a standard scale, and says when the storey would not cut', () => {
    const item = dist('a', p(0, 0, 0), p(4, 0, 0))
    const cut = assembleCut([['IFCWALL', Float32Array.from([0, 0, 10, 0, 10, 0, 10, 8, 10, 8, 0, 8, 0, 8, 0, 0])]], { poche: true })
    const ok = latin(buildMeasureReport(input([row(item)], { plans: [{ title: 'PB', items: [item], entities: cut.entities }] })))
    expect(ok).toMatch(/Escala 1:(50|75)\b/)
    expect(ok).not.toContain('sin plano')
    const bad = latin(buildMeasureReport(input([row(item)], { plans: [{ title: 'PB', items: [item], entities: null }] })))
    expect(bad).toContain('sin plano')
  })
  it('links back from the standard report, and prints only the company on a branded one', () => {
    const rows = [row(dist('a', p(0, 0, 0), p(1, 0, 0)))]
    const madeWith = { text: 'Hecho con X', url: 'https://example.com/?a=1' }
    const free = latin(buildMeasureReport(input(rows, { madeWith })))
    expect(free).toContain('Hecho con X')
    expect(free).toContain('/URI (https://example.com/?a=1)')
    const own = latin(buildMeasureReport(input(rows, { madeWith, brand: { name: 'Estudio Norte', accent: '#ff0000', footer: 'C/ Mayor 1' } })))
    expect(own).toContain('Estudio Norte')
    expect(own).toContain('C/ Mayor 1')
    expect(own).toContain('1.000 0.000 0.000 rg')
    expect(own).not.toContain('Hecho con X')
    expect(own).not.toContain('/URI')
  })
})
