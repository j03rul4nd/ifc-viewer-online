import { describe, it, expect } from 'vitest'
import { conflateBuildings, overlap, sameBuilding, type BuildingCandidate } from './building-conflation'
import { Xf } from './provenance'

const LAT = 41.39
const KX = 111_320 * Math.cos((LAT * Math.PI) / 180)
const KY = 111_132
/** Rectangle in metres from an origin near Barcelona. */
const rect = (x: number, y: number, w: number, h: number) => [
  { lat: LAT + y / KY, lon: 2.2 + x / KX },
  { lat: LAT + y / KY, lon: 2.2 + (x + w) / KX },
  { lat: LAT + (y + h) / KY, lon: 2.2 + (x + w) / KX },
  { lat: LAT + (y + h) / KY, lon: 2.2 + x / KX },
]
const SRC = { osm: 0, catastro: 1, overture: 2 }

describe('overlap', () => {
  it('IoU of identical rings is ~1, of disjoint 0', () => {
    expect(overlap(rect(0, 0, 20, 20), rect(0, 0, 20, 20)).iou).toBeGreaterThan(0.95)
    expect(overlap(rect(0, 0, 20, 20), rect(50, 0, 20, 20)).iou).toBe(0)
  })
  it('adjacent terraced houses are not the same building', () => {
    expect(sameBuilding(rect(0, 0, 6, 15), rect(6.2, 0, 6, 15))).toBe(false)
  })
})

describe('conflateBuildings', () => {
  it('full overlap: one building, OSM geometry, Catastro levels/use/date', () => {
    const c: BuildingCandidate[] = [
      { id: 'osm:w1', source: 'osm', ring: rect(0, 0, 20, 30), levels: 5, use: 'yes' },
      { id: 'cat:A', source: 'catastro', ring: rect(0.5, 0.3, 20, 30), levels: 7, use: '1_residential', date: '1992-01-01' },
      { id: 'ov:1', source: 'overture', ring: rect(-0.5, 0, 20, 30), heightM: 30 },
    ]
    const out = conflateBuildings(c, SRC)
    expect(out).toHaveLength(1)
    const b = out[0]
    expect(b.id).toBe('osm:w1')
    expect([...b.members].sort()).toEqual(['cat:A', 'osm:w1', 'ov:1'])
    expect(b.levels).toBe(7)
    expect(b.use).toBe('1_residential')
    expect(b.date).toBe('1992-01-01')
    // no OSM height tag: Catastro floors x 3 m beats the Overture tag
    expect(b.heightM).toBe(21)
    expect(b.heightBasis).toBe('levels')
    expect(b.prov.cls).toBe('attribute-derived')
    expect(b.prov.attrs).toEqual({ geometry: 0, levels: 1, use: 1, date: 1, height: 1 })
    expect(b.prov.xf).toBe(Xf.Deduped)
  })

  it('height priority: measured > OSM tag > Catastro floors', () => {
    const base: BuildingCandidate[] = [
      { id: 'o', source: 'osm', ring: rect(0, 0, 20, 20), heightM: 18 },
      { id: 'c', source: 'catastro', ring: rect(0, 0, 20, 20), levels: 4 },
    ]
    expect(conflateBuildings(base, SRC)[0]).toMatchObject({ heightM: 18, heightBasis: 'tag' })
    const m: BuildingCandidate[] = [...base, { id: 'v', source: 'overture', ring: rect(0, 0, 20, 20), heightMeasured: 19.4 }]
    const r = conflateBuildings(m, SRC)[0]
    expect(r).toMatchObject({ heightM: 19.4, heightBasis: 'measured' })
    expect(r.prov.attrs?.height).toBe(2)
  })

  it('partial overlap: a Catastro part inside an OSM block fuses (containment)', () => {
    const out = conflateBuildings([
      { id: 'osm:block', source: 'osm', ring: rect(0, 0, 60, 60) },
      { id: 'cat:part', source: 'catastro', ring: rect(5, 5, 20, 20), levels: 3 },
    ], SRC)
    expect(out).toHaveLength(1)
    expect(out[0].id).toBe('osm:block')
    expect(out[0].levels).toBe(3)
  })

  it('a slight partial overlap keeps both', () => {
    const out = conflateBuildings([
      { id: 'osm:a', source: 'osm', ring: rect(0, 0, 20, 20) },
      { id: 'cat:b', source: 'catastro', ring: rect(17, 0, 20, 20) },
    ], SRC)
    expect(out).toHaveLength(2)
  })

  it('only in Catastro: Catastro geometry, no duplicates', () => {
    const out = conflateBuildings([
      { id: 'osm:a', source: 'osm', ring: rect(0, 0, 20, 20) },
      { id: 'cat:a', source: 'catastro', ring: rect(0, 0, 20, 20) },
      { id: 'cat:z', source: 'catastro', ring: rect(100, 0, 15, 15), levels: 2, date: '1970-01-01' },
    ], SRC)
    expect(out).toHaveLength(2)
    const z = out.find((b) => b.id === 'cat:z')!
    expect(z.prov.s).toBe(1)
    expect(z.prov.attrs?.geometry).toBe(1)
    expect(z.heightM).toBe(6)
    expect(z.prov.xf).toBeUndefined()
  })

  it('only in Overture: kept with Overture geometry and height; slivers dropped', () => {
    const out = conflateBuildings([
      { id: 'ov:big', source: 'overture', ring: rect(0, 0, 12, 12), heightM: 9 },
      { id: 'ov:tiny', source: 'overture', ring: rect(50, 0, 3, 3) },
    ], SRC)
    expect(out).toHaveLength(1)
    expect(out[0]).toMatchObject({ id: 'ov:big', heightM: 9, heightBasis: 'tag' })
    expect(out[0].prov).toMatchObject({ s: 2, cls: 'observed', attrs: { geometry: 2, height: 2 } })
  })

  it('no height anywhere: left for the prior', () => {
    const out = conflateBuildings([{ id: 'o', source: 'osm', ring: rect(0, 0, 10, 10) }], SRC)
    expect(out[0].heightM).toBeUndefined()
    expect(out[0].prov.attrs?.height).toBeUndefined()
  })

  it('two OSM buildings never merge with each other', () => {
    const out = conflateBuildings([
      { id: 'o1', source: 'osm', ring: rect(0, 0, 10, 10) },
      { id: 'o2', source: 'osm', ring: rect(0, 0, 10, 10) },
    ], SRC)
    expect(out).toHaveLength(2)
  })
})
