import { describe, expect, it } from 'vitest'
import { tasksCsv } from './csv'
import type { WorkItem } from './model'

const item = (p: Partial<WorkItem>): WorkItem => ({ n: 1, kind: 'task', title: 'T', body: '', state: 'open', priority: 'normal', assignees: [], reviewers: [], labels: [], checklist: [], links: [], author: 'me', created: '2026-12-01T10:00:00Z', updated: '2026-12-02T10:00:00Z', events: [], ...p })
const cols = { head: ['#', 'Title', 'Status', 'Priority', 'Assignee', 'Due', 'Project', 'Labels', 'Checklist', 'Updated', 'Description'], state: (i: WorkItem) => i.state, priority: (i: WorkItem) => i.priority, person: (id: string) => ({ a: 'Ana', b: 'Pau' })[id] ?? '', project: (id: string) => (id === 'p' ? 'Library' : '') }

describe('tasksCsv', () => {
  it('writes the rows shown, with names instead of ids', () => {
    const csv = tasksCsv([item({ n: 7, title: 'Send, "now"', assignees: ['a', 'b'], due: '2026-12-20', projectId: 'p', labels: ['mep', 'site'], checklist: [{ text: 'x', done: true }, { text: 'y', done: false }], body: 'two\nlines' })], cols)
    expect(csv.startsWith('\uFEFF#,Title,')).toBe(true)
    const row = csv.split('\r\n')[1]
    expect(row).toContain('7,"Send, ""now""",open,normal,"Ana; Pau",2026-12-20,Library,mep site,1/2,2026-12-02,')
    expect(csv).toContain('"two\nlines"')
  })
  it('keeps a spreadsheet from running a title as a formula', () => {
    expect(tasksCsv([item({ title: '=SUM(A1)' })], cols).split('\r\n')[1]).toContain(",'=SUM(A1),")
  })
})
