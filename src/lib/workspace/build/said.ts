// ─── Where the days of a model come from ──────────────────────────────────────
// What a person chose for a discipline of a project: the tasks of the file, one of
// its properties, or a table. It is a row of the project, so it goes with it in
// the copies, and it holds for the next version too: a table is kept by GlobalId.

import type { Row } from '../../evidence/rows'
import { valueOf } from '../../evidence/rows'
import type { Day } from './days'
import { buildOfDays, buildOfPhases, buildOfSpans } from './given'
import { piecesOf, type Build } from './pieces'
import type { Order } from './say-day'
import type { BuildFile, Clue, Span } from './types'
import { waysOf } from './ways'

export type TableRow = [g: string, start: Day | null, end: Day | null]
export interface DaysSaid {
  stream: string
  from: 'file' | 'property' | 'table'
  /** Of the file: which of its schedules, planned or real (./ways). */
  way: string
  /** Of a property: which one, and the order of its phases or how its days are written. */
  set: string; name: string; order: string[]; days: Order
  /** Of a table: its name, its rows, and the ones that named nothing of the model. */
  file: string; rows: TableRow[]; lost: number
}
export interface Shown {
  build: Build
  /** Only an order: the names of its steps. */
  names?: string[]
  from: DaysSaid['from']
  /** What really happened, and not what was planned. */
  real?: true
  /** Several models, and not all of them say their days in the same way (./join). */
  mixed?: true
  /** Of the file: its way (./ways). */
  way?: string
  /** The table or the property. */
  label: string
  /** Pieces of the table that this version does not have. */
  away: number
}

export const daysId = (stream: string): string => `days:${stream}`
export function saidOf(rows: readonly Row[], stream: string): Partial<DaysSaid> | null {
  const r = rows.find((x) => (x.kind as string) === 'days' && x.id === daysId(stream)); return r ? valueOf(r as unknown as Row<'days'>) : null
}
export const clueOf = (f: BuildFile, s: Pick<DaysSaid, 'set' | 'name'>): Clue | null => f.clues.find((c) => c.set === s.set && c.name === s.name) ?? null

/** Null: none of its days are known. `ask`: it has several schedules that speak of the same, and nobody has said which one. */
export function shownOf(f: BuildFile, said: Partial<DaysSaid> | null): Shown | 'ask' | null {
  if (said?.from === 'table' && Array.isArray(said.rows)) {
    const at = new Map(f.things.map((t, i) => [t.g, i])), spans = new Map<number, Span>(); let away = 0
    for (const [g, s, e] of said.rows) { const t = at.get(g); if (t === undefined) away++; else spans.set(t, { s, e }) }
    const build = buildOfSpans(f, spans); if (build.pieces.length) return { build, from: 'table', label: said.file ?? '', away }
  }
  if (said?.from === 'property' && said.name) {
    const c = clueOf(f, { set: said.set ?? '', name: said.name })
    if (c) {
      if (c.what === 'day') { const build = buildOfDays(f, c, said.days ?? 'dmy'); if (build.pieces.length) return { build, from: 'property', label: c.name, away: 0 } }
      else { const order = (said.order ?? []).flatMap((v) => { const i = c.values.indexOf(v); return i < 0 ? [] : [i] }), build = buildOfPhases(f, c, order); if (build.pieces.length) return { build, names: order.map((i) => c.values[i]), from: 'property', label: c.name, away: 0 } }
    }
  }
  const { ways, first, ask } = waysOf(f); if (!ways.length) return null
  const w = ways.find((x) => x.key === said?.way) ?? ways.find((x) => x.key === first)
  if (!w) return ask ? 'ask' : null
  const build = piecesOf(f, { which: w.which, schedule: w.schedule })
  return build.pieces.length ? { build, from: 'file', way: w.key, ...(w.which === 'real' ? { real: true as const } : {}), label: w.name, away: 0 } : null
}
