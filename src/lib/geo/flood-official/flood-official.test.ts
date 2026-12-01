import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { PNG } from 'pngjs'
import {
  buildGetFeatureInfoUrl, buildGetMapUrl, parseGfiHtml, parseGfiJson, pixelOf,
} from '../../layers/getfeatureinfo'
import { fetchOfficialFlood, ringsAreaM2, snczCovers, SNCZI_ATTRIBUTION, type FloodIO, type Ring } from './snczi'
import { occurrenceOf, sampleGswOccurrence } from './jrc-gsw'

// Fixtures captured 2026-11-27 from servicios.idee.es (Valencia, south of the
// city near the Albufera; plot bbox 39.386851,-0.355281,39.387749,-0.354119,
// 64×64 px) and the JRC GSW tile z12/2043/1559.
const fx = (name: string) => readFileSync(resolve(__dirname, '__fixtures__', name))
const png = (name: string) => {
  const p = PNG.sync.read(fx(name))
  return { data: new Uint8Array(p.data), width: p.width, height: p.height }
}

const LAT = 39.3873, LON = -0.3547
const M = 111_320
const square = (lat: number, lon: number, halfM: number): Ring => {
  const dLat = halfM / M, dLon = halfM / (M * Math.cos((lat * Math.PI) / 180))
  return [[lon - dLon, lat - dLat], [lon + dLon, lat - dLat], [lon + dLon, lat + dLat], [lon - dLon, lat + dLat], [lon - dLon, lat - dLat]]
}
const NOW = () => new Date('2026-11-27T00:00:00Z')

function valenciaIO(log: string[] = []): FloodIO {
  return {
    now: NOW,
    decodeImage: async (url) => {
      log.push(url)
      const layer = /LAYERS=NZ\.Flood\.(\w+)/.exec(url)![1]
      return png(`valencia-${layer}.png`)
    },
    fetch: async (url) => {
      log.push(url)
      const body = /FluvialT100/.test(url) ? fx('valencia-gfi-json.txt').toString('utf8')
        : /FluvialT10&/.test(url) ? fx('valencia-gfi-T10.html').toString('utf8')
        : fx('outside-gfi.json').toString('utf8')
      return new Response(body, { status: 200 })
    },
  }
}

describe('WMS 1.3.0 EPSG:4326 axis order', () => {
  it('writes BBOX as minLat,minLon,maxLat,maxLon', () => {
    const u = buildGetMapUrl('https://x/wms', { layer: 'L', bbox4326: [-0.36, 39.38, -0.35, 39.39], width: 10, height: 20 })
    expect(decodeURIComponent(u)).toContain('BBOX=39.38,-0.36,39.39,-0.35')
    expect(u).toContain('CRS=EPSG%3A4326')
    expect(u).toContain('VERSION=1.3.0')
    const g = buildGetFeatureInfoUrl('https://x/wms', { layer: 'L', bbox4326: [-0.36, 39.38, -0.35, 39.39], width: 10, height: 20, i: 3, j: 4 })
    expect(decodeURIComponent(g)).toContain('BBOX=39.38,-0.36,39.39,-0.35')
    expect(g).toMatch(/I=3&J=4/)
  })
  it('pixelOf maps lon to column and lat (from north) to row', () => {
    expect(pixelOf(-0.36, 39.39, [-0.36, 39.38, -0.35, 39.39], 10, 10)).toEqual({ i: 0, j: 0 })
    expect(pixelOf(-0.3501, 39.3801, [-0.36, 39.38, -0.35, 39.39], 10, 10)).toEqual({ i: 9, j: 9 })
  })
})

describe('GetFeatureInfo parsers (captured responses)', () => {
  it('reads the depth from the IDEE HTML table, decimal comma', () => {
    expect(parseGfiHtml(fx('valencia-gfi-T10.html').toString('utf8')).value).toBeCloseTo(0.424)
  })
  it('reads GRAY_INDEX from JSON', () => {
    expect(parseGfiJson(fx('valencia-gfi-json.txt').toString('utf8'))!.value).toBeCloseTo(0.615)
  })
  it('a 0 outside the zone is "none", never a 0 m depth', () => {
    expect(parseGfiJson(fx('outside-gfi.json').toString('utf8'))!.value).toBeNull()
    expect(parseGfiHtml('<td>Profundidad del agua (metros)</td><td> NO DATA </td>').value).toBeNull()
  })
  it('the 999 nodata sentinel (captured, Valencia) is not a depth', () => {
    expect(parseGfiJson(fx('sentinel-999-gfi.json').toString('utf8'))!.value).toBeNull()
    expect(parseGfiHtml(fx('sentinel-999-gfi.html').toString('utf8')).value).toBeNull()
    expect(parseGfiHtml('<td>Profundidad</td><td> 999 </td>').value).toBeNull()
    expect(parseGfiJson('{"features":[{"properties":{"GRAY_INDEX":3.4e38}}]}')!.value).toBeNull()
  })
  it('non-JSON body returns undefined so the HTML parser can take over', () => {
    expect(parseGfiJson('<html/>')).toBeUndefined()
  })
})

describe('fetchOfficialFlood — Valencia parcel', () => {
  const rings = [square(LAT, LON, 20)]

  it('returns a T100 hit with area, %, depth and the MITECO attribution', async () => {
    const r = await fetchOfficialFlood(rings, valenciaIO(), { plotMarginM: 30, maxPx: 64 })
    expect(r.status).toBe('ok')
    expect(r.grid).toEqual({ width: 64, height: 64 })
    const t100 = r.rows.find((x) => x.period === 'T100')!
    expect(t100.hit).toBe(true)
    expect(t100.pctFootprint).toBeCloseTo(100)
    expect(t100.areaM2!).toBeGreaterThan(1500)
    expect(t100.areaM2!).toBeLessThan(1700) // 40×40 m = 1600 ± one pixel row
    expect(t100.maxDepthM).toBeCloseTo(0.615)
    expect(r.rows.find((x) => x.period === 'T10')!.maxDepthM).toBeCloseTo(0.424)
    expect(r.provenance.label).toBe('official')
    expect(r.provenance.attribution).toBe(SNCZI_ATTRIBUTION)
    expect(r.provenance.attribution).toContain('MITECO')
    expect(r.provenance.attribution).toContain('SNCZI')
    expect(r.provenance.licence).toBe('CC BY 4.0')
    expect(r.provenance.retrievedAt).toBe('2026-11-27T00:00:00.000Z')
  })

  it('marine T100 only touches part of the plot, not the building', async () => {
    const r = await fetchOfficialFlood(rings, valenciaIO(), { plotMarginM: 30, maxPx: 64 })
    const m = r.rows.find((x) => x.period === 'MarinaT100')!
    expect(m.plotAreaM2!).toBeGreaterThan(0)
    expect(m.plotPct!).toBeLessThan(10)
    expect(m.hit).toBe(false)
    expect(m.areaM2).toBe(0)
    expect(m.maxDepthM).toBeUndefined()
  })

  it('caps depth queries at 25 per period', async () => {
    const log: string[] = []
    await fetchOfficialFlood(rings, valenciaIO(log), { plotMarginM: 30, maxPx: 64 })
    const t100 = log.filter((u) => /GetFeatureInfo/.test(u) && /QUERY_LAYERS=NZ\.Flood\.FluvialT100&/.test(u))
    expect(t100.length).toBe(25)
  })

  it('outside coverage says "no official data", never 0', async () => {
    const io = valenciaIO()
    let called = false
    io.decodeImage = async () => { called = true; throw new Error('x') }
    const r = await fetchOfficialFlood([square(43.6, 1.44, 20)], io)
    expect(r.status).toBe('no-data')
    expect(r.reason).toBe('outside-coverage')
    expect(r.rows).toEqual([])
    expect(called).toBe(false)
  })

  it('French border strip (Perpignan, Hendaye side, Portugal) is outside coverage', async () => {
    expect(snczCovers(42.7, 2.9)).toBe(false)
    expect(snczCovers(43.45, -1.5)).toBe(false)
    expect(snczCovers(41.15, -8.6)).toBe(false)
    for (const [la, lo] of [[LAT, LON], [40.42, -3.7], [41.39, 2.17], [43.26, -2.93], [42.88, -8.54], [37.39, -5.98], [39.57, 2.65], [28.12, -15.43], [42.6, 0.53]]) expect(snczCovers(la, lo)).toBe(true)
    const r = await fetchOfficialFlood([square(42.7, 2.9, 20)], valenciaIO())
    expect(r.status).toBe('no-data')
    expect(r.reason).toBe('outside-coverage')
  })

  it('a failing service is "no-data", rows keep hit = null', async () => {
    const io = valenciaIO()
    io.decodeImage = async () => { throw new Error('503') }
    const r = await fetchOfficialFlood(rings, io)
    expect(r.status).toBe('no-data')
    expect(r.reason).toBe('service-unavailable')
    expect(r.rows.every((x) => x.hit === null && x.areaM2 === null)).toBe(true)
  })

  it('aborts', async () => {
    const ac = new AbortController(); ac.abort()
    await expect(fetchOfficialFlood(rings, valenciaIO(), { signal: ac.signal, plotMarginM: 30, maxPx: 64 })).rejects.toThrow()
  })

  it('ringsAreaM2 subtracts holes', () => {
    expect(ringsAreaM2([square(LAT, LON, 20)])).toBeCloseTo(1600, -1)
    expect(ringsAreaM2([square(LAT, LON, 20), square(LAT, LON, 10)])).toBeCloseTo(1200, -1)
  })
})

describe('JRC GSW occurrence', () => {
  it('reads the colour ramp', () => {
    expect(occurrenceOf(0, 255, 255)).toBe(100)
    expect(occurrenceOf(255, 0, 255)).toBe(0)
    expect(occurrenceOf(0, 0, 0)).toBe(0)
  })
  it('samples the captured Valencia tile and labels it surface water', async () => {
    const urls: string[] = []
    const r = await sampleGswOccurrence([square(LAT, LON, 100)], {
      now: NOW,
      decodeImage: async (u) => { urls.push(u); return png('jrc-12-2043-1559.png') },
    })
    expect(urls).toEqual(['https://storage.googleapis.com/global-surface-water/tiles2021/occurrence/12/2043/1559.png'])
    expect(r.status).toBe('ok')
    expect(r.samples).toBeGreaterThan(10)
    expect(r.maxPct!).toBeGreaterThanOrEqual(r.meanPct!)
    expect(r.provenance.limitations[0]).toMatch(/not flood hazard/)
    expect(r.provenance.label).toBe('observed')
  })
})
