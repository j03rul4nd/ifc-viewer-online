import { describe, expect, it } from 'vitest'
import type { Issue } from '../issues/model'
import type { Project } from '../projects/model'
import { teamOf } from './team'

let n = 0
const issue = (assignee: string, o: Partial<Issue> = {}): Issue => ({ guid: `g${++n}`, n, title: `t${n}`, description: '', status: 'open', priority: 'normal', assignee, author: 'Clara', created: '2026-12-20T10:00:00.000Z', updated: '2026-12-20T10:00:00.000Z', due: null, projectId: 'p', elements: [], viewpoints: [], comments: [], events: [], ...o })
const projects = ['p', 'q'].map((id) => ({ id, name: id, deliveries: [] })) as unknown as Project[]
const team = (issues: Issue[], copied = '') => teamOf({ issues, projects, day: '2026-12-25', me: 'clara ', copied: () => copied })
const said = (by: string, what: string) => ({ id: `s${n}`, by, what, at: '2026-12-22T10:00:00.000Z', label: 'v1', deliveryId: 'd' })

describe('who has work', () => {
  it('one line per person in all the projects, whatever the case of the name', () => {
    const t = team([issue('Ruiz'), issue('ruiz ', { projectId: 'q' }), issue('Clara'), issue('', {}), issue('Ana', { status: 'resolved' }), issue('Otro', { projectId: 'archived' })])
    expect(t.rows.map((r) => [r.who, r.me, r.open, r.parts.map((p) => p.project?.id)])).toEqual([['Ruiz', false, 2, ['p', 'q']], ['Clara', true, 1, ['p']], ['Ana', false, 0, ['p']]])
    expect([t.loose.length, t.rows[2].parts[0].closed]).toEqual([1, 1])
  })
  it('late goes first, and then who waits for an answer', () => {
    const t = team([issue('A'), issue('A'), issue('B', { said: [said('B', 'question')] as never }), issue('C', { due: '2026-12-24' }), issue('D', { said: [said('D', 'done')] as never })])
    expect(t.rows.map((r) => [r.who, r.late, r.asked, r.parts[0].said])).toEqual([['C', 1, 0, 0], ['B', 0, 1, 0], ['A', 0, 0, 0], ['D', 0, 0, 1]])
  })
  it('says when their message has got old', () => {
    expect(team([issue('A')], '2026-12-21T00:00:00.000Z').rows[0].parts[0].newer).toBe(false)
    expect(team([issue('A'), issue('A', { created: '2026-12-22T10:00:00.000Z' })], '2026-12-21T00:00:00.000Z').rows[0].parts[0].newer).toBe(true)
    expect(team([issue('A')]).rows[0].parts[0]).toMatchObject({ copied: '', newer: false })
  })
  it('what was said to be done is not counted once a later version still has it', () => {
    const d = (id: string, day: string) => ({ id, label: id, stream: 'A', trade: 'A', at: `2026-12-${day}T10:00:00.000Z` })
    const p = (...l: unknown[]): Project[] => [{ id: 'p', name: 'p', deliveries: l }] as unknown as Project[]
    const list = [issue('D', { said: [said('D', 'done')] as never, clash: { cause: 'c', pairs: [], versions: { A: 'd' } } as never })]
    const count = (projects: Project[]): number => teamOf({ issues: list, projects, day: '2026-12-25', me: '', copied: () => '' }).rows[0].parts[0].said
    expect([count(p(d('d', '20'))), count(p(d('d', '20'), d('e', '24')))]).toEqual([1, 0])
  })
  it('of the late ones, the ones that look fixed are said apart, and nobody goes first for them', () => {
    const l = [issue('A', { due: '2026-12-20' }), issue('A', { due: '2026-12-20' }), issue('B', { due: '2026-12-20' })]
    const t = teamOf({ issues: l, projects, day: '2026-12-25', me: '', copied: () => '', settled: new Set([l[0].guid, l[1].guid]) })
    expect(t.rows.map((r) => [r.who, r.late, r.settled])).toEqual([['B', 1, 0], ['A', 2, 2]])
  })
})
