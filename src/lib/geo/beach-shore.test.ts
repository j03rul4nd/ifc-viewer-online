import { describe, expect, it } from 'vitest'
import marina from './__fixtures__/city/beach-marina.json'
import { BERM_FULL_M, beachProfileM, outlineDistance, WATERLINE_M } from './beach-profile'
import { QUAY_M, shoreGroundFor, shoreKinds } from './beach-shore'
import { latLonToNormalized, metresToNormalized } from './geo-math'
import { planMooredBoats } from './marina-boats'
import { parseOsmFeatures } from './osm-features'
import { ringTester } from './pond-carve'
import { fetchAt, fieldDistanceM, waterFieldSteps, type WaterField } from './water-field'
import { runToEnd } from './steps'

const sq = (x0: number, y0: number, x1: number, y1: number) => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }]

describe('the profile of a beach', () => {
  it('climbs from the water without a step and hands over to the measured ground', () => {
    let last = beachProfileM(-8, 1.6, 0)
    for (let d = -7.5; d <= BERM_FULL_M + 2; d += 0.5) {
      const z = beachProfileM(d, 1.6, 0)
      expect(z).toBeGreaterThanOrEqual(last - 1e-9)
      expect(z - last).toBeLessThan(0.12)
      last = z
    }
    expect(beachProfileM(0, 1.6, 0)).toBeCloseTo(WATERLINE_M)
    expect(beachProfileM(BERM_FULL_M, 1.6, 0)).toBe(1.6)
  })
  it('sinks under the water, so no sand shows through it', () => {
    expect(beachProfileM(-3, 1.6, 0)).toBeLessThan(0)
    // Tiles flattened to the sea far up the sand do not leave it flush with the water.
    expect(beachProfileM(18, 0, 0)).toBeGreaterThan(0.7)
  })
})

it('measures an outline from both sides, up to its reach', () => {
  const d = outlineDistance([sq(0, 0, 10, 10)], 5)
  expect(d(12, 5)).toBeCloseTo(2)
  expect(d(5, 9)).toBeCloseTo(-1)
  expect(d(30, 5)).toBe(Infinity)
})

describe('the picture of the shore', () => {
  // Land to the west of x = 0, open water east, a basin nearly closed to the north.
  // The shore a little off straight: a line that runs due north is where a fetch was cut.
  const water = [{ x: 0, y: -600 }, { x: 600, y: -600 }, { x: 600, y: 600 }, { x: 12, y: 600 }]
  const edges = [{ a: { x: 12, y: 600 }, b: { x: 6, y: 0 }, levelM: 0, ring: 1 }, { a: { x: 6, y: 0 }, b: { x: 0, y: -600 }, levelM: 0, ring: 1 }]
  const field = runToEnd(waterFieldSteps({ bodies: [{ rings: [water], levelM: 0, isSea: true }], edges, centre: { x: 0, y: 0 }, kindAt: (_x, y) => (y < 0 ? 'sand' : 'built'), texels: 256 })) as WaterField
  it('is positive in the water, negative on land, and knows what the land is', () => {
    expect(fieldDistanceM(field, 40, 100)).toBeGreaterThan(33)
    expect(fieldDistanceM(field, -40, 100)).toBeLessThan(-33)
    const at = (x: number, y: number) => field.kind[Math.floor((y - field.y0) / (field.sideM / 256)) * 256 + Math.floor((x - field.x0) / (field.sideM / 256))]
    expect(at(10, -100)).toBe(1)
    expect(at(10, 100)).toBe(0)
  })
  it('hands over to the map gently at its rim', () => {
    const c = field.sideM / 48, inner = (x: number, y: number) => field.inner[Math.floor((y - field.y0) / c) * 48 + Math.floor((x - field.x0) / c)]
    expect(inner(0, 0)).toBe(1)
    expect(inner(600, 0)).toBeLessThan(0.1)
    expect(inner(450, 0)).toBeGreaterThan(0.3)
    expect(inner(450, 0)).toBeLessThan(0.8)
  })
  it('has room for waves only where the water is open', () => {
    expect(fetchAt(field, 300, 0)).toBeGreaterThan(fetchAt(field, 20, 0))
  })
})

describe('a real beach and a real marina', () => {
  const LAT = 41.384, LON = 2.198
  const features = parseOsmFeatures(marina, { bbox: { south: 41.3785, west: 2.186, north: 41.3905, east: 2.209 } })
  const c = latLonToNormalized(LAT, LON), mToN = metresToNormalized(LAT)
  const at = { ox: c.nx, oy: c.ny, mToN }
  const xy = (p: { lat: number; lon: number }) => { const n = latLonToNormalized(p.lat, p.lon); return { x: (n.nx - c.nx) / mToN, y: (n.ny - c.ny) / mToN } }
  const seas = features.filter((f) => f.isSea).map((f) => [f.ring!, ...(f.holes ?? [])].map((r) => ringTester(r.map(xy))))
  const wet = (x: number, y: number) => seas.some(([on, ...isles]) => on(x, y) && !isles.some((i) => i(x, y)))

  it('has a sea, beaches and a marina', () => {
    expect(seas.length).toBeGreaterThan(0)
    expect(features.filter((f) => f.kind === 'sand').length).toBeGreaterThan(0)
    expect(features.some((f) => f.style.pierKind === 'marina')).toBe(true)
  })
  it('slopes the sand and holds the built edge over a sea the tiles flattened', () => {
    const fix = runToEnd(shoreGroundFor(features, mToN, { nx: c.nx, ny: c.ny }, 0))!
    const { kindAt } = shoreKinds(features, at)
    let beach = 0, quay = 0
    for (let x = -700; x <= 700; x += 12) for (let y = -700; y <= 700; y += 12) {
      if (wet(x, y)) continue
      const h = fix(c.nx + x * mToN, c.ny + y * mToN, 0)
      expect(h).toBeGreaterThanOrEqual(0)
      if (h > 0.02) { if (kindAt(x, y) === 'sand') beach++; else { quay++; expect(h).toBeLessThanOrEqual(QUAY_M + 1e-6) } }
    }
    expect(beach).toBeGreaterThan(20)
    expect(quay).toBeGreaterThan(50)
  })
  it('moors boats at pontoons mapped as areas, in the water and never on a deck', () => {
    const boats = planMooredBoats(features, xy, (p) => wet(p.x, p.y))
    expect(boats.length).toBeGreaterThan(40)
    const decks = features.filter((f) => f.kind === 'pier' && f.ring && f.widthM === undefined && f.style.pierKind !== 'marina').map((f) => ringTester(f.ring!.map(xy)))
    for (const b of boats) { expect(wet(b.x, b.y)).toBe(true); expect(decks.some((on) => on(b.x, b.y))).toBe(false) }
  })
})
