// Pressing the things of the map: the index, what it says, how far, and the export.
// The junction is cropped OpenStreetMap data (© contributors, ODbL); the small
// place beside it is invented, so that every number can be checked by hand.

import { describe, expect, it } from 'vitest'
import { parseOsmFeatures, type OsmFeature } from './osm-features'
import { groundFrameFor, solveSceneVertical, type LayerMeshOptions } from './osm-scene'
import { createProvenanceTable, osmSource } from './provenance'
import { latLonToNormalized, normalizedToLatLon } from './geo-math'
import { castObjects, lineOf, mapObjectIndexSteps, near, stackAt, type MapObjectIndex, type PlanRay } from './map-object-index'
import { describeObject, isEstimate, leastGap, OBJECT_TYPES, osmUrl, slopeOf, typeOf, wholeId, type FactBasis, type FactKey } from './map-object-info'
import { planGap } from './map-object-distance'
import { surroundingsGeoJson, OSM_CREDIT } from './map-object-export'
import stack from './__fixtures__/city/levels-stack.json'
import en from '../../locales/en/geo.json'
import es from '../../locales/es/geo.json'
import ca from '../../locales/ca/geo.json'
import de from '../../locales/de/geo.json'
import fr from '../../locales/fr/geo.json'
import it_ from '../../locales/it/geo.json'
import ja from '../../locales/ja/geo.json'
import pt from '../../locales/pt/geo.json'
import th from '../../locales/th/geo.json'
import zh from '../../locales/zh/geo.json'

function drain<T>(steps: Generator<unknown, T>): { value: T; worstMs: number } {
  let worstMs = 0
  for (;;) {
    const t = performance.now(), r = steps.next()
    worstMs = Math.max(worstMs, performance.now() - t)
    if (r.done) return { value: r.value as T, worstMs }
  }
}

function place(json: unknown, lat: number, lon: number, relief?: (nx: number, ny: number) => number) {
  const table = createProvenanceTable()
  const features = parseOsmFeatures(json, { bbox: [lat - 0.02, lon - 0.02, lat + 0.02, lon + 0.02] as never, table }) as OsmFeature[]
  table.indexOf(osmSource('osm-overpass', '2026-12-25T00:00:00Z'))
  const opts: LayerMeshOptions = { anchorLat: lat, anchorLon: lon, quality: 'detailed', ...(relief ? { sampleGroundM: relief, anchorElevationM: 0 } : {}) }
  const profiles = solveSceneVertical(features, opts)
  const frame = groundFrameFor(opts)
  const { value: index, worstMs } = drain(mapObjectIndexSteps({ features, frame, profiles, at: { lat, lon } }))
  return { features, index, frame, profiles, sources: table.sources, worstMs }
}

// ── An invented place: metres east and north of a point ──────────────────────
const LAT = 41.38, LON = 2.17
const o = latLonToNormalized(LAT, LON), mToN = 1 / (40_075_016.686 * Math.cos((LAT * Math.PI) / 180))
const ll = (x: number, y: number) => { const p = normalizedToLatLon(o.nx + x * mToN, o.ny + y * mToN); return { lat: p.lat, lon: p.lon } }
const way = (id: number, pts: Array<[number, number]>, tags: Record<string, string>) => ({ type: 'way', id, tags, geometry: pts.map(([x, y]) => ll(x, y)) })
const square = (x: number, y: number, a: number): Array<[number, number]> => [[x - a, y - a], [x + a, y - a], [x + a, y + a], [x - a, y + a], [x - a, y - a]]
const INVENTED = { elements: [
  way(1, [[-100, 0], [100, 0]], { highway: 'primary', name: 'Long Street', width: '10', lanes: '2' }),
  way(2, [[0, -100], [0, 100]], { highway: 'secondary', name: 'High Bridge', bridge: 'yes', layer: '1' }),
  way(3, square(40, 40, 10), { building: 'apartments', 'building:levels': '5', name: 'The Block' }),
  way(4, square(-40, 40, 10), { building: 'yes', height: '21' }),
  way(5, [[-90, -30], [-20, -30]], { barrier: 'wall', height: '2.5' }),
  way(6, [[-90, -50], [-20, -50]], { highway: 'residential' }),
  way(7, [[-80, 20], [80, 20]], { railway: 'subway', tunnel: 'yes', layer: '-2', name: 'Line 9' }),
  { type: 'node', id: 8, ...ll(60, -20), tags: { natural: 'tree' } },
] }
const invented = place(INVENTED, LAT, LON)
const at = (id: string, s = invented): number => s.index.byId.get(id)!
const says = (id: string, s = invented, p?: { x: number; y: number }) => describeObject({ index: s.index, frame: s.frame, profiles: s.profiles, sources: s.sources }, at(id, s), p)
const fact = (id: string, key: FactKey, s = invented, p?: { x: number; y: number }) => says(id, s, p).facts.find((f) => f.key === key)

const down = (x: number, y: number, z = 200): PlanRay => ({ x, y, z, dx: 0, dy: 0, dz: -1 })
const cast = (s: { index: MapObjectIndex }, r: PlanRay, more: object = {}) => {
  const hit = castObjects(s.index, r, { pixel: 0.0008, ground: (r.z - s.index.groundZ(r.x, r.y)) / -r.dz, shown: () => true, ...more })
  return hit && s.index.features[hit.feature].id
}

describe('pressing', () => {
  it('finds the street, the wall and the tree under the cursor', () => {
    expect(cast(invented, down(-50, 0))).toBe('w1')
    expect(cast(invented, down(-50, -30))).toBe('w5')
    expect(cast(invented, down(60, -20))).toBe('n8')
    expect(cast(invented, down(-50, -75))).toBeNull()
  })
  it('gives the deck, not the street under it, and the street from the side', () => {
    expect(cast(invented, down(0, 0))).toBe('w2')
    // A low eye south of the bridge line, looking along the street under it.
    expect(cast(invented, { x: -60, y: 0, z: 2, dx: 0.98, dy: 0, dz: -0.05 })).toBe('w1')
  })
  it('reaches a tunnel only when the ground is lifted', () => {
    expect(cast(invented, down(-60, 20))).toBeNull()
    expect(cast(invented, down(-60, 20), { under: true })).toBe('w7')
  })
  it('stays behind what a building hides, and leaves out layers that are off', () => {
    expect(cast(invented, down(-50, 0), { within: 100 })).toBeNull()
    expect(cast(invented, down(-50, 0), { shown: (f: OsmFeature) => f.kind !== 'road' })).toBeNull()
  })
  it('lists all that is at a spot, highest first', () => {
    const ids = stackAt(invented.index, 0, 0).map((s) => invented.index.features[s.feature].id)
    expect(ids.indexOf('w2')).toBeLessThan(ids.indexOf('w1'))
    expect(stackAt(invented.index, 0, 20).map((s) => invented.index.features[s.feature].id)).toContain('w7')
  })
})

describe('what is said of it', () => {
  it('separates what a tag says from what is usual', () => {
    expect(fact('w1', 'width')).toMatchObject({ value: 10, basis: 'osm' })
    expect(fact('w6', 'width')!.basis).toBe('typical')
    expect(fact('w3', 'height')!.basis).toBe('storeys')
    expect(fact('w3', 'levels')).toMatchObject({ value: 5, basis: 'osm' })
    expect(fact('w4', 'height')).toMatchObject({ value: 21, basis: 'osm' })
    expect(fact('w5', 'height')).toMatchObject({ value: 2.5, basis: 'osm' })
    expect(fact('w4', 'levels')).toBeUndefined()
  })
  it('measures length and area on the mapped shape', () => {
    expect(fact('w1', 'length')!.value).toBeCloseTo(200, 0)
    expect(fact('w4', 'area')!.value).toBeCloseTo(400, -1)
  })
  it('works out the clearance under a bridge and calls it an estimate', () => {
    const c = fact('w2', 'clearance')!
    expect(c.value).toBeGreaterThan(3.5)
    expect(c.to).toBe('Long Street')
    expect(isEstimate(c.basis)).toBe(true)
    // The same gap from below, on the street.
    expect(fact('w1', 'headroom')!.value).toBeCloseTo(c.value, 0)
  })
  it('does not take the ground over a tunnel for headroom', () => {
    expect(fact('w7', 'headroom')).toBeUndefined()
    expect(fact('w7', 'depth')!.value).toBeGreaterThan(5)
    expect(says('w2').facts.filter((f) => f.key === 'clearance').map((f) => f.to)).toEqual(['Long Street'])
  })
  it('says nothing of a level when there is no relief, and reads it when there is', () => {
    expect(fact('w1', 'ground')).toBeUndefined()
    expect(fact('w1', 'slope')).toBeUndefined()
    const hill = place(INVENTED, LAT, LON, (nx) => 100 + ((nx - o.nx) / mToN) * 0.05)
    expect(fact('w6', 'slope', hill)).toMatchObject({ basis: 'relief' })
    expect(fact('w6', 'slope', hill)!.value).toBeCloseTo(5, 0)
    expect(fact('w1', 'ground', hill, { x: 40, y: 0 })!.value).toBeCloseTo(102, 0)
  })
  it('a slope over less than a bus is noise', () => {
    expect(slopeOf([{ x: 0, y: 0, z: 0 }, { x: 5, y: 0, z: 3 }])).toBeNull()
    expect(slopeOf([{ x: 0, y: 0, z: 0 }, { x: 50, y: 0, z: 2 }])).toBeCloseTo(4)
  })
  it('links only to what OSM holds', () => {
    expect(osmUrl('w31572903')).toBe('https://www.openstreetmap.org/way/31572903')
    expect(osmUrl('n5#3')).toBe('https://www.openstreetmap.org/node/5')
    expect(osmUrl('overture:08f39')).toBeNull()
    expect(wholeId('w12#4')).toBe('w12')
  })
})

describe('lines, turbines and stops', () => {
  // As the parser of `infra` and `busStop` leaves them; the numbers are invented.
  const made = (id: string, style: object, geo: object) => ({ id, kind: 'furniture', height: { heightM: 0, minHeightM: 0, estimated: true }, style: { roofShape: 'flat', roofHeightM: 0, ...style }, ...geo }) as unknown as OsmFeature
  const features = [
    made('w90', { infra: { kind: 'line', kv: 220 } }, { ring: [ll(-90, 70), ll(90, 70)] }),
    made('n91', { infra: { kind: 'support', kv: 220, heightM: 44 } }, { point: ll(-90, 90) }),
    made('n92', { busStop: { sources: ['node:92'] } }, { point: ll(20, -60) }),
    made('w93', { infra: { kind: 'substation', kv: 132 } }, { ring: square(-60, -80, 15).map(([x, y]) => ll(x, y)) }),
    made('w94', { infra: { kind: 'ride', ride: { form: 'coaster', solvedM: 27 } } }, { ring: [ll(-90, -100), ll(90, -100)] }),
    made('n95', { infra: { kind: 'ride', heightM: 60, ride: { form: 'wheel' } } }, { point: ll(60, -60) }),
  ]
  const { value: index } = drain(mapObjectIndexSteps({ features, frame: invented.frame, at: { lat: LAT, lon: LON } }))
  const told = (id: string) => describeObject({ index, frame: invented.frame, sources: invented.sources }, index.byId.get(id)!)
  it('presses the wires in the air, not the field under them', () => {
    const side: PlanRay = { x: 0, y: 0, z: 30, dx: 0, dy: 1, dz: 0 }
    expect(castObjects(index, side, { pixel: 0.0008, ground: Infinity, shown: () => true })!.point.y).toBeCloseTo(63, 0)
    expect(castObjects(index, { ...side, z: 5 }, { pixel: 0.0008, ground: Infinity, shown: () => true })).toBeNull()
  })
  it('gives the voltage as mapped and the height of an untagged line as usual', () => {
    expect(told('w90').type).toBe('powerLine')
    expect(told('w90').facts).toContainEqual(expect.objectContaining({ key: 'voltage', value: 220, basis: 'osm' }))
    expect(told('w90').facts.find((f) => f.key === 'supports')!.basis).toBe('typical')
    expect(told('n91').facts.find((f) => f.key === 'height')).toMatchObject({ value: 44, basis: 'osm' })
  })
  it('says how high a ride goes, and whether that is known', () => {
    expect(told('w94').type).toBe('rollerCoaster')
    expect(told('w94').facts.find((f) => f.key === 'height')).toMatchObject({ value: 27, basis: 'solved' })
    expect(told('n95').facts.find((f) => f.key === 'height')).toMatchObject({ value: 60, basis: 'osm' })
  })
  it('names a stop and measures a yard', () => {
    expect(told('n92').type).toBe('busStop')
    expect(told('n92').facts.some((f) => f.key === 'height')).toBe(false)
    expect(told('w93').facts.find((f) => f.key === 'area')!.value).toBeCloseTo(900, -1)
  })
})

describe('a real five level junction', () => {
  const real = place(stack, 33.92825, -118.2859)
  it('writes the index in short slices', () => { expect(real.worstMs).toBeLessThan(50) })
  it('picks each deck from above at its own middle, or one that lies over it', () => {
    for (const f of real.index.features) {
      if (f.vertical?.structure !== 'bridge') continue
      const i = real.index.byId.get(f.id)!, { line } = lineOf(real.index, i), m = line[line.length >> 1]
      const hit = cast(real, down(m.x, m.y))
      const over = stackAt(real.index, m.x, m.y).filter((s) => s.z >= m.z - 0.7).map((s) => real.index.features[s.feature].id)
      expect(over).toContain(hit)
    }
  })
  it('never gives a clearance a person cannot walk under', () => {
    for (let i = 0; i < real.index.features.length; i++) {
      const g = real.index.areas.has(i) ? null : leastGap(real.index, i, -1)
      if (g) expect(g.gapM).toBeGreaterThan(1.7)
    }
  })
  it('answers in well under ten milliseconds', () => {
    const rays = Array.from({ length: 300 }, (_, k): PlanRay => ({ x: Math.cos(k) * 400, y: Math.sin(k) * 400, z: 120, dx: -Math.cos(k) * 0.9, dy: -Math.sin(k) * 0.9, dz: -0.3 }))
    const t = performance.now()
    for (const r of rays) cast(real, r)
    expect((performance.now() - t) / rays.length).toBeLessThan(5)
  })
})

describe('distance', () => {
  const box = (x: number, y: number, a: number) => ({ pts: square(x, y, a).slice(0, 4).map(([px, py]) => ({ x: px, y: py })), closed: true, half: 0 })
  it('goes border to border', () => {
    expect(planGap(box(0, 0, 5), box(20, 0, 5))!.gapM).toBeCloseTo(10)
    expect(planGap({ pts: [{ x: 0, y: -50 }, { x: 0, y: 50 }], closed: false, half: 4 }, box(20, 0, 5))!.gapM).toBeCloseTo(11)
  })
  it('is zero when one stands on the other', () => {
    expect(planGap(box(0, 0, 50), box(3, 3, 1))!.gapM).toBe(0)
    expect(planGap({ pts: [{ x: 0, y: -50 }, { x: 0, y: 50 }], closed: false, half: 4 }, box(2, 0, 5))!.gapM).toBe(0)
  })
})

describe('the export', () => {
  const out = surroundingsGeoJson(invented.features, invented.sources, { lat: LAT, lon: LON }, 60)
  const get = (id: string) => out.features.find((f) => f.id === id)
  it('carries the credit and the licence', () => {
    expect(out.attribution).toContain(OSM_CREDIT)
    expect(out.licence).toContain('ODbL')
  })
  it('keeps the mapped geometry, closed and in WGS84', () => {
    const ring = get('w3')!.geometry.coordinates as number[][][]
    expect(ring[0][0]).toEqual(ring[0][ring[0].length - 1])
    expect(ring[0][0][0]).toBeCloseTo(LON, 2)
    expect(get('w1')!.geometry.type).toBe('LineString')
  })
  it('names an estimate as one', () => {
    expect(get('w4')!.properties.height_m).toBe(21)
    expect(get('w3')!.properties.height_estimated_m).toBeGreaterThan(10)
    expect(get('w3')!.properties.height_m).toBeUndefined()
    expect(get('w1')!.properties.width_m).toBe(10)
  })
  it('stops at the radius', () => {
    const small = surroundingsGeoJson(invented.features, invented.sources, { lat: LAT, lon: LON }, 5).features.map((f) => f.id)
    expect(small).toContain('w1')
    expect(small).not.toContain('w3')
  })
})

describe('the words', () => {
  const bases: FactBasis[] = ['osm', 'shape', 'relief', 'storeys', 'solved', 'typical']
  it.each(Object.entries({ en, es, ca, de, fr, it: it_, ja, pt, th, zh }))('%s names every type and every basis', (_l, words) => {
    const { object } = words as unknown as typeof en
    for (const t of OBJECT_TYPES) expect((object.type as Record<string, string>)[t], t).toBeTruthy()
    for (const b of bases) expect((object.basis as Record<string, string>)[b], b).toBeTruthy()
    for (const d of ['label', 'zakkyo', 'office', 'flats', 'store']) expect((object.drawnAs as Record<string, string>)[d], d).toBeTruthy()
  })
  it('names the parts of a temple, not just a building', () => {
    const part = (style: object): string => typeOf({ id: 'w1', kind: 'building', label: 'Temple', style } as never)
    expect(part({ sacred: { form: 'torii' } })).toBe('torii')
    expect(part({ sacred: { form: 'lantern' } })).toBe('stoneLantern')
    expect(part({ chinese: { kind: 'pagoda' } })).toBe('pagoda')
    // A hall of a market has the same roof, and is no temple.
    expect(typeOf({ id: 'w1', kind: 'building', style: { chinese: { kind: 'hall' } } } as never)).toBe('building')
    expect(part({})).toBe('worship')
  })
  it('has a word for everything that is parsed', () => {
    for (const f of invented.features) expect(OBJECT_TYPES).toContain(typeOf(f))
  })
})

it('says what a front was drawn as only where a type was chosen for it', () => {
  expect(says('w4').drawnAs).toBeUndefined()
  const f = invented.features[at('w4')], style = f.style
  f.style = { ...style, street: { form: 'zakkyo', faces: [] } }
  expect(says('w4').drawnAs).toBe('zakkyo')
  f.style = { ...style, store: { kind: 'block', seed: 1, faces: [] } }
  expect(says('w4').drawnAs).toBe('store')
  f.style = style
})

it('finds what is around a point', () => {
  const ids = [...near(invented.index, 40, 40, 20)].map((i) => invented.index.features[i].id)
  expect(ids).toContain('w3')
  expect(ids).not.toContain('w5')
})
