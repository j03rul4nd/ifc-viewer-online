// The task list as a spreadsheet: the rows shown, in the order shown, for a
// meeting or for someone who does not use the workspace.

import { csvCell } from '../../meeting/minutes'
import type { WorkItem } from './model'
import { localDayOf } from '../../site/local-date'

export interface TaskColumns {
  head: string[]
  state: (i: WorkItem) => string
  priority: (i: WorkItem) => string
  person: (id: string) => string
  project: (id: string) => string
}

export function tasksCsv(items: WorkItem[], c: TaskColumns): string {
  const rows = items.map((i) => [
    String(i.n), i.title, c.state(i), c.priority(i), i.assignees.map(c.person).filter(Boolean).join('; '), i.due ?? '',
    i.projectId ? c.project(i.projectId) : '', i.labels.join(' '),
    i.checklist.length ? `${i.checklist.filter((x) => x.done).length}/${i.checklist.length}` : '', localDayOf(i.updated), i.body,
  ])
  return `\uFEFF${[c.head, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n')}\r\n`
}
