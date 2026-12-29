import { describe, expect, it } from 'vitest'
import { AnnexError, csvRows, openAnnex, pageRows, specOfFound, type PdfPiece } from './open-annex'
import { xlsxText } from './xlsx-text'

const HEAD = ['IFC entity', 'Property set', 'Property', 'Allowed values']
const ROWS = [HEAD, ['IfcDoor', 'Pset_DoorCommon', 'FireRating', ''], ['', 'Pset_DoorCommon', 'IsExternal', '']]

async function workbook(): Promise<ArrayBuffer> {
  const { default: Excel } = await import('exceljs')
  const b = new Excel.Workbook(), s = b.addWorksheet('Doors')
  ROWS.forEach((r) => s.addRow(r)); s.mergeCells('A2:A3'); s.getCell('F9').value = { richText: [{ text: 'A &' }, { text: ' B' }] }; s.getCell('G9').value = { formula: '1+1', result: 2 }
  b.addWorksheet('Old', { state: 'hidden' }).addRow(['IfcWall', 'Pset_WallCommon', 'FireRating'])
  return await b.xlsx.writeBuffer() as ArrayBuffer
}

describe('the document of a client', () => {
  it('reads an Excel: a merged cell once, hidden sheets not at all', async () => {
    const sheets = xlsxText(new Uint8Array(await workbook()))
    expect(sheets.map((s) => s.name)).toEqual(['Doors']); expect(sheets[0].rows[2][0]).toBe(''); expect(sheets[0].rows[8]).toEqual(['', '', '', '', '', 'A & B', '2'])
    const a = await openAnnex(new File([await workbook()], 'Annex 5.xlsx'))
    expect(a.title).toBe('Annex 5'); expect(a.found.map((f) => [f.spec.name, f.from?.row])).toEqual([['IfcDoor · Pset_DoorCommon.FireRating', 2], ['IfcDoor · Pset_DoorCommon.IsExternal', 3]])
  })
  it('reads a CSV of Excel in Spanish, with quotes and lines inside a cell', async () => {
    expect(csvRows('a;"b;1";"dos\nlineas ""x"""\nc;d;e')).toEqual([['a', 'b;1', 'dos\nlineas "x"'], ['c', 'd', 'e']])
    const a = await openAnnex(new File([ROWS.map((r) => r.join(';')).join('\n')], 'x.csv'))
    expect(a.found).toHaveLength(2)
  })
  it('puts the pieces of a PDF page back in their columns', () => {
    const p = (text: string, x: number, y: number): PdfPiece => ({ text, x, y, w: text.length * 5, h: 10 })
    expect(pageRows([p('IfcDoor', 50, 700), p('Pset_', 150, 700.4), p('DoorCommon', 175, 700), p('FireRating', 300, 700), p('IsExternal', 300, 680)]))
      .toEqual([['IfcDoor', 'Pset_DoorCommon', 'FireRating'], ['', '', 'IsExternal']])
  })
  it('says what is wrong with a file', async () => {
    const code = async (f: File): Promise<string> => { try { await openAnnex(f); return 'ok' } catch (e) { return e instanceof AnnexError ? e.code : String(e) } }
    expect(await code(new File(['x'], 'x.dwg'))).toBe('type'); expect(await code(new File(['<a/>'], 'x.ids'))).toBe('broken')
    expect(await code(new File(['hello'], 'x.csv'))).toBe('nothing'); expect(await code(new File(['zz'], 'x.xlsx'))).toBe('broken')
  })
  it('never fails a model for not having that element', () => {
    expect(specOfFound({ entity: 'IfcRamp', attribute: 'Name', from: { sheet: 's', row: 1 } }).cardinality).toBe('optional')
  })
})

describe('the table of the client\'s own sets', () => {
  const csv = (rows: string[]): Promise<Awaited<ReturnType<typeof openAnnex>>> => openAnnex(new File([rows.join('\n')], 'x.csv'))
  const table = ['02_UV_MEDICIONES', '02_01_CAPITULO;Ifctext;VALOR;Capítulo del presupuesto', ';;;de la unidad de obra', '02_04_MEDICION;Ifctext;VALOR;Valor de la medición', '04_UV_MANT', '04_01_CAMPO 01;Ifctext;VALOR;Campos preparados', '04_02_CAMPO 02;Ifctext;VALOR;Campos preparados']
  it('is not read again as sentences, and what comes after it is', async () => {
    const a = await csv([...table, ';Todos los modelos deberán estar geo\u2010', ';referenciados en el sistema de coordenadas ETRS89'])
    expect(a.sets.map((x) => [x.name, x.properties.length])).toEqual([['02_UV_MEDICIONES', 2]])
    expect(a.said.some((m) => m.topic === 'quantities' || m.topic === 'budget')).toBe(false)
    expect(a.said.find((m) => m.topic === 'position')?.level).toBe('asked')
    const b = await csv(['Se definirá el origen de coordenadas del modelo', ...Array.from({ length: 12 }, () => 'Texto que no habla de nada de esto en particular.'), 'Sistema de coordenadas: ETRS89. Todos los modelos deberán estar geo\u2010', 'referenciados.'])
    const q = b.said.find((m) => m.topic === 'position')!.quotes[0]
    expect([q.level, /ETRS89/.test(q.before)]).toEqual(['asked', true])
  })
  it('a set whose fields are only numbered is said, not asked for', async () => {
    expect((await csv([...table, 'Los modelos deberán entregarse en IFC 2x3'])).unnamed).toEqual([{ name: '04_UV_MANT', n: 2, page: 1 }])
  })
})
