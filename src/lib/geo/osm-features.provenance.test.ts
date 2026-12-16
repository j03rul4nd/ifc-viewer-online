import { describe, it, expect } from 'vitest'
import { parseOsmFeatures } from './osm-features'
import { createProvenanceTable } from './provenance'
import { DATA_SOURCE_TAG, dataSourceOf } from './buildings'
import {
  fuseOvertureAttributes, overtureFootprintTags, HEIGHT_SOURCE_TAG, OVERTURE_RELEASE_TAG,
} from './overture-footprints'

const sq = (x: number) => [
  { lat: 41.38, lon: 2.18 + x }, { lat: 41.38, lon: 2.1801 + x },
  { lat: 41.3801, lon: 2.1801 + x }, { lat: 41.3801, lon: 2.18 + x }, { lat: 41.38, lon: 2.18 + x },
]
const T = '2026-11-26T00:00:00.000Z'

describe('parseOsmFeatures provenance', () => {
  it('stamps every feature and tells the feeds apart', () => {
    const osmTags: Record<string, string> = { building: 'yes' }
    fuseOvertureAttributes(osmTags, { tags: { height: '12' }, src: ['msft'] }, '2026-08-19.0')
    const ovt = { ...overtureFootprintTags({ id: 'a', ring: sq(0.01) }, '2026-08-19.0'), [DATA_SOURCE_TAG]: 'overture' }
    expect(dataSourceOf(ovt)).toBe('overture')
    const json = { elements: [
      { type: 'way', id: 1, tags: osmTags, geometry: sq(0) },
      { type: 'way', id: 'ovt-a', tags: ovt, geometry: sq(0.01) },
      { type: 'way', id: 3, tags: { building: 'yes', [DATA_SOURCE_TAG]: 'openmaptiles' }, geometry: sq(0.02) },
      { type: 'node', id: 4, lat: 41.38, lon: 2.185, tags: { natural: 'tree' } },
    ] }
    const table = createProvenanceTable()
    const fs = parseOsmFeatures(json, { table, base: 'osm-api', retrievedAt: T })
    expect(fs.length).toBeGreaterThanOrEqual(4)
    expect(fs.every((f) => f.prov && table.sources[f.prov.s])).toBe(true)
    const src = (id: string) => table.sources[fs.find((f) => f.id.startsWith(id))!.prov!.s]!
    expect(src('w1').id).toBe('osm-api')
    expect(src('wovt-a')).toMatchObject({ id: 'overture', sourceDate: '2026-08-19.0' })
    expect(src('w3').id).toBe('omt')
    expect(src('n4').id).toBe('osm-api')
    const b1 = fs.find((f) => f.id === 'w1')!
    expect(osmTags[HEIGHT_SOURCE_TAG]).toBe('overture')
    expect(osmTags[OVERTURE_RELEASE_TAG]).toBe('2026-08-19.0')
    expect(table.sources[b1.prov!.attrs!.height!]!.id).toBe('overture')
    expect(b1.height.source).toBe('overture')
    // Overture's own footprint: height source == geometry source → no attrs.
    expect(fs.find((f) => f.id === 'wovt-a')!.prov!.attrs).toBeUndefined()
    // Table stays tiny: one entry per (dataset, release, method).
    expect(table.sources.map((s) => s.id).sort()).toEqual(['omt', 'osm-api', 'overture'])
  })

  it('defaults to Overpass without options', () => {
    const fs = parseOsmFeatures({ elements: [{ type: 'way', id: 9, tags: { building: 'yes' }, geometry: sq(0) }] })
    expect(fs[0]!.prov).toEqual({ s: 0, cls: 'observed' })
  })
})
