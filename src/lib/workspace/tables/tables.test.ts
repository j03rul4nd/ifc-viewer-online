// @vitest-environment node
// The truth is in exam.fixture.ts, written by hand before what is looked at here.
import { strToU8, zipSync, unzipSync } from 'fflate'
import { beforeAll, describe, expect, it } from 'vitest'
import { AGAIN, book, doorLines, doors, el, guidOf, HEAD, latin, longOf, LOST, mediciones, model, TRUTH, type Line } from './exam.fixture'
import { changesOf } from './changes'
import { shortGuid } from './keys'
import { propose } from './find'
import { headOf, namesOf } from './head'
import { indexModels, type ModelIndex } from './model-index'
import { joinWith } from './join'
import { readTable } from './read'
import { NotTable } from './sheet'
import type { Sheet, Table } from './types'

const csv = (text: string | Uint8Array, name = 'a.csv'): Sheet => readTable(typeof text === 'string' ? new TextEncoder().encode(text) : text, name).sheets[0]
const joined = (s: Sheet, ix: ModelIndex) => { const p = propose(s, ix); return { p, j: joinWith(s, { head: p.head, column: p.best!.column, by: p.best!.by }, ix) } }
let ix: ModelIndex, table: Table, sheet: Sheet
beforeAll(async () => { ix = indexModels([{ d: 'v1', elements: model() }]); table = readTable(await mediciones(), 'mediciones.xlsx'); sheet = table.sheets[0] })

describe('the list of doors of the exam', () => {
  it('was made as it says', () => { expect(new Set(model().map((e) => e.globalId)).size).toBe(267); expect(LOST).toHaveLength(18); expect(LOST[17]).toBe(228); expect(AGAIN.some(([a, b]) => LOST.includes(a) || LOST.includes(b))).toBe(false); expect(longOf('2XiiFKvVP74PoBUczUJJmh')).toBe('a1b2c3d4-e5f6-4711-9c8b-7a6f5e4d3c2b') })
  it('finds the headings under two rows of title, and the column that names the doors', () => {
    const { p, j } = joined(sheet, ix)
    expect(p.head).toBe(TRUTH.head); expect(namesOf(sheet, p.head).slice(0, 7)).toEqual(HEAD)
    expect(p.best).toMatchObject({ name: 'GlobalId', by: 'guid', hit: 212, distinct: 209 }); expect(p.tie).toBeNull(); expect(p.little).toBe(false)
    expect(j).toMatchObject({ rows: TRUTH.rows, matched: TRUTH.matched }); expect(j.missing).toHaveLength(TRUTH.missing)
    expect(j.missing.slice(0, 3).map((m) => m.row)).toEqual(TRUTH.lostRows); expect(j.missing[0].key).toBe(TRUTH.lostKey)
    expect(j.repeated.map((r) => r.rows)).toEqual(AGAIN.map(([r, of]) => [of + 4, r + 4])); expect(j.several).toEqual([])
    expect(j.apart).toEqual([{ row: 235, why: 'total' }])
    expect(j.without).toEqual({ n: TRUTH.doorsWithout, of: TRUTH.doors, byClass: [{ c: 'IFCDOOR', n: TRUTH.doorsWithout, of: TRUTH.doors }], rest: 20 })
  })
  it('keeps what the file says: numbers, days, and a formula with no saved value said as that', () => {
    expect(sheet.rows[3]).toEqual([guidOf(1), '500001', 'Puerta 70', 'Sótano', '0.7', '2026-03-01', '210'])
    expect(sheet.rows[4][4]).toBe('0.8'); expect(sheet.unsaved).toEqual([TRUTH.unsaved]); expect(sheet.rows[9][6]).toBe(''); expect(sheet.total).toBe(235)
    expect(readTable(new Uint8Array(0), 'x.csv').sheets[0].rows).toEqual([])
  })
  it('writes the decimals as the person does', async () => { expect(readTable(await mediciones(), 'm.xlsx', true).sheets[0].rows[4][4]).toBe('0,8') })
  it('without the identifier, it goes by the mark of Revit', async () => {
    const s = readTable(await book([{ name: 'P', lines: doorLines(doors().map((l) => l.slice(1)), HEAD.slice(1)) }]), 'p.xlsx').sheets[0], { p, j } = joined(s, ix)
    expect(p.best).toMatchObject({ name: 'Marca', by: 'tag' }); expect([j.matched, j.rows]).toEqual([212, 230])
  })
  it('is found by what it has inside, also with a heading that lies', async () => {
    const s = readTable(await book([{ name: 'P', lines: doorLines(doors(), ['Observaciones', 'GlobalId', 'Tag', 'Name', 'a', 'b', 'c']) }]), 'p.xlsx').sheets[0]
    expect(propose(s, ix).best).toMatchObject({ name: 'Observaciones', by: 'guid' })
  })
  it('in the long form of a GUID, with and without braces', async () => {
    const s = readTable(await book([{ name: 'P', lines: doorLines(doors().map((l, i) => [i % 2 ? `{${longOf(String(l[0])).toUpperCase()}}` : longOf(String(l[0])), ...l.slice(1)])) }]), 'p.xlsx').sheets[0], { p, j } = joined(s, ix)
    expect(p.best).toMatchObject({ name: 'GlobalId', by: 'guid' }); expect([j.matched, j.rows, j.repeated.length]).toEqual([212, 230, 3])
  })
  it('a GUID is turned as another program does it (worked out in Python)', () => {
    expect(shortGuid('f3f0b1a2-4c5d-4e6f-8a9b-0c1d2e3f4a5b')).toBe('3pyB6YJ5rERugR31qkFqfR'); expect(shortGuid('ffffffff-ffff-ffff-ffff-ffffffffffff')).toBe('3$$$$$$$$$$$$$$$$$$$$$')
    expect(shortGuid('00000000-0000-0000-0000-000000000001')).toBe('0000000000000000000001'); expect(shortGuid('a1b2c3d4-e5f6-4711-9c8b-7a6f5e4d3c2b-00054321')).toBe('2XiiFKvVP74PoBUczUI7yA'); expect(shortGuid('Puerta 70')).toBeNull()
  })
})

describe('what is not certain is said', () => {
  it('two columns with identifiers that say other elements: it asks', () => {
    const rows = Array.from({ length: 20 }, (_, i) => [guidOf(1001 + i), guidOf(i + 1), 'x'].join(',')), p = propose(csv(['Muro,Puerta,Nota', ...rows].join('\n')), ix)
    expect(p.tie).not.toBeNull(); expect(new Set([p.best!.name, p.tie!.name])).toEqual(new Set(['Muro', 'Puerta']))
  })
  it('the wall of each door does not take the place of the door, though all of them are found', () => {
    const rows = Array.from({ length: 40 }, (_, i) => [guidOf(1001 + (i % 5)), guidOf(i < 30 ? i + 1 : 7000 + i)].join(',')), p = propose(csv(['Anfitrión,Puerta', ...rows].join('\n')), ix)
    expect(p.best).toMatchObject({ name: 'Puerta', hit: 30 }); expect(p.tie).toBeNull()
  })
  it('one that hardly fits is told so, and one that does not fit proposes nothing', () => {
    const p = propose(csv(['Código;Uds', ...Array.from({ length: 50 }, (_, i) => `${i < 6 ? 500001 + i : `X-${i}`};${i + 2000}`)].join('\n')), ix); expect(p.best).toMatchObject({ name: 'Código', by: 'tag', hit: 6 }); expect(p.little).toBe(true)
    expect(propose(csv('Partida;Precio\nHormigón;80,5\nAcero;1,2\n'), ix).best).toBeNull()
  })
  it('a name that several elements have is of several', () => {
    const s = csv('Nombre;Uds\nPuerta 70;60\nPuerta 80;60\nMuro 1;1\n'), { p, j } = joined(s, ix)
    expect(p.best).toMatchObject({ name: 'Nombre', by: 'name' }); expect(j.matched).toBe(3); expect(j.several).toEqual([{ key: 'Puerta 70', rows: [2], elements: 60 }, { key: 'Puerta 80', rows: [3], elements: 60 }]); expect(j.without).toMatchObject({ n: 139, of: 260 })
  })
  it('capitals: the one written the same wins, and only without it any other', () => {
    const own = indexModels([{ d: 'v', elements: [el(1, 'IFCWALL', 'W-1a', null), el(2, 'IFCWALL', 'W-1A', null), el(3, 'IFCWALL', 'W-2', null)] }]), j = joinWith(csv('N;x\nW-1a;1\nw-2;1\nW-1a ;2\nw-1a;1\n'), { head: 1, column: 0, by: 'name' }, own)
    expect(j.matched).toBe(4); expect(j.repeated.map((r) => r.rows)).toEqual([[2, 4]])
    // Written with neither of the two: nobody can say which.
    expect(j.several).toEqual([{ key: 'w-1a', rows: [5], elements: 2 }])
  })
})

describe('other shapes', () => {
  it('a sheet of storeys', async () => {
    const t = readTable(await book([{ name: 'Superficies', lines: [['Planta', 'm²'], ['Sótano', 400], ['Planta baja', 380.5], ['PLANTA 1', 380], ['Planta 2', 380], ['Cubierta', 390], ['Total', 1930.5]] }]), 's.xlsx'), { p, j } = joined(t.sheets[0], ix)
    expect(p.best).toMatchObject({ name: 'Planta', by: 'storey', hit: 4 }); expect([j.matched, j.rows]).toEqual([4, 5]); expect(j.missing).toEqual([{ row: 6, key: 'Cubierta' }]); expect(j.apart).toEqual([{ row: 7, why: 'total' }]); expect(j.without).toMatchObject({ n: 0, of: 4 })
  })
  it('a sheet of rooms, by their number', () => { const { p, j } = joined(csv('Sala;Suelo\n101;Gres\n102;Gres\n109;Parquet\n'), ix); expect(p.best).toMatchObject({ by: 'zone' }); expect([j.matched, j.rows]).toEqual([2, 3]) })
  it('without headings, the first row is of an element too', () => {
    const s = csv([1, 2, 3, 4].map((n) => `${guidOf(n)};Puerta;${n}`).join('\n')), { p, j } = joined(s, ix)
    expect(p.head).toBe(0); expect(namesOf(s, 0)).toEqual(['A', 'B', 'C']); expect([j.matched, j.rows]).toEqual([4, 4])
    const t = csv('Puerta 70;4\nPuerta 80;5\nMuro 3;1\n'); expect(propose(t, ix).head).toBe(0); expect(joined(t, ix).j.rows).toBe(3)
  })
  it('titles of chapter, empty rows and headings said again are not elements', () => {
    const g = (n: number): string => `${guidOf(n)};Puerta;1`
    const { p, j } = joined(csv(['Id;Qué;Uds', 'SÓTANO;;', g(1), g(5), ';;Subtotal 2', '', 'Id;Qué;Uds', 'PLANTA BAJA;;', g(2), 'Suma total;;3', ''].join('\n')), ix)
    expect(p.head).toBe(1); expect([j.matched, j.rows]).toEqual([3, 5]); expect(j.missing.map((m) => m.key)).toEqual(['SÓTANO', 'PLANTA BAJA'])
    expect(j.apart).toEqual([{ row: 5, why: 'total' }, { row: 7, why: 'heading' }, { row: 10, why: 'total' }])
  })
  it('a cell joined over several rows is of all of them', async () => {
    const s = readTable(await book([{ name: 'M', lines: [['Planta', 'Uso'], ['Sótano', 'Garaje'], [null, 'Trasteros'], ['Planta 1', 'Vivienda']], merge: ['A2:A3'] }]), 'm.xlsx').sheets[0]
    expect(s.rows[2]).toEqual(['Sótano', 'Trasteros']); expect(joined(s, ix).j).toMatchObject({ matched: 3, rows: 3, repeated: [{ key: 'Sótano', rows: [2, 3] }] })
  })
  it('two headings with one name, and one with none, are told apart', () => expect(namesOf(csv('Id;Medida;Medida;\n1;2;3;4\n'), 1)).toEqual(['Id', 'Medida', 'Medida (C)', 'D']))
  it('a row whose element has “total” in its name is an element', () => { const own = indexModels([{ d: 'v', elements: [el(1, 'IFCWALL', 'Total Station', null)] }]); expect(joinWith(csv('N;x\nTotal Station;1\n'), { head: 1, column: 0, by: 'name' }, own)).toMatchObject({ matched: 1, rows: 1, apart: [] }) })
  it('the same element in two models is one', () => { const two = indexModels([{ d: 'a', elements: model() }, { d: 's', elements: model().slice(0, 10) }]); expect(joined(sheet, two).j).toMatchObject({ matched: 212, several: [], without: { of: 240 } }) })
  it('the number that Revit puts at the end of a name is its mark, when there is no other', () => { const own = indexModels([{ d: 'v', elements: [el(1, 'IFCWALL', 'Basic Wall:Generic - 200mm:345678', null)] }]); expect(propose(csv('Id;L\n345678;3\n'), own).best).toMatchObject({ by: 'tag', hit: 1 }) })
})

describe('text with commas, semicolons and tabs', () => {
  it('of a Spanish Excel: Windows-1252, “;” and decimal commas as they are written', () => {
    const s = csv(latin('Código;Descripción;Ancho;€\r\n500001;"Puerta ""A"";\r\nroble";0,70;12,5 €\r\n500002;Balcón nº 2;0,80;\r\n'))
    expect(s.rows).toEqual([['Código', 'Descripción', 'Ancho', '€'], ['500001', 'Puerta "A";\r\nroble', '0,70', '12,5 €'], ['500002', 'Balcón nº 2', '0,80', '']]); expect(propose(s, ix).best).toMatchObject({ name: 'Código', by: 'tag', hit: 2 })
  })
  it('UTF-8 with its mark, UTF-16 both ways and without a mark', () => {
    const t = 'Año\tPlanta\n2026\tSótano\n', w = (le: boolean, bom: boolean): Uint8Array => { const s = (bom ? '\uFEFF' : '') + t, b = new DataView(new ArrayBuffer(s.length * 2)); [...s].forEach((c, i) => b.setUint16(i * 2, c.charCodeAt(0), le)); return new Uint8Array(b.buffer) }
    for (const b of [new TextEncoder().encode(`\uFEFF${t}`), new TextEncoder().encode(t), w(true, true), w(false, true), w(true, false)]) expect(csv(b, 'a.txt').rows).toEqual([['Año', 'Planta'], ['2026', 'Sótano']])
  })
  it('commas inside the values do not cut the columns, and “sep=” is an order for Excel', () => {
    expect(csv('a;b;c\n1,5;2,5;3,5\n2,5;1,5;0,5\n').rows[1]).toEqual(['1,5', '2,5', '3,5']); expect(csv('sep=;\na;b\n1;2\n').rows).toEqual([['a', 'b'], ['1', '2']]); expect(csv('a,b\n"x;y",2\n"z;w",3\n').rows[1]).toEqual(['x;y', '2'])
  })
  it('inches and a quote that nobody closed do not swallow the rest', () => { expect(csv('a;b\n2" tubo;1\n3" tubo;2\n').rows).toHaveLength(3); expect(csv('a;b\n"abierta;1\nx;2\ny;3\n').rows).toHaveLength(4) })
})

describe('what is not read is said', () => {
  it('more rows than the most, and how many there are', () => { const n = 100_050, s = csv(`Id;x\n${Array.from({ length: n }, (_, i) => `${i};1`).join('\n')}\n`); expect(s.rows.length).toBe(100_000); expect(s.total).toBe(n + 1) })
  it('hidden sheets, macros, and files that are something else', async () => {
    const t = readTable(await book([{ name: 'A', lines: [['a', 'b'], [1, 2]] }, { name: 'Listas', lines: [['x']], hidden: true }]), 'a.xlsx'); expect(t.sheets.map((s) => s.name)).toEqual(['A']); expect(t.hidden).toEqual(['Listas']); expect(t.macros).toBe(false)
    const m = readTable(zipSync({ ...unzipSync(await mediciones()), 'xl/vbaProject.bin': strToU8('Sub Auto_Open()') }), 'a.xlsm'); expect(m.macros).toBe(true); expect(m.sheets[0].total).toBe(235)
    const why = (b: Uint8Array, n: string): string => { try { readTable(b, n); return 'read' } catch (e) { return e instanceof NotTable ? e.why : String(e) } }
    expect(why(Uint8Array.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]), 'a.xls')).toBe('old'); expect(why(Uint8Array.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]), 'a.xlsx')).toBe('locked'); expect(why(zipSync({ 'a.txt': strToU8('a') }), 'a.xlsx')).toBe('other'); expect(why(strToU8('PK\u0003\u0004roto'), 'a.xlsx')).toBe('broken'); expect(why(strToU8('<html><table>'), 'a.xls')).toBe('other')
  })
  it('an error of Excel is shown as Excel shows it, and a formula is never worked out', async () => {
    const cell = (f: string, v: string, t = ''): string => `<c r="A1"${t}><f>${f}</f>${v}</c>`, of = async (c: string): Promise<Sheet> => { const z = unzipSync(await book([{ name: 'A', lines: [['a']] }])); z['xl/worksheets/sheet1.xml'] = strToU8(`<worksheet><sheetData><row r="1">${c}</row></sheetData></worksheet>`); return readTable(zipSync(z), 'a.xlsx').sheets[0] }
    expect((await of(cell('1/0', '<v>#DIV/0!</v>', ' t="e"'))).rows[0]).toEqual(['#DIV/0!']); const no = await of(cell('1+1', '<v></v>')); expect(no.rows[0]).toEqual(['']); expect(no.unsaved).toEqual([[0, 0]]); expect((await of(cell('IF(1,&quot;&quot;)', '<v></v>', ' t="str"'))).unsaved).toEqual([])
    // As Excel writes it: found with the books of others, where 16 260 empty texts passed for not saved.
    expect((await of(cell('""', '<v/>', ' t="str"'))).unsaved).toEqual([])
  })
})

describe('between two versions of the table', () => {
  const side = async (rows: Line[], head: Line = HEAD): Promise<Sheet> => readTable(await book([{ name: 'Puertas', lines: doorLines(rows, head) }]), 'm.xlsx').sheets[0]
  it('says the rows that came, the ones that went and the cells that changed, whatever their order', async () => {
    const was = doors(), now = doors().map((l) => [...l])
    now[10][4] = 1.1; now[20][2] = 'Puerta cortafuegos'; now[20][4] = 1.2; now[30][3] = 'Planta 9'; now[6][6] = { formula: 'E10*300', result: 270 }
    const gone = now.splice(40, 1)[0]; now.push([guidOf(236), 500236, 'Puerta 80', 'Planta 2', 0.8, null, 240], [guidOf(237), 500237, 'Puerta 90', 'Planta 2', 0.9, null, 270]); now.reverse()
    const c = changesOf({ sheet: await side(was), head: 3, column: 0, by: 'guid' }, { sheet: await side(now), head: 3, column: 0, by: 'guid' })
    expect(c.added.map((x) => x.key).sort()).toEqual([guidOf(236), guidOf(237)].sort()); expect(c.gone).toEqual([{ key: gone[0], row: 44 }])
    // Row 20 is one of the lost ones, of the door 5020: Puerta 100, 1 m.
    const of = (i: number) => c.changed.find((x) => x.key === was[i][0])!.cells
    expect(c.changed).toHaveLength(4); expect(of(10)).toEqual([{ column: 'Ancho (m)', before: '0.9', after: '1.1' }]); expect(of(20)).toEqual([{ column: 'Descripción', before: 'Puerta 100', after: 'Puerta cortafuegos' }, { column: 'Ancho (m)', before: '1', after: '1.2' }]); expect(of(30)).toEqual([{ column: 'Planta', before: 'Planta 1', after: 'Planta 9' }]); expect(of(6)).toEqual([{ column: 'Importe', before: null, after: '270' }])
    expect(c.unclear).toEqual([]); expect(c.columns).toEqual({ added: [], gone: [] })
  })
  it('a key said several times is not guessed, and it is quiet when its rows are the same ones', async () => {
    const now = doors().map((l) => [...l]); now[50][4] = 9
    const c = changesOf({ sheet: await side(doors()), head: 3, column: 0, by: 'guid' }, { sheet: await side(now), head: 3, column: 0, by: 'guid' })
    expect(c.changed).toEqual([]); expect(c.unclear).toEqual([{ key: doors()[49][0], before: [53, 54], after: [53, 54] }])
  })
  it('a column that came or went is said once, and 2.50 is 2,5 but 007 is not 7', () => {
    const c = changesOf({ sheet: csv('Id;L;Cod;Viejo\na;2.50;007;1\nb;3;x;1\n'), head: 1, column: 0, by: 'name' }, { sheet: csv('Id;L;Cod;Nuevo\na;2,5;7;1\nb;3;x;1\n'), head: 1, column: 0, by: 'name' })
    expect(c.columns).toEqual({ added: ['Nuevo'], gone: ['Viejo'] }); expect(c.changed).toEqual([{ key: 'a', row: 2, was: 2, cells: [{ column: 'Cod', before: '007', after: '7' }] }])
  })
  it('the long and the short form of one GUID are one key', () => expect(changesOf({ sheet: csv(`Id;x\n${longOf(guidOf(1))};1\n`), head: 1, column: 0, by: 'guid' }, { sheet: csv(`Id;x\n${guidOf(1)};2\n`), head: 1, column: 0, by: 'guid' })).toMatchObject({ added: [], gone: [], changed: [{ cells: [{ before: '1', after: '2' }] }] }))
})
