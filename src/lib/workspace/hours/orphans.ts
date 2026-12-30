// A project that is deleted does not take the hours of the people with it: they
// worked them, and the week and the month go on being what they were. They go
// where the hours of no project are, as they were written, with their dates and
// who wrote them. If a copy brings the project back, they are the same bookings
// and not others (`bookingsOf`).

import { placesOf, rowsIn, tellRows, type Kind, type Line, type Row } from '../../evidence/rows'
import { NO_PROJECT } from '../work/extra'
import { bookingsOf, cellOf, hoursRow, OF_PROJECT, type HoursSaid } from './book'

/** Of the people and of their tasks, that stay. The rest was of the project. */
const STAY: ReadonlySet<Kind> = new Set<Kind>(['hours', 'firm', 'room', 'work'])

/** Hours booked in it that count now. */
export async function hoursIn(projectId: string): Promise<number> { return bookingsOf((await placesOf(projectId)).rows).reduce((n, b) => n + b.hours, 0) }

/** Before its rows are dropped. False: nothing was moved, and then they may not be dropped. */
export async function keepWork(projectId: string, name: string, by: string): Promise<boolean> {
  const [its, none] = await Promise.all([placesOf(projectId), placesOf(NO_PROJECT)]); if (!its.ok || !none.ok) return false
  const rows = its.rows.filter((r) => STAY.has(r.kind)).map((r): Row => (r.kind === 'hours' ? { ...r, said: (r as Row<'hours'>).said.map((l) => named(l, projectId, name)) } as Row : r))
  if (!rows.length) return true
  // The same thing of the same day in both places: one after the other only the last would count, and both were worked.
  const had = new Map(bookingsOf(none.rows).map((b) => [`${hoursRow(b.who, b.day)}|${cellOf(b.day, b.thing)}`, b.hours]))
  const both = bookingsOf(rows.map((r) => ({ ...r, projectId: NO_PROJECT }))).flatMap((b) => { const n = had.get(`${hoursRow(b.who, b.day)}|${cellOf(b.day, b.thing)}`); return n ? [{ id: hoursRow(b.who, b.day), kind: 'hours' as const, set: { who: b.who, cells: { [cellOf(b.day, b.thing)]: { h: n + b.hours } } } }] : [] })
  if (!(await rowsIn(NO_PROJECT, rows))) return false
  return !both.length || (await tellRows(NO_PROJECT, by, 'person', both)) !== null
}
/** What was of the project, without a task, says which project it was. */
function named(l: Line<HoursSaid>, projectId: string, name: string): Line<HoursSaid> {
  if (!l.set.cells || typeof l.set.cells !== 'object') return l
  return { ...l, set: { ...l.set, cells: Object.fromEntries(Object.entries(l.set.cells).map(([k, c]) => (k.length === 11 && k[10] === '|' ? [`${k}${OF_PROJECT}${projectId}`, { ...c, title: name }] : [k, c]))) } }
}
