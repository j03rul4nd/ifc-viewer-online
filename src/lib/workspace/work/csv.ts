// The task list as a spreadsheet: the rows shown, in the order shown, for a
// meeting or for someone who does not use the workspace.

import { cellOf } from '../end/table'
import type { WorkItem } from './model'
import { localDayOf } from '../../site/local-date'

export interface TaskColumns {
  head: string[]
  state: (i: WorkItem) => string
  priority: (i: WorkItem) => string
  person: (id: string) => string
  project: (id: string) => string
}

/** A table that Excel opens as it is: with its accents, and no cell of it is a formula. `sep`: ../end/table `sepOf`. */
export const sheetCsv = (rows: readonly string[][], sep = ','): string => `\uFEFF${rows.map((r) => r.map(cellOf).join(sep)).join('\r\n')}\r\n`

export function tasksCsv(items: WorkItem[], c: TaskColumns): string {
  const rows = items.map((i) => [
    String(i.n), i.title, c.state(i), c.priority(i), i.assignees.map(c.person).filter(Boolean).join('; '), i.due ?? '',
    i.projectId ? c.project(i.projectId) : '', i.labels.join(' '),
    i.checklist.length ? `${i.checklist.filter((x) => x.done).length}/${i.checklist.length}` : '', localDayOf(i.updated), i.body,
  ])
  return sheetCsv([c.head, ...rows])
}
