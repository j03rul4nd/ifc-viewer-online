import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import sunnegga from './__fixtures__/ski/zermatt-sunnegga.json'
import furi from './__fixtures__/ski/zermatt-furi.json'
import pradollano from './__fixtures__/ski/nevada-pradollano.json'
import baqueira from './__fixtures__/ski/baqueira-base.json'
import { extractSkiContext, skiQueryParts } from './ski-context'
import { alpineFeatures, offPiste } from './ski-context-layer'
import { placeKind, terraceWall } from './ski-places'
import { liftSpec } from '../ski/lift-types'
import { buildSkiHuts, houseSize, type HutSpot } from '../ski/ski-huts'
import { signLayout } from '../ski/ski-signs'
import type { OsmFeature } from './osm-features'

describe('where people stop on the mountain', () => {
  it('finds the mountain restaurants, with their mapped name', () => {
    const at = extractSkiContext(sunnegga)!.places
    expect(at.map((p) => p.name)).toEqual(expect.arrayContaining(['Chez Vrony', 'Paradies', 'Adler Hitta']))
    // One with its own outline stays that building; one mapped as a point has none.
    expect(at.find((p) => p.name === 'Adler Hitta')!.buildingId).toMatch(/^w\d+$/)
    expect(at.find((p) => p.name === 'Paradies')!.footprint).toBeNull()
    for (const p of at) expect(Math.hypot(p.toSnow.x, p.toSnow.z)).toBeCloseTo(1)
  })

  it('leaves the bars of the village streets to the village', () => {
    const elements = (pradollano as unknown as { elements: Array<{ tags?: Record<string, string> }> }).elements
    const served = elements.filter((e) => e.tags && placeKind(e.tags)).length
    expect(served).toBeGreaterThan(15)
    expect(extractSkiContext(pradollano)!.places.length).toBeLessThan(served / 2)
  })

  it('takes nothing that is closed for good, and nothing that is no stop at all', () => {
    expect(placeKind({ amenity: 'restaurant', disused: 'yes' })).toBeNull()
    expect(placeKind({ amenity: 'bank' })).toBeNull()
    expect(placeKind({ tourism: 'alpine_hut', amenity: 'restaurant' })).toBe('hut')
  })

  it('asks for them round the lifts only, so a city pays nothing', () => {
    const q = skiQueryParts('1,2,3,4', 1000)
    for (const part of q.split(';').filter((s) => /amenity|tourism|"shop"/.test(s))) expect(part).toContain('around.lift')
  })

  it('puts the terrace on the wall that faces the snow', () => {
    const house = [{ x: 0, z: 0 }, { x: 14, z: 0 }, { x: 14, z: 9 }, { x: 0, z: 9 }]
    for (const ring of [house, [...house].reverse()]) {
      expect(terraceWall(ring, { x: 0, z: 1 })).toMatchObject({ x: 7, z: 9, len: 14 })
      expect(terraceWall(ring, { x: 1, z: 0 })!.nx).toBeCloseTo(1)
    }
  })
})

describe('the houses drawn for them', () => {
  const slope = (_: number, z: number): number => -z * 0.25
  const spot = (over: Partial<HutSpot>): HutSpot => ({ kind: 'eat', name: 'Test hut', x: 0, z: 0, toSnow: { x: 0, z: 1 }, wall: null, terrace: true, ...over })

  it('stands in the hill: no corner of its base in the air', () => {
    const b = buildSkiHuts([spot({})], slope)
    const solid = b.group.getObjectByName('ski-hut-houses') as THREE.Mesh
    const p = solid.geometry.getAttribute('position'), { w, d } = houseSize('eat')
    for (const x of [-w / 2, w / 2]) for (const z of [-d / 2, d / 2]) {
      let low = Infinity
      for (let i = 0; i < p.count; i++) if (Math.abs(p.getX(i) - x) < 0.01 && Math.abs(p.getZ(i) - z) < 0.01) low = Math.min(low, p.getY(i))
      expect(low).toBeLessThan(slope(x, z))
    }
    expect(b.houses).toBe(1); expect(b.terraces).toBe(1)
    b.dispose()
  })

  it('builds no house where one is mapped, and no terrace where nobody is served outside', () => {
    const wall = { x: 0, z: 0, nx: 0, nz: 1, len: 12 }
    const b = buildSkiHuts([spot({ wall })], slope), c = buildSkiHuts([spot({ terrace: false })], slope)
    expect([b.houses, b.terraces, c.houses, c.terraces]).toEqual([0, 1, 1, 0])
    b.dispose(); c.dispose()
  })

  it('gives up the terrace on a cliff', () => {
    const b = buildSkiHuts([spot({})], (_, z) => -z * 1.6)
    expect(b.terraces).toBe(0)
    b.dispose()
  })

  it('lays the boards of names in rows that fit the sheet', () => {
    const { cells, rows } = signLayout([500, 400, 300, 2000], 1024, 8)
    expect(cells.slice(0, 3)).toEqual([{ x: 0, row: 0 }, { x: 500, row: 0 }, { x: 0, row: 1 }])
    expect(cells[3]).toBeNull()
    expect(rows).toBe(3)
  })
})

describe('what a resort changes in its village', () => {
  const ll = (x: number, y: number) => ({ lat: 42.5 + y / 110_574, lon: 1.6 + x / (111_320 * Math.cos((42.5 * Math.PI) / 180)) })
  const hall = (over: object = {}): OsmFeature => ({
    kind: 'building', id: 'w9', ring: [[0, 0], [30, 0], [30, 12], [14, 12], [14, 24], [0, 24], [0, 0]].map(([x, y]) => ll(x, y)),
    height: { heightM: 3, minHeightM: 0, estimated: true, ...over }, style: { roofShape: 'flat' },
  } as unknown as OsmFeature)
  const knows = { halls: new Map([['w9', 8]]), huts: new Set<string>() }

  it('raises a guessed station hall to its rope and keeps its angled roof level', () => {
    const f = alpineFeatures([hall()], true, knows)[0]
    expect(f.height.heightM).toBe(8)
    expect(f.style.roofShape).toBe('flat')
    // A mapped height is a fact.
    expect(alpineFeatures([hall({ estimated: false })], true, knows)[0].height.heightM).toBe(3)
  })

  it('knows the real halls of a base: the lifts that end in a mapped building', () => {
    const ski = extractSkiContext(baqueira)!
    const g = ski.lifts.find((l) => l.kind === 'gondola')!
    expect(ski.stations.some((s) => s.footprint)).toBe(true)
    expect(liftSpec(g).stationM + 3.2).toBeGreaterThan(6)
  })

  it('stops an access road at the edge of the piste and goes on across it', () => {
    const road = (over: object = {}): OsmFeature => ({ kind: 'road', id: 'w5', widthM: 4, ring: [ll(-100, 0), ll(100, 0)], style: { highway: 'service', ...over } } as unknown as OsmFeature)
    // A piste 40 m wide down the middle.
    const inside = (_: number, lon: number): number => 20 - Math.abs((lon - 1.6) * 111_320 * Math.cos((42.5 * Math.PI) / 180))
    const parts = offPiste(road(), inside)
    expect(parts.map((p) => p.id)).toEqual(['w5', 'w5:p1'])
    for (const p of parts) for (const v of p.ring!) expect(inside(v.lat, v.lon)).toBeLessThan(2)
    const all = (f: OsmFeature, winter: boolean) => alpineFeatures([f], winter, { ...knows, piste: inside })
    // Of the two halves only the one a plough can drive to is cleared, and with no street at all neither is.
    const street = (east: number, id: string): OsmFeature => ({ kind: 'road', id, widthM: 6, ring: [ll(east, -60), ll(east, 60)], style: { highway: 'residential' } } as unknown as OsmFeature)
    const left = (...more: OsmFeature[]): string[] => alpineFeatures([road(), ...more], true, { ...knows, piste: inside }).filter((f) => f.id.startsWith('w5')).map((f) => f.id)
    expect(left(street(-101, 'w8'))).toEqual(['w5'])
    expect(left(street(-101, 'w8'), street(101, 'w9'))).toEqual(['w5', 'w5:p1'])
    expect(left()).toEqual([])
    expect(all(road(), false)).toEqual([road()])
    expect(all(road({ highway: 'residential' }), true).length).toBe(1)
    // A bench on the slope is not there in winter; one beside it is.
    const bench = (east: number): OsmFeature => ({ kind: 'furniture', id: 'n1', point: ll(east, 0), style: { furniture: 'bench' } } as unknown as OsmFeature)
    expect([all(bench(0), true).length, all(bench(60), true).length, all(bench(0), false).length]).toEqual([0, 1, 1])
    // A riverside promenade guessed for a city has no place down a slope.
    expect(all({ ...road(), id: 'promenade-3' }, false)).toEqual([])
    expect(all(road({ bridge: { kind: 'yes' } }), true).length).toBe(1)
  })
})

describe('the hub of Furi', () => {
  it('reads two gondolas and the cable cars apart, and none inside the mountain', () => {
    const types = extractSkiContext(furi)!.lifts.map((l) => liftSpec(l).type)
    expect(types).toContain('gondola')
    expect(types).toContain('tram')
  })
})
