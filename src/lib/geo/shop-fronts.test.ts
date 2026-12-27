import { describe, expect, it } from 'vitest'
import { shopFronts, shopTrade } from './shop-fronts'

const LAT = 41.4, LON = 2.17, KX = 111_320 * Math.cos((LAT * Math.PI) / 180), KY = 111_132
const ll = (x: number, y: number): { lat: number; lon: number } => ({ lat: LAT + y / KY, lon: LON + x / KX })
const way = (id: number, pts: Array<[number, number]>, tags: Record<string, string>): unknown => ({ type: 'way', id, tags, geometry: pts.map(([x, y]) => ll(x, y)) })
const shop = (id: number, x: number, y: number, tags: Record<string, string> = { shop: 'bakery' }): unknown => ({ type: 'node', id, tags, ...ll(x, y) })
const house = way(1, [[0, 0], [20, 0], [20, 14], [0, 14], [0, 0]], { building: 'yes' })
const street = way(2, [[-30, -8], [50, -8]], { highway: 'residential' })
const at = (f: { point?: { lat: number; lon: number } }): [number, number] => [(f.point!.lon - LON) * KX, (f.point!.lat - LAT) * KY]

describe('shopFronts', () => {
  it('opens a shop in the wall that has the street before it', () => {
    // Nearer to the back wall than to the street's.
    const [f] = shopFronts([house, street, shop(5, 9, 8)])
    const [x, y] = at(f)
    expect(x).toBeCloseTo(9, 1); expect(y).toBeCloseTo(0, 1)
    expect(f.style.shopFront!.outDeg).toBeCloseTo(180, 0)
    expect(f.style.shopFront!.trade).toBe('fresh')
  })
  it('takes one mapped just before its own door', () => {
    expect(at(shopFronts([house, street, shop(5, 9, -1.5)])[0])[1]).toBeCloseTo(0, 1)
  })
  it('has nothing upstairs, in a kiosk on a square, or where no street passes', () => {
    expect(shopFronts([house, street, shop(5, 9, 3, { shop: 'bakery', level: '1' })])).toHaveLength(0)
    expect(shopFronts([house, street, shop(5, 9, -7)])).toHaveLength(0)
    expect(shopFronts([house, shop(5, 9, 3)])).toHaveLength(0)
  })
  it('does not open into the house next door', () => {
    const next = way(3, [[0, -14], [20, -14], [20, 0], [0, 0], [0, -14]], { building: 'yes' })
    for (const f of shopFronts([house, next, way(2, [[-30, -20], [50, -20]], { highway: 'residential' }), way(4, [[-3, -30], [-3, 30]], { highway: 'service' }), shop(5, 6, 1)])) expect(at(f)[1]).toBeGreaterThan(0.1)
  })
  it('knows a trade, an empty shop, and what is no shop front', () => {
    expect(shopTrade({ amenity: 'restaurant' })?.trade).toBe('table')
    expect(shopTrade({ shop: 'vacant' })?.shut).toBe(true)
    expect(shopTrade({ shop: 'mall' })).toBeNull()
    expect(shopTrade({ amenity: 'bench' })).toBeNull()
  })
})
