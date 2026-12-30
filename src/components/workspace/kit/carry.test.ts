import { describe, expect, it } from 'vitest'
import { fallsAt } from './carry'
import { places } from './Count'
import { thrown } from './fling'
import { settle } from './settle'

describe('a card that is carried', () => {
  it('falls where it is by its upper edge, and in its own place it does not move', () => {
    const tall = [40, 60, 40]
    expect(fallsAt(-10, tall)).toBe(0); expect(fallsAt(0, tall)).toBe(0); expect(fallsAt(40, tall)).toBe(1); expect(fallsAt(100, tall)).toBe(2); expect(fallsAt(500, tall)).toBe(3); expect(fallsAt(5, [])).toBe(0)
  })
  it('let go, it begins where it was, with its speed, and in 300 ms it is there', () => {
    expect(settle(120, 0, 0)).toBe(120)
    expect((settle(0, 900, 0.001) - settle(0, 900, 0)) / 0.001).toBeGreaterThan(800)
    for (const from of [-600, 0, 600]) for (const v of [-9000, 0, 9000]) expect(Math.abs(settle(from, v, 0.3))).toBeLessThan(6)
  })
  it('without speed it does not go beyond', () => { for (let t = 0; t < 0.3; t += 0.01) expect(settle(300, 0, t)).toBeGreaterThanOrEqual(0) })
  it('however hard it is thrown it goes beyond by a finger, no more', () => { for (let t = 0; t < 0.3; t += 0.005) expect(Math.abs(settle(0, 20000, t))).toBeLessThan(26) })
})
describe('a sheet that is thrown', () => {
  it('goes when it is thrown down or left low, and not by a short pull', () => { expect(thrown(60, 600, 0.9)).toBe(true); expect(thrown(300, 600, 0)).toBe(true); expect(thrown(60, 600, 0.1)).toBe(false); expect(thrown(5, 600, 3)).toBe(false) })
  it('thrown back up it stays, however low it was', () => expect(thrown(400, 600, -0.8)).toBe(false))
})
describe('a figure that turns over', () => { it('only the digits that change, from the right', () => { expect(places('142', '141').filter(([a, b]) => a !== b)).toEqual([['2', '1']]); expect(places('9', '10')).toEqual([[' ', '1'], ['9', '0']]) }) })
