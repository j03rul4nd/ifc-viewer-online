import { describe, expect, it } from 'vitest'
import type { Said } from '../../evidence/types'
import { floorOfPhoto } from './data'
import { at, dayN, photo, said } from './made'
import { pairsOf } from './pairs'

const floorOf = (text: string): { key: string; name: string } | null => (text ? { key: text, name: text } : null)
const placed = (x: number, y: number, deg: number, id = ''): Said[] => [said({ what: 'where', value: { x, y }, d: 'A-v1', margin: 0.5 }, `w${id}`), said({ what: 'look', value: deg, margin: 5 }, `l${id}`)]
const a = photo('a', `${dayN(1)}T10:00:00`, at(1, '11:00'), 'L1', placed(0, 0, 355)), on = (id: string, n: number, more: Said[], floor = 'L1'): ReturnType<typeof photo> => photo(id, `${dayN(n)}T10:00:00`, at(n, '11:00'), floor, more)
const ids = (...l: ReturnType<typeof photo>[]): string[] => pairsOf(a, [a, ...l], { floorOf }).map((x) => `${x.p.id} ${x.by}`)

describe('photos that go over each other', () => {
  it('both put by a person, within a metre and a half and fifteen degrees, also across the north', () => { expect(ids(on('b', 5, placed(1, 1, 9)))).toEqual(['b placed']) })
  it('farther, more turned, on another floor or of the same day: no', () => { expect(ids(on('b', 5, placed(1.2, 1.2, 355)), on('c', 5, placed(0, 0, 12)), on('d', 5, placed(0, 0, 355), 'L2'), on('e', 1, placed(0, 0, 355)))).toEqual([]) })
  it('linked by a person, on either side, wherever they are; proposed by the app or undone: no', () => {
    const link = (more: object): Said => said({ what: 'link', value: { to: 'proof', id: 'a' }, from: 'person', ...more })
    expect(ids(on('b', 5, [link({})]), on('c', 3, [link({ from: 'deduced' })]), on('d', 3, [link({ undone: at(9, '10:00') })]))).toEqual(['b linked'])
    const b = on('b', 5, []), c = { ...a, said: [said({ what: 'link', value: { to: 'proof', id: 'b' }, from: 'person' })] }; expect(pairsOf(c, [c, b], { floorOf }).map((x) => x.p.id)).toEqual(['b'])
  })
  it('laid over the model: the place, the direction and the floor come from there, with no floor said by anybody', () => {
    const laid = (id: string, n: number, eye: number[], look: number): ReturnType<typeof photo> => photo(id, `${dayN(n)}T10:00:00`, at(n, '11:00'), null, [said({ what: 'camera', d: 'A-v1', value: { eye, look, tilt: 0, roll: 0, field: 60, shape: 1.33, pairs: [], px: 1, metres: 0.1, degrees: 1, free: 'known' } })])
    const under = (z: number): { key: string; name: string } => (z > 3 ? { key: 'L2', name: 'Level 2' } : { key: 'L1', name: 'Level 1' }), of = (x: ReturnType<typeof photo>, ...l: ReturnType<typeof photo>[]): string[] => pairsOf(x, l, { floorOf, under }).map((y) => y.p.id)
    const x = laid('x', 1, [0, 0, 1.6], 350); expect(of(x, laid('y', 5, [0.5, 0.5, 1.5], 3), laid('up', 5, [0, 0, 4.8], 350), on('hand', 6, placed(0.2, 0, 355)))).toEqual(['y', 'hand'])
    expect(floorOfPhoto({ floorOf, under }, laid('u', 2, [0, 0, 4.8], 0))).toEqual({ key: 'L2', name: 'Level 2' }); expect(floorOfPhoto({ floorOf }, x)).toBeNull()
  })
  it('a photo without a date, or one of all around: no', () => { expect(ids(photo('b', null, at(5, '10:00'), 'L1', placed(0, 0, 355)), { ...on('c', 5, placed(0, 0, 355)), kind: 'panorama' })).toEqual([]) })
})
