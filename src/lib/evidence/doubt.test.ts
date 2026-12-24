// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { LAND } from '../../tracker/land-data'
import { doubtOf, ringsOf } from './doubt'

describe('a place that may not be its place', () => {
  const land = ringsOf(LAND), of = (lat: number, lon: number) => doubtOf(lat, lon, land)
  it('zero degrees, and the city that a program writes by itself', () => {
    expect([of(0, 0), of(42 + 21 / 60 + 31.181945 / 3600, -(71 + 3 / 60 + 24.263305 / 3600)), of(42 + 12 / 60 + 46.8 / 3600, -(71 + 1 / 60 + 58.8 / 3600))]).toEqual(['zero', 'default', 'default'])
  })
  it('the middle of the sea, and nothing of real places on the coast', () => {
    expect([of(45, -30), of(-50, -100), of(38.5, 5)]).toEqual(['sea', 'sea', 'sea'])
    for (const [lat, lon] of [[41.38, 2.18], [31.2335, 121.5056], [1.3625, 103.825], [40.7, -74.01], [51.5, 0], [-33.86, 151.21], [52.37, 4.9], [35.6, 139.7], [64.15, -21.94], [-22.9, -43.2], [42.4, -71.2]] as const) expect([lat, lon, of(lat, lon)]).toEqual([lat, lon, null])
    // Malta is not in the outline: that is why the notice says "or on a small island".
    expect(of(35.9, 14.5)).toBe('sea')
  })
})
