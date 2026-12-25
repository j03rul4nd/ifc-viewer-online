import { describe, expect, it } from 'vitest'
import { buildFeaturesQuery, parseOsmFeatures, type LatLonPoint } from './osm-features'
import { busRoads, readBusStops, stopNumber } from './bus-stops'
import { kerbLine, planBusStops, settleOnKerb, stopPavement, type BusStopPlan } from './bus-stop-plan'
import { busStopConvention } from './bus-stop-style'
import { kerbShares, stopPaint, roadWord } from './bus-paint'
import { paintRoad } from './road-paint'
import { busStopModel, busGeometry } from './bus-stop-models'
import { standingBuses, buildStandingBuses } from './bus-standing'
import { islandRibs, terminalAprons } from './bus-island-mesh'
import { buildBusStops } from './bus-stop-mesh'
import kyoto from './__fixtures__/city/kyoto-bus-terminal.json'
import gracia from './__fixtures__/city/gracia-bus-stops.json'

const LAT = 41.39, LON = 2.16, KX = 111_320 * Math.cos((LAT * Math.PI) / 180)
const ll = (x: number, y: number): LatLonPoint => ({ lat: LAT + y / 111_320, lon: LON + x / KX })
const frame = (lat: number, lon: number) => (p: LatLonPoint) => ({ x: (p.lon - lon) * 111_320 * Math.cos((lat * Math.PI) / 180), y: (p.lat - lat) * 111_320 })
const local = frame(LAT, LON)
let id = 1
const node = (x: number, y: number, tags: Record<string, string>) => ({ type: 'node', id: id++, ...ll(x, y), tags })
const way = (pts: Array<[number, number]>, tags: Record<string, string>) => ({ type: 'way', id: id++, geometry: pts.map(([x, y]) => ll(x, y)), tags })
const street = (tags: Record<string, string> = {}) => way([[0, -80], [0, 80]], { highway: 'secondary', width: '10', oneway: 'yes', ...tags })
const pole = (x: number, y: number, tags: Record<string, string> = {}) => node(x, y, { highway: 'bus_stop', public_transport: 'platform', bus: 'yes', ...tags })
const plan = (els: unknown[], drivesLeft = false, style = busStopConvention(LAT, LON)): BusStopPlan[] =>
  planBusStops(parseOsmFeatures({ elements: els }), local, { drivesLeft, style })
const JAPAN = busStopConvention(35, 135)

describe('one stop, however often it was mapped', () => {
  it('reads a pole, its platform, its shelter and its halt as one', () => {
    const els = [
      street(), pole(7, 0, { name: 'A', ref: '12' }), way([[6.5, -4], [6.5, 4]], { public_transport: 'platform', bus: 'yes', name: 'A' }),
      node(8, -5, { amenity: 'shelter', shelter_type: 'public_transport', bench: 'yes' }), node(0, 1, { public_transport: 'stop_position', bus: 'yes', name: 'A' }),
    ]
    const stops = parseOsmFeatures({ elements: els }).filter((f) => f.style.busStop)
    expect(stops).toHaveLength(1)
    expect(stops[0].style.busStop).toMatchObject({ shelter: true, bench: true, number: '12' })
    expect(stops[0].style.busStop!.sources).toHaveLength(4)
    expect(stops[0].style.busStop!.halt).toBeDefined()
  })
  it('keeps two stops in a row, which have a number each', () => {
    const s = parseOsmFeatures({ elements: [pole(7, 0, { name: 'A', ref: '1' }), pole(7, 6, { name: 'A', ref: '2' })] }).filter((f) => f.style.busStop)
    expect(s).toHaveLength(2)
  })
  it('leaves trams, metro platforms and other storeys alone', () => {
    const { byElement } = readBusStops([
      node(0, 0, { public_transport: 'platform', tram: 'yes' }), way([[0, 0], [40, 0], [40, 5], [0, 5], [0, 0]], { public_transport: 'platform', railway: 'platform' }),
      pole(5, 5, { level: '2', layer: '3' }),
    ])
    expect(byElement.size).toBe(0)
  })
  it('shows a number, never a list of lines', () => {
    expect(stopNumber({ ref: '16;19;71', local_ref: 'G1' })).toBe('G1')
    expect(stopNumber({ ref: '16;19;71' })).toBeUndefined()
  })
  it('takes a shelter mapped as a small building out of the buildings', () => {
    const fs = parseOsmFeatures({ elements: [street(), way([[6, -2], [8, -2], [8, 2], [6, 2], [6, -2]], { building: 'yes', highway: 'bus_stop', shelter: 'yes', amenity: 'shelter', shelter_type: 'public_transport' })] })
    expect(fs.filter((f) => f.kind === 'building')).toHaveLength(0)
    expect(fs.filter((f) => f.style.busStop?.shelter)).toHaveLength(1)
  })
})

describe('where it stands', () => {
  it('on the pavement, looking at the road, buses going the right way', () => {
    const [p] = plan([street(), pole(7, 0, { shelter: 'yes' })])
    expect(p.items[0].slot).toBe('shelter')
    expect(p.x).toBeGreaterThan(5.5)
    expect(Math.cos(p.yaw)).toBeCloseTo(-1)
    expect(p.travel.y).toBeCloseTo(1)
    const [q] = plan([street(), pole(-7, 0, { shelter: 'yes' })], true, JAPAN)
    expect(q.items.map((i) => i.slot)).toEqual(['shelter-jp', 'pole-jp'])
    expect(q.travel.y).toBeCloseTo(1)
    // Its pole ahead of the shelter, where the front door opens.
    expect(q.items[1].y).toBeGreaterThan(q.items[0].y + 2)
  })
  it('surveyed in the middle of a one-way street, it goes to the side its doors open to', () => {
    expect(plan([street(), pole(0, 0)])[0].x).toBeGreaterThan(5)
    expect(plan([street(), pole(0, 0)], true)[0].x).toBeLessThan(-5)
  })
  it('is on the road its halt is on, not on the lane beside it', () => {
    const els = [street(), way([[14, -80], [14, 80]], { highway: 'residential', width: '4', oneway: 'yes' }), pole(11, 0, { name: 'A' }), node(0, 0, { public_transport: 'stop_position', bus: 'yes', name: 'A' })]
    expect(plan(els)[0].out.x).toBeGreaterThan(0)
    expect(plan(els)[0].x).toBeLessThan(12)
  })
  it('stays off a tree, and never in a wall', () => {
    const els = [street(), pole(7, 0, { shelter: 'yes' }), node(7, 0.5, { natural: 'tree' })]
    const [p] = plan(els)
    expect(Math.abs(p.y - 0.5)).toBeGreaterThan(2.4)
    const [tight] = plan([street(), pole(6, 0, { shelter: 'yes' }), way([[6.9, -40], [16, -40], [16, 40], [6.9, 40], [6.9, -40]], { building: 'yes' })])
    expect(tight.items[0].slot).toBe('flag')
    expect(tight.estimated).toContain('no-room-for-its-shelter')
    expect(tight.x).toBeLessThan(6.7)
  })
  it('takes the strip between the road and a cycle track where a stop fits there', () => {
    const track = (x: number) => way([[x, -80], [x, 80]], { highway: 'cycleway', width: '2' })
    const wide = plan([street(), track(10), pole(7.5, 0, { shelter: 'yes' })])[0]
    expect(wide.floating).toBe(true)
    expect(wide.x).toBeLessThan(9)
    const thin = plan([street(), track(6.5), pole(9.5, 0, { shelter: 'yes' })])[0]
    expect(thin.floating).toBe(false)
    expect(thin.x).toBeGreaterThan(7.5)
  })
  it('puts no shelter under a roof that was drawn beside it', () => {
    const roof = way([[6, -15], [7.8, -15], [7.8, 15], [6, 15], [6, -15]], { building: 'roof', height: '3.5' })
    expect(plan([street(), roof, pole(7, 0, { shelter: 'yes' })])[0].items.map((i) => i.slot)).toEqual(['flag'])
  })
  it('claims no shelter nobody mentioned, and says it is a guess', () => {
    const [p] = plan([street(), pole(7, 0)])
    expect(p.items.map((i) => i.slot)).toEqual(['flag'])
    expect(p.estimated).toEqual(expect.arrayContaining(['shelter', 'position']))
  })
})

describe('what is painted', () => {
  const all = () => true
  const xs = (q: ReturnType<typeof stopPaint>): number[] => q.flatMap((s) => s.quad.map((p) => p.x))
  it('a yellow box and its word in an ordinary lane, inside it', () => {
    const [p] = plan([street({ lanes: '3' }), pole(7, 0)])
    const q = stopPaint(p, busStopConvention(LAT, LON), all)
    expect(q.length).toBeGreaterThan(15)
    expect(q.every((s) => s.tone === 'yellow')).toBe(true)
    expect(Math.min(...xs(q))).toBeGreaterThan(1.5)
    expect(Math.max(...xs(q))).toBeLessThan(5.05)
  })
  it('a zigzag at the kerb where the lane is already the buses\'', () => {
    const [p] = plan([street({ lanes: '3', 'psv:lanes': 'yes|yes|designated' }), pole(7, 0)])
    expect(p.road!.busLane).toBe(true)
    expect(Math.min(...xs(stopPaint(p, busStopConvention(LAT, LON), all)))).toBeGreaterThan(3.7)
  })
  it('white and in Japanese in Japan, on the left', () => {
    const [p] = plan([street({ lanes: '3' }), pole(-7, 0)], true, JAPAN)
    const q = stopPaint(p, JAPAN, all)
    expect(q.every((s) => s.tone === 'white')).toBe(true)
    expect(Math.max(...xs(q))).toBeLessThan(-1.5)
    // The bus lane there says so in its own words.
    const road = { centre: [{ x: 0, y: 0 }, { x: 0, y: 100 }], halfWidths: [5, 5], lanes: 3, oneway: true, reverse: false, centreLine: false, edgeLines: false, start: { junction: false, back: 0 }, end: { junction: false, back: 0 }, drivesLeft: true, busLanes: [0] }
    expect(paintRoad({ ...road, busWord: JAPAN.laneWord }, all).length).toBeGreaterThan(paintRoad(road, all).length)
  })
  it('nothing where the road is somebody else\'s, and no half words', () => {
    const [p] = plan([street({ lanes: '3' }), pole(7, 0)])
    expect(stopPaint(p, busStopConvention(LAT, LON), () => false)).toEqual([])
    expect(roadWord('BUS', (u, v) => ({ x: v, y: u }), { w: 1, h: 2, stroke: 0.2 }, 'white', (x) => x < 0.5)).toEqual([])
  })
  it('every face looks up, on either side of the road', () => {
    for (const [x, left] of [[7, false], [-7, true]] as const) {
      for (const { quad: q } of stopPaint(plan([street({ lanes: '3' }), pole(x, 0)], left)[0], busStopConvention(LAT, LON), all)) {
        expect((q[1].x - q[0].x) * (q[2].y - q[0].y) - (q[1].y - q[0].y) * (q[2].x - q[0].x)).toBeGreaterThan(0)
      }
    }
  })
  it('two stops in a row share the kerb instead of painting over each other', () => {
    const ps = plan([street({ lanes: '3' }), pole(7, 0, { ref: '1' }), pole(7, 12, { ref: '2' })])
    const share = kerbShares(ps), [back, front] = [...ps].sort((a, b) => a.y - b.y)
    const ys = (p: BusStopPlan): number[] => stopPaint(p, JAPAN, all, share.get(p.id)).flatMap((q) => q.quad.map((c) => c.y))
    expect(share.get(back.id)).toBeGreaterThan(13)
    expect(ys(front).length).toBeGreaterThan(0)
    expect(Math.min(...ys(front))).toBeGreaterThan(Math.max(...ys(back)))
  })
  it('the lines come in with a kerb that was rounded, instead of breaking off', () => {
    const [p] = plan([street({ lanes: '3', 'psv:lanes': 'yes|yes|designated' }), pole(7, 0)])
    const whole = stopPaint(p, busStopConvention(LAT, LON), all).length
    const tight = stopPaint(p, busStopConvention(LAT, LON), (x) => x < 4.6)
    expect(tight.length).toBe(whole)
    expect(Math.max(...xs(tight))).toBeLessThan(4.6)
  })
  it('follows the bend of the road', () => {
    const bend = way([[0, -40], [0, 0], [-30, 40]], { highway: 'secondary', width: '10', oneway: 'yes' })
    const [p] = plan([bend, pole(7, -3)])
    const at = kerbLine(p)!
    expect(at(-5, 0).x).toBeCloseTo(5, 0)
    expect(at(12, 0).x).toBeLessThan(2)
  })
})

describe('the ground of a stop', () => {
  it('has pavement from the kerb to behind its shelter', () => {
    const [p] = plan([street(), pole(7, 0, { shelter: 'yes' })]), ring = stopPavement(p)!
    const xs = ring.map((q) => q.x)
    expect(Math.min(...xs)).toBeCloseTo(4, 0)
    expect(Math.max(...xs)).toBeGreaterThan(p.x + 0.95)
  })
  it('moves with the kerb as drawn, off the asphalt, once', () => {
    const [p] = plan([street(), pole(7, 0, { shelter: 'yes' })]), x = p.items[0].x
    settleOnKerb(p, (q) => q < 6.5)
    expect(p.kerb.x).toBeCloseTo(6.5, 0)
    expect(p.items[0].x - x).toBeCloseTo(1.5, 0)
    const at = p.items[0].x
    settleOnKerb(p, (q) => q < 6.5)
    expect(p.items[0].x).toBe(at)
  })
  it('makes a trunk road with a stop a street, without crash rails', () => {
    const fs = parseOsmFeatures({ elements: [street({ highway: 'trunk' }), pole(7, 0), way([[60, -80], [60, 80]], { highway: 'trunk' })] })
    expect(busRoads(fs, fs.filter((f) => f.style.highway === 'trunk')).size).toBe(1)
  })
})

describe('a bus at some stops', () => {
  const row = [street({ lanes: '3' }), ...Array.from({ length: 12 }, (_, i) => pole(i % 2 ? 7 : -7, -70 + i * 12, { ref: String(i) }))]
  const fs = parseOsmFeatures({ elements: row }), ps = planBusStops(fs, local, { drivesLeft: false, style: busStopConvention(LAT, LON) })
  it('stands in the road beside its kerb, one behind the other, never on a crossing', () => {
    const bs = standingBuses(ps, fs, local)
    expect(bs.length).toBeGreaterThan(0)
    expect(bs.length).toBeLessThan(ps.length)
    for (const b of bs) expect(Math.abs(b.x)).toBeLessThan(5 - 1.27)
    for (const b of bs) for (const c of bs) if (b !== c) expect(Math.hypot(b.x - c.x, b.y - c.y)).toBeGreaterThan(12)
    const zebras = Array.from({ length: 30 }, (_, i) => way([[-5, -75 + i * 5], [5, -75 + i * 5]], { highway: 'footway', footway: 'crossing' }))
    const crossed = parseOsmFeatures({ elements: [...row, ...zebras] })
    expect(standingBuses(ps, crossed, local)).toHaveLength(0)
  })
  it('keeps to its cap, and says where no car goes', () => {
    expect(standingBuses(ps, fs, local, 1)).toHaveLength(1)
    const built = buildStandingBuses(fs, { anchorLat: LAT, anchorLon: LON })
    expect(built.object).not.toBeNull()
    expect(built.taken(0, 0)).toBe(false)
  })
})

describe('real places', () => {
  it('Kyoto Station: four islands with roofs, their bays, and no blocks', () => {
    const fs = parseOsmFeatures(kyoto), islands = fs.filter((f) => f.style.busIsland)
    expect(islands.length).toBeGreaterThanOrEqual(5)
    expect(islands.every((f) => f.style.busIsland!.canopy === 'mapped')).toBe(true)
    expect(islands.some((i) => fs.some((f) => f.kind === 'building' && f.id === i.id))).toBe(false)
    expect(fs.filter((f) => f.style.highway === 'busway').length).toBeGreaterThan(20)
    const plans = planBusStops(fs, frame(34.98675, 135.7585), { drivesLeft: true, style: JAPAN })
    const bays = plans.filter((p) => p.island)
    expect(bays.length).toBeGreaterThanOrEqual(15)
    expect(new Set(bays.map((p) => p.number)).size).toBeGreaterThan(12)
    expect(bays.filter((p) => p.road).length).toBeGreaterThan(bays.length * 0.8)
    // Asphalt between the platforms, wider than each.
    expect(terminalAprons(fs, frame(34.98675, 135.7585)).length).toBeGreaterThanOrEqual(3)
    for (const f of islands) expect(islandRibs(f.ring!.map(frame(34.98675, 135.7585))).length).toBeGreaterThanOrEqual(3)
  })
  it('Passeig de Gracia: the stop is on the strip beside the avenue, not in the side road', () => {
    const plans = planBusStops(parseOsmFeatures(gracia), frame(41.391888, 2.165411), { drivesLeft: false, style: busStopConvention(LAT, LON) })
    const p = plans.find((q) => q.number === '55')!
    expect(p.items[0].slot).toMatch(/^shelter/)
    expect(Math.hypot(p.x, p.y)).toBeLessThan(9)
    expect(p.road!.id).toBe('w293858828')
  })
  it('builds in few draws', () => {
    const l = buildBusStops(parseOsmFeatures(kyoto), { anchorLat: 34.98675, anchorLon: 135.7585 })!
    expect(l.counts.island).toBeGreaterThanOrEqual(5)
    expect(l.object.children.length).toBeLessThanOrEqual(12)
    expect(l.triangles).toBeLessThan(60_000)
    for (const o of l.object.children) for (const v of (o as unknown as { geometry: { getAttribute(n: string): { array: Float32Array } } }).geometry.getAttribute('position').array) if (!Number.isFinite(v)) throw new Error(o.name)
  })
})

describe('models', () => {
  it('stand on the ground, are small enough, and look at the road', () => {
    for (const slot of ['shelter', 'shelter-narrow', 'flag', 'shelter-jp', 'shelter-jp-short', 'pole-jp', 'bay-board', 'bench', 'bin'] as const) {
      const g = busStopModel(slot).solid
      g.computeBoundingBox()
      expect(g.boundingBox!.min.z, slot).toBeCloseTo(0, 5)
      expect(g.boundingBox!.max.z, slot).toBeLessThan(3.4)
      expect(g.getAttribute('position').count / 3, slot).toBeLessThan(1100)
    }
    const bus = busGeometry(-1)
    expect(bus.getAttribute('position').count / 3).toBeLessThan(900)
  })
})

describe('query', () => {
  it('asks for stops however they are mapped, once', () => {
    const q = buildFeaturesQuery({ south: 41.3, west: 2.1, north: 41.4, east: 2.2 })
    for (const s of ['node["highway"="bus_stop"]', 'stop_position', 'way["public_transport"="platform"][!"railway"]', '"shelter_type"="public_transport"']) expect(q.split(s).length, s).toBe(2)
  })
})
