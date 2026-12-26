// One deck where raised roads meet: on made-up roads, and on cropped
// OpenStreetMap data (© contributors, ODbL) through the parser and the solver.

import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { parseOsmFeatures } from './osm-features'
import { groundFrameFor, lapped, solveSceneVertical, type LayerMeshOptions } from './osm-scene'
import { roadNetworkSteps, type NetworkWay } from './road-network'
import { groundRuns, groundTest } from './street-plan'
import { sampleProfile } from './vertical-network'
import { latLonToNormalized } from './geo-math'
import { runToEnd } from './steps'
import { mergeDecksSteps, BARRIER_FROM_M, type DeckMerge, type DeckPoint, type RaisedRun } from './deck-merge'
import { appendSheet, raisedRuns } from './deck-merge-scene'
import type { StructureSink } from './road-structures'
import { triangulateSurface, type P2 } from './street-surface'
import stack from './__fixtures__/city/levels-stack.json'
import interchange from './__fixtures__/city/levels-interchange.json'

const line = (id: string, at: Array<[number, number]>, z: (s: number) => number, halfWidthM = 5, bank = false): RaisedRun => {
  const points: DeckPoint[] = []
  let s = 0
  at.forEach(([x, y], i) => {
    const p = at[i - 1] ?? at[0], long = Math.hypot(x - p[0], y - p[1]), n = i ? Math.ceil(long / 6) : 1
    for (let k = i ? 1 : 1; k <= n; k++) points.push({ x: p[0] + (x - p[0]) * k / n, y: p[1] + (y - p[1]) * k / n, elevationM: z(s + long * k / n), groundM: 0, halfWidthM, bank })
    s += long
  })
  return { id, points }
}
const merge = (runs: RaisedRun[]): DeckMerge => runToEnd(mergeDecksSteps({ runs, caps: [], patches: [], street: () => false }))
const area = (m: DeckMerge): number => m.sheets.flatMap((s) => s.polygons).reduce((sum, p) => {
  const t = triangulateSurface(p)!
  return sum + t.faces.reduce((a, [i, j, k]) => a + Math.abs((t.points[j].x - t.points[i].x) * (t.points[k].y - t.points[i].y) - (t.points[j].y - t.points[i].y) * (t.points[k].x - t.points[i].x)) / 2, 0)
}, 0)
/** How deep inside the lanes of a run a point is, metres. */
const depthIn = (r: RaisedRun, p: P2, e: number): number => {
  let best = -Infinity
  for (let i = 1; i < r.points.length; i++) {
    const a = r.points[i - 1], b = r.points[i], dx = b.x - a.x, dy = b.y - a.y, t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)
    if (t <= 0.02 || t >= 0.98 || Math.abs(a.elevationM + (b.elevationM - a.elevationM) * t - e) > 1) continue
    best = Math.max(best, a.halfWidthM + (b.halfWidthM - a.halfWidthM) * t - Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t))
  }
  return best
}

describe('decks that meet', () => {
  const main = line('main', [[0, 0], [300, 0]], () => 6), slip = line('slip', [[60, 0], [160, 12], [260, 60]], () => 6)

  it('are one sheet, with less asphalt than their two strips', () => {
    const m = merge([main, slip])
    expect(m.sheets).toHaveLength(1)
    expect(m.sheets[0].polygons).toHaveLength(1)
    expect(area(m)).toBeLessThan(area(merge([main])) + area(merge([slip])) - 300)
  })

  it('survive a road of no length among them', () => {
    // From a mountain town: one of these left the whole of it without streets.
    const dot = (id: string): RaisedRun => ({ id, points: [0, 1].map(() => ({ x: 40, y: 0, elevationM: 6, groundM: 0, halfWidthM: 5, bank: false })) })
    expect(() => merge([dot('dot')])).not.toThrow()
    expect(merge([main, dot('dot')]).sheets).toHaveLength(1)
  })

  it('do not climb on from a last piece of a few centimetres', () => {
    const stub: DeckPoint = { ...main.points[0], x: -0.02, elevationM: 6.4 }
    const m = merge([{ id: 'main', points: [stub, ...main.points] }])
    const top = Math.max(...m.sheets.flatMap((s) => s.polygons.flatMap((p) => p.outer.map((q) => s.levelAt(q.x, q.y).elevationM))), m.sheets[0].levelAt(-0.9, 0).elevationM)
    expect(top).toBeLessThan(6.5)
  })

  it('have no barrier across a lane, and one along both outer sides', () => {
    const edges = merge([main, slip]).sheets[0].edges.filter((e) => e.barrier)
    for (const e of edges) for (const r of [main, slip]) expect(depthIn(r, { x: (e.a.x + e.b.x) / 2, y: (e.a.y + e.b.y) / 2 }, 6)).toBeLessThan(0.3)
    expect(edges.reduce((l, e) => l + Math.hypot(e.b.x - e.a.x, e.b.y - e.a.y), 0)).toBeGreaterThan(700)
  })

  it('stay apart where one passes over the other', () => {
    const over = line('over', [[150, -80], [150, 80]], () => 13)
    const m = merge([main, over])
    expect(m.sheets).toHaveLength(2)
    expect(m.of('over', 150, 0)!.levelAt(150, 0).elevationM).toBeCloseTo(13, 3)
    expect(m.of('main', 150, 0)!.levelAt(150, 0).elevationM).toBeCloseTo(6, 3)
  })

  it('are cut where a loop climbs over itself, with no wall at the cut', () => {
    const turn = Array.from({ length: 41 }, (_, i): [number, number] => [80 * Math.cos(i / 40 * 2 * Math.PI) + i, 80 * Math.sin(i / 40 * 2 * Math.PI)])
    const m = merge([line('loop', [[78, -120], [79, -40], ...turn, [120, 60]], (s) => 2 + s * 0.016)])
    expect(m.sheets.length).toBeGreaterThan(1)
    for (const s of m.sheets) for (const e of s.edges) {
      const len = Math.hypot(e.b.x - e.a.x, e.b.y - e.a.y)
      if (len > 3) expect(e.barrier === null && depthIn(line('x', [[0, 0], [1, 0]], () => 0), e.a, 0) > 0).toBe(false)
    }
  })

  it('stand on fill at one end and in the air at the other, with a wall between', () => {
    const r = line('ramp', [[0, 0], [200, 0]], (s) => 1 + s * 0.03)
    r.points.forEach((p) => { (p as DeckPoint).bank = p.x < 100 })
    const [s] = merge([r]).sheets, inner = s.edges.filter((e) => e.kind === 'inner')
    expect(inner.reduce((l, e) => l + Math.hypot(e.b.x - e.a.x, e.b.y - e.a.y), 0)).toBeCloseTo(10.8, 0)
    for (const e of inner) expect(e.out.x).toBeGreaterThan(0.99)
    expect(s.edges.filter((e) => e.kind === 'bank').length).toBeGreaterThan(10)
  })
})

it('a lap goes on as the road does, however short its last piece', () => {
  const v = (x: number, y: number): THREE.Vector2 => new THREE.Vector2(x, y)
  const p = lapped([v(0, 5), v(1.5, 5)], [v(0, 0), v(0.02, 0)], 0, 40)
  expect(p.distanceTo(v(1.5, 5))).toBeLessThan(0.81)
})

describe.each([['trinitat', interchange, 41.449885, 2.1978], ['pregerson', stack, 33.92825, -118.2859]] as const)('decks of %s', (_n, json, lat, lon) => {
  const features = parseOsmFeatures(json), opts: LayerMeshOptions = { anchorLat: lat, anchorLon: lon, quality: 'detailed' }
  const solved = solveSceneVertical(features, opts), { mToN } = groundFrameFor(opts), o = latLonToNormalized(lat, lon)
  const ways: NetworkWay[] = features.filter((f) => f.kind === 'road' && f.style.roadClass === 'vehicular' && f.ring && f.widthM).map((f) => ({
    id: f.id, sourceId: f.id, halfWidth: f.widthM! / 2 * mToN, tone: [0, 0, 0], centreLine: false, lanes: f.style.lanes, smooth: true, oneway: f.style.oneway,
    points: f.ring!.map((p) => { const { nx, ny } = latLonToNormalized(p.lat, p.lon); return new THREE.Vector2(nx, ny) }),
  } as NetworkWay))
  const net = runToEnd(roadNetworkSteps(ways, { mToN })), profile = new Map(ways.map((w) => [w.id, solved.has(w.id) ? sampleProfile(solved.get(w.id)!) : null]))
  const test = groundTest(net.spans, mToN, (id) => solved.get(id)?.structure, (id) => profile.get(id) ?? null)
  const runs = raisedRuns({ net, test, mToN, toLocal: (p) => ({ x: (p.x - o.nx) / mToN, y: (p.y - o.ny) / mToN }), cuts: () => [],
    skip: (s, x, y) => { const l = profile.get(s.sourceId)!.sample(x, y); return l.elevationM < l.groundM - 0.12 }, carried: (s) => solved.get(s.sourceId)?.structure === 'bridge' })
  const m = merge(runs)

  it('begin where the street ends: no metre of road is in neither', () => {
    const cuts = (): number[] => [0.31, 0.64], sum = (p: ReadonlyArray<P2>): number => p.reduce((l, q, i) => (i ? l + Math.hypot(q.x - p[i - 1].x, q.y - p[i - 1].y) : 0), 0)
    const up = raisedRuns({ net, test, mToN, toLocal: (p) => ({ x: p.x / mToN, y: p.y / mToN }), cuts, skip: () => false, carried: () => true })
    for (const span of net.spans) if (!test.whole(span) && test.profileOf(span)) {
      const low = groundRuns(span, test, cuts).reduce((l, r) => l + sum(r.centre) / mToN, 0)
      const high = up.filter((r) => r.id === span.id).reduce((l, r) => l + sum(r.points), 0)
      expect(Math.abs(low + high - sum(span.centre) / mToN)).toBeLessThan(0.1)
    }
  })

  it('come in fewer sheets than roads', () => {
    expect(runs.length).toBeGreaterThan(10)
    expect(m.sheets.length).toBeLessThan(runs.length * 0.8)
  })

  it('never have a barrier inside a lane', () => {
    let worst = 0
    for (const s of m.sheets) for (const e of s.edges) if (e.barrier) for (const r of runs) {
      worst = Math.max(worst, depthIn(r, { x: (e.a.x + e.b.x) / 2, y: (e.a.y + e.b.y) / 2 }, (e.la.elevationM + e.lb.elevationM) / 2))
    }
    expect(worst).toBeLessThan(0.6)
  })

  it('are at the level of every road on them', () => {
    let off = 0
    for (const r of runs) for (const p of r.points) off = Math.max(off, Math.abs(m.of(r.id, p.x, p.y)!.levelAt(p.x, p.y).elevationM - p.elevationM))
    expect(off).toBeLessThan(0.5)
  })

  it('have their underside under them, however long they are', () => {
    let near = Infinity, count = 0
    const sheet = { current: m.sheets[0] }
    const sink = { frame: { mToN: 1, groundZ: () => 0 }, wall() {}, beam() {}, tri(p: P2[], z: number[]) {
      count++
      const c = { x: (p[0].x + p[1].x + p[2].x) / 3, y: (p[0].y + p[1].y + p[2].y) / 3 }
      near = Math.min(near, sheet.current.levelAt(c.x, c.y).elevationM - (z[0] + z[1] + z[2]) / 3)
    } } as unknown as StructureSink
    for (const s of m.sheets) { sheet.current = s; runToEnd(appendSheet(sink, s, { z: (l) => l.elevationM, depthM: 1, edge: 'jersey' })) }
    expect(count).toBeGreaterThan(50)
    expect(near).toBeGreaterThan(0.5)
  })

  it('have a level without steps along every edge', () => {
    for (const s of m.sheets) for (const e of s.edges) {
      const l = Math.hypot(e.b.x - e.a.x, e.b.y - e.a.y)
      if (l > 1) expect.soft(Math.abs(e.la.elevationM - e.lb.elevationM) / l).toBeLessThan(0.3)
    }
    expect(BARRIER_FROM_M).toBeGreaterThan(0.5)
  })
})
