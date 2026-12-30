import { describe, expect, it } from 'vitest'
import { buildSceneDoc, validateSceneDoc } from './scene-doc'
import { keyless, keylessUrl, readShow, readShownDoc, type SceneShow } from './scene-show'

const show: SceneShow = {
  models: [
    { m: 'a', name: 'CASA-P03.ifc', project: 'p1', stream: '', delivery: 'd3', visible: true, opacity: 1, shift: [1, 2, 3] },
    { m: 'b', name: 'estacion.ifc', url: '/demo/estacion.ifc', visible: true, opacity: 0.4, at: { position: [10, 0, -4], rotation: [0, 90, 0] } },
  ],
  see: [{ m: '*', class: 'IFCSPACE' }, { m: 'a', storey: 'P03' }, { m: 'a', storey: 'P01', class: 'IFCDOOR' }, { m: 'a', property: { set: 'Pset_WallCommon', name: 'IsExternal', value: 'true' } }, { m: 'b', ids: ['2O2Fr$t4X7Zf8NOew3FLOH'] }],
  only: [{ m: 'a', layer: 'A-WALL' }],
  camera: { position: [1, 2, 3], target: [0, 0, 0], ortho: 12 },
  cuts: { planes: [{ point: [0, 1.2, 0], normal: [0, -1, 0] }], filled: true, color: '#222222' },
  map: { on: true, base: 'vt-standard', terrain: true, terrainStyle: 'imagery', exaggeration: 1.5, buildings: true, detail: 'simple', tone: 'neutral', look: 'daylight', tuning: { exposure: 1.1 }, relief: { sunAzimuth: 200, sunAltitude: 30 }, vehicles: false, kinds: { tree: false, water: true }, subsurface: 'cut', place: { lat: 41.38, lon: 2.14, rotationDeg: 12, heightOffsetM: -3, of: 'a', at: [4, 6] } },
  colours: 'discipline', left: ['Scan.laz'], keys: ['Trenes'],
}
const doc = { ...buildSceneDoc({ meta: { title: 'Sants' }, models: [], layers: [], twin: null, view: { background: '#ffffff' } }), show }

describe('what a scene keeps besides what a link carries', () => {
  it('comes back the same', () => {
    expect(readShow(JSON.parse(JSON.stringify(show)))).toEqual(show)
    const back = readShownDoc(JSON.parse(JSON.stringify(doc)))!
    expect(back.show).toEqual(show); expect(back.view.background).toBe('#ffffff'); expect(back.models).toEqual([])
  })
  it('a reader from before opens the document and does not see it', () => {
    const r = validateSceneDoc({ ...doc, models: [{ url: '/a.ifc' }] })
    expect(r.ok && 'show' in r.doc).toBe(false)
  })
  it('leaves out what cannot be read, and never a rule that would hide it all', () => {
    expect(readShow({ models: [] })).toBeNull(); expect(readShow('x')).toBeNull()
    const r = readShow({ models: [{ m: 'a', name: 'x' }, { m: 'a', name: 'twice' }, { m: '*', name: 'all' }], see: [{ m: 'a' }, { m: 'z', class: 'IFCWALL' }, { m: 'a', class: 3 }, { m: 'a', ids: [] }, { m: 'a', class: 'IFCWALL' }], camera: { position: [1, 2], target: [0, 0, 0] }, cuts: { planes: [{ point: [0, 0, 0], normal: [0, 0, 0] }] }, map: { on: true, place: { lat: 200, lon: 1 } } })!
    expect(r.models).toHaveLength(1); expect(r.see).toEqual([{ m: 'a', class: 'IFCWALL' }]); expect(r.camera).toBeUndefined(); expect(r.cuts).toBeUndefined(); expect(r.map).toEqual({ on: true })
  })
})

describe('keys', () => {
  it('go out of an address, and the rest of it stays', () => {
    expect(keylessUrl('https://a.eu/wms?layers=x&api_key=S3CR3T&f=json')).toBe('https://a.eu/wms?layers=x&f=json')
    expect(keylessUrl('https://me:S3CR3T@a.eu/x')).toBe('https://a.eu/x')
    expect(keylessUrl('https://a.eu/x#access_token=S3CR3T')).toBe('https://a.eu/x')
    expect(keylessUrl('https://a.eu/x?layers=a,b')).toBe('https://a.eu/x?layers=a,b')
    expect(keylessUrl('/models/a.ifc?v=2')).toBe('/models/a.ifc?v=2')
    expect(keylessUrl('/x?token=S3CR3T&v=2')).toBe('/x?v=2')
  })
  it('go out of anywhere in a document, and it says how many there were', () => {
    const dirty = { layers: [{ name: 'Buses', source: { type: 'url', url: 'https://a.eu/b?token=S3CR3T' }, headers: { 'X-Key': 'S3CR3T' }, symbology: { field: 'key', key: 'status' } }], note: 'see https://u:S3CR3T@b.eu/ now', twin: { sources: [{ url: 'wss://c.eu/m?apikey=S3CR3T', password: 'S3CR3T' }] } }
    const r = keyless(dirty)
    expect(JSON.stringify(r.value)).not.toContain('S3CR3T'); expect(r.took).toBe(5)
    expect(r.value.layers[0].symbology).toEqual({ field: 'key', key: 'status' }); expect(JSON.stringify(dirty)).toContain('S3CR3T')
  })
})
