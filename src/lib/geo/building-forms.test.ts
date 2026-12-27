import { SKIN } from './store-skin-shader'
import { describe, expect, it } from 'vitest'
import { deckPlan, deckSpots, parkingDecks } from './parking-decks'
import { entranceSides, freeStretches, mallForm } from './mall-form'
import { isDeckBuilding, markBuildingKinds } from './building-kinds'
import { outlineRemainder } from './building-parts'
import { parseOsmFeatures } from './osm-features'
import { buildBuildingsGeometry } from './building-mesh'
import type { Soup } from './building-soup'

const box = (l: number, w: number, x = 0, y = 0): Array<{ x: number; y: number }> => [{ x: x - l / 2, y: y - w / 2 }, { x: x + l / 2, y: y - w / 2 }, { x: x + l / 2, y: y + w / 2 }, { x: x - l / 2, y: y + w / 2 }]
const LAT = 41.4, LON = 2.17, KX = 111_320 * Math.cos((LAT * Math.PI) / 180), KY = 111_132
const geo = (r: ReadonlyArray<{ x: number; y: number }>): Array<{ lat: number; lon: number }> => [...r, r[0]].map((p) => ({ lat: LAT + p.y / KY, lon: LON + p.x / KX }))
const way = (id: number, r: ReadonlyArray<{ x: number; y: number }>, tags: Record<string, string>): object => ({ type: 'way', id, tags, geometry: geo(r) })
const zs = (s: Soup): number[] => s.pos.filter((_, i) => i % 3 === 2)

describe('parkingDecks', () => {
  const plan = deckPlan(14.5, 5)
  const soup = parkingDecks(box(60, 32), [], plan, 1, 6)
  it('has a floor per level and stands no taller than its stair', () => {
    expect(plan).toMatchObject({ levels: 5, roof: true })
    expect(Math.max(...zs(soup))).toBeLessThan(5 * plan.storeyM + 1)
    expect(soup.pos.every(Number.isFinite)).toBe(true)
  })
  it('is open between the decks', () => {
    // No outer wall between a parapet and the slab over it.
    const gap = plan.storeyM + 1.05 + (plan.storeyM - 0.32 - 1.05) / 2
    for (let i = 0; i < soup.pos.length; i += 9) {
      const y = [soup.pos[i + 1], soup.pos[i + 4], soup.pos[i + 7]], z = [soup.pos[i + 2], soup.pos[i + 5], soup.pos[i + 8]]
      if (y.every((v) => Math.abs(v + 16) < 0.01)) expect(Math.min(...z) < gap && Math.max(...z) > gap).toBe(false)
    }
  })
  it('parks on every deck, the roof first, all inside the outline', () => {
    const spots = deckSpots(box(60, 32), [], plan)
    expect(spots[0].z).toBeCloseTo(4 * plan.storeyM)
    expect(new Set(spots.map((s) => s.z)).size).toBe(5)
    expect(spots.every((s) => Math.abs(s.x) < 30 && Math.abs(s.y) < 16)).toBe(true)
  })
  it('costs what a building may', () => { expect(soup.pos.length / 9).toBeLessThan(2500) })
})

describe('mallForm', () => {
  const m = { ring: box(120, 60), holes: [], deckM: 11, topM: 12, roof: true, blocked: () => false, groundM: () => 0 }
  it('puts two ways in on opposite long walls', () => {
    const [a, b] = entranceSides(m)
    expect(a.n.y * b.n.y).toBeLessThan(0)
  })
  it('has shops only along a street, clear of its way in and of what stands there', () => {
    const plain = mallForm(m).pos.length, windows = (q: { fb: number[] }): number => q.fb.filter((v, i) => i % 4 === 0 && v === SKIN.display).length
    // Its walls are clad all the same: what is missing is the shop windows.
    expect(windows(mallForm({ ...m, street: () => 0, fine: true }))).toBe(windows(mallForm(m)))
    expect(windows(mallForm({ ...m, street: () => 2, fine: true }))).toBeGreaterThan(windows(mallForm(m)) * 4)
    const s = mallForm({ ...m, street: () => 2, fine: true })
    expect(s.pos.length).toBeGreaterThan(plain)
    expect(s.fa).toHaveLength((s.pos.length / 3) * 4)
    expect(s.pos.every(Number.isFinite)).toBe(true)
    expect(freeStretches(0, 20, [[12, 14], [-2, 3], [13, 16]])).toEqual([[3, 12], [16, 20]])
  })
  it('puts none where another building stands against the wall', () => { expect(entranceSides({ ...m, blocked: () => true })).toHaveLength(0) })
  it('keeps skylight and plant over its own roof', () => {
    const s = mallForm(m)
    for (let i = 0; i < s.pos.length; i += 3) if (s.pos[i + 2] > 12) { expect(Math.abs(s.pos[i])).toBeLessThan(60); expect(Math.abs(s.pos[i + 1])).toBeLessThan(30) }
    expect(s.pos.length / 9).toBeLessThan(2500)
  })
})

describe('building kinds', () => {
  it('knows a garage from the pavilion over its stair', () => {
    expect(isDeckBuilding({ building: 'yes', parking: 'multi-storey' })).toBe(true)
    expect(isDeckBuilding({ building: 'parking', access: 'foot' })).toBe(false)
    expect(isDeckBuilding({ building: 'yes', parking: 'underground' })).toBe(false)
  })
  it('takes a centre mapped as a plot to its buildings, and leaves the hotel in it', () => {
    const f = parseOsmFeatures({ elements: [
      way(1, box(200, 200), { landuse: 'retail', shop: 'mall' }), way(2, box(60, 40, -50), { building: 'yes', 'building:levels:underground': '2' }), way(3, box(40, 30, 50), { building: 'hotel' })] })
    expect(f.find((x) => x.id === 'w2')?.style).toMatchObject({ mall: true, use: 'retail', undergroundLevels: 2 })
    expect(f.find((x) => x.id === 'w3')?.style.mall).toBeUndefined()
    markBuildingKinds([], [])
  })
})

describe('a building its parts describe only in part', () => {
  const store = [way(1, box(100, 60), { building: 'retail', 'building:levels': '7' }), way(2, box(20, 60, -40), { 'building:part': 'yes', 'building:levels': '1' })]
  it('keeps its stated height where no part is', () => {
    const f = parseOsmFeatures({ elements: store }), rest = f.find((x) => x.id === 'w1')!
    expect(rest.height.heightM).toBeGreaterThan(18)
    // …and is not standing round the low wing.
    expect(Math.min(...rest.ring!.map((p) => (p.lon - LON) * KX))).toBeGreaterThan(-31)
  })
  it('gives nothing back for the slack between two drawings', () => {
    expect(outlineRemainder(box(20, 20), [], [box(19.4, 19.4)])).toHaveLength(0)
  })
  it('draws all of them', () => {
    const f = parseOsmFeatures({ elements: [...store, way(5, box(60, 32, 200), { building: 'parking', parking: 'multi-storey', 'building:levels': '4' })] })
    const made = buildBuildingsGeometry(f.map((x) => ({ ...x, ring: x.ring! })), { anchorLat: LAT, anchorLon: LON, detail: 'detailed', lit: true, genericFacades: true, localOrigin: true })!
    expect(made.count).toBe(3)
    const n = made.geometry.getAttribute('position').count
    for (const a of ['normal', 'color', 'aTopH', 'aFacA', 'aFacB', 'aFacC']) expect(made.geometry.getAttribute(a).count).toBe(n)
    expect([...made.geometry.getAttribute('position').array].every(Number.isFinite)).toBe(true)
  })
})

describe('buildings of a station', () => {
  const read = (tags: Record<string, string>, l = 60, w = 42) => parseOsmFeatures({ elements: [way(9, box(l, w), tags)] }).find((f) => f.kind === 'building')!
  it('knows a hall from a house by the line', () => {
    expect(read({ building: 'train_station' }).style.stationHall).toBe(true)
    expect(read({ building: 'train_station' }, 14, 10).style.stationHall).toBeUndefined()
  })
  it('puts a room of an upper floor up there, unless its height is mapped', () => {
    const f = read({ building: 'yes', indoor: 'room', layer: '1', level: '3' })
    expect(f.height.minHeightM).toBeGreaterThan(10)
    expect(f.height.heightM - f.height.minHeightM!).toBeLessThan(6)
    expect(f.height.estimated).toBe(true)
    expect(read({ building: 'yes', indoor: 'room', level: '3', height: '20' }).height).toMatchObject({ heightM: 20, minHeightM: 0 })
    expect(read({ building: 'yes', level: '3' }).height.minHeightM).toBe(0)
  })
})
