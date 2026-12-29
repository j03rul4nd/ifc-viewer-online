// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { newIssue, patchIssue, type Issue } from '../issues/model'
import type { WorkItem } from '../work/model'
import { shortOf, valuesOf } from './twice'
import { waitingOf } from './waits'

const P = 'p_1', issue = (title: string): Issue => newIssue({ title, projectId: P }, 1, 'Ana')!
const task = (n: number, title: string): WorkItem => ({ n, kind: 'task', title, body: '', state: 'open', priority: 'normal', assignees: [], reviewers: [], labels: [], checklist: [], links: [], author: 'm1', projectId: P, created: `2026-12-27T09:00:00.00${n}Z`, updated: '', events: [] })
describe('what waits to go to the company', () => {
  const i = issue('Losa A4'), t = task(1, 'Pedir muestras'), was = shortOf(valuesOf([i], [t], 'Ana'))
  const waits = (issues: Issue[], work: WorkItem[]) => waitingOf({ id: P, was }, issues, work, 'Ana')
  it('nothing when all of it is there', () => { expect(waits([i], [t])).toEqual([]) })
  it('what was changed here, and what is new, by their names', () => {
    expect(waits([patchIssue(i, { assignee: 'Bruno' }, 'Ana')], [task(2, 'Medir'), t])).toEqual([{ thing: `i|${i.guid}`, title: 'Losa A4' }, { thing: 't|2026-12-27T09:00:00.002Z', title: 'Medir' }])
  })
  it('of another project, nothing; and with no memory of what is there, it is not invented', () => {
    expect(waits([i, { ...issue('Otra'), projectId: 'p_2' }], [t])).toEqual([]); expect(waitingOf({ id: P }, [i], [t], 'Ana')).toBeNull()
  })
})
