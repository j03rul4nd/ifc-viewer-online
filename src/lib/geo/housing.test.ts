import { describe, expect, it } from 'vitest'
import { buildBuildingsGeometry } from './building-mesh'
import { blockNumber, housingCulture, housingFamily, type HousingShape, type PlanBox } from './housing-estates'
import { housingFront, housingSide, housingTypology, YARD_GROUND_M } from './housing-front'
import { ReliefKit, type ReliefWall } from './house-relief'
import { OBJECT_TYPES, typeOf } from './map-object-info'
import { parseOsmFeatures, type OsmFeature } from './osm-features'

const box = (long: number, deep: number, area = long * deep): PlanBox => ({ u: { x: 1, y: 0 }, long, deep, c: { x: 0, y: 0 }, area })
const shape = (o: Partial<HousingShape> & { own: PlanBox }): HousingShape => ({
  use: 'apartments', terrace: false, slab: o.own, pieces: 1, hemmed: false, even: true, holes: false, pitched: false, modern: false, ...o,
})

describe('which family a block of flats is of', () => {
  it('tells a free-standing slab from a plot between party walls, in the south', () => {
    expect(housingFamily('south', shape({ own: box(80, 12), levels: 14 }))).toBe('bloc-es')
    expect(housingFamily('south', shape({ own: box(80, 12), levels: 14, hemmed: true }))).toBeNull()
    expect(housingFamily('south', shape({ own: box(12, 26), levels: 6 }))).toBeNull()
    expect(housingFamily('south', shape({ own: box(20, 18), levels: 12 }))).toBe('bloc-es')
  })
  it('knows a danchi by its long thin plan, and leaves a small block alone', () => {
    expect(housingFamily('japan', shape({ own: box(78, 10) }))).toBe('danchi')
    expect(housingFamily('japan', shape({ own: box(24, 18), levels: 8 }))).toBeNull()
  })
  it('sorts the slabs, estates and blocks of Germany by storeys, roof, period and what they touch', () => {
    const own = box(60, 11)
    expect(housingFamily('central', shape({ own, levels: 4 }))).toBe('zeile')
    expect(housingFamily('central', shape({ own, levels: 6 }))).toBe('platte')
    expect(housingFamily('central', shape({ own, levels: 3, modern: true }))).toBe('siedlung')
    expect(housingFamily('central', shape({ own: box(22, 14), slab: box(120, 90, 6000), pieces: 24, levels: 5 }))).toBe('blockrand')
    expect(housingFamily('central', shape({ own: box(22, 14), slab: box(120, 90, 6000), pieces: 24, levels: 3 }))).toBe('siedlung')
    expect(housingFamily('central', shape({ own: box(36, 9), use: 'house', terrace: true, levels: 2 }))).toBe('reihe')
  })
  it('sees a row of houses whether it is drawn as one building or house by house', () => {
    const house = { use: 'house' as const, levels: 2, own: box(9, 6), slab: box(48, 9), pieces: 8 }
    expect(housingFamily('central', shape(house))).toBe('reihe')
    expect(housingFamily('central', shape({ ...house, slab: box(12, 9), pieces: 2 }))).toBeNull()
  })
  it('says nothing where the way of building is not known', () => {
    expect(housingCulture(40.7, -74)).toBeNull()
    expect(housingCulture(51.5, -0.12)).toBeNull()
    expect(housingCulture(52.37, 4.88)).toBeNull()
    expect([housingCulture(41.35, 2.11), housingCulture(35.79, 139.66), housingCulture(52.45, 13.45)]).toEqual(['south', 'japan', 'central'])
  })
  it('reads the number of a block out of its own name only', () => {
    expect(blockNumber('高島平第三住宅8号棟')).toBe(8)
    expect(blockNumber('第一住宅１２号棟')).toBe(12)
    expect(blockNumber('高島平 2丁目')).toBeUndefined()
  })
})

// ── A slab on its own ground, as the map has it ───────────────────────────────
const at = { lat: 52.45, lon: 13.45 }, ky = 111_320, kx = ky * Math.cos((at.lat * Math.PI) / 180)
const ll = (x: number, y: number): { lat: number; lon: number } => ({ lat: Math.round((at.lat + y / ky) * 1e7) / 1e7, lon: Math.round((at.lon + x / kx) * 1e7) / 1e7 })
const ring = (...p: Array<[number, number]>): Array<{ lat: number; lon: number }> => [...p, p[0]].map(([x, y]) => ll(x, y))
const slab = { type: 'way', id: 1, tags: { building: 'apartments', 'building:levels': '4' }, geometry: ring([0, 0], [60, 0], [60, 11], [0, 11]) }
const path = { type: 'way', id: 2, tags: { highway: 'footway' }, geometry: [ll(-20, -12), ll(80, -12)] }
const read = (...extra: unknown[]): OsmFeature[] => parseOsmFeatures({ elements: [slab, path, ...extra] })
const housing = (f: OsmFeature[]) => f.find((x) => x.id === 'w1')!.style.housing!

describe('a slab read from the map', () => {
  it('has its stairs on the side a way passes, one to every sixteen metres or so', () => {
    const h = housing(read())
    expect(h.family).toBe('zeile')
    expect(h.face.y).toBeCloseTo(-1, 3)
    expect(h.doors).toHaveLength(4)
    expect(h.mapped).toBeUndefined()
  })
  it('goes in where somebody mapped the entrances, whatever way is nearer', () => {
    const doors = [12, 45].map((x, i) => ({ type: 'node', id: 10 + i, tags: { entrance: 'staircase' }, ...ll(x, 11) }))
    const own = { ...slab, geometry: ring([0, 0], [60, 0], [60, 11], [45, 11], [12, 11], [0, 11]) }
    const h = housing(parseOsmFeatures({ elements: [own, path, ...doors] }))
    expect(h.face.y).toBeCloseTo(1, 3)
    expect(h.mapped).toBe(true)
    expect(h.doors.map((d) => Math.round((d.lon - at.lon) * kx)).sort()).toEqual([12, 45])
  })
  it('stamps what it adds round it as the viewer own, and a mapped stand as mapped', () => {
    const f = read({ type: 'node', id: 30, tags: { amenity: 'bicycle_parking', capacity: '10' }, ...ll(30, -8) })
    const added = f.filter((x) => x.id.startsWith('yard-'))
    expect(added.some((x) => x.kind === 'road')).toBe(true)
    expect(added.some((x) => x.style.barrier === 'hedge')).toBe(true)
    expect(added.every((x) => x.prov?.cls === 'visual-only')).toBe(true)
    const stand = f.find((x) => x.id === 'n30')!
    expect(stand.style.yard?.what).toBe('bikes')
    expect(stand.prov?.cls).toBe('observed')
    // Nobody invents a second one beside it.
    expect(added.some((x) => x.style.yard?.what === 'bikes' && Math.hypot((x.point!.lon - at.lon) * kx - 30, (x.point!.lat - at.lat) * ky + 8) < 12)).toBe(false)
  })
  it('hands the family down to the pieces of a slab, and tells its halls and stairs apart', () => {
    const elements = [
      { type: 'way', id: 1, tags: { building: 'apartments', 'building:levels': '14' }, geometry: ring([0, 0], [80, 0], [80, 12], [0, 12]).map((p) => ({ lat: p.lat - 11.1, lon: p.lon - 11.34 })) },
      { type: 'way', id: 2, tags: { 'building:part': 'yes', 'building:levels': '13' }, geometry: ring([0, 3], [80, 3], [80, 12], [0, 12]).map((p) => ({ lat: p.lat - 11.1, lon: p.lon - 11.34 })) },
      { type: 'way', id: 3, tags: { 'building:part': 'yes', 'building:levels': '1' }, geometry: ring([10, 0], [15, 0], [15, 3], [10, 3]).map((p) => ({ lat: p.lat - 11.1, lon: p.lon - 11.34 })) },
      { type: 'way', id: 4, tags: { 'building:part': 'yes', 'building:levels': '14' }, geometry: ring([15, 0], [80, 0], [80, 3], [15, 3]).map((p) => ({ lat: p.lat - 11.1, lon: p.lon - 11.34 })) },
    ]
    const f = parseOsmFeatures({ elements })
    const of = (id: string) => f.find((x) => x.id === id)?.style.housing
    expect(of('w2')?.family).toBe('bloc-es')
    expect(of('w2')?.doors).toHaveLength(0)
    expect(of('w3')?.piece).toBe('hall')
    expect(of('w4')?.piece).toBeUndefined()
  })
})

it('names a bicycle stand where one is pressed, in words every language has', () => {
  const stand = read({ type: 'node', id: 30, tags: { amenity: 'bicycle_parking' }, ...ll(30, -8) }).find((x) => x.id === 'n30')!
  expect(typeOf(stand)).toBe('bikeStand')
  expect(OBJECT_TYPES).toEqual(expect.arrayContaining(['bikeStand', 'bins', 'clothesLine']))
})

it('plants the lawn behind a block only where nobody mapped its trees', () => {
  const trees = (f: OsmFeature[]) => f.filter((x) => x.kind === 'tree' && x.id.startsWith('yard-'))
  expect(trees(read()).length).toBeGreaterThan(1)
  expect(trees(read(...[5, 25, 45].map((x, i) => ({ type: 'node', id: 40 + i, tags: { natural: 'tree' }, ...ll(x, 20) }))))).toHaveLength(0)
})

it('keeps a ground floor of flats clear of the height from which the shader paints shops', () => {
  // At exactly 3.3 m rounding decides pixel by pixel, and the wall sparkles.
  for (const f of ['bloc-es', 'danchi', 'platte', 'zeile', 'siedlung', 'blockrand', 'reihe'] as const) expect(housingTypology({ family: f } as never).groundFloorM).toBeLessThan(3.25)
  expect(YARD_GROUND_M).toBeLessThan(3.25)
})

describe('the front', () => {
  const wall = (o: Partial<ReliefWall> = {}): ReliefWall => ({
    a: { x: 0, y: 0 }, b: { x: 60, y: 0 }, u0: 0, lengthM: 60, bayM: 3, windowM: 1.5, groundM: 3.1, storeyM: 2.75, topM: 15, wallTopM: 14.35, style: 1,
    balconies: true, flatRoof: true, wall: [0.5, 0.5, 0.5], seed: 'x', family: 'street', front: true, ...o,
  })
  const h = { family: 'zeile' as const, face: { x: 0, y: -1 }, doors: [], slab: 'x' }
  it('has balconies on the side of the rooms, none on the stairs, and blank ends', () => {
    expect(housingSide(h, { x: 0, y: -1 }, 60, false)).toBe('entry')
    expect(housingSide(h, { x: 0, y: 1 }, 60, false)).toBe('living')
    expect(housingSide(h, { x: 1, y: 0 }, 11, false)).toBe('gable')
    const kit = new ReliefKit(), back = new ReliefKit(), end = new ReliefKit()
    housingFront(kit, wall(), h, 'living', []); housingFront(back, wall({ balconies: false }), h, 'entry', [8, 30, 52]); housingFront(end, wall({ b: { x: 11, y: 0 }, lengthM: 11, bayM: 0 }), h, 'gable', [])
    expect(kit.balconies.length).toBeGreaterThan(0)
    expect(back.balconies).toHaveLength(0)
    expect(back.bold.length).toBeGreaterThan(end.bold.length)
    for (const k of [kit, back, end]) for (const l of [k.fine, k.bold, k.balconies]) expect(l.every(Number.isFinite)).toBe(true)
  })
  it('moves the way in to the next bay where a garage has its own, and never puts two in one', () => {
    // Boxes of the door's hood: the only ones that deep at that height on the side of the stairs.
    const hoods = (o: Partial<ReliefWall>, doors: number[], fam = h): number[] => {
      const kit = new ReliefKit(), out: number[] = []
      housingFront(kit, wall({ balconies: false, ...o }), fam, 'entry', doors)
      for (let i = 0; i < kit.bold.length; i += 11) if (Math.abs(kit.bold[i + 2] - 2.74) < 0.01 && kit.bold[i + 6] > 1) out.push(kit.bold[i])
      return out
    }
    expect(hoods({}, [31.5]).map(Math.round)).toEqual([32])
    const moved = hoods({ taken: [[30, 33]] }, [31.5])
    expect(moved).toHaveLength(1)
    expect(moved[0] < 30 || moved[0] > 33).toBe(true)
    expect(hoods({}, [31, 32])).toHaveLength(1)
    // And nothing of the wall's foot stands in the hole.
    const kit = new ReliefKit()
    housingFront(kit, wall({ balconies: false, taken: [[30, 33]] }), h, 'entry', [31.5])
    for (let i = 0; i < kit.bold.length; i += 11) if (kit.bold[i + 2] < 1) expect(kit.bold[i] - kit.bold[i + 5] / 2 > 32.9 || kit.bold[i] + kit.bold[i + 5] / 2 < 30.1).toBe(true)
  })
  it('builds the same twice, and paints a number only where there is one', () => {
    const end = (number?: number): number => { const kit = new ReliefKit(); housingFront(kit, wall({ b: { x: 11, y: 0 }, lengthM: 11, bayM: 0, topM: 32, wallTopM: 31 }), { ...h, family: 'danchi', number }, 'gable', []); return kit.bold.length }
    expect(end(8)).toBe(end(8))
    expect(end(8)).toBeGreaterThan(end())
  })
  it('stays inside the one mesh and the one kit of the district', () => {
    const f = read()
    const fp = f.filter((x) => x.kind === 'building').map((x) => ({ id: x.id, ring: x.ring!, height: x.height, style: x.style }))
    const built = buildBuildingsGeometry(fp, { anchorLat: at.lat, anchorLon: at.lon, detail: 'detailed', lit: true, localOrigin: true, genericFacades: true, relief: true, yards: f.filter((x) => x.style.yard) })!
    expect(built.count).toBe(1)
    expect(built.relief!.fine.length + built.relief!.bold.length).toBeGreaterThan(100 * 11)
    // A discreet context has none of it.
    expect(buildBuildingsGeometry(fp, { anchorLat: at.lat, anchorLon: at.lon, detail: 'detailed', lit: true, localOrigin: true, genericFacades: true, relief: true, contextTone: 'neutral' })!.relief).toBeUndefined()
  })
})
