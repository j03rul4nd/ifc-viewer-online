// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { areaOf, crosses, heartOf, inside, isIn, mayBeIn, notEntered, onePlaceEach, placeOf, placeUnder, ringOf, toEdge } from './rooms'

const lines = (...p: number[][]): number[] => p.flatMap((a, i) => [...a, ...p[(i + 1) % p.length]])
it('the places where the way does not enter', () => {
  const p = (id: string, x: number) => ({ id, name: id, ring: [x, 0, x + 4, 0, x + 4, 4, x, 4] }) as unknown as Parameters<typeof notEntered>[0][number], rooms = [p('a', 0), p('b', 10), p('c', 20)], leg = (level: string | null, ...path: Array<[number, number]>) => ({ level, path })
  // It crosses the second one without a corner in it.
  expect(notEntered(rooms, [leg('g', [2, 2], [16, 2]), leg(null), leg('h', [21, 1], [22, 1])], ['g'])!.map((r) => r.id)).toEqual(['c'])
  expect(notEntered(rooms, [leg('g', [12, 4.3])], ['g'])!.map((r) => r.id)).toEqual(['a', 'c']); expect(notEntered(rooms, [leg('h', [2, 2])], ['g'])).toBeNull()
})
describe('rooms', () => {
  it('an L comes out as its six corners, whatever the order of the cut', () => {
    const L = [[0, 0], [2, 0], [4, 0], [4, 2], [2, 2], [2, 5], [0, 5]], s = lines(...L), mixed = [16, 4, 24, 0, 8, 20, 12].flatMap((k, i) => (i % 2 ? [s[k + 2], s[k + 3], s[k], s[k + 1]] : s.slice(k, k + 4))), r = ringOf(mixed)!
    expect([r.length / 2, areaOf(r)]).toEqual([6, 14])
    expect([inside(r, { x: 3, y: 1 }), inside(r, { x: 3, y: 3 }), inside(r, { x: 1, y: 4.9 })]).toEqual([true, false, true])
  })
  it('its name goes inside, also where its middle is not', () => {
    const c = [0, 0, 10, 0, 10, 1, 1, 1, 1, 9, 10, 9, 10, 10, 0, 10], h = heartOf(c)
    expect(inside(c, { x: 5, y: 5 })).toBe(false); expect(inside(c, h)).toBe(true); expect(h.room).toBeGreaterThan(0.45)
    expect(toEdge(c, { x: 5, y: 0.25 })).toBeCloseTo(0.25)
  })
  it('of a room with a shaft, the outside; what does not close is no room', () => {
    expect(areaOf(ringOf([...lines([1, 1], [2, 1], [2, 2], [1, 2]), ...lines([0, 0], [5, 0], [5, 4], [0, 4])])!)).toBe(20)
    expect(ringOf([0, 0, 1, 0, 1, 0, 1, 1])).toBeNull(); expect(ringOf([])).toBeNull()
  })
  it('says a room only when the place is known well enough', () => {
    const p = placeOf({ g: 'k', name: 'Kitchen', code: 'A1', storey: 'G', ring: [0, 0, 4, 0, 4, 4, 0, 4] })
    expect([isIn(p, { x: 2, y: 2 }, 0.5), isIn(p, { x: 0.2, y: 2 }, 0.5), isIn(p, { x: 2, y: 2 }, 8), isIn(p, { x: 2, y: 2 }, null), isIn(p, { x: 5, y: 2 }, 0.5)]).toEqual(['sure', 'maybe', null, null, null])
    expect([mayBeIn(p, { x: 2, y: 2 }, 8), mayBeIn(p, { x: 9, y: 2 }, 8), mayBeIn(p, { x: 20, y: 2 }, 8), mayBeIn(p, { x: 2, y: 2 }, 0.5), mayBeIn(p, { x: 2, y: 2 }, null)]).toEqual([true, true, false, false, true])
  })
  it('one room of two disciplines is one, and under a point the smallest wins', () => {
    const room = (g: string, name: string, ring: number[]) => placeOf({ g, name, code: '', storey: 'G', ring }), l = onePlaceEach([room('a', 'Hall', [0, 0, 10, 0, 10, 10, 0, 10]), room('b', 'Hall', [0.1, 0, 10, 0, 10, 10, 0.1, 10]), room('c', 'Lift', [4, 4, 6, 4, 6, 6, 4, 6]), room('d', 'Hall', [20, 0, 30, 0, 30, 10, 20, 10])])
    expect(l.map((x) => x.id)).toEqual(['a', 'c', 'd']); expect(placeUnder(l, { x: 5, y: 5 })?.id).toBe('c'); expect(placeUnder(l, { x: 15, y: 5 })).toBeNull()
  })
  it('knows an outline that crosses itself', () => { expect([crosses([0, 0, 4, 0, 4, 4, 0, 4]), crosses([0, 0, 4, 4, 4, 0, 0, 4]), crosses([0, 0, 4, 0, 2, 3])]).toEqual([false, true, false]) })
})
