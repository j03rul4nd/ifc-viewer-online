// A table that Excel opens in columns, with its numbers as numbers: in the
// countries that write 2,22 it also expects ";" between columns.

import { decimalSeparator } from '../measure/measure-math'
import { csvCell } from '../meeting/minutes'

export function tableForExcel(rows: ReadonlyArray<readonly string[]>, locale: string): Blob {
  return new Blob([excelText(rows, locale)], { type: 'text/csv;charset=utf-8' })
}
export function excelText(rows: ReadonlyArray<readonly string[]>, locale: string): string {
  const comma = decimalSeparator(locale) === ',', cell = (v: string): string => csvCell(comma && /^-?\d+\.\d+$/.test(v) ? v.replace('.', ',') : v)
  // A cell is only put in quotes for a "," when it is the one that cuts columns; quotes that are not needed do no harm.
  return `\uFEFF${rows.map((l) => l.map(cell).join(comma ? ';' : ',')).join('\r\n')}\r\n`
}
