import { describe, expect, it } from 'vitest'
import { newRegister } from './register'
import { mapColumns, parseDelimited, recordsFromSheet, xlsxRows } from './sheet'

describe('requirements spreadsheet import', () => {
  it('finds columns by header in another language, under a title row', () => {
    const rows = parseDelimited('Requisitos BIM del pliego;;\nApartado;Requisito;Página;Responsable;Categoría\n4.3.1;Entregar modelos IFC4 federados;12;BIM Manager;Entrega\n4.3.2;"Puertas con ""FireRating""";13;;Datos\n;;;;\n')
    expect(mapColumns(rows)).toEqual({ header: 1, cols: { ref: 0, text: 1, page: 2, owner: 3, category: 4 } })
    const out = recordsFromSheet(newRegister('X'), rows, 'doc-1')!
    expect(out.added).toBe(2)
    expect(out.register.records[0]).toMatchObject({ id: 'R-001', ref: '4.3.1', owner: 'BIM Manager', category: 'delivery', origin: 'proposed', source: { doc: 'doc-1', page: 12 } })
    expect(out.register.records[1]).toMatchObject({ text: 'Puertas con "FireRating"', category: 'model_data' })
  })

  it('returns null when no column holds requirements', () => {
    expect(recordsFromSheet(newRegister('X'), [['a', 'b'], ['1', '2']])).toBeNull()
  })

  it('reads the first sheet of an xlsx', async () => {
    const { Workbook } = await import('exceljs')
    const wb = new Workbook(); const ws = wb.addWorksheet('Reqs')
    ws.addRow(['Clause', 'Requirement']); ws.addRow(['5.1', 'Run clash detection weekly'])
    const rows = await xlsxRows(new Uint8Array(await wb.xlsx.writeBuffer() as ArrayBuffer))
    expect(recordsFromSheet(newRegister('X'), rows)!.register.records[0]).toMatchObject({ ref: '5.1', text: 'Run clash detection weekly' })
  }, 20_000)
})
