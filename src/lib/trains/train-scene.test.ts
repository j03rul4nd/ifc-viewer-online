import { describe, expect, it } from 'vitest'
import { parseOsmFeatures } from '../geo/osm-features'
import type { LayerMeshOptions } from '../geo/osm-scene'
import { buildTrainScene } from './train-scene'
import { isTrainTunnel } from '../geo/station-levels'
import { platformStops } from './rail-tracks'
import { feedServices } from './train-service'

const LAT = 35.69, LON = 139.69, KX = 111_320 * Math.cos((LAT * Math.PI) / 180), KY = 111_132
const at = ([x, y]: number[]): { lat: number; lon: number } => ({ lat: LAT + y / KY, lon: LON + x / KX })
const way = (id: number, pts: number[][], tags: Record<string, string>): unknown => ({ type: 'way', id, tags, geometry: pts.map(at) })
const tunnel = { railway: 'subway', name: 'Line 1', tunnel: 'yes', layer: '-4', oneway: 'yes' }
const features = parseOsmFeatures({
  elements: [
    way(1, [[-600, 0], [-120, 0]], tunnel), way(2, [[-120, 0], [120, 0]], tunnel), way(3, [[120, 0], [600, 0]], tunnel),
    way(4, [[-50, 3], [50, 3], [50, 5], [-50, 5], [-50, 3]], { railway: 'platform', layer: '-4', tunnel: 'yes', area: 'yes' }),
  ],
})
const opts = { anchorLat: LAT, anchorLon: LON } as LayerMeshOptions

describe('rails whose height a scene gives', () => {
  const given = [{ ways: ['w2'], z: -15.8, carM: 16.6 }]

  it('puts the track there, its platform a metre over it, and shows it in every view of the ground', () => {
    const s = buildTrainScene(features, opts, false, given), [t] = s.tracks
    expect(s.tracks).toHaveLength(1)
    for (const p of t.pts) if (Math.abs(p.x) < 119) expect(p.z).toBeCloseTo(-15.8, 6)
    expect(s.platforms.some((r) => r.every((p) => Math.abs(p.z + 14.8) < 1e-6))).toBe(true)
    expect(platformStops(t, s.platforms)).toHaveLength(1)
    // Seen where the model is, and still hidden in the tunnel either side.
    expect(t.under.some(([a, b]) => t.length / 2 > a && t.length / 2 < b)).toBe(false)
    expect(t.under).toHaveLength(2)
  })

  it('eases into the typical depth of the same line, without a step', () => {
    const typical = buildTrainScene(features, opts, true).tracks[0], [t] = buildTrainScene(features, opts, true, given).tracks
    expect(Math.min(...typical.pts.map((p) => p.z))).toBeLessThan(-16.5)
    t.pts.slice(1).forEach((p, i) => expect(Math.abs(p.z - t.pts[i].z)).toBeLessThan(0.07 * Math.hypot(p.x - t.pts[i].x, p.y - t.pts[i].y) + 1e-6))
    expect(t.pts[0].z).toBeCloseTo(typical.pts[0].z, 6)
  })

  it('runs trains of the cars it says, as many as the platform holds', () => {
    const s = buildTrainScene(features, opts, false, given), id = 'odpt.Station:Toei.Oedo.'
    const [a] = feedServices(s.tracks, s.platforms, [{ id: `${id}A`, railway: 'r', name: 'A', x: 0, y: 0 }, { id: `${id}B`, railway: 'r', name: 'B', x: 900, y: 0 }], { r: /Line 1/ })
    expect(s.tracks[0].carM).toBe(16.6)
    expect(a.cars).toBe(5)
  })

  it('has its tracks whole before the city is built, from the tunnels alone', () => {
    const street = parseOsmFeatures({ elements: [way(9, [[-300, 40], [300, 40]], { railway: 'rail', name: 'Line 9' })] })
    const whole = buildTrainScene([...features, ...street], opts, false, given), early = buildTrainScene([...features, ...street].filter(isTrainTunnel), opts, false, given)
    expect(whole.tracks).toHaveLength(2)
    expect(early.tracks).toEqual(whole.tracks.filter((t) => t.line === 'Line 1'))
    expect(early.platforms).toEqual(whole.platforms)
  })

  it('changes nothing when no scene gives any', () => {
    const { toLocal: _a, ...none } = buildTrainScene(features, opts, true, []), { toLocal: _b, ...typical } = buildTrainScene(features, opts, true)
    expect(none).toEqual(typical)
    expect(none.tracks[0].carM).toBeUndefined()
  })
})
