import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { parseOsmFeatures, type OsmFeature } from './osm-features'
import { latLonToNormalized, metresToNormalized } from './geo-math'
import { buildRoadNetwork, type RoadNetwork } from './road-network'
import { islandSurfaces, ringAreaM2, streetSurfaceSteps, stripRings, triangulateSurface, type P2, type StreetSurfaces } from './street-surface'
import { pavementRings } from './street-pavement'
import { buildFootprintIndex } from './road-clearance'
import { KERB_HEIGHT_M, DROPPED_KERB_M, crossingGrid, kerbRuns, type CrossingAxis } from './street-kerbs'
import { drapeSteps } from './ground-drape'
import { findGores } from './gore-areas'
import { crossingPlacer } from './crossing-nodes'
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
  const lay = (extra: Partial<Parameters<typeof streetSurfaceSteps>[0]>): StreetSurfaces => runToEnd(streetSurfaceSteps({
    spans: [{ centre: [{ x: 5, y: 50 }, { x: 95, y: 50 }], halfWidths: [4, 4], key: '' }], caps: [], walks: [], soft: [],
    pavement: [{ ring: box(5, 54, 95, 57), firm: true }], floors: [box(5, 60, 95, 80)], ...extra,
  }))
  const paved = (s: StreetSurfaces, p: P2): boolean => covers(triangles(s.pavement), p, 0) > 0

  it('is paved up to the square behind the pavement', () => expect(paved(lay({}), { x: 50, y: 58.5 })).toBe(true))
  it('stays open when it is wide, and when a garden is mapped there', () => {
    expect(paved(lay({ floors: [box(5, 64, 95, 80)] }), { x: 50, y: 60 })).toBe(false)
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
})
