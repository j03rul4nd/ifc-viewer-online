import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { attachParts, catastroSource, parseCatastroBuildings, parseCatastroParts } from './catastro-buildings'
import { applyFusionProvenance, fuseCatastro, type PseudoWay } from './catastro-fusion'
import { applyBuildingPatch, diffBuildingFeatures, joinUpdates, lateUpdateApplies, PLOT_KINDS, type CatastroUpdate } from './catastro-late'
import { parseOsmFeatures, type OsmFeature } from './osm-features'
import { createProvenanceTable, osmSource, overtureSource } from './provenance'

const SMALL = readFileSync(join(__dirname, '__fixtures__', 'catastro-bu-small.gml'), 'latin1')
const bbox = { south: 41.389, west: 2.199, north: 41.391, east: 2.201 }
const ring = (lat: number, lon: number, d = 0.0003) => [
  { lat, lon }, { lat, lon: lon + d }, { lat: lat + 0.0002, lon: lon + d }, { lat: lat + 0.0002, lon }, { lat, lon },
]

/**
 * The worker's two passes over ONE provenance table: the scene sent without
 * Catastro, then the late pass with it (geo-buildings.worker.ts, T-355c).
 */
function twoPasses() {
  const table = createProvenanceTable()
  const base = () => ({
    elements: [
      { type: 'way', id: 101, tags: { building: 'yes' }, geometry: ring(41.39, 2.2) },
      { type: 'way', id: 7, tags: { highway: 'residential' }, geometry: [{ lat: 41.3895, lon: 2.1995 }, { lat: 41.3895, lon: 2.2005 }] },
    ] as unknown[],
    overture: [] as PseudoWay[],
  })
  const parse = (elements: unknown[], extra: PseudoWay[]) =>
    parseOsmFeatures({ elements: [...elements, ...extra] }, { bbox, table, base: 'osm-overpass' })

  const a = base()
  const first = parse(a.elements, a.overture)

  const b = base()
  const now = '2026-11-29T00:00:00Z'
  const sources = {
    osm: table.indexOf(osmSource('osm-overpass', now)),
    catastro: table.indexOf(catastroSource(now)),
    overture: table.indexOf(overtureSource('2026-10', now)),
  }
  const catastro = attachParts(parseCatastroBuildings(SMALL), parseCatastroParts(SMALL))
  const fused = fuseCatastro({ elements: b.elements, overture: b.overture, catastro, sources })
  const second = parse(b.elements, fused.extra)
  applyFusionProvenance(second, fused.prov)
  return { first, second, table, sources }
}

const ids = (fs: readonly OsmFeature[]) => fs.map((f) => f.id)

describe('late Catastro pass', () => {
  it('sends only the buildings it changed, and the patch lands the second pass exactly', () => {
    const { first, second } = twoPasses()
    const patch = diffBuildingFeatures(first, second)
    // With its storeys known a house may get the typical trees of its yard: they come along.
    const yard = (f: OsmFeature): boolean => f.kind === 'tree' && f.id.startsWith('yard-w101-') && f.height.estimated === true
    expect(patch.upsert.every((f) => f.kind === 'building' || yard(f))).toBe(true)
    expect(ids(patch.upsert.filter((f) => !yard(f))).sort()).toEqual(['w101', 'wcat-0000001XX0000X'])
    const out = applyBuildingPatch(first, patch)
    expect(ids(out).sort()).toEqual(ids(second).sort())
    expect(out.find((f) => f.id === 'w101')!.height.source).toBe('catastro')
    // The street was not touched and is the same object.
    expect(out.find((f) => f.kind !== 'building')).toBe(first.find((f) => f.kind !== 'building'))
  })

  it('keeps the first reply provenance indices valid: the table only grows', () => {
    const { first, second, table, sources } = twoPasses()
    const osmIx = first.find((f) => f.id === 'w101')!.prov!.s
    expect(osmIx).toBe(sources.osm)
    expect(second.find((f) => f.id === 'w101')!.prov!.s).toBe(osmIx)
    expect(second.find((f) => f.id === 'w101')!.prov!.attrs!.height).toBe(sources.catastro)
    expect(table.sources[sources.catastro].id).toBe('catastro')
  })

  it('leaves no duplicates, even applied twice', () => {
    const { first, second } = twoPasses()
    const patch = diffBuildingFeatures(first, second)
    const once = applyBuildingPatch(first, patch)
    const twice = applyBuildingPatch(once, patch)
    expect(new Set(ids(twice)).size).toBe(twice.length)
    expect(ids(twice)).toEqual(ids(once))
  })

  it('removes a footprint the fusion absorbed', () => {
    const before = [
      { id: 'wovt-1', kind: 'building' }, { id: 'w1', kind: 'building' }, { id: 'w2', kind: 'road' },
    ] as unknown as OsmFeature[]
    const after = [{ id: 'w1', kind: 'building', height: 1 }, { id: 'w2', kind: 'road' }] as unknown as OsmFeature[]
    const patch = diffBuildingFeatures(before, after)
    expect(patch.removed).toEqual(['wovt-1'])
    expect(ids(applyBuildingPatch(before, patch))).toEqual(['w1', 'w2'])
  })

  it('an unchanged late pass is an empty patch', () => {
    const { first } = twoPasses()
    expect(diffBuildingFeatures(first, first)).toEqual({ upsert: [], removed: [] })
  })

  it('applies to the request and area still shown; drops it after a zone change or unmount', () => {
    const u = { id: 'r1' }
    expect(lateUpdateApplies(u, { requestId: 'r1', requestKey: 'k', currentKey: 'k', mounted: true })).toBe(true)
    expect(lateUpdateApplies(u, { requestId: 'r1', requestKey: 'k', currentKey: 'k2', mounted: true })).toBe(false)
    expect(lateUpdateApplies(u, { requestId: 'r1', requestKey: 'k', currentKey: null, mounted: true })).toBe(false)
    expect(lateUpdateApplies(u, { requestId: 'r1', requestKey: 'k', currentKey: 'k', mounted: false })).toBe(false)
    expect(lateUpdateApplies(u, { requestId: 'r2', requestKey: 'k', currentKey: 'k', mounted: true })).toBe(false)
  })
})

describe('late pass carries the BCN inventory trees (T-359c)', () => {
  const tree = (id: string, lat: number, extra: Record<string, unknown> = {}) =>
    ({ id, kind: 'tree', ...extra, points: [{ lat, lon: 2.2 }] }) as unknown as OsmFeature
  const road = { id: 'r1', kind: 'road' } as unknown as OsmFeature

  it('adds the late trees and drops the OSM trees they replaced, leaving other kinds alone', () => {
    const first = [tree('osm-1', 41.39), tree('osm-2', 41.391), road]
    const second = [tree('osm-2', 41.391), tree('bcn-1', 41.39, { species: 'Platanus' }), tree('bcn-2', 41.392), road]
    const patch = diffBuildingFeatures(first, second)
    expect(patch.upsert.map((f) => f.id).sort()).toEqual(['bcn-1', 'bcn-2'])
    expect(patch.removed).toEqual(['osm-1'])
    const out = applyBuildingPatch(first, patch)
    expect(out.map((f) => f.id).sort()).toEqual(['bcn-1', 'bcn-2', 'osm-2', 'r1'])
    expect(applyBuildingPatch(out, patch)).toEqual(out)
  })
})

describe('joinUpdates', () => {
  it('keeps both, and the later word on a building', () => {
    const f = (id: string, h = 3) => ({ id, kind: 'building', height: { heightM: h } }) as unknown as OsmFeature
    const u = (upsert: OsmFeature[], removed: string[]) => ({ type: 'catastro-update', id: '1', upsert, removed, sources: [], counts: {}, overture: 0, catastro: { added: 0, fused: 0 } }) as unknown as CatastroUpdate
    const out = joinUpdates(u([f('a'), f('b')], ['x', 'y']), u([f('b', 9), f('y')], ['a']))
    expect(out.upsert.map((v) => v.id)).toEqual(['b', 'y'])
    expect(out.removed).toEqual(['x', 'a'])
  })
})

describe('applyBuildingPatch with plots', () => {
  it('takes away a garden or a wall that is no longer there', () => {
    const f = (id: string, kind: string) => ({ id, kind }) as unknown as OsmFeature
    const out = applyBuildingPatch([f('h', 'building'), f('g', 'green'), f('w', 'barrier'), f('r', 'rail')], { upsert: [f('g2', 'green')], removed: ['g', 'w'] }, PLOT_KINDS)
    expect(out.map((v) => v.id)).toEqual(['h', 'r', 'g2'])
  })
})
