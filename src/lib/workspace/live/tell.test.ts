// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { likely } from '../pass/likely'
import { addComment, newIssue, patchIssue, type Issue } from '../issues/model'
import type { WorkItem } from '../work/model'
import type { ApiNotice } from '../../cloud/together-api'
import type { Booking } from '../hours/book'
import { hoursOf, overOf, tellOf, wasBefore } from './tell'

const people = [{ id: 'user_ana', name: 'Ana Ferrer' }, { id: 'user_bruno', name: 'Bruno Costa' }, { id: 'user_carla', name: 'Carla Puig' }], OLD = '2026-01-01T00:00:00.000Z', SOON = '2099-01-01T00:00:00.000Z'
const issue = (more: Partial<Issue> = {}): Issue => ({ ...newIssue({ title: 'Losa A4', projectId: 'p_1' }, 1, 'Bruno Costa')!, ...more })
const work = (more: Partial<WorkItem>): WorkItem => ({ n: 1, kind: 'task', title: 'Pedir muestras', body: '', state: 'open', priority: 'normal', assignees: [], reviewers: [], labels: [], checklist: [], links: [], author: 'm1', projectId: 'p_1', created: '2026-12-27T09:00:00.000Z', updated: '2026-12-27T09:00:00.000Z', events: [], ...more })
const short = (l: ReturnType<typeof tellOf>): string[] => l.map((t) => `${t.kind} ${t.to.slice(5)}`).sort()
const tell = (i: Issue[], w: WorkItem[] = [], since = OLD): string[] => short(tellOf(i, w, since, people, 'user_bruno', 'Bruno Costa'))

describe('what one person did that is for another', () => {
  it('given, by any way of writing the name, and never to oneself', () => {
    expect(tell([patchIssue(issue(), { assignee: 'Ana' }, 'Bruno Costa')])).toEqual(['given ana'])
    expect(tell([patchIssue(issue(), { assignee: 'Bruno Costa' }, 'Bruno Costa')])).toEqual([])
    // Ana gave it to Carla: that is told by the browser of Ana.
    expect(tell([patchIssue(issue(), { assignee: 'Carla Puig' }, 'Ana Ferrer')])).toEqual([])
  })
  it('a title changed without net rings to whoever had written it; one changed now does not, nor their own', () => {
    const at = new Date(Date.now() - 600_000).toISOString(), i = patchIssue(issue({ author: 'Ana Ferrer' }), { title: 'Losa A5' }, 'Bruno Costa'), late = { ...i, events: i.events.map((e) => (e.what === 'title' ? { ...e, at } : e)) }
    expect(tell([late])).toEqual(['kept ana']); expect(tell([i])).toEqual([]); expect(tell([{ ...late, author: 'Bruno Costa' }])).toEqual([])
    const w = work({ author: 'Ana Ferrer', events: [{ at, who: 'm1', what: 'title', was: 'Pedir' }] })
    expect(tell([], [w])).toEqual(['kept ana']); expect(tell([], [{ ...w, events: [{ at: new Date(Date.now() - 900_000).toISOString(), who: 'Carla Puig', what: 'title', was: 'x' }, ...w.events] }])).toEqual(['kept carla'])
  })
  it('that the other one stayed is told only to whoever has not got theirs there, and it goes away when they have it again', () => {
    const at = (ms: number): string => new Date(Date.now() - ms).toISOString(), ana = { at: at(900_000), by: 'Ana Ferrer', what: 'title' as const, was: 'Losa' }, bruno = { at: at(600_000), by: 'Bruno Costa', what: 'title' as const, was: 'Losa de Ana' }
    const told = (i: Issue, ran = ''): string[] => short(tellOf([i], [], OLD, people, 'user_bruno', 'Bruno Costa', undefined, [], ran)), i = issue({ title: 'Losa de Bruno', author: 'Carla Puig', events: [ana, bruno] })
    expect(told(i)).toEqual(['kept ana'])
    // Written with the net there, minutes ago: it was looked at then, and nothing waited.
    expect(told(i, at(599_000))).toEqual([])
    // Ana said that hers stays, or put it back.
    expect(told({ ...i, title: 'Losa de Ana', events: [...i.events, { at: at(100_000), by: 'Ana Ferrer', what: 'title', was: 'Losa de Bruno' }] })).toEqual([]); expect(told({ ...i, title: 'Losa de Ana' })).toEqual([])
    const both = { at: at(5000), by: 'Bruno Costa', what: 'title' as const, was: 'Losa de Ana', of: 'Ana Ferrer' }, x = { ...i, events: [ana, both] }
    expect(told(x)).toEqual(['kept ana']); expect(told({ ...x, title: 'Losa de Ana' })).toEqual([]); expect(told({ ...x, events: [ana, { ...both, seen: true as const }] })).toEqual([])
    const n = { id: 'n1', kind: 'kept', from: 'user_bruno', project: 'p_1', thing: { kind: 'issue', project: 'p_1', id: x.guid }, title: '', body: 'Losa de Ana', key: `kept|${x.guid}|${both.at}`, times: 1, at: '' } as ApiNotice
    expect(overOf([n], [x], [], 'user_ana', people)).toEqual([]); expect(overOf([n], [{ ...x, title: 'Losa de Ana' }], [], 'user_ana', people)).toEqual(['n1'])
  })
  it('named, and whoever already talked in it; one line for each of them', () => {
    const i = addComment(addComment(issue({ author: 'Carla Puig' }), '¿Cuándo llega?', 'Ana Ferrer'), '@Ana mañana', 'Bruno Costa')
    const l = tellOf([{ ...i, comments: i.comments.map((c, k) => ({ ...c, at: `2026-12-27T10:0${k}:00.000Z` })) }], [], OLD, people, 'user_bruno', 'Bruno Costa')
    expect(short(l)).toEqual(['answer carla', 'named ana']); expect(l[0].body).toBe('@Ana mañana')
  })
  it('nothing of before it was looked at, and the same key every time', () => {
    const i = patchIssue(issue(), { assignee: 'Ana' }, 'Bruno Costa')
    expect(tell([i], [], SOON)).toEqual([])
    expect(tellOf([i], [], OLD, people, 'user_bruno', '')[0].key).toBe(tellOf([i], [], OLD, people, 'user_bruno', '')[0].key)
  })
  it('a task given, and a review asked for', () => {
    expect(tell([], [work({ assignees: ['Ana Ferrer'], events: [{ at: '2026-12-27T09:00:00.000Z', who: 'm1', what: 'created' }] })])).toEqual(['given ana'])
    expect(tell([], [work({ kind: 'review', reviewers: [{ who: 'Ana Ferrer', state: 'pending' }], events: [{ at: '2026-12-27T09:01:00.000Z', who: 'm1', what: 'requested', to: 'Ana Ferrer' }] })])).toEqual(['look ana'])
    // Two of them with one name: nobody gets what was for the other.
    expect(short(tellOf([], [work({ assignees: ['Ana'] })], OLD, [...people, { id: 'user_ana2', name: 'Ana Soler' }], 'user_bruno', ''))).toEqual([])
  })
  it('whoever gave it hears that it is finished, and only once', () => {
    const i = patchIssue(issue({ author: 'Ana Ferrer', assignee: 'Bruno Costa' }), { status: 'resolved' }, 'Bruno Costa')
    expect(tell([i])).toEqual(['done ana']); expect(tell([patchIssue(i, { status: 'closed' }, 'Bruno Costa')])).toEqual(['done ana'])
    // Opened again, there is nothing to hear; and what oneself wrote is told to nobody.
    expect(tell([patchIssue(i, { status: 'open' }, 'Bruno Costa')])).toEqual([]); expect(tell([patchIssue(issue(), { status: 'resolved' }, 'Bruno Costa')])).toEqual([])
    const e = [{ at: '2026-12-27T09:01:00.000Z', who: 'Ana Ferrer', what: 'assigned' as const, to: 'm1' }, { at: '2026-12-27T09:05:00.000Z', who: 'm1', what: 'state' as const, to: 'done' }]
    expect(tell([], [work({ author: 'Ana Ferrer', assignees: ['m1'], state: 'done', events: e })])).toEqual(['done ana'])
    expect(tell([], [work({ author: 'Carla Puig', assignees: ['m1'], state: 'done', events: e })])).toEqual(['done ana', 'done carla'])
  })
  it('whoever has their hours changed hears it, with what it was and what it is', () => {
    const at = (n: number): string => `2026-12-27T10:0${n}:00.000Z`, b = (more: Partial<Booking>): Booking => ({ who: 'Ana Ferrer', day: '2026-12-22', thing: 't-1', home: 'p_1', hours: 5, note: '', title: 'Pedir muestras', by: 'Bruno Costa', turns: [{ at: at(1), hours: 2 }, { at: at(3), hours: 5 }], ...more }), said = (x: Booking) => tellOf([], [], at(2), people, 'user_bruno', 'Bruno Costa', undefined, [x])
    expect(said(b({}))).toMatchObject([{ to: 'user_ana', kind: 'hours', title: 'Pedir muestras', body: '2026-12-22|2|5', thing: { kind: 'task', project: 'p_1', id: 't-1' } }]); expect(hoursOf('2026-12-22|2|5')).toEqual({ day: '2026-12-22', was: 2, now: 5 })
    // Theirs by themselves, mine, put back as it was, or of no project: nothing.
    for (const x of [{ by: 'Ana Ferrer' }, { who: 'Bruno Costa' }, { turns: [{ at: at(1), hours: 5 }, { at: at(3), hours: 5 }] }, { home: '-' }]) expect(said(b(x))).toEqual([])
  })
  it('what somebody else had put a moment ago is what it was, and not nothing', () => {
    // Ana puts 3.5 after the last time that Bruno told anything, and Bruno makes it 1.
    const at = (n: number): string => `2026-12-27T10:0${n}:00.000Z`, own = (s: string): boolean => s === 'Bruno Costa', ana = { at: at(3), hours: 3.5, by: 'Ana Ferrer' }, bruno = (n: number, hours: number) => ({ at: at(n), hours, by: 'Bruno Costa' })
    expect(wasBefore({ turns: [ana, bruno(4, 1)] }, at(2), own)).toBe(3.5)
    // Twice before it was told: from what Ana had. Told between the two: from what Ana was told.
    expect(wasBefore({ turns: [ana, bruno(4, 1), bruno(5, 2)] }, at(2), own)).toBe(3.5); expect(wasBefore({ turns: [ana, bruno(4, 1), bruno(6, 2)] }, at(5), own)).toBe(1)
    expect(wasBefore({ turns: [bruno(4, 1)] }, at(2), own)).toBe(0)
    const b: Booking = { who: 'Ana Ferrer', day: '2026-12-22', thing: 't-1', home: 'p_1', hours: 1, note: '', title: 'Pedir muestras', by: 'Bruno Costa', turns: [ana, bruno(4, 1)] }
    expect(tellOf([], [], at(2), people, 'user_bruno', 'Bruno Costa', undefined, [b])).toMatchObject([{ body: '2026-12-22|3.5|1' }])
  })
  it('what is done, or of somebody else now, does not wait any more', () => {
    const i = issue({ assignee: 'Ana Ferrer' }), n = { id: 'n1', kind: 'given', from: 'user_bruno', project: 'p_1', thing: { kind: 'issue', project: 'p_1', id: i.guid }, title: '', body: '', key: '', times: 1, at: '' } as ApiNotice
    expect(overOf([n], [i], [], 'user_ana', people)).toEqual([]); expect(overOf([n], [{ ...i, status: 'closed' }], [], 'user_ana', people)).toEqual(['n1']); expect(overOf([n], [{ ...i, assignee: 'Carla Puig' }], [], 'user_ana', people)).toEqual(['n1'])
    expect(overOf([n], [], [], 'user_ana', people)).toEqual([])
  })
})
describe('to whom it is probably passed', () => {
  it('who has it, who wrote it, who is here, the last ones, and then by name', () => {
    const l = likely([...people, { id: 'user_dani', name: 'Dani Roca' }, { id: 'user_x', name: null }], 'user_bruno', { has: ['Carla'], wrote: 'Dani Roca', project: 'p_1', who: [], last: ['user_ana'] })
    expect(l.map((p) => `${p.name.split(' ')[0]} ${p.why}`)).toEqual(['Carla has', 'Dani wrote', 'Ana last'])
    expect(likely(people, 'user_bruno', { project: 'p_1', who: [{ u: 'user_carla', at: { project: 'p_1', kind: 'project' }, w: false }] as never }).map((p) => p.why)).toEqual(['here', ''])
  })
})
