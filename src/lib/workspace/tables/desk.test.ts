// @vitest-environment node
import { beforeAll, describe, expect, it } from 'vitest'
import type { TableJoin } from '../../evidence/types'
import { book, doorLines, doors, el, guidOf, HEAD, mediciones, model, TRUTH } from './exam.fixture'
import { createDesk, whyOf, type Desk } from './desk'

const none = { comma: false, zones: [] }, file = { id: 'f', name: 'mediciones.xlsx' }, key: TableJoin = { sheet: 'Puertas', head: 3, column: 'GlobalId', by: 'guid' }
const blob = (b: Uint8Array): Blob => new Blob([b as BlobPart]), copy = (elements: unknown): Blob => new Blob([JSON.stringify({ elements })])
let desk: Desk
beforeAll(async () => { desk = createDesk(); desk.give('file', 'f', blob(await mediciones())); desk.give('copy', 'v1', copy(model())) })

describe('the desk', () => {
  it('says of the table of the exam what was written by hand', async () => {
    const l = await desk.look({ ...none, file, copies: ['v1'] })
    expect(l).toMatchObject({ sheet: 0, head: TRUTH.head, total: 235, read: 235, unsaved: 1, elements: 260, tie: null, little: false, key: { name: 'GlobalId', by: 'guid' }, joined: { rows: 230, matched: 212, missing: { n: 18, unsaved: 0 }, repeated: { n: 3 }, several: { n: 0 }, without: { n: 31, of: 240 } } })
    expect(l.rows).toHaveLength(60); expect(l.rows[0]).toMatchObject({ row: 4, is: 'in', none: [] }); expect(l.rows.find((r) => r.row === 11)!.is).toBe('out'); expect(l.rows.find((r) => r.row === 10)!.none).toEqual([6])
    const lost = await desk.lost({ ...none, file, copies: ['v1'] }); expect(lost).toHaveLength(19); expect(lost[0]).toEqual(HEAD); expect(lost[1][0]).toBe(TRUTH.lostKey); expect(lost[1]).toHaveLength(7)
  })
  it('opens a book by the sheet that names elements, and by the one that is asked', async () => {
    desk.give('file', 'b', blob(await book([{ name: 'Portada', lines: [['Obra'], ['Nave']] }, { name: 'Resumen', lines: [['Planta', 'Uds'], ['Sótano', 60]] }, { name: 'Puertas', lines: doorLines() }])))
    const b = { id: 'b', name: 'b.xlsx' }; expect((await desk.look({ ...none, file: b, copies: ['v1'] })).sheet).toBe(2)
    expect(await desk.look({ ...none, file: b, copies: ['v1'], sheet: 1 })).toMatchObject({ sheet: 1, key: { name: 'Planta', by: 'storey' }, joined: { matched: 1 } }); expect(await desk.look({ ...none, file: b, copies: ['v1'], sheet: 0 })).toMatchObject({ key: null, joined: null })
  })
  it('with the column of a person, with none of the model, and with no file', async () => {
    expect(await desk.look({ ...none, file, copies: ['v1'], sheet: 0, head: 3, key: { column: 3, by: 'storey' } })).toMatchObject({ key: { name: 'Planta', by: 'storey' }, joined: { matched: 230 } })
    expect(await desk.look({ ...none, file, copies: ['gone'] })).toMatchObject({ elements: 0, key: null, joined: null, head: 3 })
    expect(await desk.look({ ...none, file: { id: 'no', name: 'x.csv' }, copies: ['v1'] }).catch(whyOf)).toBe('gone')
    desk.give('file', 'no', blob(new TextEncoder().encode('a;b\n1;2\n'))); expect(await desk.look({ ...none, file: { id: 'no', name: 'x.csv' }, copies: ['v1'] })).toMatchObject({ names: ['a', 'b'] })
  })
  it('the card of a door: its row, the two of one that is repeated, and nothing of one with no row', async () => {
    const of = (guid: string, k = key) => desk.rows({ ...none, file, key: k, copy: 'v1', guid })
    expect(await of(guidOf(1))).toEqual({ more: 0, shared: 0, rows: [{ row: 4, cells: [{ name: 'Marca', value: '500001' }, { name: 'Descripción', value: 'Puerta 70' }, { name: 'Planta', value: 'Sótano' }, { name: 'Ancho (m)', value: '0.7' }, { name: 'Fecha', value: '2026-03-01' }, { name: 'Importe', value: '210' }] }] })
    expect((await of(guidOf(50)))!.rows.map((r) => r.row)).toEqual([53, 54]); expect(await of(guidOf(240))).toBeNull(); expect(await of('nobody')).toBeNull(); expect((await of(guidOf(7)))!.rows[0].cells.pop()).toEqual({ name: 'Importe', value: null })
    expect(await of(guidOf(1), { ...key, column: 'Descripción', by: 'name' })).toMatchObject({ shared: 60 }); expect(await of(guidOf(1), { ...key, column: 'not there' })).toBeNull()
    expect(await of(guidOf(1), { ...key, column: 'Planta', by: 'storey' })).toMatchObject({ shared: 0, rows: [{ row: 4 }, { row: 8 }, { row: 12 }] })
  })
  it('between two versions it goes by the column that is joined, and with no model by one that both have', async () => {
    const now = doors().map((l) => [...l]); now[1][4] = 2; now[2][3] = 'Ático'; now.push([guidOf(236), 500236, 'Puerta 80', 'Planta 2', 0.8, null, 240])
    desk.give('file', 'new', blob(await book([{ name: 'Puertas', lines: doorLines(now) }])))
    const ask = { ...none, before: { ...file, key: null }, after: { id: 'new', name: 'n.xlsx', key: null } }
    for (const a of [{ ...ask, copies: ['v1'] }, { ...ask, copies: ['v1'], after: { ...ask.after, key } }, { ...ask, copies: ['v1'], before: { ...file, key } }]) expect(await desk.changes(a)).toMatchObject({ column: 'GlobalId', changed: [{ row: 5 }, { row: 6 }], added: [{ row: 234 }], gone: [], unclear: [] })
    expect(await desk.changes({ ...ask, copies: [] })).toMatchObject({ changed: [{ row: 5 }, { row: 6 }], added: [{ row: 234 }] })
    desk.give('file', 'other', blob(await book([{ name: 'Otra', lines: [['x'], ['1']] }, { name: 'Más', lines: [['y']] }]))); expect(await desk.changes({ ...ask, after: { id: 'other', name: 'o.xlsx', key: null }, copies: [] })).toBe('no-sheet')
  })
  it('a zone that somebody drew is found by its name', async () => {
    desk.give('file', 'z', blob(new TextEncoder().encode('Zona;Jefe\nPatio norte;Ana\nRampa;Luis\n'))); desk.give('copy', 'w', copy([el(1, 'IFCWALL', 'Muro', null)]))
    expect(await desk.look({ comma: false, zones: [{ id: 'z1', name: 'patio norte' }, { id: 'z2', name: 'Acopio' }], file: { id: 'z', name: 'z.csv' }, copies: ['w'] })).toMatchObject({ key: { name: 'Zona', by: 'zone' }, joined: { matched: 1, rows: 2, without: { n: 1, of: 2 } } })
  })
})
