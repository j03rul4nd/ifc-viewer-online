// ─── What changed between two versions of a table ────────────────────────────
// Row by row, by the column that names the elements. The order does not matter.
// A key that is in several rows is not guessed: it is said that it is not known.

import { dataRows } from './data-rows'
import { namesOf } from './head'
import { keyOf, loose } from './keys'
import type { Key, Sheet } from './types'

export interface Side extends Key { sheet: Sheet }
export interface CellChange { column: string; /** Null: a formula whose value was not saved. */ before: string | null; after: string | null }
export interface Changes {
  added: Array<{ key: string; row: number }>
  gone: Array<{ key: string; row: number }>
  /** `row`: in the new one; `was`: in the old one. */
  changed: Array<{ key: string; row: number; was: number; cells: CellChange[] }>
  /** The same key in several rows, and they are not the same rows: which one is which is not known. */
  unclear: Array<{ key: string; before: number[]; after: number[] }>
  /** Rows with nothing in that column, that cannot be compared. */
  bare: { before: number; after: number }
  columns: { added: string[]; gone: string[] }
  /** One of the two was not read whole: nothing is said of what comes after. */
  cut: boolean
}

const NUMBER = /^-?(?:0|[1-9]\d*)(?:[.,]\d+)?$/
/** 2.50 is 2,5. 007 is not 7: that is a code. */
export const sameValue = (a: string, b: string): boolean => a === b || a.trim() === b.trim() || (NUMBER.test(a.trim()) && NUMBER.test(b.trim()) && Number(a.trim().replace(',', '.')) === Number(b.trim().replace(',', '.')))

export function changesOf(before: Side, after: Side): Changes {
  const twice = capitals([before, after]), a = rowsBy(before, twice), b = rowsBy(after, twice), out: Changes = { added: [], gone: [], changed: [], unclear: [], bare: { before: a.bare, after: b.bare }, columns: { added: [], gone: [] }, cut: [before, after].some((s) => s.sheet.total > s.sheet.rows.length) }
  const na = namesOf(before.sheet, before.head), nb = namesOf(after.sheet, after.head), used = (s: Side, c: number): boolean => s.sheet.rows.some((r, i) => i >= s.head - 1 && !!r[c]?.trim())
  // The column of the keys is the same one also with another heading.
  const pairs = na.flatMap((n, i): Array<[string, number, number]> => { if (i === before.column) return []; const j = nb.indexOf(n); return j >= 0 && j !== after.column ? [[n, i, j]] : [] })
  out.columns.gone = na.filter((n, i) => i !== before.column && !pairs.some((p) => p[1] === i) && used(before, i)); out.columns.added = nb.filter((n, j) => j !== after.column && !pairs.some((p) => p[2] === j) && used(after, j))
  const cells = (i: number, j: number): CellChange[] => pairs.flatMap(([column, x, y]) => { const v = a.cell(i, x), w = b.cell(j, y); return v === w || (v !== null && w !== null && sameValue(v, w)) ? [] : [{ column, before: v, after: w }] })
  for (const [k, was] of a.rows) {
    const now = b.rows.get(k)
    if (!now) { for (const i of was.at) out.gone.push({ key: was.key, row: i + 1 }); continue }
    if (was.at.length === 1 && now.at.length === 1) { const c = cells(was.at[0], now.at[0]); if (c.length) out.changed.push({ key: now.key, row: now.at[0] + 1, was: was.at[0] + 1, cells: c }); continue }
    const left = [...now.at], whole = was.at.length === left.length && was.at.every((i) => { const j = left.findIndex((x) => !cells(i, x).length); if (j < 0) return false; left.splice(j, 1); return true })
    if (!whole) out.unclear.push({ key: was.key, before: was.at.map((i) => i + 1), after: now.at.map((i) => i + 1) })
  }
  for (const [k, now] of b.rows) if (!a.rows.has(k)) for (const i of now.at) out.added.push({ key: now.key, row: i + 1 })
  out.added.sort((x, y) => x.row - y.row); out.gone.sort((x, y) => x.row - y.row); out.changed.sort((x, y) => x.row - y.row)
  return out
}

/** Keys that only differ in their capitals, when one table has both: they are two. */
function capitals(sides: readonly Side[]): Set<string> {
  const twice = new Set<string>()
  for (const { sheet, head, column, by } of sides) {
    if (by === 'guid') continue
    const seen = new Map<string, string>()
    for (let i = head; i < sheet.rows.length; i++) { const k = keyOf(by, sheet.rows[i][column] ?? ''), l = loose(k), had = seen.get(l); if (had === undefined) seen.set(l, k); else if (had !== k) twice.add(l) }
  }
  return twice
}
function rowsBy({ sheet, head, column, by }: Side, twice: ReadonlySet<string>): { rows: Map<string, { key: string; at: number[] }>; bare: number; cell: (row: number, c: number) => string | null } {
  const rows = new Map<string, { key: string; at: number[] }>(), none = new Set(sheet.unsaved.map(([r, c]) => `${r}|${c}`)); let bare = 0
  for (const i of dataRows(sheet, head, column).rows) {
    const key = (sheet.rows[i][column] ?? '').trim(); if (!key) { bare++; continue }
    const k = keyOf(by, key), id = by === 'guid' || twice.has(loose(k)) ? k : loose(k), r = rows.get(id)
    if (r) r.at.push(i); else rows.set(id, { key, at: [i] })
  }
  return { rows, bare, cell: (r, c) => (none.has(`${r}|${c}`) ? null : (sheet.rows[r][c] ?? '').trim()) }
}

/** With no model to ask: the column that both have, whose values are different in each row and more in common. */
export function bestKey(before: { sheet: Sheet; head: number }, after: { sheet: Sheet; head: number }): [Key, Key] | null {
  const na = namesOf(before.sheet, before.head), nb = namesOf(after.sheet, after.head)
  const values = (s: Sheet, head: number, c: number): string[] => dataRows(s, head, c).rows.flatMap((i) => { const v = (s.rows[i][c] ?? '').trim(); return v ? [keyOf('guid', v)] : [] })
  let best: [Key, Key] | null = null, most = 0
  na.forEach((n, i) => {
    const j = nb.indexOf(n); if (j < 0) return
    const a = values(before.sheet, before.head, i), b = values(after.sheet, after.head, j), sa = new Set(a), sb = new Set(b); if (!a.length || !b.length) return
    const each = (sa.size / a.length) * (sb.size / b.length), both = [...sb].filter((v) => sa.has(v)).length, score = each * both
    if (each > 0.8 && both > 0 && score > most) { most = score; const by = b.every((v) => v.length === 22) ? 'guid' : 'name'; best = [{ head: before.head, column: i, by }, { head: after.head, column: j, by }] }
  })
  return best
}
