import { describe, it, expect } from 'vitest'
import type { HeightSource } from './buildings'
import {
  classOfHeight, countsAsObserved, createProvenanceTable, fromDemSource, osmSource, overtureSource,
  resolveFeatureProvenance, transformsOf, Xf, PROVENANCE_CLASSES,
} from './provenance'

const T = '2026-11-26T00:00:00.000Z'

describe('provenance table', () => {
  it('dedups by id + sourceDate + method', () => {
    const t = createProvenanceTable()
    const a = t.indexOf(osmSource('osm-overpass', T))
    expect(t.indexOf(osmSource('osm-overpass', '2030-01-01T00:00:00Z'))).toBe(a)
    const b = t.indexOf(overtureSource('2026-08-19.0', T))
    expect(b).not.toBe(a)
    expect(t.indexOf(overtureSource('2026-08-19.0', T))).toBe(b)
    expect(t.indexOf(overtureSource('2026-09-01.0', T))).not.toBe(b)
    expect(t.sources).toHaveLength(3)
  })
  it('accepts initial sources', () => {
    const t = createProvenanceTable([osmSource('omt', T), osmSource('omt', T)])
    expect(t.sources).toHaveLength(1)
  })
})

describe('classOfHeight', () => {
  it('covers every HeightSource', () => {
    const all: Record<HeightSource, string> = {
      osm: 'observed', overture: 'observed', openmaptiles: 'observed', catastro: 'attribute-derived',
      fabric: 'attribute-derived', rule: 'attribute-derived', prior: 'interpolated', default: 'procedural',
    }
    for (const [h, cls] of Object.entries(all)) expect(classOfHeight(h as HeightSource)).toBe(cls)
    for (const cls of Object.values(all)) expect(PROVENANCE_CLASSES).toContain(cls)
  })
})

describe('fromDemSource', () => {
  it('maps a DemSource-like object', () => {
    const p = fromDemSource({ id: 'pnoa-mdt', attribution: '© IGN', bareEarth: true }, T)
    expect(p).toMatchObject({ id: 'pnoa-mdt', attribution: '© IGN', method: 'dem-bare-earth', retrievedAt: T })
    const d = fromDemSource({ id: 'x', attribution: 'a', bareEarth: false }, T)
    expect(d.method).toBe('dsm-surface')
    expect(d.limitations?.length).toBeGreaterThan(0)
  })
})

describe('helpers', () => {
  it('decodes the transform bitmask', () => {
    expect(transformsOf(undefined)).toEqual([])
    expect(transformsOf(Xf.Clipped | Xf.HeightFromPrior)).toEqual(['Clipped', 'HeightFromPrior'])
  })
  it('only observed/reconstructed count as observed', () => {
    expect(countsAsObserved('observed')).toBe(true)
    expect(countsAsObserved('procedural')).toBe(false)
    expect(countsAsObserved('visual-only')).toBe(false)
  })
  it('resolves a feature against the table', () => {
    const t = createProvenanceTable()
    const s = t.indexOf(osmSource('osm-api', T))
    const h = t.indexOf(overtureSource('2026-08-19.0', T))
    const r = resolveFeatureProvenance({
      kind: 'building', height: { heightM: 10, minHeightM: 0, estimated: true, source: 'overture' },
      prov: { s, cls: 'observed', attrs: { height: h }, xf: Xf.Deduped },
    }, t.sources)
    expect(r).toMatchObject({ sourceId: 'osm-api', cls: 'observed', heightClass: 'attribute-derived', transforms: ['Deduped'] })
    expect(r!.attrs).toEqual([{ attr: 'height', sourceId: 'overture', label: 'Overture 2026-08-19.0' }])
    // T-354i: an estimated number is not observed, whoever states it.
    expect(resolveFeatureProvenance({
      kind: 'building', height: { heightM: 10, minHeightM: 0, estimated: false, source: 'overture' },
      prov: { s, cls: 'observed' },
    }, t.sources)!.heightClass).toBe('observed')
    expect(resolveFeatureProvenance({ kind: 'tree', height: { heightM: 1, minHeightM: 0, estimated: true } }, t.sources)).toBeNull()
  })
})
