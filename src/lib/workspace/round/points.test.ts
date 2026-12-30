import { describe, expect, it } from 'vitest'
import { pointOf, sameRules } from './points'
import type { RoundItem } from './types'

const d = { id: 'd1', label: 'v1', at: '2026-12-01' }, item = (id: string, state: RoundItem['state'], more: object = {}): RoundItem => ({ id, state, rule: 'R', severity: 'error', ...more }) as unknown as RoundItem
describe('the points of a trend', () => {
  it('count what the version has now, and the value is the length of the list', () => {
    const p = pointOf(d, { items: [item('a', 'new'), item('b', 'same'), item('c', 'fixed'), item('e', 'gone'), item('f', 'unknown'), item('g', 'unknown', { old: true }), item('h', 'same', { why: 'list-cut', count: { before: 1, after: 3 } })] })
    expect(p.things).toEqual(['a', 'b', 'f', 'h#0', 'h#1', 'h#2']); expect(p.value).toBe(6)
  })
  it('say a nought only when it is known, and a gap when it is not', () => {
    expect(pointOf(d, { items: [] }).value).toBe(0); expect(pointOf(d, null).value).toBeNull(); expect(pointOf(d, { items: [item('a', 'new')], cut: true }).value).toBeNull()
  })
  it('only join versions checked with the same rules', () => {
    expect(sameRules(['x', 'y', 'x', 'x'].map((checkKey, n) => ({ checkKey, n }))).map((x) => x.n)).toEqual([2, 3]); expect(sameRules([])).toEqual([])
  })
})
