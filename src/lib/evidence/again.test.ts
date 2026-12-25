import { describe, expect, it } from 'vitest'
import { besides, changedBetween, isNear, matchOf, perWalk, sameRound } from './again'
import type { At, Walked } from './route'

const at = (x: number, y: number, o: Partial<At> = {}): At => ({ leg: 0, level: 'h', via: null, at: { x, y }, part: 0, margin: 4.5, going: null, ...o })
const plain = { floorOf: (l: string) => l }

it('of each walk, the best one and how many more', () => {
  const x = [{ w: 'a', d: 5 }, { w: undefined, d: 9 }, { w: 'a', d: 2 }, { w: 'b', d: 7 }, { w: 'a', d: 3 }]
  expect(perWalk(x, (q) => q.w, (p, q) => p.d - q.d)).toEqual([{ w: undefined, d: 9 }, { w: 'a', d: 2, more: 2 }, { w: 'b', d: 7, more: 0 }])
})
describe('the same place on another day', () => {
  it('is the nearest one of the same level', () => {
    expect(matchOf(at(10, 0), [at(0, 0), at(9, 1), at(10, 0, { level: 'd' }), null], plain)).toMatchObject({ k: 1, d: Math.SQRT2 })
  })
  it('a level written in two models is one', () => {
    expect(matchOf(at(10, 0), [at(10, 0, { level: 'h2' })], { floorOf: () => 'one' })?.k).toBe(0)
  })
  it('says how far when nobody passed near, and nothing when it did not go by that level', () => {
    const far = matchOf(at(0, 0), [at(30, 0), at(14, 0)], plain); expect(far).toMatchObject({ k: 1, d: 14 }); expect(isNear(far)).toBe(false)
    expect(matchOf(at(0, 0), [at(0, 0, { level: 'd' })], plain)).toBeNull(); expect(matchOf(at(0, 0), [], plain)).toBeNull(); expect(matchOf(null, [at(0, 0)], plain)).toBeNull()
  })
  it('on a stair, only what was on the same stair', () => {
    const on = (via: string, x: number): At => at(x, 0, { level: null, via })
    expect(matchOf(on('m4', 5), [on('e1', 5), on('m4', 7), at(5, 0)], plain)?.k).toBe(1)
  })
  it('rather in the same room than through its wall, and says when there is no other', () => {
    const w = { ...plain, roomOf: (_l: string, x: number) => (x < 10 ? 'a' : 'b') }
    expect(matchOf(at(9, 0), [at(10.5, 0), at(5.5, 0)], w)).toMatchObject({ k: 1, apart: false })
    expect(matchOf(at(9, 0), [at(10.5, 0), at(2, 0)], w)).toMatchObject({ k: 0, apart: true })
  })
  it('of two that are as near, the one whose place is known better', () => {
    expect(matchOf(at(10, 0), [at(10, 0.5, { margin: 8 }), at(11, 0, { margin: 0.5 })], plain)?.k).toBe(1)
  })
  it('first the walk before, then the ones after, and never one without its way', () => {
    const w = (id: string, day: string, legs = 1): Walked => ({ id, day, legs: Array(legs).fill({ level: 'h', via: null, path: [] }) }) as unknown as Walked
    const l = [w('old', '2026-11-02'), w('me', '2026-12-14'), w('next', '2026-12-15'), w('last', '2026-12-07'), w('empty', '2026-12-13', 0)]
    expect(besides(l[1], l).map((x) => x.id)).toEqual(['last', 'old', 'next'])
  })
  it('what changed in the project: new, other and gone; and when it is not known', () => {
    const m = (o: Record<string, string>): Map<string, string> => new Map(Object.entries(o))
    expect(changedBetween(m({ a: 'a1', s: 's1', x: 'x1' }), m({ a: 'a1', s: 's2', p: 'p1' }))).toEqual([{ stream: 's', from: 's1', to: 's2' }, { stream: 'x', from: 'x1', to: null }, { stream: 'p', from: null, to: 'p1' }])
    expect(changedBetween(m({ a: 'a1' }), m({ a: 'a1' }))).toEqual([]); expect(changedBetween(m({}), m({ a: 'a1' }))).toBeNull()
  })
})

it('the panoramas and the video of one night are one round, and it is not compared with itself', () => {
  const n = (a: string, b: string): [string, string] => [`2026-12-23T${a}`, `2026-12-23T${b}`]
  expect(sameRound(n('01:31:00', '01:52:00'), n('01:30:40', '01:51:00'))).toBe(true); expect(sameRound(n('01:31:00', '01:52:00'), n('01:50:00', '02:20:00'))).toBe(false); expect(sameRound(null, n('01:31:00', '01:52:00'))).toBe(false)
})
