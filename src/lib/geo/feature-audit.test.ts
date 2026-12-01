import { describe, it, expect } from 'vitest'
import { parseOsmFeatures, type FeatureLoss, type OsmFeature } from './osm-features'
import { censusFeatures, NO_PROVENANCE, SCENE_PROBES } from './feature-audit'
import { createProvenanceTable, osmSource, overtureSource, PROVENANCE_CLASSES } from './provenance'
import fixture from './__fixtures__/portvell.json'

const f = (id: string, prov?: OsmFeature['prov']): OsmFeature =>
  ({ id, kind: 'building', prov } as unknown as OsmFeature)

describe('censusFeatures — provenance', () => {
  it('counts bySource through the table and byClass with every class present', () => {
    const t = createProvenanceTable()
    const osm = t.indexOf(osmSource('osm-overpass', '2026-01-01T00:00:00Z'))
    const ov = t.indexOf(overtureSource('2026-10-22.0', '2026-01-01T00:00:00Z'))
    const feats = [
      f('w1', { s: osm, cls: 'observed' }), f('w2', { s: osm, cls: 'observed' }),
      f('w3', { s: ov, cls: 'observed' }), f('n4', { s: osm, cls: 'procedural' }),
      f('w5', { s: 9, cls: 'interpolated' }), f('w6'),
    ]
    const c = censusFeatures([], feats, [], SCENE_PROBES, t.sources)
    expect(c.bySource).toEqual({ 'osm-overpass': 3, overture: 1, '#9?': 1, [NO_PROVENANCE]: 1 })
    expect(Object.keys(c.byClass).sort()).toEqual([...PROVENANCE_CLASSES].sort())
    expect(c.byClass).toMatchObject({ observed: 3, procedural: 1, interpolated: 1, reconstructed: 0 })
    expect(c.withoutProvenance).toBe(1)
  })

  it('keys by index when no table is given', () => {
    const c = censusFeatures([], [f('w1', { s: 0, cls: 'observed' })])
    expect(c.bySource).toEqual({ '#0': 1 })
  })
})

describe('censusFeatures — Port Vell fixture provenance', () => {
  const elements = fixture.elements as unknown as Array<{ type?: string; id?: number; tags?: Record<string, string> }>
  const table = createProvenanceTable()
  const losses: FeatureLoss[] = []
  const features = parseOsmFeatures(
    { elements }, { bbox: fixture._bbox as never, table, onDrop: (l) => losses.push(l) },
  ) as OsmFeature[]
  const c = censusFeatures(elements, features, losses, SCENE_PROBES, table.sources)

  it('leaves no parsed feature without provenance', () => {
    expect(features.length).toBeGreaterThan(0)
    expect(c.withoutProvenance).toBe(0)
    expect(c.bySource[NO_PROVENANCE]).toBeUndefined()
  })

  it('has no procedural feature among parsed OSM and sums match', () => {
    expect(c.byClass.procedural).toBe(0)
    const total = Object.values(c.byClass).reduce((a, b) => a + b, 0)
    expect(total).toBe(c.parsedFeatures)
    expect(c.bySource['osm-overpass']).toBeGreaterThan(0)
  })
})
