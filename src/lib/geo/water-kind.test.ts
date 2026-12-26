import { describe, expect, it } from 'vitest'
import { isDryBasin, waterBodyOf } from './water-kind'
import { classifyFeature, parseOsmFeatures } from './osm-features'

describe('which water it is', () => {
  it('reads it from the tags', () => {
    const is = (t: Record<string, string>, a?: number) => waterBodyOf(t, a)
    expect(is({ natural: 'water', water: 'moat' })).toBe('moat')
    expect(is({ waterway: 'riverbank' })).toBe('river')
    expect(is({ waterway: 'canal' })).toBe('canal')
    expect(is({ waterway: 'ditch' })).toBe('stream')
    expect(is({ landuse: 'reservoir' })).toBe('reservoir')
    expect(is({ natural: 'water', water: 'basin', amenity: 'fountain' })).toBe('fountain')
    expect(is({ landuse: 'basin', basin: 'wastewater' })).toBe('wastewater')
    expect(is({ waterway: 'dock' })).toBe('harbour')
  })
  it('settles plain water by its size, and never by its name', () => {
    expect(waterBodyOf({ natural: 'water' }, 900)).toBe('pond')
    expect(waterBodyOf({ natural: 'water' }, 90_000)).toBe('lake')
    expect(waterBodyOf({ natural: 'water', name: 'Río Grande' }, 900)).toBe('pond')
  })
  it('draws no water in a basin that is dry most of the year', () => {
    expect(isDryBasin({ natural: 'water', water: 'basin', basin: 'detention', intermittent: 'yes' })).toBe(true)
    expect(classifyFeature({ natural: 'water', water: 'basin', basin: 'detention' })).toBeNull()
    expect(classifyFeature({ natural: 'water', water: 'basin' })).toBe('water')
  })
  it('travels on the feature', () => {
    const g = [[0, 0], [0.002, 0], [0.002, 0.002], [0, 0.002], [0, 0]].map(([a, b]) => ({ lat: 41 + a, lon: 1 + b }))
    expect(parseOsmFeatures({ elements: [{ type: 'way', id: 1, tags: { natural: 'water', water: 'moat' }, geometry: g }] })[0].style.waterBody).toBe('moat')
  })
})
