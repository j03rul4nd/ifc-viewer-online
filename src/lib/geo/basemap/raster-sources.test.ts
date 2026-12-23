import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  CADASTRE, HILLSHADE, PNOA, hillshadeAlpha, loadRaster, plannedRequests, squareRasterPlan, terrariumHeight, tileBoundsMercator, tileLonLatBounds,
} from './raster-sources'
import { regionToXyz } from './vector-overlay'
import { getMapStyle } from './map-styles'

// Barcelona, Poblenou: z16 tile containing 41.40 N, 2.19 E.
const BCN = { z: 16, x: 33166, y: 24448 }

describe('tile geometry', () => {
  it('locates an XYZ tile in lon/lat', () => {
    const b = tileLonLatBounds(BCN.z, BCN.x, BCN.y)
    expect(b.west).toBeLessThan(2.19)
    expect(b.east).toBeGreaterThan(2.18)
    expect(b.north).toBeGreaterThan(b.south)
  })
  it('gives web-mercator metres for the world tile', () => {
    const [x0, y0, x1, y1] = tileBoundsMercator(0, 0, 0)
    expect(x0).toBeCloseTo(-20037508.34, 1)
    expect(y1).toBeCloseTo(20037508.34, 1)
    expect(x1 - x0).toBeCloseTo(y1 - y0, 6)
  })
  it('maps a normalized region (y north) back to its XYZ address', () => {
    const n = 2 ** BCN.z
    const region = [BCN.x / n, 1 - (BCN.y + 1) / n, (BCN.x + 1) / n, 1 - BCN.y / n]
    expect(regionToXyz(region)).toEqual(BCN)
  })
})

describe('PNOA', () => {
  it('fills a 512 px tile with four 256 px WMTS tiles one level deeper', () => {
    const r = plannedRequests(PNOA, BCN.z, BCN.x, BCN.y)
    expect(r).toHaveLength(4)
    expect(r[0].url).toContain(`tilematrix=17&tilerow=${BCN.y * 2}&tilecol=${BCN.x * 2}`)
    expect(r[3]).toMatchObject({ fx: 0.5, fy: 0.5, fw: 0.5, fh: 0.5 })
  })
  it('requests nothing outside Spain', () => {
    // z10 tile over Paris.
    expect(plannedRequests(PNOA, 10, 518, 352)).toEqual([])
  })
})

describe('Cadastre', () => {
  it('asks one WMS image at the exact tile box, only from z16', () => {
    const r = plannedRequests(CADASTRE, BCN.z, BCN.x, BCN.y)
    expect(r).toHaveLength(1)
    expect(r[0].url).toContain('CRS=EPSG:3857')
    expect(r[0].url).toContain('WIDTH=512&HEIGHT=512')
    expect(plannedRequests(CADASTRE, 15, BCN.x >> 1, BCN.y >> 1)).toEqual([])
  })
})

describe('styles mixing sources', () => {
  it('hybrid puts the orthophoto under the vectors and drops ground fills', () => {
    const h = getMapStyle('hybrid')
    expect(h.rasters).toEqual([{ source: 'pnoa', placement: 'under', opacity: 1 }])
    expect(h.layers.some((l) => l.id === 'building' || l.id === 'park')).toBe(false)
    // Water is painted, but beneath the photograph: seen only where there is none.
    expect(h.layers.filter((l) => l.type === 'fill' && !('beneath' in l && l.beneath)).map((l) => l.id)).toEqual([])
  })
  it('BIM lays the cadastral parcels over the map', () => {
    expect(getMapStyle('bim').rasters[0]).toMatchObject({ source: 'cadastre', placement: 'over' })
  })
  it('standard adds only the computed relief, multiplied under the roads', () => {
    expect(getMapStyle('standard').rasters).toEqual([
      { source: 'hillshade', placement: 'relief', opacity: 0.55, blend: 'multiply' },
    ])
    expect(getMapStyle('contrast').rasters).toEqual([])
  })
})

describe('hillshade', () => {
  it('decodes terrarium heights', () => {
    expect(terrariumHeight(128, 0, 0)).toBe(0)
    expect(terrariumHeight(128, 100, 128)).toBeCloseTo(100.5, 6)
  })

  it('leaves flat ground untouched', () => {
    const n = 8
    const a = hillshadeAlpha(new Float32Array(n * n).fill(120), n, 30, 1)
    expect(Math.max(...a)).toBe(0)
  })

  it('shades a slope facing away from the north-west light, not one facing it', () => {
    const n = 8
    // Height rises to the south-east: slopes face NW (lit). Mirror faces SE.
    const facingLight = new Float32Array(n * n)
    const facingAway = new Float32Array(n * n)
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      facingLight[y * n + x] = (x + y) * 20
      facingAway[y * n + x] = -(x + y) * 20
    }
    const lit = hillshadeAlpha(facingLight, n, 30, 1)[3 * n + 3]
    const dark = hillshadeAlpha(facingAway, n, 30, 1)[3 * n + 3]
    expect(lit).toBe(0)
    expect(dark).toBeGreaterThan(0.3)
  })

  it('reads one data tile for all its overzoomed children', () => {
    const a = HILLSHADE.urlsFor(15, 16584, 12224)[0].url
    const b = HILLSHADE.urlsFor(15, 16585, 12225)[0].url
    expect(a).toBe(b)
    expect(a).toContain('/terrarium/13/4146/3056.png')
    expect(plannedRequests(HILLSHADE, 17, 0, 0)).toEqual([])
  })

  describe('loading', () => {
    afterEach(() => vi.unstubAllGlobals())
    const stub = (ok = true) => {
      const n = 4
      const fetched = vi.fn(async () => ({ ok, blob: async () => new Blob() }))
      vi.stubGlobal('fetch', fetched)
      vi.stubGlobal('createImageBitmap', vi.fn(async () => ({ width: n, height: n, close: vi.fn() })))
      vi.stubGlobal('OffscreenCanvas', class {
        getContext() { return { drawImage() {}, getImageData: () => ({ data: new Uint8ClampedArray(n * n * 4) }) } }
      })
      return fetched
    }

    it('fetches and shades a data tile once, and gives each child its own image', async () => {
      const fetched = stub()
      const [a, b] = await Promise.all([loadRaster(HILLSHADE, 15, 16584, 12224), loadRaster(HILLSHADE, 15, 16585, 12225)])
      const [c] = await loadRaster(HILLSHADE, 14, 8292, 6112)
      expect(fetched).toHaveBeenCalledTimes(1)
      expect(a[0].image).not.toBe(b[0].image)
      expect(a[0]).toMatchObject({ fx: -0, fy: -0, fw: 4 })
      expect(b[0]).toMatchObject({ fx: -1, fy: -1, fw: 4 })
      expect(c).toMatchObject({ fw: 2 })
    })
    it('an aborted child does not take the tile from the others', async () => {
      const fetched = stub()
      const gone = new AbortController()
      const first = loadRaster(HILLSHADE, 15, 16600, 12240, gone.signal)
      const second = loadRaster(HILLSHADE, 15, 16601, 12240)
      gone.abort()
      expect(await first).toEqual([])
      expect(await second).toHaveLength(1)
      expect(fetched).toHaveBeenCalledTimes(1)
    })
    it('a dropped tile lets go at once, however slow the download', async () => {
      stub()
      vi.stubGlobal('fetch', vi.fn(() => new Promise(() => undefined)))
      const gone = new AbortController()
      const tile = loadRaster(HILLSHADE, 15, 16632, 12272, gone.signal)
      gone.abort()
      expect(await tile).toEqual([])
      expect(await loadRaster(HILLSHADE, 15, 16640, 12272, gone.signal)).toEqual([])
      expect(fetch).toHaveBeenCalledTimes(1)
    })
    it('asks again after a failure', async () => {
      expect(await (stub(false), loadRaster(HILLSHADE, 15, 16616, 12256))).toEqual([])
      const fetched = stub()
      expect(await loadRaster(HILLSHADE, 15, 16616, 12256)).toHaveLength(1)
      expect(fetched).toHaveBeenCalledTimes(1)
    })
  })
})

describe('squareRasterPlan', () => {
  // A 2 048 px square at style zoom z around Plaça de Catalunya (41.3874, 2.1696).
  const nx = 2.1696 / 360
  const ny = Math.log(Math.tan(Math.PI / 4 + (41.3874 * Math.PI) / 360)) / (2 * Math.PI)
  const square = (z: number) => ({ cx: nx, cy: ny, half: 2048 / (512 * 2 ** z) / 2 })

  it('uses the square\'s own sharpness: style zoom z = WMTS level z + 1', () => {
    const p = squareRasterPlan(PNOA, square(17), 17, 81)
    expect(p.level).toBe(18)
    expect(p.pieces.length).toBeGreaterThanOrEqual(64)
    expect(p.pieces.length).toBeLessThanOrEqual(81)
    expect(p.pieces[0].url).toContain('tilematrix=18&')
    expect(p.pieces[0].url).toMatch(/^https:\/\/www\.ign\.es\//)
  })

  it('stops at the photo\'s own resolution (level 19)', () => {
    const p = squareRasterPlan(PNOA, square(21), 21, 81)
    expect(p.level).toBe(19)
    expect(p.pieces.length).toBeLessThanOrEqual(4)
  })

  it('drops a level when the budget is short', () => {
    const p = squareRasterPlan(PNOA, square(17), 17, 25)
    expect(p.level).toBe(17)
    expect(p.pieces.length).toBeLessThanOrEqual(25)
  })

  it('covers the whole square, tiles one tile apart', () => {
    const p = squareRasterPlan(PNOA, square(18), 18, 81)
    const minX = Math.min(...p.pieces.map((q) => q.fx)), minY = Math.min(...p.pieces.map((q) => q.fy))
    const maxX = Math.max(...p.pieces.map((q) => q.fx + q.fw)), maxY = Math.max(...p.pieces.map((q) => q.fy + q.fh))
    expect(minX).toBeLessThanOrEqual(0); expect(minY).toBeLessThanOrEqual(0)
    expect(maxX).toBeGreaterThanOrEqual(1); expect(maxY).toBeGreaterThanOrEqual(1)
    expect(p.pieces[0].fw).toBeCloseTo(1 / 8, 9) // 2 048 px / 256 px
  })

  it('asks nothing of sources without a pyramid, or outside coverage', () => {
    expect(squareRasterPlan(CADASTRE, square(18), 18, 81).pieces).toEqual([])
    expect(squareRasterPlan(HILLSHADE, square(18), 18, 81).pieces).toEqual([])
    const paris = { cx: 2.35 / 360, cy: 0.1556, half: square(18).half }
    expect(squareRasterPlan(PNOA, paris, 18, 81).pieces).toEqual([])
  })
})
