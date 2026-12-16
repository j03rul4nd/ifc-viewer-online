import { describe, it, expect } from 'vitest'
import { collapsedCredit } from '../../components/geo/MapAttribution'
import { getExtraAttributions, onExtraAttributions, setExtraAttributions } from './extra-attributions'

describe('extra map attributions', () => {
  it('adds and removes an owner\'s credits and notifies listeners', () => {
    let calls = 0
    const off = onExtraAttributions(() => { calls++ })
    setExtraAttributions('ski', ['ESA', 'EOX'])
    setExtraAttributions('other', ['EOX'])
    expect(getExtraAttributions()).toEqual(['ESA', 'EOX'])
    setExtraAttributions('ski', null); setExtraAttributions('other', null)
    expect(getExtraAttributions()).toEqual([])
    off()
    setExtraAttributions('ski', ['x']); setExtraAttributions('ski', null)
    expect(calls).toBe(4)
  })

  it('keeps ESA and EOX on the collapsed chip while their layers are shown', () => {
    expect(collapsedCredit(['x'])).toBe('© OpenStreetMap')
    expect(collapsedCredit(['© ESA WorldCover project 2021 (CC BY 4.0)', 'Sentinel-2 cloudless 2016 by EOX (CC BY 4.0)'])).toBe('© OSM · ESA · EOX')
  })
})
