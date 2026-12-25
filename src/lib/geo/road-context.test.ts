import { describe, expect, it } from 'vitest'
import sunk from './__fixtures__/city/sunk-roads.json'
import { bedOf, groundWithBeds, roadContext, type ContextWay } from './road-context'
import { latLonToNormalized, metresToNormalized } from './geo-math'
import { parseOsmFeatures } from './osm-features'
import { sceneRoadContextSteps, raisedM, withRoofs } from './scene-road-context'
import { runToEnd } from './steps'
import type { OverpassElement } from './buildings'

// ─── Real sunk roads (OpenStreetMap, ODbL) over a real elevation (ICGC MET 5 m, CC BY) ───
type Piece = { south: number; west: number; dLat: number; dLon: number; cols: number; dm: number[]; elements: unknown[] }
function place(p: Piece) {
  const a = latLonToNormalized(p.south, p.west), b = latLonToNormalized(p.south + p.dLat, p.west + p.dLon)
  const rows = p.dm.length / p.cols
  const groundM = (nx: number, ny: number): number => {
    const x = Math.max(0, Math.min(p.cols - 1.001, (nx - a.nx) / (b.nx - a.nx))), y = Math.max(0, Math.min(rows - 1.001, (ny - a.ny) / (b.ny - a.ny)))
    const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, at = (c: number, r: number): number => p.dm[r * p.cols + c] / 10
    return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v
  }
  const features = parseOsmFeatures({ elements: p.elements as OverpassElement[] }), mToN = metresToNormalized(p.south)
  const context = runToEnd(sceneRoadContextSteps(features, mToN, groundM, true))!
  const along = (id: string) => context.ways.get(features.find((f) => f.id.includes(id))!.id)!
  const at = (q: { x: number; y: number }) => ({ nx: context.origin.nx + q.x * mToN, ny: context.origin.ny + q.y * mToN })
  const dem = (q: { x: number; y: number }): number => { const n = at(q); return groundM(n.nx, n.ny) }
  const street = (q: { x: number; y: number }): number => { const n = at(q); return groundM(n.nx, n.ny) + raisedM(context, n.nx, n.ny) }
  return { features, context, along, dem, street, groundM }
}
const steepest = (l: ReadonlyArray<{ s: number; roadM: number }>): number => l.slice(1).reduce((m, q, i) => Math.max(m, Math.abs(q.roadM - l[i].roadM) / Math.max(1, q.s - l[i].s)), 0)

describe('a ring road in a cutting that has no tag', () => {
  const { along, context, dem, street, features } = place(sunk.cutting as Piece)
  it('follows it from the tunnel to where the banks end', () => {
    const open = along('34211526'), after = along('34211567')
    expect(open.filter((q) => q.stretch === 'open').length).toBeGreaterThan(20)
    expect(after[0].stretch).toBe('open')
    expect(after[after.length - 1].streetM - after[after.length - 1].roadM).toBeLessThan(0.6)
  })
  it('takes the square mapped only as `covered` for one more roof', () => {
    expect(context.roofs.size).toBe(2)
    expect(withRoofs(features, context).filter((f) => context.roofs.has(f.id)).every((f) => f.vertical!.structure === 'tunnel')).toBe(true)
  })
  it('lays the road where the survey saw it, not deeper', () => {
    for (const q of along('34211526')) expect(Math.abs(q.roadM - dem(q))).toBeLessThan(1.6)
  })
  it('puts the ground back at the level of the streets, over the roof too', () => {
    for (const id of ['34211526', '34211568']) for (const q of along(id)) expect(street(q) - dem(q)).toBeGreaterThan(2.5)
  })
  it('has no step along it', () => { for (const id of ['34211526', '34211561']) expect(steepest(along(id))).toBeLessThan(0.1) })
})

describe('a mapped trench that the elevation already shows', () => {
  const { along, dem, street } = place(sunk.trench as Piece)
  it('is dug once', () => {
    const l = along('300875382').filter((q) => q.s > 40 && q.s < 380)
    for (const q of l) {
      expect(q.streetM - q.roadM).toBeGreaterThan(2.8)
      expect(q.streetM - q.roadM).toBeLessThan(5.2) // 4.5 m under a floor already 4 m down was more than 8
      // The line on the map is some metres off the slot in places: its floor is beside it.
      const floor = Math.min(...[-9, 0, 9].flatMap((x) => [-9, 0, 9].map((y) => dem({ x: q.x + x, y: q.y + y }))))
      expect(Math.abs(q.roadM - floor)).toBeLessThan(1.2)
      expect(street(q)).toBeGreaterThan(7.8)
    }
  })
})

describe('a covered road the elevation shows as a pit', () => {
  it('has the street over it again', () => {
    const { along, dem, street } = place(sunk.ghost as Piece)
    const l = along('1239922578').filter((q) => q.s < 180)
    expect(Math.min(...l.map(dem))).toBeLessThan(1)
    for (const q of l) expect(street(q)).toBeGreaterThan(11)
  })
})

// ─── Made up, for what must stay as it is ───
const way = (id: string, pts: Array<[number, number]>, more: Partial<ContextWay> = {}): ContextWay =>
  ({ id, points: pts.map(([x, y]) => ({ x, y })), halfWidthM: 5, structure: 'ground', layer: 0, main: true, driven: true, ...more })
const valley = (x: number, y: number): number => 10 - 4 * Math.max(0, 1 - Math.max(0, Math.abs(y) - 8) / 14) * (x > 0 ? 1 : 0)
const top = way('top', [[-50, 35], [350, 35]], { main: false, street: true })
const bore = way('bore', [[-200, 0], [0, 0]], { structure: 'tunnel', layer: -1 })

describe('what is left alone', () => {
  it('a road that streets come into is in a valley, not in a cutting', () => {
    const c = roadContext([bore, way('road', [[0, 0], [20, 0], [300, 0]]), way('street', [[20, -80], [20, 0], [20, 80]], { main: false }), top], valley, true)!
    expect((c.ways.get('road') ?? []).every((q) => q.s <= 20)).toBe(true)
  })
  it('banks with no street along them are earth, as in an interchange', () => {
    const c = roadContext([bore, way('road', [[0, 0], [300, 0]])], valley, true)!
    expect(c.ways.has('road')).toBe(false)
  })
  it('a bank on one side only is a hillside', () => {
    const c = roadContext([bore, way('road', [[0, 0], [300, 0]]), top], (_, y) => 10 + Math.max(0, y) * 0.3, true)!
    expect(c.ways.get('road') ?? []).toHaveLength(0)
  })
  it('a radar surface says nothing of cuttings, and nothing is filled', () => {
    const c = roadContext([bore, way('road', [[0, 0], [300, 0]])], valley, false)!
    expect(c.fill).toBeNull()
    expect(c.ways.has('road')).toBe(false)
  })
  it('nothing at all is done for a map with no sunk road', () => {
    expect(roadContext([way('road', [[0, 0], [300, 0]])], valley, true)).toBeNull()
  })
})

describe('what the map does not say', () => {
  it('between two near tunnels the road stays down, relief or not', () => {
    const c = roadContext([bore, way('gap', [[0, 0], [90, 0]]), way('next', [[90, 0], [300, 0]], { structure: 'tunnel', layer: -1 })], () => 0, false)!
    expect(c.ways.get('gap')!.every((q) => q.roadM < -4)).toBe(true)
  })
  it('answers for the road going along it, through the ground function, and not across it', () => {
    const c = roadContext([bore, way('road', [[0, 0], [300, 0]]), top], valley, true)!
    const ground = groundWithBeds(valley, c.bedAt)
    expect(bedOf(ground, 100, 0, { x: 1, y: 0 })).toBeCloseTo(6, 0)
    expect(bedOf(ground, 100, 0, { x: 0, y: 1 })).toBeNaN()
    expect(ground(100, 40)).toBe(valley(100, 40))
    expect(bedOf(valley, 100, 0, { x: 1, y: 0 })).toBeNaN() // a plain ground knows no roads
  })
})

describe('a bore under a hill', () => {
  // A ravine across the hill, 8 m deep between walls, far in from both mouths and far above them.
  const hill = (x: number, y: number): number => Math.min(60, Math.min(x, 1200 - x) * 0.2) - (Math.abs(x - 600) < 60 && Math.abs(y) < 9 ? 8 : 0)
  const street = (x: number, y: number): number => (Math.abs(x - 600) < 60 && Math.abs(y) < 9 ? -8 : 0)
  const ways = [way('in', [[-100, 0], [0, 0]]), way('bore', [[0, 0], [1200, 0]], { structure: 'tunnel', layer: -1 }), way('out', [[1200, 0], [1300, 0]])]
  it('leaves the ravine over it alone', () => expect(roadContext(ways, hill, true)!.fill).toBeNull())
  it('and closes the same slot when it is at the level of the mouths', () => expect(roadContext(ways, street, true)!.fill!(600, 0)).toBeGreaterThan(7))
})
