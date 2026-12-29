import { describe, expect, it } from 'vitest'
import type { Event, Issue } from '../issues/model'
import type { Delivery, Project } from '../projects/model'
import { goingOf, median, movesOf, stillest } from './going'

const at = (d: number, h = 9): string => new Date(Date.UTC(2026, 10, d, h)).toISOString()
const v = (n: number, day: number, stream?: string): Delivery => ({ id: `${stream ?? ''}${n}`, label: `v${n}`, at: at(day), ...(stream ? { stream } : {}) }) as Delivery
const P = (...deliveries: Delivery[]): Project => ({ id: 'p', name: 'House', discipline: 'A', deliveries }) as unknown as Project
let n = 0
/** Written on a day, and then what it became, each on its day. */
const issue = (day: number, then: Array<[number, string]> = [], o: Partial<Issue> = {}): Issue => {
  const events: Event[] = [{ at: at(day), by: 'Ana', what: 'created' }, ...then.map(([d, to]): Event => ({ at: at(d), by: 'Ana', what: 'status', to }))]
  return { guid: `g${++n}`, n, title: `t${n}`, projectId: 'p', created: at(day), status: then.length ? then[then.length - 1][1] : 'open', events, comments: [], elements: [], viewpoints: [], origin: { deliveryId: '1', label: 'v1', rule: 'r', checkKey: 'k' }, ...o } as Issue
}

describe('how it goes', () => {
  it('each version has what was found and closed while it was the last one, and what it left', () => {
    const p = P(v(1, 1), v(2, 10), v(3, 20)), l = [issue(2, [[12, 'resolved'], [13, 'closed']]), issue(3, [[11, 'closed'], [21, 'open']]), issue(12), issue(22, [[23, 'closed']])]
    const [g] = goingOf(p, l); expect(g.turns.map((t) => [t.label, t.opened, t.closed, t.open])).toEqual([['v1', 2, 0, 2], ['v2', 1, 2, 1], ['v3', 2, 1, 2]]); expect([g.open, g.closed]).toEqual([2, 2]); expect(g.turns[2].open).toBe(g.open)
  })
  it('how long it takes is said from five, up to the day it was closed for good', () => {
    const four = [1, 2, 3, 4].map((d) => issue(1, [[1 + d, 'closed']])); expect(goingOf(P(v(1, 1)), four)[0]).toMatchObject({ days: null, timed: 4 })
    const back = issue(1, [[2, 'closed'], [3, 'open'], [21, 'closed']]); expect(goingOf(P(v(1, 1)), [...four, back])[0]).toMatchObject({ days: 3, timed: 5 })
    expect(median([1, 9])).toBe(5)
  })
  it('one that came closed from another program is closed, and does not say how long it took', () => {
    const came = (status: Issue['status'], then: Array<[number, string]> = []): Issue => ({ ...issue(5, then), status, events: [{ at: at(5), by: 'x', what: 'imported' }, ...then.map(([d, to]): Event => ({ at: at(d), by: 'x', what: 'status', to }))] })
    expect(movesOf(came('closed'))).toEqual([]); expect(movesOf(came('open', [[7, 'open']])).map((m) => m.open)).toEqual([true]); expect(movesOf(came('closed', [[7, 'closed']])).map((m) => m.open)).toEqual([true, false])
    expect(goingOf(P(v(1, 1)), [came('closed')])[0]).toMatchObject({ open: 0, closed: 1, timed: 0, turns: [{ opened: 0, closed: 0, open: 0 }] })
  })
  it('disciplines apart; a crossing is of two, a photo of none; a discipline without issues is not told', () => {
    const p = P(v(1, 1), v(1, 1, 'S'), v(1, 1, 'M')), l = [issue(2), issue(2, [], { origin: { deliveryId: 'S1', label: 'v1', rule: 'r', checkKey: 'k' } }), issue(2, [], { origin: undefined }), issue(2, [], { origin: undefined, clash: { cause: 'c', pairs: ['S|a~M|b'] } }), issue(2, [], { projectId: 'other' })]
    expect(goingOf(p, l).map((g) => (typeof g.of === 'string' ? g.of : g.of.stream))).toEqual(['', 'S', 'between', 'none']); expect(goingOf(p, [])).toEqual([])
  })
  it('the one that has been still for the longest, from a week, and a comment is a move', () => {
    const now = Date.parse(at(28)), old = issue(1, [], { comments: [{ guid: 'c', at: at(26), by: 'B', text: 'x' }] }), quiet = issue(10), done = issue(1, [[2, 'closed']])
    expect(stillest(P(v(1, 1)), [old, quiet, done], now)).toMatchObject({ days: 18, issue: { n: quiet.n } }); expect(stillest(P(v(1, 1)), [old, issue(22)], now)).toBeNull()
  })
})
