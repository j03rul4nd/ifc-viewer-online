import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { hideKeys, keepKeys, keysOf, ownProvider, readGround, readWmts, tryGround, withKeys } from './own-ground'

let answer: (url: string, init?: RequestInit) => Promise<Response> | Response = () => { throw new TypeError('Failed to fetch') }
const asked: string[] = []
beforeEach(() => { asked.length = 0; localStorage.clear(); vi.stubGlobal('fetch', async (u: string, i?: RequestInit) => { asked.push(String(u)); return answer(String(u), i) }) })
afterEach(() => { vi.unstubAllGlobals() })
const text = (body: string, type = 'text/xml', status = 200): Response => new Response(body, { status, headers: { 'content-type': type } })
const png = (): Response => new Response(new Uint8Array([1, 2, 3]), { headers: { 'content-type': 'image/png' } }), size = async (): Promise<number> => 256, HERE = { lat: 41.4, lon: 2.17 }
/** Nothing readable from a web page, though the server is there. */
const wall = (_: string, i?: RequestInit): Response => { if (i?.mode === 'no-cors') return new Response(null); throw new TypeError('Failed to fetch') }

const WMTS = (set: string, crs: string, ids: string[], more = '', from = 0) => `<Capabilities xmlns="http://www.opengis.net/wmts/1.0" xmlns:ows="http://www.opengis.net/ows/1.1" xmlns:xlink="http://www.w3.org/1999/xlink">
<ows:ServiceProvider><ows:ProviderName>City of Test</ows:ProviderName></ows:ServiceProvider><ows:OperationsMetadata><ows:Operation name="GetTile"><ows:DCP><ows:HTTP><ows:Get xlink:href="http://maps.test/wmts?"/></ows:HTTP></ows:DCP></ows:Operation></ows:OperationsMetadata>
<Contents><Layer><ows:Title>Aerial 2025</ows:Title><ows:Identifier>aerial</ows:Identifier><Style isDefault="true"><ows:Identifier>normal</ows:Identifier></Style><Format>image/jpeg</Format><TileMatrixSetLink><TileMatrixSet>${set}</TileMatrixSet></TileMatrixSetLink>${more}</Layer>
<TileMatrixSet><ows:Identifier>${set}</ows:Identifier><ows:SupportedCRS>urn:ogc:def:crs:EPSG::${crs}</ows:SupportedCRS>${ids.map((i, z) => `<TileMatrix><ows:Identifier>${i}</ows:Identifier><ScaleDenominator>${559082264.0287178 / 2 ** (z + from)}</ScaleDenominator><TopLeftCorner>-20037508.342789244 20037508.342789244</TopLeftCorner><TileWidth>256</TileWidth><MatrixWidth>${2 ** (z + from)}</MatrixWidth></TileMatrix>`).join('')}</TileMatrixSet></Contents></Capabilities>`

describe('keys of a map', () => {
  it('go out of the address and come back, and only if they are here', () => {
    const at = 'https://tiles.test/{z}/{x}/{y}.png?apikey=abc123&style=dark&access_token=zz9', h = hideKeys(at)
    expect(h).toEqual({ url: 'https://tiles.test/{z}/{x}/{y}.png?apikey={key}&style=dark&access_token={key2}', keys: ['abc123', 'zz9'] })
    expect([keysOf(h.url), withKeys(h.url)]).toEqual([2, null]); keepKeys(h.url, h.keys); expect(withKeys(h.url)).toBe(at)
    const g = { id: 'own-1', name: 'Mine', url: h.url, attribution: '', maxZoom: 19, side: 256, at: '', by: '' }
    expect(ownProvider(g)).toMatchObject({ urlTemplate: at, attribution: 'Mine' }); localStorage.clear(); expect(ownProvider(g)).toBeNull()
  })
  it('also in the path, or as a user before the server', () => {
    expect(hideKeys('https://maps.test/wmts/1.0.0/9f8e7d6c5b4a39281706f5e4/GoogleMapsCompatible/{z}/{y}/{x}.jpg')).toEqual({ url: 'https://maps.test/wmts/1.0.0/{key}/GoogleMapsCompatible/{z}/{y}/{x}.jpg', keys: ['9f8e7d6c5b4a39281706f5e4'] })
    expect(hideKeys('https://me:pass@maps.test/{z}/{x}/{y}.png').url).toBe('https://maps.test/{z}/{x}/{y}.png')
  })
  it('leaves alone what is not one', () => { for (const u of ['https://a.test/{z}/{x}/{y}.png', 'https://a.test/ortofoto_catalunya_2025_mosaic/{z}/{x}/{y}.png', 'https://a.test/wms?LAYERS=x&BBOX={bbox-epsg-3857}&STYLES=']) expect(hideKeys(u)).toEqual({ url: u, keys: [] }) })
})

describe('what is at an address', () => {
  it('tiles as they are, without asking anybody', async () => { expect(await readGround(' https://a.test/{z}/{x}/{y}.png ')).toEqual({ layers: [{ name: '', title: '', template: 'https://a.test/{z}/{x}/{y}.png' }], attribution: '' }); expect(asked).toEqual([]) })
  it('says no to what is not one, and to what is not safe', async () => { expect([await readGround('http://a.test/{z}/{x}/{y}.png'), await readGround('hello'), await readGround('https://a.test/page.html'), await readGround('javascript:alert(1)')]).toEqual(['not-https', 'not-a-map', 'not-a-map', 'not-a-map']) })
  it('a WMTS by its capabilities, in https and with its levels', async () => {
    answer = () => text(WMTS('GM', '3857', ['EPSG:3857:0', 'EPSG:3857:1', 'EPSG:3857:2']))
    expect(await readGround('https://maps.test/wmts?request=GetCapabilities&service=WMTS&map=a')).toEqual({ attribution: 'City of Test', layers: [{ name: 'aerial', title: 'Aerial 2025', template: 'https://maps.test/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=aerial&STYLE=normal&TILEMATRIXSET=GM&TILEMATRIX={level}&TILEROW={y}&TILECOL={x}&FORMAT=image%2Fjpeg', levels: ['EPSG:3857:0', 'EPSG:3857:1', 'EPSG:3857:2'] }] })
    expect(asked).toEqual(['https://maps.test/wmts?map=a&SERVICE=WMTS&REQUEST=GetCapabilities'])
  })
  it('a level is known by its size and not by its name', () => { expect(readWmts(WMTS('NW', '3857', ['01', '02', '03'], '', 1), 'https://maps.test/w').layers[0].levels).toEqual(['', '01', '02', '03']); expect(readWmts(WMTS('NW', '3857', ['0', '1']).replaceAll('-20037508.342789244 ', '-900000 '), 'https://maps.test/w')).toMatchObject({ layers: [], others: 1 }) })
  it('one with addresses of its own', () => { expect(readWmts(WMTS('GM', '900913', ['0', '1'], '<Dimension><ows:Identifier>Time</ows:Identifier><Default>2025</Default></Dimension><ResourceURL format="image/jpeg" resourceType="tile" template="https://t.test/{Style}/{Time}/{TileMatrixSet}/{TileMatrix}/{TileRow}/{TileCol}.jpg"/>'), 'https://maps.test/w').layers[0].template).toBe('https://t.test/normal/2025/GM/{z}/{y}/{x}.jpg') })
  it('in other coordinates, says so: a WMTS, one tile of it, and a WMS', async () => {
    answer = () => text(WMTS('UTM31', '25831', ['0', '1'])); expect(await readGround('https://maps.test/wmts')).toBe('other-crs')
    expect(await readGround('https://maps.test/w?SERVICE=WMTS&TILEMATRIXSET=EPSG:25830&TILEMATRIX=3&TILEROW=1&TILECOL=2')).toBe('other-crs')
    answer = () => text('<WMS_Capabilities><Service><Title>T</Title></Service><Capability><Layer><CRS>EPSG:25831</CRS><Name>a</Name></Layer></Capability></WMS_Capabilities>'); expect(await readGround('https://maps.test/wms?')).toBe('other-crs')
  })
  it('a WMS with its layers, and its key goes along', async () => {
    answer = () => text('<WMS_Capabilities><Service><Title>Town</Title></Service><Capability><Layer><CRS>EPSG:3857</CRS><Layer><Name>plots</Name><Title>Plots</Title></Layer></Layer></Capability></WMS_Capabilities>')
    const r = await readGround('https://maps.test/wms?token=s3cret'); expect(r).toMatchObject({ attribution: 'Town', layers: [{ title: 'Plots' }] }); expect((r as { layers: Array<{ template: string }> }).layers[0].template).toContain('token=s3cret')
  })
  it('an ArcGIS with squares, and one without them', async () => {
    answer = () => text('{"singleFusedMapCache":true,"tileInfo":{"spatialReference":{"wkid":102100}},"copyrightText":"Town"}', 'application/json'); expect(await readGround('https://g.test/arcgis/rest/services/A/MapServer')).toMatchObject({ attribution: 'Town', layers: [{ template: 'https://g.test/arcgis/rest/services/A/MapServer/tile/{z}/{y}/{x}' }] })
    answer = () => text('{"singleFusedMapCache":false}', 'application/json'); expect(((await readGround('https://g.test/arcgis/rest/services/A/MapServer?token=q1')) as { layers: Array<{ template: string }> }).layers[0].template).toMatch(/\/export\?bbox=\{bbox-epsg-3857\}.*token=q1$/)
    answer = () => text('{"error":{"code":499}}', 'application/json'); expect(await readGround('https://g.test/arcgis/rest/services/A/MapServer')).toBe('key')
  })
})

describe('trying it on the place', () => {
  const T = 'https://a.test/{z}/{x}/{y}.png', upTo = (max: number, min = 0) => (u: string): Response => { const z = Number(/test\/(\d+)\//.exec(u)![1]); return z <= max && z >= min ? png() : text('', 'text/plain', 404) }
  it('finds how near it goes, with few requests', async () => {
    answer = upTo(19); expect(await tryGround({ template: T }, HERE, size)).toMatchObject({ maxZoom: 19, side: 256 }); expect(asked.length).toBeLessThanOrEqual(5)
    answer = upTo(14); expect(await tryGround({ template: T }, HERE, size)).toMatchObject({ maxZoom: 14 })
  })
  it('asks each level by the name of its server, and the ones it has not are not asked', async () => { answer = () => png(); expect(await tryGround({ template: 'https://a.test/{level}/{x}/{y}.png', levels: [...Array<string>(16).fill(''), 'L16', 'L17', 'L18'] }, HERE, size)).toMatchObject({ maxZoom: 18 }); expect(asked.every((u) => /\/L1[78]\//.test(u))).toBe(true) })
  it('each way of failing by its name', async () => {
    const why = async (f: typeof answer): Promise<unknown> => { answer = f; return tryGround({ template: T }, HERE, size) }
    expect(await why(() => { throw new TypeError('x') })).toBe('silent')
    vi.stubGlobal('Image', class { onload = (): void => undefined; onerror = (): void => undefined; naturalWidth = 256; set src(_: string) { queueMicrotask(() => (sees ? this.onload() : this.onerror())) } })
    let sees = true; expect(await why(wall)).toBe('not-from-a-web'); sees = false; expect(await why(wall)).toBe('unclear')
    expect(await why(() => text('no', 'text/plain', 403))).toBe('key'); expect(await why(() => text('<ServiceException>Invalid API key</ServiceException>'))).toBe('key')
    expect(await why(() => text('<ServiceException code="InvalidCRS">x</ServiceException>'))).toBe('other-crs')
    expect(await why(() => text('', 'text/plain', 404))).toBe('not-here'); expect(asked.length).toBeLessThan(30)
    expect(await why(() => text('<html>Welcome</html>', 'text/html'))).toBe('no-picture'); expect(await why(() => text('', 'text/plain', 503))).toBe('silent')
    vi.stubGlobal('navigator', { onLine: false }); expect(await why(() => { throw new TypeError('x') })).toBe('offline')
  })
})
