import { describe, expect, it } from 'vitest'
import { noExtras } from './extra'
import { likelyEnd, peopleNow, projectsNow, workdays } from './pace'
import { addDays, ME, type Entry } from './work-all'

const T = '2026-06-10'
let n = 0
const e = (o: Partial<Entry> = {}): Entry => ({ key: `k${++n}`, kind: 'task', n, title: `t${n}`, who: ['Ana'], by: ME, col: 'todo', due: '', start: '', hours: 0, projectId: 'p', project: 'Norte', labels: [], high: false, after: [], rank: 0, created: `${addDays(T, -100)}T10:00:00Z`, updated: '', ended: '', talk: 0, of: { work: {} } as never, ...o })
const done = (days: number, o: Partial<Entry> = {}): Entry => e({ col: 'done', ended: `${addDays(T, -days)}T10:00:00Z`, ...o })

describe('people', () => {
  const x = noExtras(); x.room.set('marta', { who: 'Marta', hours: 20 }); x.room.set('ana', { who: 'Ana', hours: 10 })
  it('by name, with the hours they said; without hours there is only a count', () => {
    const l = peopleNow([e({ who: ['Zoe'] }), ...Array.from({ length: 9 }, () => done(2, { who: ['Zoe'] })), e({ who: ['Ana'], hours: 30, due: addDays(T, 5) }), e({ who: ['Ana'] }), e({ who: [ME], hours: 10, due: addDays(T, 2) })], x, T, 'Marta', (w) => (w === ME ? 'Marta' : w))
    expect(l.map((p) => [p.who, p.open.length, p.room, p.planned, p.free, p.unsaid, p.ended.length])).toEqual([['Ana', 2, 10, 30, 10, 1, 0], [ME, 1, 20, 10, 70, 0, 0], ['Zoe', 1, null, 0, null, 1, 9]])
  })
  it('of a long one, only the part of these four weeks', () => { expect(peopleNow([e({ hours: 56, start: T, due: addDays(T, 55) })], noExtras(), T)[0].planned).toBeCloseTo(29, 0) })
  it('four weeks with room do not hide a week without it', () => {
    // T is a Wednesday: until Friday there are three days of four hours.
    const of = (l: Entry[]) => peopleNow(l, x, T, 'Marta').find((p) => p.who === ME)!, two = addDays(T, 2)
    expect(of([e({ who: [ME], hours: 30, due: two })])).toMatchObject({ free: 50, tight: { day: two, need: 30, have: 12 } })
    expect(of([e({ who: [ME], hours: 12, due: two })]).tight).toBeNull()
    // Two that fit one by one, and not together; and what is late takes hours too.
    expect(of([e({ who: [ME], hours: 10, due: two }), e({ who: [ME], hours: 10, due: two })]).tight).toMatchObject({ need: 20 })
    expect(of([e({ who: [ME], hours: 10, due: addDays(T, -3) }), e({ who: [ME], hours: 10, due: two })]).tight).toMatchObject({ day: two, need: 20 })
    expect(workdays('2026-12-26', '2026-12-27')).toBe(0)
  })
  it('what cannot be begun until something else ends has only the days after it', () => {
    // Twelve hours for Friday, and the wall is of Marc until Thursday: one day of four hours. A week of room says nothing of it.
    const wall = e({ who: ['Marc'], hours: 4, due: addDays(T, 1) }), of = (o: Partial<Entry>) => peopleNow([{ ...wall, ...o }, e({ who: [ME], hours: 12, due: addDays(T, 2), after: [wall.key] })], x, T, 'Marta').find((p) => p.who === ME)!.tight
    expect(of({})).toEqual({ from: addDays(T, 2), day: addDays(T, 2), need: 12, have: 4 }); expect(of({ col: 'done', ended: `${T}T08:00:00Z` })).toBeNull(); expect(of({ due: '' })).toBeNull()
  })
  it('what is booked is not still to do, and what took more than it said has no number', () => {
    const duct = e({ who: ['Ana'], hours: 16, due: addDays(T, 2) }), wall = e({ who: ['Ana'], hours: 10, due: addDays(T, 2) }), of = (b: Array<[string, number]>) => peopleNow([duct, wall], x, T, '', undefined, new Map(b)).find((p) => p.who === 'Ana')!
    // Ana has 10 hours a week: 6 until Friday.
    expect(of([])).toMatchObject({ planned: 26, over: [], tight: { need: 26, have: 6 } }); expect(of([[duct.key, 12], [wall.key, 8]])).toMatchObject({ planned: 6, free: 34, tight: null })
    const o = of([[duct.key, 19.5]]); expect([o.planned, o.unsaid, o.over.map((y) => y.hours)]).toEqual([10, 0, [16]]); expect(o.open).toEqual([duct, wall])
  })
  it('nobody is made up', () => { expect(peopleNow([], noExtras(), T)).toEqual([]) })
})

describe('when it will end', () => {
  const w = (l: Array<[number, number]>): Array<{ came: number; ended: number }> => l.map(([came, ended]) => ({ came, ended }))
  it('a range by its pace, and never one day', () => {
    const r = likelyEnd(20, w([[0, 0], [2, 4], [0, 5], [1, 3], [0, 6], [0, 4], [0, 5], [0, 5]]), T) as { from: string; to: string }
    expect(r.from > addDays(T, 21) && r.from < addDays(T, 45)).toBe(true); expect(r.to > r.from).toBe(true)
  })
  it('with little history it is not known, and with more coming in than going out there is no day', () => {
    expect(likelyEnd(5, w([[0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 4], [0, 4], [0, 4]]), T)).toBe('not-known'); expect(likelyEnd(5, w([[0, 1], [0, 1], [0, 1], [0, 1], [0, 1], [0, 0], [0, 0], [0, 0]]), T)).toBe('not-known')
    // Twelve things written down on the first day are the list, not a flood.
    expect(likelyEnd(4, w([[0, 0], [0, 0], [0, 0], [12, 0], [0, 2], [0, 2], [0, 2], [0, 2]]), T)).toMatchObject({ from: expect.any(String) as string })
    expect(likelyEnd(50, w(Array.from({ length: 8 }, () => [6, 3] as [number, number])), T)).toBe('growing')
  })
  it('says how it goes, with its reason', () => {
    const one = (l: Entry[], goal = ''): [string, string] => { const x = noExtras(); if (goal) x.goal.set('p', goal); const [p] = projectsNow(l, [{ id: 'p', name: 'Norte' }], x, T); return [p.health, p.why.what] }
    expect(one([])).toEqual(['unknown', 'no-goal']); expect(one([e()])).toEqual(['unknown', 'no-goal']); expect(one([e({ due: addDays(T, -1) })])).toEqual(['risk', 'late-things'])
    expect(one([e()], addDays(T, 30))).toEqual(['on-time', 'fits']); expect(one([e()], addDays(T, -1))).toEqual(['late', 'past-goal']); expect(one([e({ due: addDays(T, 40) })], addDays(T, 30))).toEqual(['risk', 'things-after'])
    const paced = [...Array.from({ length: 24 }, (_, k) => done(1 + k * 2)), ...Array.from({ length: 30 }, () => e())]
    expect(one(paced, addDays(T, 10))).toEqual(['late', 'after-goal']); expect(one([done(3)])).toEqual(['done', 'no-goal'])
  })
})
