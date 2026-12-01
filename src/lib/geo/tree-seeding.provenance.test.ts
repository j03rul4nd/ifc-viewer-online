import { describe, it, expect } from 'vitest'
import { seededTreeFeatures, SEEDED_TREE_PREFIX } from './tree-seeding'
import { parseOsmFeatures } from './osm-features'
import { createProvenanceTable, osmSource } from './provenance'
import { censusFeatures } from './feature-audit'
import { provenanceLegend } from './provenance-overlay'

const T = '2026-11-27T00:00:00.000Z'

describe('seeded tree provenance (T-359)', () => {
  const table = createProvenanceTable()
  const mapped = parseOsmFeatures(
    { elements: [{ type: 'node', id: 7, lat: 41.38, lon: 2.18, tags: { natural: 'tree' } }] },
    { table, base: 'osm-overpass', retrievedAt: T },
  )
  const seeded = seededTreeFeatures(
    [{ id: 'g1-0', lat: 41.381, lon: 2.181 }, { id: 'g1-1', lat: 41.382, lon: 2.182 }],
    table.sources, T,
  )
  const all = [...mapped, ...seeded.features]

  it('mapped natural=tree nodes are observed; seeded trees are procedural, source "seeded"', () => {
    const osmTree = mapped.find((f) => f.kind === 'tree')!
    expect(osmTree.prov!.cls).toBe('observed')
    expect(seeded.sources[osmTree.prov!.s]!.id).toBe('osm-overpass')
    for (const f of seeded.features) {
      expect(f.kind).toBe('tree')
      expect(f.id.startsWith(SEEDED_TREE_PREFIX)).toBe(true)
      expect(f.prov!.cls).toBe('procedural')
      expect(seeded.sources[f.prov!.s]!.id).toBe('seeded')
    }
  })

  it('the census and the provenance legend count them apart', () => {
    const c = censusFeatures([], all, [], [], seeded.sources)
    expect(c.bySource.seeded).toBe(2)
    expect(c.bySource['osm-overpass']).toBe(1)
    expect(c.byClass.procedural).toBe(2)
    expect(c.byClass.observed).toBe(1)
    const legend = provenanceLegend(all, seeded.sources)
    expect(legend.find((e) => e.cls === 'procedural')!.count).toBe(2)
    expect(legend.find((e) => e.cls === 'observed')!.count).toBe(1)
  })

  it('does not touch the input table and reuses an existing seeded entry', () => {
    const base = [osmSource('osm-api', T)]
    const once = seededTreeFeatures([{ id: 'a', lat: 1, lon: 1 }], base, T)
    expect(base).toHaveLength(1)
    const twice = seededTreeFeatures([{ id: 'b', lat: 1, lon: 1 }], once.sources, T)
    expect(twice.sources).toHaveLength(2)
    expect(seededTreeFeatures([], base, T).features).toEqual([])
  })
})
