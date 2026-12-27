import { describe, expect, it } from 'vitest'
import { CourtSoup } from './court-gear-mesh'
import { buildGate, cutGaps, type GateStyle } from './gates'
import { buildFeaturesQuery, parseOsmFeatures, type OsmFeature } from './osm-features'
import { buildWallLayer } from './wall-mesh'

const at = { lat: 41.4, lon: 2.2 }, ky = 111_320, kx = ky * Math.cos((at.lat * Math.PI) / 180)
const ll = (x: number, y: number): { lat: number; lon: number } => ({ lat: at.lat + y / ky, lon: at.lon + x / kx })
const way = (id: number, tags: Record<string, string>, pts: Array<[number, number]>): unknown => ({ type: 'way', id, tags, geometry: pts.map(([x, y]) => ll(x, y)) })
const node = (id: number, tags: Record<string, string>, x: number, y: number): unknown => ({ type: 'node', id, tags, ...ll(x, y) })
const parse = (...elements: unknown[]): OsmFeature[] => parseOsmFeatures({ elements })
const FENCE = way(1, { barrier: 'fence', height: '1.8' }, [[-20, 0], [20, 0]]), PATH = way(2, { highway: 'footway' }, [[5, -15], [5, 15]]), ROAD = way(3, { highway: 'service', width: '4' }, [[-8, -15], [-8, 15]])

describe('mapped gates', () => {
  it('open the fence they are on, as wide as what passes', () => {
    const fs = parse(FENCE, PATH, ROAD, node(10, { barrier: 'gate' }, 5, 0), node(11, { barrier: 'gate' }, -8, 0)), gaps = fs.find((f) => f.id === 'w1')!.style.gates!
    expect(gaps).toHaveLength(2); expect(gaps[0].wideM).toBeCloseTo(1.31); expect(gaps[1].wideM).toBeGreaterThan(3)
    const g = fs.find((f) => f.id === 'n10')!
    expect(g.style.gate).toMatchObject({ kind: 'leaf', cars: false, heightM: 1.8, of: 'bars' }); expect(g.style.directionDeg! % 180).toBeCloseTo(90); expect(g.prov?.cls).toBe('observed')
  })
  it('leave a hole nobody has to walk through a rail to use', () => {
    const fs = parse(FENCE, PATH, node(10, { barrier: 'gate' }, 5, 0)), layer = buildWallLayer(fs, { anchorLat: at.lat, anchorLon: at.lon, anchorElevationM: 0, sampleGroundM: () => 0 } as never)!
    const mesh = layer.object.children[0] as unknown as { geometry: { getAttribute(n: string): { array: ArrayLike<number> } } }, p = mesh.geometry.getAttribute('position').array, xs: number[] = []
    for (let i = 0; i < p.length; i += 3) xs.push(p[i])
    expect(xs.some((x) => x > 4.45 && x < 5.55)).toBe(false); expect(Math.max(...xs)).toBeCloseTo(20, 1); expect(layer.count).toBe(1)
  })
  it('stand across a private street, and nowhere when nothing says which way', () => {
    expect(parse(ROAD, node(12, { barrier: 'lift_gate' }, -8, 2)).find((f) => f.id === 'n12')!.style.gate).toMatchObject({ kind: 'lift', cars: true, wideM: 4 })
    expect(parse(ROAD, node(13, { barrier: 'gate' }, 30, 30)).find((f) => f.id === 'n13')).toBeUndefined()
  })
  it('are asked for on their own', () => {
    const groups = buildFeaturesQuery({ south: 41.38, west: 2.16, north: 41.39, east: 2.18 }).split(/out geom \d+;/).filter((g) => g.includes('lift_gate'))
    expect(groups).toHaveLength(1); expect(groups[0]).not.toMatch(/fence|bench/)
  })
})

describe('a line with gaps', () => {
  const line = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }]
  it('is cut in runs that keep their corners', () => {
    const runs = cutGaps(line, [{ x: 4, y: 0, wideM: 2 }])
    expect(runs).toHaveLength(2); expect(runs[0][1].x).toBeCloseTo(3); expect(runs[1][0].x).toBeCloseTo(5); expect(runs[1]).toContainEqual({ x: 10, y: 0 })
  })
  it('opens a closed fence at its first point on both sides', () => {
    const runs = cutGaps([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 0 }], [{ x: 0, y: 0, wideM: 2 }])
    expect(runs).toHaveLength(1); expect(runs[0][0].x).toBeCloseTo(1); expect(Math.hypot(...runs[0].slice(-1).map((p) => [p.x, p.y])[0])).toBeCloseTo(1)
  })
  it('is left whole by a gate that is somewhere else', () => { expect(cutGaps(line, [{ x: 4, y: 8, wideM: 2 }])).toHaveLength(1) })
})

it('every kind is built of finite numbers, simpler from afar', () => {
  for (const g of [{ kind: 'leaf', wideM: 1.2, cars: false, heightM: 1.6, of: 'bars' }, { kind: 'leaf', wideM: 4, cars: true, heightM: 2, of: 'solid' }, { kind: 'lift', wideM: 5, cars: true, heightM: 1 }, { kind: 'swing', wideM: 4, cars: true, heightM: 1 }, { kind: 'limit', wideM: 5, cars: true, heightM: 1, limitM: 2.1 }] as GateStyle[]) {
    const near = new CourtSoup(), far = new CourtSoup()
    buildGate(g, 'n1', near.parts((v) => v)); buildGate(g, 'n1', far.parts((v) => v), false)
    expect(near.solid.pos.length).toBeGreaterThan(0); expect(near.solid.pos.every(Number.isFinite)).toBe(true); expect(far.triangles).toBeLessThanOrEqual(near.triangles)
  }
})
