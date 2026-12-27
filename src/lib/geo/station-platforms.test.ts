import { describe, expect, it } from 'vitest'
import { parseOsmFeatures } from './osm-features'
import { solveSceneVertical, type LayerMeshOptions } from './osm-scene'
import { platformRiseM, roomUnderDecks } from './elevated-station-levels'
import { metresToNormalized } from './geo-math'
import { clearOfTracks, PLATFORM_CLEAR_M, shelteredForms } from './station-platforms'

const LAT = 35.66, LON = 139.7, KX = 111_320 * Math.cos((LAT * Math.PI) / 180)
const local = (p: { lat: number; lon: number }): { x: number; y: number } => ({ x: (p.lon - LON) * KX, y: (p.lat - LAT) * 111_132 })
let id = 1
const way = (pts: number[][], tags: Record<string, string>): unknown => ({ type: 'way', id: id++, tags, geometry: pts.map(([x, y]) => ({ lat: LAT + y / 111_132, lon: LON + x / KX })) })
const line = (x: number, y0: number, y1: number, tags: Record<string, string>): unknown => { const p: number[][] = []; for (let y = y0; y < y1; y += 20) p.push([x, y]); return way([...p, [x, y1]], { railway: 'rail', ...tags }) }
const quay = (tags: Record<string, string> = {}, x0 = 2, x1 = 10): unknown => way([[x0, 0], [x1, 0], [x1, 160], [x0, 160], [x0, 0]], { railway: 'platform', ...tags })
const scene = (...elements: unknown[]) => {
  const features = parseOsmFeatures({ elements }), opts: LayerMeshOptions = { anchorLat: LAT, anchorLon: LON, quality: 'detailed' }
  const profiles = solveSceneVertical(features, opts)!
  return { features, profiles, platform: features.find((f) => f.style.railKind === 'platform')! }
}

describe('platforms and their trains', () => {
  it('takes its height from the line beside it, unless somebody measured it', () => {
    const at = (rail: Record<string, string>, own: Record<string, string> = {}): number => scene(quay(own), line(0, -50, 250, rail)).platform.style.platformHeightM!
    // Cape gauge trains have a high floor; a tram is boarded from a kerb.
    expect(at({ gauge: '1067' })).toBeCloseTo(1.43, 1)
    expect(at({ gauge: '1435' })).toBeCloseTo(1.09, 1)
    expect(at({ railway: 'tram' })).toBeLessThan(0.4)
    expect(at({ gauge: '1067' }, { height: '0.92' })).toBeCloseTo(0.92)
  })

  it('stays level on an embankment, at the height of its own tracks and not of the line that crosses over', () => {
    const { profiles, platform, features } = scene(quay(),
      line(0, -300, -100, { embankment: 'yes' }), line(0, -100, 260, { level: '2' }), line(0, 260, 300, { bridge: 'yes', layer: '1' }), line(0, 300, 600, { embankment: 'yes' }),
      way([[-200, 280], [200, 280]], { highway: 'primary' }),
      way([[-200, 80], [-60, 80], [60, 80], [200, 80]], { railway: 'subway', bridge: 'yes', layer: '2' }))
    const ids = platform.style.platformTracks!, over = features.find((f) => f.style.railSystem === 'subway')!
    expect(ids).not.toContain(over.id)
    const own = profiles.get(ids[0])!, beside = own.stationM.flatMap((s, i) => (s > 100 && s < 260 ? [i] : [])), z = beside.map((i) => own.elevationM[i])
    expect(Math.max(...z) - Math.min(...z)).toBeLessThan(0.3)
    expect(Math.min(...z)).toBeGreaterThan(1.5)
    const rise = platformRiseM(ids, beside.map((i) => own.points[i]), profiles)!
    expect(rise).toBeCloseTo(z[0], 0)
    // And the wires know there is something over them there, and nowhere else.
    const room = roomUnderDecks(features, profiles, metresToNormalized(LAT))
    const [a, b] = [own.points[beside[0]], own.points[beside[beside.length - 1]]], seen = Array.from({ length: 200 }, (_, i) => room(ids[0], a.x + ((b.x - a.x) * i) / 199, a.y + ((b.y - a.y) * i) / 199))
    expect(seen.some((r) => typeof r === 'number' && r > 4)).toBe(true)
    expect(seen[0]).toBe(true)
  })

  it('has a canopy where it is tagged sheltered, except under a mapped roof', () => {
    const levelAt = (): { z: number; groundZ: number } => ({ z: 0.4, groundZ: 0 })
    const forms = (...e: unknown[]) => shelteredForms(scene(...e).features, local, levelAt)
    const rail = line(0, -50, 250, {})
    expect(forms(quay({ shelter: 'yes' }), rail)).toHaveLength(1)
    expect(forms(quay(), rail)).toHaveLength(0)
    expect(forms(quay({ shelter: 'yes' }), rail, way([[-20, -20], [30, -20], [30, 200], [-20, 200], [-20, -20]], { building: 'train_station', height: '14' }))).toHaveLength(0)
    const half = forms(quay({ shelter: 'yes' }), rail, way([[-20, -20], [30, -20], [30, 80], [-20, 80], [-20, -20]], { building: 'train_station', height: '14' }))
    const [p] = half[0].levels[0].platforms
    expect(half[0].sections[p.from].s + half[0].sections[p.to].s).toBeGreaterThan(0)
    expect(p.to - p.from).toBeLessThan(half[0].sections.length * 0.65)
  })
})

describe('platforms and what runs beside them', () => {
  const near = (ring: Array<{ x: number; y: number }>, x: number): number => Math.min(...ring.map((p) => Math.abs(p.x - x)))

  it('moves the drawn edge back where a train would run into it, and only there', () => {
    const ring = [{ x: 0.8, y: 0 }, { x: 8, y: 0 }, { x: 8, y: 100 }, { x: 2, y: 100 }], track = [{ x: 0, y: -50 }, { x: 0, y: 150 }]
    const out = clearOfTracks(ring, [track])!
    expect(near(out, 0)).toBeGreaterThanOrEqual(PLATFORM_CLEAR_M - 1e-6)
    // The far side and the corner that was clear stay where they were.
    expect(out).toContainEqual({ x: 8, y: 0 }); expect(out).toContainEqual({ x: 8, y: 100 })
    expect(Math.max(...out.map((p) => p.x))).toBe(8)
    expect(clearOfTracks([{ x: 2, y: 0 }, { x: 8, y: 0 }, { x: 8, y: 100 }, { x: 2, y: 100 }], [track])).toBeNull()
  })

  it('moves an edge drawn over the track to its own side', () => {
    const out = clearOfTracks([{ x: -0.6, y: 0 }, { x: 8, y: 0 }, { x: 8, y: 100 }, { x: -0.6, y: 100 }], [[{ x: 0, y: -50 }, { x: 0, y: 150 }]])!
    expect(Math.min(...out.map((p) => p.x))).toBeGreaterThanOrEqual(PLATFORM_CLEAR_M - 1e-6)
  })

  it('keeps the mapped ring, and puts what tracks run across somewhere else', () => {
    const { platform } = scene(quay({}, 1, 9), line(0, -50, 250, {}))
    expect(local(platform.ring![0]).x).toBeCloseTo(1, 1)
    expect(Math.min(...platform.style.clearRing!.map((p) => local(p).x))).toBeCloseTo(PLATFORM_CLEAR_M, 1)
    const across = (rail: Record<string, string>): ReturnType<typeof scene>['platform'] =>
      scene(way([[-40, 100], [40, 100], [40, 105], [-40, 105], [-40, 100]], { railway: 'platform' }), line(0, -50, 250, rail), line(8, -50, 250, rail)).platform
    expect(across({}).vertical!.structure).toBe('tunnel')
    // Under a viaduct it is a stop in the street, and not up there.
    expect(across({ bridge: 'viaduct', layer: '1' }).vertical!.structure).toBe('ground')
    expect(across({ bridge: 'viaduct', layer: '1' }).style.platformTracks).toEqual([])
  })
})
