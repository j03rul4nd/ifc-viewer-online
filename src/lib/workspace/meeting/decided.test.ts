// What was decided in a meeting is what is different now from when it was first
// touched there, and nothing else.
import { describe, expect, it } from 'vitest'
import type { Entry } from '../work/work-all'
import { noted, outcomesOf, readDecided, written, type Decided } from './decided'

const e = (key: string, x: Partial<Entry> = {}): Entry => ({ key, title: key, who: ['Pau'], due: '2026-12-22', col: 'todo', ...x }) as Entry
const map = (...l: Entry[]): Map<string, Entry> => new Map(l.map((x) => [x.key, x])), A = '2026-12-23T09:00:00.000Z', B = '2026-12-23T09:10:00.000Z'
const told = (l: readonly Decided[], ...now: Entry[]): unknown[] => outcomesOf(l, map(...now), (x) => x).map(({ e: x, at: _at, ...o }) => ({ key: x.key, ...o }))

describe('what was decided', () => {
  it('written, given and moved: each with what there was before', () => {
    let l = written([], 'new', A); l = noted(l, [[e('a'), { due: '2026-12-30' }], [e('b'), { who: ['Marta'] }]], A)
    expect(told(l, e('new'), e('a', { due: '2026-12-30' }), e('b', { who: ['Marta'] }), e('c', { who: ['Ana'] }))).toEqual([{ key: 'new', made: true }, { key: 'a', due: '2026-12-22' }, { key: 'b', who: ['Pau'] }])
  })
  it('changed twice it is once, as it ended, from how it was at first', () => {
    let l = noted([], [[e('a'), { who: ['Marta'] }]], A); l = noted(l, [[e('a', { who: ['Marta'] }), { who: ['Zoe'] }]], B); l = noted(l, [[e('a', { who: ['Zoe'] }), { due: '2026-12-31' }]], B)
    expect(l).toHaveLength(1); expect(l[0].at).toBe(B); expect(told(l, e('a', { who: ['Zoe'], due: '2026-12-31' }))).toEqual([{ key: 'a', who: ['Pau'], due: '2026-12-22' }])
  })
  it('undone it is not said, and neither is what was written and taken out', () => {
    expect(told(noted(written([], 'new', A), [[e('a'), { who: ['Marta'], due: '' }]], A), e('a'))).toEqual([])
  })
  it('what somebody changes elsewhere was not decided here, nor what has another change', () => {
    expect(told(noted([], [[e('a'), { who: ['Marta'] }], [e('b'), { title: 'x' }]], A), e('a', { due: '2027-01-01' }), e('b', { due: '2027-01-01' }))).toEqual([])
  })
  it('opened again it is said, and written and finished there too', () => {
    const l = noted(written([], 'new', A), [[e('a', { col: 'done' }), { col: 'todo' }]], A); expect(told(l, e('new', { col: 'done' }), e('a'))).toEqual([{ key: 'new', made: true, ended: true }, { key: 'a', again: true }])
  })
  it('whoever says their name in the middle is still who had it', () => {
    const l = noted([], [[e('a', { who: ['Nora'] }), { who: ['Nora'] }]], A); expect(outcomesOf(l, map(e('a', { who: ['m1'] })), (x) => (x === 'm1' ? 'Nora' : x))).toEqual([])
  })
  it('it is read again as it was, and what is broken is left out', () => { const l = noted(written([], 'n', A), [[e('a'), { who: [], due: '', col: 'done' }]], A); expect(readDecided(JSON.parse(JSON.stringify(l)))).toEqual(l); expect(readDecided([3, null, { key: 'a' }, { key: 'a', at: A, col: 'x', who: 3 }])).toEqual([{ key: 'a', at: A }]); expect(readDecided('x')).toEqual([]) })
})
