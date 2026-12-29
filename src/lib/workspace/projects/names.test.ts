// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { issueDeleted, joinEvents, loadLog, loadPerson, namesIn, personAt, personNames, personThen, savePerson, versionDeleted } from './gate'
import { recentActivity } from './activity'
import type { Project } from './model'
import { asSeenHere } from './written'
import { workMessages } from '../work/work-all'

beforeEach(() => { localStorage.clear(); vi.useFakeTimers() })
afterEach(() => { vi.useRealTimers() })
const at = (iso: string): void => { vi.setSystemTime(new Date(iso)) }

describe('who "me" was', () => {
  it('a file that Omar brought is of Omar when Pilar sits down at the same computer', () => {
    at('2026-12-01T09:00:00Z'); for (const s of ['O', 'Om', 'Oma', 'Omar']) savePerson(s)
    at('2026-12-10T09:00:00Z'); for (const s of ['Oma', '', 'P', 'Pi', 'Pilar']) savePerson(s)
    expect([personAt('2026-12-05T00:00:00Z'), personAt('2026-12-11T00:00:00Z'), loadPerson()]).toEqual(['Omar', 'Pilar', 'Pilar'])
    // What was done before saying any name is of the first one who said it.
    expect(personAt('2026-11-01T00:00:00Z')).toBe('Omar')
  })
  it('a browser from before this was written down keeps the name it had', () => {
    localStorage.setItem('ifc:workspace-person', 'Omar'); expect(personAt('2026-12-05T00:00:00Z')).toBe('Omar')
    at('2026-12-10T09:00:00Z'); savePerson('Pilar'); expect([personAt('2026-12-05T00:00:00Z'), personAt('2026-12-11T00:00:00Z')]).toEqual(['Omar', 'Pilar'])
  })
})
describe('a copy made where two people sat', () => {
  const task = { title: 'Order the doors', author: 'm1', created: '2026-12-02T09:00:00Z', assignees: ['m1', 'Luis'], events: [{ at: '2026-12-02T09:00:00Z', who: 'm1', what: 'created' }, { at: '2026-12-03T09:00:00Z', who: 'm1', what: 'comment', body: 'm1 or m2?' }, { at: '2026-12-12T09:00:00Z', who: 'm1', what: 'comment', body: 'm2' }] }
  const two = (): void => { at('2026-12-01T09:00:00Z'); savePerson('Omar'); at('2026-12-10T09:00:00Z'); savePerson('Pilar') }
  it('each line is of who wrote it, and what is to be done is of who is there now', () => {
    two(); const then = personThen(personNames(), 'Pilar')
    const luis = asSeenHere(task, 'Pilar', 'Luis', 'm1', then)
    expect([luis.author, luis.assignees, luis.events.map((e) => e.who)]).toEqual(['Omar', ['Pilar', 'm1'], ['Omar', 'Omar', 'Pilar']]); expect(luis.events[1].body).toBe('m1 or m2?')
    // Omar opens it in his own: what was his is his again.
    expect(asSeenHere(task, 'Pilar', 'Omar', 'm1', then).events.map((e) => e.who)).toEqual(['m1', 'm1', 'Pilar'])
  })
  it('in the talk of the same computer too', () => {
    two(); expect(workMessages(task as never, (id, t) => (id === 'm1' ? personAt(t) : id)).map((x) => x.by)).toEqual(['Omar', 'Pilar'])
  })
  it('the copy of one project does not say who sat here and did nothing in it', () => {
    two(); at('2026-12-20T09:00:00Z'); savePerson('Rosa'); const kept = namesIn(personNames(), 'Rosa', [task])
    expect(JSON.stringify(kept)).not.toContain('Rosa'); expect(personThen(kept, 'Rosa')('2026-12-03T09:00:00Z')).toBe('Omar'); expect(personThen(kept, 'Rosa')('2026-12-12T09:00:00Z')).toBe('Pilar')
  })
})
describe('what is deleted leaves a line', () => {
  it('with its name, its hour and who; in the project it was of', () => {
    at('2026-12-10T09:00:00Z'); savePerson('Petra')
    const p = { id: 'p', name: 'House', deliveries: [] } as unknown as Project
    versionDeleted(p, { id: 'd2', label: 'v2', fileName: 'a.ifc' } as never); at('2026-12-10T09:05:00Z'); issueDeleted({ n: 4, title: 'Crack', projectId: 'p' }, 'House')
    const rows = recentActivity({ projects: [p], log: loadLog(), issues: [], work: [] })
    expect(rows.map((r) => [r.kind, r.label, r.by, r.at.slice(11, 16)])).toEqual([['issue-deleted', '#4 Crack', 'Petra', '09:05'], ['version-deleted', 'v2', 'Petra', '09:00']])
    // A copy takes them to another computer.
    const both = JSON.parse(JSON.stringify(loadLog())); localStorage.removeItem('ifc:workspace-gate-log:v1'); expect(joinEvents(both)).toBe(true); expect(loadLog()).toHaveLength(2)
  })
})
