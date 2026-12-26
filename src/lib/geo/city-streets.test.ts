import { describe, expect, it } from 'vitest'
import eixample from './__fixtures__/city/tiles-eixample.json'
import trinitat from './__fixtures__/city/tiles-trinitat.json'
import zurich from './__fixtures__/city/tiles-zurich.json'
import tokyo from './__fixtures__/city/tiles-tokyo.json'
import paris from './__fixtures__/city/tiles-paris.json'
import { builtUp, cutLine, decodeStreets, flatStreets, junctionNodes, lengthM, nearSegment, outOfStreets, ownPieces, type Box, type OwnedWay, type Poly, type StreetLine, type TileStreets, type VTLayer } from './city-streets'
import { deckGroups, deckSampler, solveHeights, splitRaised, RAISED_M } from './city-decks'
import { buildStreetMesh, followSurface, triangulatePoly, type StreetMeshData } from './city-streets-mesh'
import { cellGroundZ, streetFrame } from './city-streets-frame'
import { roadWidth } from './osm-features'
import { latLonToNormalized } from './geo-math'
import type { Pt } from './city-cells'

interface Fixture { extent: number; window: number[]; features: Array<{ t: number; p: Record<string, unknown>; g: number[][] }> }

const layerOf = (f: Fixture): VTLayer => ({
  length: f.features.length, extent: f.extent,
  feature: (i) => ({
    type: f.features[i].t, properties: f.features[i].p,
    loadGeometry: () => f.features[i].g.map((r) => Array.from({ length: r.length / 2 }, (_, k) => ({ x: r[k * 2], y: r[k * 2 + 1] }))),
  }),
})
const SITES = {
  eixample: { f: eixample as Fixture, tile: { z: 14, x: 8290, y: 6119 }, lat: 41.39, urban: true },
  trinitat: { f: trinitat as Fixture, tile: { z: 14, x: 8291, y: 6115 }, lat: 41.45, urban: true },
  zurich: { f: zurich as Fixture, tile: { z: 14, x: 8579, y: 5736 }, lat: 47.38, urban: true },
  paris: { f: paris as Fixture, tile: { z: 14, x: 8297, y: 5636 }, lat: 48.86, urban: true },
  tokyo: { f: tokyo as Fixture, tile: { z: 14, x: 14550, y: 6452 }, lat: 35.66, urban: false },
}
type Site = keyof typeof SITES
/** Zürich is one corner, for the tram that shares a street; Paris, one bridge with its outline mapped. */
const WHOLE: Site[] = ['eixample', 'trinitat', 'tokyo']
const decode = (s: Site): TileStreets => decodeStreets(layerOf(SITES[s].f), s, () => SITES[s].urban)
/** Around the window's own centre, for every box of it: one frame to compare in. */
const frameOf = (s: Site) => {
  const [x0, y0, x1, y1] = SITES[s].f.window
  return streetFrame(SITES[s].tile, SITES[s].f.extent, { x: (x0 + x1) / 2, y: (y0 + y1) / 2 }, SITES[s].lat, null)
}
const quarter = (s: Site): Box => { const [x0, y0, x1, y1] = SITES[s].f.window; return { x0, y0, x1, y1 } }
const mesh = (s: Site, box = quarter(s), owned: OwnedWay[] = [], boxes: Box[] = []): StreetMeshData =>
  buildStreetMesh(decode(s), frameOf(s), { detail: 'full', quarter: box, boxes, owned })!

const area = (r: readonly Pt[]): number => Math.abs(r.reduce((a, p, i) => { const q = r[(i + 1) % r.length]; return a + p.x * q.y - q.x * p.y }, 0) / 2)
const polyArea = (p: Poly): number => area(p.outer) - p.holes.reduce((a, h) => a + area(h), 0)
const tri = (m: StreetMeshData, i: number): Pt[] => [0, 1, 2].map((k) => ({ x: m.position[m.index[i + k] * 3], y: m.position[m.index[i + k] * 3 + 1] }))

/** Everything the site draws on the ground, as its polygons. */
function surfacesOf(s: Site) {
  const t = decode(s), f = frameOf(s), q = quarter(s)
  const lines = t.lines.map((line) => ({ line, pts: line.pts.map(f.toM) }))
  const a = f.toM({ x: q.x0, y: q.y1 }), b = f.toM({ x: q.x1, y: q.y0 })
  const square = { x0: a.x, y0: a.y, x1: b.x, y1: b.y }
  const { flat, decks } = splitRaised(lines.map((l) => ({ ...l, at: 0 })), solveHeights(lines, () => 0, square, []))
  const areas = t.areas.map((r) => ({ ...r, outer: r.outer.map(f.toM), holes: r.holes.map((h) => h.map(f.toM)) }))
  return { lines, square, decks, ...flatStreets(flat, areas, square, [], 'full', junctionNodes(lines)) }
}

const straight = (from: number, to: number): { line: StreetLine; pts: Pt[] } => {
  const line = decode('eixample').lines.find((l) => l.rank === 16)!
  return { line, pts: [{ x: from, y: 0 }, { x: to, y: 0 }] }
}

describe('city-streets: surfaces', () => {
  it.each(WHOLE)('%s: no overlap, no hole and no inverted triangle inside a tone', (s) => {
    const { surfaces } = surfacesOf(s)
    expect(surfaces.length).toBeGreaterThan(2)
    for (const surface of surfaces) for (const poly of surface.polys) {
      const { pts, faces } = triangulatePoly(poly)
      let sum = 0
      for (const [a, b, c] of faces) {
        const twice = (pts[b].x - pts[a].x) * (pts[c].y - pts[a].y) - (pts[b].y - pts[a].y) * (pts[c].x - pts[a].x)
        expect(twice).toBeGreaterThanOrEqual(0)
        sum += twice / 2
      }
      expect(Math.abs(sum - polyArea(poly))).toBeLessThan(0.05 + polyArea(poly) * 1e-3)
    }
  })

  const inside = (p: Pt, r: readonly Pt[]): boolean => {
    let c = false
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i].y > p.y) !== (r[j].y > p.y) && p.x < ((r[j].x - r[i].x) * (p.y - r[i].y)) / (r[j].y - r[i].y) + r[i].x) c = !c
    return c
  }
  it.each(WHOLE)('%s: streets of a class that meet are one surface there', (s) => {
    const { surfaces, lines, square, decks } = surfacesOf(s)
    const onDeck = new Set(decks.map((d) => d.line.id))
    const at = new Map<string, { p: Pt; n: number; tone: string }>()
    for (const { line, pts } of lines) if (line.cls === 'vehicular' && !onDeck.has(line.id)) for (const p of pts) {
      const k = `${p.x},${p.y},${line.rank}`, e = at.get(k) ?? { p, n: 0, tone: line.tone.join() }
      e.n++; at.set(k, e)
    }
    const shared = [...at.values()].filter((e) => e.n > 1 && e.p.x > square.x0 && e.p.x < square.x1 && e.p.y > square.y0 && e.p.y < square.y1)
    expect(shared.length).toBeGreaterThan(3)
    for (const e of shared) {
      const polys = surfaces.filter((x) => x.tone.join() === e.tone).flatMap((x) => x.polys)
      expect(polys.filter((q) => inside(e.p, q.outer) && !q.holes.some((h) => inside(e.p, h)))).toHaveLength(1)
    }
  })

  it('does not draw tunnels', () => {
    const tunnels = (trinitat as Fixture).features.filter((f) => f.p.brunnel === 'tunnel')
    expect(tunnels.length).toBeGreaterThan(0)
    const only: Fixture = { ...(trinitat as Fixture), features: tunnels }
    expect(decodeStreets(layerOf(only), 't', () => true).lines).toEqual([])
  })

  it('takes the district widths, and draws the main roads alone for a small device', () => {
    const t = decode('eixample')
    const primary = t.lines.find((l) => l.rank === 16)!
    expect(primary.halfM * 2).toBe(roadWidth({ highway: 'primary' }))
    const full = mesh('eixample')
    const majors = buildStreetMesh(t, frameOf('eixample'), { detail: 'majors', quarter: quarter('eixample'), boxes: [], owned: [] })!
    expect(majors.triangles).toBeLessThan(full.triangles / 5)
    expect(majors.flat).toBe(majors.index.length)
    expect(buildStreetMesh(t, frameOf('eixample'), { detail: 'none', quarter: quarter('eixample'), boxes: [], owned: [] })).toBeNull()
  })
})

describe('city-streets: borders', () => {
  /** Stretches of a mesh's ground that end on the line x = at, merged. */
  const onLine = (m: StreetMeshData, at: number): Array<[number, number]> => {
    const spans: Array<[number, number]> = []
    for (let i = 0; i < m.flat; i += 3) {
      const t = tri(m, i)
      for (const [p, q] of [[t[0], t[1]], [t[1], t[2]], [t[2], t[0]]]) {
        if (Math.abs(p.x - at) < 0.011 && Math.abs(q.x - at) < 0.011 && Math.abs(p.y - q.y) > 0.02) spans.push([Math.min(p.y, q.y), Math.max(p.y, q.y)])
      }
    }
    spans.sort((a, b) => a[0] - b[0])
    const out: Array<[number, number]> = []
    for (const s of spans) { const last = out[out.length - 1]; if (last && s[0] <= last[1] + 0.03) last[1] = Math.max(last[1], s[1]); else out.push([...s]) }
    return out
  }

  it.each(WHOLE)('%s: two cells meet along their border with nothing missing', (s) => {
    const q = quarter(s), midX = (q.x0 + q.x1) / 2
    const west = mesh(s, { ...q, x1: midX }), east = mesh(s, { ...q, x0: midX })
    const a = onLine(west, 0), b = onLine(east, 0)
    expect(a.length).toBeGreaterThan(1)
    expect(b.length).toBe(a.length)
    a.forEach((span, i) => { expect(Math.abs(span[0] - b[i][0])).toBeLessThan(0.05); expect(Math.abs(span[1] - b[i][1])).toBeLessThan(0.05) })
  })

  it('leaves the district its box, and its ways past it, and goes on where they stop', () => {
    const { line, pts } = straight(-100, 100)
    const box = { x0: -200, y0: -200, x1: 0, y1: 200 }
    const [alone] = ownPieces(line, pts, [box], [])
    expect(alone.pts[0].x).toBeCloseTo(0, 1)
    const way: OwnedWay = { kind: 'carriageway', pts: [{ x: -50, y: 0.4 }, { x: 40, y: 0.4 }], halfM: 8, aboveM: [0, 0] }
    const [rest, ...more] = ownPieces(line, pts, [box], [way])
    expect(more).toEqual([])
    expect(rest.pts[0].x).toBeCloseTo(40, 0)
    expect(rest.joinA).toBe(8)
    expect(rest.joinB).toBeUndefined()
  })

  it('keeps the street a district tram runs in', () => {
    const f = frameOf('zurich')
    const trams = zurich.osmTrams.map((w): OwnedWay => ({
      kind: 'rail', halfM: 1.3, aboveM: [0, 0],
      pts: w.map(([lat, lon]) => { const n = latLonToNormalized(lat, lon); return { x: (n.nx - f.origin.x) / f.mToN, y: (n.ny - f.origin.y) / f.mToN } }),
    }))
    const lines = decode('zurich').lines.map((line) => ({ line, pts: line.pts.map(f.toM) }))
    const left = (rail: boolean, owned: OwnedWay[]): number => lines.filter((l) => (l.line.kind === 'rail') === rail && (rail || l.line.cls === 'vehicular'))
      .flatMap((l) => ownPieces(l.line, l.pts, [], owned)).reduce((s, p) => s + lengthM(p.pts), 0)
    expect(left(false, [])).toBeGreaterThan(300)
    expect(left(false, trams)).toBeCloseTo(left(false, []), 3)
    expect(left(true, trams)).toBeLessThan(left(true, []) / 2)
  })

  it('a tram in a street has no bed of its own', () => {
    const f = frameOf('zurich'), all = decode('zurich').lines.map((line) => ({ line, pts: line.pts.map(f.toM), at: 0 }))
    const beds = (p: typeof all): number => p.filter((x) => x.line.tram).reduce((s, x) => s + lengthM(x.pts), 0)
    expect(beds(all)).toBeGreaterThan(300)
    expect(beds(outOfStreets(all) as typeof all)).toBeLessThan(beds(all) * 0.75)
    expect(beds(outOfStreets(all.filter((x) => x.line.kind === 'rail')) as typeof all)).toBeCloseTo(beds(all), 3)
  })

  it('opens the mouth of a street through the pavement of a district one, and keeps off its tarmac', () => {
    const f = frameOf('eixample')
    // The widest street of the window is the district's: the ones it meets are not.
    const main = decode('eixample').lines.filter((l) => l.cls === 'vehicular').reduce((a, b) => (b.halfM > a.halfM ? b : a))
    const way: OwnedWay = { kind: 'carriageway', pts: main.pts.map(f.toM), halfM: main.halfM, aboveM: [0, 0] }
    const m = mesh('eixample', quarter('eixample'), [way])
    expect(m.over).toBeLessThan(m.index.length)
    const from = (i: number): number => { const t = tri(m, i), c = { x: (t[0].x + t[1].x + t[2].x) / 3, y: (t[0].y + t[1].y + t[2].y) / 3 }; return Math.min(...way.pts.slice(1).map((b, k) => nearSegment(c, way.pts[k], b))) }
    const at = Array.from({ length: (m.index.length - m.over) / 3 }, (_, i) => m.over + i * 3).filter((i) => m.color[m.index[i] * 3] < 0.5).map(from)
    expect(Math.min(...at)).toBeGreaterThan(way.halfM - 0.1)
    expect(Math.min(...at)).toBeLessThan(way.halfM + 5)
    expect(Math.max(...at)).toBeLessThan(way.halfM + 14.1)
    // Nothing to open where no way of the district comes by.
    expect(mesh('eixample').over).toBe(mesh('eixample').index.length)
  })

  it('starts at the width of the district street it goes on from', () => {
    const { line, pts } = straight(0, 200)
    const square = { x0: -10, y0: -50, x1: 210, y1: 50 }
    const { surfaces } = flatStreets([{ line, pts, at: 0, joinA: 8 }], [], square, [], 'full', [])
    const road = surfaces[surfaces.length - 1].polys[0].outer
    const halfNear = Math.max(...road.filter((p) => Math.abs(p.x) < 3).map((p) => Math.abs(p.y)))
    const halfFar = Math.max(...road.filter((p) => p.x > 100).map((p) => Math.abs(p.y)))
    expect(halfNear).toBeCloseTo(8, 0)
    expect(halfFar).toBeCloseTo(line.halfM, 1)
  })

  it('a street that runs just outside the box keeps its whole width', () => {
    const { line } = straight(0, 1)
    const box = { x0: -200, y0: -200, x1: 200, y1: 0 }
    const pieces = ownPieces(line, [{ x: -100, y: 1 }, { x: 100, y: 1 }], [box], [])
    expect(pieces).toHaveLength(1)
    expect(lengthM(pieces[0].pts)).toBeCloseTo(200, 5)
  })
})

describe('city-decks', () => {
  it.each(['trinitat', 'tokyo'] as Site[])('%s: bridges stand clear of what they cross, and nothing steps', (s) => {
    const { decks, lines } = surfacesOf(s)
    expect(decks.some((d) => d.bridge)).toBe(true)
    for (const d of decks) for (let i = 1; i < d.pts.length; i++) {
      const run = Math.hypot(d.pts[i].x - d.pts[i - 1].x, d.pts[i].y - d.pts[i - 1].y)
      expect(Math.abs(d.above[i] - d.above[i - 1])).toBeLessThan(0.3 + run * 0.35)
    }
    // A carriageway deck over a ground-level carriageway: room for a lorry.
    let crossings = 0, low = 0
    for (const group of deckGroups(decks.filter((d) => d.bridge && d.line.functional === 'road'))) {
      const at = deckSampler(group)
      for (const g of lines.filter((l) => l.line.cls === 'vehicular' && l.line.vertical.structure === 'ground' && l.line.rank >= 12)) {
        for (const run of cutLine(g.pts, (p) => { const d = at(p); return !d.past && Math.hypot(p.x - d.axis.x, p.y - d.axis.y) < 2 })) {
          const d = at(run.pts[0])
          if (d.above < 2) continue
          crossings++
          if (d.above < 4) low++
        }
      }
    }
    expect(crossings).toBeGreaterThan(0)
    // A few are on the approach, where the solver gives up some headroom for the grade.
    expect(low / crossings).toBeLessThan(0.25)
  })

  it('a street splits in two where it leaves the ground, with nothing lost', () => {
    const { line } = { line: decode('trinitat').lines[0] }
    const pts = [{ x: 0, y: 0 }, { x: 100, y: 0 }]
    const { flat, decks } = splitRaised([{ line, pts, at: 0 }], new Map([[line.id, (at: number) => Math.max(0, (at - 50) * 0.06)]]))
    expect(lengthM(flat[0].pts) + lengthM(decks[0].pts)).toBeCloseTo(100, 1)
    expect(decks[0].above[0]).toBeCloseTo(RAISED_M, 1)
    expect(decks[0].above[decks[0].above.length - 1]).toBeCloseTo(3, 1)
  })

  it.each(['trinitat', 'tokyo'] as Site[])('%s: no spike and no broken normal on a deck', (s) => {
    const m = mesh(s)
    for (let i = m.flat; i < m.index.length; i += 3) {
      const v = [0, 1, 2].map((k) => m.index[i + k]), p = tri(m, i)
      for (const k of v) expect(Math.hypot(m.normal[k * 3], m.normal[k * 3 + 1], m.normal[k * 3 + 2])).toBeCloseTo(1, 3)
      if (m.normal[v[0] * 3 + 2] !== 1) continue
      for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) {
        const run = Math.hypot(p[a].x - p[b].x, p[a].y - p[b].y)
        expect(Math.abs(m.position[v[a] * 3 + 2] - m.position[v[b] * 3 + 2])).toBeLessThan(0.3 + run * 0.35)
      }
    }
  })

  it('a deck that comes out of a tunnel starts on the ground', () => {
    const line: StreetLine = { ...straight(0, 1).line, id: 'b', vertical: { structure: 'bridge', layer: 1 } as StreetLine['vertical'] }
    const pts = [{ x: 0, y: 0 }, { x: 400, y: 0 }]
    const h = solveHeights([{ line, pts }], () => 0, { x0: -50, y0: -50, x1: 400, y1: 50 }, []).get('b')!
    expect(h(0, pts[0])).toBeLessThan(0.1)
    expect(h(200, { x: 200, y: 0 })).toBeGreaterThan(4.9)
    expect(h(400, pts[1])).toBeCloseTo(5.5, 1)
  })

  it('the end of a metro viaduct does not lift the street under it', () => {
    const line: StreetLine = { ...straight(0, 1).line, id: 's' }
    const pts = [{ x: 0, y: 0 }, { x: 300, y: 0 }]
    const end = (kind: OwnedWay['kind']): OwnedWay => ({ kind, pts: [{ x: 0, y: 200 }, { x: 150, y: 0.5 }], halfM: 3, aboveM: [9, 9] })
    const solve = (w: OwnedWay) => solveHeights([{ line, pts }], () => 0, { x0: -50, y0: -50, x1: 350, y1: 50 }, [w])
    expect(solve(end('rail')).size).toBe(0)
    expect(solve(end('carriageway')).get('s')!(150, { x: 150, y: 0 })).toBeCloseTo(9, 1)
  })

  it('a deck is drawn with its sides, over the ground everywhere', () => {
    const m = mesh('trinitat')
    expect(m.index.length).toBeGreaterThan(m.flat)
    for (let i = 2; i < m.position.length; i += 3) expect(m.position[i]).toBeGreaterThanOrEqual(-0.01)
    let top = 0
    for (let i = m.flat; i < m.index.length; i++) top = Math.max(top, m.position[m.index[i] * 3 + 2])
    expect(top).toBeGreaterThan(5)
    expect(top).toBeLessThan(30)
  })
})

describe('a bridge with its outline mapped (Pont Alexandre III)', () => {
  const f = frameOf('paris'), outline = decode('paris').bridges[0]
  const shape: Poly = { outer: outline.outer.map(f.toM), holes: outline.holes.map((h) => h.map(f.toM)) }
  /** Ground plan of what is over the ground and looks up, tarmac apart. */
  const pavedM2 = (m: StreetMeshData): number => {
    let sum = 0
    for (let i = m.flat; i < m.over; i += 3) {
      const [a, b, c] = tri(m, i), twice = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)
      if (twice > 0 && m.position[m.index[i] * 3 + 2] > 0.5) sum += twice / 2
    }
    return sum
  }

  it('is one slab as wide as it is, not a road between two footbridges', () => {
    const road = decode('paris').lines.find((l) => l.cls === 'vehicular' && l.vertical.structure === 'bridge')!
    const m = mesh('paris'), alone = polyArea(shape)
    expect(alone).toBeGreaterThan(lengthM(road.pts.map(f.toM)) * road.halfM * 2 * 1.5)
    expect(pavedM2(m)).toBeGreaterThan(alone)
  })

  it('is left to the district when the district draws a way of it', () => {
    const c = shape.outer.reduce((a, p) => ({ x: a.x + p.x / shape.outer.length, y: a.y + p.y / shape.outer.length }), { x: 0, y: 0 })
    const owned: OwnedWay = { kind: 'path', pts: [c, { x: c.x + 1, y: c.y + 1 }], halfM: 1, aboveM: [5, 5] }
    expect(pavedM2(mesh('paris', undefined, [owned]))).toBeLessThan(polyArea(shape))
  })
})

describe('builtUp', () => {
  it('a street is in town when buildings stand along half of it', () => {
    const house = (x: number): { outer: Pt[] } => ({ outer: [{ x, y: 30 }, { x: x + 10, y: 30 }, { x: x + 10, y: 40 }, { x, y: 40 }] })
    const town = builtUp([0, 50, 100, 150].map(house), 25)
    expect(town([{ x: 0, y: 0 }, { x: 200, y: 0 }])).toBe(true)
    expect(town([{ x: 0, y: 0 }, { x: 900, y: 0 }])).toBe(false)
    expect(town([{ x: 0, y: -200 }, { x: 200, y: -200 }])).toBe(false)
  })
})

describe('followSurface', () => {
  it('the main roads of a small device lie on the ground near by', () => {
    const grid = 64, heights = Float32Array.from({ length: (grid + 1) ** 2 }, (_, i) => 100 + 25 * Math.sin((i % (grid + 1)) / 3) * Math.cos(Math.floor(i / (grid + 1)) / 4))
    const flat = frameOf('eixample')
    const under = { centre: { nx: flat.origin.x, ny: flat.origin.y }, sizeN: 2400 * flat.mToN, grid, heights, coarse: null, version: 1, anchorElevationM: 0, mToN: flat.mToN, exaggeration: 1 }
    const f = { ...flat, under }
    const off = (far: boolean): number => {
      const m = buildStreetMesh(decode('eixample'), f, { detail: 'majors', far, quarter: quarter('eixample'), boxes: [], owned: [] })!
      let worst = 0
      for (let i = 0; i < m.index.length; i += 3) {
        const v = [0, 1, 2].map((k) => m.index[i + k]), c = [0, 1, 2].map((a) => v.reduce((s, k) => s + m.position[k * 3 + a], 0) / 3)
        worst = Math.max(worst, cellGroundZ(f, { x: c[0], y: c[1] }) - c[2])
      }
      return worst
    }
    expect(off(false)).toBeLessThan(0.45)
    expect(off(true)).toBeGreaterThan(off(false))
  })
  const hill = (p: Pt): number => 12 * Math.sin(p.x / 40) * Math.cos(p.y / 55)
  it('follows a hill, and its triangles still share every edge', () => {
    const square = [{ x: -150, y: -10 }, { x: 150, y: -10 }, { x: 150, y: 10 }, { x: -150, y: 10 }]
    const { pts, zs, faces } = followSurface(square, [[0, 1, 2], [0, 2, 3]], hill)
    const edges = new Map<string, number>()
    let sum = 0
    for (const [a, b, c] of faces) {
      sum += ((pts[b].x - pts[a].x) * (pts[c].y - pts[a].y) - (pts[b].y - pts[a].y) * (pts[c].x - pts[a].x)) / 2
      for (const [i, j] of [[a, b], [b, c], [c, a]]) { const k = `${Math.min(i, j)}-${Math.max(i, j)}`; edges.set(k, (edges.get(k) ?? 0) + 1) }
      const m = { x: (pts[a].x + pts[b].x + pts[c].x) / 3, y: (pts[a].y + pts[b].y + pts[c].y) / 3 }
      expect(Math.abs(hill(m) - (zs[a] + zs[b] + zs[c]) / 3)).toBeLessThan(0.4)
    }
    expect(sum).toBeCloseTo(6000, 3)
    // An edge with one triangle is on the outline, or it is a crack.
    for (const [k, n] of edges) if (n === 1) {
      const [i, j] = k.split('-').map(Number)
      expect(['x', 'y'].some((axis) => { const v = axis as 'x' | 'y'; return pts[i][v] === pts[j][v] && Math.abs(pts[i][v]) === (v === 'x' ? 150 : 10) })).toBe(true)
    }
  })
  it('spends nothing on flat ground', () => {
    const { faces } = followSurface([{ x: 0, y: 0 }, { x: 50, y: 0 }, { x: 0, y: 50 }], [[0, 1, 2]], () => 3)
    expect(faces).toHaveLength(1)
  })
})
