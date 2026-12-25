// Raised stations read from real places: cropped OpenStreetMap data (© contributors, ODbL).
import { describe, expect, it } from 'vitest'
import { parseOsmFeatures, type OsmFeature } from './osm-features'
import { solveSceneVertical, type LayerMeshOptions } from './osm-scene'
import { chainsOf, stationGroups, STREET_CLEAR_M, TRACK_DECK_M, type StationForm } from './station-form'
import { clearOfLanes, columnsAt, raisedStationForms, raisedStationSteps, streetPlan } from './elevated-station'
import { railVertical } from './station-platforms'
import { readVerticalTags } from './vertical'
import { localFrame } from './street-furniture'
import { runToEnd } from './steps'
import siam from './__fixtures__/city/station-siam.json'
import asok from './__fixtures__/city/station-asok.json'
import shinjuku from './__fixtures__/city/station-shinjuku.json'

function scene(json: unknown, lat: number, lon: number): { features: OsmFeature[]; opts: LayerMeshOptions; raised: StationForm[]; grade: StationForm[]; L: ReturnType<typeof localFrame> } {
  const features = parseOsmFeatures(json)
  const opts: LayerMeshOptions = { anchorLat: lat, anchorLon: lon, quality: 'detailed' }
  opts.vertical = solveSceneVertical(features, opts)
  const forms = runToEnd(raisedStationForms(features, opts as never))
  return { features, opts, ...forms, L: localFrame(opts as never) }
}
const S = scene(siam, 13.74565, 100.53416), A = scene(asok, 13.73707, 100.56026), K = scene(shinjuku, 35.6896, 139.7005)

/** What makes a section buildable, whatever the station. */
function sound(f: StationForm): void {
  f.levels.forEach((lv, k) => {
    // Level along its whole length, and a train's door over the rail.
    expect(Math.max(...lv.railZ) - Math.min(...lv.railZ)).toBeLessThan(0.6)
    lv.platformZ.forEach((z, i) => { expect(z - lv.railZ[i]).toBeGreaterThan(0.25); expect(z - lv.railZ[i]).toBeLessThan(1.3) })
    for (const p of lv.platforms) for (let i = p.from; i <= p.to; i++) {
      const r = p.right[i - p.from], l = p.left[i - p.from]
      expect(l).toBeGreaterThan(r)
      // No track inside a platform, and none nearer than a train is wide.
      for (const t of lv.tracks) if (Number.isFinite(t[i])) expect(t[i] < r - 1.4 || t[i] > l + 1.4).toBe(true)
    }
    if (k) expect(lv.railZ[0] - f.levels[k - 1].railZ[0]).toBeGreaterThan(6)
  })
  const c = f.concourse
  if (c) {
    expect(c.floorZ - 0.5 - Math.max(...f.sections.map((s) => s.groundZ))).toBeGreaterThanOrEqual(STREET_CLEAR_M - 0.6)
    expect(Math.min(...f.levels[0].railZ) - TRACK_DECK_M - c.floorZ).toBeGreaterThan(2.3)
  }
}

describe('raised stations', () => {
  it('reads two storeys of tracks, each with its island platform, from two layers and an outline', () => {
    const f = S.raised.find((x) => x.building === 'w40007276')!
    expect(f.levels).toHaveLength(2)
    for (const lv of f.levels) {
      expect(lv.tracks).toHaveLength(2)
      expect(lv.platforms).toHaveLength(1)
      expect(lv.platforms[0]).toMatchObject({ source: 'estimated', trackLeft: true, trackRight: true })
    }
    expect(f.concourse).not.toBeNull()
    sound(f)
  })

  it('puts mapped platforms either side of the tracks and does not draw them twice', () => {
    const [f] = A.raised
    expect(f.levels).toHaveLength(1)
    expect(f.levels[0].platforms.map((p) => p.source)).toEqual(['mapped', 'mapped'])
    expect(A.features.filter((x) => x.style.railKind === 'platform').every((x) => x.style.raisedStation === f.id)).toBe(true)
    sound(f)
  })

  it('ends the footbridges at the floor of the hall', () => {
    expect(A.raised[0].concourse!.estimated).toBe(false)
  })

  it('stands no column in a lane', () => {
    for (const s of [S, A]) for (const f of s.raised) {
      const plan = streetPlan(s.features, s.L.toLocal, f.sections, 60)
      f.sections.forEach((q, i) => {
        const at = (d: number): { x: number; y: number } => ({ x: q.x - q.uy * d, y: q.y + q.ux * d })
        for (const d of columnsAt(plan, at, f.right[i], f.left[i])) expect(clearOfLanes(plan, at(d), 0.9)).toBe(true)
      })
    }
  })

  it('draws one mesh within reason, that says it is an estimate and can be picked', () => {
    const l = runToEnd(raisedStationSteps(S.features, S.opts as never))!
    expect(l.object.userData.approximate).toBe(true)
    expect(l.triangles).toBeLessThan(90_000)
    expect(l.ranges.some((r) => r.id === 'w40007276' && r.end > r.start)).toBe(true)
    l.object.traverse((o) => { const p = (o as unknown as { geometry?: { attributes: { position: { array: ArrayLike<number> } } } }).geometry?.attributes.position.array; if (p) for (let i = 0; i < p.length; i++) expect(Number.isFinite(p[i])).toBe(true) })
  }, 30_000)

  it('leaves nothing behind when a model takes the place of the outline', () => {
    const rest = A.features.filter((f) => f.id !== A.raised[0].building)
    expect(runToEnd(raisedStationForms(rest, A.opts as never)).raised).toHaveLength(0)
  })
})

describe('platforms on the ground', () => {
  it('keeps covered tracks at street level and roofs the platforms that say they have one', () => {
    const covered = K.features.filter((f) => f.kind === 'rail' && f.style.railKind === 'track' && f.vertical?.structure === 'covered')
    expect(covered.length).toBeGreaterThan(8)
    for (const f of covered) for (const z of K.opts.vertical!.get(f.id)?.elevationM ?? []) expect(z).toBeGreaterThan(-1)
    expect(K.grade.length).toBeGreaterThan(5)
    K.grade.forEach(sound)
  })

  it('leaves a real tunnel alone', () => {
    const t = (tags: Record<string, string>): string => railVertical({ railway: 'rail', ...tags }, readVerticalTags({ railway: 'rail', ...tags })).structure
    expect(t({ tunnel: 'yes' })).toBe('tunnel')
    expect(t({ tunnel: 'yes', layer: '-1' })).toBe('tunnel')
    expect(t({ tunnel: 'yes', covered: 'yes', layer: '-2' })).toBe('tunnel')
    expect(t({ tunnel: 'yes', level: '-1' })).toBe('tunnel')
    expect(t({ tunnel: 'yes', covered: 'yes', level: '0' })).toBe('covered')
    expect(t({ tunnel: 'yes', layer: '-1', level: '0' })).toBe('covered')
  })
})

describe('chainsOf', () => {
  it('joins ways end to end, straight on at a switch', () => {
    const c = chainsOf([{ id: 'a', line: [{ x: 0, y: 0 }, { x: 10, y: 0 }] }, { id: 'c', line: [{ x: 20, y: 0 }, { x: 10, y: 0 }] }, { id: 'b', line: [{ x: 10, y: 0 }, { x: 20, y: 3 }] }])
    expect(c.map((x) => x.pieces)).toEqual([['a', 'c'], ['b']])
    expect(c[0].line.map((p) => p.x)).toEqual([0, 10, 20])
    expect(c[0].seg).toEqual(['a', 'c'])
  })

  it('needs a raised track: a station on the ground is not one of these', () => {
    expect(stationGroups(K.features.filter((f) => f.vertical?.structure !== 'bridge'), K.L.toLocal)).toHaveLength(0)
  })
})
