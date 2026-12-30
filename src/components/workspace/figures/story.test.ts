// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { answer } from '../../../lib/workspace/figures/answer'
import { askOf } from '../../../lib/workspace/figures/ask'
import { readFigure } from '../../../lib/workspace/figures/place'
import type { Decision } from '../../../lib/workspace/decide/types'
import type { Fact } from '../../../lib/workspace/figures/types'
import { namesPeople } from './ForPaper'
import { cellOf, type Column } from './FigureTable'
import { tableOf } from './picture'
import { figOf } from './strings'
import { decidedDays } from './versions'
import { sayOf } from './words'

const d = (id: string, at: string, o: Partial<Decision> = {}): Decision => ({ id, at, what: 'accept', ...o }) as Decision
describe('what goes with a graph', () => {
  it('a decision kept in two lines is one, and one that was taken back is none', () => {
    expect(decidedDays([d('a', '2026-04-01T12:00:00.000Z'), d('b', '2026-04-01T12:00:00.000Z'), d('c', '2026-04-02T12:00:00.000Z'), d('u', '2026-04-03T12:00:00.000Z', { what: 'undo', of: 'c' }), d('e', '2026-04-04T12:00:00.000Z', { what: 'later' })])).toEqual(['2026-04-01', '2026-04-04'])
  })
  it('the table is the same numbers, and what is not known is an empty cell and not a nought', () => {
    const facts: Fact[] = [{ key: 'a', day: '2026-03-24', value: 1, of: { project: 'h' } }, { key: 'b', day: '2026-03-31', until: '2026-04-07', value: 1, of: { project: 'h' } }], a = answer(askOf('issues.open.week?project=h&last=5w')!, { how: 'there', unit: 'things', facts, since: { h: '2026-03-23' } } as never, { today: '2026-04-15' }), say = sayOf(a, figOf('en'), (_, k) => k)
    const c: Column = { key: 'n', name: 'Open\tissues', a, say, s: 0, at: (i) => i, hold: () => undefined }, l = tableOf('Week', [c], a.steps.map((_, i) => say.step(i))).split('\n').map((r) => r.split('\t'))
    expect(l[0]).toEqual(['Week', 'Open issues']); expect(l.slice(1).map((r) => r[1])).toEqual(a.series[0].values.map((v) => (v === null ? '' : `${v}`))); expect(l[1][1]).toBe(''); expect(cellOf(c, 0)).toBe('–')
  })
  it('says which ones name people, also the one beside', () => {
    expect(['issues.open.week', 'tasks.late.person', 'issues.open.week.person', 'issues.open.week&person=Ana', 'issues.open.week&with=hours.booked.week.person'].map((s) => namesPeople(readFigure(`?ask=${s}&project=h`)))).toEqual([false, true, true, true, true])
  })
  it('over more than a year the axis says the year', () => {
    const say = (last: string): string => { const a = answer(askOf(`issues.open.week?project=h&last=${last}`)!, { how: 'there', unit: 'things', facts: [{ key: 'a', day: '2024-01-02', value: 1, of: { project: 'h' } }] } as never, { today: '2026-04-15' }); return sayOf(a, figOf('en'), (_, k) => k).axis(1) }
    expect(say('100w')).toMatch(/^\w{3} 2024$/); expect(say('8w')).toMatch(/^Mar 2$/)
  })
})
