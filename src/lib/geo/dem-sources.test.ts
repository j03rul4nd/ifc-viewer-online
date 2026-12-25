import { afterEach, describe, expect, it } from 'vitest'
import { demSourceFor, markDemSourceFailed, resetDemSourceFailures, tileQuarter } from './dem-sources'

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
    expect(ICGC_MET5_SOURCE.decode(1, 154, 159, 255)).toBeCloseTo(decodeMapboxTerrainRgb(1, 154, 159, 255), 5)
    expect(ICGC_MET5_SOURCE.url).toContain('geoserveis.icgc.cat')
  })
})

describe('ICGC 512 px tiles', () => {
  it('picks pixels instead of interpolating', async () => {
    const { pickTilePixels } = await import('./dem-sources')
    const src = new Uint8ClampedArray(512 * 512 * 4)
    // Checkerboard of two encoded heights: any blend would invent a third.
    for (let i = 0; i < 512 * 512; i++) src.set((i + Math.floor(i / 512)) % 2 ? [1, 154, 159, 255] : [1, 182, 198, 255], i * 4)
    const out = pickTilePixels(src, 512, 256)
    expect(out.length).toBe(256 * 256 * 4)
    for (let i = 0; i < 256 * 256; i++) expect([154, 182]).toContain(out[i * 4 + 1])
    expect(pickTilePixels(out, 256, 256)).toBe(out)
  })

  it('reads the sea off Hotel Vela as 0 m, the shore as land', async () => {
    const { ICGC_MET5_SOURCE } = await import('./dem-sources')
    expect(ICGC_MET5_SOURCE.decode(1, 128, 205, 255)).toBe(0) // −149.1 m bathymetry, z12 tile 2072/1530
    expect(ICGC_MET5_SOURCE.decode(1, 134, 168, 255)).toBeCloseTo(0.8, 1)
    expect(ICGC_MET5_SOURCE.decode(1, 154, 159, 255)).toBeCloseTo(511.9, 1)
  })
})

describe('a tile that is not there at the deepest zoom', () => {
  it('is read from its quarter of the one above, at the same samples', () => {
    // Four pixels a side, each holding its own row and column.
    const parent = new Uint8ClampedArray(4 * 4 * 4)
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) parent.set([y, x, 0, 255], (y * 4 + x) * 4)
    const q = tileQuarter(parent, 4, 1, 0)
    expect([0, 1, 2, 3].map((i) => [q[i * 4], q[i * 4 + 1]])).toEqual([[0, 2], [0, 3], [1, 2], [1, 3]])
  })
})
