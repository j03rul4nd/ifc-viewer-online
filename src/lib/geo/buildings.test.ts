import { describe, it, expect } from 'vitest'
import {
  resolveBuildingHeight, parseLengthM, parseLevels,
  parseOverpassBuildings, approximateAreaM2, buildOverpassQuery, bboxAround,
  DEFAULT_STOREY_HEIGHT_M, DEFAULT_BUILDING_HEIGHT_M,
  MAX_BUILDING_HEIGHT_M, MIN_FOOTPRINT_AREA_M2, MAX_ASSUMED_HEIGHT_M,
  overpassRemarkError,
} from './buildings'
import { buildHeightPrior } from './height-prior'

describe('parseLengthM', () => {
  it('reads plain metres, with or without a unit', () => {
    expect(parseLengthM('12')).toBe(12)
    expect(parseLengthM('12.5')).toBe(12.5)
    expect(parseLengthM('12 m')).toBe(12)
    expect(parseLengthM('12m')).toBe(12)
    expect(parseLengthM(' 12 metres ')).toBe(12)
  })

  it('converts feet and inches', () => {
    expect(parseLengthM("40'")).toBeCloseTo(12.192, 3)
    expect(parseLengthM("40'6\"")).toBeCloseTo(12.344, 3)
  })

  it('rejects junk instead of guessing a number out of it', () => {
    for (const bad of [undefined, '', 'tall', 'about 12', '12 storeys', 'NaN']) {
      expect(parseLengthM(bad)).toBeNull()
    }
  })
})

describe('parseLevels', () => {
  it('reads counts, including half levels', () => {
    expect(parseLevels('4')).toBe(4)
    expect(parseLevels('3.5')).toBe(3.5)
  })

  it('rejects negatives, absurd counts and junk', () => {
    expect(parseLevels('-1')).toBeNull()
    expect(parseLevels('500')).toBeNull()
    expect(parseLevels('many')).toBeNull()
    expect(parseLevels(undefined)).toBeNull()
  })
})

describe('resolveBuildingHeight', () => {
  it('prefers a surveyed height and marks it NOT estimated', () => {
    const h = resolveBuildingHeight({ height: '18.5', 'building:levels': '2' })
    expect(h.heightM).toBe(18.5)
    expect(h.estimated).toBe(false)
  })

  it('falls back to levels, flagged as estimated (the metres are our assumption)', () => {
    const h = resolveBuildingHeight({ 'building:levels': '4' })
    expect(h.heightM).toBeCloseTo(4 * DEFAULT_STOREY_HEIGHT_M, 6)
    expect(h.estimated).toBe(true)
  })

  it('falls back to a type-aware default, flagged as estimated', () => {
    expect(resolveBuildingHeight({ building: 'house' }).heightM).toBe(6)
    expect(resolveBuildingHeight({ building: 'garage' }).heightM).toBe(3)
    expect(resolveBuildingHeight({ building: 'apartments' }).heightM).toBe(12)
    expect(resolveBuildingHeight({ building: 'yes' }).heightM).toBe(DEFAULT_BUILDING_HEIGHT_M)
    expect(resolveBuildingHeight(undefined).heightM).toBe(DEFAULT_BUILDING_HEIGHT_M)
    expect(resolveBuildingHeight({ building: 'yes' }).estimated).toBe(true)
  })

  it('clamps absurd heights rather than rendering a 5 km tower', () => {
    expect(resolveBuildingHeight({ height: '99999' }).heightM).toBe(MAX_BUILDING_HEIGHT_M)
  })

  it('keeps min_height below the roof so the extrusion is never inverted', () => {
    const h = resolveBuildingHeight({ height: '10', min_height: '25' })
    expect(h.minHeightM).toBeLessThan(h.heightM)
  })

  it('leaves the lower storeys of a building over a street open, by their share of the height', () => {
    // Shibuya, way 760664437: two storeys, the lower one is the street.
    const h = resolveBuildingHeight({ height: '13.7', 'building:levels': '2', 'building:min_level': '1' })
    expect(h.minHeightM).toBeCloseTo(6.85)
    expect(resolveBuildingHeight({ height: '13.7', 'building:levels': '2', 'building:min_level': '1', min_height: '5' }).minHeightM).toBe(5)
  })
  it('reads min_height for buildings raised off the ground', () => {
    const h = resolveBuildingHeight({ height: '20', min_height: '6' })
    expect(h.minHeightM).toBe(6)
  })

  it('ignores an unusable height and moves to the next source', () => {
    const h = resolveBuildingHeight({ height: 'tall', 'building:levels': '3' })
    expect(h.heightM).toBeCloseTo(3 * DEFAULT_STOREY_HEIGHT_M, 6)
  })
})

describe('an untagged building is never assumed to be a tower', () => {
  // Lujiazui: the surveyed buildings over 1000 m² are the towers, median 196 m.
  const lujiazui = buildHeightPrior(
    Array.from({ length: 12 }, () => ({ type: 'yes', areaM2: 3000, heightM: 196 })),
  )

  it('caps the district guess where a high-rise starts', () => {
    // The convention centre in front of the Oriental Pearl: mapped, no height.
    const h = resolveBuildingHeight({ building: 'yes' }, lujiazui, 20000)
    expect(h.heightM).toBe(MAX_ASSUMED_HEIGHT_M)
    expect(h.estimated).toBe(true)
    expect(h.source).toBe('prior')
  })

  it('leaves a tagged tower as tall as it says', () => {
    expect(resolveBuildingHeight({ building: 'yes', height: '250' }, lujiazui, 3000).heightM).toBe(250)
    expect(resolveBuildingHeight({ building: 'yes', 'building:levels': '50' }, lujiazui, 3000).heightM).toBeGreaterThan(150)
  })

  it('still lets a low district answer below the cap', () => {
    const low = buildHeightPrior(Array.from({ length: 12 }, () => ({ type: 'yes', areaM2: 3000, heightM: 18 })))
    expect(resolveBuildingHeight({ building: 'yes' }, low, 3000).heightM).toBe(18)
  })
})

describe('approximateAreaM2', () => {
  it('measures a ~100 m square to within a few percent', () => {
    // 100 m ≈ 0.0008993° latitude at the equator.
    const d = 100 / 111_132
    const ring = [
      { lat: 0, lon: 0 },
      { lat: 0, lon: d * (111_132 / 111_320) },
      { lat: d, lon: d * (111_132 / 111_320) },
      { lat: d, lon: 0 },
    ]
    const area = approximateAreaM2(ring)
    expect(area).toBeGreaterThan(9_500)
    expect(area).toBeLessThan(10_500)
  })

  it('is orientation-independent', () => {
    const ring = [{ lat: 0, lon: 0 }, { lat: 0, lon: 0.001 }, { lat: 0.001, lon: 0.001 }]
    const cw = approximateAreaM2(ring)
    const ccw = approximateAreaM2([...ring].reverse())
    // Relative tolerance: these are thousands of m², so an absolute epsilon
    // would only be measuring float noise in the shoelace sum.
    expect(Math.abs(cw - ccw) / cw).toBeLessThan(1e-9)
  })

  it('is 0 for a degenerate ring', () => {
    expect(approximateAreaM2([{ lat: 0, lon: 0 }, { lat: 1, lon: 1 }])).toBe(0)
  })
})

describe('parseOverpassBuildings', () => {
  const square = (lat: number, lon: number, d = 0.0005) => [
    { lat, lon },
    { lat, lon: lon + d },
    { lat: lat + d, lon: lon + d },
    { lat: lat + d, lon },
    { lat, lon }, // closing vertex, as Overpass emits
  ]

  it('parses ways and strips the duplicated closing vertex', () => {
    const out = parseOverpassBuildings({
      elements: [{ type: 'way', id: 1, tags: { building: 'yes' }, geometry: square(41.38, 2.17) }],
    })
    expect(out).toHaveLength(1)
    expect(out[0].id).toBe('w1')
    expect(out[0].ring).toHaveLength(4)
  })

  it('takes only the OUTER rings of a multipolygon relation', () => {
    const out = parseOverpassBuildings({
      elements: [{
        type: 'relation', id: 7, tags: { building: 'yes' },
        members: [
          { type: 'way', role: 'outer', geometry: square(41.38, 2.17) },
          { type: 'way', role: 'inner', geometry: square(41.3801, 2.1701, 0.0001) },
          { type: 'way', role: 'outer', geometry: square(41.39, 2.18) },
        ],
      }],
    })
    expect(out.map((b) => b.id)).toEqual(['r7-0', 'r7-1'])
  })

  it('drops slivers below the minimum footprint area', () => {
    // ~1 m square — mapping noise.
    const tiny = square(41.38, 2.17, 0.000009)
    const out = parseOverpassBuildings({
      elements: [{ type: 'way', id: 2, tags: { building: 'yes' }, geometry: tiny }],
    })
    expect(out).toHaveLength(0)
    expect(approximateAreaM2(tiny.slice(0, -1))).toBeLessThan(MIN_FOOTPRINT_AREA_M2)
  })

  it('drops rings with too few points to be a polygon', () => {
    const out = parseOverpassBuildings({
      elements: [{ type: 'way', id: 3, geometry: [{ lat: 0, lon: 0 }, { lat: 0, lon: 1 }] }],
    })
    expect(out).toHaveLength(0)
  })

  it('skips vertices with non-finite coordinates', () => {
    const out = parseOverpassBuildings({
      elements: [{
        type: 'way', id: 4, tags: { building: 'yes' },
        geometry: [...square(41.38, 2.17), { lat: NaN, lon: 2.17 }],
      }],
    })
    expect(out).toHaveLength(1)
    for (const p of out[0].ring) {
      expect(Number.isFinite(p.lat)).toBe(true)
      expect(Number.isFinite(p.lon)).toBe(true)
    }
  })

  it('survives malformed responses instead of throwing mid-render', () => {
    for (const junk of [null, undefined, {}, { elements: null }, { elements: [null, 5, 'x'] }]) {
      expect(parseOverpassBuildings(junk)).toEqual([])
    }
  })

  it('carries the resolved height through', () => {
    const out = parseOverpassBuildings({
      elements: [{
        type: 'way', id: 5, tags: { building: 'yes', height: '30' },
        geometry: square(41.38, 2.17),
      }],
    })
    expect(out[0].height.heightM).toBe(30)
    expect(out[0].height.estimated).toBe(false)
  })
})

describe('buildOverpassQuery', () => {
  const bbox = { south: 41.38, west: 2.17, north: 41.39, east: 2.18 }

  it('asks for ways AND relations, with inline geometry', () => {
    const q = buildOverpassQuery(bbox)
    expect(q).toContain('way["building"]')
    expect(q).toContain('relation["building"]')
    expect(q).toContain('out geom')
  })

  it('always bounds server work and result size', () => {
    const q = buildOverpassQuery(bbox, 15, 500)
    expect(q).toContain('[timeout:15]')
    expect(q).toContain('out geom 500;')
  })

  it('emits the bbox in Overpass order (south, west, north, east)', () => {
    expect(buildOverpassQuery(bbox)).toContain('(41.380000,2.170000,41.390000,2.180000)')
  })
})

describe('bboxAround', () => {
  it('spans roughly twice the requested half-size', () => {
    const b = bboxAround(0, 0, 1000)
    expect((b.north - b.south) * 111_132).toBeGreaterThan(1900)
    expect((b.north - b.south) * 111_132).toBeLessThan(2100)
  })

  it('widens in longitude as latitude increases', () => {
    const equator = bboxAround(0, 0, 1000)
    const north = bboxAround(60, 0, 1000)
    expect(north.east - north.west).toBeGreaterThan(equator.east - equator.west)
  })

  it('stays finite at the poles', () => {
    const b = bboxAround(89.9, 0, 1000)
    expect(Number.isFinite(b.east)).toBe(true)
    expect(b.east).toBeLessThanOrEqual(180)
    expect(b.north).toBeLessThanOrEqual(85)
  })

  it('never exceeds valid coordinate ranges', () => {
    const b = bboxAround(-85, 179.99, 50_000)
    expect(b.south).toBeGreaterThanOrEqual(-85)
    expect(b.east).toBeLessThanOrEqual(180)
  })
})

describe('a tagged height is not automatically a surveyed height', () => {
  // In the Lujiazui patch 57 of the 137 buildings carrying `height` — 42% —
  // are tagged `note:height=estimated`. Reporting those as measured is the
  // quiet fiction the confidence overlay exists to prevent, and the person who
  // put the number there already told us not to.
  it('believes a plain height', () => {
    expect(resolveBuildingHeight({ height: '40' }).estimated).toBe(false)
  })

  it('respects the mapper saying they estimated it', () => {
    const cases: Array<Record<string, string>> = [
      { height: '275', 'note:height': 'estimated' },
      { height: '275', 'source:height': 'estimation' },
      { height: '275', 'height:source': 'Estimated' },
      { height: '275', source: 'estimation;Bing' },
    ]
    for (const tags of cases) {
      expect(resolveBuildingHeight(tags).estimated).toBe(true)
      // The VALUE is still the mapper's, only its confidence changes.
      expect(resolveBuildingHeight(tags).heightM).toBeCloseTo(275, 6)
    }
  })

  it('does not read a survey as an estimate', () => {
    expect(resolveBuildingHeight({ height: '40', source: 'survey' }).estimated).toBe(false)
    expect(resolveBuildingHeight({ height: '40', source: 'Bing' }).estimated).toBe(false)
  })
})

describe('overpassRemarkError — a busy server answers 200', () => {
  it('reports the remark on an empty response as the failure it is', () => {
    // This is the shape a rate-limited or server-timed-out Overpass returns:
    // HTTP 200, a normal envelope, no elements, and the reason in `remark`.
    const busy = {
      version: 0.6,
      elements: [],
      remark: 'runtime error: Query timed out in "query" at line 3',
    }
    expect(overpassRemarkError(busy)).toContain('timed out')
  })

  it('does not confuse a genuinely empty area with a failure', () => {
    // The two get OPPOSITE treatment upstream: emptiness is cached so a toggle
    // never re-asks for the same nothing, a failure must never be cached.
    expect(overpassRemarkError({ version: 0.6, elements: [] })).toBeNull()
  })

  it('keeps a partial result rather than throwing its elements away', () => {
    // A remark alongside real elements is a warning about completeness, not a
    // failure — the elements are real.
    expect(overpassRemarkError({
      elements: [{ type: 'way', id: 1 }],
      remark: 'runtime error: Query run out of memory',
    })).toBeNull()
  })

  it('ignores an empty or absent remark', () => {
    expect(overpassRemarkError({ elements: [], remark: '   ' })).toBeNull()
    expect(overpassRemarkError({ elements: [], remark: 42 })).toBeNull()
    expect(overpassRemarkError(null)).toBeNull()
    expect(overpassRemarkError('nonsense')).toBeNull()
  })
})
