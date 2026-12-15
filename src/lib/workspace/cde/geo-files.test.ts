import { describe, it, expect } from 'vitest'
import { fileType, addService, addFile, emptyState, rename } from './model'
import {
  detectService, capabilitiesUrl, mapCapabilities, lasHeader, plyHeader, e57Header, xyzSample, geojsonFacts,
  kmlToGeoJson, gpxToGeoJson, vectorToGeoJsonText, tiffHeader, tilesetFacts, geoFacts, geoReadLength, GEO_HEADER_BYTES,
} from './geo-files'
import { planScene, sceneRole, sceneCandidates, newFileScene } from './file-scenes'

describe('type detection', () => {
  it('recognises geospatial files by extension', () => {
    expect(fileType('scan.las')).toBe('pointcloud')
    expect(fileType('scan.copc.laz')).toBe('pointcloud')
    expect(fileType('site.E57')).toBe('pointcloud')
    expect(fileType('pts.xyz')).toBe('pointcloud')
    expect(fileType('roads.geojson')).toBe('vector')
    expect(fileType('roads.geo.json')).toBe('vector')
    expect(fileType('walk.gpx')).toBe('vector')
    expect(fileType('plots.kml')).toBe('vector')
    expect(fileType('dem.tif')).toBe('raster')
    expect(fileType('tileset.json')).toBe('tiles')
    expect(fileType('data.json')).toBe('other')
    expect(fileType('model.ifc')).toBe('ifc')
  })

  it('detects service links', () => {
    expect(detectService('https://a.org/geoserver/ows?service=WFS&request=GetCapabilities')?.kind).toBe('wfs')
    expect(detectService('https://a.org/wms?SERVICE=WMS')?.kind).toBe('wms')
    expect(detectService('https://a.org/wmts/1.0.0/WMTSCapabilities.xml')?.kind).toBe('wmts')
    expect(detectService('https://tile.example.org/{z}/{x}/{y}.png')?.kind).toBe('xyz')
    expect(detectService('https://a.org/city/tileset.json')?.kind).toBe('tiles3d')
    expect(detectService('https://a.org/data/parks.geojson')?.kind).toBe('geojson')
    expect(detectService('https://a.org/inspire/wfs')?.kind).toBe('wfs')
    expect(detectService('ftp://a.org/wfs')).toBeNull()
    expect(detectService('https://a.org/about')).toBeNull()
  })

  it('builds GetCapabilities URLs keeping the endpoint query', () => {
    const u = new URL(capabilitiesUrl('wms', 'https://a.org/cgi?map=x.map&SERVICE=WMS&request=GetMap'))
    expect(u.searchParams.get('map')).toBe('x.map')
    expect(u.searchParams.get('REQUEST')).toBe('GetCapabilities')
    expect(u.searchParams.getAll('SERVICE')).toEqual(['WMS'])
    expect(u.searchParams.has('request')).toBe(false)
  })

  it('keeps a service a service when renamed', () => {
    const [s, id] = addService(emptyState(), null, { name: 'Parcels', service: { kind: 'wfs', url: 'https://a.org/wfs' }, by: 'me' })
    expect(s.nodes[id]).toMatchObject({ type: 'service', size: 0, service: { kind: 'wfs' } })
    expect(rename(s, id, 'Parcels.pdf').nodes[id]).toMatchObject({ type: 'service' })
  })
})

function lasBytes(opts: { minor?: number; legacy?: number; big?: number; compressed?: boolean } = {}): ArrayBuffer {
  const b = new ArrayBuffer(375), v = new DataView(b)
  'LASF'.split('').forEach((c, i) => v.setUint8(i, c.charCodeAt(0)))
  v.setUint8(24, 1); v.setUint8(25, opts.minor ?? 2)
  v.setUint8(104, (opts.compressed ? 0x80 : 0) | 3)
  v.setUint32(107, opts.legacy ?? 1234, true)
  const ext = { 179: 430010, 187: 430000, 195: 4580020, 203: 4580000, 211: 55.5, 219: 12.25 }
  for (const [o, x] of Object.entries(ext)) v.setFloat64(Number(o), x, true)
  if (opts.big != null) v.setBigUint64(247, BigInt(opts.big), true)
  return b
}

describe('point cloud headers', () => {
  it('reads LAS version, count and extent', () => {
    expect(lasHeader(lasBytes())).toEqual({ kind: 'geo', format: 'LAS 1.2', points: 1234, extent: [430000, 4580000, 12.25, 430010, 4580020, 55.5] })
  })
  it('prefers the 64-bit count of LAS 1.4 and flags LAZ', () => {
    const f = lasHeader(lasBytes({ minor: 4, legacy: 0, big: 5_000_000_000, compressed: true }))
    expect(f?.points).toBe(5_000_000_000)
    expect(f?.format).toBe('LAZ 1.4')
  })
  it('rejects non-LAS bytes', () => { expect(lasHeader(new ArrayBuffer(400))).toBeNull() })

  it('reads a PLY header', () => {
    expect(plyHeader('ply\nformat binary_little_endian 1.0\nelement vertex 9001\nproperty float x\nend_header\n')).toMatchObject({ format: 'PLY binary', points: 9001 })
  })
  it('reads the E57 signature', () => {
    const b = new ArrayBuffer(48), v = new DataView(b)
    'ASTM-E57'.split('').forEach((c, i) => v.setUint8(i, c.charCodeAt(0)))
    v.setUint32(8, 1, true)
    expect(e57Header(b)?.format).toBe('E57 1.0')
  })
  it('estimates XYZ points from a prefix', () => {
    const line = '1.0 2.0 3.0\n'
    const sample = line.repeat(10) + '9 9'
    const f = xyzSample(sample, line.length * 1000)
    expect(f?.estimate).toBe(true)
    expect(f?.points).toBe(1000)
    expect(f?.extent).toEqual([1, 2, 3, 1, 2, 3])
    expect(xyzSample('1 2 3\n4 5 6', 11)).toMatchObject({ points: 2, estimate: false, extent: [1, 2, 3, 4, 5, 6] })
  })
  it('only reads a header-sized prefix of a cloud', () => {
    expect(geoReadLength('big.las', 8e9)).toBe(GEO_HEADER_BYTES)
    expect(geoFacts('big.las', lasBytes(), 8e9)?.points).toBe(1234)
  })
})

describe('vector files', () => {
  const fc = JSON.stringify({ type: 'FeatureCollection', features: [
    { type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [2.1, 41.3] } },
    { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: [[2.0, 41.4], [2.2, 41.2]] } },
  ] })
  it('counts features and the extent of GeoJSON', () => {
    expect(geojsonFacts(fc)).toMatchObject({ features: 2, extent: [2.0, 41.2, 0, 2.2, 41.4, 0], crs: 'EPSG:4326' })
  })
  it('estimates from a prefix of a huge file', () => {
    const f = geojsonFacts(fc.slice(0, fc.length), fc.length * 10)
    expect(f).toMatchObject({ estimate: true, features: 20 })
  })
  it('converts KML placemarks', () => {
    const kml = `<?xml version="1.0"?><kml xmlns="http://www.opengis.net/kml/2.2"><Document>
      <Placemark><name>A</name><Point><coordinates>2.1,41.3,0</coordinates></Point></Placemark>
      <Placemark><name>B</name><Polygon><outerBoundaryIs><LinearRing><coordinates>0,0 1,0 1,1 0,0</coordinates></LinearRing></outerBoundaryIs></Polygon></Placemark>
    </Document></kml>`
    const g = kmlToGeoJson(kml)!
    expect(g.features).toHaveLength(2)
    expect(g.features[0]).toMatchObject({ properties: { name: 'A' }, geometry: { type: 'Point', coordinates: [2.1, 41.3, 0] } })
    expect(g.features[1]).toMatchObject({ geometry: { type: 'Polygon' } })
  })
  it('converts GPX waypoints and tracks', () => {
    const gpx = `<gpx xmlns="http://www.topografix.com/GPX/1/1"><wpt lat="41" lon="2"><name>Start</name></wpt>
      <trk><name>Walk</name><trkseg><trkpt lat="41" lon="2"><ele>10</ele></trkpt><trkpt lat="41.1" lon="2.1"><ele>12</ele></trkpt></trkseg></trk></gpx>`
    const g = gpxToGeoJson(gpx)!
    expect(g.features).toHaveLength(2)
    expect(g.features[1]).toMatchObject({ geometry: { type: 'LineString', coordinates: [[2, 41, 10], [2.1, 41.1, 12]] } })
    expect(JSON.parse(vectorToGeoJsonText('walk.gpx', gpx)!).features).toHaveLength(2)
  })
  it('does not call a complete UTF-8 file an estimate', () => {
    const bytes = new TextEncoder().encode(JSON.stringify({ type: 'FeatureCollection', features: [{ type: 'Feature', properties: { name: 'Pic d’Envalira' }, geometry: { type: 'Point', coordinates: [1.7, 42.5] } }] }))
    expect(geoFacts('peaks.geojson', bytes.buffer, bytes.byteLength)).toMatchObject({ features: 1 })
    expect(geoFacts('peaks.geojson', bytes.buffer, bytes.byteLength)?.estimate).toBeUndefined()
  })
  it('refuses non-GeoJSON text', () => { expect(vectorToGeoJsonText('x.geojson', '<html>')).toBeNull() })
})

describe('rasters, tiles and capabilities', () => {
  it('reads GeoTIFF size, EPSG and extent from IFD0', () => {
    const b = new ArrayBuffer(1024), v = new DataView(b)
    v.setUint16(0, 0x4949); v.setUint16(2, 42, true); v.setUint32(4, 8, true)
    const tags: Array<[number, number, number, number]> = [] // tag, type, count, value/offset
    tags.push([256, 3, 1, 100], [257, 3, 1, 50], [33550, 12, 3, 200], [33922, 12, 6, 300], [34735, 3, 8, 400])
    v.setUint16(8, tags.length, true)
    tags.forEach(([t, ty, c, val], i) => { const e = 10 + i * 12; v.setUint16(e, t, true); v.setUint16(e + 2, ty, true); v.setUint32(e + 4, c, true); if (ty === 3 && c === 1) v.setUint16(e + 8, val, true); else v.setUint32(e + 8, val, true) })
    ;[2, 2, 0].forEach((x, i) => v.setFloat64(200 + i * 8, x, true))
    ;[0, 0, 0, 400000, 4600000, 0].forEach((x, i) => v.setFloat64(300 + i * 8, x, true))
    ;[1, 1, 0, 1, 3072, 0, 1, 25831].forEach((x, i) => v.setUint16(400 + i * 2, x, true))
    expect(tiffHeader(b)).toEqual({ kind: 'geo', format: 'GeoTIFF', pixels: [100, 50], crs: 'EPSG:25831', extent: [400000, 4599900, 0, 400200, 4600000, 0] })
  })
  it('reads a tileset region in degrees', () => {
    const f = tilesetFacts(JSON.stringify({ asset: { version: '1.1' }, geometricError: 100, root: { boundingVolume: { region: [0, 0, Math.PI / 180, Math.PI / 90, 10, 80] } } }))
    expect(f?.format).toBe('3D Tiles 1.1')
    expect(f?.extent?.map((x) => Math.round(x))).toEqual([0, 0, 10, 1, 2, 80])
  })
  it('reads WMS capabilities', () => {
    const xml = `<WMS_Capabilities version="1.3.0" xmlns="http://www.opengis.net/wms"><Service><Title>Ortho</Title></Service>
      <Capability><Layer><Title>Root</Title><Layer><Name>ortho</Name><Title>Orthophoto</Title></Layer><Layer><Name>dem</Name></Layer></Layer></Capability></WMS_Capabilities>`
    expect(mapCapabilities(xml)).toMatchObject({ format: 'WMS 1.3.0', title: 'Ortho', layers: ['ortho', 'dem'] })
    expect(mapCapabilities('<html/>')).toBeNull()
  })
})

describe('scene-layer mapping', () => {
  let s = emptyState()
  const ids: Record<string, string> = {}
  for (const name of ['b.ifc', 'scan.laz', 'site.e57', 'paths.gpx', 'dem.tif', 'notes.pdf']) { const [n, id] = addFile(s, null, { name, size: 10, by: 'me' }); s = n; ids[name] = id }
  ;[s, ids.wfs] = addService(s, null, { name: 'Parcels', service: { kind: 'wfs', url: 'https://a.org/wfs', layer: 'cp:Parcel' }, by: 'me' })
  ;[s, ids.wms] = addService(s, null, { name: 'Ortho', service: { kind: 'wms', url: 'https://a.org/wms' }, by: 'me' })

  it('gives each scene file a role', () => {
    expect(sceneRole(s.nodes[ids['b.ifc']] as never)?.role).toBe('model')
    expect(sceneRole(s.nodes[ids['site.e57']] as never)).toEqual({ role: 'reference', reason: 'e57' })
    expect(sceneRole(s.nodes[ids.wms] as never)).toEqual({ role: 'reference', reason: 'raster-service' })
    expect(sceneRole(s.nodes[ids['notes.pdf']] as never)).toBeNull()
    expect(sceneCandidates(s).map((f) => f.name)).toEqual(['b.ifc', 'scan.laz', 'paths.gpx', 'Parcels', 'dem.tif', 'Ortho', 'site.e57'])
  })

  it('orders steps: models, clouds, map, layers; keeps the rest as reference', () => {
    const all = Object.values(ids)
    const sc = newFileScene('Site', all, s)
    expect(sc).toMatchObject({ map: true, terrain: true })
    const p = planScene({ ...sc, fileIds: [...all, 'gone'] }, s)
    expect(p.steps.map((x) => x.op)).toEqual(['model', 'cloud', 'site', 'vector', 'wfs'])
    expect(p.steps[3]).toMatchObject({ name: 'paths' })
    expect(p.steps[4]).toMatchObject({ url: 'https://a.org/wfs', typeName: 'cp:Parcel' })
    expect(p.reference.map((r) => r.reason).sort()).toEqual(['dem', 'e57', 'raster-service'])
    expect(p.missing).toEqual(['gone'])
    expect(p.mapNeedsModel).toBe(false)
  })

  it('has no map without a model to place, and says so', () => {
    const sc = newFileScene('Scan only', [ids['scan.laz']], s)
    expect(sc.map).toBe(false)
    const p = planScene({ ...sc, map: true }, s)
    expect(p.steps.map((x) => x.op)).toEqual(['cloud'])
    expect(p.mapNeedsModel).toBe(true)
  })
})
