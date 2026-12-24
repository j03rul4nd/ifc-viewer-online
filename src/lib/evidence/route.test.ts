import { describe, expect, it } from 'vitest'
import type { Joined } from './connectors'
import type { LevelFloor } from './levels'
import { crossed, doubtful, DRAWN_M, lengthOf, missingFeet, moving, placeAt, SMALL, stillOf, unlike, type Route } from './route'

const floor = (key: string): LevelFloor => ({ key, name: key, z: 0, of: [], ids: [key], text: key }), M4 = { id: 'm4', at: [{ level: 'd', x: 30, y: 0, floor: floor('d') }, { level: 'h', x: 20, y: 0, floor: floor('h') }] } as unknown as Joined
const shots = (...t: number[]): Route['shots'] => t.map((x) => ({ proof: `p${x}`, t: x })), r = (o: Partial<Route>): Route => ({ name: '', day: '', set: null, shots: shots(0, 50, 100), legs: [{ level: 'h', via: null, path: [[0, 0], [20, 0]] }], pins: [], still: [], north: null, ...o })
const legs: Route['legs'] = [{ level: 'h', via: null, path: [[0, 0], [20, 0]] }, { level: null, via: 'm4', path: [] }, { level: 'd', via: null, path: [[30, 0], [30, 40]] }]

describe('a walk by its hours', () => {
  it('nothing drawn, nothing said', () => { expect(placeAt(r({ legs: [] }))).toBeNull() })
  it('from the first picture to the last one, and which way it goes', () => { const at = placeAt(r({}))!; expect([at(0).at, at(50).at, at(100).at, at(50).going]).toEqual([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 20, y: 0 }, 90]) })
  it('the seconds it was still are not way', () => { const at = placeAt(r({ still: [[50, 90]] }))!; expect(at(50).at!.x).toBeCloseTo(16.67, 1); expect(at(90).at!.x).toBeCloseTo(16.67, 1); expect(moving([[50, 90]], 100)).toBe(60) })
  it('goes down the escalator, also when a level has no height', () => {
    const at = placeAt(r({ legs, pins: [{ t: 20, leg: 1, s: 0 }, { t: 60, leg: 1, s: 1 }] }), [M4])!
    expect(at(10)).toMatchObject({ level: 'h', at: { x: 10, y: 0 } }); expect(at(40)).toMatchObject({ level: null, via: 'm4', part: 0.5, at: { x: 25, y: 0 }, going: null }); expect(at(80)).toMatchObject({ level: 'd', at: { x: 30, y: 20 }, going: 0 })
  })
  it('the margin grows away from an hour that was said, and is never less than what one draws', () => { const at = placeAt(r({ pins: [{ t: 50, leg: 0, s: 10 }] }))!; expect(at(50).margin).toBe(DRAWN_M); expect(at(25).margin).toBeGreaterThan(at(45).margin) })
  it('before the first and after the last it does not go out of the way', () => { const at = placeAt(r({}))!; expect([at(-10).at!.x, at(500).at!.x]).toEqual([0, 20]) })
  it('two hours that go against the way', () => { expect(crossed(r({ pins: [{ t: 20, leg: 0, s: 15 }, { t: 40, leg: 0, s: 5 }] })).map((p) => p.t)).toEqual([40]) })
  it('asks for the feet of what it goes down', () => { expect(missingFeet(r({ legs, pins: [{ t: 20, leg: 1, s: 0 }] }))).toEqual([{ leg: 1, end: 1 }]) })
  it('and for the picture it knows least of', () => { const l = r({ legs: [{ level: 'h', via: null, path: [[0, 0], [200, 0]] }] }); expect(doubtful(l)?.proof).toBe('p50'); expect(doubtful(r({}), [], 8)).toBeNull(); expect(lengthOf(l.legs[0])).toBe(200) })
})
describe('stops, by the pictures', () => {
  const pic = (seed: number, turn = 0): Uint8Array => Uint8Array.from({ length: SMALL.w * SMALL.h }, (_, i) => { const x = ((i % SMALL.w) + turn) % SMALL.w, y = Math.floor(i / SMALL.w); return 128 + 90 * Math.sin((x * seed) / 3) * Math.cos((y * seed) / 5) })
  it('the same place looking another way is the same place', () => { expect(unlike(pic(1), pic(1, 13))).toBeLessThan(1); expect(unlike(pic(1), pic(2))).toBeGreaterThan(20) })
  it('three in a row are one stop', () => { expect(stillOf([[0, 1], [10, 2], [20, 2], [40, 2], [50, 3]].map(([t, s]) => ({ t, small: pic(s, t) })), 8)).toEqual([[10, 40]]) })
})
