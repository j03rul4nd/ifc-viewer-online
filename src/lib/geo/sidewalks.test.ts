import { describe, expect, it } from 'vitest'
import { sidewalkSides } from './sidewalks'
import { parseOsmFeatures } from './osm-features'

describe('sidewalkSides', () => {
  it('reads an explicit width, and a tagged "no" as none', () => {
    expect(sidewalkSides({ highway: 'residential', 'sidewalk:both:width': '4.5' })).toEqual({ left: 4.5, right: 4.5, stated: true })
    expect(sidewalkSides({ highway: 'primary', sidewalk: 'no' })).toEqual({ left: 0, right: 0, stated: true })
  })

  it('keeps the two sides apart', () => {
    expect(sidewalkSides({ highway: 'secondary', sidewalk: 'left' })).toEqual({ left: 5, right: 0, stated: true })
    expect(sidewalkSides({ highway: 'secondary', 'sidewalk:right': 'no' })).toMatchObject({ left: 5, right: 0 })
    expect(sidewalkSides({ highway: 'residential', 'sidewalk:right:width': '2' })).toMatchObject({ left: 3, right: 2 })
  })

  it('says when the width is only what such a street usually has', () => {
    expect(sidewalkSides({ highway: 'secondary' })).toEqual({ left: 5, right: 5, stated: false })
  })

  it('gives footways, motorways and service roads none', () => {
    for (const highway of ['footway', 'motorway', 'service', 'pedestrian']) {
      expect(sidewalkSides({ highway })).toBeNull()
    }
  })
})

describe('sidewalks in the parsed scene', () => {
  it('travels on the street, not as a floor of its own', () => {
    const f = parseOsmFeatures({ elements: [{
      type: 'way', id: 1, tags: { highway: 'secondary' },
      geometry: [{ lat: 41.3950, lon: 2.1600 }, { lat: 41.3960, lon: 2.1610 }],
    }] })
    expect(f).toHaveLength(1)
    expect(f[0].style.sidewalk).toEqual({ left: 5, right: 5, stated: false })
  })

  it('paves a square mapped only as place=square', () => {
    const f = parseOsmFeatures({ elements: [{
      type: 'way', id: 2, tags: { place: 'square', name: 'Plaça' },
      geometry: [
        { lat: 41.38, lon: 2.18 }, { lat: 41.38, lon: 2.1805 }, { lat: 41.3805, lon: 2.1805 },
        { lat: 41.3805, lon: 2.18 }, { lat: 41.38, lon: 2.18 },
      ],
    }] })
    const sq = f.find((x) => x.id === 'w2')
    expect(sq?.kind).toBe('road')
    expect(sq?.widthM).toBeUndefined()
  })
})
