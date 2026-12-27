import { describe, expect, it } from 'vitest'
import { gardenPlots, type GardenPlotInput, type PlotElement } from './garden-plots'
import { createProvenanceTable } from './provenance'
import { parseOsmFeatures, type LatLonPoint } from './osm-features'

const LAT = 41, LON = 1.5, kx = 111_320 * Math.cos((LAT * Math.PI) / 180), ky = 111_132
const at = (x: number, y: number): LatLonPoint => ({ lat: LAT + y / ky, lon: LON + x / kx })
const box = (x: number, y: number, w: number, h: number): LatLonPoint[] => [at(x, y), at(x + w, y), at(x + w, y + h), at(x, y + h)]
const xy = (p: { lat: number; lon: number }): [number, number] => [(p.lon - LON) * kx, (p.lat - LAT) * ky]
/** Three plots of 20 x 30 m in a row north of a street, a house on the first two, a pool behind the first. */
const row = (): GardenPlotInput => ({
  parcels: [0, 1, 2].map((k) => ({ id: `P${k}`, ring: box(k * 20, 6, 20, 30), areaM2: 600 })),
  buildings: [{ id: 'P0', ring: box(5, 14, 10, 9), floorsAboveGround: 2 }, { id: 'P1', ring: box(25, 14, 10, 9), floorsAboveGround: 1 }],
  pools: [{ id: 'P0_PI.1', ring: box(6, 27, 7, 4) }],
  elements: [{ type: 'way', id: 1, tags: { highway: 'residential' }, geometry: [at(-40, 0), at(100, 0)] }],
})
const of = (l: PlotElement[], plot: string, name: string): PlotElement[] => l.filter((e) => e.id.startsWith(`plot-${plot}-${name}`))

describe('gardenPlots', () => {
  it('lays a garden with a gate to the street on a plot with a house', () => {
    const l = gardenPlots(row())
    expect(of(l, 'P0', 'garden').length).toBeGreaterThan(0)
    expect(of(l, 'P0', 'floor').length).toBeGreaterThan(0)
    const [gate] = of(l, 'P0', 'gate')
    expect(gate.type).toBe('node')
    if (gate.type === 'node') { const [x, y] = xy(gate); expect(y).toBeCloseTo(6, 0); expect(x).toBeGreaterThan(1); expect(x).toBeLessThan(19) }
    expect(of(l, 'P0', 'tree').length).toBeGreaterThan(0)
  })

  it('says of everything invented that it is, and of a pool that it is real', () => {
    for (const e of gardenPlots(row())) {
      if (e.id.startsWith('cat-pool')) { expect(e.tags['_src']).toBe('catastro'); expect(e.tags['leisure']).toBe('swimming_pool') }
      else { expect(e.id).toContain('#est'); expect(e.tags['_src']).toBe('viewer') }
    }
    const table = createProvenanceTable(), features = parseOsmFeatures({ elements: gardenPlots(row()) }, { table })
    expect(features.length).toBeGreaterThan(8)
    for (const f of features) if (f.id.includes('#est')) { expect(f.prov?.cls).toBe('visual-only'); expect(f.label).toBeUndefined() }
    expect(features.some((f) => f.style.infra?.kind === 'pool')).toBe(true)
  })

  it('plants no tree in a wing of the house, nor within reach of a wall', () => {
    // The house gives one outline; its other wing is only among the parts.
    const input = row(), wing = box(4, 26, 13, 7), ring = input.buildings[0].ring
    const l = gardenPlots({ ...input, pools: [], buildings: [{ ...input.buildings[0], parts: [{ id: 'a', buildingId: 'P0', ring, floorsAboveGround: 2 }, { id: 'b', buildingId: 'P0', ring: wing, floorsAboveGround: 1 }] }, input.buildings[1]] })
    const boxes = [[5, 14, 15, 23], [4, 26, 17, 33], [25, 14, 35, 23]], trees = l.filter((e) => e.type === 'node' && e.tags['natural'] === 'tree')
    expect(trees.length).toBeGreaterThan(2)
    for (const e of trees) if (e.type === 'node') {
      const [x, y] = xy(e)
      for (const [x0, y0, x1, y1] of boxes) expect(Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(y0 - y, 0, y - y1)), e.id).toBeGreaterThan((Number(e.tags['diameter_crown']) / 2) * 1.25 - 0.1)
    }
  })

  it('shuts a shared edge once', () => {
    const along = (e: PlotElement): boolean => e.type === 'way' && !!e.tags['barrier'] && e.geometry.some((p, k) => { const [x0, y0] = xy(p), [x1, y1] = xy(e.geometry[k + 1] ?? p); return Math.abs(x0 - 20) < 0.3 && Math.abs(x1 - 20) < 0.3 && Math.abs(y1 - y0) > 10 })
    expect(gardenPlots(row()).filter(along)).toHaveLength(1)
  })

  it('leaves the plot nobody built on rough', () => {
    const l = gardenPlots(row())
    expect(of(l, 'P2', 'rough')).toHaveLength(1)
    expect(of(l, 'P2', 'garden')).toHaveLength(0)
    expect(of(l, 'P2', 'gate')).toHaveLength(0)
  })

  it('fences nothing off in a public park', () => {
    const input = row(), ring = box(-5, 4, 70, 40)
    expect(gardenPlots({ ...input, pools: [], elements: [...input.elements, { type: 'way', id: 2, tags: { leisure: 'park' }, geometry: [...ring, ring[0]] }] })).toEqual([])
  })

  it('leaves blocks of flats, fields and lone plots alone', () => {
    const e = row().elements
    expect(gardenPlots({ parcels: [{ id: 'A', ring: box(0, 6, 60, 60) }], buildings: [{ id: 'A', ring: box(5, 10, 40, 14), floorsAboveGround: 4 }], pools: [], elements: e })).toEqual([])
    expect(gardenPlots({ parcels: [{ id: 'B', ring: box(0, 6, 20, 30) }], buildings: [{ id: 'B', ring: box(5, 10, 10, 10), floorsAboveGround: 7 }], pools: [], elements: e })).toEqual([])
    expect(gardenPlots({ parcels: [{ id: 'C', ring: box(0, 6, 120, 90) }], buildings: [{ id: 'C', ring: box(5, 10, 10, 10) }], pools: [], elements: e })).toEqual([])
    expect(gardenPlots({ parcels: [{ id: 'D', ring: box(0, 6, 20, 30) }], buildings: [], pools: [], elements: e })).toEqual([])
  })

  it('keeps off a street mapped a step into the plot, and off a pool already mapped', () => {
    const input = row(), pool = { type: 'way', id: 9, tags: { leisure: 'swimming_pool' }, geometry: [...box(6, 27, 7, 4), at(6, 27)] }
    const l = gardenPlots({ ...input, elements: [{ type: 'way', id: 1, tags: { highway: 'residential', width: '8' }, geometry: [at(-40, 4), at(100, 4)] }, pool] })
    expect(l.some((e) => e.id.startsWith('cat-pool'))).toBe(false)
    for (const e of l) if (e.type === 'way' && e.tags['barrier']) for (const p of e.geometry) expect(xy(p)[1]).toBeGreaterThan(8)
  })

  it('is the same twice, and stops where it is told', () => {
    expect(gardenPlots(row())).toEqual(gardenPlots(row()))
    expect(new Set(gardenPlots({ ...row(), maxPlots: 1 }).filter((e) => e.id.startsWith('plot-')).map((e) => e.id.split('-')[1])).size).toBe(1)
  })
})
