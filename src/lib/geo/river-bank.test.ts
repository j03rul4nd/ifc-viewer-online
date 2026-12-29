import { describe, expect, it } from 'vitest'
import { BANK_M, bankTopM, riverBanks } from './river-bank'

const ring = [{ x: 0, y: 0 }, { x: 200, y: 0 }, { x: 200, y: 10 }, { x: 0, y: 10 }]
const bank = riverBanks([{ ring, levelAt: (x) => 100 - x * 0.05 }])!

describe('the bank of a mountain river', () => {
  it('comes up from the water instead of standing over it as a wall', () => {
    // A hill thirty metres over the water, right at the mapped edge.
    let before = bank(100, 10.1, 125)
    expect(before - 95).toBeLessThan(0.6)
    for (let d = 1; d <= BANK_M + 2; d++) {
      const h = bank(100, 10 + d, 125)
      expect(h).toBeGreaterThanOrEqual(before)
      expect(h).toBeLessThanOrEqual(125)
      before = h
    }
    expect(before).toBe(125)
  })
  it('leaves low ground and everything further off as measured', () => {
    expect(bank(100, 12, 95.2)).toBe(95.2)
    expect(bank(100, 10 + BANK_M + 1, 300)).toBe(300)
    expect(riverBanks([])).toBeNull()
  })
  it('follows the fall of the river', () => {
    expect(bank(20, 13, 200) - bank(180, 13, 200)).toBeCloseTo(8, 1)
    expect(bank(100, 13, 200)).toBeCloseTo(95 + bankTopM(3), 5)
  })
})
