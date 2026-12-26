// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { Axis } from '../../../../lib/evidence/axis'
import type { Visit } from '../../../../lib/evidence/visits'
import { inspected, tableOf, tableXlsx } from './Inspection'
import { reportHtml, reportText, type ReportPage } from './report-html'

const t = ((s: string, v: Record<string, unknown> = {}) => s.replace(/\{\{(\w+)\}\}/g, (_, k: string) => String(v[k]))) as unknown as Parameters<typeof tableXlsx>[3]
const axis: Axis = { name: 'A', path: [[0, 0, 0], [200, 0, 0]], facing: '', stations: [{ m: 0, says: 10_000, dir: 1 }] }, axes = [{ id: 'a', axis }]
const visit = (day: string, ids: string[]): Visit => ({ id: ids[0], day, from: null, to: null, ids })
const visits = [visit('2026-12-01', ['a', 'b']), visit('2026-12-09', ['c', 'd'])]
const thing = (id: string) => (id === 's|P1' ? { name: '=P1', part: 'Pier 1', lines: [40, 5, 42, 5] } : id === 's|P2' ? { name: 'P2', part: '', lines: [90, -3, 91, -3] } : null)
const photos = [{ id: 'a', note: 'crack', of: 's|P1', at: null }, { id: 'b', note: '', of: 's|P2', at: null }, { id: 'c', note: '<b>wider</b>', of: 's|P1', at: null }, { id: 'd', note: '', of: null, at: { x: 120, y: 2 } }]
const rows = inspected(photos, visits, visits[1], axes, thing, t, 'en')

describe('the table that an inspector takes', () => {
  it('has a row for each thing in the order of the axis, and one for what has no photo this time', () => {
    expect(rows.map((r) => [r.what, r.says?.map((n) => Math.round(n)), r.now.map((p) => p.id), r.before.map((b) => b.visit.day).join()])).toEqual([['=P1', [10_040, 10_042, -5], ['c'], '2026-12-01'], ['P2', [10_090, 10_091, 3], [], '2026-12-01'], ['', [10_120, 10_120, -2], ['d'], '']])
    expect(inspected(photos, visits, visits[1], [], thing, t, 'en')).toEqual([])
    // On paper alone there is nothing to choose from.
    expect([rows[2].unsaid, inspected(photos, visits, visits[1], axes, thing, t, 'en', false)[2].unsaid]).toEqual([true, undefined])
  })
  it('on paper: what a person wrote is text, and a photo that was taken off goes nowhere', () => {
    const table = tableOf(rows, 'sides', (id) => (id === 'd' ? null : { src: '', under: '10:00', note: photos.find((p) => p.id === id)!.note }), t, 'en')
    expect(table.rows.map((r) => [r.what, r.now.length, r.missing, r.before.map((b) => b.notes).join()])).toEqual([['=P1 · Pier 1', 1, '', 'crack'], ['P2', 0, 'No photo of it this time', 'Without a note']])
    const page: ReportPage = { table, title: 'T', sub: '', written: [], out: { title: 'Out', none: '-', items: [] }, walks: { title: '', items: [] }, photos: { title: 'By place', groups: [{ level: 'L', places: [] }] }, foot: '' }, html = reportHtml(page, { studio: '', logo: null }, 'en')
    // What is numbered is the thing: nobody put the photo on the plan, and what was not looked at this time has its number too.
    expect(rows.map((r) => r.spot)).toEqual([{ x: 41, y: 5 }, expect.anything(), expect.anything()])
    const counted = tableOf(rows, '', () => ({ src: '', under: '', note: '' }), t, 'en', new Map([[rows[0].key, 1], [rows[1].key, 2]])); expect(counted.rows.map((r) => r.n)).toEqual([1, 2, undefined]); expect(table.rows.some((r) => 'n' in r)).toBe(false)
    expect(reportHtml({ ...page, table: counted }, { studio: '', logo: null }, 'en').split('<td><span class="n">').length - 1).toBe(2)
    // Where its photos are is on the paper too, and only a picture of ours.
    const seen = reportHtml({ ...page, table: { ...table, plans: ['data:image/jpeg;base64,AAAA', 'https://x/y.jpg'] } }, { studio: '', logo: null }, 'en'); expect([seen.split('class="plan"').length - 1, seen.includes('https://x')]).toEqual([1, false])
    expect([html.includes('&lt;b&gt;wider'), html.includes('<b>wider'), html.includes('By place'), reportText(page).includes('P2. No photo of it this time')]).toEqual([true, false, false, true])
  })
  it('what moved in the model says where it was, and what is not there any more keeps its name and its place', () => {
    const l = [{ id: 'a', note: 'crack', of: 's|P1', at: null, was: { name: '=P1', along: [10_030, 10_032, -5] as [number, number, number] } }, { id: 'c', note: 'rust', of: 's|OLD', at: null, was: { name: 'P9', along: [10_060, 10_060, 2] as [number, number, number] } }], out = inspected(l, visits, visits[1], axes, thing, t, 'en')
    expect(out.map((r) => [r.what, r.now.length, !!r.was, r.where.includes('10+060')])).toEqual([['=P1', 0, true, false], ['P9 (it is not in the models of today)', 1, false, true]])
  })
  it('of a piece with a crack and a graffiti, what is mended and how serious the rest is go everywhere', async () => {
    const three = [visit('2026-12-01', ['a']), visit('2026-12-09', ['b']), visit('2026-12-20', ['c'])], l = [{ id: 'a', note: 'crack', of: 's|P1', at: null, level: 'serious' as const }, { id: 'b', note: 'graffiti', of: 's|P1', at: null, settled: 2 }, { id: 'c', note: '', of: 's|P1', at: null }, { id: 'z', note: '', of: null, at: null }]
    const out = inspected(l, three, three[2], axes, thing, t, 'en'), table = tableOf(out, '', () => ({ src: '', under: '', note: '' }), t, 'en')
    expect(table.rows[0].before.map((b) => b.notes)).toEqual(['graffiti (Solved: it is not watched any more)', 'crack (Serious)'])
    const page: ReportPage = { table, title: 'T', sub: '', written: [], out: { title: 'Out', none: '-', items: [] }, walks: { title: '', items: [] }, photos: { title: '', groups: [] }, foot: '' }
    for (const x of [reportText(page), reportHtml(page, { studio: '', logo: null }, 'en')]) expect([x.includes('graffiti (Solved'), x.includes('crack (Serious)')]).toEqual([true, true])
    const { Workbook } = await import('exceljs'), wb = new Workbook(); await wb.xlsx.load((await tableXlsx(out, new Set(), (id) => id, t, 'en')).buffer as ArrayBuffer)
    const row = wb.worksheets[0].getRow(2); expect([7, 10, 11].map((c) => row.getCell(c).value)).toEqual(['Serious', expect.stringMatching(/graffiti \(Solved.*\n.*crack \(Serious\)/), ''])
  })
  it('for Excel: numbers that sort, and nothing that a sheet would calculate', async () => {
    const { Workbook } = await import('exceljs'), wb = new Workbook(); await wb.xlsx.load((await tableXlsx(rows, new Set(['d']), (id) => `${id}.jpg`, t, 'en')).buffer as ArrayBuffer)
    const ws = wb.worksheets[0]; expect(ws.rowCount).toBe(3); expect([1, 2, 3, 4, 6, 8].map((c) => ws.getRow(2).getCell(c).value)).toEqual([10_040, 10_042, -5, "'=P1", '<b>wider</b>', 'c.jpg'])
  })
})
