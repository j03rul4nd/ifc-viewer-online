import { describe, expect, it } from 'vitest'
import { carried, carryOf, nothingIn } from './carry'
import type { Pair } from './place'
import type { Row } from './rows'
import type { Proof, SiteMap } from './types'

// The truth, by hand: the drawing was laid with a length alone (its corner is the zero, 100 m wide, not turned).
// On the model its corner is at (500, 200) and it is turned a quarter against the clock.
const was: Pair[] = [{ from: { x: 0, y: 0 }, to: { x: 0, y: 0 } }, { from: { x: 1, y: 0 }, to: { x: 100, y: 0 } }]
const now: Pair[] = [{ from: { x: 0, y: 0 }, to: { x: 500, y: 200 } }, { from: { x: 1, y: 0 }, to: { x: 500, y: 300 } }]
const near = (p: { x: number; y: number }, x: number, y: number): void => { expect(p.x).toBeCloseTo(x, 6); expect(p.y).toBeCloseTo(y, 6) }
const T0 = '2026-01-01T10:00:00Z', MODEL = '2026-02-01T10:00:00Z', T2 = '2026-02-02T10:00:00Z', on = { ids: ['lv1', 'Andén'], floorOf: () => 'lv1' }
const photo = (id: string, said: unknown[]): Proof => ({ id, said: said.map((s, i) => ({ id: `${id}${i}`, at: T0, by: 'S', ...(s as object) })) }) as unknown as Proof
const row = (id: string, kind: string, set: object, at = T0): Row => ({ v: 1, id, projectId: 'p', kind, said: [{ id: `${id}0`, at, by: 'S', from: 'person', set }] }) as unknown as Row
const c = carryOf(was, now)!

describe('a drawing that is laid again on a model', () => {
  it('ten metres to its right are ten metres up, and the east is the north', () => {
    near(c.move({ x: 10, y: 0 }), 500, 210); near(c.move({ x: 10, y: -20 }), 520, 210); expect(c.turn).toBeCloseTo(-90); expect(c.scale).toBeCloseTo(1)
  })
  it('in the same place there is nothing to carry', () => { expect(carryOf(was, was)).toBeNull(); expect(carryOf(was, [])).toBeNull() })
  it('takes the photos of before the model, with where they look', () => {
    const x = carried(c, on, [photo('a', [{ what: 'where', value: { x: 10, y: -20 }, d: '', margin: 0.5 }, { what: 'look', value: 90, margin: 10 }]), photo('b', [{ what: 'where', value: { x: 1, y: 1 }, d: 'v1', margin: 0.5 }])], null, [], MODEL, 'v1')
    expect([...x.photos.keys()]).toEqual(['a']); const [w, l] = x.photos.get('a')! as unknown as [{ value: { x: number; y: number }; d: string }, { value: number }]
    near(w.value, 520, 210); expect(w.d).toBe('v1'); expect(l.value).toBeCloseTo(0)
  })
  it('and not the ones of another level', () => { expect(nothingIn(carried(c, { ...on, floorOf: () => 'other' }, [photo('a', [{ what: 'where', value: { x: 1, y: 1 }, d: '', margin: 1 }])], null, [], MODEL, 'v1'))).toBe(true) })
  it('zones, the stop of a stair on this level alone, and a walk with its pins', () => {
    const map = { projectId: 'p', zones: [{ id: 'z', name: 'Obras', storey: 'lv1', ring: [0, 0, 10, 0, 10, 10], d: '', at: T0, by: '' }, { id: 'y', name: 'New', storey: 'lv1', ring: [0, 0, 1, 0, 1, 1], d: 'v1', at: T2, by: '' }] } as unknown as SiteMap
    const x = carried(c, on, [], map, [
      row('m4', 'connector', { type: 'escalator', stops: [{ level: 'lv1', x: 10, y: 0 }, { level: 'lv2', x: 7, y: 7 }] }),
      row('later', 'connector', { type: 'lift', stops: [{ level: 'lv1', x: 10, y: 0 }] }, T2),
      row('rt', 'route', { legs: [{ level: 'lv1', via: null, path: [[0, 0], [10, 0]] }, { level: 'lv2', via: null, path: [[1, 1]] }], pins: [{ t: 3, leg: 0, s: 4, at: [4, 2], on: 'lv1' }], north: 30 }),
    ], MODEL, 'v1')
    expect(x.n).toEqual({ photos: 0, zones: 1, joins: 1, walks: 1 }); expect(x.zones[0].d).toBe('v1'); expect(x.zones[0].ring.map((v) => Math.round(v))).toEqual([500, 200, 500, 210, 490, 210])
    const [stair, walk] = x.rows as unknown as [{ set: { stops: Array<{ x: number; y: number }> } }, { set: { legs: Array<{ path: number[][] }>; pins: Array<{ s: number; at: number[] }>; north: number } }]
    near(stair.set.stops[0], 500, 210); expect(stair.set.stops[1]).toMatchObject({ x: 7, y: 7 })
    expect(walk.set.legs[0].path[1].map(Math.round)).toEqual([500, 210]); expect(walk.set.legs[1].path).toEqual([[1, 1]]); expect(walk.set.pins[0].at.map(Math.round)).toEqual([498, 204]); expect(walk.set.north).toBeCloseTo(300)
  })
})
