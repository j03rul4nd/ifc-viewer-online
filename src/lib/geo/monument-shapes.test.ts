import { describe, expect, it } from 'vitest'
import espanya from './__fixtures__/city/monuments-espanya.json'
import { estimatedMonumentHeightM, inscribed, monumentGeometry, monumentShape, standsAsMonument, type MonumentShape } from './monument-shapes'
import { buildBuildingsGeometry } from './building-mesh'
import { parseOsmFeatures } from './osm-features'

const RING: Array<readonly [number, number]> = [[-5, -4], [5, -4], [5, 4], [-5, 4]]
const SHAPES: Array<Exclude<MonumentShape, 'arch'>> = ['column', 'obelisk', 'chimney', 'tower', 'watertower', 'lattice', 'lighthouse', 'monument']

describe('monumentShape', () => {
  it('reads the form the tags state', () => {
    expect(monumentShape({ building: 'yes', man_made: 'column', historic: 'column' })).toBe('column')
    expect(monumentShape({ man_made: 'chimney' })).toBe('chimney')
    expect(monumentShape({ man_made: 'obelisk' })).toBe('obelisk')
    expect(monumentShape({ man_made: 'tower', building: 'tower', 'tower:type': 'bell_tower' })).toBe('tower')
    expect(monumentShape({ man_made: 'water_tower', building: 'yes', 'building:levels': '6' })).toBe('watertower')
    expect(monumentShape({ man_made: 'tower', 'tower:type': 'communication;observation', 'building:material': 'iron' })).toBe('lattice')
    expect(monumentShape({ building: 'yes', historic: 'monument', amenity: 'fountain' })).toBe('monument')
  })
  it('leaves occupied buildings alone, however historic', () => {
    expect(monumentShape({ building: 'museum', historic: 'monument' })).toBeUndefined()
    expect(monumentShape({ building: 'yes', historic: 'monument', 'building:levels': '5' })).toBeUndefined()
    expect(monumentShape({ building: 'palace', historic: 'castle' })).toBeUndefined()
    expect(monumentShape({ building: 'apartments' })).toBeUndefined()
    // A diving tower or a masts' hut states no silhouette we know.
    expect(monumentShape({ man_made: 'tower', building: 'tower', 'tower:type': 'diving' })).toBeUndefined()
  })
})

describe('a listed palace tagged historic=monument', () => {
  const box = (w: number, d: number) => [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]] as const
  it('is told from a monument by its outline', () => {
    expect(standsAsMonument(box(8, 8))).toBe(true)
    expect(standsAsMonument(box(60, 40))).toBe(false)
  })
  it('keeps its walls and windows', () => {
    const at = (w: number) => {
      const lat = 41.375, lon = 2.149, y = w / 2 / 111320, x = y / Math.cos((lat * Math.PI) / 180)
      const ring = [[-x, -y], [x, -y], [x, y], [-x, y]].map(([a, b]) => ({ lat: lat + b, lon: lon + a }))
      return buildBuildingsGeometry([{ id: 'way/1', ring, height: { heightM: 14, estimated: true, basis: 'guess' }, style: { monument: 'monument' } }] as never,
        { anchorLat: lat, anchorLon: lon, detail: 'detailed', lit: true, genericFacades: true, localOrigin: true })!.geometry
    }
    expect(at(50).getAttribute('aFacB')).toBeDefined()
    expect(at(8).getAttribute('aFacB')).toBeUndefined()
  })
})

describe('monumentGeometry', () => {
  it.each(SHAPES)('%s: closed upright solid of its height, inside its footprint', (shape) => {
    const g = monumentGeometry(shape, RING, 30)
    const n = g.shades.length
    expect(n).toBeGreaterThan(30)
    expect(n / 3).toBeLessThan(700)
    let top = -Infinity
    for (let i = 0; i < n; i++) {
      const [x, y, z] = g.positions.slice(i * 3, i * 3 + 3)
      expect(Number.isFinite(x + y + z)).toBe(true)
      top = Math.max(top, z)
      expect(Math.abs(x)).toBeLessThan(5.7)
      expect(Math.abs(y)).toBeLessThan(5.7)
      expect(Math.hypot(...g.normals.slice(i * 3, i * 3 + 3))).toBeCloseTo(1, 5)
    }
    expect(top).toBeCloseTo(30, 6)
    // Every triangle is wound the way its normal looks.
    for (let t = 0; t < n / 3; t++) {
      const v = [0, 1, 2].map((k) => g.positions.slice((t * 3 + k) * 3, (t * 3 + k) * 3 + 3))
      const u = v[1].map((c, k) => c - v[0][k]), w = v[2].map((c, k) => c - v[0][k])
      const m = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]
      const nn = g.normals.slice(t * 9, t * 9 + 3)
      expect(m[0] * nn[0] + m[1] * nn[1] + m[2] * nn[2]).toBeGreaterThanOrEqual(-1e-9)
    }
  })
  it('sizes what nobody measured from its width', () => {
    expect(estimatedMonumentHeightM('column', RING)).toBe(40)
    expect(estimatedMonumentHeightM('monument', RING)).toBeCloseTo(10.8, 1)
    expect(inscribed(RING).r).toBeCloseTo(4, 1)
  })
})

describe("the monument of Plaça d'Espanya (real OSM)", () => {
  const feats = parseOsmFeatures(espanya as unknown as Parameters<typeof parseOsmFeatures>[0])
  const list = Array.isArray(feats) ? feats : (feats as { features: ReturnType<typeof Object>[] }).features
  const buildings = (list as Array<{ id: string; kind: string; ring?: never; height: never; style: { monument?: string } }>).filter((f) => f.kind === 'building')
  it('is a stepped monument with no facade, and the columns are columns', () => {
    const kinds = buildings.map((b) => b.style.monument)
    expect(kinds).toContain('monument')
    expect(kinds.filter((k) => k === 'column').length).toBe(4)
    expect(kinds).toContain('tower')
    const r = buildBuildingsGeometry(buildings as never, { anchorLat: 41.375, anchorLon: 2.149, detail: 'detailed', lit: true, genericFacades: true, localOrigin: true })!
    expect(r.geometry.getAttribute('aFacB')).toBeUndefined()
    const top = r.geometry.getAttribute('aTopH')
    for (let i = 0; i < top.count; i++) expect(top.getX(i)).toBeLessThanOrEqual(47)
  })
})
