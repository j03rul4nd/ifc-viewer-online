import { describe, expect, it } from 'vitest'
import { bankGround } from './bank-paving'
import { buildFootprintIndex } from './road-clearance'

const river = [{ x: 0, y: -50 }, { x: 30, y: -50 }, { x: 30, y: 50 }, { x: 0, y: 50 }]
const quay = [{ x: -8, y: -20 }, { x: 0, y: -20 }, { x: 0, y: 20 }, { x: -8, y: 20 }]
/** A quay at 10 m and a bed at 6: the fall is over the last hand of land. */
const ground = (x: number): number => (x <= -0.2 ? 10 : x >= 0 ? 6 : 10 - (x + 0.2) * 20)

describe('paving at the water’s edge', () => {
  const water = buildFootprintIndex([river], 50)
  it('keeps the height of the bank on the line and just inside it', () => {
    const at = bankGround(ground, water, quay)
    for (const x of [-3, -0.2, -0.1, -0.01, 0]) for (const y of [-20, 0, 7.3, 20]) expect(at(x, y)).toBeCloseTo(10, 6)
  })
  it('leaves a bank that comes down by itself, and the bed far from the edge', () => {
    const slope = (x: number): number => 10 + Math.min(0, -(x + 8) * 0.4)
    const at = bankGround(slope, water, quay)
    for (const x of [-6, -2, -0.3, 0]) expect(at(x, 0)).toBeCloseTo(slope(x), 6)
    expect(bankGround(ground, water, quay)(10, 0)).toBe(6)
  })
  it('is the same function where there is no water', () => {
    expect(bankGround(ground, water, quay.map((p) => ({ x: p.x - 100, y: p.y })))).toBe(ground)
    expect(bankGround(ground, buildFootprintIndex([], 50), quay)).toBe(ground)
  })
})
