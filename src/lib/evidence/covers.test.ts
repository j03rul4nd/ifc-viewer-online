import { describe, expect, it } from 'vitest'
import { angle, cover, coversOf, seenFrom, showOf } from './covers'

const W = 72, H = 36
/** Each pixel says where it is: red its column, green its row. */
const turn = (): Uint8ClampedArray => { const p = new Uint8ClampedArray(W * H * 4); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) p.set([x * 3, y * 7, 0, 255], (y * W + x) * 4); return p }
const at = (p: Uint8ClampedArray, w: number, x: number, y: number): number[] => [...p.slice((y * w + x) * 4, (y * w + x) * 4 + 3)]

describe('covering somebody', () => {
  it('under it there is one colour, and around it nothing changes', () => {
    const p = turn(), was = turn(); cover(p, W, H, [{ proof: null, deg: 90, up: 0, r: 20 }])
    const x = Math.floor((90 / 360 + 0.5) * W), inside = at(p, W, x, 18); expect(at(p, W, x + 3, 18)).toEqual(inside); expect(at(p, W, x, 16)).toEqual(inside)
    expect(at(p, W, x + 6, 18)).toEqual(at(was, W, x + 6, 18)); expect(at(p, W, 10, 10)).toEqual(at(was, W, 10, 10))
  })
  it('behind, where the two ends of the picture meet, it covers both', () => {
    const p = turn(); cover(p, W, H, [{ proof: null, deg: 180, up: 0, r: 15 }]); expect(at(p, W, 0, 18)).toEqual(at(p, W, W - 1, 18))
  })
  it('at the feet it covers all the way around', () => { const p = turn(); cover(p, W, H, [{ proof: null, deg: 0, up: -90, r: 20 }]); expect(at(p, W, 3, H - 1)).toEqual(at(p, W, 50, H - 1)) })
  it('which ones are of a picture', () => { const a = { proof: null, deg: 0, up: -80, r: 9 }, b = { proof: 'p1', deg: 4, up: 0, r: 5 }; expect(coversOf([a, b], 'p1')).toEqual([a, b]); expect(coversOf([a, b], 'p2')).toEqual([a]) })
  it('degrees between two', () => { expect(angle({ deg: 170, up: 0 }, { deg: -170, up: 0 })).toBeCloseTo(20); expect(angle({ deg: 0, up: 80 }, { deg: 180, up: 80 })).toBeCloseTo(20) })
})

describe('what is seen', () => {
  it('the middle is where one looks, and the right is to the right', () => {
    const v = seenFrom(turn(), W, H, { deg: 90, up: 0, field: 60 }, { w: 41, h: 41 }), mid = at(v, 41, 20, 20); expect(mid[0]).toBeCloseTo((0.75 * W - 0.5) * 3, -0.5); expect(mid[1]).toBeGreaterThan(115)
    expect(at(v, 41, 38, 20)[0]).toBeGreaterThan(mid[0]); expect(at(v, 41, 20, 2)[1]).toBeLessThan(mid[1])
  })
})
it('what another version wrote badly is not taken', () => { expect(showOf(undefined)).toEqual({ picks: [], covers: [] }); expect(showOf({ picks: [{ proof: 'a', deg: 1, up: 0, field: 70 }, { proof: 3 }, null], covers: [{ proof: null, deg: 0, up: 0 }] })).toEqual({ picks: [{ proof: 'a', deg: 1, up: 0, field: 70, text: '' }], covers: [] }) })
