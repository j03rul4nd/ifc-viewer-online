// ─── The list of a week ───────────────────────────────────────────────────────
// What begins and what ends in it, for who has to order it or be there. Pure.

import { cellOf, sepOf } from '../end/table'
import { isoOf, type Day } from './days'
import { OPEN_END, type Build } from './pieces'
import { between } from './state'
import type { BuildFile } from './types'

export interface ListWords { head: [piece: string, kind: string, place: string, begins: string, ends: string, task: string, by: string]; kind: (cls: string) => string; name: (thing: number) => string; /** Who says these days: it goes in each row, that is read far from here. */ by: string; /** Only an order: the names of its steps. */ names?: readonly string[] }
export function listOf(f: BuildFile, b: Build, from: Day, to: Day, w: ListWords, lang: string): { csv: string; rows: number } {
  const x = between(b, from, to), l = [...new Set([...x.begins, ...x.ends, ...x.down])], sep = sepOf(lang), day = (d: Day): string => (d < 0 || d >= OPEN_END ? '' : w.names ? w.names[d] ?? '' : isoOf(d))
  const rows = l.map((i) => b.pieces[i]).sort((p, q) => (p.b0 >= 0 ? p.b0 : p.d0) - (q.b0 >= 0 ? q.b0 : q.d0)).map((p) => {
    const t = f.things[p.t], up = p.b0 >= 0
    return [w.name(p.t), w.kind(t.c), t.at, day(up ? p.b0 : p.d0), day(up ? p.b1 : p.d1), p.tasks.map((k) => f.tasks[k].n || f.tasks[k].code).filter(Boolean).join(' / '), w.by, t.g]
  })
  return { csv: `\uFEFF${[[...w.head, 'GlobalId'], ...rows].map((r) => r.map((c) => cellOf(c)).join(sep)).join('\r\n')}\r\n`, rows: rows.length }
}
