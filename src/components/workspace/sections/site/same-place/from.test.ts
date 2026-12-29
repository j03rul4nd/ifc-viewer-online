import { describe, expect, it } from 'vitest'
import type { Stood } from '../../../../../lib/evidence/same-place/viewpoints'
import { gather } from '../draw'
import { insteadOf, placesOf } from './from'

const at = (id: string, x: number, when: string | null, look: number | null): Stood => ({ id, level: 'L1', at: { x, y: 0 }, margin: 0, when, look })
const all = [at('a', 0, '2026-09-01T10:00:00', 0), at('b', 0.3, '2026-09-01T10:01:00', 90), at('c', 0.6, '2026-10-01T10:00:00', 5), at('far', 9, '2026-09-01T10:05:00', 0)]

describe('what takes the place of a photo that is not here any more', () => {
  const was = placesOf(all).of('a')!, without = (...ids: string[]) => placesOf(all.filter((s) => !ids.includes(s.id)))
  it('is of the same place, never of another one', () => { const x = insteadOf(was, 'a', without('a')); expect(['b', 'c']).toContain(x) })
  it('is the one that was seen, when it is still here', () => { expect(placesOf(all).of('a')!.list.map((s) => s.id)).toEqual(['a', 'b', 'c']) })
  it('is nobody, when the place has one photo left', () => { expect(insteadOf(was, 'a', without('a', 'b'))).toBeNull() })
  it('one that is alone is in no place', () => { expect(placesOf(all).of('far')).toBeNull() })
})

describe('the marks of the plan', () => {
  const id = (x: number): number => x
  it('the photos of one place are one mark there, however far the plan is brought near', () => {
    const place = { id: 'v', at: { x: 0.3, y: 0 } }, k = 500
    const g = gather([{ id: 'a', at: { x: 0, y: 0 }, place }, { id: 'b', at: { x: 0.6, y: 0 }, place }, { id: 'far', at: { x: 9, y: 0 } }], (x) => x * k, (y) => y * k, null)
    expect(g.map((m) => m.list.map((x) => x.id))).toEqual([['a', 'b'], ['far']]); expect(g[0].x).toBe(150)
  })
  it('without places, as it always was', () => { expect(gather([{ id: 'a', at: { x: 0, y: 0 } }, { id: 'b', at: { x: 400, y: 0 } }], id, id, null).length).toBe(2) })
})
