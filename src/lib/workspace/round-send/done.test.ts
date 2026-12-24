import { describe, expect, it } from 'vitest'
import type { Decision } from '../decide/types'
import type { Issue } from '../issues/model'
import type { Project } from '../projects/model'
import { anything, doneIn } from './done'

const at = (day: number): string => `2026-12-${String(day).padStart(2, '0')}T10:00:00.000Z`
const project = { id: 'p', name: 'P', deliveries: [{ id: 'd1', at: at(1) }, { id: 'd2', at: at(20) }] } as unknown as Project
const issue = (o: Partial<Issue>): Issue => ({ guid: 'g', n: 1, title: 't', description: '', status: 'open', priority: 'normal', assignee: '', author: '', created: at(10), updated: at(10), due: null, projectId: 'p', elements: [], viewpoints: [], comments: [], events: [], ...o })
const shut = (day: number, o: Partial<Issue> = {}): Issue => issue({ status: 'resolved', events: [{ at: at(day), by: '', what: 'status', to: 'resolved' }], ...o })
const line = (id: string, what: Decision['what'], day: number, of?: string): Decision => ({ v: 1, id, at: at(day), what, by: 'C', projectId: 'p', deliveryId: 'd2', stream: 'A', label: 'v2', prints: [], ...(of ? { of } : {}) }) as unknown as Decision
const done = (o: { issues?: Issue[]; decisions?: Decision[]; since?: string }) => doneIn({ project, issues: [], decisions: [], compared: new Set(['d2']), since: '', day: '2026-12-25', ...o })

describe('what has been done', () => {
  it('counts versions of the period, and which were compared', () => {
    expect(done({})).toMatchObject({ versions: 2, compared: 1 })
    expect(done({ since: at(15) })).toMatchObject({ versions: 1, compared: 1 })
    expect(anything(done({ since: at(28) }))).toBe(false)
  })
  it('one decision in several lines is one, and one taken back is none', () => {
    expect(done({ decisions: [line('x.1-2', 'accept', 20), line('x.2-2', 'accept', 20), line('y', 'assign', 20), line('z', 'assign', 20), line('u', 'undo', 21, 'z')] })).toMatchObject({ accepted: 1, assigned: 1 })
  })
  it('days to close are the ones in the middle; opened again it is not closed', () => {
    expect(done({ issues: [shut(12), shut(14), shut(24), issue({ due: '2026-12-20', events: shut(12).events })] })).toMatchObject({ closed: 3, days: 4, open: 1, late: 1 })
    expect(done({}).days).toBeNull()
  })
  it('answers count when they came in here, by person', () => {
    const said = (by: string, kept: number) => ({ id: `${by}${kept}`, at: at(1), kept: at(kept), by, what: 'done' as const, label: 'v2', deliveryId: 'd2' })
    expect(done({ since: at(15), issues: [issue({ said: [said('Ana', 16), said('ana ', 17), said('Pau', 12)] })] })).toMatchObject({ answers: 2, people: 1 })
  })
})
