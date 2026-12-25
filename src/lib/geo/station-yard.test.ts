import { describe, expect, it } from 'vitest'
import { parseOsmFeatures } from './osm-features'
import { chordsOf, hallTester, planYardSteps, yardLayerSteps } from './station-yard'
import { latLonToNormalized } from './geo-math'
import { runToEnd } from './steps'

const LAT = 51.53, LON = -0.12
const KX = 111_320 * Math.cos((LAT * Math.PI) / 180)
const ll = (x: number, y: number) => ({ lat: LAT + y / 111_132, lon: LON + x / KX })
const local = (p: { lat: number; lon: number }) => ({ x: (p.lon - LON) * KX, y: (p.lat - LAT) * 111_132 })
let id = 1
const way = (pts: number[][], tags: Record<string, string>) => ({ type: 'way', id: id++, tags, geometry: pts.map(([x, y]) => ll(x, y)) })
const RAIL = { railway: 'rail' }
const hall = (tags: Record<string, string> = {}, rev = false) => {
  const r = [[0, 0], [60, 0], [60, 150], [0, 150], [0, 0]]
  return way(rev ? r.reverse() : r, { building: 'train_station', height: '18', ...tags })
}
const plan = (...els: unknown[]) => runToEnd(planYardSteps(parseOsmFeatures({ elements: els }), local))

describe('where the tracks of a terminus go', () => {
  it.each([false, true])('opens the wall once for a row of tracks, whichever way the outline is drawn', (rev) => {
    const { mouths } = plan(hall({}, rev), way([[20, -80], [20, 40]], RAIL), way([[25, -80], [25, 40]], RAIL), way([[45, -80], [45, 40]], RAIL))
    expect(mouths).toHaveLength(2)
    const [a, b] = [...mouths].sort((p, q) => p.x - q.x)
    expect(a.x).toBeCloseTo(22.5, 1)
    expect(a.y).toBeCloseTo(0, 1)
    // It looks into the hall, and its tracks are left and right of its middle.
    expect(Math.sin(a.yaw)).toBeCloseTo(1, 3)
    expect([...a.tracks].sort((p, q) => p - q)).toEqual([-2.5, 2.5])
    expect(a.widthM).toBeCloseTo(9.6, 1)
    expect(b.tracks).toEqual([0])
  })

  it('leaves alone a wall no track goes through, a low house and a tunnel under it', () => {
    expect(plan(hall(), way([[-10, -80], [-10, 200]], RAIL)).mouths).toHaveLength(0)
    expect(plan(hall({ height: '4' }), way([[20, -80], [20, 40]], RAIL)).mouths).toHaveLength(0)
    expect(plan(hall(), way([[20, -80], [20, 40]], { ...RAIL, tunnel: 'yes', layer: '-1' })).mouths).toHaveLength(0)
  })

  it('opens the wall higher up for a viaduct, on a row of its own', () => {
    const { mouths } = plan(hall(), way([[20, -80], [20, 40]], RAIL), way([[26, -80], [26, 40]], { ...RAIL, bridge: 'yes', layer: '1' }))
    expect(mouths).toHaveLength(2)
    expect(mouths.map((m) => m.raised?.wallM)).toEqual([undefined, 18])
  })

  it('stands a buffer stop where a track ends by a platform, facing the line', () => {
    const quay = way([[3, 0], [9, 0], [9, 120], [3, 120], [3, 0]], { railway: 'platform' })
    const { stops } = plan(quay, way([[0, 0], [0, 100], [0, 200]], RAIL), way([[0, 200], [0, 400]], RAIL))
    expect(stops).toHaveLength(1)
    expect(stops[0].y).toBeCloseTo(0, 1)
    expect(Math.sin(stops[0].yaw)).toBeCloseTo(1, 3)
  })

  it('closes a canopy from below and stands it on the middle of the platform', () => {
    const quay = way([[0, 0], [8, 0], [8, 100], [0, 100], [0, 0]], { railway: 'platform' })
    const roof = way([[1, 10], [7, 10], [7, 70], [1, 70], [1, 10]], { building: 'roof' })
    const far = way([[200, 0], [210, 0], [210, 20], [200, 20], [200, 0]], { building: 'roof' })
    const { canopies } = plan(quay, roof, far, way([[-3, -50], [-3, 200]], RAIL))
    expect(canopies).toHaveLength(1)
    expect(canopies[0].posts.length).toBeGreaterThanOrEqual(4)
    for (const p of canopies[0].posts) expect(p.x).toBeCloseTo(4, 1)
  })

  it('runs roof lines inside the outline and never over a hole in it', () => {
    const sq = (a: number, b: number) => [{ x: a, y: a }, { x: b, y: a }, { x: b, y: b }, { x: a, y: b }]
    expect(chordsOf([sq(0, 10)], { x: 1, y: 0 }, 5)).toEqual([[0, 10]])
    expect(chordsOf([sq(0, 10), sq(4, 6)], { x: 1, y: 0 }, 5)).toEqual([[0, 4], [6, 10]])
    expect(chordsOf([sq(0, 10)], { x: 1, y: 0 }, 11)).toEqual([])
    // Across: to the left of north is west.
    expect(chordsOf([sq(0, 10)], { x: 0, y: 1 }, -3)).toEqual([[0, 10]])
  })

  it('builds finite meshes, and knows what is under a roof', () => {
    const features = parseOsmFeatures({ elements: [hall(), way([[20, -80], [20, 40]], RAIL)] })
    const layer = runToEnd(yardLayerSteps(features, { anchorLat: LAT, anchorLon: LON, anchorElevationM: 0, sampleGroundM: () => 0, exaggeration: 1 } as Parameters<typeof yardLayerSteps>[1]))!
    expect(layer.plan.mouths).toHaveLength(1)
    layer.object.traverse((o) => {
      const pos = (o as import('three').Mesh).geometry?.getAttribute('position')
      if (pos) expect(Array.from(pos.array).every(Number.isFinite)).toBe(true)
    })
    const under = hallTester(features), at = (x: number, y: number) => { const p = ll(x, y), n = latLonToNormalized(p.lat, p.lon); return under(n.nx, n.ny) }
    expect(at(30, 70)).toBe(true)
    expect(at(30, -20)).toBe(false)
  })
})
