// @vitest-environment node
// Every way a field can come back: who changed it, and what is done with it.
import { describe, expect, it } from 'vitest'
import { fromTopic, patchIssue, toTopic, type Issue } from '../issues/model'
import type { BcfTopic } from '../../../types'
import { asksOf, cameBack, isNews, joinBack, toKeep, wordsKey, type FieldName } from './back'
import { askKey, asksIn, newsIn, planOf, rowsAfter, type Came } from './bring'
import type { Kept } from './kept'
import { andKnown, type Known, type Row } from './store'
import { whereAre } from './where'
import type { Project } from '../projects/model'

const T = 't1', day = (n: number): string => `2026-12-${String(n).padStart(2, '0')}T10:00:00Z`, ms = (n: number): number => Date.parse(day(n))
const topic = (o: Partial<BcfTopic> = {}): BcfTopic => ({ guid: T, title: 'Wall', status: 'Open', priority: 'High', assignedTo: 'Ana', topicType: 'Clash', description: 'd', labels: ['A'], viewpoints: [], comments: [], source: 'imported', ...o })
const text = (at: number, by = 'Ana', more = ''): Kept => ({ guid: T, v: '2.1', dir: T, markup: `<Markup><Topic Guid="${T}"><Title>x</Title><CreationDate>${day(1)}</CreationDate><ModifiedDate>${day(at)}</ModifiedDate><ModifiedAuthor>${by}</ModifiedAuthor></Topic>${more}</Markup>`, files: [], left: [], base: topic() })
const start = (t = topic()): Issue => fromTopic(t, 7, 'yo', 'p', day(2)), row = (...known: Known[]): Row => ({ guid: T, known, kept: text(3) }), got = (n: number, t = topic()): Known => ({ at: ms(n), t }), gave = (n: number, i: Issue): Known => ({ at: ms(n), gave: true, t: toTopic(i) })
const fields = (i: Issue, t: BcfTopic, r: Row | undefined, at = 9): [FieldName[], FieldName[]] => { const b = cameBack(i, t, text(at), r); return [b.take, b.ask.map((a) => a.field)] }

describe('who changed it', () => {
  const mine = patchIssue(start(), { assignee: 'Iván' }, 'yo', day(5))
  it('nobody, or only we did: nothing to say, and ours stays', () => { expect(fields(start(), topic(), row(got(3)))).toEqual([[], []]); expect(fields(mine, topic(), row(got(3)))).toEqual([[], []]) })
  it('only they did: it comes in', () => { expect(fields(start(), topic({ status: 'Closed', assignedTo: 'Marta' }), row(got(3)))).toEqual([['status', 'assignee'], []]) })
  it('both, the same: nothing; both, and different: it is asked', () => { expect(fields(mine, topic({ assignedTo: 'Iván' }), row(got(3)))).toEqual([[], []]); expect(fields(mine, topic({ assignedTo: 'Marta' }), row(got(3)))).toEqual([[], ['assignee']]) })
  it('without anything known, what is different is asked and never replaced', () => { expect(fields(mine, topic({ status: 'Closed' }), undefined)).toEqual([[], ['status', 'assignee']]) })
  it('a word that says the same here is not a change', () => { expect(fields(start(), topic({ status: 'Active', priority: 'Major' }), row(got(3)))).toEqual([[], []]) })
  it('one that they left empty: a program that does not know the field is not a person who erased it', () => { expect(fields(start(), topic({ status: undefined, priority: undefined, topicType: undefined, assignedTo: undefined, labels: undefined }), row(got(3)))).toEqual([[], ['assignee', 'labels']]) })
})

describe('what was sent', () => {
  const closed = patchIssue(start(), { status: 'closed' }, 'yo', day(5)), sent = row(got(3), gave(5, closed))
  it('comes back as it went: nothing', () => { expect(fields(closed, toTopic(closed), sent)).toEqual([[], []]) })
  it('comes back changed: it comes in', () => { expect(fields(closed, { ...toTopic(closed), assignedTo: 'Marta' }, sent)).toEqual([['assignee'], []]) })
  it('a file from before it went, that nobody touched, does not open again what was closed', () => { expect(fields(closed, topic(), sent, 3)).toEqual([[], []]) })
  it('one that was opened again there, or whose sender did not see ours, is asked: nobody can tell which', () => { expect(fields(closed, topic(), sent, 9)).toEqual([[], ['status']]) })
  it('an issue that was born here comes back with their change', () => { const i = start(topic({ topicType: undefined })); delete i.type; expect(fields(i, { ...toTopic(i), status: 'In Progress' }, { guid: T, known: [gave(4, i)] })).toEqual([['status'], []]) })
})

describe('a file from before', () => {
  it('its fields are not news; what was missing is', () => {
    const b = cameBack(start(topic({ status: 'Closed' })), topic({ status: 'In Progress', comments: [{ guid: 'c9', author: 'Ana', date: day(2), text: 'late' }] }), text(2), row(got(6, topic({ status: 'Closed' })))); expect(b).toMatchObject({ old: true, take: [], ask: [], comments: [{ text: 'late' }] })
  })
  it('does not take the place of the one that is kept', () => { expect(toKeep(text(6), text(2), true)!.markup).toContain(day(6)); expect(toKeep(text(3), text(6), false)!.markup).toContain(day(6)) })
  it('nor does one that came back with less than it had', () => { const full = text(3, 'Ana', '<Viewpoints Guid="v1"/>'); expect(toKeep(full, text(6), false)).toBe(full); const more = text(6, 'Ana', '<Viewpoints Guid="v1"/><Viewpoints Guid="v2"/>'); expect(toKeep(full, more, false)).toBe(more) })
})

describe('comments, views and elements', () => {
  const c = { guid: 'c1', author: 'Ana', date: day(2), text: 'one' }, v = { guid: 'v1', cameraPosition: { x: 0, y: 0, z: 0 }, componentGuids: ['e1'] }, t0 = topic({ comments: [c], viewpoints: [v] }), edited = (n: number, who = 'Ana'): string => `<Comment Guid="c1"><Date>${day(2)}</Date><ModifiedDate>${day(n)}</ModifiedDate>${who && `<ModifiedAuthor>${who}</ModifiedAuthor>`}</Comment>`
  it('are added up by their code, and one that is not in the file stays', () => { const b = cameBack(start(t0), topic({ comments: [{ ...c, guid: 'c2', text: 'two' }] }), text(9), row(got(3, t0))); expect([b.comments.map((x) => x.guid), b.views, b.elements]).toEqual([['c2'], [], []]); expect(joinBack(start(t0), topic(), { ...b }, new Set(), 'yo', 'f.bcf', day(10)).viewpoints).toHaveLength(1) })
  it('what was taken off here does not come back by itself', () => { const i = { ...start(t0), viewpoints: [], elements: [], comments: [] }; expect(isNews(cameBack(i, t0, text(9), row(got(3, t0))))).toBe(false) })
  it('one edited there later is the new one, and says so; an older edit is not', () => {
    const t = topic({ comments: [{ ...c, text: 'ONE' }], viewpoints: [v] }), b = cameBack(start(t0), t, text(9, 'Ana', edited(8)), row(got(3, t0))), j = joinBack(start(t0), t, b, new Set(), 'yo', 'f.bcf', day(10)); expect(j.comments).toMatchObject([{ guid: 'c1', text: 'ONE', edited: new Date(day(8)).toISOString() }])
    expect(cameBack(j, t0, text(9, 'Ana', edited(7)), row(got(9, t))).edited).toEqual([])
  })
  it('one that somebody else wrote again is asked, and each one keeps their words', () => {
    for (const who of ['Paula', '']) {
      const t = topic({ comments: [{ ...c, text: 'TWO' }], viewpoints: [v] }), b = cameBack(start(t0), t, text(9, 'Paula', edited(8, who)), row(got(3, t0))), key = wordsKey('c1'); expect([b.edited, b.words, asksOf(b)]).toEqual([[], [{ guid: 'c1', author: 'Ana', by: who, at: new Date(day(8)).toISOString(), ours: 'one', theirs: 'TWO' }], [key]])
      const theirs = joinBack(start(t0), t, b, new Set([key]), 'yo', 'f.bcf', day(10)).comments[0], ours = joinBack(start(t0), t, b, new Set(), 'yo', 'f.bcf', day(10)).comments[0]
      expect(theirs).toMatchObject({ by: 'Ana', text: 'one', changed: { by: who, text: 'TWO' } }); expect(ours).toMatchObject({ by: 'Ana', text: 'one', stays: { by: 'yo' } }); expect(ours.changed).toBeUndefined()
      // Decided once, the same file does not ask again; a later change does.
      for (const x of [theirs, ours]) { const i = { ...start(t0), comments: [x] }; expect(cameBack(i, t, text(9, 'Paula', edited(8, who)), row(got(9, t))).words).toEqual([]); expect(cameBack(i, topic({ comments: [{ ...c, text: 'THREE' }] }), text(12, 'Paula', edited(11, who)), row(got(9, t))).words).toHaveLength(1) }
    }
  })
  it('a program that writes no date for it is seen by its words, once', () => { const t = topic({ comments: [{ ...c, text: 'TWO' }], viewpoints: [v] }); expect(cameBack(start(t0), t, text(3), row(got(3, t0))).words).toMatchObject([{ by: '', at: '', theirs: 'TWO' }]); expect(cameBack(start(t0), t, text(3), row(got(3, t0), got(3, t))).words).toEqual([]) })
})

describe('bringing it in', () => {
  const came = (t: BcfTopic[], kept: Kept[]): Came => ({ name: 'obra.bcfzip', version: '2.1', topics: t, kept, whole: null, left: [] })
  it('twice the same file changes nothing the second time', () => {
    const c = came([topic({ status: 'Closed' }), topic({ guid: 'n' })], [text(9)]), rows = new Map([[T, row(got(3))]]), p = planOf(c, [start()], rows); expect([p.fresh.length, newsIn(p).length, asksIn(p)]).toEqual([1, 1, 0])
    const after = [joinBack(start(), c.topics[0], p.returned[0].back, new Set(), 'yo', c.name, day(10)), fromTopic(c.topics[1], 8, 'yo')], again = planOf(c, after, new Map(rowsAfter(c, p).map((r) => [r.guid, r]))); expect([again.fresh.length, newsIn(again).length, asksIn(again)]).toEqual([0, 0, 0])
  })
  it('the history says the file, and who did it there when the file says it', () => { const t = topic({ status: 'Closed' }), i = start(), j = joinBack(i, t, cameBack(i, t, text(9, 'Marta'), row(got(3))), new Set(), 'yo', 'obra.bcfzip', day(10)); expect(j.events.slice(i.events.length)).toEqual([{ at: day(10), by: 'yo', what: 'imported', to: 'obra.bcfzip', who: 'Marta' }, { at: day(10), by: 'Marta', what: 'status', to: 'closed', file: 'obra.bcfzip' }]) })
  it('what was chosen to stay is not asked again, and what was chosen of theirs comes in', () => {
    const i = patchIssue(start(), { assignee: 'Iván' }, 'yo', day(5)), t = topic({ assignedTo: 'Marta' }), c = came([t], [text(9)]), p = planOf(c, [i], new Map([[T, row(got(3))]])), rows = new Map(rowsAfter(c, p).map((r) => [r.guid, r])); expect(askKey(T, 'assignee')).toBe('t1|assignee')
    expect(joinBack(i, t, p.returned[0].back, new Set(), 'yo', '', day(10))).toBe(i); expect(asksIn(planOf(c, [i], rows))).toBe(0); expect(joinBack(i, t, p.returned[0].back, new Set(['assignee'] as FieldName[]), 'yo', '', day(10)).assignee).toBe('Marta')
  })
  it('only the last moments are kept, and the same one once', () => { let l: Known[] = []; for (let n = 1; n < 12; n++) l = andKnown(l, got(n)); expect(l).toHaveLength(6); expect(andKnown(l, l[2])).toHaveLength(6) })
})

describe('of which version its elements are', () => {
  const d = (id: string, label: string, discipline?: string): unknown => ({ id, label, at: day(1), ...(discipline ? { stream: discipline } : {}) }), p = { id: 'p', name: 'P', discipline: 'arch', deliveries: [d('a1', 'v1'), d('a2', 'v2')] } as unknown as Project, ids: Record<string, string[]> = { a1: ['x', 'y', 'z'], a2: ['x'] }
  it('the newest, the ones before, and none', async () => { const w = await whereAre(p, new Set(['x', 'y', 'q']), async (id) => new Set(ids[id])); expect(w).toMatchObject({ of: 3, now: [{ n: 1 }], before: [{ n: 1 }], none: 1, unread: [] }) })
  it('one that could not be looked at is said, not counted as missing', async () => { const w = await whereAre(p, new Set(['x']), async () => null); expect(w!.unread).toHaveLength(2); expect(await whereAre(p, new Set())).toBeNull() })
})
