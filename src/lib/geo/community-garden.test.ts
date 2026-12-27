import { describe, expect, it } from 'vitest'
import { housingFamily, type PlanBox } from './housing-estates'
import { parseOsmFeatures, type OsmFeature } from './osm-features'

// A closed block in Madrid: four slabs round a court, with a pool and a paddle court in it.
const at = { lat: 40.5073, lon: -3.666 }, ky = 111_320, kx = ky * Math.cos((at.lat * Math.PI) / 180)
const ll = ([x, y]: readonly [number, number]): { lat: number; lon: number } => ({ lat: at.lat + y / ky, lon: at.lon + x / kx })
const rect = (id: number, x0: number, y0: number, x1: number, y1: number, tags: Record<string, string>): unknown => ({ type: 'way', id, tags, geometry: [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]].map((p) => ll(p as [number, number])) })
const home = { building: 'residential', 'building:levels': '5' }
const block = (more: unknown[] = [], pool: Record<string, string> = {}): OsmFeature[] => parseOsmFeatures({ elements: [
  rect(1, -45, 32, 45, 45, home), rect(2, -45, -45, 45, -32, home), rect(3, -45, -28, -32, 28, home), rect(4, 32, -28, 45, 28, home),
  rect(5, -14, -5, 2, 3, { leisure: 'swimming_pool', ...pool }), rect(6, 10, -10, 20, 10, { leisure: 'pitch', sport: 'padel' }),
  { type: 'way', id: 7, tags: { highway: 'residential' }, geometry: [ll([-80, 55]), ll([80, 55])] }, ...more,
] })
const m = (p: { lat: number; lon: number }): { x: number; y: number } => ({ x: (p.lon - at.lon) * kx, y: (p.lat - at.lat) * ky })
const garden = (fs: ReadonlyArray<OsmFeature>): OsmFeature[] => fs.filter((f) => f.id.startsWith('garden-'))

describe('the garden a community shares', () => {
  it('lays a lawn, ways, a fence and a shower round the pool, and says they are not data', () => {
    const g = garden(block()), of = (k: string): OsmFeature[] => g.filter((f) => f.id.includes(`-${k}`))
    expect(of('lawn').length).toBeGreaterThan(0); expect(of('path').length).toBeGreaterThan(3); expect(of('fence').length).toBeGreaterThan(0); expect(of('shower')).toHaveLength(1); expect(of('tree').length).toBeGreaterThan(4)
    expect(g.every((f) => f.prov?.cls === 'visual-only')).toBe(true)
  })
  it('keeps off the walls, the water and the court', () => {
    for (const f of garden(block())) for (const p of (f.ring ?? [f.point!]).map(m)) {
      if (!/-(path|rail|entry)/.test(f.id)) { expect(Math.abs(p.x), f.id).toBeLessThan(31); expect(Math.abs(p.y), f.id).toBeLessThan(31) }
      expect(p.x > -13.9 && p.x < 1.9 && p.y > -4.9 && p.y < 2.9, f.id).toBe(false)
      expect(p.x > 10.1 && p.x < 19.9 && p.y > -9.9 && p.y < 9.9, f.id).toBe(false)
    }
  })
  it('hangs a gate in the fence of the pool', () => {
    const g = garden(block()), gate = g.find((f) => f.id.endsWith('-gate'))!, fence = g.filter((f) => f.id.includes('-fence'))
    expect(gate.style.gate).toMatchObject({ kind: 'leaf', cars: false }); expect(fence.some((f) => f.style.gates?.some((q) => q.at.lat === gate.point!.lat && q.at.lon === gate.point!.lon))).toBe(true)
  })
  it('shuts the corners between the houses with a railing and a door, unless a way or a fence is there', () => {
    const rails = (fs: OsmFeature[]): number => garden(fs).filter((f) => f.id.includes('-rail')).length
    expect(rails(block())).toBe(4); expect(garden(block()).filter((f) => f.id.includes('-entry'))).toHaveLength(4)
    expect(rails(block([{ type: 'way', id: 20, tags: { highway: 'footway' }, geometry: [ll([-60, 30]), ll([-20, 30])] }]))).toBe(3)
    expect(rails(block([{ type: 'way', id: 21, tags: { barrier: 'fence' }, geometry: [ll([45, 25]), ll([45, 35])] }]))).toBe(3)
  })
  it('makes none where the garden is mapped, nor round a public pool', () => {
    expect(garden(block([rect(9, -28, -28, 28, 28, { leisure: 'garden' })]))).toHaveLength(0)
    expect(garden(block([], { access: 'yes', name: 'Piscina municipal' }))).toHaveLength(0)
  })
  it('sends no path out of the world where there is no room to walk round the water', () => {
    const fs = parseOsmFeatures({ elements: [
      rect(1, -45, 7, 45, 20, home), rect(2, -45, -22, 45, -9, home), rect(3, -31, -9, -18, 7, home), rect(4, 6, -9, 19, 7, home),
      rect(5, -14, -5, 2, 3, { leisure: 'swimming_pool' }), { type: 'way', id: 7, tags: { highway: 'residential' }, geometry: [ll([-80, 55]), ll([80, 55])] },
    ] })
    expect(garden(fs).length).toBeGreaterThan(0)
    for (const f of garden(fs)) for (const p of (f.ring ?? [f.point!]).map(m)) expect(Math.hypot(p.x, p.y), f.id).toBeLessThan(200)
  })
  it('is the same twice', () => { expect(garden(block())).toEqual(garden(block())) })
})

describe('the newer block round a pool', () => {
  const own: PlanBox = { u: { x: 1, y: 0 }, long: 60, deep: 13, c: { x: 0, y: 0 }, area: 780 }, base = { terrace: false, own, slab: own, pieces: 1, hemmed: false, even: true, holes: false, pitched: false, modern: false }
  it('is told from a polígono by what it shares, or by its year', () => {
    expect(housingFamily('south', { ...base, use: 'apartments', levels: 6 })).toBe('bloc-es')
    expect(housingFamily('south', { ...base, use: 'apartments', levels: 6, shares: true })).toBe('comunidad')
    expect(housingFamily('south', { ...base, use: 'apartments', levels: 6, year: 2004 })).toBe('comunidad')
    expect(housingFamily('south', { ...base, use: 'apartments', levels: 6, year: 1964, shares: true })).toBe('bloc-es')
  })
  it('does not take a shopping centre beside a pool for one', () => {
    expect(housingFamily('south', { ...base, own: { ...own, long: 200, deep: 120, area: 24_000 }, use: undefined, shares: true })).toBeNull()
  })
})
