import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { attachParts, catastroSource, parseCatastroBuildings, parseCatastroParts } from './catastro-buildings'
import { applyFusionProvenance, fuseCatastro, type PseudoWay } from './catastro-fusion'
import { fetchCatastroBuildings } from './catastro-source'
import { parseOsmFeatures } from './osm-features'
import { createProvenanceTable, osmSource, overtureSource, Xf } from './provenance'

const fx = (n: string) => readFileSync(join(__dirname, '__fixtures__', n), 'latin1')
const SMALL = fx('catastro-bu-small.gml')
const POBLENOU = fx('catastro-poblenou.gml')

const catastro = () => attachParts(parseCatastroBuildings(SMALL), parseCatastroParts(SMALL))
const bbox = { south: 41.389, west: 2.199, north: 41.391, east: 2.201 }

/** OSM traced the first Catastro building (no height), and nothing else. */
function osmElements(): unknown[] {
  return [{
    type: 'way', id: 101, tags: { building: 'yes' },
    geometry: [
      { lat: 41.39, lon: 2.2 }, { lat: 41.39, lon: 2.2003 },
      { lat: 41.3902, lon: 2.2003 }, { lat: 41.3902, lon: 2.2 }, { lat: 41.39, lon: 2.2 },
    ],
  }]
}

function run(opts: { elements?: unknown[]; overture?: PseudoWay[]; keep?: (r: ReadonlyArray<{ lat: number; lon: number }>) => boolean } = {}) {
  const table = createProvenanceTable()
  const now = '2026-11-29T00:00:00Z'
  const sources = {
    osm: table.indexOf(osmSource('osm-overpass', now)),
    catastro: table.indexOf(catastroSource(now)),
    overture: table.indexOf(overtureSource('2026-10', now)),
  }
  const elements = opts.elements ?? osmElements()
  const fused = fuseCatastro({ elements, overture: opts.overture ?? [], catastro: catastro(), sources, keep: opts.keep })
  const features = parseOsmFeatures({ elements: [...elements, ...fused.extra] }, { bbox, table, base: 'osm-overpass' })
  applyFusionProvenance(features, fused.prov)
  return { fused, features: features.filter((f) => f.kind === 'building'), sources, table }
}

describe('Catastro fusion pipeline (fixture GML → parseOsmFeatures)', () => {
  it('keeps one building where OSM and Catastro trace the same footprint', () => {
    const { features, fused } = run()
    expect(fused.catastroFused).toBe(1)
    expect(fused.catastroOnly).toBe(1)
    expect(features.map((f) => f.id).sort()).toEqual(['w101', 'wcat-0000001XX0000X'])
  })

  it('takes the OSM geometry and the Catastro floors × 3 m as height', () => {
    const { features, sources } = run()
    const b = features.find((f) => f.id === 'w101')!
    expect(b.height.source).toBe('catastro')
    expect(b.height.heightM).toBeCloseTo(24) // max part floors 8 × 3 m
    expect(b.height.estimated).toBe(true)
    expect(b.prov?.s).toBe(sources.osm)
    expect(b.prov?.attrs?.geometry).toBe(sources.osm)
    expect(b.prov?.attrs?.height).toBe(sources.catastro)
    expect(b.prov?.attrs?.levels).toBe(sources.catastro)
    expect(b.prov?.attrs?.use).toBe(sources.catastro)
    expect(b.prov?.cls).toBe('attribute-derived')
    expect((b.prov!.xf ?? 0) & Xf.Deduped).toBe(Xf.Deduped)
  })

  it('gives the height to the copy that is drawn when the map brings a way twice', () => {
    const { features } = run({ elements: [...osmElements(), ...osmElements()] })
    expect(features.filter((f) => f.id === 'w101')).toHaveLength(1)
    expect(features.find((f) => f.id === 'w101')!.height.heightM).toBeCloseTo(24)
  })

  it('adds a Catastro-only building with its own source, and floors = 0 is not a height', () => {
    const { features, sources, table } = run()
    const c = features.find((f) => f.id === 'wcat-0000001XX0000X')!
    expect(c.prov?.s).toBe(sources.catastro)
    expect(table.sources[c.prov!.s].id).toBe('catastro')
    expect(c.height.source).not.toBe('catastro')
    expect(c.height.heightM).toBeGreaterThan(0)
  })

  it('a Catastro height beats an Overture one; the duplicate Overture footprint goes', () => {
    const ovt: PseudoWay = {
      type: 'way', id: 'ovt-x', tags: { building: 'yes', height: '40', _src: 'overture' },
      geometry: [
        { lat: 41.3905, lon: 2.2005 }, { lat: 41.3905, lon: 2.2007 },
        { lat: 41.3907, lon: 2.2007 }, { lat: 41.3907, lon: 2.2005 },
      ],
    }
    const { features } = run({ overture: [ovt] })
    expect(features.some((f) => f.id === 'wovt-x')).toBe(false)
    const c = features.find((f) => f.id === 'wcat-0000001XX0000X')!
    // Catastro has no floors here, so the Overture height fills in.
    expect(c.height.heightM).toBeCloseTo(40)
    expect(c.height.source).toBe('overture')
  })

  it('refuses a Catastro-only footprint the model replaces', () => {
    const { features, fused } = run({ keep: () => false })
    expect(fused.catastroOnly).toBe(0)
    expect(features.map((f) => f.id)).toEqual(['w101'])
  })
})

describe('real Catastro sample (Poblenou, Barcelona)', () => {
  it('parses buildings, plain-text currentUse and part floors', () => {
    const b = attachParts(parseCatastroBuildings(POBLENOU), parseCatastroParts(POBLENOU))
    expect(b.length).toBe(3)
    expect(b[0].id).toBe('2940602DF3824B')
    expect(b[0].currentUse).toBe('1_residential')
    expect(b[0].dateOfConstruction).toBe('2004-01-01')
    expect(b[0].ring.length).toBeGreaterThan(10)
    expect(b.every((x) => x.ring.every((p) => p.lat > 41.4 && p.lat < 41.41 && p.lon > 2.19 && p.lon < 2.21))).toBe(true)
    expect(b.some((x) => (x.floorsAboveGround ?? 0) > 0)).toBe(true)
  })
})

describe('fetchCatastroBuildings', () => {
  const box: [number, number, number, number] = [2.198, 41.402, 2.2016, 41.4047]
  it('reads both layers of a tile and attaches floors', async () => {
    const calls: string[] = []
    const fetchImpl = (async (url: string) => {
      calls.push(url)
      return new Response(new TextEncoder().encode(POBLENOU), { status: 200 })
    }) as unknown as typeof fetch
    const b = await fetchCatastroBuildings(box, { deadline: Date.now() + 5000, fetchImpl })
    expect(calls.some((u) => u.includes('BU:Building&'))).toBe(true)
    expect(calls.some((u) => u.includes('BU:BuildingPart'))).toBe(true)
    expect(b.length).toBe(3)
  })

  it('returns empty, without throwing, when the deadline passes', async () => {
    const fetchImpl = ((_: string, init?: RequestInit) => new Promise((_r, rej) => {
      init?.signal?.addEventListener('abort', () => rej(new Error('aborted')))
    })) as unknown as typeof fetch
    const b = await fetchCatastroBuildings(box, { deadline: Date.now() + 50, fetchImpl })
    expect(b).toEqual([])
  })
})
