import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { partyWallIndex, type BuildingLike } from './building-mesh'
import { latLonToNormalized, metresToNormalized } from './geo-math'
import { hallCladding, hallWalls } from './hall-wall'
import { mallForm, shopWidths, type MallShape } from './mall-form'
import type { OsmFeature } from './osm-features'
import { markRetailPark, pavilionHeight } from './retail-park'
import { SkinSoup } from './skin-soup'

const at = (x: number, y: number) => ({ lat: 41.4 + y / 111_132, lon: 2.2 + x / (111_320 * Math.cos((41.4 * Math.PI) / 180)) })
const square = (x: number, y: number, w: number, d = w) => [at(x, y), at(x + w, y), at(x + w, y + d), at(x, y + d)]
const plot = { type: 'way', id: 1, tags: { landuse: 'retail', shop: 'mall' }, geometry: [...square(0, 0, 300), at(0, 0)] }
const house = (id: number, ring: ReturnType<typeof square>, tags: Record<string, string>, basis: 'guess' | 'levels' | 'height' = 'guess') => ({
  f: { id: `w${id}`, kind: 'building', ring, height: { heightM: 19, minHeightM: 0, estimated: basis === 'guess', basis }, style: { roofShape: 'flat', roofHeightM: 0 } } as unknown as OsmFeature, e: { type: 'way', id, tags, geometry: ring },
})
const mark = (h: ReturnType<typeof house>): OsmFeature => { markRetailPark([h.f], [plot, h.e]); return h.f }

describe('the small buildings of a shopping centre', () => {
  it('are pavilions, not blocks of flats', () => {
    const f = mark(house(2, square(20, 20, 18), { building: 'yes' }))
    expect(f.height.heightM).toBeLessThan(10); expect(f.height.estimated).toBe(true)
    expect(f.style).toMatchObject({ use: 'retail', mall: true, roofShape: 'flat' })
    expect(mark(house(3, square(20, 20, 6), { building: 'yes' })).height.heightM).toBeLessThan(4)
  })
  it.each([
    ['one off the plot', square(400, 0, 18), { building: 'yes' }, 'guess'], ['one with a height', square(20, 20, 18), { building: 'yes' }, 'levels'],
    ['a hotel by its name', square(20, 20, 18), { building: 'yes', name: 'Hotel' }, 'guess'], ['a petrol station', square(20, 20, 18), { building: 'yes', amenity: 'fuel' }, 'guess'],
    ['a shop in a street', square(400, 0, 18), { building: 'retail' }, 'guess'],
  ] as const)('leaves %s as it was', (_, ring, tags, basis) => {
    const f = mark(house(4, [...ring], { ...tags }, basis))
    expect(f.height.heightM).toBe(19); expect(f.style.mall).toBeUndefined()
  })
  it('makes a shed of a large shop nobody gave a height, wherever it is', () => {
    expect(mark(house(5, square(400, 0, 45), { building: 'retail' })).height.heightM).toBeLessThan(9)
  })
  it('is steady for an id, and differs between them', () => {
    expect(pavilionHeight('pavilion', 'w7')).toBe(pavilionHeight('pavilion', 'w7'))
    expect(new Set(Array.from({ length: 12 }, (_, i) => pavilionHeight('pavilion', `w${i}`))).size).toBeGreaterThan(8)
  })
})

describe('a hall of shops', () => {
  const shape = (seed: number): MallShape => ({ ring: [{ x: -30, y: -20 }, { x: 30, y: -20 }, { x: 30, y: 20 }, { x: -30, y: 20 }], holes: [], deckM: 9, topM: 10, roof: false, blocked: () => false, groundM: () => 0, street: (a, b) => (a.y === -20 && b.y === -20 ? 2 : 0), seed, fine: true })
  it('lets units of different widths that fill the row', () => {
    for (const s of [1, 5, 77]) { const w = shopWidths(60, s); expect(w.reduce((a, b) => a + b, 0)).toBeCloseTo(60); expect(Math.min(...w)).toBeGreaterThan(3) }
    expect(new Set(shopWidths(60, 5).map((w) => w.toFixed(1))).size).toBeGreaterThan(1)
    expect(shopWidths(4, 1)).toEqual([4])
  })
  it('is clad all round, and no two alike', () => {
    expect(new Set(Array.from({ length: 20 }, (_, i) => JSON.stringify(hallCladding(i).body.tone) + hallCladding(i).body.kind)).size).toBeGreaterThan(6)
    const s = new SkinSoup(); hallWalls(s, shape(3), () => false, []); s.pad()
    expect(s.fa.length).toBe((s.pos.length / 3) * 4)
    // Doors, grilles and gutters: more than four plain sides, and not a fortune.
    expect(s.pos.length / 9).toBeGreaterThan(80); expect(s.pos.length / 9).toBeLessThan(5000)
  })
  it('hangs nothing where a neighbour stands', () => {
    const s = new SkinSoup(); hallWalls(s, { ...shape(3), blocked: () => true }, () => false, [])
    expect(s.pos).toHaveLength(0)
  })
  it('is clad over a lower neighbour, from its roof up', () => {
    const s = new SkinSoup(); hallWalls(s, { ...shape(3), blocked: () => true, blockedTo: () => 4 }, () => false, [])
    expect(s.pos.length).toBeGreaterThan(0)
    for (let i = 2; i < s.pos.length; i += 3) expect(s.pos[i]).toBeGreaterThan(3.7)
  })
  it('stays within its roof and near its walls', () => {
    const s = mallForm(shape(8))
    for (let i = 0; i < s.pos.length; i += 3) { expect(Math.abs(s.pos[i])).toBeLessThan(33.5); expect(s.pos[i + 2]).toBeLessThan(10.3) }
  })
})

describe('the roof and the way in of a centre', () => {
  const ring = [{ x: -50, y: -30 }, { x: 50, y: -30 }, { x: 50, y: 30 }, { x: -50, y: 30 }]
  const form = (seed: number, fine = true) => mallForm({ seed, ring, holes: [], deckM: 9, topM: 10, roof: true, fine, blocked: () => false, groundM: () => 0, street: () => 0 })

  it('are not the same in every centre, and are the same twice in one', () => {
    const sizes = [...Array(12).keys()].map((s) => form(s).pos.length)
    expect(new Set(sizes).size).toBeGreaterThan(8)
    expect(form(4).pos).toEqual(form(4).pos)
  })
  it('stay light enough for a district, and lighter from afar', () => {
    for (let s = 0; s < 24; s++) {
      const near = form(s), far = form(s, false)
      expect(near.pos.length / 9).toBeLessThan(14_000)
      expect(far.pos.length / 9).toBeLessThan(near.pos.length / 9 * 0.6)
      expect(near.pos.every(Number.isFinite)).toBe(true)
      expect(near.fa.length).toBe((near.pos.length / 3) * 4)
    }
  })
  it('stand on the roof: nothing over the edge of it above the wall', () => {
    for (let s = 0; s < 24; s++) {
      const { pos } = form(s)
      // The way in may stand higher than the wall it is in, and sticks out of it.
      for (let i = 0; i < pos.length; i += 3) if (pos[i + 2] > 10.9 && Math.abs(pos[i + 1]) < 30) expect(Math.abs(pos[i])).toBeLessThan(50)
    }
  })
})

describe('what stands against a wall', () => {
  const box = (x0: number, x1: number, h: number, style = {}): BuildingLike => ({ ring: [[x0, 0], [x1, 0], [x1, 20], [x0, 20]].map(([x, y]) => ({ lat: 41 + y / 111_132, lon: 2 + x / 84_000 })), height: { heightM: h, minHeightM: 0, basis: 'height', estimated: false }, style: { roofShape: 'flat', ...style } }) as unknown as BuildingLike
  const wall = (list: BuildingLike[]): number => {
    const k = metresToNormalized(41), [a, b] = [list[0].ring[1], list[0].ring[2]].map((p) => { const n = latLonToNormalized(p.lat, p.lon); return new THREE.Vector2(n.nx, n.ny) })
    const party = partyWallIndex(list, k)
    expect(party.isParty(0, a, b)).toBe(party.topM(0, a, b) > 0)
    return party.topM(0, a, b)
  }
  it('tells how high a neighbour goes, and that a roof on posts is none', () => {
    expect(wall([box(0, 20, 12)])).toBe(0)
    expect(wall([box(0, 20, 12), box(20, 40, 5)])).toBe(5)
    expect(wall([box(0, 20, 12), box(20, 40, 5), box(20, 30, 8)])).toBe(8)
    expect(wall([box(0, 20, 12), box(20, 40, 5, { openCanopy: true })])).toBe(0)
  })
})
