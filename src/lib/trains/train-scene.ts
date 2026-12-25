// ─── train-scene ──────────────────────────────────────────────────────────────
// The mapped rails of the city on screen, as tracks in metres round its anchor,
// at the height the city draws them (the vertical solver's), with its platforms
// and the names of its stations.

import * as THREE from 'three'
import { latLonToNormalized } from '../geo/geo-math'
import { groundFrameFor, RAIL_TOP_M, STREET_RAIL_LIFT_M, type LayerMeshOptions } from '../geo/osm-scene'
import { CUT_WORTH_M } from '../geo/earthworks'
import { drivesOnLeft } from '../geo/driving-side'
import { sampleProfile } from '../geo/vertical-network'
import { solveStationLevels, stationPartsOf } from '../geo/station-levels'
import type { OsmFeature } from '../geo/osm-features'
import { meetPlatforms } from '../geo/underworld/meet-platforms'
import { joinTracks, type P3, type RailWay, type Track } from './rail-tracks'
import type { NamedPlace } from './train-service'

export interface TrainScene {
  tracks: Track[]
  platforms: P3[][]
  places: NamedPlace[]
  /** Normalized map place of metre 0,0,0, and metres → map units. */
  origin: { nx: number; ny: number }
  mToN: number
  toLocal(lat: number, lon: number): { x: number; y: number }
}

/**
 * Rails whose height is known better than the map's typical depth: a scene with a
 * model of the station gives them. A track with a given height is drawn in every
 * view of the ground, because the model is there to be looked into.
 */
export interface GivenRails {
  /** The mapped ways, `w123`. */
  ways: ReadonlyArray<string>
  /** Top of the rails, metres in the map's own heights (0,0,0 of the train scene). */
  z: number
  /** Length of one car, metres; the whole car is scaled by it. */
  carM?: number
}

/** Depths solved once by somebody else, with the height each one stands for: a train then runs in the very tunnel that is drawn. */
export interface SolvedDepths { parts: ReturnType<typeof solveStationLevels>['parts']; zAt(p: { x: number; y: number }, depthM: number, station: number): number }

/** From a given height to the map's typical depth, along the same line. */
const EASE_M = 300
/** Platform over the rails, and how near a given track it lies. */
const PLATFORM_M = 1, PLATFORM_NEAR_M = 6

/** Heights are asked for this often along a track. */
const STEP_M = 6
/** Rail over the floor of a drawn tube. */
const TUBE_RAIL_M = 0.35

export function buildTrainScene(features: ReadonlyArray<OsmFeature>, opts: LayerMeshOptions, underground = false, given: ReadonlyArray<GivenRails> = [], depths?: SolvedDepths): TrainScene {
  const frame = groundFrameFor(opts), mToN = frame.mToN
  const origin = latLonToNormalized(opts.anchorLat, opts.anchorLon ?? 0)
  const toLocal = (lat: number, lon: number): { x: number; y: number } => {
    const n = latLonToNormalized(lat, lon)
    return { x: (n.nx - origin.nx) / mToN, y: (n.ny - origin.ny) / mToN }
  }
  const nx = (x: number): number => origin.nx + x * mToN, ny = (y: number): number => origin.ny + y * mToN
  // Underground the depth is the station model's, typical metres and not a survey.
  const deep = new Map<string, { line: Array<{ x: number; y: number }>; depthM: number[] }>()
  const parts = stationPartsOf(features)
  if (underground) for (const p of depths?.parts ?? solveStationLevels(parts).parts) {
    if (p.part.kind === 'track' || p.part.kind === 'platform') deep.set(p.part.id, { line: p.line.map((q) => toLocal(q.lat, q.lon)), depthM: p.depthM })
  }
  const depthAt = (id: string, x: number, y: number): number | null => {
    const d = deep.get(id.replace(/:\d+$/, ''))
    if (!d) return null
    let best = Infinity, out = d.depthM[0]
    for (let i = 1; i < d.line.length; i++) {
      const a = d.line[i - 1], b = d.line[i], dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy
      const k = l2 > 0 ? Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / l2)) : 0
      const m = Math.hypot(a.x + dx * k - x, a.y + dy * k - y)
      if (m < best) { best = m; out = d.depthM[i - 1] + (d.depthM[i] - d.depthM[i - 1]) * k }
    }
    return out
  }
  const lifted = (f: OsmFeature, ring: ReadonlyArray<{ lat: number; lon: number }>, up: number, closed: boolean): P3[] => {
    // A platform is as high as the tracks it serves.
    const solved = opts.vertical?.get(f.id) ?? opts.vertical?.get(f.style.platformTracks?.[0] ?? ''), sampler = solved ? sampleProfile(solved) : null
    const tunnel = f.vertical?.structure === 'tunnel' || (f.vertical?.layer ?? 0) < 0
    const z = (x: number, y: number): number => {
      const X = nx(x), Y = ny(y)
      const d = tunnel ? depthAt(f.id, x, y) : null
      if (d !== null) return (depths ? depths.zAt({ x, y }, d, -1) : frame.groundZ(X, Y) / mToN - d) + TUBE_RAIL_M
      if (!sampler) return frame.groundZ(X, Y) / mToN + up
      const at = sampler.sample(X, Y), off = at.elevationM - at.groundM
      return frame.zAtElevationM(at.groundM) / mToN + (off < 0 && off > -CUT_WORTH_M ? 0 : off) + up
    }
    const out: P3[] = [], pts = ring.map((p) => toLocal(p.lat, p.lon))
    pts.forEach((b, i) => {
      if (i > 0 && !closed) {
        const a = pts[i - 1], n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / STEP_M)
        for (let k = 1; k < n; k++) { const x = a.x + ((b.x - a.x) * k) / n, y = a.y + ((b.y - a.y) * k) / n; out.push({ x, y, z: z(x, y) }) }
      }
      out.push({ ...b, z: z(b.x, b.y) })
    })
    return out
  }
  const ways: RailWay[] = [], platforms: P3[][] = []
  const known = new Map(given.flatMap((g) => g.ways.map((id) => [id, g] as const)))
  const givenOf = (f: OsmFeature): GivenRails | undefined => known.get(f.id.replace(/:\d+$/, ''))
  const fixed = features.flatMap((f) => { const g = known.size > 0 && f.kind === 'rail' && f.ring ? givenOf(f) : undefined; return g ? [{ g, line: f.name, pts: f.ring!.map((p) => toLocal(p.lat, p.lon)) }] : [] })
  const beside = (ring: ReadonlyArray<P3>): GivenRails | undefined => fixed.find((t) => ring.some((p) => distToLine(p, t.pts) < PLATFORM_NEAR_M))?.g
  for (const f of features) {
    if (f.kind !== 'rail' || !f.ring || f.ring.length < 2) continue
    if (f.style.railKind === 'platform') { platforms.push(lifted(f, f.style.clearRing ?? f.ring, 0, true)); continue }
    if (f.widthM === undefined) continue
    const g = givenOf(f), tunnel = f.vertical?.structure === 'tunnel'
    const pts = lifted(f, f.ring, f.style.railSystem === 'tram' ? STREET_RAIL_LIFT_M : RAIL_TOP_M, false)
    if (g) for (const p of pts) p.z = g.z
    else if (tunnel) for (const p of pts) {
      let d = EASE_M, z = p.z
      for (const t of fixed) if (t.line === f.name) for (const e of [t.pts[0], t.pts[t.pts.length - 1]]) { const m = Math.hypot(e.x - p.x, e.y - p.y); if (m < d) { d = m; z = t.g.z } }
      p.z = z + (p.z - z) * (d / EASE_M)
    }
    ways.push({
      id: f.id, pts, ...(g ? { given: true, carM: g.carM } : {}),
      line: f.name, colour: f.style.railColour, system: f.style.railSystem, service: f.style.railService,
      ...(f.style.gaugeTagged ? { gauge: f.style.railGaugeM } : {}), ...(f.style.overheadWire ? { wire: true } : {}), ...(f.style.railFast ? { fast: true } : {}),
      tunnel: tunnel && !g, runs: f.style.railRuns,
    })
  }
  // A platform in a tunnel is no feature of the map, only a part of its station.
  if (fixed.length > 0) for (const p of parts) {
    if (p.kind !== 'platform' || !p.under) continue
    const ring = p.points.map((q) => ({ ...toLocal(q.lat, q.lon), z: 0 })), g = beside(ring)
    if (g) platforms.push(ring.map((q) => ({ ...q, z: g.z + PLATFORM_M })))
  }
  const tracks = joinTracks(ways, { leftHand: drivesOnLeft(opts.anchorLat, opts.anchorLon ?? 0) })
  if (depths) {
    // The edge of a platform is often mapped as a line alone; those serve a track too.
    const drawn = new Set(features.filter((f) => f.kind === 'rail' && f.style.railKind === 'platform').map((f) => f.id.replace(/:\d+$/, '')))
    for (const p of depths.parts) {
      if (p.part.kind !== 'platform' || p.part.area || p.station < 0 || p.line.length < 2 || p.depthM[0] <= 1 || drawn.has(p.part.id)) continue
      const line = p.line.map((q) => toLocal(q.lat, q.lon)), z = depths.zAt(line[0], p.depthM[0], p.station) + TUBE_RAIL_M, half = (p.part.widthM ?? 4) / 2
      const side = (k: number): P3[] => line.map((q, i) => { const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.y - a.y) || 1; return { x: q.x - ((b.y - a.y) / l) * half * k, y: q.y + ((b.x - a.x) / l) * half * k, z } })
      platforms.push([...side(1), ...side(-1).reverse()])
    }
    meetPlatforms(tracks, platforms)
  }
  return {
    tracks, platforms, origin, mToN, toLocal,
    places: parts.filter((p) => p.kind === 'station' && p.name).map((p) => ({ name: p.name!, ...toLocal(p.points[0].lat, p.points[0].lon) })),
  }
}

function distToLine(p: { x: number; y: number }, line: ReadonlyArray<{ x: number; y: number }>): number {
  let best = Infinity
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i], dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy
    const k = l2 > 0 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2)) : 0
    best = Math.min(best, Math.hypot(a.x + dx * k - p.x, a.y + dy * k - p.y))
  }
  return best
}

/** Metres round the anchor → map units, for an object that is a child of the map. */
export function placeInMap(o: THREE.Object3D, s: Pick<TrainScene, 'origin' | 'mToN'>): void {
  o.position.set(s.origin.nx, s.origin.ny, 0)
  o.scale.setScalar(s.mToN)
}
