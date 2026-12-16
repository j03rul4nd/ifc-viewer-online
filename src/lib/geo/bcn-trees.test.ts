import { describe, it, expect } from 'vitest'
import {
  bcnCovers, bcnTreeSize, createBcnTreeFilter, mergeBcnTreesStandalone, nearestTrees,
  BCN_TREE_PREFIX, type BcnTree,
} from './bcn-trees'
import { streamBcnTrees, fetchBcnTrees } from './bcn-trees-source'
import { resolveFeatureProvenance, osmSource, countsAsObserved } from './provenance'
import { buildPointKeepOut } from './tree-seeding'
import type { OsmFeature } from './osm-features'

const HEADER = '"codi","x_etrs89","y_etrs89","latitud","longitud","tipus_element","espai_verd","adreca","cat_especie_id","cat_nom_cientific","cat_nom_castella","cat_nom_catala","categoria_arbrat","data_plantacio","tipus_aigua","tipus_reg","geom","catalogacio","codi_barri","nom_barri","codi_districte","nom_districte"'
const row = (codi: string, lat: number, lon: number, sp: string, cat: string, pl = ''): string =>
  `"${codi}","1","2","${lat}","${lon}","ARBRE VIARI","","C\\ Mallorca, 1",1,"${sp}","x","Pi pinyoner; pi ""pinyer""","${cat}","${pl}","","","POINT (1 2)","","1","B","2","D"`
const CSV = [HEADER,
  row('A1', 41.39, 2.16, 'Platanus x hispanica', 'PRIMERA', '2001-03-04'),
  row('A2', 41.391, 2.161, 'Phoenix canariensis', 'TERCERA'),
  row('FAR', 41.45, 2.20, 'Celtis australis', 'SEGONA'),
].join('\r\n') + '\r\n'
const BOX = { south: 41.385, west: 2.155, north: 41.395, east: 2.165 }

describe('bcn-trees CSV filter', () => {
  it('keeps only rows in the box, whatever the chunking', () => {
    for (const size of [1, 7, 64, CSV.length]) {
      const f = createBcnTreeFilter(BOX)
      for (let i = 0; i < CSV.length; i += size) f.push(CSV.slice(i, i + size))
      const out = f.end()
      expect(f.rows).toBe(3)
      expect(out.map((t) => t.c)).toEqual(['A1', 'A2'])
      expect(out[0]).toMatchObject({ lat: 41.39, lon: 2.16, sp: 'Platanus x hispanica', cat: 'PRIMERA', pl: '2001-03-04' })
      expect(out[1].pl).toBeUndefined()
    }
  })

  it('streams a fetched body without the whole file', async () => {
    const bytes = new TextEncoder().encode(CSV)
    const body = new ReadableStream<Uint8Array>({
      start(c) { for (let i = 0; i < bytes.length; i += 5) c.enqueue(bytes.slice(i, i + 5)); c.close() },
    })
    const fetchImpl = (async () => new Response(body, {
      headers: { 'last-modified': 'Tue, 24 Nov 2026 01:00:14 GMT' } })) as unknown as typeof fetch
    const r = await streamBcnTrees(BOX, { fetchImpl })
    expect(r.trees).toHaveLength(2)
    expect(r.sourceDate).toBe('2026-11-24')
  })

  it('does not download when the device may not', async () => {
    let called = false
    const fetchImpl = (async () => { called = true; return new Response('') }) as unknown as typeof fetch
    const r = await fetchBcnTrees(BOX, { allowDownload: false, fetchImpl })
    expect(called).toBe(false)
    expect(r.trees).toEqual([])
  })
})

describe('bcn coverage and size', () => {
  it('covers Barcelona only', () => {
    expect(bcnCovers(BOX)).toBe(true)
    expect(bcnCovers({ south: 40.41, west: -3.71, north: 40.42, east: -3.70 })).toBe(false) // Madrid
    expect(bcnCovers({ south: 41.97, west: 2.81, north: 41.99, east: 2.83 })).toBe(false)   // Girona
  })
  it('maps categoria_arbrat through the documented table', () => {
    expect(bcnTreeSize('PRIMERA').heightM).toBeGreaterThan(bcnTreeSize('SEGONA').heightM)
    expect(bcnTreeSize('SEGONA').heightM).toBeGreaterThan(bcnTreeSize('TERCERA').heightM)
    expect(bcnTreeSize('')).toEqual({ heightM: 8, crownRadiusM: 3 })
  })
})

const tree = (id: string, lat: number, lon: number): OsmFeature => ({
  id, kind: 'tree', point: { lat, lon },
  height: { heightM: 8, minHeightM: 0, estimated: true },
  style: { roofShape: 'flat', roofHeightM: 0 }, prov: { s: 0, cls: 'observed' },
})

describe('mergeBcnTrees', () => {
  const inv: BcnTree[] = [
    { c: 'A1', lat: 41.39, lon: 2.16, sp: 'Platanus x hispanica', cat: 'PRIMERA', pl: '2001-03-04' },
  ]
  const osm = [
    tree('n1', 41.39 + 1.5 / 111_320, 2.16),  // 1.5 m away: the same tree
    tree('n2', 41.39 + 10 / 111_320, 2.16),   // 10 m away: another tree
  ]
  const src = [osmSource('osm-overpass', '2026-11-30T00:00:00Z')]

  it('dedupes OSM trees within the radius; the inventory wins', () => {
    const r = mergeBcnTreesStandalone(osm, inv, src, { sourceDate: '2026-11-24', retrievedAt: 'now' })
    expect(r.deduped).toBe(1)
    expect(r.features.map((f) => f.id)).toEqual([`${BCN_TREE_PREFIX}A1`, 'n2'])
    expect(r.features[0].point).toEqual({ lat: 41.39, lon: 2.16 })
    expect(r.features[0].label).toBe('Platanus x hispanica')
  })

  it('carries observed position/species and an attribute-derived height, credited to the city', () => {
    const r = mergeBcnTreesStandalone(osm, inv, src, { sourceDate: '2026-11-24', retrievedAt: 'now' })
    const f = r.features[0]
    const p = resolveFeatureProvenance(f, r.sources)!
    expect(p.cls).toBe('observed')
    expect(countsAsObserved(p.cls)).toBe(true)
    expect(p.sourceId).toBe('bcn-arbrat')
    expect(p.sourceDate).toBe('2026-11-24')
    expect(p.licence).toBe('CC BY 4.0')
    expect(p.attribution).toBe('Ajuntament de Barcelona (CC BY 4.0)')
    expect(p.heightClass).toBe('attribute-derived')
    expect(p.attrs.find((a) => a.attr === 'height')?.label).toMatch(/categoria_arbrat/)
    expect(f.height.estimated).toBe(true)
    expect(f.height.heightM).toBe(16)
  })

  it('changes nothing without inventory trees (outside Barcelona)', () => {
    const r = mergeBcnTreesStandalone(osm, [], src, { retrievedAt: 'now' })
    expect(r.features).toEqual(osm)
    expect(r.sources).toEqual(src)
  })

  it('nearestTrees keeps the ones closest to the centre', () => {
    const many: BcnTree[] = [0, 5, 1, 3].map((k) => ({ c: `t${k}`, lat: 41.39 + k * 1e-4, lon: 2.16, sp: '', cat: '' }))
    expect(nearestTrees(many, { lat: 41.39, lon: 2.16 }, 2).map((t) => t.c)).toEqual(['t0', 't1'])
  })
})

describe('buildPointKeepOut (seeding avoids real trees)', () => {
  it('blocks within the radius only', () => {
    const k = buildPointKeepOut([{ x: 0, y: 0 }, { x: 100, y: 100 }], 4)
    expect(k(3, 0)).toBe(true)
    expect(k(-2, -2)).toBe(true)
    expect(k(5, 0)).toBe(false)
    expect(k(101, 99)).toBe(true)
    expect(buildPointKeepOut([], 4)(0, 0)).toBe(false)
  })
})
