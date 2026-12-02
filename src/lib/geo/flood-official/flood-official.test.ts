import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { PNG } from 'pngjs'
import {
  buildGetFeatureInfoUrl, buildGetMapUrl, parseGfiHtml, parseGfiJson, pixelOf,
} from '../../layers/getfeatureinfo'
import { depthStats, spreadSample, fetchOfficialFlood, ringsAreaM2, snczCovers, SNCZI_ATTRIBUTION, type FloodIO, type Ring } from './snczi'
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
    expect(t100.depthBuilding!.maxM).toBeCloseTo(0.615)
    expect(t100.depthBuilding!.medianM).toBeCloseTo(0.615)
    expect(t100.depthBuilding!.nSampled).toBe(25)
    expect(t100.depthBuilding!.nWithData).toBe(25)
    expect(r.rows.find((x) => x.period === 'T10')!.depthBuilding!.maxM).toBeCloseTo(0.424)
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
    expect(m.depthBuilding).toBeUndefined()
    // the marine zone is only in the plot: its depth is reported as the plot's, never the building's
    expect(m.depthPlot!.nSampled).toBeGreaterThan(0)
  })

  it('caps depth queries at 25 per period', async () => {
    const log: string[] = []
    await fetchOfficialFlood(rings, valenciaIO(log), { plotMarginM: 30, maxPx: 64 })
    const t100 = log.filter((u) => /GetFeatureInfo/.test(u) && /QUERY_LAYERS=NZ\.Flood\.FluvialT100&/.test(u))
    // ≤ 25 building + ≤ 25 plot points, a pixel queried once
    expect(t100.length).toBeLessThanOrEqual(50)
    expect(new Set(t100).size).toBe(t100.length)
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

describe('depth: building vs plot', () => {
  const rings = [square(LAT, LON, 20)]
  // T100 zone everywhere; a deep "channel" only in the plot's east column outside
  // the building; NO DATA at one interior point.
  function channelIO(): FloodIO {
    return {
      now: NOW,
      decodeImage: async (url) => {
        const w = Number(/WIDTH=(\d+)/.exec(url)![1]), h = Number(/HEIGHT=(\d+)/.exec(url)![1])
        return { data: new Uint8ClampedArray(w * h * 4).fill(255), width: w, height: h }
      },
      fetch: async (url) => {
        const i = Number(/[?&]I=(\d+)/.exec(url)![1]), w = Number(/WIDTH=(\d+)/.exec(url)![1])
        const j = Number(/[?&]J=(\d+)/.exec(url)![1])
        const v = i >= w - 12 ? 7.5 : (i + j) % 7 === 0 ? 0 : 0.4 + (j % 3) * 0.1
        return new Response(JSON.stringify({ features: [{ properties: { GRAY_INDEX: v } }] }), { status: 200 })
      },
    }
  }
  it('never reports the plot/channel max as the building depth', async () => {
    const r = await fetchOfficialFlood(rings, channelIO(), { plotMarginM: 30, maxPx: 64, periods: ['T100'] })
    const row = r.rows[0]
    expect(row.depthBuilding!.maxM!).toBeLessThanOrEqual(0.6 + 1e-9)
    expect(row.depthBuilding!.medianM!).toBeGreaterThanOrEqual(0.4)
    expect(row.depthPlot!.maxM).toBeCloseTo(7.5)
  })
  it('keeps NO DATA points visible as n with data / n sampled', async () => {
    const r = await fetchOfficialFlood(rings, channelIO(), { plotMarginM: 30, maxPx: 64, periods: ['T100'] })
    const d = r.rows[0].depthBuilding!
    expect(d.nSampled).toBe(25)
    expect(d.nWithData).toBeLessThanOrEqual(d.nSampled)
  })
  it('depthStats: median of even/odd sets, all-null', () => {
    expect(depthStats([1, null, 3])).toEqual({ medianM: 2, maxM: 3, nWithData: 2, nSampled: 3 })
    expect(depthStats([1, 5, 2]).medianM).toBe(2)
    expect(depthStats([null, null])).toEqual({ medianM: null, maxM: null, nWithData: 0, nSampled: 2 })
  })
})

describe('building depth points cover the footprint', () => {
  it('spreadSample spans the extent in 2D, not one column', () => {
    const w = 64, px: number[] = []
    for (let j = 21; j <= 45; j++) for (let i = 10; i <= 50; i++) px.push(j * w + i)
    const pts = spreadSample(px, w, 25)
    expect(pts.length).toBe(25)
    expect(new Set(pts).size).toBe(25)
    const is = pts.map((p) => p % w), js = pts.map((p) => Math.floor(p / w))
    expect((Math.max(...is) - Math.min(...is) + 1) / 41).toBeGreaterThanOrEqual(0.6)
    expect((Math.max(...js) - Math.min(...js) + 1) / 25).toBeGreaterThanOrEqual(0.6)
  })
  it('GetFeatureInfo points span ≥ 60 % of the footprint width and height, strictly inside', async () => {
    const rings = [square(LAT, LON, 20)]
    const ij: Array<[number, number]> = []
    let W = 0
    const io: FloodIO = {
      now: NOW,
      decodeImage: async (url) => {
        const w = Number(/WIDTH=(\d+)/.exec(url)![1]), h = Number(/HEIGHT=(\d+)/.exec(url)![1])
        W = w
        // zone only inside the footprint square, so every query is a building point
        const d = new Uint8ClampedArray(w * h * 4)
        for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (i >= 20 && i < 44 && j >= 20 && j < 44) d[(j * w + i) * 4 + 3] = 255
        return { data: d, width: w, height: h }
      },
      fetch: async (url) => {
        ij.push([Number(/[?&]I=(\d+)/.exec(url)![1]), Number(/[?&]J=(\d+)/.exec(url)![1])])
        return new Response('{"features":[{"properties":{"GRAY_INDEX":1}}]}', { status: 200 })
      },
    }
    const r = await fetchOfficialFlood(rings, io, { plotMarginM: 20, maxPx: 64, periods: ['T100'] })
    expect(W).toBe(64)
    const fpPx = (r.rows[0].areaM2! / (r.cellM * r.cellM)) ** 0.5 // footprint side in pixels
    const is = ij.map((x) => x[0]), js = ij.map((x) => x[1])
    expect((Math.max(...is) - Math.min(...is) + 1) / fpPx).toBeGreaterThanOrEqual(0.6)
    expect((Math.max(...js) - Math.min(...js) + 1) / fpPx).toBeGreaterThanOrEqual(0.6)
  })
})
