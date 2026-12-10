import { describe, it, expect } from 'vitest'
import { planOffsetFromMeshCentre, formatOffsetKm } from './coordinate-offset'

describe('coordinate offset plan mapping', () => {
  it('reads northing from mesh -Z, not elevation Y', () => {
    const p = planOffsetFromMeshCentre(430_000, 3, -4_730_000)
    expect(formatOffsetKm(p.east)).toBe('430.0 km')
    expect(formatOffsetKm(p.north)).toBe('4730.0 km')
  })
  it('keeps zero northing as 0', () => {
    expect(planOffsetFromMeshCentre(0, 0, 0).north).toBe(0)
  })
})
