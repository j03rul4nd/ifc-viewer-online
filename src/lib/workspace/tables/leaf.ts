// A table read whole, a piece at a time: the screen has only the rows it shows,
// and a hundred thousand of them stay in the thread that opened them.

import { headOf } from './head'
import type { Table } from './types'

export interface LeafAsk { comma: boolean; file: { id: string; name: string }; do: 'book' | 'rows' | 'find'; sheet?: number; from?: number; to?: number; text?: string }
export interface LeafSheet { name: string; /** Rows with something, and the ones that were read. */ total: number; read: number; columns: number; wide: number; head: number; /** Letters of each column, of its longest usual value. */ widths: number[]; numbers: boolean[]; unsaved: number }
export interface Leaf { sheets?: LeafSheet[]; hidden?: string[]; more?: number; macros?: boolean; rows?: string[][]; hits?: Array<[row: number, column: number]>; n?: number }

/** Marked one by one up to here; past it, only counted. */
export const MOST_HITS = 5000
const NUMBER = /^[-+(]?[€$£]? ?[\d.,'\s]+ ?[%€$£)]?$/
/** One letter for each letter, so that a place in one is a place in the other. */
export const plain = (s: string): string => Array.from(s, (c) => c.normalize('NFD')[0].toLowerCase()[0] ?? c).join('')

export function leafOf(t: Table, a: LeafAsk): Leaf {
  const s = t.sheets[a.sheet ?? 0]
  if (a.do === 'rows') return { rows: s?.rows.slice(a.from ?? 0, a.to ?? 0) ?? [] }
  if (a.do === 'find') {
    const q = plain(a.text ?? '').trim(), hits: Array<[number, number]> = []; let n = 0; if (!q || !s) return { hits, n }
    s.rows.forEach((r, i) => r.forEach((c, j) => { if (c && plain(c).includes(q)) { n++; if (hits.length < MOST_HITS) hits.push([i, j]) } }))
    return { hits, n }
  }
  return { hidden: t.hidden, more: t.more, macros: t.macros, sheets: t.sheets.map((x) => {
    const widths: number[] = [], filled: number[] = [], number: number[] = [], step = Math.max(1, Math.floor(x.rows.length / 1500)), long: number[][] = [], head = headOf(x.rows)
    for (let i = 0; i < x.rows.length; i += i < 40 ? 1 : step) x.rows[i].forEach((c, j) => { const v = c.trim(); if (!v) return; (long[j] ??= []).push(v.length); if (i >= head) { filled[j] = (filled[j] ?? 0) + 1; if (NUMBER.test(v)) number[j] = (number[j] ?? 0) + 1 } })
    for (let j = 0; j < x.wide; j++) { const l = (long[j] ?? [3]).sort((p, q) => p - q); widths.push(Math.max(l[Math.floor(l.length * 0.96)] ?? 3, Math.min(18, x.rows[head - 1]?.[j]?.length ?? 0))) }
    return { name: x.name, total: x.total, read: x.rows.length, columns: x.columns, wide: x.wide, head, widths, numbers: widths.map((_, j) => !!filled[j] && (number[j] ?? 0) > filled[j] * 0.8), unsaved: x.unsaved.length }
  }) }
}
