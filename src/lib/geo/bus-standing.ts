// ─── bus-standing ─────────────────────────────────────────────────────────────
// A BUS AT SOME OF THE STOPS. Invented, like the parked cars: it is part of the
// scenery, off unless somebody asks for it, and it comes off the cars' budget.
//
// It stands where a bus does: front door at the pole, close to the kerb, looking
// the way its lane goes. Which stops have one is seeded by their id.

import * as THREE from 'three'
import type { OsmFeature } from './osm-features'
import { variate } from './feature-variation'
import { latLonToNormalized } from './geo-math'
import { segmentM } from './bus-stops'
import { kerbLine, type BusStopPlan, type V } from './bus-stop-plan'
import { busGeometry, busSolidMaterial } from './bus-stop-models'
import { busPlanOptions, busPlansFor } from './bus-stop-mesh'
import { groundFrameFor } from './osm-scene'
import { streetBridgeZ } from './street-bridges'
import { propCapScale } from './scene-budget'
import { runToEnd } from './steps'
import type { PropsOptions } from './props-scene'

const LENGTH_M = 12, HALF_WIDTH_M = 1.27
/** Its front door is this far ahead of its middle. */
const DOOR_M = 4.9
/** One stop in three has a bus. */
const SHARE = 0.34
const MAX_BUSES = Math.round(24 * propCapScale())
/** Top of the asphalt over the ground: ROAD_LIFT_M in osm-scene. */
const ASPHALT_M = 0.16

export interface StandingBus extends V { yaw: number; stop: string }

/** Where the buses stand, local metres. */
export function standingBuses(plans: ReadonlyArray<BusStopPlan>, features: ReadonlyArray<OsmFeature>, toLocal: (p: { lat: number; lon: number }) => V, max = MAX_BUSES): StandingBus[] {
  const crossings = features.filter((f) => f.style.crossing && f.ring && f.widthM).map((f) => ({ line: f.ring!.map(toLocal), half: f.widthM! / 2 }))
  const out: StandingBus[] = []
  for (const p of [...plans].sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y))) {
    if (out.length >= max) break
    const line = kerbLine(p), road = p.road
    // No room to pass it: a lane and a half beside it, or a lane of its own.
    if (!line || !road || variate(p.id, 71) > SHARE || (road.halfM * 2 < 6.5 && !p.island)) continue
    const head = p.items.find((i) => i.slot === 'pole-jp' || i.slot === 'flag' || i.slot === 'bay-board')
    const door = head ? (head.x - p.kerb.x) * p.travel.x + (head.y - p.kerb.y) * p.travel.y : 1.6
    const q = road.cycleM + 0.35 + HALF_WIDTH_M, mid = door - DOOR_M
    const f = line(mid + 3.4, q), r = line(mid - 3.4, q), l = Math.hypot(f.x - r.x, f.y - r.y)
    // On a tight bend it would cut the corner or stand in the next lane.
    const c = line(mid, q), at = { x: (f.x + r.x) / 2, y: (f.y + r.y) / 2 }
    if (l < 6 || Math.hypot(c.x - at.x, c.y - at.y) > 0.3) continue
    const ends = [line(mid - LENGTH_M / 2, q), line(mid + LENGTH_M / 2, q)]
    if (out.some((b) => Math.hypot(b.x - at.x, b.y - at.y) < LENGTH_M + 2)) continue
    if (crossings.some((z) => z.line.some((_, i) => i > 0 && [at, ...ends].some((e) => segmentM(e, z.line[i - 1], z.line[i]).d < z.half + 1.6)))) continue
    out.push({ ...at, yaw: Math.atan2(f.y - r.y, f.x - r.x), stop: p.id })
  }
  return out
}

export interface StandingBuses {
  object: THREE.Object3D | null
  count: number
  /** Is this place, in map units, under a bus or right beside one? */
  taken: (nx: number, ny: number) => boolean
}

export function buildStandingBuses(features: ReadonlyArray<OsmFeature>, opts: PropsOptions): StandingBuses {
  const lat = opts.anchorLat, lon = opts.anchorLon ?? 0, frame = groundFrameFor(opts), m = frame.mToN, o = latLonToNormalized(lat, lon)
  const toLocal = (p: { lat: number; lon: number }): V => { const n = latLonToNormalized(p.lat, p.lon); return { x: (n.nx - o.nx) / m, y: (n.ny - o.ny) / m } }
  const spots = features.some((f) => f.style.busStop) ? standingBuses(runToEnd(busPlansFor(features, lat, lon, m)), features, toLocal) : []
  if (!spots.length) return { object: null, count: 0, taken: () => false }
  const mesh = new THREE.InstancedMesh(busGeometry(busPlanOptions(lat, lon).drivesLeft ? 1 : -1), busSolidMaterial(), spots.length)
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 0, 1), one = new THREE.Vector3(m, m, m)
  spots.forEach((b, i) => {
    const nx = o.nx + b.x * m, ny = o.ny + b.y * m, z = (streetBridgeZ(opts.vertical, nx, ny) ?? frame.groundZ(nx, ny)) + ASPHALT_M * m
    mesh.setMatrixAt(i, M.compose(new THREE.Vector3(b.x * m, b.y * m, z), q.setFromAxisAngle(up, b.yaw), one))
  })
  mesh.instanceMatrix.needsUpdate = true
  mesh.computeBoundingSphere()
  const group = new THREE.Group()
  // `osm-vehicles`: measured, shared out and dropped far away like the cars.
  mesh.name = 'osm-vehicles-bus-at-stop'; group.name = 'osm-vehicles-buses'
  group.renderOrder = 5
  group.position.set(o.nx, o.ny, 0)
  group.add(mesh)
  return {
    object: group, count: spots.length,
    taken: (nx, ny) => { const x = (nx - o.nx) / m, y = (ny - o.ny) / m; return spots.some((b) => Math.hypot(b.x - x, b.y - y) < 10) },
  }
}
