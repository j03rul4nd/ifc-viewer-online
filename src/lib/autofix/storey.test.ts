import { describe, it, expect } from 'vitest'
import { suggestStoreyForZ } from './storey'

const L = [{ id: 1, elevation: 0 }, { id: 2, elevation: 3 }, { id: 3, elevation: 6 }]

describe('suggestStoreyForZ', () => {
  it('picks the highest storey at or below z', () => {
    expect(suggestStoreyForZ(L, 0)).toBe(1)
    expect(suggestStoreyForZ(L, 2.99)).toBe(1)
    expect(suggestStoreyForZ(L, 3)).toBe(2)
    expect(suggestStoreyForZ(L, 100)).toBe(3)
  })
  it('tolerates a floating-point hair under a level', () => {
    expect(suggestStoreyForZ(L, 3 - 1e-12)).toBe(2)
  })
  it('gives nothing below every storey, with no storeys, or on a shared level', () => {
    expect(suggestStoreyForZ(L, -1)).toBeUndefined()
    expect(suggestStoreyForZ([], 1)).toBeUndefined()
    expect(suggestStoreyForZ([...L, { id: 9, elevation: 3 }], 4)).toBeUndefined()
    expect(suggestStoreyForZ(L, NaN)).toBeUndefined()
  })
})
