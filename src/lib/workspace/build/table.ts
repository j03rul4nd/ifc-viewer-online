// ─── Days from a table ────────────────────────────────────────────────────────
// A column that names the pieces, one with the first day and one with the last.
// What is found and what is not is counted, and a day that can be read in two
// ways is asked. The reading of the table is the one of the documents (../tables).

import { find, indexModels, type ModelIndex } from '../tables/model-index'
import { dataRows } from '../tables/data-rows'
import { joinWith, rowsFor, type Joined } from '../tables/join'
import { loose, plain } from '../tables/keys'
import type { Key, Sheet } from '../tables/types'
import type { Day } from './days'
import { areDays, orderOf, sayDay, type Order } from './say-day'
import type { TableRow } from './said'
import type { BuildFile } from './types'

/** `shown`: how our screens call a piece. The file says "Family:Type:1234", and what somebody copies from a screen is only the type. */
export function indexOf(f: BuildFile, shown?: (name: string) => string): ModelIndex {
  const ix = all(f), l = ix.of.name.loose; if (!shown) return ix
  const at = new Map<string, number[]>(); for (const t of f.things) { const i = ix.at.get(t.g); if (i === undefined || !t.n || !ix.of.name.loose.get(loose(plain(t.n)))?.includes(i)) continue; for (const n of new Set([shown(t.n), t.n.replace(/\s*:\s*\d{4,}$/, '')])) { const k = loose(plain(n)); if (!k) continue; const o = at.get(k); if (o) o.push(i); else at.set(k, [i]) } }
  for (const [k, more] of at) l.set(k, [...new Set([...(l.get(k) ?? []), ...more])])
  return ix
}
const all = (f: BuildFile): ModelIndex => indexModels([{ d: 'here', elements: f.things.map((t) => ({ globalId: t.g, ifcClass: t.c, name: t.n, storey: t.at, attributes: { Name: t.n, Tag: t.tag } }) as unknown as Parameters<typeof indexModels>[0][number]['elements'][number]) }])

const START = /start|begin|inicio|inici|début|debut|beginn|anfang|inizio|início|desde|from|开始|開始|เริ่ม/i, END = /end|finish|final|fin\b|fi\b|ende|fine\b|fim|hasta|until|完成|结束|終了|สิ้นสุด|เสร็จ/i
export interface Columns { days: number[]; start: number; end: number }
/** The columns that have days, and which one looks like the first and the last. −1: none. */
export function dayColumns(sheet: Sheet, head: number, names: readonly string[]): Columns {
  const days: number[] = []
  for (let c = 0; c < sheet.wide; c++) { const l: string[] = []; for (let i = head; i < sheet.rows.length && l.length < 200; i++) { const v = sheet.rows[i][c]; if (v?.trim()) l.push(v) } if (areDays(l)) days.push(c) }
  const start = days.find((c) => START.test(names[c])) ?? days.find((c) => !END.test(names[c])) ?? days[0] ?? -1
  return { days, start, end: days.find((c) => c !== start && END.test(names[c])) ?? days.find((c) => c > start) ?? start }
}
const cells = function* (s: Sheet, head: number, l: readonly number[]): Generator<string> { for (let i = head; i < s.rows.length; i++) for (const c of l) yield s.rows[i][c] ?? '' }
export const orderIn = (s: Sheet, head: number, columns: readonly number[], otherwise: Order): { order: Order; sure: boolean } => orderOf(cells(s, head, columns), otherwise)

export interface Joining { rows: TableRow[]; /** Rows of data, and the ones that found their piece. */ of: number; found: number; missing: Array<{ row: number; key: string }>; /** They found it, and their day cannot be read. */ dayless: number[]; /** The end is before the beginning. */ backwards: number[]; /** Names of several pieces: the row is for all of them. */ several: Array<{ key: string; guids: string[] }> }

/** The column that says the floor of each row, when the rows that name a piece say one that the model has. −1: none. */
export function floorColumn(sheet: Sheet, key: Key, ix: ModelIndex): number {
  const floors = new Set(ix.things.map((t) => loose(t.s)).filter(Boolean)); let best = -1, most = 0
  for (let c = 0; c < sheet.wide; c++) { if (c === key.column) continue; let hit = 0, of = 0; for (let i = key.head; i < sheet.rows.length; i++) { const v = sheet.rows[i][c]?.trim(); if (!v || !sheet.rows[i][key.column]?.trim()) continue; of++; if (floors.has(loose(plain(v)))) hit++ } if (hit > most && hit > of / 2) { most = hit; best = c } }
  return best
}
/** A name that is of several pieces, with its floor beside it: the row is only for the ones of that floor. One whose floor has none of them has found nothing. */
function byFloor(j: Joined, sheet: Sheet, key: Key, ix: ModelIndex): void {
  if (key.by !== 'name') return
  const c = floorColumn(sheet, key, ix); if (c < 0) return
  const floors = new Set(ix.things.map((t) => loose(t.s))), had = new Set<number>(), left = new Set<number>()
  for (const [t, rows] of j.rowsOf) { const l = rows.filter((r) => { had.add(r); const v = loose(plain(sheet.rows[r][c] ?? '')); return !floors.has(v) || !v || v === loose(ix.things[t].s) }); if (l.length) { j.rowsOf.set(t, l); l.forEach((r) => left.add(r)) } else j.rowsOf.delete(t) }
  for (const r of had) if (!left.has(r)) { j.matched--; j.missing.push({ row: r + 1, key: `${(sheet.rows[r][key.column] ?? '').trim()} · ${(sheet.rows[r][c] ?? '').trim()}` }) }
  j.missing.sort((a, b) => a.row - b.row)
}

export function joinDays(f: BuildFile, ix: ModelIndex, sheet: Sheet, key: Key, start: number, end: number, order: Order): Joining {
  const j = joinWith(sheet, key, ix); byFloor(j, sheet, key, ix)
  const spans = new Map<number, [Day | null, Day | null]>(), dayless: number[] = [], backwards: number[] = []
  for (const i of dataRows(sheet, key.head, key.column, () => true).rows) {
    let s = sayDay(sheet.rows[i][start] ?? '', order), e = end === start ? s : sayDay(sheet.rows[i][end] ?? '', order)
    if (s === null && e === null) { dayless.push(i + 1); continue }
    if (s !== null && e !== null && e < s) { backwards.push(i + 1); [s, e] = [e, s] }
    spans.set(i, [s, e])
  }
  const lost = new Set(j.missing.map((m) => m.row)), rows: TableRow[] = []
  for (const t of f.things) {
    const l = rowsFor(j, key, ix, t.g).rows.flatMap((r) => { const s = spans.get(r); return s ? [s] : [] }); if (!l.length) continue
    // The same piece in several rows: from the first day to the last.
    const a = l.flatMap((x) => x[0] ?? []), b = l.flatMap((x) => x[1] ?? [])
    rows.push([t.g, a.length ? Math.min(...a) : null, b.length === l.length ? Math.max(...b) : null])
  }
  const named = new Set(j.rowsOf.keys()), several = key.by !== 'name' ? [] : j.several.flatMap((s) => { const guids = find(ix, key.by, s.key).filter((i) => named.has(i)).map((i) => ix.things[i].g).filter(Boolean); return guids.length > 1 ? [{ key: s.key, guids }] : [] })
  return { several, rows, of: j.rows, found: j.matched, missing: j.missing.map(({ row, key: k }) => ({ row, key: k })), dayless: dayless.filter((r) => !lost.has(r)), backwards: backwards.filter((r) => !lost.has(r)) }
}
