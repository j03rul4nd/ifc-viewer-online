// ─── The column that names the elements ───────────────────────────────────────
// By what it has inside against the model, never by its heading: every column is
// looked at with every way of naming an element. The one that names more
// different things wins, so the wall of each door never passes for the door.

import { dataRows } from './data-rows'
import { headOf, namesOf } from './head'
import { find, type ModelIndex } from './model-index'
import type { By, Sheet } from './types'

export interface Fit {
  column: number
  name: string
  by: By
  /** Rows that are in the model, and how many different keys they say. */
  hit: number
  distinct: number
}
export interface Proposal {
  head: number
  /** Null: no column names anything of the model. */
  best: Fit | null
  /** Another one that fits as well and says other elements: nobody can choose between them but a person. */
  tie: Fit | null
  /** Less than half of the rows are found. */
  little: boolean
  /** All the ones that find something, the best first. */
  fits: Fit[]
}

const WAYS: readonly By[] = ['guid', 'tag', 'name', 'zone', 'storey']
const isPlace = (b: By): boolean => b === 'storey' || b === 'zone'
/** Two that name nearly as many: then the surest way counts. */
const NEAR = 0.9
type Hits = Map<string, readonly number[]>

export function propose(sheet: Sheet, ix: ModelIndex, said?: number): Proposal {
  const guess = said ?? headOf(sheet.rows), first = look(sheet, ix, guess)
  // What is taken for a heading is an element of the model too: the table has none.
  if (said === undefined && guess && first.best && !sheet.rows.slice(0, guess - 1).some((r) => r.some((c) => c.trim())) && find(ix, first.best.by, sheet.rows[guess - 1][first.best.column] ?? '').length) return look(sheet, ix, 0)
  return first
}

function look(sheet: Sheet, ix: ModelIndex, head: number): Proposal {
  const names = namesOf(sheet, head), fits: Fit[] = [], hits = new Map<Fit, Hits>()
  for (let c = 0; c < sheet.wide; c++) {
    const times = new Map<string, number>()
    for (let i = head; i < sheet.rows.length; i++) { const v = sheet.rows[i][c]; if (v) times.set(v, (times.get(v) ?? 0) + 1) }
    for (const by of WAYS) {
      if (!ix.of[by].exact.size) continue
      const got: Hits = new Map(), keys = new Set<string>(); let hit = 0
      for (const [v, n] of times) { const l = find(ix, by, v); if (l.length) { got.set(v, l); keys.add(l.length === 1 ? `#${l[0]}` : l.join()); hit += n } }
      if (hit) { const f: Fit = { column: c, name: names[c], by, hit, distinct: keys.size }; fits.push(f); hits.set(f, got) }
    }
  }
  if (!fits.length) return { head, best: null, tie: null, little: false, fits }
  const most = Math.max(...fits.map((f) => f.distinct)), near = (f: Fit): boolean => f.distinct >= most * NEAR
  fits.sort((a, b) => Number(near(b)) - Number(near(a)) || (near(a) ? WAYS.indexOf(a.by) - WAYS.indexOf(b.by) || b.distinct - a.distinct : b.distinct - a.distinct) || b.hit - a.hit || a.column - b.column)
  const best = fits[0], tie = fits.find((f) => f !== best && near(f) && (best.by === 'guid' ? f.by === 'guid' : isPlace(f.by) === isPlace(best.by)) && !agree(sheet, head, best, hits.get(best)!, f, hits.get(f)!)) ?? null
  return { head, best, tie, little: best.hit < dataRows(sheet, head, best.column, (v) => find(ix, best.by, v).length > 0).rows.length / 2, fits }
}

/** In every row where both find something, they find one in common. */
function agree(sheet: Sheet, head: number, a: Fit, inA: Hits, b: Fit, inB: Hits): boolean {
  for (let i = head; i < sheet.rows.length; i++) {
    const x = inA.get(sheet.rows[i][a.column] ?? ''), y = inB.get(sheet.rows[i][b.column] ?? '')
    if (x && y && !x.some((n) => y.includes(n))) return false
  }
  return true
}
