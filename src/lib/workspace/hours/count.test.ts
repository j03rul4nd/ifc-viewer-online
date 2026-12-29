// @vitest-environment node
// The truth of each number (docs/WORK_FAST.md, "Hours"), written before the code
// that counts. Every row: what happened to the thing, what was booked, and where
// each hour has to be. Booked is always the sum of the other four.
import { describe, expect, it } from 'vitest'
import { newIssue, patchIssue, type Issue } from '../issues/model'
import type { Project } from '../projects/model'
import { noExtras, type Extras, type Handover } from '../work/extra'
import { comment, createWork, requestAgain, setState, vote, type WorkItem } from '../work/model'
import { entriesOf, ME, type Entry } from '../work/work-all'
import type { Booking } from './book'
import { groupsOf, lifeOf, partsOf, sumOf } from './count'

process.env.TZ = 'Europe/Madrid'
/** Hour of June 2026 in Madrid (two hours ahead of UTC). */
const at = (day: number, h = 10, min = 0): string => new Date(2026, 5, day, h, min, 0, 7).toISOString()
const day = (n: number): string => `2026-06-${String(n).padStart(2, '0')}`
const projects = [{ id: 'p', name: 'Norte', deliveries: [] }, { id: 'q', name: 'Sur', deliveries: [] }] as unknown as Project[]
const task = (o: Partial<WorkItem> = {}): WorkItem[] => createWork([], { title: 'Slab', author: ME, projectId: 'p', ...o }, at(1))[0]
const go = (l: WorkItem[], ...s: Array<[WorkItem['state'], string, string?]>): WorkItem[] => s.reduce((x, [to, when, who]) => setState(x, 1, to, who ?? ME, when), l)
const read = (work: WorkItem[], issues: Issue[] = [], extras: Extras = noExtras(), list = projects): Map<string, Entry> => new Map(entriesOf({ work, issues, projects: list, extras, me: 'Marta' }).map((e) => [e.key, e]))
const T = `t-${at(1)}`
/** `said`: when it was written down, if it matters. */
const book = (d: number, hours: number, o: Partial<Booking> = {}, said = at(d, 18)): Booking => ({ who: 'Marta', day: day(d), thing: T, home: 'p', hours, note: '', title: 'Slab', by: 'Marta', turns: [{ at: said, hours }], ...o })
const sum = (b: Booking[], entries: Map<string, Entry>): number[] => { const s = sumOf(partsOf(b, entries)); expect(s.effective + s.twice + s.open + s.loose).toBe(s.booked); return [s.booked, s.effective, s.twice, s.open, s.loose] }

describe('where each hour goes', () => {
  it('called done, and the last version still has it: in progress, and its line says why', () => {
    const entries = read(go(task(), ['done', at(4)])), [part] = partsOf([book(2, 4)], entries, new Set([T])), s = sumOf([part])
    expect([s.booked, s.effective, s.open, part.still]).toEqual([4, 0, 4, true]); expect(partsOf([book(2, 4)], entries, new Set(['t-other']))[0]).toMatchObject({ fate: 'effective' })
    expect(partsOf([book(2, 4)], read(task()), new Set([T]))[0].still).toBeUndefined()
  })
  //                                       booked, effective, twice, in progress, without a task
  const CASES: Array<[string, WorkItem[], Booking[], [number, number, number, number, number]]> = [
    ['still open', task(), [book(2, 4)], [4, 0, 0, 4, 0]],
    ['waiting for a look is not finished', go(task(), ['doing', at(2)], ['review', at(3)]), [book(2, 4)], [4, 0, 0, 4, 0]],
    ['finished once', go(task(), ['doing', at(2)], ['done', at(4)]), [book(2, 4), book(3, 2)], [6, 6, 0, 0, 0]],
    ['finished once, and an hour more the day after without opening it', go(task(), ['done', at(4)]), [book(2, 4), book(5, 1)], [5, 5, 0, 0, 0]],
    ['finished, opened again, finished again: only what came after is done twice', go(task(), ['done', at(4)], ['doing', at(8)], ['done', at(10)]), [book(2, 4), book(9, 3)], [7, 4, 3, 0, 0]],
    ['what was booked between the end and the coming back is of the first time', go(task(), ['done', at(4)], ['doing', at(8)], ['done', at(10)]), [book(5, 1), book(9, 3)], [4, 1, 3, 0, 0]],
    ['opened again and still open: the first hours wait, the ones after are done twice already', go(task(), ['done', at(4)], ['open', at(8)]), [book(2, 4), book(9, 3)], [7, 0, 3, 4, 0]],
    ['it came back two times: from the first one on', go(task(), ['done', at(4)], ['doing', at(8)], ['done', at(10)], ['doing', at(12)], ['done', at(15)]), [book(2, 4), book(9, 3), book(13, 2)], [9, 4, 5, 0, 0]],
    ['the same day it came back: what was written before is before, and what was written after is after', go(task(), ['done', at(8, 11)], ['doing', at(8, 15)], ['done', at(8, 18)]), [book(8, 6, { turns: [{ at: at(8, 11), hours: 4 }, { at: at(8, 18), hours: 6 }] })], [6, 4, 2, 0, 0]],
    ['the same day, and later corrected to less than before it came back', go(task(), ['done', at(8, 11)], ['doing', at(8, 15)], ['done', at(8, 18)]), [book(8, 3, { turns: [{ at: at(8, 11), hours: 4 }, { at: at(8, 18), hours: 3 }] })], [3, 3, 0, 0, 0]],
    ['pressed by mistake and undone: it was never finished', go(task(), ['done', at(4, 10, 0)], ['doing', at(4, 10, 1)], ['done', at(9)]), [book(2, 4), book(8, 3)], [7, 7, 0, 0, 0]],
    ['opened by mistake and undone: it never came back', go(task(), ['done', at(4)], ['doing', at(6, 10, 0)], ['done', at(6, 10, 2)]), [book(2, 4), book(6, 1)], [5, 5, 0, 0, 0]],
    ['somebody else opens it at once: that is not a mistake of the hand', go(task(), ['done', at(4, 10, 0)], ['doing', at(4, 10, 5), 'Iván'], ['done', at(9)]), [book(2, 4), book(8, 3)], [7, 4, 3, 0, 0]],
    ['the thing was deleted: the hours are still booked, and nothing says it was finished', [], [book(2, 4)], [4, 0, 0, 0, 4]],
    ['without a task', go(task(), ['done', at(4)]), [book(2, 4, { thing: '', title: '' })], [4, 0, 0, 0, 4]],
    ['a comment does not open anything', comment(go(task(), ['done', at(4)]), 1, 'Nice', 'Iván', at(6)), [book(2, 4)], [4, 4, 0, 0, 0]],
  ]
  for (const [name, work, bookings, truth] of CASES) it(name, () => { expect(sum(bookings, read(work))).toEqual(truth) })

  it('a file to approve comes back when somebody asks for changes, though no change of state is written', () => {
    const one = createWork([], { title: 'Slab', author: ME, projectId: 'p', kind: 'review', reviewers: [{ who: 'Iván', state: 'pending' }] }, at(1))[0]
    const done = setState(one, 1, 'done', ME, at(4)), back = vote(done, 1, 'Iván', 'changes', 'No', at(6))
    expect(sum([book(2, 4), book(7, 2)], read(back))).toEqual([6, 0, 2, 4, 0])
    expect(sum([book(2, 4), book(7, 2)], read(setState(requestAgain(back, 1, ME, at(8)), 1, 'done', ME, at(9))))).toEqual([6, 4, 2, 0, 0])
  })
  it('an issue: resolved and closed are the same end, and opening it is coming back', () => {
    const i = newIssue({ title: 'Door', projectId: 'p' }, 1, 'Marta', at(1))!, to = (x: Issue, status: Issue['status'], when: string): Issue => patchIssue(x, { status }, 'Marta', when), key = `i-${i.guid}`
    const closed = to(to(to(i, 'in_progress', at(2)), 'resolved', at(4)), 'closed', at(6)), b = [book(2, 4, { thing: key }), book(7, 2, { thing: key })]
    expect(sum(b, read([], [closed]))).toEqual([6, 6, 0, 0, 0])
    expect(sum([...b, book(9, 1, { thing: key })], read([], [to(closed, 'open', at(8))]))).toEqual([7, 0, 1, 6, 0])
  })
  it('a delivery: accepted is the end, sent back before that is still in progress, and asked again after is coming back', () => {
    const list = [{ id: 'p', name: 'Norte', deliveries: [{ id: 'd1', label: 'v1', at: at(1), fileName: 'a.ifc' }] }] as unknown as Project[]
    const h = (state: Handover['state'], ...history: Handover['history']): Extras => ({ ...noExtras(), handover: new Map([['d1', { id: 'd1', what: '', why: '', type: 'progress', by: 'Marta', who: ['Iván', 'Pau'], due: '', fixes: [], state, answers: [], sent: '', at: at(9), ended: state === 'accepted' ? at(9) : '', messages: [], history } satisfies Handover]]) })
    const ready = (d: number) => ({ at: at(d), by: 'Marta', what: 'ready' as const }), yes = (d: number, by: string) => ({ at: at(d), by, what: 'ok' as const }), no = (d: number) => ({ at: at(d), by: 'Pau', what: 'back' as const, why: 'x' })
    const b = [book(2, 4, { thing: 'd-d1' }), book(7, 2, { thing: 'd-d1' })]
    expect(sum(b, read([], [], h('returned', ready(3), yes(4, 'Iván'), no(5)), list))).toEqual([6, 0, 0, 6, 0])
    expect(sum(b, read([], [], h('accepted', ready(3), yes(4, 'Iván'), no(5), ready(8), yes(9, 'Iván'), yes(9, 'pau')), list))).toEqual([6, 6, 0, 0, 0])
    expect(sum(b, read([], [], h('ready', ready(3), yes(4, 'Iván'), yes(5, 'Pau'), ready(6)), list))).toEqual([6, 0, 2, 4, 0])
  })
  it('nothing is called done twice when no line of its history says that it came back', () => {
    // Joined from two computers: it is open now, and the last thing written is that it was finished.
    const l = go(task(), ['done', at(4)]).map((i) => ({ ...i, state: 'doing' as const }))
    expect(sum([book(2, 4), book(9, 3)], read(l))).toEqual([7, 0, 0, 7, 0])
    expect(lifeOf(read(task({ state: 'done' })).get(T)!)).toEqual({ done: true, back: '' })
  })
  it('put right in a few minutes is still done twice when hours were written for it in between', () => {
    const min = (n: number): string => new Date(Date.parse(at(8)) + n * 60_000).toISOString(), l = go(task(), ['done', at(4)], ['doing', min(0)], ['done', min(6)])
    expect(sum([book(2, 4), book(8, 1, { turns: [{ at: min(3), hours: 1 }] })], read(l))).toEqual([5, 4, 1, 0, 0])
    // Opened by mistake and closed again: nothing was done twice.
    expect(sum([book(2, 4)], read(l))).toEqual([4, 4, 0, 0, 0])
  })
  it('the day is the one of the person and not the one of London, also across the change of the clock', () => {
    // In Madrid the clock goes back on 25 October 2026. It comes back at 00:30 of the 26th, that is still the 25th in UTC.
    const w = go(createWork([], { title: 'Slab', author: ME, projectId: 'p' }, at(1))[0], ['done', new Date(2026, 9, 23, 10).toISOString()], ['doing', new Date(2026, 9, 26, 0, 30).toISOString()], ['done', new Date(2026, 9, 27, 10).toISOString()])
    const on = (d: string, hours: number): Booking => book(2, hours, { day: d, turns: [{ at: new Date(2026, 9, 27, 12).toISOString(), hours }] })
    expect(sum([on('2026-10-25', 5), on('2026-10-26', 2)], read(w))).toEqual([7, 5, 2, 0, 0])
  })
})

describe('of whom, and of what', () => {
  it('two people with the same first name are two, and one name written in two ways is one', () => {
    const l = groupsOf(partsOf([book(2, 4, { who: 'Ana García' }), book(2, 3, { who: 'Ana López' }), book(3, 1, { who: 'ana  garcía' })], read(task())), 'person', { firms: new Map(), project: (id) => id })
    expect(l.map((g) => [g.name, sumOf(g.parts).booked])).toEqual([['Ana García', 5], ['Ana López', 3]])
  })
  it('a thing that went to another project takes its hours there, as it takes its planned ones; without a task they stay where they were', () => {
    const moved = go(task({ projectId: 'q' }), ['done', at(4)]), parts = partsOf([book(2, 4), book(2, 1, { thing: '' })], read(moved))
    expect(groupsOf(parts, 'project', { firms: new Map(), project: (id) => projects.find((p) => p.id === id)?.name ?? '' }).map((g) => [g.name, sumOf(g.parts).booked, sumOf(g.parts).effective])).toEqual([['Norte', 1, 0], ['Sur', 4, 4]])
  })
  it('by company: who has none is of the own team, that goes first', () => {
    const firms = new Map([['luis', { who: 'Luis', firm: 'Montajes Sur' }], ['eva', { who: 'Eva', firm: 'montajes sur' }]])
    expect(groupsOf(partsOf([book(2, 4, { who: 'Zoe' }), book(2, 3, { who: 'Luis' }), book(2, 2, { who: 'Eva' })], read(task())), 'firm', { firms, project: (id) => id }).map((g) => [g.id, sumOf(g.parts).booked])).toEqual([['', 4], ['montajes sur', 5]])
  })
  it('planned: of the things with hours here, each one once, and it says how many have none', () => {
    const extras = { ...noExtras(), work: new Map([[T, { hours: 8 }]]) }, two = [...task(), ...createWork([], { title: 'Wall', author: ME, projectId: 'p' }, at(2))[0].map((i) => ({ ...i, n: 2 }))]
    const s = sumOf(partsOf([book(2, 4), book(3, 2, { who: 'Iván' }), book(3, 1, { thing: `t-${at(2)}` }), book(3, 1, { thing: '' })], read(two, [], extras)))
    expect([s.planned, s.unsaid, s.booked]).toEqual([8, 1, 8])
  })
})
