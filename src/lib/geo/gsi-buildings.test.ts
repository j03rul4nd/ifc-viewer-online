import { describe, expect, it } from 'vitest'
import { resolveBuildingHeight } from './buildings'
import { buildingRings, fetchGsiBuildings, gsiElements, gsiTiles, newGsiBuildings, parseGsiTile, type GsiBuilding } from './gsi-buildings'
import { parseOsmFeatures } from './osm-features'
import { createProvenanceTable } from './provenance'

const SITE = { lat: 35.645, lon: 139.669 }, KX = 111_320 * Math.cos((SITE.lat * Math.PI) / 180)
const box = (x: number, y: number, w: number, d = w) => [[0, 0], [w, 0], [w, d], [0, d], [0, 0]].map(([a, b]) => ({ lat: SITE.lat + (y + b) / 111_132, lon: SITE.lon + (x + a) / KX }))
const b = (id: string, x: number, y: number, w = 8, cls: GsiBuilding['cls'] = 'ordinary'): GsiBuilding => ({ id, ring: box(x, y, w), holes: [], cls, areaM2: w * w })
const ids = (l: GsiBuilding[]) => l.map((q) => q.id)

describe('the outlines of Japan\'s mapping authority', () => {
  it('fills the plots OSM left empty and never doubles a house it has', () => {
    const osm = [box(0, 0, 8)]
    // The same house traced 2 m off, its neighbour 0.5 m away, and one across the lane.
    expect(ids(newGsiBuildings([b('same', 2, 1), b('next', 8.5, 0), b('far', 30, 0)], osm, SITE, 300, 100))).toEqual(['next', 'far'])
  })
  it('refuses an outline that swallows a mapped house, and one inside a mapped block', () => {
    expect(newGsiBuildings([b('block', -20, -20, 60)], [box(0, 0, 8)], SITE, 300, 100)).toEqual([])
    expect(newGsiBuildings([b('small', 20, 20, 6)], [box(0, 0, 60)], SITE, 300, 100)).toEqual([])
  })
  it('keeps the nearest when there are too many, and none past its reach', () => {
    expect(ids(newGsiBuildings([b('c', 200, 0), b('a', 10, 0), b('b', 60, 0), b('out', 400, 0)], [], SITE, 300, 2))).toEqual(['a', 'b'])
  })
  it('reads a tile: classes, courtyards, and a building at the edge told once', () => {
    const sq = (x: number, y: number, w: number, back = false) => { const r = [[x, y], [x + w, y], [x + w, y + w], [x, y + w], [x, y]].map(([p, q]) => ({ x: p, y: q })); return back ? r.reverse() : r }
    const feats = [
      { vt_code: 3101, g: [sq(100, 100, 80)] }, { vt_code: 3102, g: [sq(400, 400, 400), sq(500, 500, 100, true)] },
      { vt_code: 3111, g: [sq(900, 900, 80)] }, { vt_code: 3101, g: [sq(4070, 10, 80)] }, { vt_code: 3101, g: [sq(1500, 1500, 10)] },
    ]
    const [t] = gsiTiles(SITE.lat, SITE.lon, 1)
    const got = parseGsiTile(t, { length: feats.length, extent: 4096, feature: (i) => ({ properties: { vt_code: feats[i].vt_code }, loadGeometry: () => feats[i].g }) })
    expect(got.map((q) => [q.cls, q.holes.length])).toEqual([['ordinary', 0], ['solid', 1]])
    expect(got[0].areaM2).toBeGreaterThan(80); expect(got[0].areaM2).toBeLessThan(110)
  })
  it('goes through the parser as a building that says where it comes from, its height a guess', () => {
    const court: GsiBuilding = { ...b('gsi-1', 50, 0, 30, 'solid'), holes: [box(60, 10, 10)] }
    const table = createProvenanceTable(), els = gsiElements([b('gsi-0', 0, 0), court])
    const f = parseOsmFeatures({ elements: els }, { table }).filter((q) => q.kind === 'building')
    expect(f).toHaveLength(2)
    for (const q of f) { expect(table.sources[q.prov!.s].attribution).toContain('国土地理院'); expect(q.height).toMatchObject({ estimated: true, basis: 'guess' }) }
    expect(buildingRings(els)).toHaveLength(2)
  })
  it('keeps a guess inside what the class allows, and leaves everyone else alone', () => {
    const h = (cls: string, building = 'office') => resolveBuildingHeight({ building, '_gsi:class': cls }).heightM
    expect(h('ordinary')).toBeLessThanOrEqual(8.5)
    expect(h('solid', 'yes')).toBeGreaterThanOrEqual(10)
    expect(h('tall')).toBeGreaterThanOrEqual(60)
    expect(resolveBuildingHeight({ building: 'house' }).heightM).toBe(6)
  })
  it('asks nothing outside Japan', async () => {
    expect(await fetchGsiBuildings({ lat: 41.38, lon: 2.17 }, 500)).toEqual([])
    expect(await fetchGsiBuildings({ lat: 37.55, lon: 126.98 }, 500)).toEqual([])
  })
})
