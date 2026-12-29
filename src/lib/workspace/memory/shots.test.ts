import { describe, expect, it } from 'vitest'
import type { Said } from '../../evidence/types'
import { between } from './between'
import { at, dayN, made, photo, said } from './made'
import { MOST_SHOTS, shotsOf } from './shots'

const base = made('Europe/Lisbon'), link = (to: string): Said => said({ what: 'link', value: { to: 'proof', id: to }, from: 'person' }, `l${to}`)
const p = (id: string, n: number, floor: string, more: Said[] = []) => photo(id, `${dayN(n)}T10:00:00`, at(n, '11:00'), floor, more)
const of = (proofs: ReturnType<typeof p>[], a = 7, b = 9) => { const m = { ...base, proofs, rows: [] }; return shotsOf(m, between(m, dayN(a), dayN(b))) }

describe('the photos that tell a few days', () => {
  it('of the made week: one of each floor, and with room the rest', () => {
    const m = made('Europe/Lisbon'), r = shotsOf(m, between(m, dayN(3), dayN(9)))
    expect(r.shots.map((s) => `${s.floor} ${s.id}`)).toEqual(['Level 1 p1', 'Level 1 p2', 'Level 1 p4', 'Level 2 p3']); expect(r.rest).toBe(0)
  })
  it('the one of before goes beside, and it is the last one before those days', () => {
    const r = of([p('old', 1, 'Level 1'), p('mid', 3, 'Level 1'), p('new', 8, 'Level 1', [link('old'), link('mid')])])
    expect(r.shots).toEqual([{ id: 'new', day: dayN(8), floor: 'Level 1', note: '', before: { id: 'mid', day: dayN(3) } }]); expect(r.rest).toBe(0)
  })
  it('one taken somewhere else is told apart: it is neither shown, nor beside, nor among the rest', () => {
    const proofs = [p('old', 1, 'Level 1'), p('new', 8, 'Level 1', [link('old')]), p('off', 8, 'Level 2')], m = { ...base, proofs, rows: [] }, r = shotsOf(m, between(m, dayN(7), dayN(9)), new Set(['old', 'off']))
    expect(r.shots.map((s) => [s.id, s.before])).toEqual([['new', undefined]]); expect([r.rest, r.far]).toEqual([0, 1])
  })
  it('two of the same place in those days are one card', () => {
    const r = of([p('a', 7, 'Level 1'), p('b', 9, 'Level 1', [link('a')])])
    expect(r.shots.map((s) => [s.id, s.before?.id])).toEqual([['b', 'a']])
  })
  it('when there are many, each floor has its own and the rest are counted', () => {
    const r = of([...Array.from({ length: 20 }, (_, k) => p(`x${String(k).padStart(2, '0')}`, 8, 'Level 1')), p('only', 7, 'Level 2')])
    expect(r.shots).toHaveLength(MOST_SHOTS); expect(r.shots.some((s) => s.id === 'only')).toBe(true); expect(r.rest).toBe(13)
  })
  it('a week with no photos', () => { expect(of([], 7, 9)).toEqual({ shots: [], rest: 0, far: 0 }) })
})
