// @vitest-environment node
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import * as THREE from 'three'
import { GRANDVALIRA_FILES, parseSkiArea, parseOffPiste, parsePois, parseStations, type SkiLift } from './ski-data'
import { buildSkiLayer, dashedSegments, drapePolygon, SKI_LEGEND_KEYS, type SkiProjection } from './ski-layer'
import { buildLifts3d, liftFamily, liftSupportTops, samplesAlong, vehicleSpacingM, MAX_VEHICLES } from './ski-lifts3d'
import { declutter, elevationDatum, poiLabelText } from './ski-pois'

const pub = (u: string) => JSON.parse(readFileSync(resolve(__dirname, '../../../public', u.replace(/^\//, '')), 'utf8')) as unknown
const area = parseSkiArea(pub(GRANDVALIRA_FILES.runs), pub(GRANDVALIRA_FILES.lifts), pub(GRANDVALIRA_FILES.peaks), {
  offPiste: pub(GRANDVALIRA_FILES.offPiste), stations: pub(GRANDVALIRA_FILES.stations), pois: pub(GRANDVALIRA_FILES.pois),
})

// Local plane around Grandvalira; a gentle synthetic slope stands in for the DEM.
const LAT0 = 42.55; const LON0 = 1.68
const proj: SkiProjection = {
  project: (lon, lat) => ({ x: (lon - LON0) * 111_320 * Math.cos(LAT0 * Math.PI / 180), z: -(lat - LAT0) * 110_574 }),
  groundAt: (x, z) => 0.05 * x - 0.03 * z,
}

describe('extended ski snapshot', () => {
  it('ships every new class', () => {
    const kinds = (xs: Array<{ kind: string }>) => new Set(xs.map((x) => x.kind))
    expect(area.offPiste!.some((r) => r.kind === 'snow_park')).toBe(true)
    expect(area.offPiste!.some((r) => r.kind === 'freeride')).toBe(true)
    expect(area.stations!.filter((s) => s.kind === 'station').length).toBeGreaterThan(20)
    expect(area.stations!.some((s) => s.footprint)).toBe(true)
    const pk = kinds(area.pois!)
    for (const k of ['restaurant', 'parking', 'lake']) expect(pk.has(k)).toBe(true)
    expect(area.lifts.filter((l) => l.pylons && l.pylons.length).length).toBeGreaterThan(20)
    expect(area.runs.some((r) => r.area)).toBe(true)
    // Freeride routes are drawn apart, never as groomed ribbons.
    expect(area.runs.some((r) => r.difficulty === 'freeride' || r.difficulty === 'extreme')).toBe(false)
  })

  it('keeps the snapshot small', () => {
    const bytes = Object.values(GRANDVALIRA_FILES).reduce((n, u) => n + readFileSync(resolve(__dirname, '../../../public', u.slice(1))).length, 0)
    expect(bytes).toBeLessThan(3 * 1024 * 1024)
  })

  it('parses raw OSM-tagged features too', () => {
    const fc = (geometry: unknown, properties: Record<string, unknown>) => ({ type: 'FeatureCollection', features: [{ type: 'Feature', geometry, properties }] })
    const line = { type: 'LineString', coordinates: [[1.6, 42.5], [1.61, 42.51]] }
    expect(parseOffPiste(fc(line, { 'piste:type': 'downhill', 'piste:difficulty': 'freeride' }))[0].kind).toBe('freeride')
    expect(parseOffPiste(fc(line, { 'piste:type': 'nordic' }))[0].kind).toBe('nordic')
    expect(parseOffPiste(fc(line, { 'piste:type': 'downhill' }))).toEqual([])
    const ring = { type: 'Polygon', coordinates: [[[1.6, 42.5], [1.601, 42.5], [1.601, 42.501], [1.6, 42.5]]] }
    const st = parseStations(fc(ring, { levels: 2 }))[0]
    expect(st.kind).toBe('station_building'); expect(st.heightM).toBeCloseTo(6.4)
    const poi = parsePois(fc(ring, { kind: 'restaurant', name: 'Pi de Migdia' }))[0]
    expect(poi.footprint).not.toBeNull(); expect(poi.at[0]).toBeGreaterThan(1.6)
    expect(parsePois(fc(line, { kind: 'shop' }))).toEqual([])
  })
})

describe('lifts in 3D', () => {
  const lift = (over: Partial<SkiLift>): SkiLift => ({ id: 'l', name: null, kind: 'chair_lift', ref: null, line: [[1.68, 42.55], [1.69, 42.56]], ...over })

  it('spaces vehicles from capacity and occupancy, else a fixed gap', () => {
    // 5 m/s × 3600 × 4 / 2400 p/h = 30 m.
    expect(vehicleSpacingM({ kind: 'chair_lift', capacity: 2400, occupancy: 4 })).toBeCloseTo(30)
    expect(vehicleSpacingM({ kind: 'gondola', capacity: null, occupancy: null })).toBe(60)
    expect(vehicleSpacingM({ kind: 'magic_carpet', capacity: 1000, occupancy: 1 })).toBe(0)
    expect(liftFamily('platter')).toBe('drag'); expect(liftFamily('magic_carpet')).toBe('carpet')
  })

  it('puts pylons at mapped vertices only, or evenly on long unmapped spans', () => {
    const line: SkiLift['line'] = [[1.68, 42.55], [1.682, 42.552], [1.684, 42.554], [1.686, 42.556]]
    const mapped = liftSupportTops(lift({ line, pylons: [2] }), proj)
    expect(mapped.length).toBe(3)
    expect(mapped.filter((s) => s.station).length).toBe(2)
    const even = liftSupportTops(lift({ line: [[1.68, 42.55], [1.69, 42.56]], pylons: null }), proj)
    expect(even.length).toBeGreaterThan(5)
    // Pylon tops stand 12 m above the ground for a chair lift.
    expect(even[2].y - even[2].base).toBeCloseTo(12)
  })

  it('samples vehicles along a cable at the spacing', () => {
    const track = [{ x: 0, y: 10, z: 0 }, { x: 0, y: 10, z: 300 }]
    const s = samplesAlong(track, 30)
    expect(s.length).toBe(10)
    expect(s[1].z - s[0].z).toBeCloseTo(30)
    // Sags below the chord mid-span.
    expect(Math.min(...s.map((p) => p.y))).toBeLessThan(10)
  })

  it('builds instanced vehicles, pylons and stations and caps them on phones', () => {
    const full = buildLifts3d(area.lifts, area.stations!, proj, { capScale: 1 })
    expect(full.stats.vehicles).toBeGreaterThan(500)
    expect(full.stats.vehicles).toBeLessThanOrEqual(MAX_VEHICLES)
    expect(full.stats.pylons).toBeGreaterThan(300)
    expect(full.stats.footprints).toBeGreaterThan(0)
    const inst = full.group.children.filter((c) => (c as THREE.InstancedMesh).isInstancedMesh)
    expect(inst.length).toBeGreaterThan(5)
    const phone = buildLifts3d(area.lifts, area.stations!, proj, { capScale: 0.25 })
    expect(phone.stats.vehicles).toBeLessThanOrEqual(MAX_VEHICLES * 0.25)
    full.dispose(); phone.dispose()
    expect(full.group.children.length).toBe(0)
  })
})

describe('off-piste and POIs', () => {
  it('dashes a line and drapes a polygon on the ground', () => {
    const pts = Array.from({ length: 21 }, (_, i) => ({ x: 0, y: 0, z: i * 5 }))
    const d = dashedSegments(pts, 20)
    expect(d.length / 6).toBeGreaterThan(5); expect(d.length / 6).toBeLessThan(15)
    const tri = drapePolygon([[1.68, 42.55], [1.685, 42.55], [1.685, 42.553], [1.68, 42.55]], proj, 1)
    expect(tri.length % 9).toBe(0)
    // Split into many small triangles that follow the slope.
    expect(tri.length / 9).toBeGreaterThan(50)
    const x = tri[0]; const z = tri[2]
    expect(tri[1]).toBeCloseTo(0.05 * x - 0.03 * z + 1, 3)
  })

  it('labels with name and elevation, and declutters by priority', () => {
    expect(poiLabelText('Pi de Migdia', 2104)).toBe('Pi de Migdia · 2100 m')
    expect(poiLabelText(null, 2100)).toBeNull()
    const kept = declutter([
      { id: 'a', kind: 'parking', x: 0, z: 0, priority: 1 },
      { id: 'b', kind: 'restaurant', x: 50, z: 0, priority: 5 },
      { id: 'c', kind: 'cafe', x: 1000, z: 0, priority: 3 },
    ])
    expect(kept.map((k) => k.id).sort()).toEqual(['b', 'c'])
  })

  it('derives the elevation datum from peaks', () => {
    expect(elevationDatum([{ ele: 2500, groundY: 500 }, { ele: 2600, groundY: 600 }, { ele: 2700, groundY: 690 }])).toBe(2000)
    expect(elevationDatum([{ ele: 2500, groundY: 500 }])).toBeNull()
  })

  it('builds the whole layer and frees it in one dispose', () => {
    const built = buildSkiLayer(area, proj, { labels: false, capScale: 0.25 })
    expect(built.stats.vehicles).toBeGreaterThan(0)
    expect(built.stats.offPiste).toBeGreaterThan(0)
    expect(built.group.getObjectByName('ski-snowparks')).toBeTruthy()
    expect(built.group.getObjectByName('ski-lakes')).toBeTruthy()
    expect(built.group.getObjectByName('ski-poi-buildings') ?? built.group.getObjectByName('ski-poi-boxes')).toBeTruthy()
    expect(built.group.getObjectByName('ski-cabins')).toBeTruthy()
    let disposed = 0
    built.group.traverse((o) => { const g = (o as THREE.Mesh).geometry; if (g) g.addEventListener('dispose', () => { disposed++ }) })
    built.dispose()
    expect(disposed).toBeGreaterThan(10)
    expect(built.group.children.length).toBe(0)
  })
})

describe('ski legend locales', () => {
  it('names every legend key in all ten languages', () => {
    for (const lng of ['en', 'es', 'ca', 'fr', 'de', 'it', 'pt', 'ja', 'zh', 'th']) {
      const j = JSON.parse(readFileSync(resolve(__dirname, `../../locales/${lng}/ski.json`), 'utf8')) as { legend: Record<string, string> }
      expect(j.legend.title, lng).toBeTruthy()
      for (const k of SKI_LEGEND_KEYS) expect(j.legend[k], `${lng}.${k}`).toBeTruthy()
    }
  })
})
