import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { parseOsmFeatures, type OsmFeature } from './osm-features'
import { latLonToNormalized, metresToNormalized } from './geo-math'
import { buildRoadNetwork, type RoadNetwork } from './road-network'
import { islandSurfaces, ringAreaM2, streetSurfaceSteps, stripRings, softenBends, smoothTeeth, triangulateSurface, EDGING, type P2, type StreetSurfaces, type SurfaceFloor } from './street-surface'
import { pavementRings } from './street-pavement'
import { buildFootprintIndex } from './road-clearance'
import { KERB_HEIGHT_M, DROPPED_KERB_M, crossingGrid, kerbRuns, type CrossingAxis } from './street-kerbs'
import { drapeSteps } from './ground-drape'
import { dropWhere, findGores, laneBeside, laneDropTapers, type GoreArm } from './gore-areas'
import { crossingPlacer, joinCrossings } from './crossing-nodes'
import { paintPlan, type HoldPoint, type PlanSpan } from './paint-plan'
import { paintRoad, type PaintQuad } from './road-paint'
import { runToEnd } from './steps'
import sites from './__fixtures__/city/streets.json'

type Site = Exclude<keyof typeof sites, '_note'>

interface Street {
  features: OsmFeature[]
  net: RoadNetwork
  surfaces: StreetSurfaces
  spans: PlanSpan[]
  crossings: CrossingAxis[]
  holds: HoldPoint[]
}

const made = new Map<Site, Street>()
/** A real corner of a city, taken as far as its surfaces: metres from the site. */
function street(site: Site): Street {
  const hit = made.get(site)
  if (hit) return hit
  const { lat, lon, elements } = sites[site]
  const features = parseOsmFeatures({ elements } as Parameters<typeof parseOsmFeatures>[0])
  const o = latLonToNormalized(lat, lon), mToN = metresToNormalized(lat)
  const local = (p: { lat: number; lon: number }): P2 => {
    const n = latLonToNormalized(p.lat, p.lon)
    return { x: (n.nx - o.nx) / mToN, y: (n.ny - o.ny) / mToN }
  }
  const roads = features.filter((f) => f.ring && f.style.roadClass === 'vehicular' && !f.style.crossing && f.vertical?.structure !== 'tunnel')
  const net = buildRoadNetwork(roads.map((f) => ({
    id: f.id, points: f.ring!.map((p) => { const q = local(p); return new THREE.Vector2(q.x, q.y) }),
    smooth: true, halfWidth: f.widthM! / 2, tone: [0.4, 0.4, 0.4] as [number, number, number], lanes: f.style.lanes, oneway: f.style.oneway,
    roundabout: f.style.roundabout,
  })), { mToN: 1 })
  const styleOf = new Map(roads.map((f) => [f.id, f.style]))
  const kerbs = buildFootprintIndex(net.spans.flatMap((s) => stripRings(s.centre, s.halfWidths)), 50)
  const side = (half: number) => ({ from: half, width: 3, reach: 8 })
  const surfaces = runToEnd(streetSurfaceSteps({
    spans: net.spans.map((s) => ({ centre: s.centre, halfWidths: s.halfWidths, ring: styleOf.get(s.sourceId)?.roundabout, key: '' })),
    caps: net.caps, walks: [], soft: [],
    pavement: net.spans.flatMap((s) => pavementRings(s.centre, side(Math.max(...s.halfWidths)), side(Math.max(...s.halfWidths)), buildFootprintIndex([], 50), kerbs)
      .map((ring) => ({ ring, firm: true }))),
  }))
  const spans: PlanSpan[] = net.spans.map((s) => {
    const st = styleOf.get(s.sourceId)!
    return {
      id: s.id, sourceId: s.sourceId, centre: s.centre, halfWidths: s.halfWidths, trimStart: s.trimStart, trimEnd: s.trimEnd,
      highway: st.highway ?? '', link: !!st.link, roundabout: !!st.roundabout, level: '',
    }
  })
  const crossings: CrossingAxis[] = features.filter((f) => f.style.crossing && f.ring).flatMap((f) => {
    const l = f.ring!.map(local)
    return l.slice(1).map((b, i) => ({ a: l[i], b, half: f.widthM! / 2 }))
  })
  const holds = features.filter((f) => f.kind === 'signal' && f.point && !f.style.pedestrianSignal)
    .map((f): HoldPoint => ({ at: local(f.point!), hold: 'stop', direction: f.style.signalDirection }))
  const out = { features, net, surfaces, spans, crossings, holds }
  made.set(site, out)
  return out
}

const triangles = (s: StreetSurfaces['pavement']): P2[][] => s.flatMap((p) => {
  const t = triangulateSurface(p)!
  return t.faces.map((f) => f.map((i) => t.points[i]))
})
const area = (t: P2[]): number => ((t[1].x - t[0].x) * (t[2].y - t[0].y) - (t[1].y - t[0].y) * (t[2].x - t[0].x)) / 2
/** How many triangles hold this point, clear of their edges. */
const covers = (tris: P2[][], p: P2, slack: number): number => tris.filter((t) => t.every((a, i) => {
  const b = t[(i + 1) % 3], l = Math.hypot(b.x - a.x, b.y - a.y) || 1
  return ((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)) / l > slack
})).length

/** On what a ring goes round, and beside no road but the one that ends at the ring. */
const onIsland = (site: Site, p: P2): boolean => islandSurfaces(street(site).surfaces.kerbs.map((k) => ({ ...k, kerbed: [...k.kerbed] })), [])
  .some((i) => i.outer.reduce((c, a, k) => {
    const b = i.outer[(k + 1) % i.outer.length]
    return (a.y > p.y) !== (b.y > p.y) && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x ? !c : c
  }, false))

const SITES: Site[] = ['hairpins', 'dualCarriageway', 'splitRoundabout', 'smallRoundabout', 'gore']

describe('the carriageway of a real junction is one surface', () => {
  for (const site of SITES) {
    it(`${site}: no hole, no overlap, nothing upside down`, () => {
      const { net, surfaces } = street(site)
      const tris = triangles(surfaces.carriageway.flatMap((c) => c.polygons))
      expect(tris.length).toBeGreaterThan(0)
      for (const t of tris) expect(area(t)).toBeGreaterThan(0)

      let seed = 7
      const rnd = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647
      for (let n = 0; n < 1500; n++) {
        const s = net.spans[Math.floor(rnd() * net.spans.length)], i = Math.floor(rnd() * (s.centre.length - 1))
        const a = s.centre[i], b = s.centre[i + 1], t = rnd(), side = (rnd() * 2 - 1) * 0.95
        const l = a.distanceTo(b)
        if (l < 0.5) continue
        const h = (s.halfWidths[i] + (s.halfWidths[i + 1] - s.halfWidths[i]) * t) * side
        const p = { x: a.x + (b.x - a.x) * t - ((b.y - a.y) / l) * h, y: a.y + (b.y - a.y) * t + ((b.x - a.x) / l) * h }
        // A road ends on a ring's centreline; its end does not bite the island.
        if (!surfaces.onCarriageway(p.x, p.y) && onIsland(site, p)) continue
        // Everywhere a mapped road runs there is asphalt, and only once.
        expect(covers(tris, p, -2e-3)).toBeGreaterThanOrEqual(1)
        expect(covers(tris, p, 2e-3)).toBeLessThanOrEqual(1)
        expect(surfaces.onCarriageway(p.x, p.y)).toBe(true)
      }
    })

    it(`${site}: the pavement never lies on the asphalt`, () => {
      const { surfaces } = street(site)
      const pave = triangles(surfaces.pavement)
      expect(pave.length).toBeGreaterThan(0)
      for (const t of pave) {
        expect(area(t)).toBeGreaterThan(0)
        // Two clippings of one line may leave a hair between them.
        if (area(t) < 0.1) continue
        const c = { x: (t[0].x + t[1].x + t[2].x) / 3, y: (t[0].y + t[1].y + t[2].y) / 3 }
        expect(surfaces.onCarriageway(c.x, c.y)).toBe(false)
      }
    })
  }

  it('finds the island of a roundabout drawn in many pieces', () => {
    const { surfaces } = street('splitRoundabout')
    const kerbs = surfaces.kerbs.map((k) => ({ ...k, kerbed: [...k.kerbed] }))
    const islands = islandSurfaces(kerbs, []).map((p) => ringAreaM2(p.outer)).sort((a, b) => b - a)
    expect(islands[0]).toBeGreaterThan(3000)
  })

  it('keeps the island whole where wide roads end at its ring, and no crumb of kerb in the road', () => {
    const { net, surfaces, spans } = street('splitRoundabout')
    const ring = spans.filter((s) => s.roundabout)
    const ringEdge = (p: P2): number => Math.min(...ring.flatMap((s) => s.centre.slice(1).map((b, i) => {
      const a = s.centre[i], dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy || 1
      const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2))
      return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t) - (s.halfWidths[i] + (s.halfWidths[i + 1] - s.halfWidths[i]) * t)
    })))
    expect(net.spans.length).toBeGreaterThan(ring.length)
    const holes = surfaces.kerbs.filter((k) => k.closed && ringAreaM2(k.points) < 0)
    const island = holes.reduce((a, b) => (ringAreaM2(a.points) < ringAreaM2(b.points) ? a : b))
    for (const p of island.points) expect(ringEdge(p)).toBeLessThan(0.7)
    for (const h of holes) expect(-ringAreaM2(h.points)).toBeGreaterThan(11.9)
  })

  it('has a bend for every bend, and no spike: the outline stays near its street', () => {
    const { net, surfaces } = street('hairpins')
    const near = (p: P2): number => Math.min(...net.spans.flatMap((s) => s.centre.slice(1).map((b, i) => {
      const a = s.centre[i], dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy || 1
      const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2))
      return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t) - Math.max(s.halfWidths[i], s.halfWidths[i + 1])
    })))
    for (const k of surfaces.kerbs) for (const p of k.points) expect(near(p)).toBeLessThan(6)
  })
})

describe('kerbs along a real junction', () => {
  it('come down at the crossings, gradually, and nowhere else', () => {
    const { surfaces, crossings } = street('dualCarriageway')
    expect(crossings.length).toBeGreaterThan(0)
    const runs = surfaces.kerbs.flatMap((k) => kerbRuns(k, crossingGrid(crossings)))
    let low = 0
    for (const r of runs) {
      for (let i = 0; i < r.edge.length; i++) {
        expect(r.height[i]).toBeGreaterThanOrEqual(DROPPED_KERB_M - 1e-9)
        expect(r.height[i]).toBeLessThanOrEqual(KERB_HEIGHT_M + 1e-9)
        if (r.height[i] > DROPPED_KERB_M + 1e-6) continue
        low++
        const d = Math.min(...crossings.map((c) => {
          const dx = c.b.x - c.a.x, dy = c.b.y - c.a.y, t = Math.max(0, Math.min(1, ((r.edge[i].x - c.a.x) * dx + (r.edge[i].y - c.a.y) * dy) / (dx * dx + dy * dy)))
          return Math.hypot(r.edge[i].x - c.a.x - dx * t, r.edge[i].y - c.a.y - dy * t) - c.half
        }))
        expect(d).toBeLessThan(3)
      }
      for (let i = 1; i < r.edge.length; i++) {
        const run = Math.hypot(r.edge[i].x - r.edge[i - 1].x, r.edge[i].y - r.edge[i - 1].y)
        expect(Math.abs(r.height[i] - r.height[i - 1])).toBeLessThan(0.15 * run + 0.01)
      }
    }
    expect(low).toBeGreaterThan(0)
  })
})

describe('gores', () => {
  it('stripes the wedge where two slip roads part, off both of them', () => {
    const { net, features } = street('gore')
    const link = new Set(features.filter((f) => f.style.link).map((f) => f.id))
    const roads = net.spans.filter((s) => link.has(s.sourceId)).map((s) => ({ centre: s.centre, halfWidths: s.halfWidths, link: true }))
    const gores = findGores(roads)
    expect(gores.length).toBeGreaterThan(0)
    for (const g of gores) {
      expect(Math.abs(ringAreaM2(g.outline))).toBeGreaterThan(5)
      expect(g.chevrons.length).toBeGreaterThan(0)
    }
  })

  it('leaves a square corner alone', () => {
    const roads = [[0, 30], [30, 0], [-30, 0]].map(([x, y]) => ({ centre: [{ x: 0, y: 0 }, { x, y }], halfWidths: [4, 4], link: true }))
    expect(findGores(roads)).toEqual([])
  })
})

describe('paint on a real junction', () => {
  const painted = (site: Site): { quads: PaintQuad[]; street: Street } => {
    const s = street(site)
    const plan = paintPlan(s.spans, s.holds, s.crossings)
    const styleOf = new Map(s.features.map((f) => [f.id, f.style]))
    const quads = s.spans.flatMap((span) => {
      const st = styleOf.get(span.sourceId)!, ends = plan.ends(span), free = plan.owns(span)
      return ends ? paintRoad({
        centre: span.centre, halfWidths: span.halfWidths, lanes: st.lanes, oneway: !!st.oneway, reverse: !!st.onewayReverse,
        centreLine: !st.oneway, edgeLines: false, ...ends, drivesLeft: false,
      }, (x, y) => free(x, y) && s.surfaces.onCarriageway(x, y)) : []
    })
    return { quads, street: s }
  }
  for (const site of SITES) {
    it(`${site}: stays on the asphalt and off the crossings`, () => {
      const { quads, street: s } = painted(site)
      expect(quads.length).toBeGreaterThan(0)
      for (const { quad } of quads) {
        const c = { x: (quad[0].x + quad[2].x) / 2, y: (quad[0].y + quad[2].y) / 2 }
        const l = Math.hypot(quad[1].x - quad[0].x, quad[1].y - quad[0].y)
        // A long line's middle can fall between two stations; short marks cannot.
        if (l > 3) continue
        expect(s.surfaces.onCarriageway(c.x, c.y)).toBe(true)
      }
    })
  }

  it('puts a crossing mapped as a node square across its road', () => {
    const place = crossingPlacer([{ id: 'r', centre: [{ x: 0, y: 0 }, { x: 40, y: 0 }], halfWidths: [4, 4] }])
    const c = place({ x: 20, y: 0.3 })!
    expect(c.a.x).toBeCloseTo(20)
    expect(c.b.x).toBeCloseTo(20)
    expect(Math.abs(c.a.y - c.b.y)).toBeCloseTo(9.2)
    expect(place({ x: 0.5, y: 0 })).toBeNull()
    expect(place({ x: 20, y: 6 })).toBeNull()
  })
})

describe('a street laid on uneven ground', () => {
  it('follows it within the tolerance, with no crack between its triangles', () => {
    const { surfaces } = street('hairpins')
    const heightM = (x: number, y: number): number => 0.12 * x + 3 * Math.sin(x / 17) * Math.cos(y / 23)
    for (const p of surfaces.carriageway[0].polygons) {
      const t = triangulateSurface(p)!
      const d = runToEnd(drapeSteps(t.points, t.faces, { heightM, toleranceM: 0.05, sample: 2 }))
      const before = t.faces.reduce((s, f) => s + area(f.map((i) => t.points[i])), 0)
      let after = 0, worst = 0
      const edges = new Map<string, number>()
      for (const f of d.faces) {
        const v = f.map((i) => d.points[i])
        expect(area(v)).toBeGreaterThan(0)
        after += area(v)
        const z = f.map((i) => d.heights[i])
        worst = Math.max(worst, Math.abs((z[0] + z[1] + z[2]) / 3 - heightM((v[0].x + v[1].x + v[2].x) / 3, (v[0].y + v[1].y + v[2].y) / 3)))
        for (let i = 0; i < 3; i++) {
          const e = `${f[i]}>${f[(i + 1) % 3]}`
          edges.set(e, (edges.get(e) ?? 0) + 1)
        }
      }
      // Same area, and every edge used once each way: no crack, no overlap.
      expect(after).toBeCloseTo(before, 3)
      for (const n of edges.values()) expect(n).toBe(1)
      expect(worst).toBeLessThan(0.25)
    }
  })
})

describe('what is left between two paved things', () => {
  const box = (x0: number, y0: number, x1: number, y1: number): P2[] => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }]
  const square = (outer: P2[], over: Partial<SurfaceFloor> = {}): SurfaceFloor => ({ outer, holes: [], key: 'slabs', ...over })
  const lay = (extra: Partial<Parameters<typeof streetSurfaceSteps>[0]>): StreetSurfaces => runToEnd(streetSurfaceSteps({
    spans: [{ centre: [{ x: 5, y: 50 }, { x: 95, y: 50 }], halfWidths: [4, 4], key: '' }], caps: [], walks: [], soft: [],
    pavement: [{ ring: box(5, 54, 95, 57), firm: true }], floors: [square(box(5, 60, 95, 80))], ...extra,
  }))
  const paved = (s: StreetSurfaces, p: P2): boolean => covers(triangles(s.pavement), p, 0) > 0

  it('is paved up to the square behind the pavement', () => expect(paved(lay({}), { x: 50, y: 58.5 })).toBe(true))
  it('stays open when it is wide, and when a garden is mapped there', () => {
    expect(paved(lay({ floors: [square(box(5, 64, 95, 80))] }), { x: 50, y: 60 })).toBe(false)
    expect(paved(lay({ soft: [box(5, 57, 95, 60)] }), { x: 50, y: 58.5 })).toBe(false)
  })
  it('ends setts where the asphalt street begins', () => {
    const { carriageway } = lay({ spans: [
      { centre: [{ x: 5, y: 50 }, { x: 95, y: 50 }], halfWidths: [4, 4], key: '' },
      { centre: [{ x: 50, y: 50 }, { x: 50, y: 95 }], halfWidths: [3, 3], key: 'setts', inset: [4, 0] },
    ] })
    const of = (key: string, p: P2): number => covers(triangles(carriageway.find((c) => c.key === key)!.polygons), p, 0)
    expect([of('', { x: 49, y: 52 }), of('setts', { x: 49, y: 52 })]).toEqual([1, 0])
    expect([of('', { x: 49, y: 60 }), of('setts', { x: 49, y: 60 })]).toEqual([0, 1])
  })

  const at = (s: StreetSurfaces, p: P2): string[] => [
    ...s.carriageway.map((c) => ['asphalt', c.polygons] as const), ['pavement', s.pavement] as const,
    ...s.floors.map((c) => [c.key, c.polygons] as const), ...s.borders.filter((c) => c.key !== EDGING).map((c) => [`border ${c.key}`, c.polygons] as const),
  ].filter(([, polygons]) => covers(triangles([...polygons]), p, 0) > 0).map(([k]) => k)

  it('gives a square to one floor: the small set into the large, a course of stone round it', () => {
    const s = lay({ floors: [
      square(box(5, 57, 95, 95), { framed: true }), square(box(40, 70, 60, 80), { key: 'mosaic' }),
    ], pavement: [{ ring: box(5, 54, 95, 62), firm: true }] })
    expect(at(s, { x: 51.3, y: 50.7 })).toEqual(['asphalt'])
    expect(at(s, { x: 30, y: 55.5 })).toEqual(['pavement'])
    expect(at(s, { x: 30, y: 57.4 })).toEqual(['border slabs'])
    expect(at(s, { x: 30, y: 60 })).toEqual(['slabs'])
    expect(at(s, { x: 51.3, y: 74.1 })).toEqual(['mosaic'])
  })
  it('joins two halves of one square that miss each other by a hand', () => {
    const s = lay({ floors: [square(box(5, 57, 50, 90), { framed: true }), square(box(50.3, 57, 95, 90), { framed: true })] })
    expect(at(s, { x: 50.1, y: 75 })).toEqual(['slabs'])
    expect(at(s, { x: 49.7, y: 75 })).toEqual(['slabs'])
  })
  it('puts the kerb round a car park, not between it and its street', () => {
    const s = lay({ pavement: [{ ring: box(5, 54, 95, 62), firm: true }], floors: [square(box(40, 53, 60, 75), { key: 'yard', flat: true })] })
    const kerbAt = (p: P2): boolean => s.kerbs.some((k) => k.kerbed.some((on, i) => {
      const a = k.points[i], b = k.points[(i + 1) % k.points.length], l = Math.hypot(b.x - a.x, b.y - a.y) || 1
      const t = ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / l
      return on && t >= 0 && t <= l && Math.abs((p.x - a.x) * (b.y - a.y) - (p.y - a.y) * (b.x - a.x)) / l < 0.1
    }))
    expect(kerbAt({ x: 50, y: 54 })).toBe(false)
    expect(kerbAt({ x: 20, y: 54 })).toBe(true)
    expect(kerbAt({ x: 40, y: 58 })).toBe(true)
  })
})

describe('the line of the kerb', () => {
  const mm = (pts: number[][]) => pts.map(([x, y]) => ({ X: x * 1000, Y: y * 1000 }))
  const area = (paths: ReturnType<typeof mm>[]) => paths.reduce((n, p) => n + ringAreaM2(p.map((q) => ({ x: q.X / 1000, y: q.Y / 1000 }))), 0)
  const road = [[0, 0], [60, 0], [60, 20], [0, 20]]
  it('has no tooth where two ribbons end beside each other, and keeps its islands', () => {
    // A tooth of pavement 2 m wide and 3 long into the asphalt, a refuge 2 by 5.
    const toothed = mm([[0, 0], [60, 0], [60, 20], [31, 20], [31, 17], [29, 17], [29, 20], [0, 20]])
    const refuge = mm([[10, 9], [10, 11], [15, 11], [15, 9]])
    const out = smoothTeeth([toothed, refuge])
    expect(area(out)).toBeCloseTo(60 * 20 - 10, 0)
    // A median is no tooth, however thin.
    const median = mm([[0, 0], [60, 0], [60, 9], [20, 9], [20, 11], [60, 11], [60, 20], [0, 20]])
    expect(area(smoothTeeth([median]))).toBeCloseTo(60 * 20 - 80, 0)
    expect(smoothTeeth([mm(road)])).toEqual([mm(road)])
  })
  it('draws a bend as a curve and takes the point off an island', () => {
    const bend = softenBends(mm([[0, 0], [20, 0], [40, 6], [40, 40], [0, 40]]))
    expect(bend.length).toBeGreaterThan(8)
    const turn = bend.slice(1, -3).map((_, i) => {
      const [p, q, r] = [bend[i], bend[i + 1], bend[i + 2]]
      return Math.abs(Math.atan2((q.X - p.X) * (r.Y - q.Y) - (q.Y - p.Y) * (r.X - q.X), (q.X - p.X) * (r.X - q.X) + (q.Y - p.Y) * (r.Y - q.Y)))
    })
    expect(Math.min(...turn.filter((t) => t > 0.01 && t < 1.2))).toBeLessThan(0.16)
    expect(Math.max(...bend.map((p) => Math.min(...[[20, 0]].map(([x, y]) => p.X === x * 1000 && p.Y === y * 1000 ? 0 : 1))))).toBe(1)
    const square = mm([[0, 0], [40, 0], [40, 40], [0, 40]])
    expect(softenBends(square)).toHaveLength(4)
    // The other way round it is an island, and an island has no points.
    const island = softenBends(square.slice().reverse())
    expect(island.length).toBeGreaterThan(11)
    expect(-area([island])).toBeGreaterThan(1600 - 6)
  })
})

describe('crossings side by side', () => {
  const c = (y: number, x1 = 12, half = 2) => ({ a: { x: 0, y }, b: { x: x1, y }, half })
  it('are one band where they touch, and two where there is room between them', () => {
    const [one, none] = joinCrossings([c(0), c(4.5)])
    expect(none).toBeNull()
    expect(one!.half).toBeCloseTo(4.25, 6)
    expect(one!.a.y).toBeCloseTo(2.25, 6)
    expect(joinCrossings([c(0), c(7)]).every(Boolean)).toBe(true)
  })
  it('stay apart at a corner', () => {
    expect(joinCrossings([c(0), { a: { x: 12, y: 1 }, b: { x: 12, y: 13 }, half: 2 }]).every(Boolean)).toBe(true)
  })
})

describe('a street that loses lanes', () => {
  const line = (...xy: number[][]) => xy.map(([x, y]) => ({ x, y }))
  const five = { centre: line([-60, 0], [0, 0]), halfWidths: [8, 8] }
  const area = (r: Array<{ x: number; y: number }>): number => Math.abs(r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p.x * q.y - q.x * p.y }, 0) / 2)
  it('narrows over some metres, on both sides, whichever way it was drawn', () => {
    for (const two of [{ centre: line([0, 0], [50, 0]), halfWidths: [4, 4] }, { centre: line([50, 0], [0, 0]), halfWidths: [4, 4] }]) {
      const wedges = laneDropTapers([five, two]).map((w) => w.ring)
      expect(wedges).toHaveLength(2)
      for (const w of wedges) {
        expect(Math.max(...w.map((p) => Math.abs(p.y)))).toBeCloseTo(8, 6)
        expect(Math.max(...w.map((p) => p.x))).toBeCloseTo(14, 6)
        // Half the step's rectangle, and what lies under the street already.
        expect(area(w)).toBeCloseTo(14 * 4 + (14 * 4) / 2, 0)
      }
    }
  })
  it('takes longer where traffic is fast, and is shared out between the street and a deck', () => {
    const long = { centre: line([0, 0], [200, 0]), halfWidths: [4, 4], fast: true }, [w] = laneDropTapers([five, long])
    expect(Math.max(...w.ring.map((p) => p.x))).toBeCloseTo(48, 6)
    const [low] = dropWhere(w, (p) => p.x < 20), [high] = dropWhere(w, (p) => p.x >= 20)
    expect(area(low.ring) + area(high.ring)).toBeCloseTo(area(w.ring), 6)
    expect(Math.max(...low.ring.map((p) => p.x))).toBeCloseTo(Math.min(...high.ring.map((p) => p.x)), 6)
  })
  it('leaves the ground between two branches alone, and corners too', () => {
    const wedges = laneDropTapers([five, { centre: line([0, 0], [40, 12]), halfWidths: [4, 4] }, { centre: line([0, 0], [40, -12]), halfWidths: [4, 4] }]).map((w) => w.ring)
    expect(wedges).toHaveLength(2)
    expect(wedges.every((w) => w.every((p) => p.y >= -0.01) || w.every((p) => p.y <= 0.01))).toBe(true)
    const [other, ...none] = laneDropTapers([five, { centre: line([0, 0], [50, 0]), halfWidths: [4, 4] }, { centre: line([0, 0], [0, 40]), halfWidths: [3, 3] }])
    expect(none).toEqual([])
    expect(Math.min(...other.ring.map((p) => p.y))).toBeCloseTo(-8, 6)
    expect(laneDropTapers([five, { centre: line([0, 0], [50, 0]), halfWidths: [7.8, 7.8] }])).toEqual([])
  })
})

describe('the lane a slip road joins by', () => {
  const arm = (...p: Array<[number, number]>): GoreArm => ({ line: p.map(([x, y]) => ({ x, y })), halfWidths: p.map(() => 4) })
  it('keeps the outer edge past the node, and narrows to nothing', () => {
    const lane = laneBeside(arm([0, 0], [40, 5], [120, 25]), arm([0, 0], [120, 0]), arm([0, 0], [-200, 0]))!
    const edge = lane.ring.slice(lane.on.length)
    // From the slip's edge on its side, twelve metres off, back to the road's four.
    expect(Math.max(...edge.map((p) => p.y))).toBeGreaterThan(11)
    expect(edge[0].y).toBeCloseTo(4, 1)
    expect(edge[0].x).toBeLessThan(-15)
    for (let i = 1; i < edge.length; i++) expect(Math.abs(edge[i].y - edge[i - 1].y) / Math.hypot(edge[i].x - edge[i - 1].x, edge[i].y - edge[i - 1].y)).toBeLessThan(0.25)
  })
  it('is not made where the road goes on as wide as both', () => {
    expect(laneBeside(arm([0, 0], [40, 5], [120, 25]), arm([0, 0], [120, 0]), { ...arm([0, 0], [-200, 0]), halfWidths: [12, 12] })).toBeNull()
  })
})

describe('triangles of a border that runs back along itself', () => {
  it('stay inside the polygon', () => {
    // Real: a pavement strip that narrows to a millimetre and crosses itself there.
    const outer = [[246.847, -448.501], [235.063, -457.319], [221.614, -467.382], [204.96, -479.838], [204.627, -479.393], [206.738, -482.214], [247.294, -449.376], [247.363, -449.461], [246.684, -448.623]].map(([x, y]) => ({ x, y }))
    const t = triangulateSurface({ outer, holes: [] })!
    const total = t.faces.reduce((n, [i, j, k]) => n + Math.abs(ringAreaM2([t.points[i], t.points[j], t.points[k]])), 0)
    expect(total).toBeCloseTo(Math.abs(ringAreaM2(outer)), 0)
  })
})
