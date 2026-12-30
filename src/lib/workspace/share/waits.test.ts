// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { newIssue, patchIssue, type Issue } from '../issues/model'
import type { WorkItem } from '../work/model'
import { shortOf, valuesOf } from './twice'
import { waitingOf, wordsOf } from './waits'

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
  it('a comment and a message of the project, like a change; and nothing is said of one remembered before they were', () => {
    const words = wordsOf(P, [i], [t], []), said = { ...t, events: [{ at: '2026-12-28T10:00:00.000Z', id: 'c1', who: 'm1', what: 'comment' as const, body: 'Ya voy' }] }, talk = { said: [{ id: 'x1', at: '', by: 'Ana', text: 'Hola' }] as never, title: 'Casa' }
    expect(waitingOf({ id: P, was, words }, [i], [t], 'Ana')).toEqual([])
    expect(waitingOf({ id: P, was, words }, [i], [said], 'Ana', talk)).toEqual([{ thing: `t|${t.created}`, title: 'Pedir muestras' }, { thing: `p|${P}`, title: 'Casa' }])
    expect(waitingOf({ id: P, was }, [i], [said], 'Ana', talk)).toEqual([])
  })
  it('one deleted here that the company still has, by its name; not when it came back, nor when the company does not have it', () => {
    const ids = { d: [], p: [], i: [i.guid], t: [t.created] }, gone = (type: string, label = '#1 Losa A4') => ({ type, at: '', by: 'Ana', projectId: P, thing: `i-${i.guid}`, label }) as never
    const waits = (log: never[], of: object = { ids }) => waitingOf({ id: P, was, ...of }, [], [t], 'Ana', undefined, log)
    expect(waits([gone('issue_deleted')])).toEqual([{ thing: `i|${i.guid}`, title: 'Losa A4', gone: true }])
    expect(waits([gone('issue_back'), gone('issue_deleted')])).toEqual([]); expect(waits([gone('issue_deleted')], { ids: { ...ids, i: [] } })).toEqual([]); expect(waits([])).toEqual([])
  })
})
