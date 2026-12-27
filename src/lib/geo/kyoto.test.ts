import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { buildFeaturesQuery, parseOsmFeatures, type OsmFeature } from './osm-features'
import { graveSteps } from './graves-mesh'
import { planGraves, type GraveStyle } from './graves'
import { greatBuddha } from './great-buddha'
import { japanGardenSteps } from './japan-gardens'
import { japanLaneSteps } from './japan-lanes-mesh'
import { machiyaBuilding } from './machiya'
import { wallSpec } from './wall-plan'
import { bridgeForm } from './bridge-form'
import { solveStationLevels, stationPartsOf } from './station-levels'
import { PASSAGE_PREFIX } from './station-passages'
import { isWood } from './ski-context-layer'
import { runToEnd } from './steps'

const LAT = 35.005, LON = 135.77, K = 111_320 * Math.cos((LAT * Math.PI) / 180)
type Tags = Record<string, string>
const at = (x: number, y: number, o = { lat: LAT, lon: LON }) => ({ lat: o.lat + y / 111_132, lon: o.lon + x / (111_320 * Math.cos((o.lat * Math.PI) / 180)) })
let id = 1
const way = (tags: Tags, pts: ReadonlyArray<readonly [number, number]>, o?: { lat: number; lon: number }) => ({ type: 'way', id: id++, tags, geometry: pts.map(([x, y]) => at(x, y, o)) })
const box = (x: number, y: number, w: number, d: number): Array<readonly [number, number]> => [[x, y], [x + w, y], [x + w, y + d], [x, y + d], [x, y]]
const parse = (elements: unknown[]): OsmFeature[] => parseOsmFeatures({ elements })
const opts = (lat = LAT, lon = LON) => ({ anchorLat: lat, anchorLon: lon, anchorElevationM: 50, quality: 'detailed', detail: 'detailed', sampleGroundM: () => 50, exaggeration: 1 }) as never
const finite = (a: ArrayLike<number>): boolean => { for (let i = 0; i < a.length; i++) if (!Number.isFinite(a[i])) return false; return true }
const find = (l: OsmFeature[], e: { id: number }): OsmFeature => l.find((f) => f.id === `w${e.id}`)!

describe('the old centre of a Japanese city', () => {
  const street = way({ highway: 'residential', surface: 'paving_stones' }, [[-60, 0], [60, 0]])
  const row = Array.from({ length: 18 }, (_, i) => way({ building: 'yes' }, box(-55 + i * 6, 3, 5.6, 14)))

  it('has wooden houses, and they look at their street', () => {
    const wooden = parse([street, ...row]).filter((f) => f.style.machiya)
    expect(wooden.length).toBeGreaterThan(6)
    for (const f of wooden) { expect(Math.abs(f.style.machiya!.frontDeg - 180)).toBeLessThan(2); expect(f.style.machiya!.estimated).toBe(true); expect(f.height.estimated).toBe(true) }
  })
  it('has none in a city that lost them, nor where the map says flats', () => {
    const tokyo = { lat: 35.69, lon: 139.70 }
    expect(parse([way({ highway: 'residential' }, [[-60, 0], [60, 0]], tokyo), way({ building: 'yes' }, box(0, 3, 5.6, 14), tokyo)]).some((f) => f.style.machiya)).toBe(false)
    expect(parse([street, ...row.map((r) => ({ ...r, tags: { building: 'apartments', 'building:levels': '6' } }))]).some((f) => f.style.machiya)).toBe(false)
  })
  it('builds a whole house of each kind', () => {
    const ring = [{ x: -3, y: -7 }, { x: 3, y: -7 }, { x: 3, y: 7 }, { x: -3, y: 7 }]
    for (const kind of ['home', 'shop', 'inn', 'warrior'] as const) { const k = machiyaBuilding({ frontDeg: 180, kind, seed: 7, estimated: true }, ring, 0.5, true); expect(k.pos.length).toBeGreaterThan(900); expect(finite(k.pos)).toBe(true); expect(finite(k.nor)).toBe(true); expect(Math.max(...k.pos.filter((_, i) => i % 3 === 2))).toBeLessThan(11) }
  })
})

describe('lanes with something over them', () => {
  const arcade = way({ highway: 'pedestrian', covered: 'yes', name: '新京極通' }, [[0, -50], [0, 50]])
  const shops = Array.from({ length: 10 }, (_, i) => way({ building: 'yes' }, box(3.4, -50 + i * 10, 14, 9.6)))
  it('puts a roof and shops along a covered street, on the side where houses stand', () => {
    const f = parse([arcade, ...shops])
    expect(find(f, arcade).style.laneRoof?.kind).toBe('arcade')
    const g = runToEnd(japanLaneSteps(f, opts()))!, roof = g.getObjectByName('osm-lane-roof') as THREE.Mesh
    expect(g.getObjectByName('osm-lane-roof-panes')).toBeTruthy()
    const p = roof.geometry.getAttribute('position').array
    expect(finite(p)).toBe(true)
    // It covers the street and stays between its fronts.
    let west = 0, east = 0; for (let i = 0; i < p.length; i += 3) { west = Math.min(west, p[i]); east = Math.max(east, p[i]) }
    expect(east).toBeLessThan(3.6); expect(west).toBeGreaterThan(-6)
  })
  it('leaves a covered way in another country as it was', () => {
    expect(parse([way({ highway: 'pedestrian', covered: 'yes' }, [[0, 0], [0, 80]], { lat: 41.4, lon: 2.17 })])[0].style.laneRoof).toBeUndefined()
  })
  it('a bamboo wood in the hills is not one of the mountain\'s woods: no firs in it', () => {
    const [f] = parse([way({ landuse: 'forest', species: 'Phyllostachys edulis' }, box(0, 0, 60, 60))]).filter((q) => q.kind === 'green'), [plain] = parse([way({ landuse: 'forest' }, box(0, 0, 60, 60))]).filter((q) => q.kind === 'green')
    expect(f.style.bamboo).toBe(true); expect(isWood(f)).toBe(false); expect(isWood(plain)).toBe(true)
  })
  it('a weir mapped across a wide river is as long as its line, with a crest', () => {
    const f = parse([way({ natural: 'water', water: 'river' }, box(-200, -70, 400, 140)), way({ waterway: 'river' }, [[-200, 0], [0, 0], [200, 0]]), way({ waterway: 'weir' }, [[-5, -68], [0, 0], [5, 68]])])
    const joins = f.filter((q) => q.waterJoin?.structure), across = (q: OsmFeature): number => { const y = q.ring!.map((p) => (p.lat - LAT) * 111_132); return Math.max(...y) - Math.min(...y) }
    expect(joins.map((q) => q.waterJoin!.role).sort()).toEqual(['sill', 'whitewater'])
    for (const q of joins) expect(across(q)).toBeGreaterThan(130)
    // The water falls to the side the river runs to.
    const x = joins.find((q) => q.waterJoin!.role === 'whitewater')!.ring!.map((p) => (p.lon - LON) * K)
    expect(Math.max(...x)).toBeGreaterThan(5)
  })
  it('a brook that Japan calls a river is a lane wide; one with mapped banks keeps them', () => {
    const line: Array<[number, number]> = [[-60, 0], [0, 0], [60, 0]]
    expect(find(parse([way({ waterway: 'river', name: '高瀬川' }, line)]), { id: id - 1 }).waterCourse!.widthM).toBeLessThan(8)
    const wide = way({ waterway: 'river' }, line)
    expect(find(parse([way({ natural: 'water', water: 'river' }, box(-80, -50, 160, 100)), wide]), wide).waterCourse!.widthM).toBeGreaterThan(20)
    const said = way({ waterway: 'river', width: '10' }, line)
    expect(find(parse([said]), said).waterCourse!.widthM).toBe(10)
  })
  it('a row of gateways climbs through a wood: typical trees beside it, none on its path or on a house', () => {
    const path = way({ highway: 'path', name: '千本鳥居' }, [[0, 0], [0, 60]]), trees = parse([path, way({ building: 'yes' }, box(6, 20, 10, 10))]).filter((q) => q.kind === 'tree')
    expect(trees.length).toBeGreaterThan(30)
    for (const q of trees) {
      const x = (q.point!.lon - LON) * K, y = (q.point!.lat - LAT) * 111_132
      expect(q.id).toContain('#est-grove'); expect(q.height.estimated).toBe(true); expect(Math.abs(x)).toBeGreaterThan(2)
      expect(x > 5 && x < 17 && y > 19 && y < 31).toBe(false)
    }
  })
  it('knows a path under gateways from a tunnel, and an alley under houses from an underpass', () => {
    const shrine = { type: 'node', id: id++, lat: at(10, 10).lat, lon: at(10, 10).lon, tags: { man_made: 'torii', religion: 'shinto' } }
    const rows = way({ highway: 'path', tunnel: 'yes' }, [[0, 0], [0, 40]]), far = way({ highway: 'path', tunnel: 'yes' }, [[600, 0], [600, 40]]), alley = way({ highway: 'path', layer: '-1' }, [[50, 0], [80, 0]]), under = way({ highway: 'footway', layer: '-1', tunnel: 'yes' }, [[50, 90], [200, 90]])
    const f = parse([shrine, rows, far, alley, under])
    expect(find(f, rows).style.laneRoof?.kind).toBe('gateways'); expect(find(f, rows).vertical).toBeUndefined()
    expect(find(f, far).style.laneRoof).toBeUndefined(); expect(find(f, far).vertical?.structure).toBe('tunnel')
    expect(find(f, alley).vertical).toBeUndefined(); expect(find(f, under).vertical?.structure).toBe('tunnel')
    const gates = runToEnd(japanLaneSteps(f, opts()))!.getObjectByName('osm-gateway-rows') as THREE.InstancedMesh
    expect(gates.count).toBeGreaterThan(35); expect(gates.count).toBeLessThan(52)
  })
  it('grows stems in a bamboo wood, none of them on its path', () => {
    const wood = way({ landuse: 'forest', genus: 'Phyllostachys' }, box(-40, -40, 80, 80)), path = way({ highway: 'track' }, [[0, -60], [0, 60]]), f = parse([wood, path])
    expect(find(f, wood).style.bamboo).toBe(true)
    const stems = runToEnd(japanLaneSteps(f, opts()))!.getObjectByName('osm-bamboo') as THREE.InstancedMesh, m = new THREE.Matrix4(), half = find(f, path).widthM! / 2
    expect(stems.count).toBeGreaterThan(400)
    for (let i = 0; i < stems.count; i += 7) { stems.getMatrixAt(i, m); expect(Math.abs(m.elements[12])).toBeGreaterThan(half) }
  })
  it('gives the bridge of Arashiyama its wooden rail and many short spans, and an arch stays an arch', () => {
    const f = parse([way({ highway: 'primary', bridge: 'yes', layer: '1', 'bridge:wikidata': 'Q11561923' }, [[0, 0], [150, 0]]), way({ highway: 'footway', footway: 'sidewalk', bridge: 'yes', layer: '1' }, [[0, 5], [150, 5]])])
    expect(f.every((q) => q.style.timberRail)).toBe(true)
    expect(bridgeForm([{ timber: true }, { structure: 'beam' }], 150, 5)).toMatchObject({ kind: 'girder', timber: true, spans: 11 })
    expect(bridgeForm([{ timber: true }, { structure: 'arch' }], 30, 8).timber).toBeUndefined()
  })
})

describe('cemeteries', () => {
  const style = (o: { lat: number; lon: number }, tags: Tags = {}): GraveStyle => parse([way({ landuse: 'cemetery', ...tags }, box(0, 0, 60, 40), o)])[0].style.graves!
  it('are of their country, and a cross only where it belongs', () => {
    expect(style({ lat: LAT, lon: LON })).toMatchObject({ form: 'japanese', cross: false })
    expect(style({ lat: 41.35, lon: 2.16 })).toMatchObject({ form: 'mediterranean', cross: true })
    expect(style({ lat: 52.5, lon: 13.4 })).toMatchObject({ form: 'lawn', cross: true })
    expect(style({ lat: 52.5, lon: 13.4 }, { religion: 'jewish' })).toMatchObject({ form: 'lawn', cross: false })
    expect(style({ lat: 41.35, lon: 2.16 }, { religion: 'muslim' })).toMatchObject({ form: 'lawn', cross: false })
    expect(style({ lat: 24.8, lon: 46.7 })).toMatchObject({ cross: false })
    expect(style({ lat: 52.5, lon: 13.4 }, { cemetery: 'pet' })).toBeUndefined()
  })
  it('keep their stones inside, off the paths and as many as were asked for', () => {
    const ring = [{ x: 0, y: 0 }, { x: 80, y: 0 }, { x: 80, y: 50 }, { x: 0, y: 50 }], free = (p: { x: number; y: number }): boolean => Math.abs(p.x - 40) > 2
    for (const form of ['japanese', 'lawn', 'mediterranean'] as const) {
      const all = planGraves(ring, [], { form, cross: true, seed: 5, estimated: true }, 5000, { x: 0, y: 0 }, free, null)
      expect(all.length).toBeGreaterThan(80)
      expect(all.every((g) => g.x > 0 && g.x < 80 && g.y > 0 && g.y < 50 && (g.kind === 'niches' || free(g)))).toBe(true)
      expect(planGraves(ring, [], { form, cross: true, seed: 5, estimated: true }, 40, { x: 0, y: 0 }, free, null)).toHaveLength(40)
    }
  })
  it('draw what they laid out, and say it is estimated', () => {
    const yard = way({ amenity: 'grave_yard' }, box(0, 0, 40, 30)), g = runToEnd(graveSteps(parse([yard]), opts()))!
    expect(g.userData.graves).toBeGreaterThan(150); expect(g.userData.estimated).toContain('not surveyed')
  })
})

describe('temples, castles and gardens', () => {
  it('seats a great figure where the map has one, as high as it says', () => {
    const f = parse([way({ tourism: 'artwork', artwork_type: 'statue', name: '霊山観音', height: '24', direction: '280', material: 'concrete' }, box(0, 0, 14, 12))]), s = f.find((q) => q.style.sacred?.form === 'figure')!
    expect(s.style.sacred).toMatchObject({ figure: { of: 'kannon', bronze: false } }); expect(s.style.sacred!.frontDeg).toBeCloseTo(280, 0); expect(s.height.heightM).toBe(24)
    for (const of of ['kannon', 'buddha'] as const) { const k = greatBuddha(of, 24, 14, 12, false, 1, true), z = k.pos.filter((_, i) => i % 3 === 2); expect(finite(k.pos)).toBe(true); expect(finite(k.nor)).toBe(true); expect(Math.max(...z)).toBeGreaterThan(22); expect(Math.max(...z)).toBeLessThan(24.5) }
  })
  it('tells tower, gate, granary and hall of a castle by their names, and leaves its office alone', () => {
    const made = [['東南隅櫓', 'yagura'], ['東大手門', 'towergate'], ['唐門', 'gate'], ['米倉', 'kura'], ['大広間', 'hall'], ['事務所', undefined]] as const
    const b = made.map(([name], i) => way({ building: 'yes', name }, box(i * 30, 0, 14, 10))), f = parse([way({ historic: 'castle', castle_type: 'shiro' }, box(-20, -20, 240, 60)), ...b])
    made.forEach(([name, form], i) => expect(find(f, b[i]).style.sacred?.form, name).toBe(form))
  })
  it('puts a ridge of tiles on a wall beside a temple, and leaves a brick one as mapped', () => {
    const hall = way({ building: 'temple', amenity: 'place_of_worship', religion: 'buddhist' }, box(0, 0, 24, 20)), wall = way({ barrier: 'wall' }, [[0, -12], [30, -12]]), brick = way({ barrier: 'wall', wall: 'brick' }, [[0, 32], [30, 32]]), f = parse([hall, wall, brick])
    expect(find(f, wall).style.roofedWall).toBeTruthy(); expect(find(f, brick).style.roofedWall).toBeUndefined()
    expect(wallSpec(find(f, wall).style, 'w').tiles).toBeTruthy(); expect(wallSpec(find(f, brick).style, 'w').tiles).toBeUndefined()
  })
  it('draws a stone with no artist as a stone, and lays the gravel round the ones the map has', () => {
    const rock = (x: number, y: number, more: Tags = {}) => ({ type: 'node', id: id++, ...at(x, y), tags: { tourism: 'artwork', artwork_type: 'stone', natural: 'stone', ...more } })
    const f = parse([way({ leisure: 'garden', surface: 'gravel' }, box(0, 0, 24, 12)), rock(6, 6), rock(7, 6.5), rock(60, 0), rock(80, 0, { artist_name: 'A', material: 'steel' })])
    expect(f.filter((q) => q.style.artwork === 'rock')).toHaveLength(3)
    const p = (runToEnd(japanGardenSteps(f, opts()))!.children[0] as THREE.Mesh).geometry.getAttribute('position').array
    let alone = 0; for (let i = 0; i < p.length; i += 3) if (Math.hypot(p[i] - 60, p[i + 1]) < 1.5) alone++
    expect(alone).toBeGreaterThan(30)
  })
  it('rakes the gravel of a garden mapped as gravel, inside its outline', () => {
    const g = way({ leisure: 'garden', surface: 'gravel' }, box(0, 0, 24, 12)), f = parse([g])
    expect(find(f, g).style.garden?.kind).toBe('dry')
    const p = (runToEnd(japanGardenSteps(f, opts()))!.children[0] as THREE.Mesh).geometry.getAttribute('position').array
    expect(finite(p)).toBe(true); for (let i = 0; i < p.length; i += 3) { expect(p[i]).toBeGreaterThan(-0.3); expect(p[i]).toBeLessThan(24.3) }
  })
})

describe('a row of metro exits', () => {
  const exit = (x: number, y: number) => ({ type: 'node', id: id++, ...at(x, y), tags: { railway: 'subway_entrance' } })
  const below = way({ railway: 'platform', layer: '-1', tunnel: 'yes' }, box(100, -4, 120, 8))
  it('has a passage under it, one storey down, unless one is mapped', () => {
    const row = [exit(0, 12), exit(90, -12), exit(170, 12), exit(290, -11), exit(380, 12)], parts = stationPartsOf(parse([below, ...row])), made = parts.filter((p) => p.id.startsWith(PASSAGE_PREFIX))
    expect(made.filter((p) => p.widthM! > 5)).toHaveLength(1); expect(made).toHaveLength(6); expect(made.every((p) => p.levels.length === 0)).toBe(true)
    const solved = solveStationLevels(parts).parts.find((p) => p.part.id === made[0].id)!
    // The platform the map calls the first layer down lies under it.
    const deep = solveStationLevels(parts).parts.find((p) => p.part.kind === 'platform')!
    expect(deep.depthM[0]).toBeGreaterThan(solved.depthM[0] + 3)
    expect(solved.order).toBe('typical'); expect(Math.min(...solved.depthM)).toBeGreaterThan(2)
    const corridor = way({ highway: 'corridor', level: '-1', tunnel: 'yes' }, [[0, 0], [380, 0]])
    expect(stationPartsOf(parse([below, ...row, corridor])).some((p) => p.id.startsWith(PASSAGE_PREFIX))).toBe(false)
  })
  it('is not made of the exits round one crossing, nor of a few far apart', () => {
    expect(stationPartsOf(parse([below, exit(20, 20), exit(0, 0), exit(40, 0), exit(0, 40), exit(40, 40)])).some((p) => p.id.startsWith(PASSAGE_PREFIX))).toBe(false)
    expect(stationPartsOf(parse([below, exit(800, 0), exit(0, 0), exit(200, 0), exit(400, 0), exit(600, 0)])).some((p) => p.id.startsWith(PASSAGE_PREFIX))).toBe(false)
  })
})

describe('the question to the map', () => {
  it('asks first for what stands near the middle, and not twice', () => {
    const q = buildFeaturesQuery({ south: LAT - 0.006, north: LAT + 0.006, west: LON - 700 / K, east: LON + 700 / K })
    expect(q).toMatch(/way\["building"\]\(around:400,35\.005000,135\.770000\)/); expect(q).toMatch(/- way\["building"\]\(around:400/)
    expect(buildFeaturesQuery({ south: 0, north: 1, west: 0, east: 1 }, 30, 6000, '0 0 0 1 1 1')).not.toContain('around:400')
  })
})
