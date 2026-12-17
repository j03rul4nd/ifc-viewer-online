import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { columnsOf } from './sqlite'
import { readContainers, suggestedLayers } from './read'
import { parseGeoJson, projectLayer } from '../geojson'
import { toGeoJsonDoc } from '../layer-files'
import { buildVectorLayer, DEFAULT_STYLE } from '../vector-mesh'
import type { FileLayer } from './types'
import type { SceneAnchor } from '../../geo/scene-anchor'

const ANCHOR: SceneAnchor = { lat: 0, lon: 0, elevationM: null, scene: { x: 0, y: 5, z: 0 }, rotationDeg: 0, grid: null, source: 'ifc', label: '' }

const fixture = (name: string) => ({ name, bytes: new Uint8Array(readFileSync(join(__dirname, 'fixtures', name))) })
const layersOf = (...names: string[]): FileLayer[] => {
  const [r] = readContainers(names.map(fixture))
  if (!r?.ok) throw new Error(r ? r.errorKey : 'nothing read')
  return r.layers
}

describe('GeoPackage', () => {
  const layers = layersOf('site.gpkg')

  it('reads every feature table with its CRS, attributes and rowid', () => {
    expect(layers.map((l) => [l.name, l.crs, l.features.length])).toEqual([['Parcels', 'EPSG:25832', 300], ['buildings 3D', 'EPSG:25832', 1]])
    const f = layers[0].features[299]
    expect(f.id).toBe(300)
    // The long text spans overflow pages; 300 rows span interior b-tree pages.
    expect(f.properties).toEqual({ use: 'Wohnen ñ', area_m2: 100.5, note: 'x'.repeat(6000), big: -123456789012 })
    expect(f.geometry).toEqual({ type: 'Polygon', coordinates: [[[292299, 5630500], [292309, 5630500], [292309, 5630510], [292299, 5630510], [292299, 5630500]]] })
  })

  it('draws a building with walls as 3D faces standing on the ground', () => {
    const parsed = parseGeoJson(toGeoJsonDoc(layers[1]))
    if (!parsed.ok) throw parsed.error
    expect(parsed.value.solids).toBe(1)
    const [w, s] = parsed.value.bbox!
    expect(w).toBeCloseTo(6.05, 2); expect(s).toBeCloseTo(50.789, 2)
    const anchor = { ...ANCHOR, lat: s, lon: w }
    const projected = projectLayer(parsed.value, anchor, 'relative')
    const ys = projected[0].lists.flat().map((p) => p.y)
    // z runs 200–212 m in the file: 12 m of building from the ground up.
    expect(Math.max(...ys) - Math.min(...ys)).toBeCloseTo(12, 3)
    const built = buildVectorLayer({ features: projected, style: DEFAULT_STYLE, heightMode: 'relative', anchorY: Math.min(...ys), ground: () => 40 })
    expect(built.bounds.min.y).toBeCloseTo(40, 3)
    expect(built.bounds.max.y).toBeCloseTo(52, 3)
    expect(built.stats).toMatchObject({ volumes: 1, triangles: 12 })
  })

  it('suggests the 3D layer alone rather than every copy of the city', () => {
    expect(suggestedLayers(layers)).toEqual([1])
  })

  it('reports a damaged file instead of throwing', () => {
    const cut = fixture('site.gpkg')
    const [r] = readContainers([{ ...cut, bytes: cut.bytes.slice(0, 5000) }])
    expect(r).toMatchObject({ ok: false })
    expect(readContainers([{ name: 'a.gpkg', bytes: new Uint8Array(200) }])[0]).toMatchObject({ ok: false, errorKey: 'error.notGeoPackage' })
  })
})

it('reads column names whatever their quoting', () => {
  expect(columnsOf('CREATE TABLE "t" ("fid" INTEGER PRIMARY KEY NOT NULL, [geo m] BLOB, `c,d` DECIMAL(10,2), plain TEXT DEFAULT \'a,b)\', CONSTRAINT k UNIQUE (plain))'))
    .toEqual({ names: ['fid', 'geo m', 'c,d', 'plain'], rowid: 0 })
})

describe('Shapefile', () => {
  it('joins its parts, reads the CRS from the .prj, and gives holes to their polygon', () => {
    const [l] = layersOf('zones.dbf', 'zones.shp', 'zones.prj')
    expect(l).toMatchObject({ name: 'zones', crs: 'EPSG:25831' })
    expect(l.features[0].properties).toEqual({ NAME: 'Nord', AREA: 12.5 })
    expect(l.features[0].geometry).toMatchObject({ type: 'Polygon' })
    expect((l.features[0].geometry as { coordinates: unknown[] }).coordinates).toHaveLength(2)
  })

  it('says so when only a sidecar was picked', () => {
    expect(readContainers([fixture('zones.dbf')])[0]).toMatchObject({ ok: false, errorKey: 'error.shapefileParts' })
  })
})

const enc = (s: string): Uint8Array => new TextEncoder().encode(s)

it('CityJSON: applies the transform and takes the attributes from the parent building', () => {
  const doc = {
    type: 'CityJSON', version: '2.0', transform: { scale: [0.001, 0.001, 0.001], translate: [85000, 446000, 0] },
    metadata: { referenceSystem: 'https://www.opengis.net/def/crs/EPSG/0/7415' },
    CityObjects: {
      b: { type: 'Building', attributes: { year: 1931 } },
      'b-0': { type: 'BuildingPart', parents: ['b'], geometry: [{ type: 'MultiSurface', lod: '1.2', boundaries: [] }, { type: 'Solid', lod: '2.2', boundaries: [[[[0, 1, 2, 3]]]] }] },
    },
    vertices: [[0, 0, 0], [1000, 0, 0], [1000, 0, 3000], [0, 0, 3000]],
  }
  const [r] = readContainers([{ name: 'delft.city.json', bytes: enc(JSON.stringify(doc)) }])
  if (!r.ok) throw new Error(r.errorKey)
  expect(r.layers[0].crs).toBe('EPSG:28992')
  expect(r.layers[0].features).toEqual([{
    type: 'Feature', id: 'b-0', properties: { type: 'BuildingPart', year: 1931 },
    geometry: { type: 'MultiPolygon', coordinates: [[[[85000, 446000, 0], [85001, 446000, 0], [85001, 446000, 3], [85000, 446000, 3], [85000, 446000, 0]]]] },
  }])
})

it('CityGML: keeps the finest LoD and puts Japanese lat-first coordinates the right way round', () => {
  const poly = (z: number) => `<gml:Polygon><gml:exterior><gml:LinearRing><gml:posList>35.1 139.1 ${z} 35.2 139.1 ${z} 35.2 139.2 ${z} 35.1 139.1 ${z}</gml:posList></gml:LinearRing></gml:exterior></gml:Polygon>`
  const xml = `<?xml version="1.0"?><core:CityModel><gml:boundedBy><gml:Envelope srsName="http://www.opengis.net/def/crs/EPSG/0/6697"/></gml:boundedBy>
    <core:cityObjectMember><bldg:Building gml:id="B1"><bldg:measuredHeight uom="m">9.5</bldg:measuredHeight>
    <bldg:lod1Solid>${poly(1)}</bldg:lod1Solid><bldg:lod2MultiSurface>${poly(2)}</bldg:lod2MultiSurface></bldg:Building></core:cityObjectMember></core:CityModel>`
  const [r] = readContainers([{ name: 'tokyo.gml', bytes: enc(xml) }])
  if (!r.ok) throw new Error(r.errorKey)
  expect(r.layers[0].crs).toBe('EPSG:4326')
  expect(r.layers[0].features[0]).toMatchObject({ id: 'B1', properties: { type: 'Building', measuredHeight: 9.5 } })
  expect(r.layers[0].features[0].geometry).toEqual({ type: 'MultiPolygon', coordinates: [[[[139.1, 35.1, 2], [139.1, 35.2, 2], [139.2, 35.2, 2], [139.1, 35.1, 2]]]] })
})

it('a collection of a pin, a route and an area becomes three shapes', () => {
  const r = parseGeoJson({ type: 'Feature', id: 'x', properties: { name: 'Stop' }, geometry: { type: 'GeometryCollection', geometries: [
    { type: 'Point', coordinates: [2, 41] }, { type: 'LineString', coordinates: [[2, 41], [2.1, 41]] }, { type: 'Polygon', coordinates: [[[2, 41], [2.1, 41], [2.1, 41.1], [2, 41]]] },
  ] } })
  expect(r.ok && r.value.counts).toEqual({ point: 1, line: 1, polygon: 1 })
})

it('refuses a custom WKT over an old datum rather than drawing it metres off', () => {
  const layer = (wkt: string): FileLayer => ({ name: 'a', crs: null, wkt, features: [{ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [500000, 0] } }] })
  const tm = (datum: string) => `PROJCS["Site grid",GEOGCS["G",DATUM["${datum}",SPHEROID["GRS 1980",6378137,298.257222101]],PRIMEM["Greenwich",0],UNIT["degree",0.0174532925199433]],PROJECTION["Transverse_Mercator"],PARAMETER["latitude_of_origin",40],PARAMETER["central_meridian",3],PARAMETER["scale_factor",1],PARAMETER["false_easting",500000],PARAMETER["false_northing",0],UNIT["metre",1]]`
  const good = parseGeoJson(toGeoJsonDoc(layer(tm('European_Terrestrial_Reference_System_1989_ETRS89'))))
  expect(good.ok && good.value.bbox?.map((v) => +v.toFixed(6))).toEqual([3, 40, 3, 40])
  const old = parseGeoJson(toGeoJsonDoc(layer(tm('OSGB_1936'))))
  expect(old.ok ? '' : old.error.message).toBe('unknownCrs')
})
