import { describe, expect, it } from 'vitest'
import {
  areaBoxes, districtArea, MAX_STRIP_M2, middleLine, needsStrip, overpassPolygon, shrinkArea, squareArea, toLatLon, trimToArea, type PlanPoint,
} from './map-with-model-area'
import { buildFeaturesQuery, type OsmFeature } from './osm-features'

const HERE = { lat: 41.4, lon: 2.17 }
const box = (w: number, d: number, cx = 0, cy = 0, turn = 0): PlanPoint[] =>
  [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([x, y]) => ({
    x: cx + x * Math.cos(turn) - y * Math.sin(turn), y: cy + x * Math.sin(turn) + y * Math.cos(turn),
  }))
/** A road of radius 2 km over a quarter of a circle: 3.1 km, and nowhere near its own box's middle. */
const bend = (): PlanPoint[] => {
  const at = (r: number, a: number): PlanPoint => ({ x: r * Math.sin(a) - 1400, y: r * (1 - Math.cos(a)) - 600 })
  const n = 40, out: PlanPoint[] = []
  for (let i = 0; i <= n; i++) out.push(at(1990, (i / n) * Math.PI / 2))
  for (let i = n; i >= 0; i--) out.push(at(2010, (i / n) * Math.PI / 2))
  return out
}
const covers = (a: ReturnType<typeof districtArea>, p: PlanPoint): boolean => a.boxes.some((b) => p.x >= b.x0 && p.x <= b.x1 && p.y >= b.y0 && p.y <= b.y1)
const inside = (p: PlanPoint, ring: PlanPoint[]): boolean => {
  let on = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i], b = ring[j]
    if ((a.y > p.y) !== (b.y > p.y) && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) on = !on
  }
  return on
}

describe('the ground of the district', () => {
  it('is the same square as always for a building, a block or nothing', () => {
    for (const plan of [[], [box(40, 60)], [box(300, 200, 50, 80, 0.4)]]) expect(districtArea(plan)).toEqual(squareArea())
    expect(squareArea().boxes).toEqual([{ x0: -700, y0: -700, x1: 700, y1: 700 }])
  })

  it('is the square too for what is large but not long', () => {
    expect(districtArea([box(1300, 1200)])).toEqual(squareArea())                                 // a campus
    expect(districtArea([box(3000, 3000)])).toEqual(squareArea())                                 // the box round a diagonal line
    expect(districtArea([box(80, 50), box(3, 3, 5200, 900)])).toEqual(squareArea())   // one stray object
  })

  it('follows a straight line of three kilometres at any heading', () => {
    for (const turn of [0, 0.5, Math.PI / 2, 2.2]) {
      const a = districtArea([box(3000, 14, 0, 0, turn)])
      for (let s = -1450; s <= 1450; s += 50) {
        const p = { x: s * Math.cos(turn), y: s * Math.sin(turn) }
        expect(covers(a, p), `${turn} ${s}`).toBe(true)
        // Both sides of the street beside it.
        expect(covers(a, { x: p.x - 100 * Math.sin(turn), y: p.y + 100 * Math.cos(turn) }), `side ${turn} ${s}`).toBe(true)
      }
      expect(a.areaM2).toBeLessThanOrEqual(MAX_STRIP_M2 * 1.15)
    }
  })

  it('bends with the road', () => {
    const plan = [bend()], a = districtArea(plan), line = middleLine(plan)
    for (const p of line) expect(covers(a, p)).toBe(true)
    // The inside of the bend is not built: that is what a box would have paid for.
    expect(covers(a, { x: -1000, y: 1000 })).toBe(false)
    expect(a.areaM2).toBeLessThan(5e6)
  })

  it('stays within its ground however long the line, round the anchor', () => {
    const a = districtArea([box(30_000, 12)])
    expect(a.areaM2).toBeLessThanOrEqual(MAX_STRIP_M2 * 1.2)
    expect(covers(a, { x: 0, y: 0 })).toBe(true)
    const less = districtArea([box(6000, 12)], 0.3)
    expect(less.areaM2).toBeLessThan(districtArea([box(6000, 12)]).areaM2 * 0.6)
    expect(covers(less, { x: 0, y: 0 })).toBe(true)
  })

  it('asks for all the ground it draws, in one query', () => {
    for (const plan of [[box(3000, 14, 200, 90, 0.5)], [bend()]]) {
      const a = districtArea(plan)
      for (const b of a.boxes) for (const [x, y] of [[b.x0, b.y0], [b.x1, b.y0], [b.x0, b.y1], [b.x1, b.y1]]) {
        expect(inside({ x, y }, a.outline!), `${x},${y}`).toBe(true)
      }
      const q = buildFeaturesQuery({ south: 41.38, west: 2.15, north: 41.42, east: 2.19 }, 30, 6000, overpassPolygon(a, HERE)!)
      expect(q.match(/\[out:json\]/g)).toHaveLength(1)
      expect(q).toContain('way["highway"](poly:"')
      expect(q).toMatch(/coastline"\]\(41\.38/)
    }
    expect(overpassPolygon(squareArea(), HERE)).toBeNull()
  })

  it('builds nothing past the measured relief', () => {
    const a = districtArea([box(6000, 12)], 1, 1300)
    expect(a.reachM).toBeLessThanOrEqual(1300)
    expect(covers(a, { x: 1150, y: 0 })).toBe(true)
    expect(Math.max(...a.outline!.map((p) => Math.abs(p.x)))).toBeLessThan(1900)
    expect(districtArea([box(3000, 14, 9000, 0)], 1, 1300)).toEqual(squareArea())
  })

  it('never overlaps itself: the far city is told each piece once', () => {
    const { boxes, areaM2 } = districtArea([bend()])
    let sum = 0
    boxes.forEach((a, i) => {
      sum += (a.x1 - a.x0) * (a.y1 - a.y0)
      for (const b of boxes.slice(i + 1)) expect(Math.min(a.x1, b.x1) > Math.max(a.x0, b.x0) && Math.min(a.y1, b.y1) > Math.max(a.y0, b.y0)).toBe(false)
    })
    expect(sum).toBeCloseTo(areaM2, 0)
  })

  it('a smaller share keeps whatever touches it, whole, and all of the sea', () => {
    const at = (x: number, y: number) => toLatLon({ x, y }, HERE)
    const f = (id: string, pts: PlanPoint[], over = {}) => ({ id, kind: 'building', ring: pts.map((p) => at(p.x, p.y)), ...over }) as unknown as OsmFeature
    const list = [f('in', box(20, 20)), f('edge', box(40, 40, 300, 0)), f('out', box(20, 20, 500, 0)), f('sea', box(9, 9, 5000, 0), { isSea: true })]
    const kept = trimToArea(list, areaBoxes(shrinkArea(squareArea(), 300), HERE)).map((x) => x.id)
    expect(kept).toEqual(['in', 'edge', 'sea'])
    expect(shrinkArea(squareArea(), 700)).toEqual(squareArea())
    expect(needsStrip([box(1000, 20)])).toBe(false)
    expect(needsStrip([box(1200, 20)])).toBe(true)
  })
})
