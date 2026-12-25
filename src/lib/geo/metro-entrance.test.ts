import { describe, expect, it } from 'vitest'
import espanya from './__fixtures__/city/metro-espanya.json'
import waysDown from './__fixtures__/city/metro-ways-down.json'
import { buildFeaturesQuery, countByKind, parseOsmFeatures, type FeatureLoss, type OsmFeature } from './osm-features'
import {
  entrancePlanSteps, footprintCorners, MAX_SHIFT_M, parseLevels, resolveStreetAccess, segToRect, type EntrancePlan,
} from './metro-entrance'
import { runToEnd } from './steps'

const LAT = 41.3752, LON = 2.1502
const KX = 111_320 * Math.cos((LAT * Math.PI) / 180)
const local = (p: { lat: number; lon: number }) => ({ x: (p.lon - LON) * KX, y: (p.lat - LAT) * 111_132 })
const ll = (x: number, y: number) => ({ lat: LAT + y / 111_132, lon: LON + x / KX })
const plan = (features: ReadonlyArray<OsmFeature>): EntrancePlan[] => runToEnd(entrancePlanSteps(features, local))
const rect = (p: EntrancePlan) => ({ at: p, yaw: p.yaw, l: p.lengthM, w: p.widthM, back: p.kind === 'lift' ? p.widthM / 2 : 0 })
const bearing = (p: EntrancePlan): number => ((Math.PI / 2 - p.yaw) * 180 / Math.PI + 360) % 360

let id = 1
const node = (x: number, y: number, tags: Record<string, string>) => ({ type: 'node', id: id++, ...ll(x, y), tags })
const way = (pts: number[][], tags: Record<string, string>) => ({ type: 'way', id: id++, tags, geometry: pts.map(([x, y]) => ll(x, y)) })
const box = (x0: number, y0: number, x1: number, y1: number) => way([[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]], { building: 'yes' })
const parse = (...elements: unknown[]) => parseOsmFeatures({ elements })
const ENTRANCE = { railway: 'subway_entrance' }

describe('street access from raw OSM', () => {
  it('asks for the ways into stations in a group of their own, that no street can fill', () => {
    const q = buildFeaturesQuery({ south: 41.3, west: 2.1, north: 41.4, east: 2.2 })
    const group = q.split('out geom').find((g) => g.includes('subway_entrance'))!
    expect(group).toContain('node["highway"="elevator"]')
    expect(group).toContain('train_station_entrance')
    expect(group).not.toContain('way[')
    expect(q.match(/subway_entrance/g)).toHaveLength(1)
    expect(q).toContain('way["highway"="steps"]')
  })

  it('reads levels as OSM writes them', () => {
    expect(parseLevels('0;-1')).toEqual([0, -1])
    expect(parseLevels('-2--1')).toEqual([-2, -1])
    expect(parseLevels(undefined)).toEqual([])
  })

  it('finds the head of the stairs from incline, corridor or the entrance itself', () => {
    const down = way([[0, 0], [6, 0]], { highway: 'steps', incline: 'down' })
    const upTo = way([[26, 0], [20, 0]], { highway: 'steps', incline: 'up' })
    // Entrance mapped at the FOOT, on the corridor: the head is the far end.
    const atFoot = way([[40, 6], [40, 0]], { highway: 'steps', incline: 'down' })
    const corridor = way([[40, 0], [60, 0]], { highway: 'corridor', indoor: 'yes', layer: '-1' })
    const a = node(0, 0, ENTRANCE), b = node(20, 0, ENTRANCE), c = node(40, 0, ENTRANCE)
    const { nodes, buried } = resolveStreetAccess([down, upTo, atFoot, corridor, a, b, c])
    expect(local(nodes.get(a.id)!.head!).x).toBeCloseTo(0, 1)
    expect(local(nodes.get(b.id)!.head!).x).toBeCloseTo(20, 1)
    expect(local(nodes.get(c.id)!.head!).y).toBeCloseTo(6, 1)
    expect(buried).toEqual(new Set([down.id, upTo.id, atFoot.id]))
  })

  it('leaves a stair between two streets alone, and one up to a station', () => {
    const street = way([[-20, 0], [0, 0]], { highway: 'footway' })
    const outside = way([[0, 0], [9, 0]], { highway: 'steps', incline: 'up', step_count: '30' })
    const elevated = way([[50, 0], [58, 0]], { highway: 'steps', incline: 'up' })
    const e = node(50, 0, ENTRANCE)
    const out = resolveStreetAccess([street, outside, elevated, e])
    expect(out.buried.size).toBe(0)
    expect(out.nodes.get(e.id)!.evidence).toBe('none')
  })

  it('draws no underground stair on the pavement, and says why', () => {
    const losses: FeatureLoss[] = []
    const deep = way([[0, 0], [6, 0]], { highway: 'steps', tunnel: 'yes', layer: '-2' })
    const features = parseOsmFeatures({ elements: [deep] }, { onDrop: (l) => losses.push(l) })
    // Kept for the x-ray view only: that feature has no place on the map.
    expect(features.filter((f) => f.point || f.ring)).toHaveLength(0)
    expect(losses[0].reason).toBe('stairs-under-the-street')
  })

  it('stays inside the furniture kind: no new layer, switch or token', () => {
    const f = parse(node(0, 0, { ...ENTRANCE, name: 'Main street' }))
    expect(f[0]).toMatchObject({ kind: 'furniture', name: 'Main street', label: 'Metro entrance' })
    expect(countByKind(f).furniture).toBe(1)
  })
})

describe('entrance placement', () => {
  it('runs along the mapped stairs before anything else', () => {
    const f = parse(node(0, 0, ENTRANCE), way([[0, 0], [0, -6]], { highway: 'steps', incline: 'down' }),
      way([[-20, 1], [20, 1]], { highway: 'footway' }))
    const [p] = plan(f)
    expect(p).toMatchObject({ kind: 'stairs', orientation: 'steps', shiftM: 0 })
    expect(bearing(p)).toBeCloseTo(180, 0)
    expect(p.estimated).toEqual(['width', 'depth', 'type'])
  })

  it('without stairs, lies parallel to the sidewalk, then the road, then the wall', () => {
    const along = (p: EntrancePlan) => Math.abs(Math.sin(p.yaw))
    const walk = way([[-20, 2], [20, 2]], { highway: 'footway' })
    const road = way([[14, -30], [14, 30]], { highway: 'residential' })
    expect(plan(parse(node(0, 0, ENTRANCE), walk, road))[0]).toMatchObject({ kind: 'stairs', orientation: 'sidewalk' })
    expect(along(plan(parse(node(0, 0, ENTRANCE), walk, road))[0])).toBeCloseTo(0, 3)
    const byRoad = plan(parse(node(0, 0, ENTRANCE), road))[0]
    expect(byRoad.orientation).toBe('road')
    expect(along(byRoad)).toBeCloseTo(1, 3)
    const byWall = plan(parse(node(0, 0, ENTRANCE), box(4, -10, 14, 10)))[0]
    expect(byWall.orientation).toBe('building')
    expect(byWall.estimated).toContain('orientation')
    // Nothing to go by: the sign says what is mapped, no hole says more.
    expect(plan(parse(node(0, 0, ENTRANCE)))[0].kind).toBe('sign')
  })

  it('moves off a carriageway, and draws only the sign when there is no room', () => {
    const road = way([[-40, 0], [40, 0]], { highway: 'residential' }) // 6.5 m wide
    const stairs = (y: number) => way([[0, y], [6, y]], { highway: 'steps', incline: 'down' })
    const p = plan(parse(node(0, 3, ENTRANCE), stairs(3), road))[0]
    expect(p.kind).toBe('stairs')
    expect(p.shiftM).toBeGreaterThan(0)
    expect(p.shiftM).toBeLessThanOrEqual(MAX_SHIFT_M)
    expect(segToRect(local(ll(-40, 0)), local(ll(40, 0)), rect(p))).toBeGreaterThanOrEqual(3.25)
    const wide = way([[-40, 0], [40, 0]], { highway: 'primary', width: '30' })
    expect(plan(parse(node(0, 8, ENTRANCE), stairs(8), wide)).filter((q) => q.kind === 'stairs')).toHaveLength(0)
  })

  it('an entrance in a building gets a doorway on the facade, looking out', () => {
    const p = plan(parse(node(0, 0, ENTRANCE), box(-12, -1.5, 12, 20)))[0]
    expect(p.kind).toBe('facade')
    expect(p.y).toBeCloseTo(-1.5, 1)
    expect(Math.sin(p.yaw)).toBeCloseTo(-1, 3)
    // In the middle of a mall there is no street to see it from.
    expect(plan(parse(node(0, 0, ENTRANCE), box(-60, -60, 60, 60)))).toHaveLength(0)
  })

  it('makes a mapped lift a cabin whose door looks at the path', () => {
    const p = plan(parse(node(0, 0, { ...ENTRANCE, highway: 'elevator' }), way([[-20, 4], [20, 4]], { highway: 'footway' })))[0]
    expect(p.kind).toBe('lift')
    expect(Math.sin(p.yaw)).toBeCloseTo(1, 3)
  })

  it('takes its shape from the railing mapped round it, and draws that railing once', () => {
    const els = [
      node(0, 0, ENTRANCE), way([[0, 0], [7, 0]], { highway: 'steps', incline: 'down' }),
      node(0, 1.6, ENTRANCE), way([[0, 1.6], [7, 1.6]], { highway: 'steps', incline: 'down', conveying: 'yes' }),
      way([[-0.4, 2.8], [8, 2.8], [8, -1.2], [-0.4, -1.2]], { barrier: 'fence' }),
      way([[-30, -9], [30, -9]], { barrier: 'fence' }),
    ]
    const features = parse(...els)
    expect(features.filter((f) => f.kind === 'barrier')).toHaveLength(1)
    const plans = plan(features)
    expect(plans).toHaveLength(1)
    expect(plans[0].widthM).toBeCloseTo(3.8, 1)
    expect(plans[0].lengthM).toBeCloseTo(8.4, 1)
    expect(plans[0].y).toBeCloseTo(0.8, 1)
    expect(plans[0].estimated).toEqual(['depth'])
  })

  it('never lays two openings over each other', () => {
    const els: unknown[] = []
    for (let k = 0; k < 4; k++) {
      els.push(node(k * 1.2, 0, ENTRANCE), way([[k * 1.2, 0], [k * 1.2, 6]], { highway: 'steps', incline: 'down' }))
    }
    const plans = plan(parse(...els)).filter((p) => p.kind === 'stairs')
    expect(plans.length).toBeGreaterThan(1)
    for (const a of plans) for (const b of plans) {
      if (a === b) continue
      const c = footprintCorners(rect(a))
      for (let i = 0; i < 4; i++) expect(segToRect(c[i], c[(i + 1) % 4], rect(b))).toBeGreaterThan(0)
    }
  })
})

describe("real data: Plaça d'Espanya, Barcelona", () => {
  const features = parseOsmFeatures(espanya)
  const plans = plan(features)
  const of = (n: string) => plans.find((p) => p.id.startsWith(n))!

  it('opens the pavement at every mapped stair, clear of traffic, buildings and trees', () => {
    expect(plans).toHaveLength(3)
    expect(of('n312682353')).toMatchObject({ kind: 'stairs', orientation: 'steps', metro: true, shiftM: 0 })
    // Its railing is mapped: 3.7 m across, 7.8 m long.
    expect(of('n312682353').widthM).toBeCloseTo(3.5, 1)
    expect(of('n312682353').lengthM).toBeCloseTo(7.8, 1)
    expect(bearing(of('n312682353'))).toBeCloseTo(91, -1)
    expect(of('n312682352')).toMatchObject({ kind: 'stairs', orientation: 'steps' })
    expect(of('n13172070452').kind).toBe('lift')
    for (const p of plans) {
      if (p.kind !== 'stairs' && p.kind !== 'lift') continue
      expect(p.shiftM).toBeLessThanOrEqual(MAX_SHIFT_M)
      for (const f of features) {
        if (f.kind === 'tree') expect(segToRect(local(f.point!), local(f.point!), rect(p))).toBeGreaterThan(0.3)
        if (!f.ring || f.style.crossing || f.vertical?.structure === 'tunnel') continue
        const pts = f.ring.map(local)
        const gap = f.kind === 'building' ? 0 : f.kind === 'road' && f.style.roadClass === 'vehicular' ? f.widthM! / 2 : -1
        if (gap < 0) continue
        for (let i = 1; i < pts.length; i++) expect(segToRect(pts[i - 1], pts[i], rect(p))).toBeGreaterThan(gap)
      }
    }
  })

  it('is the same answer whatever order the ways arrive in', () => {
    const again = plan(parseOsmFeatures({ elements: [...espanya.elements].reverse() }))
    const round = (list: EntrancePlan[]) => list.map((p) => `${p.id} ${p.kind} ${p.x.toFixed(2)} ${p.y.toFixed(2)}`).sort()
    expect(round(again)).toEqual(round(plans))
  })
})

describe('real data: ways down that the first reading got wrong', () => {
  const read = (crop: { elements: unknown[] }) => resolveStreetAccess(crop.elements)

  it('Paris: stairs down to an entrance node ARE the entrance, in the railing round them', () => {
    // Avenue Montaigne: 19 steps, `incline=down` towards the node, no corridor
    // mapped. The node alone gave a second, invented hole half in the avenue.
    const crop = waysDown.parisRailed
    const at = read(crop).nodes.get(831956624)!
    expect(at).toMatchObject({ kind: 'metro', evidence: 'steps', railed: true, stepCount: 19 })
    expect(read(crop).buried.has(69486118)).toBe(true)
    const here = plan(parseOsmFeatures(crop))
    expect(here.filter((p) => p.kind === 'stairs')).toHaveLength(1)
    expect(here[0]).toMatchObject({ shiftM: 0, steps: 19, estimated: [] })
    // Two entrances side by side, their stairs running from the same sidewalk.
    const pair = read(waysDown.parisPair)
    for (const [node, flight] of [[832027886, 69488507], [832027890, 69488509]]) {
      expect(pair.nodes.get(node)!.evidence).toBe('steps')
      expect(pair.buried.has(flight)).toBe(true)
    }
  })

  it('Barcelona: the flight after the landing is not a second hole, nor the escalator beside it', () => {
    const { nodes, passages, buried } = read(waysDown.landing)
    expect(nodes.get(1238021396)).toMatchObject({ kind: 'metro', stepCount: 23, evidence: 'steps' })
    expect(passages.size).toBe(0)
    // Second flight, the escalator from the landing, and the landing itself.
    for (const id of [866378031, 1573163463, 1573163464]) expect(buried.has(id)).toBe(true)
    expect(plan(parseOsmFeatures(waysDown.landing)).filter((p) => p.kind === 'stairs')).toHaveLength(1)
  })

  it('Tokyo: an escalator between two upper floors does not open the pavement', () => {
    expect(read(waysDown.deck).passages.size).toBe(0)
  })

  it('invents no lift from `wheelchair=yes`: the sign says what the node says', () => {
    const f = parse(node(0, 0, { ...ENTRANCE, wheelchair: 'yes' }), way([[-20, 2], [20, 2]], { highway: 'footway' }))
    expect(plan(f).map((p) => p.kind)).toEqual(['sign'])
  })
})
