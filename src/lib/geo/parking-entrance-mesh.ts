// ─── parking-entrance-mesh ────────────────────────────────────────────────────
// What stands at the entrance of a car park: at a ramp, the height bar, the
// barrier with its ticket post and the "P"; in a facade, the garage door.
//
// The ramp itself, its walls and its bore are earthworks like any other road's
// (sunk-ways, earthworks, road-structures): here is only what tells a car park
// from a road tunnel. Where the ramp is comes from the mapped way; the depth, the
// furniture and how far a shutter is up are ESTIMATES (`userData.approximate`).
//
// Behind a hole in the wall (wall-openings) the first metres of a garage are built:
// cheeks, ceiling, floor, the shutter's guides. Past them a patch goes on, whose
// shader follows the view ray down: floor, painted walls, a row of lamps. Where the
// wall could not be cut the patch lies on it, as the metro stairwell does.
//
// Four draw calls at most, however many entrances.

import * as THREE from 'three'
import type { OsmFeature } from './osm-features'
import { createBarrierMaterial, localFrame, type StreetFurnitureOptions } from './street-furniture'
import { geometryOf, Solids, solidsGeometry, type RGB } from './street-solids'
import { INTERIOR_ORDER } from './road-structures'
import { sceneEarthworksSteps, type SceneEarthworks } from './street-earthworks'
import type { LayerMeshOptions } from './osm-scene'
import { drivesOnLeft } from './driving-side'
import { parkingLotSteps } from './parking-lots'
import { outOf, sillM, PAVEMENT_M, type WallOpening } from './wall-openings'
import { hashId } from './feature-variation'
import { runSliced, type SliceOptions } from './render-scheduler'
import { runToEnd, type Steps } from './steps'

export interface ParkingEntranceLayer {
  object: THREE.Group
  ramps: number
  doors: number
  triangles: number
}

const BLUE: RGB = [0.015, 0.09, 0.4]
const WHITE: RGB = [0.88, 0.89, 0.9]
const STEEL: RGB = [0.2, 0.21, 0.22]
const YELLOW: RGB = [0.78, 0.5, 0.03]
const BLACK: RGB = [0.03, 0.03, 0.035]
const RED: RGB = [0.55, 0.03, 0.03]
const STONE: RGB = [0.319, 0.285, 0.233]
const METAL: RGB = [0.36, 0.37, 0.38]
const KERB: RGB = [0.296, 0.285, 0.253]
const PLANTED: RGB = [0.13, 0.2, 0.08]
const BOLLARD: RGB = [0.62, 0.5, 0.08]
const PLASTER: RGB = [0.52, 0.51, 0.47]
const DADO: RGB = [0.24, 0.25, 0.26]
const STRIPE: RGB = [0.62, 0.42, 0.05]
const SLAB: RGB = [0.2, 0.2, 0.205]
const GRATE: RGB = [0.13, 0.135, 0.14]
const DOOR: RGB = [0.4, 0.41, 0.42]
/** Over anything the sun lights: a lamp at every hour. */
const LAMP: RGB = [1.45, 1.36, 1.15], GO: RGB = [0.1, 1.9, 0.5], STOP: RGB = [0.22, 0.02, 0.02]
/** How far a garage is built behind its wall: one that is open, one behind its shutter, metres. */
const ROOM_M = { open: 2.2, shut: 0.34 }
/** An island over the ground, metres: the lot lies a hand and a half over it. */
const ISLAND_TOP_M = 0.52

interface P2 { x: number; y: number }

/**
 * A "P" on a plate, in the frame of `out`: facing +x, `size` wide, from both sides
 * when it stands on a post. The letter every country uses, and nobody's logo.
 */
function parkingPlate(out: Solids, x: number, y: number, z: number, size: number, both: boolean): void {
  const h = size / 2, T = 0.04
  out.box(x - T, y - h, z - h, x + T, y + h, z + h, BLUE)
  for (const side of both ? [1, -1] as const : [1] as const) {
    const px = x + side * (T + 0.006), S = size
    // u to the reader's right, v up; the stem, the two bars of the bowl and its back.
    const bar = (u0: number, v0: number, u1: number, v1: number): void => {
      const a = y - side * -u0 * S, b = y - side * -u1 * S
      const p = (u: number, v: number): [number, number, number] => [px, u, z + v * S]
      if (side > 0) out.quad(p(a, v0), p(b, v0), p(b, v1), p(a, v1), WHITE)
      else out.quad(p(a, v0), p(b, v0), p(b, v1), p(a, v1), WHITE)
    }
    bar(-0.2, -0.33, -0.08, 0.33)
    bar(-0.08, 0.22, 0.12, 0.33)
    bar(-0.08, -0.06, 0.12, 0.05)
    bar(0.1, -0.02, 0.21, 0.29)
  }
}

/** A round bar across the way in, in stripes, `n` of them. */
function stripes(out: Solids, y0: number, y1: number, x: number, z: number, r: number, a: RGB, b: RGB, step = 0.42): void {
  const n = Math.max(2, Math.round(Math.abs(y1 - y0) / step))
  for (let i = 0; i < n; i++) {
    const p = y0 + ((y1 - y0) * i) / n, q = y0 + ((y1 - y0) * (i + 1)) / n
    out.box(x - r, Math.min(p, q), z - r, x + r, Math.max(p, q), z + r, i % 2 ? b : a)
  }
}

/** `opened`: the openings the walls were cut for, by feature. */
export type ParkingEntranceOptions = StreetFurnitureOptions & { opened?: ReadonlyMap<string, WallOpening> | null }

export function buildParkingEntrances(features: ReadonlyArray<OsmFeature>, opts: ParkingEntranceOptions): ParkingEntranceLayer | null {
  return runToEnd(parkingEntranceSteps(features, opts))
}

/** `buildParkingEntrances` a slice at a time; `undefined` means cancelled. */
export function buildParkingEntrancesSliced(
  features: ReadonlyArray<OsmFeature>, opts: ParkingEntranceOptions, slice: SliceOptions = {},
): Promise<ParkingEntranceLayer | null | undefined> {
  return runSliced(parkingEntranceSteps(features, opts), slice)
}

function* parkingEntranceSteps(features: ReadonlyArray<OsmFeature>, opts: ParkingEntranceOptions): Steps<ParkingEntranceLayer | null> {
  const parks = new Map(features.filter((f) => f.vertical?.carPark).map((f) => [f.id, f]))
  const doors = features.filter((f) => f.style.garageDoor && f.point)
  const lots = yield* parkingLotSteps(features, opts.anchorLat, opts.anchorLon ?? 0)
  if (!parks.size && !doors.length && !lots.some((l) => l.plan.islands.length)) return null
  const L = localFrame(opts), solids = new Solids(), sunken = new Solids()
  // The islands at the ends of rows: a kerb, and what is planted in it.
  for (const l of lots) for (const [k, ring] of l.plan.islands.entries()) {
    if (k % 40 === 0) yield
    const c = ring
    if (L.excluded(c[0])) continue
    const top = Math.max(...c.map((p) => L.groundM(p))) + ISLAND_TOP_M
    island(solids, c, top, (p) => L.groundM(p))
  }
  const left = drivesOnLeft(opts.anchorLat, opts.anchorLon ?? 0)
  const works = parks.size && opts.vertical ? yield* sceneEarthworksSteps(features, opts as LayerMeshOptions, 'road') : null
  let ramps = 0
  if (works) for (const p of works.portals) {
    const f = parks.get(p.wayId)
    if (!f || L.excluded(p.at)) continue
    yield
    ramps++
    rampFurniture(p, works, f, solids, sunken, left, parks)
  }

  const open: Record<'pos' | 'nor' | 'hole' | 'dim' | 'axis', number[]> = { pos: [], nor: [], hole: [], dim: [], axis: [] }
  let made = 0
  for (const f of doors) {
    const at = L.toLocal(f.point!), d = f.style.garageDoor!
    if (L.excluded(at)) continue
    made++
    if (d.form === 'sign') { totem(solids, at, outOf(d.outDeg), (q) => L.groundM(q)); continue }
    if (d.form === 'dock') { dock(solids, at, d, (q) => L.groundM(q)); continue }
    if (d.form === 'hood') { hood(f.id, at, d, solids, open, (q) => L.groundM(q)); continue }
    garageDoor(f.id, at, d, solids, open, (q) => L.groundM(q), opts.opened?.get(f.id) ?? null)
  }
  if (!ramps && !made && !solids.pos.length) return null

  const group = L.group('osm-parking-entrances')
  group.userData.approximate = true
  group.userData.confidence = 'estimated'
  let triangles = solids.pos.length / 9
  const mesh = new THREE.Mesh(solidsGeometry(solids), createBarrierMaterial())
  mesh.name = 'osm-parking-entrance-solid'
  group.add(mesh)
  if (sunken.pos.length) {
    // What hangs at the mouth is under the street: before the lid, or it is cut at ground level.
    const low = new THREE.Group(), at = new THREE.Mesh(solidsGeometry(sunken), mesh.material)
    low.renderOrder = at.renderOrder = INTERIOR_ORDER
    at.name = 'osm-parking-mouth-solid'
    triangles += sunken.pos.length / 9
    low.add(at)
    group.add(low)
  }
  if (open.pos.length) {
    const g = new THREE.Mesh(geometryOf({
      position: [open.pos, 3], normal: [open.nor, 3], aHole: [open.hole, 3], aDim: [open.dim, 4], aAxis: [open.axis, 2],
    }), createGarageMaterial())
    g.name = 'osm-parking-doors'
    g.renderOrder = 5.2
    g.userData.noShadow = true
    triangles += open.pos.length / 9
    group.add(g)
  }
  return { object: group, ramps, doors: made, triangles }

  function rampFurniture(p: SceneEarthworks['portals'][number], w: SceneEarthworks, f: OsmFeature, out: Solids, low: Solids, onLeft: boolean, all: ReadonlyMap<string, OsmFeature>): void {
    const frame = L.frame, m = L.mToN
    const level = (e: number, g: number): number => (frame.zAtElevationM(g) + (e - g) * m) / m
    const bed = level(p.bedM, p.groundM) + 0.22, half = p.halfWidthM
    // Frame of the mouth: +x comes OUT of it, so +y is on the right of who drives in… and left coming out.
    const out2: P2 = { x: -p.into.x, y: -p.into.y }, yaw = Math.atan2(out2.y, out2.x)
    low.at(p.at.x, p.at.y, yaw)
    // The height bar, hung before the opening on two chains.
    const clear = Math.min(p.heightM - 0.12, (f.vertical?.carPark?.headroomM ?? 2.3) - 0.1), top = bed + p.heightM - 0.2
    const zb = bed + clear, reach = half - 0.35
    stripes(low, -reach, reach, 0.35, zb, 0.055, YELLOW, BLACK)
    for (const y of [-reach * 0.7, reach * 0.7]) low.box(0.335, y - 0.012, zb, 0.36, y + 0.012, Math.max(zb + 0.1, top + 0.15), STEEL)
    // The plate over the opening.
    parkingPlate(low, 0.17, 0, bed + p.heightM + 0.5, 0.72, false)
    const isPublic = f.vertical?.carPark?.open === true, head = rampHead(w, p.at)
    // Black and yellow up both jambs, as far as a mirror reaches.
    for (const k of [-1, 1]) for (let i = 0; i < 6; i++) low.box(0.13, k * (half + 0.13) - 0.12, bed + 0.1 + i * 0.2, 0.15, k * (half + 0.13) + 0.12, bed + 0.3 + i * 0.2, i % 2 ? YELLOW : BLACK)
    // The way down seen from its foot: x is the way up.
    const rise = head && head.path.length > 1 ? grade(head.path, level) : 0.14
    drain(low, 0.42, half - 0.32, bed + 0.012, rise)
    if (!isPublic) shutter(low, -0.3, half - 0.02, bed, bed + p.heightM - 0.05, shutterUp(p.wayId, false))

    // The top of the ramp: along the open cut from the mouth to where it meets the street.
    if (!head) return
    rampEdges(low, head.path, level)
    const toward = Math.atan2(head.dir.y, head.dir.x)
    out.at(head.at.x, head.at.y, toward)
    // +x is away from the ramp. Who drives in comes against it, the wheel on the
    // left where people drive on the right: that is where the ticket post stands.
    const wheel = onLeft ? 1 : -1, kerb = head.halfM + 0.3, leaves = all.get(head.wayId)?.vertical?.carPark?.leaves === true
    const z = L.groundM(head.at) + 0.28
    // Where the lane comes straight off the street, all of it stands a step further down.
    const inStreet = (x: number): boolean => {
      const q = { x: head.at.x + head.dir.x * x, y: head.at.y + head.dir.y * x }
      return w.ways.some((o) => o.id !== head.wayId && o.structure !== 'tunnel' && !all.get(o.id) && o.halfWidthM > 1.6 && near(o.points, q, o.halfWidthM + 0.2))
    }
    const x0 = inStreet(0.3) ? -1.7 : -0.6
    const post = { y: wheel * (head.halfM - 0.05) }
    drain(out, x0 + 0.5, head.halfM - 0.12, z - 0.235, 0)
    // Nobody pays at the garage of a house: its door is at the foot, a light at the top.
    if (!isPublic) { signal(out, x0, wheel * (head.halfM + 0.12), z, false); return }
    out.box(x0 - 0.16, post.y - 0.14, z - 0.3, x0 + 0.16, post.y + 0.14, z + 1.02, YELLOW)
    out.box(x0 - 0.18, post.y - 0.16, z + 1.02, x0 + 0.18, post.y + 0.16, z + 1.08, STEEL)
    const far = -wheel * (head.halfM - 0.25)
    stripes(out, post.y - wheel * 0.16, far, x0, z + 0.92, 0.04, WHITE, RED, 0.5)
    // The rest its far end lies in.
    out.box(x0 - 0.05, far - wheel * 0.05, z - 0.3, x0 + 0.05, far + wheel * 0.03, z + 0.86, STEEL)
    signal(out, x0 - 0.02, wheel * (head.halfM + 0.32), z, true)
    if (leaves) roundSign(out, x0 + 0.3, -wheel * (head.halfM + 0.22), z)
    // The machine, a car's length before the arm: on the way in, where one takes the ticket.
    if (head.length > 9 && !leaves && !inStreet(x0 + 3)) {
      const xt = x0 + 1.9
      // On an island with a round nose of its own, and a hood against the rain.
      out.box(xt - 0.5, post.y - 0.24, z - 0.3, xt + 1.0, post.y + 0.24, z + 0.02, KERB)
      out.box(xt + 1.0, post.y - 0.16, z - 0.3, xt + 1.14, post.y + 0.16, z + 0.02, YELLOW)
      out.box(xt + 0.8, post.y - 0.06, z, xt + 0.92, post.y + 0.06, z + 0.8, BOLLARD)
      out.box(xt - 0.24, post.y - 0.2, z + 1.36, xt + 0.24, post.y + 0.2, z + 1.42, STEEL)
      out.box(xt - 0.17, post.y - 0.14, z - 0.3, xt + 0.17, post.y + 0.14, z + 1.32, METAL)
      out.box(xt - 0.13, post.y - wheel * 0.15 - 0.006, z + 0.95, xt + 0.13, post.y - wheel * 0.15 + 0.006, z + 1.22, BLUE)
    }
    // The totem on the pavement, on whichever side has one.
    const side = [-wheel, wheel].find((s) => {
      const q = { x: head.at.x - head.dir.y * s * (kerb + 0.75) * 1, y: head.at.y + head.dir.x * s * (kerb + 0.75) }
      return !w.ways.some((o) => o.structure !== 'tunnel' && o.functional === 'road' && near(o.points, q, o.halfWidthM + 0.3))
        && !w.cutAt(q.x, q.y) && !L.excluded(q)
    })
    if (side !== undefined) {
      const y = side * (kerb + 0.75), q = { x: head.at.x - head.dir.y * y, y: head.at.y + head.dir.x * y }, foot = L.groundM(q)
      pole(out, y, foot)
    }
  }
}

/** The sign on its post at `y`, in the frame of `out`. */
function pole(out: Solids, y: number, foot: number): void {
  out.box(-0.05, y - 0.05, foot - 0.2, 0.05, y + 0.05, foot + PAVEMENT_M + 2.5, STEEL)
  out.box(-0.14, y - 0.14, foot - 0.2, 0.14, y + 0.14, foot + PAVEMENT_M + 0.04, STEEL)
  parkingPlate(out, 0, y, foot + PAVEMENT_M + 2.9, 0.8, true)
}

/** An entrance whose ramp nobody mapped: the sign beside the lane that passes it. */
function totem(out: Solids, at: P2, n: P2, ground: (p: P2) => number): void {
  // Where it stands, beside the street and not on it, is settled already (parking-seat).
  out.at(at.x, at.y, Math.atan2(n.y, n.x))
  pole(out, 0, ground(at))
}

type Level = (e: number, g: number) => number
/** How far the road lies over its bed, metres: the asphalt of a ramp. */
const ASPHALT_M = 0.22

function grade(path: ReadonlyArray<EarthPoint>, level: Level): number {
  const a = path[0], b = path.find((p) => Math.hypot(p.x - a.x, p.y - a.y) > 0.4) ?? a, l = Math.hypot(b.x - a.x, b.y - a.y) || 1
  return (level(b.e, b.g) - level(a.e, a.g)) / l
}

/** A channel with a grating across the lane, from `x` on, in a road that climbs `rise` per metre. */
function drain(out: Solids, x: number, half: number, z: number, rise: number): void {
  const w = 0.3, at = (dx: number): number => z + rise * (x + dx)
  out.quad([x, -half, at(0)], [x + w, -half, at(w)], [x + w, half, at(w)], [x, half, at(0)], [0.02, 0.02, 0.022])
  for (const [a, b] of [[0, 0.035], [w - 0.035, w]]) out.quad([x + a, -half, at(a) + 0.012], [x + b, -half, at(b) + 0.012], [x + b, half, at(b) + 0.012], [x + a, half, at(a) + 0.012], METAL)
  const n = Math.round(half * 2 / 0.12)
  for (let i = 0; i < n; i++) {
    const y = -half + ((i + 0.25) * 2 * half) / n, d = half / n
    out.quad([x, y, at(0) + 0.01], [x + w, y, at(w) + 0.01], [x + w, y + d, at(w) + 0.01], [x, y + d, at(0) + 0.01], GRATE)
  }
}

/** A sectional door in its guides, `up` of it open: panels with a joint between. */
function shutter(out: Solids, x: number, half: number, z0: number, z1: number, up: number): void {
  const foot = z0 + (z1 - z0) * up, n = Math.max(1, Math.round((z1 - foot) / 0.5)), h = (z1 - foot) / n
  for (const k of [-1, 1]) out.box(x - 0.05, k * half - 0.05, z0, x + 0.07, k * half + 0.05, z1, STEEL)
  if (up > 0.95) return
  out.box(x - 0.03, -half, foot, x - 0.01, half, z1, BLACK)
  for (let i = 0; i < n; i++) {
    out.box(x - 0.02, -half + 0.04, foot + i * h + 0.02, x + 0.03, half - 0.04, foot + (i + 1) * h - 0.01, DOOR)
    // The rib down the middle of a panel: what catches the light on a steel door.
    out.box(x + 0.03, -half + 0.08, foot + (i + 0.44) * h, x + 0.042, half - 0.08, foot + (i + 0.56) * h, [0.46, 0.47, 0.48])
  }
  out.box(x + 0.03, -0.09, foot + 0.9, x + 0.06, 0.09, foot + 0.94, BLACK)
}

/** Both sides of the way down: a kerb that keeps tyres off the wall, its edge painted, and lamps in the walls. */
function rampEdges(out: Solids, path: ReadonlyArray<EarthPoint>, level: Level): void {
  out.at(0, 0, 0)
  let run = 0, next = 1.6
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i], l = Math.hypot(b.x - a.x, b.y - a.y)
    if (l < 0.05) continue
    const u = { x: (b.x - a.x) / l, y: (b.y - a.y) / l }, za = level(a.e, a.g) + ASPHALT_M, zb = level(b.e, b.g) + ASPHALT_M
    for (const k of [-1, 1]) {
      // Miters at a bend: the mean of the two sides.
      const side = (p: EarthPoint, d: number): P2 => ({ x: p.x - p.uy * k * d, y: p.y + p.ux * k * d })
      const steps = Math.max(1, Math.round(l / 1))
      for (let s = 0; s < steps; s++) {
        const t0 = s / steps, t1 = (s + 1) / steps, mix = (p: P2, q: P2, t: number): P2 => ({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t })
        const deep = (a.g - a.e) + ((b.g - b.e) - (a.g - a.e)) * t1
        if (deep < 0.25) continue
        const half = a.half, ia = side(a, half - 0.02), ib = side(b, half - 0.02), oa = side(a, half + 0.34), ob = side(b, half + 0.34)
        const [i0, i1, o0, o1] = [mix(ia, ib, t0), mix(ia, ib, t1), mix(oa, ob, t0), mix(oa, ob, t1)], z0 = za + (zb - za) * t0, z1 = za + (zb - za) * t1, h = 0.14
        const face: Array<[number, number, number]> = [[i0.x, i0.y, z0 - 0.1], [i1.x, i1.y, z1 - 0.1], [i1.x, i1.y, z1 + h], [i0.x, i0.y, z0 + h]]
        const top: Array<[number, number, number]> = [[i0.x, i0.y, z0 + h], [i1.x, i1.y, z1 + h], [o1.x, o1.y, z1 + h], [o0.x, o0.y, z0 + h]]
        const paint = Math.floor(run + l * t0) % 2 ? YELLOW : BLACK
        if (k > 0) { out.quad(face[1], face[0], face[3], face[2], paint); out.quad(top[0], top[1], top[2], top[3], KERB) } else { out.quad(face[0], face[1], face[2], face[3], paint); out.quad(top[3], top[2], top[1], top[0], KERB) }
      }
    }
    // A lamp behind its guard, on one side and then the other.
    while (next < run + l) {
      const t = (next - run) / l, deep = (a.g - a.e) + ((b.g - b.e) - (a.g - a.e)) * t, k = Math.round(next / 3.2) % 2 ? 1 : -1
      if (deep > 1.7) {
        const p = { x: a.x + (b.x - a.x) * t - u.y * k * (a.half + 0.3), y: a.y + (b.y - a.y) * t + u.x * k * (a.half + 0.3) }, z = za + (zb - za) * t + 1.25
        out.at(p.x, p.y, Math.atan2(u.x * -k, u.y * k))
        out.box(-0.02, -0.17, z - 0.09, 0.05, 0.17, z + 0.09, STEEL)
        out.box(0.05, -0.13, z - 0.055, 0.075, 0.13, z + 0.055, LAMP)
        out.at(0, 0, 0)
      }
      next += 3.2
    }
    run += l
  }
}

/** Red and green on a post, for who comes down the street: `go` when the car park is open. */
function signal(out: Solids, x: number, y: number, z: number, go: boolean): void {
  out.box(x - 0.035, y - 0.035, z - 0.3, x + 0.035, y + 0.035, z + 1.75, STEEL)
  out.box(x - 0.07, y - 0.1, z + 1.75, x + 0.07, y + 0.1, z + 2.2, BLACK)
  disc(out, x + 0.075, y, z + 2.08, 0.065, go ? STOP : [1.9, 0.12, 0.08])
  disc(out, x + 0.075, y, z + 1.88, 0.065, go ? GO : [0.02, 0.2, 0.05])
}

/** A flat round thing that looks along +x. */
function disc(out: Solids, x: number, y: number, z: number, r: number, tone: RGB, n = 16): void {
  const at = (i: number): [number, number, number] => [x, y + Math.cos((i / n) * Math.PI * 2) * r, z + Math.sin((i / n) * Math.PI * 2) * r]
  for (let i = 0; i < n; i++) out.tri([x, y, z], at(i), at(i + 1), tone)
}

/**
 * A convex mirror on its arm, for who comes out blind onto the pavement: the sky in
 * its upper half, the street bent into the lower one.
 */
function mirror(out: Solids, x: number, y: number, z: number, r = 0.3): void {
  out.box(0, y - 0.02, z - 0.02, x, y + 0.02, z + 0.02, STEEL)
  out.box(x - 0.05, y - r * 0.75, z - r * 0.75, x, y + r * 0.75, z + r * 0.75, STEEL)
  disc(out, x + 0.005, y, z, r, [0.50, 0.13, 0.02], 24)
  const n = 18, w = r * 0.88
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2, up = Math.sin((a0 + a1) / 2)
    // Bulging: each slice a little apart in tone, as what it shows is.
    const c: RGB = up > 0.15 ? [0.42 + 0.14 * up, 0.50 + 0.14 * up, 0.58 + 0.14 * up] : up > -0.35 ? [0.24, 0.235, 0.22] : [0.115, 0.118, 0.125]
    out.tri([x + 0.05, y, z + r * 0.05], [x + 0.012, y + Math.cos(a0) * w, z + Math.sin(a0) * w], [x + 0.012, y + Math.cos(a1) * w, z + Math.sin(a1) * w], c)
  }
}

/** No way in: the sign of the road code at the top of a ramp that only comes up. */
function roundSign(out: Solids, x: number, y: number, z: number): void {
  out.box(x - 0.03, y - 0.03, z - 0.3, x + 0.03, y + 0.03, z + 1.9, STEEL)
  disc(out, x + 0.04, y, z + 2.1, 0.31, WHITE, 24)
  disc(out, x + 0.045, y, z + 2.1, 0.29, [0.52, 0.02, 0.02], 24)
  out.quad([x + 0.05, y - 0.2, z + 2.055], [x + 0.05, y + 0.2, z + 2.055], [x + 0.05, y + 0.2, z + 2.145], [x + 0.05, y - 0.2, z + 2.145], WHITE)
  // Its back, grey as they are.
  out.box(x + 0.03, y - 0.2, z + 1.9, x + 0.036, y + 0.2, z + 2.3, STEEL)
}

function island(out: Solids, c: ReadonlyArray<P2>, top: number, ground: (p: P2) => number): void {
  out.at(0, 0, 0)
  const m = { x: (c[0].x + c[2].x) / 2, y: (c[0].y + c[2].y) / 2 }
  const inner = c.map((p) => { const l = Math.hypot(p.x - m.x, p.y - m.y) || 1; return { x: p.x + ((m.x - p.x) / l) * 0.2, y: p.y + ((m.y - p.y) / l) * 0.2 } })
  // Wound to face up and out whichever way the bay ran.
  const turn = (c[1].x - c[0].x) * (c[2].y - c[1].y) - (c[1].y - c[0].y) * (c[2].x - c[1].x) > 0
  const quad = (a: P2, b: P2, d: P2, e: P2, za: number, zb: number, zd: number, ze: number, t: RGB): void => {
    const v = [[a.x, a.y, za], [b.x, b.y, zb], [d.x, d.y, zd], [e.x, e.y, ze]] as Array<[number, number, number]>
    if (turn) out.quad(v[0], v[1], v[2], v[3], t); else out.quad(v[3], v[2], v[1], v[0], t)
  }
  for (let i = 0; i < 4; i++) {
    const a = c[i], b = c[(i + 1) % 4], ia = inner[i], ib = inner[(i + 1) % 4]
    quad(a, b, b, a, ground(a) - 0.05, ground(b) - 0.05, top, top, KERB)
    quad(a, b, ib, ia, top, top, top, top, KERB)
  }
  quad(inner[0], inner[1], inner[2], inner[3], top - 0.02, top - 0.02, top - 0.02, top - 0.02, PLANTED)
}

/** Where the open cut that starts at a mouth ends, and which way that looks. */
interface RampHead { at: P2; dir: P2; halfM: number; length: number; wayId: string; path: EarthPoint[] }

function rampHead(w: SceneEarthworks, mouth: P2): RampHead | null {
  let at = mouth, best: RampHead | null = null, length = 0
  const path: EarthPoint[] = []
  const used = new Set<string>()
  for (let hop = 0; hop < 6; hop++) {
    let next: { at: P2; dir: P2; halfM: number; deep: number; len: number; o: SceneEarthworks['ways'][number]; s: [number, number] } | null = null
    for (const o of w.ways) {
      if (used.has(o.id)) continue
      for (const [s0, s1] of w.openOn.get(o.id) ?? []) {
        const a = pointAt(o, s0), b = pointAt(o, s1)
        const fromA = Math.hypot(a.x - at.x, a.y - at.y) < 0.6, fromB = Math.hypot(b.x - at.x, b.y - at.y) < 0.6
        if (!fromA && !fromB) continue
        const end = fromA ? b : a, sign = fromA ? 1 : -1
        const deep = end.g - end.e
        if (!next || deep < next.deep) next = { at: end, dir: { x: end.ux * sign, y: end.uy * sign }, halfM: o.halfWidthM, deep, len: s1 - s0, o, s: fromA ? [s0, s1] : [s1, s0] }
        used.add(o.id)
      }
    }
    if (!next) break
    length += next.len
    {
      // The way from the mouth up, a point a metre and a half: each looks up the ramp.
      const { o, s: [from, to] } = next, n = Math.max(1, Math.ceil(Math.abs(to - from) / 1.5)), sign = to > from ? 1 : -1
      for (let i = path.length ? 1 : 0; i <= n; i++) { const p = pointAt(o, from + ((to - from) * i) / n); path.push({ ...p, ux: p.ux * sign, uy: p.uy * sign, half: o.halfWidthM }) }
    }
    best = { at: next.at, dir: next.dir, halfM: next.halfM, length, wayId: next.o.id, path }
    if (next.deep < 0.4) return best
    at = next.at
  }
  return best && length > 5 ? best : null
}

type EarthPoint = P2 & { e: number; g: number; ux: number; uy: number; half: number }
function pointAt(o: SceneEarthworks['ways'][number], s: number): EarthPoint {
  let i = 0
  while (i < o.stationM.length - 2 && o.stationM[i + 1] < s) i++
  const a = o.points[i], b = o.points[i + 1], l = Math.hypot(b.x - a.x, b.y - a.y) || 1
  const t = Math.max(0, Math.min(1, (s - o.stationM[i]) / ((o.stationM[i + 1] - o.stationM[i]) || 1)))
  return {
    x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, ux: (b.x - a.x) / l, uy: (b.y - a.y) / l,
    half: o.halfWidthM,
    e: o.elevationM[i] + (o.elevationM[i + 1] - o.elevationM[i]) * t, g: o.groundM[i] + (o.groundM[i + 1] - o.groundM[i]) * t,
  }
}

function near(line: ReadonlyArray<P2>, p: P2, d: number): boolean {
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i], dx = b.x - a.x, dy = b.y - a.y
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)))
    if (Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t) < d) return true
  }
  return false
}

/** How far a shutter is up, 0 to 1: a public car park is open, a private one mostly shut. */
export function shutterUp(id: string, isPublic: boolean): number {
  if (isPublic) return 1
  return [0, 0, 0.12, 0, 1][hashId(`${id}#shutter`) % 5]
}

type Patches = Record<'pos' | 'nor' | 'hole' | 'dim' | 'axis', number[]>

/** The patch the garage goes on in: `back` metres behind the wall, in the frame at `at`. */
function patch(open: Patches, at: P2, n: P2, w: number, h: number, z: number, back: number, into: number, up: number, seed: number): void {
  const u: P2 = { x: -n.y, y: n.x }
  const corner = (k: number, v: number): void => {
    open.pos.push(at.x - n.x * back + u.x * w * k, at.y - n.y * back + u.y * w * k, z + v * h)
    open.nor.push(n.x, n.y, 0)
    open.hole.push(into, w * k, v * h)
    open.dim.push(w * 2, h, up, seed)
    open.axis.push(-n.x, -n.y)
  }
  for (const [k, v] of [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]]) corner(k, v)
}

const shade = (c: RGB, k: number): RGB => [c[0] * k, c[1] * k, c[2] * k]

/** The first metres behind an opening: floor, cheeks with their stripe, ceiling, each darker than the last. */
function room(out: Solids, w: number, z: number, h: number, deep: number, garage: boolean): void {
  const parts = Math.max(1, Math.round(deep / 0.55))
  for (let i = 0; i < parts; i++) {
    const a = -(deep * i) / parts, b = -(deep * (i + 1)) / parts, k = 0.86 * Math.exp(-(i + 0.4) * 0.42)
    out.quad([b, -w, z], [a, -w, z], [a, w, z], [b, w, z], shade(garage ? SLAB : PLASTER, k))
    out.quad([a, -w, z + h], [b, -w, z + h], [b, w, z + h], [a, w, z + h], shade(PLASTER, k * 0.8))
    for (const s of [-1, 1]) {
      const y = s * w, band = (z0: number, z1: number, c: RGB): void => {
        if (s > 0) out.quad([a, y, z0], [b, y, z0], [b, y, z1], [a, y, z1], shade(c, k)); else out.quad([b, y, z0], [a, y, z0], [a, y, z1], [b, y, z1], shade(c, k))
      }
      if (!garage) { band(z, z + h, PLASTER); continue }
      band(z, z + 0.95, DADO); band(z + 0.95, z + 1.12, STRIPE); band(z + 1.12, z + h, PLASTER)
    }
  }
}

function garageDoor(
  id: string, at: P2, d: NonNullable<OsmFeature['style']['garageDoor']>, out: Solids, open: Patches, ground: (p: P2) => number, cut: WallOpening | null,
): void {
  const n = outOf(d.outDeg), u: P2 = { x: -n.y, y: n.x }, w = d.widthM / 2, h = d.heightM
  const z = cut?.z0 ?? sillM(at, n, w, ground)
  const low = Math.min(...[-w, 0, w].map((k) => ground({ x: at.x + n.x * 0.6 + u.x * k, y: at.y + n.y * 0.6 + u.y * k }))) - 0.1
  // A passage says its length where a door says how far it is up.
  const up = d.passageM ? 2 + Math.min(200, d.passageM) / 100 : shutterUp(id, d.open), seed = (hashId(id) % 97) / 97
  out.at(at.x, at.y, Math.atan2(n.y, n.x))
  if (cut) {
    const deep = up > 0.95 ? ROOM_M.open : ROOM_M.shut
    room(out, w, z, h, deep, !d.passageM)
    patch(open, at, n, w, h, z, deep, up > 0.95 ? deep : 0, up, seed)
    if (!d.passageM) {
      // The guides of the shutter and the box it rolls up in.
      for (const k of [-1, 1]) out.box(-0.24, k > 0 ? w - 0.07 : -w, z, -0.12, k > 0 ? w : -w + 0.07, z + h, STEEL)
      if (up > 0.95) out.box(-0.42, -w, z + h - 0.3, -0.08, w, z + h, METAL)
      // Two lamps on the ceiling of the way in.
      if (up > 0.95) for (const x of [-0.9, -1.8]) { out.box(x - 0.08, -0.55, z + h - 0.09, x + 0.08, 0.55, z + h - 0.02, METAL); out.box(x - 0.06, -0.52, z + h - 0.1, x + 0.06, 0.52, z + h - 0.09, LAMP) }
      if (up > 0.95 && d.open) {
        // Its arm and its post stand in there, out of the way of who walks by.
        out.box(-1.72, w - 0.42, z, -1.42, w - 0.14, z + 1.0, YELLOW)
        out.box(-1.74, w - 0.44, z + 1.0, -1.4, w - 0.12, z + 1.05, STEEL)
        stripes(out, -w + 0.18, w - 0.44, -1.57, z + 0.9, 0.035, WHITE, RED, 0.4)
        drain(out, -0.62, w - 0.05, z + 0.004, 0)
      }
    }
  } else patch(open, at, n, w, h, z, -0.05, 0, up, seed)
  // Jambs and lintel, a hand proud of the wall; the box of the shutter behind it.
  const FRAME = d.passageM ? STONE : METAL, proud = cut ? 0.07 : 0.14
  for (const k of [-1, 1]) out.box(cut ? -0.12 : 0, k > 0 ? w : -w - 0.16, low, proud, k > 0 ? w + 0.16 : -w, z + h + 0.16, FRAME)
  out.box(cut ? -0.12 : 0, -w, z + h, proud, w, z + h + 0.16, FRAME)
  // A step of concrete down to the drive, as wide as the door: the kerb of a drive
  // that comes in on a slant ended before one of its jambs.
  if (cut && !d.passageM) {
    const zf = (y: number): number => ground({ x: at.x + n.x * 1.5 + u.x * y, y: at.y + n.y * 1.5 + u.y * y }) + 0.05
    const [za, zb] = [zf(-w), zf(w)]
    out.quad([0.3, -w, z + 0.02], [1.5, -w, za], [1.5, w, zb], [0.3, w, z + 0.02], SLAB)
    for (const [y, zy] of [[-w, za], [w, zb]]) out.tri([0.3, y, low], [1.5, y, zy], [0.3, y, z + 0.02], SLAB)
  }
  // The sill, and the two posts that keep wheels off the jambs.
  out.box(0, -w, low, 0.32, w, z + 0.015, FRAME)
  if (d.passageM) return
  for (const k of [-1, 1]) {
    const y = k * (w + 0.06)
    out.box(0.42, y - 0.055, low, 0.53, y + 0.055, z + 0.7, BOLLARD)
    out.box(0.418, y - 0.057, z + 0.42, 0.532, y + 0.057, z + 0.52, BLACK)
  }
  if (d.open) {
    stripes(out, -w + 0.1, w - 0.1, 0.24, z + h - 0.16, 0.04, YELLOW, BLACK)
    for (const y of [-w * 0.6, w * 0.6]) out.box(0.23, y - 0.01, z + h - 0.14, 0.25, y + 0.01, z + h + 0.08, STEEL)
    parkingPlate(out, 0.12, 0, z + h + 0.62, 0.78, false)
  }
  if (cut && hashId(`${id}#mirror`) % 3) mirror(out, 0.34, -w - 0.62, z + 2.25)
  // The lamp that turns when it opens.
  out.box(0, w + 0.3, z + h + 0.02, 0.12, w + 0.42, z + h + 0.18, YELLOW)
}

/**
 * A roofed way in that stands by itself: where the drive ends in the open and no
 * ramp fits before it. Two cheeks and a slab that comes down behind, over the
 * ramp nobody mapped: no pit is dug that would have cut the street.
 */
function hood(id: string, at: P2, d: NonNullable<OsmFeature['style']['garageDoor']>, out: Solids, open: Patches, ground: (p: P2) => number): void {
  const n = outOf(d.outDeg), w = d.widthM / 2, h = d.heightM, deep = d.deepM ?? 4, T = 0.22
  const g = (x: number, y: number): number => ground({ x: at.x + n.x * x - n.y * y, y: at.y + n.y * x + n.x * y })
  const z = sillM(at, n, w, ground) - 0.12, top = z + h, low = Math.min(g(0, -w), g(0, w), g(-deep, -w), g(-deep, w)) - 0.3
  // The roof falls towards the back, as the ramp under it does: 17 %, and what stands on the ground.
  const back = Math.max(Math.max(g(-deep, -w), g(-deep, w)) + 0.55, top - deep * 0.3), inn = Math.min(1.6, deep * 0.5)
  out.at(at.x, at.y, Math.atan2(n.y, n.x))
  room(out, w, z, h, inn, true)
  const up = shutterUp(id, d.open)
  if (up > 0.95) patch(open, at, n, w, h, z, inn, inn, up, (hashId(id) % 97) / 97)
  else shutter(out, -0.3, w, z, top, up)
  if (up <= 0.95) patch(open, at, n, w, h, z, inn, inn, 1, 0.5)
  for (const s of [-1, 1]) {
    const y0 = s > 0 ? w : -w - T, y1 = y0 + T, A = top + T, B = back + T
    // A cheek: its two faces, its front and its coping.
    const side = (y: number, out2: number): void => {
      const q: Array<[number, number, number]> = [[-deep, y, low], [0, y, low], [0, y, A], [-deep, y, B]]
      if (out2 < 0) out.quad(q[0], q[1], q[2], q[3], CONCRETE_WALL); else out.quad(q[1], q[0], q[3], q[2], CONCRETE_WALL)
    }
    side(s > 0 ? y1 : y0, s)
    out.box(0, y0, low, 0.02, y1, A, STONE_LIGHT)
    const c0 = y0 - 0.05, c1 = y1 + 0.05
    out.quad([-deep, c0, B + 0.09], [0.06, c0, A + 0.09], [0.06, c1, A + 0.09], [-deep, c1, B + 0.09], STONE_LIGHT)
    out.quad([-deep, c0, B - 0.02], [0.06, c0, A - 0.02], [0.06, c0, A + 0.09], [-deep, c0, B + 0.09], STONE_LIGHT)
    out.quad([0.06, c1, A - 0.02], [-deep, c1, B - 0.02], [-deep, c1, B + 0.09], [0.06, c1, A + 0.09], STONE_LIGHT)
  }
  // The slab, the edge of it over the opening, and the back wall.
  out.quad([-deep, -w - T, back + T], [0, -w - T, top + T], [0, w + T, top + T], [-deep, w + T, back + T], CONCRETE_WALL)
  out.box(-0.12, -w - 0.02, top, 0.1, w + 0.02, top + T + 0.09, STONE_LIGHT)
  out.quad([-deep, w + T, low], [-deep, -w - T, low], [-deep, -w - T, back + T], [-deep, w + T, back + T], CONCRETE_WALL)
  stripes(out, -w + 0.1, w - 0.1, 0.24, top - 0.16, 0.04, YELLOW, BLACK)
  for (const k of [-1, 1]) for (let i = 0; i < 5; i++) out.box(0.02, k * (w + T / 2) - 0.09, z + i * 0.2, 0.035, k * (w + T / 2) + 0.09, z + 0.2 + i * 0.2, i % 2 ? YELLOW : BLACK)
  if (d.open) parkingPlate(out, 0.12, 0, top + T + 0.5, 0.72, true)
}

/**
 * The loading bay of a big shop: doors at the height of a lorry's floor, each in the
 * black cushions the lorry backs into, rubber on the edge of the dock, tubes that
 * guide its wheels, a roof over it all, and steps up at one end.
 */
function dock(out: Solids, at: P2, d: NonNullable<OsmFeature['style']['garageDoor']>, ground: (p: P2) => number): void {
  const n = outOf(d.outDeg), u: P2 = { x: -n.y, y: n.x }, W = d.widthM / 2, bays = d.bays ?? 1, UP = 1.1, H = 2.9
  const g = (x: number, y: number): number => ground({ x: at.x + n.x * x + u.x * y, y: at.y + n.y * x + u.y * y })
  const zs = [-W, 0, W].map((y) => g(1, y)), z = Math.max(...zs) + 0.05, low = Math.min(...zs) - 0.3, RUBBER: RGB = [0.022, 0.022, 0.024]
  out.at(at.x, at.y, Math.atan2(n.y, n.x))
  // The dock: a step of concrete with a steel edge.
  out.box(0, -W - 0.5, low, 0.35, W + 0.5, z + UP, CONCRETE_WALL)
  out.box(0.33, -W - 0.5, z + UP - 0.12, 0.37, W + 0.5, z + UP + 0.01, STEEL)
  const wide = (2 * W + 0.5) / bays
  for (let i = 0; i < bays; i++) {
    const c = -W - 0.25 + (i + 0.5) * wide, h = 1.35, f = z + UP
    // The door, its ribs and its two panes.
    const parts = 5
    out.box(0, c - h, f, 0.03, c + h, f + H, BLACK)
    for (let k = 0; k < parts; k++) out.box(0.02, c - h + 0.03, f + (H * k) / parts + 0.02, 0.06, c + h - 0.03, f + (H * (k + 1)) / parts - 0.01, DOOR)
    for (const s of [-1, 1]) out.box(0.06, c + s * 0.6 - 0.22, f + H * 0.45, 0.065, c + s * 0.6 + 0.22, f + H * 0.55, [0.05, 0.06, 0.07])
    // The cushions, and the hood over them.
    for (const s of [-1, 1]) {
      out.box(0, c + s * (h + 0.15) - 0.15, f, 0.52, c + s * (h + 0.15) + 0.15, f + H + 0.32, RUBBER)
      out.box(0.52, c + s * (h + 0.15) - 0.02, f + 0.2, 0.526, c + s * (h + 0.15) + 0.02, f + H, YELLOW)
      out.box(0.35, c + s * 0.85 - 0.13, z + UP - 0.62, 0.5, c + s * 0.85 + 0.13, z + UP - 0.06, RUBBER)
      // Along the wheels, on the ground.
      out.box(0.5, c + s * 1.42 - 0.07, low, 3.1, c + s * 1.42 + 0.07, z + 0.2, YELLOW)
    }
    out.box(0, c - h - 0.3, f + H, 0.6, c + h + 0.3, f + H + 0.34, RUBBER)
    // Green to come in by.
    if (c - h - 0.42 > -W - 0.5) disc(out, 0.08, c - h - 0.42, f + 1.5, 0.08, GO)
  }
  const roof = z + UP + H + 0.75, R = 2.6
  out.box(0, -W - 0.7, roof, R, W + 0.7, roof + 0.16, METAL)
  out.box(R - 0.06, -W - 0.72, roof - 0.12, R + 0.04, W + 0.72, roof + 0.22, STEEL)
  for (let i = 0; i <= bays; i++) {
    const y = -W - 0.25 + i * wide
    out.quad([0.05, y - 0.04, roof + 1.1], [R - 0.2, y - 0.04, roof + 0.16], [R - 0.2, y + 0.04, roof + 0.16], [0.05, y + 0.04, roof + 1.1], STEEL)
    out.quad([0.05, y + 0.04, roof + 1.02], [R - 0.2, y + 0.04, roof + 0.1], [R - 0.2, y - 0.04, roof + 0.1], [0.05, y - 0.04, roof + 1.02], STEEL)
  }
  for (let i = 0; i < bays; i++) { const c = -W - 0.25 + (i + 0.5) * wide; out.box(1.1, c - 0.6, roof - 0.05, 1.24, c + 0.6, roof - 0.005, LAMP) }
  // The steps up to it, beside the last door.
  for (let i = 0; i < 6; i++) out.box(0, W + 0.5 + i * 0.28, low, 0.95, W + 0.78 + i * 0.28, z + UP - (i * UP) / 6, CONCRETE_WALL)
  for (const y of [W + 0.55, W + 2.05]) out.box(0.9, y - 0.02, z, 0.94, y + 0.02, z + UP + 0.95 - ((y - W - 0.5) / 1.68) * UP, STEEL)
}
const CONCRETE_WALL: RGB = [0.342, 0.33, 0.296], STONE_LIGHT: RGB = [0.502, 0.487, 0.445]

const GARAGE_GLSL = `
varying vec3 vHole;
varying vec3 vRay;
varying vec4 vDim;
// Metres of the garage: x in, y across, z up from the sill.
vec3 garage( vec3 p, vec3 ray, out vec3 glow, out float isDoor ) {
  float hw = vDim.x * 0.5, H = vDim.y, up = min( vDim.z, 1.0 );
  bool through = vDim.z > 1.5;   // a level way out at the other side, not a ramp
  float dist = length( ray );
  float px = dist * 0.0011;
  glow = vec3( 0.0 ); isDoor = 0.0;
  if ( p.z > H * up || up < 0.01 ) {
    // The shutter: slats, their shade fading out before they get finer than a pixel.
    isDoor = 1.0;
    float s = fract( p.z / 0.1 );
    float slat = mix( 0.94, 0.72 + 0.34 * smoothstep( 0.0, 0.25, s ) * smoothstep( 1.0, 0.8, s ), clamp( 1.4 - px / 0.03, 0.0, 1.0 ) );
    vec3 tone = vDim.w < 0.4 ? vec3( 0.42, 0.43, 0.44 ) : vDim.w < 0.7 ? vec3( 0.20, 0.13, 0.085 ) : vDim.w < 0.85 ? vec3( 0.10, 0.17, 0.13 ) : vec3( 0.60, 0.59, 0.55 );
    float edge = smoothstep( 0.0, 0.03, hw - abs( p.y ) );
    return tone * slat * mix( 0.6, 1.0, edge );
  }
  vec3 d = ray / max( dist, 1e-4 );
  d.x = max( d.x, 1e-3 );
  const float X0 = 2.2;
  float K = through ? 0.0 : 0.17, END = through ? max( 1.0, ( vDim.z - 2.0 ) * 100.0 ) : 17.0;
  float t = ( END - p.x ) / d.x; float part = 0.0;   // 0 end, 1 floor, 2 ceiling, 3 wall
  float q = d.z < -1e-4 ? -p.z / d.z : 1e6;
  if ( p.x + d.x * q > X0 ) { float k = d.z + K * d.x; q = k < -1e-4 ? ( X0 * K - p.z ) / k : 1e6; }
  if ( q < t ) { t = q; part = 1.0; }
  q = d.z > 1e-4 ? ( H - p.z ) / d.z : 1e6;
  if ( p.x + d.x * q > X0 ) { float k = d.z + K * d.x; q = k > 1e-4 ? ( H + X0 * K - p.z ) / k : 1e6; }
  if ( q < t ) { t = q; part = 2.0; }
  q = abs( d.y ) > 1e-4 ? ( sign( d.y ) * ( hw + 0.12 ) - p.y ) / d.y : 1e6;
  if ( q < t ) { t = q; part = 3.0; }
  vec3 h = p + d * t;
  float over = h.z + max( 0.0, h.x - X0 ) * K;
  if ( through && part == 0.0 ) { glow = vec3( 0.62, 0.68, 0.74 ); return vec3( 0.0 ); }
  float lampAt = abs( fract( h.x / 4.5 ) - 0.5 ) * 4.5;
  vec3 tone = vec3( 0.10 );
  if ( part == 1.0 ) tone = vec3( 0.23, 0.23, 0.235 ) * ( 0.94 + 0.06 * step( 0.5, fract( h.x / 0.3 ) ) );
  else if ( part == 2.0 ) tone = vec3( 0.44, 0.44, 0.42 );
  else if ( part == 3.0 && through ) tone = vec3( 0.52, 0.50, 0.46 );
  else if ( part == 3.0 ) tone = over < 0.95 ? vec3( 0.30, 0.31, 0.32 ) : over < 1.12 ? vec3( 0.62, 0.44, 0.06 ) : vec3( 0.66, 0.66, 0.62 );
  float day = through ? exp( -h.x / 4.0 ) + exp( -( END - h.x ) / 4.0 ) : exp( -h.x / 3.2 ), lamps = 0.16 + 0.3 * exp( -lampAt * 0.9 );
  if ( part == 2.0 && abs( h.y ) < 0.09 && lampAt < 0.62 ) glow = vec3( 2.2, 2.05, 1.75 );
  glow += tone * lamps * vec3( 1.0, 0.94, 0.82 ) * ( 1.0 - 0.35 * day ) * exp( -h.x / 22.0 );
  return tone * day * 0.8;
}
`

export function createGarageMaterial(): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.8, metalness: 0, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 })
  m.name = 'osm-garage-door'
  m.customProgramCacheKey = () => 'osm-garage-door'
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec3 aHole;
attribute vec4 aDim;
attribute vec2 aAxis;
varying vec3 vHole;
varying vec3 vRay;
varying vec4 vDim;`)
      .replace('#include <project_vertex>', `#include <project_vertex>
{
  vHole = aHole; vDim = aDim;
  // Through view space, so the large offsets of a map never enter it.
  mat3 toView = mat3( modelViewMatrix );
  vec3 ax = toView * vec3( aAxis, 0.0 );
  vec3 ay = toView * vec3( aAxis.y, -aAxis.x, 0.0 );
  vec3 az = toView * vec3( 0.0, 0.0, 1.0 );
  vec3 eye = isPerspectiveMatrix( projectionMatrix ) ? mvPosition.xyz : vec3( 0.0, 0.0, -30.0 );
  vRay = vec3( dot( eye, ax ) / dot( ax, ax ), dot( eye, ay ) / dot( ay, ay ), dot( eye, az ) / dot( az, az ) );
}`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${GARAGE_GLSL}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
vec3 garageGlow; float garageShut;
diffuseColor.rgb = garage( vHole, vRay, garageGlow, garageShut );`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
totalEmissiveRadiance += garageGlow * 0.55;`)
  }
  return m
}
