import { describe, it, expect } from 'vitest'
import { uniqueIdsAcrossTypes } from './unique-ids'

describe('uniqueIdsAcrossTypes', () => {
  it('keeps each element once when two class queries return it', () => {
    const map: Record<number, number[]> = { 1: [194, 359], 2: [194, 359, 400], 3: [400] }
    const out = uniqueIdsAcrossTypes([1, 2, 3], t => map[t])
    expect(out.map(o => o.id)).toEqual([194, 359, 400])
    expect(out.find(o => o.id === 400)?.typeId).toBe(2)
  })
})
