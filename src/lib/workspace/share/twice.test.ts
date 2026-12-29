import { describe, expect, it } from 'vitest'
import { mergeIssues, newIssue, patchIssue } from '../issues/model'
import { createWork } from '../work/model'
import { mergeWork } from '../projects/written'
import { changedIn } from './came'
import { joinTwice, shortOf, stillTwice, twiceIn, type Values } from './twice'

const v = (title: string, due = ''): Values => new Map([['i|a', { title, due, text: '', state: 'open', who: '', priority: 'normal' }]])
const who = (): string => 'Ana Ferrer', at = '2026-12-27T10:00:00.000Z'
describe('the same field changed by two at once', () => {
  const was = shortOf(v('Crack'))
  it('asks once, with the two values and whose the other one is', () => {
    expect(twiceIn(was, v('Crack in the slab'), v('Crack, level 2'), who, at)).toEqual([{ thing: 'i|a', field: 'title', mine: 'Crack in the slab', theirs: 'Crack, level 2', by: 'Ana Ferrer', at }])
  })
  it('asks nothing when only one changed it, when both put the same, or in different fields', () => {
    for (const [mine, theirs] of [[v('Crack'), v('X')], [v('X'), v('Crack')], [v('X'), v('X')], [v('X'), v('Crack', '2027-01-04')]] as const) expect(twiceIn(was, mine, theirs, who, at)).toEqual([])
  })
  it('asks nothing the first time, or of a thing that was not there', () => { expect(twiceIn(undefined, v('A'), v('B'), who, at)).toEqual([]); expect(twiceIn({}, v('A'), v('B'), who, at)).toEqual([]) })
  it('goes on asking when somebody writes again, about what is written now', () => {
    const l = twiceIn(was, v('A'), v('B'), who, at)
    expect(stillTwice(l, v('B'))).toHaveLength(1); expect(stillTwice(l, v('A'))).toHaveLength(1); expect(stillTwice(l, v('C'))).toMatchObject([{ mine: 'A', theirs: 'C' }]); expect(stillTwice(l, v('C'), 'mine')).toMatchObject([{ mine: 'C', theirs: 'B' }]); expect(stillTwice(l, new Map())).toEqual([])
    expect(joinTwice(l, twiceIn(was, v('A'), v('D'), who, at)).map((x) => x.theirs)).toEqual(['D'])
  })
  it('knows what came', () => { expect(changedIn(v('A'), v('B', '2027-01-04'))).toEqual(['i|a|title', 'i|a|due']); expect(changedIn(v('A'), v('A'))).toEqual([]); expect(changedIn(new Map(), v('A'))).toEqual(['i|a|title']) })
  it('written in the same thousandth, both computers end with the same', () => {
    const i = newIssue({ title: 'Crack' }, 1, 'Ana', '2026-12-27T09:00:00.000Z')!, a = patchIssue(i, { title: 'A', due: '2027-01-04' }, 'Ana', at), b = patchIssue(i, { title: 'B', due: '2027-01-05' }, 'Leo', at)
    const [x] = mergeIssues([a], [b], () => 9), [y] = mergeIssues([b], [a], () => 9); expect([x.title, x.due]).toEqual([y.title, y.due])
    const [, w] = createWork([], { title: 'Doors', author: 'm1' }, '2026-12-27T09:00:00.000Z'), c = { ...w, body: 'one', updated: at }, d = { ...w, body: 'two', updated: at }
    expect(mergeWork([c], [d])[0].body).toBe(mergeWork([d], [c])[0].body)
  })
})
