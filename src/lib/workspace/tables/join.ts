// ─── Which rows are in the model ──────────────────────────────────────────────
// Worked out each time from one sentence (sheet, row of the headings, column, by
// what). Every count is exact, and what does not fit is listed.

import { dataRows, type Apart } from './data-rows'
import { keyOf, loose } from './keys'
import { find, type ModelIndex } from './model-index'
import type { Key, Sheet } from './types'

export interface Joined {
  /** Rows of data; the ones of `apart` are not in it. `rows` = `matched` + `missing.length`. */
  rows: number
  matched: number
  /** Not found, by their row in the file. With no key: '', and `unsaved` when it is a formula with no saved value. */
  missing: Array<{ row: number; key: string; unsaved?: true }>
  /** The same key in several rows. */
  repeated: Array<{ key: string; rows: number[] }>
  /** What it says is the name of several elements: the row is of all of them, and it does not say which one. */
  several: Array<{ key: string; rows: number[]; elements: number }>
  apart: Apart[]
  /** Of the classes that the table speaks of, the elements that no row names. `rest`: elements of other classes. */
  without: { n: number; of: number; byClass: Array<{ c: string; n: number; of: number }>; rest: number }
  /** The rows of each thing of the index, from 0. */
  rowsOf: Map<number, number[]>
}

export function joinWith(sheet: Sheet, key: Key, ix: ModelIndex): Joined {
  const { by, column } = key, memo = new Map<string, readonly number[]>()
  const at = (cell: string): readonly number[] => { let l = memo.get(cell); if (!l) { l = find(ix, by, cell); memo.set(cell, l) } return l }
  const { rows, apart } = dataRows(sheet, key.head, column, (c) => at(c).length > 0), blank = new Set(sheet.unsaved.flatMap(([r, c]) => (c === column ? [r] : [])))
  const out: Joined = { rows: rows.length, matched: 0, missing: [], repeated: [], several: [], apart, without: { n: 0, of: 0, byClass: [], rest: 0 }, rowsOf: new Map() }
  const said = new Map<string, { key: string; rows: number[]; elements: number }>()
  for (const i of rows) {
    const cell = (sheet.rows[i][column] ?? '').trim(), hit = cell ? at(cell) : []
    if (hit.length) out.matched++; else out.missing.push({ row: i + 1, key: cell, ...(blank.has(i) ? { unsaved: true as const } : {}) })
    if (!cell) continue
    const id = hit.length === 1 ? `#${hit[0]}` : by === 'guid' ? keyOf(by, cell) : `${hit.length ? '' : '?'}${loose(keyOf(by, cell))}`, s = said.get(id)
    if (s) s.rows.push(i + 1); else said.set(id, { key: cell, rows: [i + 1], elements: hit.length })
    for (const t of hit) { const l = out.rowsOf.get(t); if (l) l.push(i); else out.rowsOf.set(t, [i]) }
  }
  for (const s of said.values()) { if (s.rows.length > 1) out.repeated.push({ key: s.key, rows: s.rows }); if (s.elements > 1) out.several.push(s) }
  without(out, key, ix)
  return out
}

function without(out: Joined, { by }: Key, ix: ModelIndex): void {
  const with0 = new Map<string, number>(); for (const t of out.rowsOf.keys()) { const c = ix.things[t].c; with0.set(c, (with0.get(c) ?? 0) + 1) }
  const w = out.without, there = new Map(ix.count)
  // Storeys, rooms and holes are not in the count of what is built: they are counted when the table is of them.
  const others = [...with0.keys()].filter((c) => !there.has(c)); if (others.length) for (const t of ix.things) if (others.includes(t.c)) there.set(t.c, (there.get(t.c) ?? 0) + 1)
  for (const [c, n] of with0) { const of = there.get(c)!; w.byClass.push({ c, n: of - n, of }); w.n += of - n; w.of += of }
  w.byClass.sort((a, b) => b.of - a.of || (a.c < b.c ? -1 : 1))
  if (by !== 'storey' && by !== 'zone') for (const [c, n] of ix.count) if (!with0.has(c)) w.rest += n
}

/** The rows of one element: by its storey or its room, the ones of the place it is in. `shared`: of how many elements they are, when its name is not only its own. */
export function rowsFor(joined: Joined, { by }: Pick<Key, 'by'>, ix: ModelIndex, guid: string): { rows: number[]; shared: number } {
  const t = ix.at.get(guid); if (t === undefined) return { rows: [], shared: 0 }
  const own = joined.rowsOf.get(t); if (own) { const n = by === 'tag' || by === 'name' ? Math.max(1, ...own.map((r) => countAt(joined, r))) : 1; return { rows: own, shared: n > 1 ? n : 0 } }
  const place = by === 'storey' || by === 'zone' ? find(ix, by, ix.things[t].s) : []
  return { rows: [...new Set(place.flatMap((p) => joined.rowsOf.get(p) ?? []))].sort((a, b) => a - b), shared: 0 }
}
const countAt = (j: Joined, row: number): number => j.several.find((s) => s.rows.includes(row + 1))?.elements ?? 1
