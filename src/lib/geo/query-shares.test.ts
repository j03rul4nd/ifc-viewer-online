import { describe, it, expect } from 'vitest'
import { buildFeaturesQuery } from './osm-features'

// Every group of the question is cut short at its own number, nodes before ways. What is one
// of a kind must not wait behind what a street has by the hundred.
describe('the shares of the question', () => {
  const groups = buildFeaturesQuery({ south: 41.38, west: 2.16, north: 41.39, east: 2.18 }).split(/out geom \d+;/)

  it('asks for the artwork of a square apart from its bins and bicycle stands', () => {
    const art = groups.filter((g) => g.includes('way["tourism"="artwork"]'))
    expect(art).toHaveLength(1)
    expect(art[0]).not.toMatch(/bench|waste_basket|bicycle_parking|recycling|street_lamp/)
  })

  it('does not let bicycle stands and containers take the place of the benches', () => {
    expect(groups.find((g) => g.includes('|waste_basket|'))).not.toMatch(/bicycle_parking|recycling/)
    expect(groups.some((g) => /bicycle_parking\|recycling/.test(g))).toBe(true)
  })
})
