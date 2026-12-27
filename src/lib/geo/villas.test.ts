import { describe, expect, it } from 'vitest'
import { fuseCatastro } from './catastro-fusion'
import type { CatastroBuilding } from './catastro-buildings'
import { buildingRegion } from './feature-variation'
import { houseRoof } from './house-families'
import { parseOsmFeatures, type LatLonPoint } from './osm-features'
import { houseVolumes, isLoneHouse, markVillas, villaFloorM, volumeFloorM, villaRoof, type VillaStyle } from './villas'

const LAT = 41, LON = 1.5, kx = 111_320 * Math.cos((LAT * Math.PI) / 180)
const box = (x: number, y: number, w: number, h: number): LatLonPoint[] => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]].map(([a, b]) => ({ lat: LAT + b / 111_132, lon: LON + a / kx }))
const part = (ring: LatLonPoint[], floors: number | undefined, i: number) => ({ id: `H_part${i}`, buildingId: 'H', ring, floorsAboveGround: floors })
const house: CatastroBuilding = {
  id: 'H', ring: box(0, 0, 14, 9), currentUse: '1_residential', floorsAboveGround: 2, numberOfBuildingUnits: 1, dateOfConstruction: '1985-01-01',
  // Two halves of two floors, a garage of one, a stair of three square metres, a yard nobody counted.
  parts: [part(box(0, 0, 5, 9), 2, 1), part(box(5.02, 0, 4.98, 9), 2, 2), part(box(10, 0, 4, 6), 1, 3), part(box(10, 6, 1.5, 2), 3, 4), part(box(11.5, 6, 2.5, 3), undefined, 5)],
}

describe('houseVolumes', () => {
  it('joins parts of one height and keeps the garage low', () => {
    const v = houseVolumes(house)!
    expect(v.map((q) => [q.floors, q.role])).toEqual([[2, 'main'], [1, 'low']])
  })
  it('knows a lone house from flats, a shed and a school', () => {
    expect(isLoneHouse(house)).toBe(true)
    expect(isLoneHouse({ ...house, numberOfBuildingUnits: 12 })).toBe(false)
    expect(isLoneHouse({ ...house, floorsAboveGround: 5 })).toBe(false)
    expect(isLoneHouse({ ...house, currentUse: '4_3_publicServices' })).toBe(false)
    expect(isLoneHouse({ ...house, ring: box(0, 0, 40, 20) })).toBe(false)
  })
})

describe('a house of the cadastre on the map', () => {
  const { extra, prov, catastroOnly } = fuseCatastro({ elements: [], overture: [], catastro: [house], sources: { osm: 0, catastro: 1 } })
  const all = parseOsmFeatures({ elements: extra }).filter((f) => f.kind === 'building')

  it('comes in volumes as high as their own floors, one house to the count', () => {
    expect(catastroOnly).toBe(1)
    expect(all.map((f) => f.height.heightM).sort()).toEqual([3, 6])
    for (const f of all) { expect(f.style.use).toBe('house'); expect(prov.has(f.id)).toBe(true); expect(f.style.villa).toMatchObject({ of: 'H', year: 1985, estimated: true }); expect(f.style.villa!.all).toHaveLength(2) }
  })
  it('counts once, whole, in what the district teaches about heights', () => {
    const sheds = { ...house, parts: [...house.parts!, part(box(20, 0, 4, 4), 1, 6), part(box(26, 0, 4, 4), 1, 7)] }
    const many = Array.from({ length: 10 }, (_, i) => { const go = (r: LatLonPoint[]): LatLonPoint[] => r.map((p) => ({ lat: p.lat + i * 0.0004, lon: p.lon })); return { ...sheds, id: `H${i}`, ring: go(sheds.ring), parts: sheds.parts.map((p) => ({ ...p, buildingId: `H${i}`, ring: go(p.ring) })) } })
    const r = box(200, 0, 40, 20), untold = { type: 'way', id: 9, tags: { building: 'yes' }, geometry: [...r, r[0]] }
    const { extra } = fuseCatastro({ elements: [], overture: [], catastro: many, sources: { catastro: 1 } })
    expect(parseOsmFeatures({ elements: [untold, ...extra] }).find((f) => f.id === 'w9')!.height.heightM).toBe(6)
  })
  it('leaves a block of flats as it was', () => {
    const flats = fuseCatastro({ elements: [], overture: [], catastro: [{ ...house, numberOfBuildingUnits: 12 }], sources: { catastro: 1 } }).extra
    expect(flats).toHaveLength(1)
    expect(flats[0].tags['building']).toBe('residential')
  })
  it('takes a small house of the map for one too, and only where houses are built this way', () => {
    const way = { type: 'way', id: 5, tags: { building: 'house' }, geometry: [...box(0, 0, 10, 9), box(0, 0, 10, 9)[0]] }
    const f = parseOsmFeatures({ elements: [way] }).filter((q) => q.kind === 'building')
    expect(f[0].style.villa?.of).toBe('w5')
    delete f[0].style.villa
    markVillas(f, [way], () => 'northern-europe')
    expect(f[0].style.villa).toBeUndefined()
  })
})

describe('villaRoof', () => {
  it('has tiles on most of the houses of 1985 and flat tops on many of 2015', () => {
    const roof = (v: VillaStyle): string => villaRoof(houseRoof({ id: v.of, use: 'house', region: 'mediterranean', country: 'other', areaM2: 90, heightM: 6, attached: 0, holes: false }), v, 90).shape
    const flat = (year: number): number => Array.from({ length: 200 }, (_, i) => roof({ of: `H${i}`, role: 'main', year, estimated: true })).filter((s) => s === 'flat').length
    expect(flat(1985)).toBeLessThan(30)
    expect(flat(2015)).toBeGreaterThan(70)
    expect(buildingRegion(LAT, LON)).toBe('mediterranean')
  })
})

describe('villaFloorM', () => {
  it('neither buries the back of a house nor leaves its front in the air', () => {
    expect(villaFloorM(100, 100.2)).toBe(100)
    expect(villaFloorM(100, 102)).toBeCloseTo(101.65)
    expect(villaFloorM(100, 108)).toBeCloseTo(103.3)
  })
})

describe('volumeFloorM', () => {
  it('leaves a volume with the house until the hill would cover it, then steps by storeys', () => {
    expect(volumeFloorM(100, 100.5, 3)).toBe(100)
    expect(volumeFloorM(103.3, 108, 6)).toBeCloseTo(106.3)
    expect(volumeFloorM(103.3, 108, 3)).toBeCloseTo(109.3)
    expect(volumeFloorM(103.3, 104, 3)).toBeCloseTo(103.3)
  })
})
