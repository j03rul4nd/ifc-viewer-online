// An invented job, small enough to be counted by hand (./truth.fixture.ts). Its
// traps: a day that changes at midnight, the night of summer time, an issue that
// came back, one that was opened and finished on the same day, one of an option,
// one that came closed from another program, a project without versions and other
// rules in the middle. It is Wednesday 15 April 2026 in Madrid.

import type { Project } from '../projects/model'
import type { Issue } from '../issues/model'
import type { WorkItem } from '../work/model'
import type { Booking } from '../hours/book'

export const ZONE = 'Europe/Madrid', TODAY = '2026-04-15'
const v = (id: string, label: string, at: string, score: number, checkKey: string, stream?: string): Project['deliveries'][number] => ({ id, label, at, fileName: `${id}.ifc`, size: 1, sha256: id, score, total: 0, errors: 0, warnings: 0, byRule: {}, newIssues: 0, fixedIssues: 0, checkKey, ...(stream ? { stream } : {}) })
const project = (id: string, name: string, created: string, deliveries: Project['deliveries']): Project => ({ id, name, client: '', discipline: 'Architecture', check: { kind: 'profile', id: 'quality' }, minScore: null, created, updated: created, deliveries })
export const PROJECTS: Project[] = [
  project('h', 'Hospital', '2026-03-02T08:00:00Z', [
    v('a1', 'v1', '2026-03-02T10:00:00Z', 60, 'k1'), v('s1', 'v1', '2026-03-09T10:00:00Z', 80, 'k1', 'S'), v('a2', 'v2', '2026-03-16T10:00:00Z', 72, 'k1'),
    v('a3', 'v3', '2026-03-30T10:00:00Z', 55, 'k2'), v('s2', 'v2', '2026-04-06T10:00:00Z', 90, 'k1', 'S'), v('a4', 'v4', '2026-04-13T10:00:00Z', 70, 'k2'), v('b1', 'B1', '2026-03-12T10:00:00Z', 99, 'k1', 'S~oB')]),
  project('s', 'School', '2026-03-23T08:00:00Z', []),
]

/** `moves`: what was said of its state, and when. */
const issue = (n: number, title: string, projectId: string, created: string, about: { stream?: string; clash?: true }, moves: Array<[string, Issue['status']]>, o: Partial<Issue> = {}): Issue => ({
  guid: `g${n}`, n, title, description: '', status: moves.length ? moves[moves.length - 1][1] : 'open', priority: 'normal', assignee: '', author: 'Ana', created, updated: created, due: null, ...(projectId ? { projectId } : {}), elements: [], viewpoints: [], comments: [],
  events: [{ at: created, by: 'Ana', what: 'created' }, ...moves.map(([at, to]) => ({ at, by: 'Ana', what: 'status' as const, to }))],
  ...(about.stream !== undefined ? { model: about.stream } : {}), ...(about.clash ? { clash: { cause: 'x', pairs: ['A|w1~S|b1'] } } : {}), ...o })
export const ISSUES: Issue[] = [
  issue(1, 'Door too low', 'h', '2026-03-02T10:00:00Z', { stream: '' }, [['2026-03-05T10:00:00Z', 'resolved']], { labels: ['doors'] }),
  issue(2, 'Wall without material', 'h', '2026-03-03T10:00:00Z', { stream: '' }, [['2026-03-17T10:00:00Z', 'resolved'], ['2026-03-24T10:00:00Z', 'open']], { labels: ['walls'], assignee: 'Ana' }),
  issue(3, 'Beam across a duct', 'h', '2026-03-10T10:00:00Z', { clash: true }, [['2026-03-20T10:00:00Z', 'closed']]),
  // Half past midnight of the 11th in Madrid.
  issue(4, 'Column moved', 'h', '2026-03-10T23:30:00Z', { stream: 'S' }, [], { assignee: 'Luis' }),
  // Half past midnight of Monday 30, in summer time since that Sunday: with the hour of winter it would be Sunday.
  issue(5, 'Slab edge', 'h', '2026-03-29T22:30:00Z', { stream: 'S' }, [['2026-04-01T10:00:00Z', 'resolved']]),
  issue(6, 'Handrail', 'h', '2026-04-06T08:00:00Z', { stream: '' }, [['2026-04-06T14:00:00Z', 'closed']]),
  issue(7, 'Stair width', 'h', '2026-04-07T08:00:00Z', { stream: '' }, [['2026-04-08T08:00:00Z', 'in_progress']], { assignee: 'ana ' }),
  issue(8, 'Fire door', 'h', '2026-04-14T08:00:00Z', { stream: '' }, [], { assignee: 'Berta', labels: ['doors', 'fire'] }),
  issue(9, 'Gate', 's', '2026-03-25T08:00:00Z', {}, [['2026-03-26T08:00:00Z', 'closed']]),
  issue(10, 'Playground drain', 's', '2026-03-26T08:00:00Z', {}, []),
  issue(11, 'Office printer', '', 'nobody knows', {}, []),
  issue(12, 'Thinner column', 'h', '2026-03-12T12:00:00Z', { stream: 'S~oB' }, []),
  // It came closed from another program, that did not say when.
  { ...issue(13, 'Old remark', 'h', '2026-03-04T10:00:00Z', { stream: '' }, []), status: 'closed', events: [{ at: '2026-03-04T10:00:00Z', by: '', what: 'imported' }] },
]

const task = (n: number, title: string, projectId: string, created: string, assignees: string[], moves: Array<[string, WorkItem['state']]>, due?: string): WorkItem => ({
  n, kind: 'task', title, body: '', state: moves.length ? moves[moves.length - 1][1] : 'open', priority: 'normal', assignees, reviewers: [], labels: [], checklist: [], links: [], author: 'Ana', created, updated: created, ...(projectId ? { projectId } : {}), ...(due ? { due } : {}),
  events: [{ at: created, who: 'Ana', what: 'created' }, ...moves.map(([at, to]) => ({ at, who: 'Ana', what: 'state' as const, to }))] })
export const TASKS: WorkItem[] = [
  task(1, 'Draw stairs', 'h', '2026-03-02T09:00:00.001Z', ['Luis', 'Ana'], [['2026-03-09T09:00:00Z', 'doing'], ['2026-03-13T09:00:00Z', 'done']]),
  task(2, 'Call the town hall', 's', '2026-03-24T09:00:00.001Z', ['Berta'], [], '2026-04-10'),
  task(3, 'Survey', 'h', '2026-04-07T09:00:00.001Z', ['Ana'], [['2026-04-10T09:00:00Z', 'done'], ['2026-04-13T09:00:00Z', 'doing']]),
  task(4, 'Order glass', 'h', '2026-04-14T09:00:00.001Z', [], [], '2026-04-20'),
  task(5, 'Buy helmets', '', '2026-03-30T09:00:00.001Z', ['Berta'], [['2026-03-31T09:00:00Z', 'done']]),
]

const T = (n: number): string => `t-${TASKS[n - 1].created}`
const booked = (who: string, day: string, thing: string, home: string, hours: number): Booking => ({ who, day, thing, home, hours, note: '', title: '', by: who, turns: [{ at: `${day}T18:00:00Z`, hours }] })
export const BOOKED: Booking[] = [
  booked('Ana', '2026-03-03', T(1), 'h', 3), booked('Ana', '2026-03-10', T(1), 'h', 2.5), booked('Luis', '2026-03-10', T(1), 'h', 4), booked('Luis', '2026-03-28', '', 'h', 1.5),
  booked('ana', '2026-03-29', T(2), 's', 2), booked('Ana', '2026-04-08', T(3), 'h', 6), booked('Ana', '2026-04-14', T(3), 'h', 1.25), booked('Berta', '2026-04-14', T(2), 's', 0.5),
]
/** Luis is of a company. The others are of the own team. */
export const FIRMS = new Map([['luis', { who: 'Luis', firm: 'Estructuras Sol' }]])

/** The problems of each version, by the name of what fails. The list of a3 is not on this computer. */
export const PROBLEMS: Record<string, string[]> = { a1: ['p1', 'p2', 'p3', 'p4', 'p5'], a2: ['p4', 'p5', 'p6'], a4: ['p4', 'p6', 'p7', 'p8', 'p9', 'p10', 'p11'], s1: ['q1'], s2: [] }
