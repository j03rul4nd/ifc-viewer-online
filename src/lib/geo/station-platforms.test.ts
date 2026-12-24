import { describe, expect, it } from 'vitest'
import { parseOsmFeatures } from './osm-features'
import { solveSceneVertical, type LayerMeshOptions } from './osm-scene'
import { platformRiseM, roomUnderDecks } from './elevated-station-levels'
import { metresToNormalized } from './geo-math'
import { shelteredForms } from './station-platforms'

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
    const own = profiles.get(ids[0])!, z = own.elevationM.filter((_, i) => { const p = own.points[i], a = own.points[0]; return Math.hypot(p.x - a.x, p.y - a.y) / metresToNormalized(LAT) > 100 && Math.hypot(p.x - a.x, p.y - a.y) / metresToNormalized(LAT) < 260 })
    expect(Math.max(...z) - Math.min(...z)).toBeLessThan(0.3)
    expect(Math.min(...z)).toBeGreaterThan(3)
    const rise = platformRiseM(ids, own.points.slice(5, 10), profiles)!
    expect(rise).toBeCloseTo(z[0], 0)
    // And the wires know there is something over them there, and nowhere else.
    const room = roomUnderDecks(features, profiles, metresToNormalized(LAT)), at = (y: number) => own.points.reduce((b, p) => (Math.abs((own.points[0].y - p.y) / metresToNormalized(LAT)) - (y + 100) < Math.abs((own.points[0].y - b.y) / metresToNormalized(LAT)) - (y + 100) ? b : p))
    expect(own.points.some((p) => typeof room(ids[0], p.x, p.y) === 'number')).toBe(true)
    expect(room(ids[0], at(0).x, own.points[0].y)).toBe(true)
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
