import { describe, expect, it } from 'vitest'
import { buildBuildingsGeometry, type BuildingLike } from './building-mesh'
import { Soup, type P2 } from './building-soup'
import { DUTCH_GABLES, dutchGable, gableOutline } from './dutch-gable'
import { housePlan, type HousePlanInput } from './house-build'
import { houseCountry, houseRoof, roofCovering, type HouseInput, lowHouses } from './house-families'
import { BALCONY_STRIDE, BOX_STRIDE } from './house-relief'
import { streetBefore, streetFinder } from './house-streets'
import { parseRoofShape, resolveFeatureStyle } from './osm-features'
import { setBack } from './roof-terrace'
import { ringAreaM2 } from './roof-form'

const R = (...c: Array<[number, number]>): P2[] => c.map(([x, y]) => ({ x, y }))
const guess = (over: Partial<HouseInput>): HouseInput => ({ id: 'w1', use: 'house', region: 'northern-europe', country: 'gb', areaM2: 55, heightM: 9, attached: 0.5, holes: false, ...over })
const plan = (over: Partial<HousePlanInput>): ReturnType<typeof housePlan> => housePlan({
  id: 'w1', ring: R([0, 0], [6, 0], [6, 11], [0, 11]), shape: 'gabled', house: houseRoof(guess({})), heightM: 9, footM: 0, onTop: false,
  wall: [0.5, 0.5, 0.5], roof: [0.3, 0.3, 0.3], trims: true, extras: true, ...over,
})

it('gives every covering a whole colour', () => {
  for (const m of ['roof_tiles', 'slate', 'zinc', 'copper', 'asphalt_shingle', 'eternit', 'thatch', 'wood', 'concrete', 'stone', 'grass']) {
    for (const region of ['northern-europe', 'mediterranean', 'east-asia'] as const) for (const id of ['a', 'b', 'c', 'd', 'e', 'f']) {
      const c = roofCovering(m, region, id)!
      expect(c.length === 3 && c.every(Number.isFinite)).toBe(true)
    }
  }
})

describe('how high a house stands', () => {
  it('keeps a measured height as the height of the ridge', () => {
    const p = plan({ riseM: 3 })!
    expect(p.ridgeM).toBeCloseTo(9); expect(p.eaveM).toBeCloseTo(6)
  })
  it('stands the roof on counted storeys', () => {
    const p = plan({ onTop: true })!
    expect(p.eaveM).toBeCloseTo(9); expect(p.ridgeM).toBeGreaterThan(10)
  })
  it('has no answer for a dome or a crossed outline, instead of a broken one', () => {
    expect(plan({ shape: 'dome' })).toBeNull()
    expect(plan({ ring: R([0, 0], [10, 10], [10, 0], [0, 10]) })).toBeNull()
  })
})

describe('house families', () => {
  it('go by country, size and neighbours', () => {
    expect(houseRoof(guess({})).family).toBe('terrace-gb')
    expect(houseRoof(guess({ country: 'nl', use: 'apartments', heightM: 14 })).family).toBe('canal-nl')
    expect(houseRoof(guess({ country: 'jp', region: 'east-asia', use: undefined, heightM: 7 })).family).toBe('house-jp')
    expect(houseRoof(guess({ country: 'us', region: 'north-america', use: undefined, areaM2: 160, attached: 0 })).family).toBe('house-us')
    expect(houseRoof(guess({ country: 'us', region: 'north-america', use: undefined, areaM2: 160, heightM: 11 })).family).toBe('row-us')
    expect(houseRoof(guess({ country: 'us', region: 'north-america', use: undefined, areaM2: 2000, heightM: 30 })).shape).toBe('flat')
    expect(houseRoof(guess({ holes: true })).shape).toBe('flat')
  })
  it('knows a few countries and says "other" for the rest', () => {
    expect(houseCountry(51.5, -0.2)).toBe('gb'); expect(houseCountry(52.37, 4.88)).toBe('nl')
    expect(houseCountry(35.64, 139.66)).toBe('jp'); expect(houseCountry(41.39, 2.16)).toBe('other')
  })
})

describe('the gable of a canal house', () => {
  it('always hides the roof behind it and never folds back', () => {
    for (const kind of DUTCH_GABLES) for (const [w, rise] of [[4, 2.2], [5.5, 3], [9, 4.6]]) {
      const half = gableOutline(kind, w, rise)
      for (const [x, y] of half) if (y > 0) expect(y).toBeGreaterThanOrEqual(Math.min(rise, rise * (1 - x / (w / 2))) - 0.02)
      for (let i = 1; i < half.length; i++) expect(half[i][1]).toBeGreaterThanOrEqual(half[i - 1][1] - 1e-6)
      expect(half[half.length - 1][0]).toBeLessThan(w / 2)
      const s = new Soup()
      dutchGable(s, { x: 0, y: 0 }, { x: w, y: 0 }, 10, rise, kind, [0.3, 0.2, 0.1], [0.6, 0.6, 0.6])
      expect(s.pos.every(Number.isFinite)).toBe(true)
    }
  })
})

describe('where the street is', () => {
  const find = streetFinder([[{ x: -50, y: -10 }, { x: 60, y: -10 }]])
  it('is before the wall that looks at it, and not behind the others', () => {
    expect(streetBefore(find, 3, 0, 0, -1)).toBeCloseTo(8.5)
    expect(streetBefore(find, 3, 11, 0, 1)).toBe(Infinity)
    expect(streetBefore(find, 6, 5, 1, 0)).toBe(Infinity)
  })
})

describe('a floor set back', () => {
  it('leaves a terrace before open walls and none at shared ones', () => {
    const r = setBack(R([0, 0], [12, 0], [12, 14], [0, 14]), [false, true, false, true], 3)!
    expect(ringAreaM2(r)).toBeCloseTo(12 * 8, 0)
  })
  it('is not built on a plot with no room for it', () => {
    expect(setBack(R([0, 0], [6, 0], [6, 7], [0, 7]), [false, false, false, false], 3)).toBeNull()
  })
})

describe('the shapes of roof:shape', () => {
  it('each have their own form', () => {
    expect(parseRoofShape('half-hipped')).toBe('half-hipped'); expect(parseRoofShape('saltbox')).toBe('saltbox')
    expect(parseRoofShape('quadruple_saltbox')).toBe('truncated'); expect(parseRoofShape('round')).toBe('barrel')
  })
})

describe('the near district', () => {
  const lat = 52.3745, lon = 4.8821, y1 = 1 / 111_320, x1 = 1 / (111_320 * Math.cos((lat * Math.PI) / 180))
  const row: BuildingLike[] = Array.from({ length: 6 }, (_, i) => ({
    id: `way/${i}`, ring: [[0, 0], [5.5, 0], [5.5, 12], [0, 12]].map(([x, y]) => ({ lat: lat + y * y1, lon: lon + (x + i * 5.5) * x1 })),
    height: { heightM: 13, minHeightM: 0, estimated: false, basis: 'height' as const }, style: resolveFeatureStyle('building', { building: 'apartments' }),
  }))
  const opts = { anchorLat: lat, anchorLon: lon, detail: 'detailed' as const, lit: true, localOrigin: true, genericFacades: true }
  it('collects what stands out only when asked, in whole copies, and says who got a roof', () => {
    expect(buildBuildingsGeometry(row, opts)!.relief).toBeUndefined()
    const res = buildBuildingsGeometry(row, { ...opts, relief: true })!
    expect(res.roofed.size).toBe(6)
    expect(res.relief!.fine.length).toBeGreaterThan(0)
    expect(res.relief!.fine.length % BOX_STRIDE).toBe(0); expect(res.relief!.bold.length % BOX_STRIDE).toBe(0); expect(res.relief!.balconies.length % BALCONY_STRIDE).toBe(0)
    expect(Object.values(res.geometry.attributes).every((a) => a.count === res.geometry.attributes.position.count)).toBe(true)
  })
  it('is the same twice', () => {
    const a = buildBuildingsGeometry(row, { ...opts, relief: true })!, b = buildBuildingsGeometry(row, { ...opts, relief: true })!
    expect(a.relief!.bold).toEqual(b.relief!.bold)
    expect(a.geometry.attributes.position.array).toEqual(b.geometry.attributes.position.array)
  })
})

describe('lowHouses', () => {
  const d = 0.00004, at = (lat: number, lon: number) => [{ lat, lon }, { lat, lon: lon + d }, { lat: lat + d * 2, lon: lon + d }, { lat: lat + d * 2, lon }]
  const small = (style: object, lat = 35.64, lon = 139.67) => ({ id: 'w1', ring: at(lat, lon), height: { heightM: 14, basis: 'guess', source: 'prior' }, style })
  it('brings a small Japanese plot nobody counted down to two or three floors', () => {
    expect(lowHouses([small({})])[0].height.heightM).toBeLessThan(11)
  })
  it('leaves a narrow building of shops, and houses elsewhere, as they are', () => {
    expect(lowHouses([small({ store: { kind: 'slim' } })])[0].height.heightM).toBe(14)
    expect(lowHouses([small({}, 41.39, 2.17)])[0].height.heightM).toBe(14)
  })
})
