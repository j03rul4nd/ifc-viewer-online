import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { boxOf, planPool, poolLevelM, poolTagsOf, poolUse, underPools, DECK_LIFT_M, WATER_DOWN_M, type P } from './pool-plan'
import { poolSteps } from './pool-mesh'
import { infraFeature } from './infra-features'
import { infraOf } from './infra-tags'
import { infraLayerSteps } from './infra-layer'
import { buildFeaturesQuery, parseOsmFeatures, type OsmFeature } from './osm-features'
import { runToEnd } from './steps'

const rect = (l: number, w: number, a = 0): P[] => [[0, 0], [l, 0], [l, w], [0, w]].map(([x, y]) => ({ x: x * Math.cos(a) - y * Math.sin(a), y: x * Math.sin(a) + y * Math.cos(a) }))
const kidney = (r: number): P[] => Array.from({ length: 28 }, (_, i) => { const t = (i / 28) * 2 * Math.PI, k = r * (1 + 0.32 * Math.cos(2 * t)); return { x: k * Math.cos(t), y: k * Math.sin(t) * 0.8 } })
const open = { taken: () => false, byHotel: false }

describe('what a pool is', () => {
  it('reads the use from the tags, and leaves out what is under a roof', () => {
    expect(poolTagsOf({ leisure: 'swimming_pool', swimming_pool: 'wave_pool' })?.use).toBe('wave')
    expect(poolTagsOf({ leisure: 'swimming_pool', swimming_pool: 'lazy_river' })?.use).toBe('lazy')
    expect(poolTagsOf({ leisure: 'swimming_pool', swimming_pool: 'wading' })?.use).toBe('kids')
    expect(poolTagsOf({ leisure: 'swimming_pool', depth: '0.4' })?.use).toBe('kids')
    expect(poolTagsOf({ leisure: 'swimming_pool', location: 'indoor' })).toBeNull()
    expect(poolTagsOf({ leisure: 'swimming_pool', covered: 'yes' })).toBeNull()
    expect(poolTagsOf({ leisure: 'swimming_pool', layer: '-1' })).toBeNull()
    expect(poolTagsOf({ amenity: 'fountain', natural: 'water' })?.use).toBe('basin')
    expect(poolTagsOf({ natural: 'water', water: 'reservoir' })).toBeNull()
  })
  it('swims lengths only where the length and the shape say so', () => {
    expect(poolUse({}, boxOf(rect(25, 12.5, 0.4)), false)).toBe('lap')
    expect(poolUse({}, boxOf(rect(50, 21)), true)).toBe('lap')
    expect(poolUse({ closed: true }, boxOf(rect(25, 12.5)), false)).toBe('shared')
    expect(poolUse({}, boxOf(rect(25, 5)), false)).not.toBe('lap')
    expect(poolUse({ sport: true }, boxOf(kidney(9)), true)).toBe('hotel')
    expect(poolUse({}, boxOf(rect(9, 4.5)), false)).toBe('private')
    expect(planPool('w1', {}, rect(25, 12.5), [], open)!.lanes).toBe(5)
    expect(planPool('w1', {}, kidney(9), [], { ...open, byHotel: true })!.lanes).toBe(0)
  })
  it('finds the long axis of a turned rectangle', () => {
    const b = boxOf(rect(25, 10, 1.1))
    expect(b.lengthM).toBeCloseTo(25); expect(b.widthM).toBeCloseTo(10); expect(Math.abs(b.ux)).toBeCloseTo(Math.cos(1.1))
  })
  it('sets the shallow end of a wave pool at its wide side', () => {
    const fan = [{ x: 0, y: -6 }, { x: 40, y: -20 }, { x: 40, y: 20 }, { x: 0, y: 6 }], p = planPool('w1', { use: 'wave' }, fan, [], open)!
    expect(p.box.o.x + 0).toBeCloseTo(40); expect(p.box.ux).toBeCloseTo(-1); expect(p.shallowM).toBeLessThan(0.1)
  })
})

describe('the floor round it', () => {
  it('stops before a wall and carries nothing in the water', () => {
    const p = planPool('w1', {}, kidney(9), [], { taken: (x) => x > 13, byHotel: true })!
    expect(Math.max(...p.outer.map((q) => q.x))).toBeLessThan(13.2)
    expect(p.loungers.length).toBeGreaterThan(6)
    for (const s of p.loungers) expect(p.ring.every((q) => Math.hypot(q.x - s.x, q.y - s.y) > 0.9)).toBe(true)
  })
  it('is level on a slope, over the middle of its ground, and the ground is held under it', () => {
    const plan = planPool('w1', {}, rect(10, 5), [], open)!, slope = (x: number): number => x * 0.07, level = poolLevelM(plan, slope)
    expect(level).toBeGreaterThan(slope(5)); expect(level).toBeLessThan(slope(11) + DECK_LIFT_M)
    const steep = (x: number): number => x * 0.5, cut = poolLevelM(plan, steep), under = underPools([{ plan, levelM: cut }], 3)!
    for (let x = -1; x <= 11; x += 1) expect(under(x, 2, steep(x))).toBeLessThan(cut - WATER_DOWN_M)
    expect(under(60, 2, 30)).toBe(30)
  })
})

describe('pools in the reply', () => {
  const at = (p: P): { lat: number; lon: number } => ({ lat: 41 + p.y / 111_132, lon: 1 + p.x / (111_320 * Math.cos((41 * Math.PI) / 180)) })
  const way = (id: number, r: P[], tags: Record<string, string>): object => ({ type: 'way', id, tags, geometry: [...r, r[0]].map(at) })
  it('asks for them once, in the one query', () => {
    const q = buildFeaturesQuery({ south: 41, west: 1, north: 41.01, east: 1.01 })
    expect(q.match(/"leisure"="swimming_pool"/g)).toHaveLength(2)
  })
  it('is a pool and not a pond, and a fountain is both a basin and water', () => {
    const f = parseOsmFeatures({ elements: [way(1, rect(12, 6), { leisure: 'swimming_pool' }), way(2, rect(12, 6), { amenity: 'fountain', natural: 'water' })] })
    expect(f.filter((x) => x.kind === 'water').map((x) => x.id)).toEqual(['w2'])
    expect(f.filter((x) => x.style.infra?.kind === 'pool').map((x) => x.id)).toEqual(['w1', 'w2#infra'])
  })
  it('joins the members of a dam mapped as a relation', () => {
    const r = rect(80, 12).map(at), f = infraFeature({ type: 'relation', id: 9, tags: { waterway: 'dam', type: 'multipolygon' }, members: [{ role: 'outer', geometry: [r[0], r[1], r[2]] }, { role: 'outer', geometry: [r[0], r[3], r[2]] }] })!
    expect(f.feature.ring).toHaveLength(5); expect(f.feature.ring![0]).toEqual(f.feature.ring![4])
    expect(infraOf({ waterway: 'dam' }, 'relation')?.kind).toBe('dam')
  })
  it('builds the water over its ground, in few draws', () => {
    const f = parseOsmFeatures({ elements: [way(1, kidney(9), { leisure: 'swimming_pool' }), way(3, rect(25, 12.5).map((p) => ({ x: p.x + 60, y: p.y })), { leisure: 'swimming_pool' })] }) as OsmFeature[]
    const [g] = runToEnd(infraLayerSteps(f, { anchorLat: 41, anchorLon: 1, anchorElevationM: 5, sampleGroundM: () => 5, sampleSurveyM: () => 5 } as never))
    expect(g.name).toBe('osm-pools'); expect(g.children.length).toBeLessThanOrEqual(6)
    const w = g.getObjectByName('osm-pool-water') as THREE.Mesh, z = w.geometry.getAttribute('position')
    expect(z.getZ(0)).toBeCloseTo(DECK_LIFT_M - WATER_DOWN_M, 3)
    // Every triangle looks up.
    const i = w.geometry.getIndex()!, x = (k: number): THREE.Vector3 => new THREE.Vector3().fromBufferAttribute(z, i.getX(k))
    for (let t = 0; t < i.count; t += 3) expect(x(t + 1).sub(x(t)).cross(x(t + 2).sub(x(t))).z).toBeGreaterThan(-1e-6)
    let tris = 0
    g.traverse((o) => { const m = o as THREE.InstancedMesh; if (m.isMesh) tris += ((m.geometry.getIndex()?.count ?? m.geometry.getAttribute('position').count) / 3) * (m.isInstancedMesh ? m.count : 1) })
    expect(tris).toBeLessThan(14_000)
  })
  it('leaves the large island of a channel to what the map has on it, and plants a small one', () => {
    const round = (r: number): P[] => Array.from({ length: 32 }, (_, i) => ({ x: r * Math.cos((i / 16) * Math.PI), y: r * Math.sin((i / 16) * Math.PI) }))
    const channel = planPool('w1', { use: 'lazy' }, round(40), [round(34)], open)!, under = underPools([{ plan: channel, levelM: 2 }], 3)!
    expect(under(0, 0, 9)).toBe(9); expect(under(37, 0, 9)).toBeCloseTo(1.5)
    const reach = (hole: number): number => {
      const g = [...runToEnd(poolSteps([{ plan: planPool('w1', { use: 'lazy' }, round(40), [round(hole)], open)!, levelM: 2, onRoof: false }], { anchorLat: 41, anchorLon: 1, anchorElevationM: 0, sampleGroundM: () => 0 } as never))!.children].find((c) => c.name === 'osm-pool-deck') as THREE.Mesh
      const n = g.geometry.getAttribute('normal'), q = g.geometry.getAttribute('position'), i = g.geometry.getIndex()!
      // The furthest in from the edge of the island that a level triangle of it gets.
      let least = Infinity
      for (let t = 0; t < i.count; t += 3) if (n.getZ(i.getX(t)) === 1) least = Math.min(least, Math.hypot((q.getX(i.getX(t)) + q.getX(i.getX(t + 1)) + q.getX(i.getX(t + 2))) / 3, (q.getY(i.getX(t)) + q.getY(i.getX(t + 1)) + q.getY(i.getX(t + 2))) / 3))
      return least
    }
    expect(reach(34)).toBeGreaterThan(32); expect(reach(4)).toBeLessThan(3.4)
  })
})
