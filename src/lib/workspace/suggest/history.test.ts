import { describe, expect, it } from 'vitest'
import { addDays, type Entry } from '../work/work-all'
import { again, begun, dayUsually, gist, hoursUsually, labelsUsually, notExample, onlyProject, projectUsually, whoUsually } from './history'

// Sunday 27 December 2026.
const TODAY = '2026-12-27'
let k = 0
const e = (title: string, created: string, o: Partial<Entry> = {}): Entry => ({ key: `t-${++k}`, kind: 'task', n: k, title, who: [], by: 'm1', col: 'done', due: '', start: '', hours: 0, projectId: 'p', project: 'P', labels: [], high: false, after: [], rank: 0, created: `${created}T09:00:00.000Z`, updated: '', ended: '', talk: 0, of: { work: {} }, ...o } as unknown as Entry)

describe('what is usual here', () => {
  it('who has these, with how many times, and nothing with two cases', () => {
    const l = ['Ana', 'Ana', 'Ana', 'Marta'].map((w, i) => e(`Thing ${i}`, `2026-12-0${i + 1}`, { who: [w] }))
    expect(whoUsually(l, { projectId: 'p', kind: 'task' }, TODAY)).toEqual([{ value: 'Ana', n: 3, of: 4 }])
    expect(whoUsually(l.slice(0, 2), { projectId: 'p' }, TODAY)).toEqual([]); expect(whoUsually(l, { projectId: 'other' }, TODAY)).toEqual([])
  })
  it('the same thing said the same way counts before its project', () => {
    const l = [...['01', '08', '15'].map((d) => e(`Minutes ${d}/12`, `2026-12-${d}`, { who: ['Marta'] })), ...['20', '21', '22', '23'].map((d) => e(`Wall ${d}`, `2026-12-${d}`, { who: ['Ana'] }))]
    expect(gist('Minutes 08/12')).toBe('minutes'); expect(whoUsually(l, { projectId: 'p', title: 'Minutes 27/12' }, TODAY)[0]).toEqual({ value: 'Marta', n: 3, of: 3 }); expect(whoUsually(l, { projectId: 'p', title: 'Door' }, TODAY)[0].value).toBe('Ana')
  })
  it('in how many days: only the ones that are exactly as many, out of all, and never moved to another day', () => {
    const l = (days: number[]): Entry[] => days.map((n, i) => e(`T${i}`, '2026-12-01', { due: `2026-12-${String(1 + n).padStart(2, '0')}` }))
    expect(dayUsually(l([7, 7, 8, 7]), {}, TODAY)).toBeNull()
    // On a monday, seven days are another monday. The one of eight is not one of them.
    expect(dayUsually(l([7, 7, 8, 7]), {}, '2026-12-28')).toEqual({ value: '2027-01-04', n: 3, of: 4, days: 7 })
    // Tomorrow, the day after and the next one are three different days (Julia, 27 Dec).
    expect(dayUsually([0, 1, 2].map((n) => e(`J${n}`, '2026-12-27', { due: addDays('2026-12-27', n) })), {}, TODAY)).toBeNull()
    // The ones without a day count among the ones that were looked at.
    expect(dayUsually([...l([7, 7, 7]), ...[1, 2].map((n) => e(`N${n}`, '2026-12-02'))], {}, '2026-12-28')).toMatchObject({ n: 3, of: 5 })
    // Six days from Sunday is a Saturday, and none of them was: it is not moved, and nothing is said.
    expect(dayUsually(l([6, 6, 6]), {}, TODAY)).toBeNull()
    expect(dayUsually(l([1, 9, 20, 28]), {}, TODAY)).toBeNull(); expect(dayUsually(l([7, 7]), {}, TODAY)).toBeNull()
  })
  it('hours and labels', () => { const l = [2, 4, 3].map((hours, i) => e(`T${i}`, '2026-12-01', { hours, labels: ['mep'] })); expect(hoursUsually(l, {}, TODAY)?.value).toBe(3); expect(labelsUsually(l, {}, TODAY)).toEqual([{ value: 'mep', n: 3, of: 3 }]); expect(labelsUsually(l, { labels: ['mep'] }, TODAY)).toEqual([]) })
  it('in which project, only for the same thing', () => { const l = ['08', '15', '22'].map((d) => e(`Minutes ${d}`, `2026-12-${d}`)); expect(projectUsually(l, 'Minutes 29', TODAY)).toEqual({ value: 'p', n: 3, of: 3 }); expect(projectUsually(l, 'Doors', TODAY)).toBeNull(); expect(projectUsually(l, '', TODAY)).toBeNull() })
  it('what is old is not a custom', () => { expect(whoUsually(['Ana', 'Ana', 'Ana'].map((w, i) => e(`T${i}`, '2026-01-02', { who: [w] })), {}, TODAY)).toEqual([]) })
})
describe('again', () => {
  const week = (o: Partial<Entry> = {}): Entry[] => ['2026-12-07', '2026-12-14', '2026-12-21'].map((d, i) => e(`Site minutes ${i + 1}`, d, { who: ['Marta'], hours: 1, due: d.replace(/\d\d$/, (x) => String(Number(x) + 2)), ...o }))
  it('what is written every week, when its turn comes, without the number of the last one', () => { expect(again(week(), TODAY)).toEqual([{ title: 'Site minutes', every: 'week', times: 3, who: ['Marta'], projectId: 'p', labels: [], hours: 1, due: '2026-12-29' }]) })
  it('not before its turn, not if the last is still to be done, not with two, and not when it was left', () => {
    expect(again(week(), '2026-12-23')).toEqual([]); expect(again(week({ col: 'todo' }), TODAY)).toEqual([]); expect(again(week().slice(1), TODAY)).toEqual([]); expect(again(week(), '2027-02-20')).toEqual([])
    expect(again(['2026-12-01', '2026-12-04', '2026-12-21'].map((d) => e('Call', d)), TODAY)).toEqual([])
  })
})
it('the example is nobody’s custom, and never the project of what is written', () => {
  const l = ['08', '15', '22'].map((d) => e(`Minutes ${d}`, `2026-12-${d}`, { who: ['Ana'] })), ex = [{ id: 'p', example: true as const }]
  expect(onlyProject(ex)).toBe(''); expect(onlyProject([{ id: 'p' }])).toBe('p'); expect(onlyProject([{ id: 'p' }, { id: 'q' }])).toBe('')
  expect(projectUsually(notExample(l, ex, ''), 'Minutes 29', TODAY)).toBeNull(); expect(whoUsually(notExample(l, ex, ''), {}, TODAY)).toEqual([]); expect(whoUsually(notExample(l, ex, 'p'), {}, TODAY)).toHaveLength(1); expect(projectUsually(notExample(l, [{ id: 'p' }], ''), 'Minutes 29', TODAY)?.value).toBe('p')
})
it('what begins the same can be taken, once each and what was said most first', () => {
  const l = [e('Revisar la losa', '2026-12-01'), e('Revisar los conductos', '2026-12-03'), e('Revisar la losa', '2026-12-02'), e('Otra', '2026-12-02')]
  expect(begun(l, 'revi')).toEqual(['Revisar la losa', 'Revisar los conductos']); expect(begun(l, 're')).toEqual([]); expect(begun(l, 'Revisar la losa')).toEqual([])
})
