// The meeting with an option that nobody has chosen. By hand, of the house of
// ./../issues/aside-truth: of the project, one late, one ended and one to do; of
// the option, one late, one ended and one to do. None of its three is in a list,
// nor in a number, of the project; and none is lost.
import { describe, expect, it } from 'vitest'
import { ISSUES, WALL } from '../issues/aside-truth'
import { asideOf } from '../issues/model'
import type { Project } from '../projects/model'
import { goingOf, stillest } from '../round/going'
import type { Entry } from '../work/work-all'
import { turns, whole } from './meeting'
import { agendaOf } from './points'

const TODAY = '2026-12-23', SINCE = '2026-12-22T09:30:00.000Z'
const one = (key: string, e: Partial<Entry> = {}): Entry => ({ key, kind: 'issue', n: 1, title: key, who: ['Eva'], by: 'm1', col: 'todo', due: '', start: '', hours: 0, projectId: 'wall', project: 'House', labels: [], high: false, after: [], rank: 0, created: '2026-12-01T10:00:00.000Z', updated: '2026-12-01T10:00:00.000Z', ended: '', talk: 0, of: {}, ...e }) as unknown as Entry
const three = (k: string, o: Partial<Entry> = {}): Entry[] => [one(`${k} late`, { due: '2026-12-20', ...o }), one(`${k} ended`, { col: 'done', ended: '2026-12-22T12:00:00.000Z', ...o }), one(`${k} to do`, o)]
const all = [...three('house'), ...three('option', { aside: 'A~oB' })], keys = (l: readonly Entry[]): string[] => l.map((e) => e.key)

describe('of an option that nobody has chosen', () => {
  it('together: apart, and what is only for later is not said, as with the rest', () => {
    const s = whole(all, SINCE, TODAY); expect([keys(s.late), keys(s.ended), keys(s.rest)]).toEqual([['house late'], ['house ended'], ['house to do']]); expect(keys(s.aside)).toEqual(['option late', 'option ended'])
  })
  it('in the turn of its person: all three, apart; and who has nothing else has a turn', () => {
    const [eva] = turns(all, { by: 'people', since: SINCE, today: TODAY, name: (x) => x }); expect([keys(eva.late), keys(eva.ended), keys(eva.aside)]).toEqual([['house late'], ['house ended'], ['option late', 'option to do', 'option ended']])
    expect(turns(three('option', { aside: 'A~oB', who: ['Pau'] }), { by: 'people', since: SINCE, today: TODAY, name: (x) => x }).map((t) => t.id)).toEqual(['Pau'])
  })
  it('in what has to be decided: how many need no meeting is of the project, and what is late of it goes the last', () => {
    const a = agendaOf({ entries: [...all, one('serious', { high: true, who: [] })], today: TODAY }); expect(a.alone).toBe(1); expect(a.points.map((p) => p.key)).toEqual(['house late', 'serious', 'option late'])
  })
})
describe('how it goes', () => {
  it('its issues are in no discipline, and one that two of them lost is of the two', () => {
    const p = WALL as Project, n = (of: string): number => goingOf(p, ISSUES).filter((g) => (typeof g.of === 'string' ? g.of : g.of.stream) === of).reduce((k, g) => k + g.open + g.closed, 0), apart = ISSUES.filter((i) => asideOf(i, p) !== null).length
    expect(apart).toBeGreaterThan(0); expect(n('aside')).toBe(apart); expect(goingOf(p, ISSUES).reduce((k, g) => k + g.open + g.closed, 0)).toBe(ISSUES.length)
    const lost = { ...ISSUES[0], guid: 'lost', origin: undefined, clash: undefined, lost: [{ pair: 'A|w~S|b' }] } as unknown as (typeof ISSUES)[number]; expect(goingOf(p, [lost]).map((g) => g.of)).toEqual(['between'])
    const own = ISSUES.filter((i) => asideOf(i, p) !== null); expect(stillest(p, own, Date.parse('2027-12-01'))).toBeNull()
  })
})
