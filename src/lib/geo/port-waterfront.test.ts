import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { armourStones, buildWaterfront, deckKind, meanWidthM, ribbon } from './port-waterfront'
import { MAX_BOXES, planYard } from './port-cargo'
import { boatShape, containerShape, craneShape, reedShape } from './port-shapes'
import { buildFeaturesQuery, classifyFeature, resolveFeatureStyle, type OsmFeature } from './osm-features'
import { metresToNormalized } from './geo-math'

const LAT = 41.38, LON = 2.18
const at = (x: number, y: number) => ({ lat: LAT + y / 111_320, lon: LON + x / (111_320 * Math.cos((LAT * Math.PI) / 180)) })
const H = { heightM: 0, minHeightM: 0, estimated: true }
const pier = (id: string, pts: Array<[number, number]>, tags: Record<string, string>, widthM?: number): OsmFeature =>
  ({ id, kind: 'pier', ring: pts.map(([x, y]) => at(x, y)), height: H, style: resolveFeatureStyle('pier', tags), widthM })
/** Sea everywhere at level 0, the anchor on it. */
const OPEN = { anchorLat: LAT, anchorLon: LON, quality: 'detailed' as const, waterAt: () => true, waterLevelM: () => 0 }

function box(o: THREE.Object3D, name: string): THREE.Box3 {
  const b = new THREE.Box3(), k = 1 / metresToNormalized(LAT)
  o.updateMatrixWorld(true)
  o.traverse((m) => { if (m.name === name) b.union(new THREE.Box3().setFromObject(m)) })
  b.min.multiplyScalar(k); b.max.multiplyScalar(k)
  return b
}

describe('what kind of deck it is', () => {
  const thin = [{ x: 0, y: 0 }, { x: 60, y: 0 }, { x: 60, y: 3 }, { x: 0, y: 3 }]
  it('reads the mean width of an outline', () => {
    expect(meanWidthM(thin)).toBeCloseTo(2.86, 1)
  })
  it('floats when it says so, or when it is a narrow walkway in a marina', () => {
    expect(deckKind(pier('w1', [[0, 0], [60, 0]], { man_made: 'pier', floating: 'yes' }, 9), thin, false, true)).toBe('pontoon')
    expect(deckKind(pier('w1', [[0, 0], [60, 0]], { man_made: 'pier' }, 3), thin, true, true)).toBe('pontoon')
    expect(deckKind(pier('w1', [[0, 0], [60, 0]], { man_made: 'pier' }, 3), thin, false, true)).toBe('pier')
    expect(deckKind(pier('w1', [[0, 0], [60, 0]], { man_made: 'pier', floating: 'no' }, 3), thin, true, true)).toBe('pier')
  })
  it('a promenade on piles does not float, however it lies', () => {
    expect(deckKind(pier('w1', [[0, 0], [60, 0]], { man_made: 'pier', highway: 'pedestrian' }, 4), thin, true, false)).toBe('pier')
  })
})

describe('a centreline with a width', () => {
  it('keeps its width through a bend and closes on both ends', () => {
    const r = ribbon([{ x: 0, y: 0 }, { x: 20, y: 0 }, { x: 20, y: 20 }], 2)
    expect(r).toHaveLength(6)
    // The mitre: the outer corner of a right angle, two metres out both ways.
    expect(r.some((p) => Math.abs(p.x - 22) < 0.01 && Math.abs(p.y + 2) < 0.01)).toBe(true)
  })
  it('a bend back on itself does not run away', () => {
    const r = ribbon([{ x: 0, y: 0 }, { x: 20, y: 0 }, { x: 0, y: 0.5 }], 2)
    for (const p of r) expect(Math.hypot(p.x, p.y)).toBeLessThan(30)
  })
})

describe('the waterfront', () => {
  it('stands a pier on piles over the water and floats a pontoon on it', () => {
    const fixed = buildWaterfront([pier('w1', [[0, 0], [40, 0]], { man_made: 'pier', floating: 'no', surface: 'concrete' }, 5)], OPEN)!
    expect(box(fixed.object, 'osm-piers').max.z).toBeGreaterThan(1.3)
    const legs = box(fixed.object, 'port-piles')
    expect(legs.min.z).toBeLessThan(-0.5)
    expect(legs.max.z).toBeLessThan(box(fixed.object, 'osm-piers').max.z)
    const afloat = buildWaterfront([pier('w2', [[0, 0], [40, 0]], { man_made: 'pier', floating: 'yes' }, 3)], OPEN)!
    expect(box(afloat.object, 'osm-piers').max.z).toBeLessThan(0.8)
    // Guide piles are taller than what they hold.
    expect(box(afloat.object, 'port-piles').max.z).toBeGreaterThan(1.5)
  })
  it('stands a jetty on the level of its own lake', () => {
    const lake = buildWaterfront([pier('w1', [[0, 0], [15, 0]], { man_made: 'pier' }, 2)], { ...OPEN, waterLevelM: () => 446, anchorElevationM: 446, sampleGroundM: () => 447 })!
    const z = box(lake.object, 'osm-piers')
    expect(z.min.z).toBeGreaterThan(-1)
    expect(z.max.z).toBeLessThan(2)
  })
  it('a breakwater is stones, from its crest to under the water, and no slab', () => {
    const mole = buildWaterfront([pier('w1', [[0, 0], [60, 0]], { man_made: 'breakwater' }, 6)], OPEN)!
    const b = box(mole.object, 'port-armour')
    expect(b.max.z).toBeGreaterThan(2.4)
    expect(b.min.z).toBeLessThan(-0.6)
    expect(mole.object.getObjectByName('osm-piers')).toBeUndefined()
  })
  it('draws no slab for a marina, a yard or a crane', () => {
    expect(buildWaterfront([pier('w1', [[0, 0], [60, 0], [60, 60]], { leisure: 'marina' })], OPEN)).toBeNull()
  })
  it('armour courses go down away from the crest and leave out what is not wanted', () => {
    const all = armourStones('m', [{ x: 0, y: 0 }, { x: 20, y: 0 }], 6, 3, [1, -1], () => true)
    const outer = all.filter((s) => Math.abs(s.y) > 5), inner = all.filter((s) => Math.abs(s.y) < 1.5)
    const mean = (l: typeof all) => l.reduce((s, p) => s + p.z, 0) / l.length
    expect(mean(outer)).toBeLessThan(mean(inner) - 2)
    expect(armourStones('m', [{ x: 0, y: 0 }, { x: 20, y: 0 }], 6, 3, [1, -1], (_x, y) => y > 0).every((s) => s.y > 0)).toBe(true)
  })
})

describe('a container yard', () => {
  const ring = [{ x: 0, y: 0 }, { x: 300, y: 0 }, { x: 300, y: 160 }, { x: 0, y: 160 }]
  it('stacks inside its outline, clear of the quay and of what is in the way', () => {
    const boxes = planYard('w1', ring, (x) => x < 200, (_x, y) => y < 42, 5000)
    expect(boxes.length).toBeGreaterThan(200)
    for (const b of boxes) { expect(b.y).toBeGreaterThan(42); expect(b.x).toBeLessThan(200); expect(b.tier).toBeLessThan(5) }
    // Nothing hangs: every box over the ground has one under it.
    const has = new Set(boxes.map((b) => `${b.x.toFixed(2)},${b.y.toFixed(2)},${b.tier}`))
    for (const b of boxes) if (b.tier > 0) expect(has.has(`${b.x.toFixed(2)},${b.y.toFixed(2)},${b.tier - 1}`)).toBe(true)
  })
  it('keeps to its cap by lowering the stacks, and is the same twice', () => {
    const few = planYard('w1', ring, () => true, () => false, 300)
    expect(few.length).toBeLessThanOrEqual(300)
    expect(new Set(few.map((b) => Math.round(b.x / 80))).size).toBeGreaterThan(2)
    expect(planYard('w1', ring, () => true, () => false, 300)).toEqual(few)
    expect(MAX_BOXES).toBeGreaterThan(0)
  })
})

describe('what the tags say', () => {
  it('knows a marina, a yard, a crane and a slipway, and leaves the water its basin', () => {
    expect(classifyFeature({ leisure: 'marina' })).toBe('pier')
    expect(classifyFeature({ leisure: 'marina', natural: 'water' })).toBe('water')
    expect(resolveFeatureStyle('pier', { man_made: 'container_terminal' }).pierKind).toBe('yard')
    expect(resolveFeatureStyle('pier', { industrial: 'port', cargo: 'container' }).pierKind).toBe('yard')
    // A port that does not say it handles boxes gets none.
    expect(classifyFeature({ industrial: 'port', landuse: 'industrial' })).not.toBe('pier')
    expect(resolveFeatureStyle('pier', { man_made: 'crane', 'crane:type': 'portal_gantry' }).crane).toBe('gantry')
    expect(resolveFeatureStyle('pier', { man_made: 'crane' }).crane).toBe('portal')
    expect(classifyFeature({ man_made: 'storage_tank', building: 'yes' })).toBe('building')
    expect(resolveFeatureStyle('building', { man_made: 'storage_tank', building: 'yes' }).monument).toBe('tank')
  })
})

describe('a beach that is not sand', () => {
  it('is a lawn or shingle when its surface says so', () => {
    expect(classifyFeature({ natural: 'beach', surface: 'grass' })).toBe('green')
    expect(classifyFeature({ natural: 'beach', surface: 'pebbles' })).toBe('sand')
    expect(resolveFeatureStyle('sand', { natural: 'beach', surface: 'pebbles' }).tone).toEqual(resolveFeatureStyle('sand', { natural: 'shingle' }).tone)
    expect(resolveFeatureStyle('sand', { natural: 'beach', surface: 'sand' }).tone).not.toEqual(resolveFeatureStyle('sand', { natural: 'shingle' }).tone)
  })
})

describe('the query', () => {
  it('asks for what a port is worked with, in the one request there is', () => {
    const q = buildFeaturesQuery({ south: 41.38, west: 2.17, north: 41.39, east: 2.19 })
    expect(q).toMatch(/\["man_made"~"\^\(pier\|quay\|breakwater\|groyne\|container_terminal\)\$"\]/)
    expect(q).toContain('["leisure"~"^(marina|slipway)$"]')
    expect(q).toContain('node["man_made"="crane"]')
    expect(q).toMatch(/water_tower\|tower\|storage_tank\|silo/)
  })
})

describe('the shapes', () => {
  it('are small enough to repeat', () => {
    const tris = (g: THREE.BufferGeometry) => g.getAttribute('position').count / 3
    expect(tris(containerShape())).toBeLessThan(50)
    expect(tris(reedShape())).toBeLessThan(60)
    for (const k of ['motor', 'sail', 'small', 'yacht'] as const) expect(tris(boatShape(k))).toBeLessThan(260)
    for (const k of ['gantry', 'portal', 'tower', 'jib'] as const) expect(tris(craneShape(k))).toBeLessThan(2000)
  })
  it('a hull faces outwards', () => {
    const g = boatShape('motor'), p = g.getAttribute('position'), n = g.getAttribute('normal')
    let out = 0, all = 0
    for (let i = 0; i < p.count; i++) if (Math.abs(p.getY(i)) > 0.6 && Math.abs(p.getX(i)) < 2 && p.getZ(i) < 0.9 && Math.abs(n.getY(i)) > 0.2) { all++; if (p.getY(i) * n.getY(i) > 0) out++ }
    expect(out / all).toBeGreaterThan(0.9)
  })
})
