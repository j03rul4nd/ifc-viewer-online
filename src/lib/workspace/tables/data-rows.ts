// Which rows are of an element, and which ones only add up, say again the
// headings or name a chapter. These are not counted, and it is said which.

import type { Sheet } from './types'

export interface Apart { /** From 1, as in the file. */ row: number; why: 'total' | 'heading' | 'title' }
const TOTAL = /^(?:(?:sub[\s-]?|gran\s|grand\s|gesamt)?tot(?:al(?:e|i|es|en)?|aal|aux)|(?:zwischen|gesamt)?summe|gesamt|insgesamt|suma|sumatorio|somme|somma|soma|sum)(?![\p{L}\p{N}])|^(?:合計|小計|総計|合计|小计|总计|總計|รวม)/iu
const NUMBER = /^[-+]?[$€£]?\s?\d[\d.,\s]*[%€$£]?$/
const same = (a: readonly string[], b: readonly string[]): boolean => { for (let i = 0; i < Math.max(a.length, b.length); i++) if ((a[i] ?? '').trim() !== (b[i] ?? '').trim()) return false; return true }

/** `known`: what is written in the key is in the model. That one is never a total, whatever it is called. */
export function dataRows(sheet: Sheet, head: number, column: number, known: (cell: string) => boolean = () => false): { rows: number[]; apart: Apart[] } {
  const rows: number[] = [], apart: Apart[] = [], titles = head ? sheet.rows[head - 1] : null, lost = new Set(sheet.unsaved.map(([r, c]) => (c === column ? r : -1)))
  let last = -1
  for (let i = head; i < sheet.rows.length; i++) {
    const r = sheet.rows[i], key = (r[column] ?? '').trim()
    let first = -1, n = 0; for (let c = 0; c < r.length; c++) if (r[c] && r[c].trim()) { if (first < 0) first = c; n++ }
    if (!n && !lost.has(i)) continue
    last = i
    if (key && known(key)) { rows.push(i); continue }
    if (titles && same(titles, r)) apart.push({ row: i + 1, why: 'heading' })
    else if (n && (!key || first === column) && TOTAL.test(r[first].trim())) apart.push({ row: i + 1, why: 'total' })
    else if (!key && n === 1 && sheet.wide > 2 && !lost.has(i)) apart.push({ row: i + 1, why: 'title' })
    else rows.push(i)
  }
  // The sum of the last row, with no word at its side.
  const end = rows[rows.length - 1], r = end === undefined ? null : sheet.rows[end]
  if (r && end === last && rows.length > 1 && !lost.has(end) && !(r[column] ?? '').trim() && r.every((c) => !c.trim() || NUMBER.test(c.trim()))) { rows.pop(); apart.push({ row: end + 1, why: 'total' }) }
  return { rows, apart }
}
