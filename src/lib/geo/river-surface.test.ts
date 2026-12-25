import { describe, it, expect } from 'vitest'
import { riverSurface } from './river-surface'

/** 4 km of river, 60 m wide, winding a little. */
const mid = (x: number): number => 120 * Math.sin(x / 700)
const xs = Array.from({ length: 81 }, (_, i) => i * 50)
const ring = [...xs.map((x) => ({ x, y: mid(x) - 30 })), ...xs.slice().reverse().map((x) => ({ x, y: mid(x) + 30 }))]
/** Falls 3 m a kilometre; the banks stand 5 m over it, and the raster is a little off. */
const water = (x: number): number => 400 - x * 0.003
const survey = (x: number, y: number): number => (Math.abs(y - mid(x) - 6) < 34 ? water(x) : water(x) + 5)

describe('riverSurface', () => {
  it('follows the fall of the river, not the height of its banks', () => {
    const at = riverSurface(ring, survey)!
    for (let x = 200; x < 3800; x += 90) expect(Math.abs(at(x, mid(x)) - water(x))).toBeLessThan(0.6)
  })

  it('is smooth, and level from bank to bank', () => {
    const at = riverSurface(ring, survey)!
    for (let x = 200; x < 3800; x += 10) {
      expect(Math.abs(at(x + 10, mid(x)) - at(x, mid(x)))).toBeLessThan(0.15)
      expect(Math.abs(at(x, mid(x) - 30) - at(x, mid(x) + 30))).toBeLessThan(0.3)
    }
  })

  it('leaves a body without a fall at one level, a bad pixel or two included', () => {
    expect(riverSurface(ring, () => 12)).toBeNull()
    expect(riverSurface(ring, (x) => (Math.abs(x - 900) < 15 ? -48 : 12))).toBeNull()
  })
})
