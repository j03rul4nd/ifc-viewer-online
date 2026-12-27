import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { rampartPart, rampartRegion, readRamparts, widened } from './city-wall-tags'
import { bulges, circuits, inRing, outline, planWalls, type WallPiece, type WallPlan } from './city-wall-plan'
import { buildCityWalls } from './city-wall-mesh'
import { buildWallLayer } from './wall-mesh'
import { parseOsmFeatures } from './osm-features'
import { resolveStructureElevationM } from './vertical'

const LAT = 40.6568, LON = -4.699, kx = 111_320 * Math.cos((LAT * Math.PI) / 180), ky = 111_132
const at = (x: number, y: number) => ({ lat: LAT + y / ky, lon: LON + x / kx })
const way = (id: number, tags: Record<string, string>, pts: Array<[number, number]>) => ({ type: 'way', id, tags, geometry: pts.map(([x, y]) => at(x, y)) })
const box = (x0: number, y0: number, x1: number, y1: number): Array<[number, number]> => [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]
const run = <T,>(g: Generator<undefined, T, void>): T => { for (;;) { const r = g.next(); if (r.done) return r.value } }
const piece = (p: Partial<WallPiece> & { ring: WallPiece['ring'] }): WallPiece => ({ id: 'w1', part: 'curtain', school: 'castile', material: 'granite', ways: [], ...p })
const ringOf = (pts: Array<[number, number]>) => pts.slice(0, -1).map(([x, y]) => ({ x, y }))

describe('which elements are town walls', () => {
  it('knows the three ways they are mapped', () => {
    expect(rampartPart({ barrier: 'city_wall', building: 'yes' })).toBe('curtain')
    expect(rampartPart({ building: 'yes', defensive_works: 'curtain_wall' })).toBe('curtain')
    expect(rampartPart({ building: 'tower', 'tower:type': 'defensive' })).toBe('tower')
    expect(rampartPart({ building: 'yes', historic: 'city_gate' })).toBe('gate')
    expect(rampartPart({ building: 'yes' })).toBeNull()
    expect(rampartPart({ man_made: 'tower', 'tower:type': 'bell_tower' })).toBeNull()
    expect(rampartPart({ barrier: 'wall' })).toBeNull()
  })
  it('takes a thin outline as the wall itself and a wide one as the line it runs along', () => {
    const thin = readRamparts([way(1, { barrier: 'city_wall' }, box(0, 0, 60, 5))]).features[0]
    expect(thin.ring).toHaveLength(4)
    const round = readRamparts([way(1, { barrier: 'city_wall' }, box(0, 0, 400, 300))]).features[0]
    expect(round.style.rampart!.widthEstimated).toBe(true)
    expect(round.ring!.length).toBeGreaterThan(8)
  })
  it('is not a house with windows, and its height is the mapped one or nobody\'s', () => {
    const f = parseOsmFeatures({ elements: [way(1, { barrier: 'city_wall', building: 'yes', height: '12' }, box(0, 0, 60, 4)), way(2, { building: 'yes', defensive_works: 'curtain_wall' }, box(100, 0, 160, 4))] })
    expect(f.filter((x) => x.kind === 'building')).toHaveLength(0)
    const [a, b] = f.filter((x) => x.style.rampart)
    expect(a.style.rampart!.heightM).toBe(12)
    expect(b.style.rampart!.heightM).toBeUndefined()
    expect(b.height.estimated).toBe(true)
    // And the fence builder leaves it alone.
    expect(buildWallLayer(f, { anchorLat: LAT, anchorLon: LON })).toBeNull()
  })
  it('gives a wall that is only a line its towers where it turns, as an estimate', () => {
    const L: Array<[number, number]> = [[0, 0], [80, 0], [80, 70], [160, 74]]
    const towers = (more: unknown[]) => readRamparts([way(1, { barrier: 'city_wall', name: 'Muralla', height: '8' }, L), ...more]).features.filter((f) => f.style.rampart!.part === 'tower')
    const two = towers([])
    expect(parseOsmFeatures({ elements: [way(1, { barrier: 'city_wall' }, L)] }).filter((f) => f.style.rampart)).toHaveLength(3)
    expect(two).toHaveLength(2)
    expect(two.every((f) => f.style.rampart!.widthEstimated && f.style.rampart!.heightM === undefined && f.name === undefined)).toBe(true)
    // A closed one, at its first corner too.
    expect(readRamparts([way(1, { barrier: 'city_wall' }, box(0, 0, 90, 80))]).features).toHaveLength(5)
    // Mapped, in a house or on a street: none of ours.
    expect(towers([way(2, { building: 'tower', 'tower:type': 'defensive' }, box(76, -4, 84, 4))]).filter((f) => f.style.rampart!.widthEstimated)).toHaveLength(1)
    expect(towers([way(2, { building: 'yes' }, box(79, 71, 95, 90))])).toHaveLength(1)
    expect(towers([way(2, { highway: 'residential' }, [[60, -20], [100, 20]])])).toHaveLength(1)
    expect(readRamparts([way(1, { barrier: 'city_wall', ruins: 'yes' }, L)]).features).toHaveLength(1)
  })
  it('takes the walk mapped along the top as its own top, and leaves the path at its foot', () => {
    const wall = way(1, { barrier: 'city_wall', building: 'yes' }, box(0, 0, 100, 4))
    const { taken } = readRamparts([wall,
      way(2, { highway: 'footway', layer: '1' }, [[5, 2], [95, 3]]),
      way(3, { highway: 'footway', layer: '1' }, [[50, 2], [50, 60]]),
      way(4, { highway: 'footway' }, [[0, -3], [100, -3]]),
      way(5, { highway: 'steps', layer: '1' }, [[95, 3], [98, 9]])])
    // The steps down from it go with it.
    expect([...taken].sort()).toEqual(['way:1', 'way:2', 'way:5'])
  })
  it('leaves to the buildings what is a building, and to Japan its own castles', () => {
    const wall = way(1, { barrier: 'city_wall', building: 'yes' }, box(0, 0, 100, 4)), gate = { building: 'yes', historic: 'city_gate' }
    const ids = (el: unknown[]) => readRamparts(el).features.map((f) => f.id).sort()
    expect(ids([wall, way(2, gate, box(100, -2, 110, 6)), way(3, gate, box(300, 0, 310, 6)), way(4, { building: 'yes', 'tower:type': 'defensive', man_made: 'tower' }, box(200, 180, 206, 186))])).toEqual(['w1', 'w2'])
    expect(ids([wall, way(2, { ...gate, 'building:levels': '3' }, box(100, -2, 110, 6))])).toEqual(['w1'])
    expect(rampartPart({ highway: 'footway', historic: 'citywalls', bridge: 'yes' })).toBeNull()
    const tokyo = { type: 'way', id: 9, tags: { barrier: 'city_wall' }, geometry: [{ lat: 35.68, lon: 139.76 }, { lat: 35.681, lon: 139.76 }] }
    expect(ids([tokyo])).toEqual([])
  })
  it('draws what is left of a wall without battlements', () => {
    const made = (len: number) => buildCityWalls(readRamparts([way(1, { barrier: 'city_wall' }, [[0, 0], [len, 0]])]).features, { anchorLat: LAT, anchorLon: LON })!.object
    const merlons = (o: THREE.Object3D) => { let n = 0; o.traverse((c) => { if (/merlons/.test(c.name)) n += (c as THREE.InstancedMesh).count }); return n }
    expect(merlons(made(40))).toBe(0)
    expect(merlons(made(200))).toBeGreaterThan(50)
  })
  it('keeps the bridge to a gate level with its street', () => {
    const wall = way(1, { barrier: 'city_wall', building: 'yes' }, box(0, 0, 100, 4)), bridge = { highway: 'pedestrian', bridge: 'yes', layer: '1' }
    const f = parseOsmFeatures({ elements: [wall, way(2, bridge, [[50, -20], [50, -4]]), way(3, bridge, [[50, -200], [50, -180]])] })
    expect([2, 3].map((id) => f.find((x) => x.id === `w${id}`)!.vertical!.atGate ?? false)).toEqual([true, false])
    expect(resolveStructureElevationM(f.find((x) => x.id === 'w2')!.vertical!, 'pedestrian', { crossingClearanceM: 3 }).offsetM).toBeLessThan(0.5)
  })
  it('hands a relation\'s height down to its stretches', () => {
    const el = [way(1, { barrier: 'city_wall' }, box(0, 0, 60, 5)), { type: 'relation', id: 9, tags: { historic: 'citywalls', height: '5', type: 'multipolygon' }, members: [{ type: 'way', ref: 1, role: 'outer' }] }]
    const { features, taken } = readRamparts(el)
    expect(features).toHaveLength(1)
    expect(features[0].style.rampart!.heightM).toBe(5)
    expect(taken.has('relation:9')).toBe(true)
  })
  it('builds with the stone of the place', () => {
    expect(rampartRegion({ lat: 18.79, lon: 98.99 })).toEqual({ school: 'lanna', material: 'brick' })
    expect(rampartRegion({ lat: 40.65, lon: -4.7 }).material).toBe('granite')
    expect(rampartRegion({ lat: 43.2, lon: 2.36 }).school).toBe('languedoc')
    expect(rampartRegion({ lat: 34.26, lon: 108.94 }).school).toBe('china')
    const said = readRamparts([way(1, { barrier: 'city_wall', material: 'brick' }, box(0, 0, 60, 4))]).features[0].style.rampart!
    expect([said.material, said.materialFrom]).toEqual(['brick', 'osm'])
  })
})

describe('streets through a wall', () => {
  const wall = way(1, { barrier: 'city_wall', height: '12' }, box(-50, 0, 50, 4)), ways = (...more: unknown[]) => readRamparts([wall, ...more]).features[0].style.rampart!.ways
  it('arches over a passage and a lane, and leaves a street without a gate open to the sky', () => {
    expect(ways(way(2, { highway: 'residential', tunnel: 'building_passage' }, [[0, -20], [0, 20]]))).toMatchObject([{ open: false }])
    expect(ways(way(2, { highway: 'footway' }, [[0, -20], [0, 20]]))).toMatchObject([{ open: false, widthM: 1.9 }])
    expect(ways(way(2, { highway: 'residential' }, [[0, -20], [0, 20]]))).toMatchObject([{ open: true }])
    expect(ways(way(2, { highway: 'residential' }, [[0, -20], [0, 20]]), { type: 'node', id: 3, tags: { historic: 'city_gate' }, ...at(1, 1) })).toMatchObject([{ open: false }])
  })
  it('opens nothing for a walk along the top, a tunnel under it or a way that only runs beside it', () => {
    expect(ways(way(2, { highway: 'footway', layer: '1' }, [[-40, 2], [40, 2]]))).toEqual([])
    expect(ways(way(2, { highway: 'primary', tunnel: 'yes', layer: '-1' }, [[0, -20], [0, 20]]))).toEqual([])
    expect(ways(way(2, { highway: 'residential' }, [[-60, 8], [60, 8]]))).toEqual([])
  })
  it('makes one opening of a gate mapped as two ways, with its corners on the outline', () => {
    const w = ways(way(2, { highway: 'residential', tunnel: 'building_passage' }, [[0, 0], [0, 2]]), way(3, { highway: 'residential', tunnel: 'building_passage' }, [[0, 2], [0, 4]]))
    expect(w).toHaveLength(1)
    expect(Math.abs(w[0].a.lat - w[0].b.lat) * ky).toBeCloseTo(4, 1)
  })
  it('leaves no masonry in the way', () => {
    const ring = ringOf(box(-50, 0, 50, 4))
    for (const open of [true, false]) {
      const plan = run(planWalls({ pieces: [piece({ ring, heightM: 12, ways: [{ a: { x: 0, y: 0 }, b: { x: 0, y: 4 }, widthM: 4, heightM: 4, open }] })], groundM: () => 100 })) as WallPlan
      for (const x of [-1.9, 0, 1.9]) expect(plan.solids.some((s) => inRing({ x, y: 2 }, s.outer))).toBe(false)
      expect(plan.solids.some((s) => inRing({ x: 6, y: 2 }, s.outer))).toBe(true)
      expect(plan.arches).toHaveLength(open ? 0 : 1)
      if (!open) expect(Math.min(...plan.arches[0].columns.map((c) => c.rise))).toBeGreaterThan(1.2)
    }
  })
})

describe('what is built on the outline', () => {
  // A wall 3 m thick with a half round tower of 7 m every 25 m on its outer, southern side.
  const south: Array<[number, number]> = []
  for (let k = 0; k < 4; k++) for (let i = 0; i <= 8; i++) { const a = Math.PI + (Math.PI * i) / 8; south.push([k * 25 + 3.5 * Math.cos(a), 5 * Math.sin(a)]) }
  const ring = [{ x: -15, y: 0 }, ...south.map(([x, y]) => ({ x, y })), { x: 90, y: 0 }, { x: 90, y: 3 }, { x: -15, y: 3 }]
  it('finds the towers in a wall drawn as one outline', () => {
    const line = outline(ring, [ring], 3).map((e) => ({ ...e, face: e.ny < 0.5 ? 'out' as const : 'in' as const }))
    expect(bulges(line, 3)).toHaveLength(4)
    const plan = run(planWalls({ pieces: [piece({ ring, heightM: 12 })], groundM: () => 0, wet: (_x, y) => y < -10 })) as WallPlan
    const towers = plan.solids.filter((s) => s.part === 'tower')
    expect(towers).toHaveLength(4)
    const curtain = plan.solids.find((s) => s.part === 'curtain')!
    expect(Math.max(...towers[0].outer.map((e) => e.walkM))).toBeGreaterThan(Math.max(...curtain.outer.map((e) => e.walkM)) + 2)
  })
  it('follows a hill: no foot above the ground, no walk under it', () => {
    const hill = (x: number, y: number): number => 100 + 0.12 * x + 2 * Math.sin(y / 9)
    const plan = run(planWalls({ pieces: [piece({ ring: ringOf(box(-60, 0, 60, 4)), heightM: 8 })], groundM: hill })) as WallPlan
    for (const s of plan.solids) for (const e of s.outer) { expect(e.footM).toBeLessThanOrEqual(hill(e.x, e.y) + 1e-6); expect(e.walkM - hill(e.x, e.y)).toBeGreaterThan(3) }
  })
  it('looks out over its moat', () => {
    const plan = run(planWalls({ pieces: [piece({ ring: ringOf(box(0, 0, 60, 4)), heightM: 6 })], groundM: () => 0, wet: (_x, y) => y > 12 && y < 26 })) as WallPlan
    for (const e of plan.solids[0].outer) if (Math.abs(e.ny) > 0.9) expect(e.face).toBe(e.ny > 0 ? 'out' : 'in')
  })
  it('knows a circuit from a stretch', () => {
    const side = (x0: number, y0: number, x1: number, y1: number): WallPiece => piece({ ring: ringOf(box(x0, y0, x1, y1)) })
    const around = [side(0, 0, 100, 3), side(97, 0, 100, 100), side(0, 97, 100, 100), side(0, 0, 3, 100)]
    expect(circuits(around).some((c) => c.encloses)).toBe(true)
    expect(circuits(around.slice(0, 1)).some((c) => c.encloses)).toBe(false)
  })
  it('leaves a ruin without merlons and never flat', () => {
    const plan = run(planWalls({ pieces: [piece({ ring: ringOf(box(0, 0, 60, 5)), school: 'lanna', material: 'brick', ruined: true })], groundM: () => 0 })) as WallPlan
    const tops = plan.solids[0].outer.map((e) => e.walkM)
    expect(Math.max(...tops) - Math.min(...tops)).toBeGreaterThan(0.5)
    expect(Math.min(...tops)).toBeGreaterThan(0.5)
  })
  it('widens a line without a spike at a sharp corner', () => {
    const r = widened([{ x: 0, y: 0 }, { x: 40, y: 0 }, { x: 2, y: 5 }], 1.5)
    expect(Math.max(...r.map((p) => p.x))).toBeLessThan(43)
  })
})

describe('the mesh', () => {
  it('is one mesh of masonry and one of copies for each thing, finite and with whole merlons', () => {
    const f = readRamparts([way(1, { barrier: 'city_wall', height: '12' }, box(-50, 0, 50, 4)), way(2, { highway: 'residential', tunnel: 'building_passage' }, [[0, -20], [0, 20]])]).features
    const built = buildCityWalls(f, { anchorLat: LAT, anchorLon: LON })!
    const names: string[] = []
    built.object.traverse((o) => {
      const m = o as THREE.InstancedMesh
      if (!m.isMesh) return
      names.push(m.name)
      for (const v of m.geometry.getAttribute('position').array) if (!Number.isFinite(v)) throw new Error('not finite')
    })
    expect(names).toEqual(['osm-barriers', 'osm-furniture-wall-merlons', 'osm-furniture-wall-slits'])
    expect(built.object.userData.walls[0]).toMatchObject({ heightM: 12, estimated: false })
    expect(built.object.userData.estimated).toMatch(/usual/)
  })
  it('costs nothing where there is no wall', () => { expect(buildCityWalls([], { anchorLat: LAT, anchorLon: LON })).toBeNull() })
})
