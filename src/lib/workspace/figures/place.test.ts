// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { answer } from './answer'
import { ask, askOf, textOf } from './ask'
import { sameIn } from './link'
import { asked, readFigure, spanBefore, writeFigure } from './place'
import type { Fact, FactSet } from './types'

const T = '2026-04-15'
describe('the large view in its address', () => {
  it('goes there and comes back whole, and leaves what is not of it', () => {
    const a = askOf('issues.open.week.discipline?project=h&last=12w&form=small')!, b = askOf('hours.booked.week?project=h')!, url = writeFigure({ ask: a, beside: ['before', b], start: true, together: true, at: '2026-04-06~S' }, '?preview=pricing&lang=es&late=1')
    expect(url).toMatch(/^work\/figures\?preview=pricing&lang=es&late=1&/); const p = readFigure(url.slice(url.indexOf('?')))
    expect([textOf(p.ask!), p.start, p.together, p.at]).toEqual([textOf(a), true, true, '2026-04-06~S']); expect(p.beside).toEqual(['before', b]); expect(writeFigure({}, url.slice(url.indexOf('?')))).toBe(url)
    expect(writeFigure({ ask: null, project: 'h' }, url.slice(url.indexOf('?')))).toBe('work/figures?preview=pricing&lang=es&late=1&project=h')
  })
  it('rubbish in it is not a question, and no more than four are together', () => { expect(readFigure('?ask=issues.nothing.week').ask).toBeNull(); expect(readFigure('?ask=issues.open.week&with=x&with=before').beside).toEqual(['before']); expect(readFigure(`?ask=issues.open.week${'&with=before'.repeat(9)}`).beside).toHaveLength(3) })
  it('the stretch before has as many whole weeks, or as many days', () => {
    expect(spanBefore({ last: 4, unit: 'week' }, T)).toEqual({ from: '2026-02-23', to: '2026-03-22' }); expect(spanBefore({ last: 1, unit: 'month' }, T)).toEqual({ from: '2026-03-01', to: '2026-03-31' })
    expect(spanBefore({ from: '2026-04-01', to: '2026-04-10' }, T)).toEqual({ from: '2026-03-22', to: '2026-03-31' }); expect(spanBefore('all', T)).toBeNull()
  })
  it('one stretch and the same steps for all; what cannot be asked like that is not put', () => {
    const l = asked({ ask: askOf('issues.open.week?project=h&last=4w')!, beside: [askOf('hours.booked.month?project=s')!, askOf('versions.score.version?stream=h/')!], start: false }, T)
    expect(l.map(textOf)).toEqual(['issues.open.week?project=h&last=4w', 'hours.booked.week?project=s&last=4w', 'versions.score.version?stream=h%2F&last=4w'])
  })
})
describe('the same place in another graph', () => {
  const f = (key: string, day: string): Fact => ({ key, day, value: 1, of: {} }), set = (o: Partial<FactSet> = {}): FactSet => ({ how: 'count', unit: 'things', facts: [f('a', '2026-03-02'), f('b', T)], ...o })
  const weeks = answer(ask('issues', 'opened', 'week'), set(), { today: T }), months = answer(ask('issues', 'opened', 'month'), set(), { today: T })
  const mark = (id: string, at: string) => ({ id, label: id, at: `${at}T10:00:00Z`, rules: 'k', stream: 'h/' }), versions = answer(ask('versions', 'score', 'version', { where: { stream: ['h/'] } }), set({ how: 'one', marks: [mark('a1', '2026-03-10'), mark('a2', '2026-04-08')] }), { today: T })
  it('the same week, the month it ends in, the version there was', () => {
    expect(sameIn(weeks, 2, weeks, false)).toBe(2); expect(sameIn(weeks, 0, months, false)).toBe(0); expect(months.steps[sameIn(weeks, 6, months, false)!].key).toBe('2026-04')
    expect(sameIn(weeks, 0, versions, false)).toBeNull(); expect(sameIn(weeks, 1, versions, false)).toBe(0); expect(sameIn(weeks, 6, versions, false)).toBe(1); expect(sameIn(versions, 1, weeks, false)).toBe(5)
  })
  it('in line, by its place', () => { expect(sameIn(weeks, 1, months, true)).toBe(1); expect(sameIn(weeks, 6, months, true)).toBeNull() })
  it('a kind that the other has not', () => { const x = (k: string) => answer(ask('issues', 'open', 'project'), set({ how: 'there', facts: [{ ...f('a', T), of: { project: k } }] }), { today: T }); expect(sameIn(x('h'), 0, x('s'), false)).toBeNull() })
})
