import { expect, it } from 'vitest'
import type { Issue } from '../issues/model'
import { createWork, setState } from '../work/model'
import { recentActivity } from './activity'
import type { GateEvent } from './gate'
import type { Project } from './model'

const at = (h: number, s = 0) => new Date(Date.UTC(2026, 11, 17, h, 0, s)).toISOString()
const project = { id: 'p', name: 'Library', deliveries: [
  { id: 'd1', label: 'v1', at: at(8), score: 90, checkKey: 'a' }, { id: 'd2', label: 'v2', at: at(10), score: 97, checkKey: 'a' }, { id: 'd3', label: 'v3', at: at(12), score: 60, checkKey: 'b' },
] } as unknown as Project
const issue = (n: number, when: string, by = '') => ({ n, title: `I${n}`, projectId: 'p', events: [{ at: when, by, what: 'created' }, { at: at(13, n), by, what: 'status', to: 'resolved' }] }) as unknown as Issue

it('tells what happened, newest first, and many issues of one delivery as one line', () => {
  const work = setState(createWork([], { title: 'Doors', author: 'm1', projectId: 'p' }, at(14))[0], 1, 'done', 'm1', at(15))
  const log = [{ at: at(11), type: 'published', by: 'Ana', projectId: 'p', label: 'v2' }, { at: at(11), type: 'published', by: 'Ana', projectId: 'gone', label: 'v9' }] as GateEvent[]
  const rows = recentActivity({ projects: [project], log, issues: [issue(1, at(12, 1)), issue(2, at(12, 2)), issue(3, at(9), 'Joan')], work }, 20)
  expect(rows.map((r) => [r.kind, r.label, r.count, r.change, r.to])).toEqual([
    ['task-done', 'Doors', 1, undefined, 'work/1'],
    ['task', 'Doors', 1, undefined, 'work/1'],
    ['issue-resolved', 'I3', 1, undefined, 'issues/3'],
    ['issue-resolved', 'I2', 2, undefined, 'issues'],
    ['issue', 'I2', 2, undefined, 'issues'],
    ['delivery', 'v3', 1, undefined, 'projects/p'],
    ['published', 'v2', 1, undefined, 'projects/p'],
    ['delivery', 'v2', 1, 7, 'projects/p'],
    ['issue', 'I3', 1, undefined, 'issues/3'],
    ['delivery', 'v1', 1, undefined, 'projects/p'],
  ])
})
it('counts the whole group even when it is the last line that fits', () => {
  const rows = recentActivity({ projects: [{ ...project, deliveries: [] }], log: [], issues: [1, 2, 3].map((n) => issue(n, at(9, n))), work: [] }, 2)
  expect(rows.map((r) => [r.kind, r.count])).toEqual([['issue-resolved', 3], ['issue', 3]])
})
