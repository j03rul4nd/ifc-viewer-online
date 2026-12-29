// ─── Their steps, over ours ─────────────────────────────────────────────────
// A step says which of our four columns it is, so no number of the product
// changes: what is counted is the column, and the step is said beside it. A
// thing whose step is of another column is in the first of its own.

import { COLS, type Col, type Entry } from '../work/work-all'
import { cell, idsOf, oneLine, type Cells, type Changes } from './store'

export interface Step { id: string; name: string; of: Col }
/** A column of the board. Without `name`: it is ours, and it is called as always. */
export interface Lane { id: string; col: Col; name?: string }
export const MAX_STEPS = 12
const at = (projectId?: string): string => (projectId ? `p/${projectId}/step/` : 'step/')

function read(c: Cells, base: string): Step[] {
  return idsOf(c, base).flatMap((id): Array<Step & { n: number }> => {
    const name = oneLine(cell(c, `${base}${id}/name`)), of = cell<Col>(c, `${base}${id}/of`)
    return name && of && COLS.includes(of) && !cell(c, `${base}${id}/off`) ? [{ id, name, of, n: Number(cell(c, `${base}${id}/n`) ?? 0) }] : []
  }).sort((a, b) => a.n - b.n || (a.id < b.id ? -1 : 1)).slice(0, MAX_STEPS).map(({ n: _, ...s }) => s)
}
/** The ones that hold there: the project's if it has its own, and if not the company's. */
export function stepsOf(c: Cells, projectId?: string): { steps: Step[]; from: 'project' | 'company' | 'ours' } {
  if (projectId && cell(c, `p/${projectId}/steps`) === 'ours') return { steps: [], from: 'project' }
  const mine = projectId ? read(c, at(projectId)) : []; if (mine.length) return { steps: mine, from: 'project' }
  const l = read(c, at()); return { steps: l, from: l.length ? 'company' : 'ours' }
}
/** All the columns: theirs, and one of ours for whatever they gave no name to, so that nothing is out of sight. */
export function lanesOf(steps: readonly Step[]): Lane[] {
  const out: Lane[] = steps.map((s) => ({ id: s.id, col: s.of, name: s.name }))
  COLS.forEach((col, k) => {
    if (out.some((l) => l.col === col)) return
    const after = out.reduce((m, l, i) => (COLS.indexOf(l.col) < k ? i + 1 : m), 0)
    out.splice(after, 0, { id: col, col })
  })
  return out
}
export const OURS: Lane[] = lanesOf([])
/** Where it is. Never nowhere: a step that was taken away, or that is of another column, does not count. */
export const laneOf = (e: Pick<Entry, 'col' | 'step'>, lanes: readonly Lane[]): Lane => lanes.find((l) => l.id === e.step && l.col === e.col) ?? lanes.find((l) => l.col === e.col) ?? { id: e.col, col: e.col }
/** What has to be written so that it goes there. Null: it is there already. */
export function toLane(e: Pick<Entry, 'col' | 'step'>, to: Lane, lanes: readonly Lane[]): { col?: Col; step?: string } | null {
  if (laneOf(e, lanes).id === to.id) return null
  return { ...(to.col !== e.col ? { col: to.col } : {}), step: to.name ? to.id : '' }
}
/** The cells of a whole list, in its order. The ones that are not in it any more are put away, and not forgotten. */
export function saySteps(c: Cells, steps: readonly Step[], projectId?: string): Changes {
  const base = at(projectId), keep = new Set(steps.map((s) => s.id)), out: Changes = {}
  const set = (k: string, v: unknown): void => { if (JSON.stringify(cell(c, k) ?? null) !== JSON.stringify(v)) out[k] = v }
  steps.forEach((s, n) => { set(`${base}${s.id}/name`, oneLine(s.name)); set(`${base}${s.id}/of`, s.of); set(`${base}${s.id}/n`, n); set(`${base}${s.id}/off`, null) })
  for (const id of idsOf(c, base)) if (!keep.has(id) && cell(c, `${base}${id}/name`)) set(`${base}${id}/off`, true)
  return out
}
