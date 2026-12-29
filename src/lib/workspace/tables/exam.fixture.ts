// The exam of the tables: what is in them and what has to be said was written by
// hand here BEFORE there was anything that reads them. Only for the tests.

import ExcelJS from 'exceljs'
import type { SnapElement } from '../../compare/types'

const A = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_$'
/** A GlobalId of its own for each number. */
export const guidOf = (n: number): string => { let s = ''; for (let i = 0, k = n * 7919 + 13; i < 21; i++) { s += A[k % 64]; k = Math.floor(k / 64) || (n * 31 + i * 17 + 5) } return `1${s}` }
/** The same number in its long form, by another way than the one that is looked at: bit by bit. */
export function longOf(guid: string): string {
  const bits = [...guid].map((c, i) => A.indexOf(c).toString(2).padStart(i ? 6 : 2, '0')).join('')
  const hex = (bits.match(/.{4}/g) ?? []).map((b) => parseInt(b, 2).toString(16)).join('')
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-')
}
const STOREYS = ['Sótano', 'Planta baja', 'Planta 1', 'Planta 2']
export const el = (n: number, ifcClass: string, name: string, storey: string | null, tag: string | null = null): SnapElement => ({ expressId: n, ifcClass, globalId: guidOf(n), name, attributes: { Name: name, Tag: tag }, psets: {}, storey }) as unknown as SnapElement

/** 240 doors (1 to 240) with a tag each and four names for all of them, 20 walls (1001 to 1020), 4 storeys (2001 to 2004) and 3 rooms (3001 to 3003). */
export const model = (): SnapElement[] => [
  ...Array.from({ length: 240 }, (_, i) => el(i + 1, 'IFCDOOR', `Puerta ${70 + (i % 4) * 10}`, STOREYS[i % 4], String(500000 + i + 1))),
  ...Array.from({ length: 20 }, (_, i) => el(1001 + i, 'IFCWALL', `Muro ${i + 1}`, 'Planta baja', String(600001 + i))),
  ...STOREYS.map((s, i) => el(2001 + i, 'IFCBUILDINGSTOREY', s, 'Edificio')),
  ...['101', '102', '103'].map((s, i) => el(3001 + i, 'IFCSPACE', s, 'Planta 1')),
]

export type Line = Array<string | number | Date | null | { formula: string; result?: number }>
export const HEAD = ['GlobalId', 'Marca', 'Descripción', 'Planta', 'Ancho (m)', 'Fecha', 'Importe']
/** The rows (0 to 229) whose door is not in the model: 7, 20, 33… 228. Eighteen. */
export const LOST = Array.from({ length: 18 }, (_, k) => 7 + 13 * k)
/** Three rows say again the door of another one: 50 the one of 49, 100 the one of 99, 160 the one of 158. */
export const AGAIN: ReadonlyArray<readonly [row: number, of: number]> = [[50, 49], [100, 99], [160, 158]]
/** Row `i` is of the door i+1. */
export function doors(): Line[] {
  return Array.from({ length: 230 }, (_, i) => {
    const lost = LOST.includes(i), n = lost ? 5000 + i : (AGAIN.find(([r]) => r === i)?.[1] ?? i) + 1
    return [guidOf(n), lost ? 900000 + i : 500000 + n, `Puerta ${70 + ((n - 1) % 4) * 10}`, STOREYS[(n - 1) % 4], 0.7 + ((n - 1) % 4) / 10, new Date(Date.UTC(2026, 2, 1 + (i % 28))), i === 6 ? { formula: 'E10*300' } : { formula: `E${i + 4}*300`, result: 210 + ((n - 1) % 4) * 30 }]
  })
}
/** What has to be said of it, with the model above. */
export const TRUTH = {
  head: 3, rows: 230, matched: 212, missing: 18, repeated: 3, totals: 1,
  /** The first rows of the file that are not found: the headings are in row 3 and row 0 is the 4. */
  lostRows: [11, 24, 37], lostKey: guidOf(5007),
  /** 212 rows, three of them said twice: 209 doors. */
  doorsWithRow: 209, doorsWithout: 31, doors: 240,
  /** The cell G10: a formula that nobody saved the value of. */
  unsaved: [9, 6] as [number, number],
}

export async function book(sheets: ReadonlyArray<{ name: string; lines: Line[]; merge?: string[]; hidden?: boolean }>): Promise<Uint8Array> {
  const wb = new ExcelJS.Workbook()
  for (const s of sheets) {
    const ws = wb.addWorksheet(s.name, s.hidden ? { state: 'hidden' } : {})
    s.lines.forEach((l, r) => l.forEach((v, c) => { if (v !== null) { const cell = ws.getCell(r + 1, c + 1); cell.value = v as ExcelJS.CellValue; if (v instanceof Date) cell.numFmt = 'dd/mm/yyyy' } }))
    for (const m of s.merge ?? []) ws.mergeCells(m)
  }
  return new Uint8Array(await wb.xlsx.writeBuffer())
}
/** Two rows of title, the headings, 230 doors, an empty row and the total. */
export const doorLines = (rows: Line[] = doors(), head: Line = HEAD): Line[] => [['Mediciones de puertas'], ['Obra: Nave', null, 'Marzo 2026'], head, ...rows, [], [null, null, 'TOTAL', null, null, null, { formula: 'SUM(G4:G233)', result: 58650 }]]
export const mediciones = (): Promise<Uint8Array> => book([{ name: 'Puertas', lines: doorLines() }])

/** As the Excel of a Spanish computer saves it: Windows-1252, semicolons, decimal commas. */
export const latin = (text: string): Uint8Array => Uint8Array.from([...text].map((c) => (c === '€' ? 0x80 : c.charCodeAt(0))))
