import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { bringThings, fromEsri } from './bring'
import { boxFrom, reachOf } from './reach'
import { asTime, daysOf, momentsOn, noonOf, readTimes, stepOf } from './times'
import { base, isWrong, whatIs, type What } from './what'

// Made up in the shape of the ten of docs/OWN_RESOURCES.md; what the true ones said on 27 Dec is there.
const AT = { lat: 41.398, lon: 2.17 }, asked: string[] = []
let answer: (u: string, i?: RequestInit) => Response = () => { throw new TypeError('Failed to fetch') }
beforeEach(() => { asked.length = 0; answer = () => { throw new TypeError('Failed to fetch') }; vi.stubGlobal('fetch', async (u: string, i?: RequestInit) => { if (i?.mode !== 'no-cors') asked.push(String(u)); return answer(String(u), i) }); vi.stubGlobal('Image', class { onerror: (() => void) | null = null; set src(_: string) { setTimeout(() => this.onerror?.(), 0) } }) })
afterEach(() => vi.unstubAllGlobals())
const res = (b: string, type = 'text/xml', status = 200): Response => new Response(b, { status, headers: { 'content-type': type } }), json = (x: unknown): Response => res(JSON.stringify(x), 'application/json')
const wall = (_: string, i?: RequestInit): Response => { if (i?.mode === 'no-cors') return new Response(null); throw new TypeError('Failed to fetch') }
const box13 = (w: number, s: number, e: number, n: number): string => `<EX_GeographicBoundingBox><westBoundLongitude>${w}</westBoundLongitude><eastBoundLongitude>${e}</eastBoundLongitude><southBoundLatitude>${s}</southBoundLatitude><northBoundLatitude>${n}</northBoundLatitude></EX_GeographicBoundingBox>`
const wms = (layers: string, version = '1.3.0', crs = '<CRS>EPSG:3857</CRS>'): string => `<WMS_Capabilities xmlns="http://www.opengis.net/wms" version="${version}"><Service><Title>Town maps</Title><Fees>none</Fees><AccessConstraints>CC BY 4.0</AccessConstraints></Service><Capability><Request><GetMap><Format>image/jpeg</Format><Format>image/png</Format></GetMap></Request><Layer><Title>All</Title>${crs}${layers}</Layer></Capability></WMS_Capabilities>`
const wfs = (types: string): string => `<wfs:WFS_Capabilities version="2.0.0" xmlns:wfs="http://www.opengis.net/wfs/2.0" xmlns:ows="http://www.opengis.net/ows/1.1"><ows:ServiceIdentification><ows:Title>Land</ows:Title></ows:ServiceIdentification><wfs:FeatureTypeList>${types}</wfs:FeatureTypeList></wfs:WFS_Capabilities>`
const type = (n: string, w: number, s: number, e: number, u: number): string => `<wfs:FeatureType><wfs:Name>${n}</wfs:Name><wfs:Title>${n} t</wfs:Title><wfs:DefaultCRS>urn:ogc:def:crs:EPSG::25831</wfs:DefaultCRS><ows:WGS84BoundingBox><ows:LowerCorner>${w} ${s}</ows:LowerCorner><ows:UpperCorner>${e} ${u}</ows:UpperCorner></ows:WGS84BoundingBox></wfs:FeatureType>`
const good = async (u: string, as?: 'WFS'): Promise<What> => { const w = await whatIs(u, AT, as); if (isWrong(w)) throw new Error(w.why); return w }
const why = async (u: string): Promise<string> => { const w = await whatIs(u, AT); return isWrong(w) ? w.why : 'none' }
const km = (w: What, i: number): number => (w.items[i].reach as { km: number }).km

describe('what an address is', () => {
  it('a WMS: its layers, which cover the project, whose it is and its days', async () => {
    answer = () => res(wms(`<Layer><Name>plots</Name><Title>Plots</Title>${box13(1, 40, 3, 43)}</Layer><Layer><Name>north</Name>${box13(1, 45.6846, 18, 56)}</Layer><Layer><Name>rain</Name>${box13(-180, -90, 180, 90)}<Dimension name="time" units="ISO8601">2026-12-24T00:00:00Z/2026-12-27T15:55:00Z/PT5M</Dimension></Layer>`))
    const w = await good('https://maps.test/wms?map=/a.map&LAYERS=x&key=k1')
    expect([w.kind, w.version, w.title, w.fees, w.terms, w.items.length]).toEqual(['wms', '1.3.0', 'Town maps', 'none', 'CC BY 4.0', 3])
    expect(w.items[0].reach).toEqual({ here: true }); expect(w.items[2].reach).toEqual({ here: true, world: true }); expect(km(w, 1)).toBeCloseTo(476.6, 0)
    expect(w.items[0].template).toBe('https://maps.test/wms?map=/a.map&key=k1&SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=plots&STYLES=&CRS=EPSG:3857&BBOX={bbox-epsg-3857}&WIDTH=512&HEIGHT=512&FORMAT=image%2Fpng&TRANSPARENT=TRUE')
    expect(daysOf(w.items[2].times!)).toEqual(['2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27']); expect(w.items[2].timed).toContain('&TIME={time}'); expect(asked).toHaveLength(1)
  })
  it('an old WMS is asked with the words of its version', async () => {
    answer = () => res(wms('<Layer><Name>a</Name><LatLonBoundingBox minx="-18" miny="26" maxx="5" maxy="44"/></Layer>', '1.1.1', '<SRS>EPSG:4326 EPSG:3857</SRS>').replace(/WMS_Cap/g, 'WMT_MS_Cap'))
    const [l] = (await good('https://maps.test/wms')).items; expect(l.reach).toEqual({ here: true }); expect(l.template).toContain('VERSION=1.1.1'); expect(l.template).toContain('&SRS=EPSG:3857&')
  })
  it('a WFS, even when its address does not say it, and the other half of an /ows', async () => {
    answer = (u) => (/SERVICE=WFS/.test(u) ? res(wfs(type('t:plots', 1, 40, 3, 43) + type('t:far', 2.5252615, 50.6737621, 5.9, 51.5))) : /SERVICE=WMS/.test(u) ? res(wms(`<Layer><Name>a</Name>${box13(1, 40, 3, 43)}</Layer>`)) : res('<html>hello</html>', 'text/html'))
    expect((await good('https://geo.test/geoserver/ows')).also).toBe('wfs')
    const w = await good('https://geo.test/geoserver/ows', 'WFS'); expect([w.kind, w.draws, w.items.map((i) => i.id)]).toEqual(['wfs', 'data', ['t:plots', 't:far']]); expect(Math.round(km(w, 1))).toBe(1032)
    answer = (u) => (/SERVICE=WFS/.test(u) ? res(wfs(type('t:plots', 1, 40, 3, 43))) : res('<html>hello</html>', 'text/html')); asked.length = 0
    expect((await good('https://geo.test/data')).kind).toBe('wfs'); expect(asked.length).toBeLessThanOrEqual(5)
  })
  it('an ArcGIS of pictures and one of data, with where they reach', async () => {
    answer = (u) => json({ currentVersion: 11, mapName: 'Census', copyrightText: 'Bureau', singleFusedMapCache: false, layers: [{ id: 0, name: 'Blocks', geometryType: 'esriGeometryPoint' }, { id: 1, name: 'Group', subLayerIds: [2] }, { id: 2, name: 'States', geometryType: 'esriGeometryPolygon' }], fullExtent: /Feature/.test(u) ? { xmin: 200000, ymin: 5000000, xmax: 300000, ymax: 5100000, spatialReference: { wkid: 102100, latestWkid: 3857 } } : { xmin: -179.62, ymin: 17.88, xmax: -65.244, ymax: 71.41, spatialReference: { wkid: 4269 } } })
    const w = await good('https://gis.test/rest/services/Census/MapServer'); expect([w.kind, w.inside, w.items.map((i) => i.title)]).toEqual(['arcgis', 2, ['Census', 'Blocks', 'States']]); expect(km(w, 0)).toBeGreaterThan(5400); expect(w.items[2].template).toContain('layers=show:2')
    const f = await good('https://gis.test/rest/services/Census/FeatureServer/2'); expect([f.kind, f.draws, f.items.map((i) => i.title)]).toEqual(['arcfeatures', 'data', ['States']]); expect(f.items[0].reach).toMatchObject({ here: true })
  })
  it('an OGC API from its first page, only of its own server', async () => {
    answer = (u) => (/collections/.test(u) ? json({ collections: [{ id: 'trees', title: 'Trees', itemType: 'feature', extent: { spatial: { bbox: [[2, 41, 3, 42]] } }, links: [{ rel: 'items', type: 'application/geo+json', href: 'https://api.test/collections/trees/items?f=json' }] }, { id: 'bad', links: [{ rel: 'items', href: 'https://evil.test/x/items' }] }, { id: 'photo', itemType: 'coverage' }] }) : json({ title: 'Open data', links: [{ rel: 'data', href: '/collections' }] }))
    const w = await good('https://api.test/'); expect([w.kind, w.items.map((i) => i.id), w.items[0].reach]).toEqual(['ogcapi', ['trees'], { here: true }])
  })
  it('tiles, a scan in tiles and a file of data, without asking anybody', async () => {
    expect((await good('https://t.test/{z}/{x}/{y}.png')).kind).toBe('tiles'); expect((await good('https://t.test/scan/tileset.json')).kind).toBe('tiles3d'); expect((await good('https://t.test/a.copc.laz')).draws).toBe('volume'); expect((await good('https://t.test/a/plots.geojson')).kind).toBe('geojson'); expect(asked).toEqual([])
  })
  it('when it cannot be, why, as far as a browser can know it', async () => {
    expect(await why('http://a.test/wms')).toBe('not-https'); expect(await why('hello')).toBe('not-a-map'); expect(await why('https://a.test/plan.png')).toBe('one-picture')
    expect(await why('https://a.test/wms')).toBe('silent'); answer = wall; asked.length = 0; expect(await why('https://a.test/wms')).toBe('unclear'); expect(asked).toHaveLength(1)
    answer = () => res('no', 'text/plain', 403); expect(await why('https://a.test/wms')).toBe('key'); answer = () => res('<ServiceException>Invalid key</ServiceException>'); expect(await why('https://a.test/wms')).toBe('key')
    answer = () => res('<html><body>Town hall</body></html>', 'text/html'); expect(await why('https://a.test/news')).toBe('web-page')
    answer = () => res(wms(`<Layer><Name>a</Name>${box13(5, 45, 11, 48)}</Layer>`, '1.3.0', '<CRS>EPSG:2056</CRS>')); expect(await whatIs('https://a.test/wms', AT)).toEqual({ why: 'other-crs', host: 'a.test', systems: ['EPSG:2056'], n: 1 })
  })
})

describe('what is near of a service of data', () => {
  it('an ArcGIS that does not write GeoJSON, with its holes', () => {
    const out: Array<[number, number]> = [[0, 0], [0, 10], [10, 10], [10, 0], [0, 0]], hole: Array<[number, number]> = [[2, 2], [4, 2], [4, 4], [2, 4], [2, 2]], next = out.map(([x, y]): [number, number] => [x + 20, y])
    expect(fromEsri({ geometry: { rings: [out, hole, next] }, attributes: { a: 1 } })).toMatchObject({ geometry: { type: 'MultiPolygon', coordinates: [[out, hole], [next]] }, properties: { a: 1 } })
    expect(fromEsri({ geometry: { x: 2, y: 41 } })).toMatchObject({ geometry: { type: 'Point', coordinates: [2, 41] } }); expect(fromEsri({ geometry: null })).toBeNull()
  })
  it('is asked only around the project, and says if there was more', async () => {
    answer = (u) => (/items/.test(u) ? json({ type: 'FeatureCollection', numberMatched: 5, features: [{ type: 'Feature', geometry: { type: 'Point', coordinates: [2.17, 41.398] }, properties: {} }] }) : json({ id: 'trees', itemType: 'feature', extent: {}, links: [] }))
    const w = await good('https://api.test/collections/trees'); expect(await bringThings(w, w.items[0], AT, 200)).toMatchObject({ n: 1, more: true })
    const b = /^https:\/\/api\.test\/collections\/trees\/items\?bbox=([\d.,]+)&limit=1000$/.exec(asked[1])![1].split(',').map(Number); expect(b[0]).toBeLessThan(2.17); expect(b[2] - b[0]).toBeLessThan(0.006); expect(b[3] - b[1]).toBeLessThan(0.005)
  })
})

describe('where it reaches', () => {
  it('counts to its nearest side, also by the other way round', () => { expect((reachOf([170, -10, 179, 10], { lat: 0, lon: -179 }) as { km: number }).km).toBeCloseTo(222.4, 0); expect(reachOf(null, AT)).toBeNull() })
  it('from other numbers', () => { const b = boxFrom([241700, 5071300, 242000, 5071600], 3857)!; expect(b[0]).toBeCloseTo(2.1712, 3); expect(b[1]).toBeGreaterThan(41.3); expect(b[1]).toBeLessThan(41.5); expect(boxFrom([0, 0, 1, 1], 'EPSG:999999')).toBeNull() })
  it('the address keeps its key and its file, and loses what is of one request', () => expect(base('http://a.test/m?map=/x&SERVICE=WMS&request=GetMap&token=t')).toBe('https://a.test/m?map=/x&token=t&'))
})

describe('the days of a service', () => {
  it('moments, stretches and long steps', () => {
    expect([stepOf('PT5M'), stepOf('P1D'), stepOf('P1W'), stepOf('x')]).toEqual([300000, 86400000, 604800000, 0])
    const t = readTimes('2026-12-24T00:00:00.000Z/2026-12-27T15:55:00.000Z/PT5M')!; expect([momentsOn(t, '2026-12-24').length, momentsOn(t, '2026-12-27').length, momentsOn(t, '2026-12-28').length]).toEqual([288, 192, 0]); expect(asTime(noonOf(t, '2026-12-25')!)).toBe('2026-12-25T12:00:00Z')
    expect(daysOf(readTimes('2020,2021-05,2026-12-01')!)).toEqual(['2020-01-01', '2021-05-01', '2026-12-01']); expect(readTimes('current')).toBeNull()
    expect(daysOf(readTimes('2026-12-27T12:02:09.000Z,2026-12-27T12:04:08.000Z')!)).toEqual(['2026-12-27']); expect(daysOf(readTimes('2000-01-01/2026-12-27/P1D')!, 30)).toHaveLength(30)
  })
})
