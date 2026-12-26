import { describe, expect, it } from 'vitest'
import { endInset } from './road-end-clear'

const street = { centre: [{ x: -50, y: 0 }, { x: 50, y: 0 }], halfWidths: [5, 5] }
describe('endInset', () => {
  it('ends the stones of a drive at the edge of the street', () => {
    const d = endInset({ centre: [{ x: 0, y: 0 }, { x: 0, y: 20 }], halfWidths: [2, 2] }, true, [street])
    expect(d).toBeGreaterThanOrEqual(5); expect(d).toBeLessThan(5.6)
  })
  it('goes further on a slant, where one edge leaves later', () => {
    expect(endInset({ centre: [{ x: 20, y: 20 }, { x: 0, y: 0 }], halfWidths: [2, 2] }, false, [street])).toBeGreaterThan(8)
  })
  it('leaves a street alone that runs beside another, or meets none', () => {
    expect(endInset({ centre: [{ x: 0, y: 2 }, { x: 40, y: 2 }], halfWidths: [2, 2] }, true, [street])).toBe(0)
    expect(endInset({ centre: [{ x: 0, y: 30 }, { x: 0, y: 50 }], halfWidths: [2, 2] }, true, [street])).toBe(0)
  })
})
