import { afterEach, describe, expect, it } from 'vitest'
import { demSourceFor, markDemSourceFailed, resetDemSourceFailures } from './dem-sources'

const BCN = { lat: 41.3884, lon: 2.1695 }

describe('demSourceFor', () => {
  afterEach(() => resetDemSourceFailures())

  it('prefers the regional source that covers the site', () => {
    expect(demSourceFor(BCN.lat, BCN.lon).id).toBe('icgc-met5')
  })

  it('falls back to the global mosaic once the regional source has failed', () => {
    markDemSourceFailed('icgc-met5')
    expect(demSourceFor(BCN.lat, BCN.lon).id).toBe('terrarium')
    // Other regions are unaffected.
    expect(demSourceFor(35.69, 139.69).id).toBe('gsi-dem10b')
  })

  it('never retires the global mosaic itself', () => {
    markDemSourceFailed('terrarium')
    expect(demSourceFor(0, 0).id).toBe('terrarium')
  })
})

describe('ICGC terrain-RGB decode', () => {
  // Pixels read from geoserveis.icgc.cat contextmaps-terreny-5m-rgb on 2026-12-01.
  it('decodes sampled pixels to the surveyed heights', async () => {
    const { decodeMapboxTerrainRgb, ICGC_MET5_SOURCE } = await import('./dem-sources')
    expect(decodeMapboxTerrainRgb(1, 154, 159, 255)).toBeCloseTo(511.9, 1) // Tibidabo, IGN 512 m
    expect(decodeMapboxTerrainRgb(1, 182, 198, 255)).toBeCloseTo(1232.6, 1) // Sant Jeroni, IGN 1236 m
    expect(decodeMapboxTerrainRgb(1, 134, 168, 255)).toBeCloseTo(0.8, 1) // Hotel Vela, shoreline
    expect(decodeMapboxTerrainRgb(1, 2, 3, 0)).toBe(0)
    expect(ICGC_MET5_SOURCE.decode).toBe(decodeMapboxTerrainRgb)
    expect(ICGC_MET5_SOURCE.url).toContain('geoserveis.icgc.cat')
  })
})
