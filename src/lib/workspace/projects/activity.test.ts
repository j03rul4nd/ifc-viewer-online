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
const issue = (n: number, when: string, by = '') => ({ n, guid: `g${n}`, title: `I${n}`, projectId: 'p', events: [{ at: when, by, what: 'created' }, { at: at(13, n), by, what: 'status', to: 'resolved' }] }) as unknown as Issue

it('tells what happened, newest first, and many issues of one delivery as one line', () => {
  const work = setState(createWork([], { title: 'Doors', author: 'm1', projectId: 'p' }, at(14))[0], 1, 'done', 'm1', at(15))
  const log = [{ at: at(11), type: 'published', by: 'Ana', projectId: 'p', label: 'v2' }, { at: at(11), type: 'published', by: 'Ana', projectId: 'gone', label: 'v9' }] as GateEvent[]
  const rows = recentActivity({ projects: [project], log, issues: [issue(1, at(12, 1)), issue(2, at(12, 2)), issue(3, at(9), 'Joan')], work }, 20)
  expect(rows.map((r) => [r.kind, r.label, r.count, r.change, r.to])).toEqual([
    ['task-done', 'Doors', 1, undefined, 'work/1'],
    ['task', 'Doors', 1, undefined, 'work/1'],
    ['issue-resolved', 'I3', 1, undefined, 'issues/g3'],
    ['issue-resolved', 'I2', 2, undefined, 'issues'],
    ['issue', 'I2', 2, undefined, 'issues'],
    ['delivery', 'v3', 1, undefined, 'projects/p'],
    ['published', 'v2', 1, undefined, 'projects/p'],
    ['delivery', 'v2', 1, 7, 'projects/p'],
    ['issue', 'I3', 1, undefined, 'issues/g3'],
    ['delivery', 'v1', 1, undefined, 'projects/p'],
  ])
})
it('finished and opened again at once did not happen, and later it is said', () => {
  const kinds = (events: unknown[]) => recentActivity({ projects: [{ ...project, deliveries: [] }], log: [], issues: [], work: [{ n: 1, title: 'Doors', projectId: 'p', events }] as never }, 20).map((r) => [r.kind, r.by])
  const st = (h: number, s: number, to: string, who = 'Omar') => ({ at: at(h, s), who, what: 'state', to })
  expect(kinds([{ at: at(9), who: 'Omar', what: 'created' }, st(10, 0, 'done'), st(10, 20, 'todo')])).toEqual([['task', 'Omar']])
  expect(kinds([st(10, 0, 'done'), st(12, 0, 'todo')])).toEqual([['task-back', 'Omar'], ['task-done', 'Omar']])
  // Of somebody else it is not a slip, however soon.
  expect(kinds([st(10, 0, 'done'), st(10, 20, 'todo', 'Marta')])).toEqual([['task-back', 'Marta'], ['task-done', 'Omar']])
  expect(kinds([st(10, 0, 'done'), st(10, 5, 'todo'), st(10, 9, 'done')])).toEqual([['task-done', 'Omar']])
  // Closed by mistake, what somebody else had finished before is what is opened.
  expect(kinds([st(8, 0, 'done', 'Marta'), st(10, 0, 'done'), st(10, 5, 'todo')])).toEqual([['task-back', 'Omar'], ['task-done', 'Marta']])
  // From to do to doing nothing was opened again.
  expect(kinds([st(10, 0, 'doing'), st(11, 0, 'todo')])).toEqual([])
})
it('counts the whole group even when it is the last line that fits', () => {
  const rows = recentActivity({ projects: [{ ...project, deliveries: [] }], log: [], issues: [1, 2, 3].map((n) => issue(n, at(9, n))), work: [] }, 2)
  expect(rows.map((r) => [r.kind, r.count])).toEqual([['issue-resolved', 3], ['issue', 3]])
})
it('a question that nobody answered is not a task that somebody did', async () => {
  const { comment, setAssignees } = await import('../work/model'), { silentIn } = await import('../work/silent')
  const asked = (who: string[]) => createWork([], { title: 'Which one?', author: 'me', assignees: who, projectId: 'p', ask: true }, at(9))[0], end = (l: ReturnType<typeof asked>, by = 'me') => setState(comment(l, 1, 'Chosen: B', by, at(12)), 1, 'done', by, at(12)), said = (l: ReturnType<typeof asked>) => recentActivity({ projects: [{ ...project, deliveries: [] }], log: [], issues: [], work: l }, 20).map((r) => r.kind)
  const part = setAssignees(comment(asked(['ivo', 'pau']), 1, 'B', 'pau', at(10)), 1, ['ivo'], 'pau', at(10))
  expect([said(end(asked(['ivo']))), said(end(part)), said(end(asked(['ivo']), 'ivo'))]).toEqual([['asked-silent', 'asked'], ['asked-part', 'asked'], ['asked-answered', 'asked']])
  expect([silentIn(end(asked(['ivo']))[0]), silentIn(end(part)[0]), silentIn(asked(['ivo'])[0])]).toEqual([['ivo'], ['ivo'], []])
})
