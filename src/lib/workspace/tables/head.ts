// ─── Which row has the headings ───────────────────────────────────────────────
// Tables come with the name of the job above, a logo, the date. The headings are
// the first row that fills the columns with words over what is not.

import { shortGuid } from './keys'
import type { Sheet } from './types'

const LOOK = 25
const NUMBER = /^[-+(]?[$€£]?\s?\d[\d.,\s]*[%€$£)]?$/, YEAR = /^(19|20)\d\d$/, DAY = /^\d{1,4}[-/.]\d{1,2}[-/.]\d{1,4}( |$)/
/** What a heading is not: a quantity, a day, an identifier. A year may be one. */
const isValue = (s: string): boolean => (NUMBER.test(s) && !YEAR.test(s)) || DAY.test(s) || shortGuid(s) !== null
const columnsOf = (r: readonly string[]): number[] => r.flatMap((c, i) => (c.trim() ? [i] : []))

/** From 1; 0: its first row is of data already, or there is nothing. */
export function headOf(rows: readonly string[][]): number {
  const full: Array<{ row: number; cols: number[] }> = []
  for (let i = 0; i < rows.length && full.length < 200; i++) { const cols = columnsOf(rows[i]); if (cols.length) full.push({ row: i, cols }) }
  if (!full.length) return 0
  const sizes = full.slice(Math.floor(full.length / 4)).map((f) => f.cols.length).sort((a, b) => a - b), usual = sizes[sizes.length >> 1]
  let best = 0, most = -Infinity
  for (let k = 0; k < Math.min(LOOK, full.length); k++) {
    const { row, cols } = full[k], cells = rows[row], next = rows[row + 1] ?? [], words = cols.filter((c) => !isValue(cells[c].trim()))
    const over = words.filter((c) => next[c] && isValue(next[c].trim())).length, each = new Set(cols.map((c) => cells[c].trim().toLowerCase())).size === cols.length
    const score = 3 * Math.min(1, cols.length / usual) + (2 * words.length) / cols.length + (1.5 * over) / cols.length + (each ? 0.5 : 0) - (columnsOf(next).length ? 0 : 1.5) - 0.1 * k
    if (score > most + 1e-9) { most = score; best = k }
  }
  const { row, cols } = full[best], cells = rows[row]
  return cols.some((c) => shortGuid(cells[c].trim())) || cols.filter((c) => isValue(cells[c].trim())).length > cols.length / 2 ? 0 : row + 1
}

export const letterOf = (column: number): string => { let s = '', n = column + 1; while (n > 0) { s = String.fromCharCode(65 + ((n - 1) % 26)) + s; n = Math.floor((n - 1) / 26) } return s }
/** What each column is called. One with no heading goes by its letter, and one whose name is taken says its letter too: each name is of one. */
export function namesOf(sheet: Pick<Sheet, 'rows' | 'wide'>, head: number): string[] {
  const row = head ? sheet.rows[head - 1] ?? [] : [], used = new Set<string>()
  return Array.from({ length: sheet.wide }, (_, c) => {
    const said = (row[c] ?? '').trim().replace(/\s+/g, ' '); let name = said || letterOf(c)
    if (used.has(name)) name = `${name} (${letterOf(c)})`
    while (used.has(name)) name += '′'
    used.add(name); return name
  })
}
