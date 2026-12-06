import { describe, expect, it } from 'vitest'
import {
  broadleafVariant, coverSpeciesMix, speciesFor, vegetationRegion,
} from './feature-variation'
import { coverTreeShape, greenCover } from './osm-features'

describe('vegetation region (T-363)', () => {
  it('reads Vielha as montane, not Mediterranean', () => {
    expect(vegetationRegion(42.69914, 0.79765, 975)).toBe('montane')
  })

  it('keeps low sites in their building region', () => {
    expect(vegetationRegion(41.4172, 2.1556, 150)).toBe('mediterranean')
    expect(vegetationRegion(31.2397, 121.4998, 4)).toBe('east-asia')
    expect(vegetationRegion(41.38, 2.17)).toBe('mediterranean')
  })

  it('grows a conifer-led mountain wood with no olive or blossom', () => {
    const mix = coverSpeciesMix('forest', 'montane')
    const needle = mix.find(([s]) => s === 'needleleaf')?.[1] ?? 0
    const total = mix.reduce((a, [, w]) => a + w, 0)
    expect(needle / total).toBeGreaterThan(0.6)
    expect(mix.some(([s]) => s === 'palm' || s === 'columnar')).toBe(false)
    let conifers = 0
    for (let i = 0; i < 400; i++) {
      if (speciesFor(`w${i}`, 'forest', 'montane') === 'needleleaf') conifers++
      expect(broadleafVariant(`w${i}`, 'montane')).toBe('plain')
    }
    expect(conifers).toBeGreaterThan(240)
  })

  it('classifies mountain landcover tags', () => {
    expect(greenCover({ landuse: 'forest' })).toBe('forest')
    expect(greenCover({ natural: 'wood', leaf_type: 'needleleaved' })).toBe('forest')
    expect(coverTreeShape('forest', { natural: 'wood', leaf_type: 'needleleaved' })).toBe('needleleaf')
    expect(greenCover({ landuse: 'meadow' })).toBe('bare')
    expect(greenCover({ natural: 'grassland' })).toBe('bare')
    expect(greenCover({ natural: 'scrub' })).toBe('shrub')
  })
})
