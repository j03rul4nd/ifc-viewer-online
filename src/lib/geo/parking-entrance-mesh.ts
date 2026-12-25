// ─── parking-entrance-mesh ────────────────────────────────────────────────────
// What stands at the entrance of a car park: at a ramp, the height bar, the
// barrier with its ticket post and the "P"; in a facade, the garage door.
//
// The ramp itself, its walls and its bore are earthworks like any other road's
// (sunk-ways, earthworks, road-structures): here is only what tells a car park
// from a road tunnel. Where the ramp is comes from the mapped way; the depth, the
// furniture and how far a shutter is up are ESTIMATES (`userData.approximate`).
//
// The door is not cut into the wall. The facade belongs to one merged mesh of the
// whole district, so the opening is a patch on it whose shader follows the view
// ray into the garage: floor going down, painted walls, a row of lamps. The same
// trick as the metro stairwell, turned on its side.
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
/** An island over the ground, metres: the lot lies a hand and a half over it. */
const ISLAND_TOP_M = 0.52
/** The pavement over the ground, metres. */
const PAVEMENT_M = 0.3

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

export function buildParkingEntrances(features: ReadonlyArray<OsmFeature>, opts: StreetFurnitureOptions): ParkingEntranceLayer | null {
  return runToEnd(parkingEntranceSteps(features, opts))
}

/** `buildParkingEntrances` a slice at a time; `undefined` means cancelled. */
export function buildParkingEntrancesSliced(
  features: ReadonlyArray<OsmFeature>, opts: StreetFurnitureOptions, slice: SliceOptions = {},
): Promise<ParkingEntranceLayer | null | undefined> {
  return runSliced(parkingEntranceSteps(features, opts), slice)
}

function* parkingEntranceSteps(features: ReadonlyArray<OsmFeature>, opts: StreetFurnitureOptions): Steps<ParkingEntranceLayer | null> {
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
    rampFurniture(p, works, f, solids, sunken, left)
  }

  const open: Record<'pos' | 'nor' | 'hole' | 'dim' | 'axis', number[]> = { pos: [], nor: [], hole: [], dim: [], axis: [] }
  let made = 0
  for (const f of doors) {
    const at = L.toLocal(f.point!), d = f.style.garageDoor!
    if (L.excluded(at)) continue
    made++
    garageDoor(f.id, at, d, solids, open, (q) => L.groundM(q))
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

  function rampFurniture(p: SceneEarthworks['portals'][number], w: SceneEarthworks, f: OsmFeature, out: Solids, low: Solids, onLeft: boolean): void {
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

    // The top of the ramp: along the open cut from the mouth to where it meets the street.
    const head = rampHead(w, p.at)
    if (!head) return
    const toward = Math.atan2(head.dir.y, head.dir.x)
    out.at(head.at.x, head.at.y, toward)
    // +x is away from the ramp. Who drives in comes against it, the wheel on the
    // left where people drive on the right: that is where the ticket post stands.
    const wheel = onLeft ? 1 : -1, kerb = head.halfM + 0.3
    const z = L.groundM(head.at) + 0.28
    const x0 = -0.6
    const post = { y: wheel * (head.halfM - 0.05) }
    out.box(x0 - 0.16, post.y - 0.14, z - 0.3, x0 + 0.16, post.y + 0.14, z + 1.02, YELLOW)
    out.box(x0 - 0.18, post.y - 0.16, z + 1.02, x0 + 0.18, post.y + 0.16, z + 1.08, STEEL)
    const far = -wheel * (head.halfM - 0.25)
    stripes(out, post.y - wheel * 0.16, far, x0, z + 0.92, 0.04, WHITE, RED, 0.5)
    // The machine, a car's length before the arm.
    if (head.length > 9) {
      const xt = x0 + 1.9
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
      out.box(-0.05, y - 0.05, foot - 0.2, 0.05, y + 0.05, foot + PAVEMENT_M + 2.5, STEEL)
      parkingPlate(out, 0, y, foot + PAVEMENT_M + 2.9, 0.8, true)
    }
  }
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
function rampHead(w: SceneEarthworks, mouth: P2): { at: P2; dir: P2; halfM: number; length: number } | null {
  let at = mouth, best: { at: P2; dir: P2; halfM: number; length: number } | null = null, length = 0
  const used = new Set<string>()
  for (let hop = 0; hop < 6; hop++) {
    let next: { at: P2; dir: P2; halfM: number; deep: number; len: number } | null = null
    for (const o of w.ways) {
      if (used.has(o.id)) continue
      const n = o.points.length - 1
      for (const [s0, s1] of w.openOn.get(o.id) ?? []) {
        const a = pointAt(o, s0), b = pointAt(o, s1)
        const fromA = Math.hypot(a.x - at.x, a.y - at.y) < 0.6, fromB = Math.hypot(b.x - at.x, b.y - at.y) < 0.6
        if (!fromA && !fromB) continue
        const end = fromA ? b : a, sign = fromA ? 1 : -1
        const deep = end.g - end.e
        if (!next || deep < next.deep) next = { at: end, dir: { x: end.ux * sign, y: end.uy * sign }, halfM: o.halfWidthM, deep, len: s1 - s0 }
        used.add(o.id)
      }
      void n
    }
    if (!next) break
    length += next.len
    best = { at: next.at, dir: next.dir, halfM: next.halfM, length }
    if (next.deep < 0.4) return best
    at = next.at
  }
  return best && length > 5 ? best : null
}

type EarthPoint = P2 & { e: number; g: number; ux: number; uy: number }
function pointAt(o: SceneEarthworks['ways'][number], s: number): EarthPoint {
  let i = 0
  while (i < o.stationM.length - 2 && o.stationM[i + 1] < s) i++
  const a = o.points[i], b = o.points[i + 1], l = Math.hypot(b.x - a.x, b.y - a.y) || 1
  const t = Math.max(0, Math.min(1, (s - o.stationM[i]) / ((o.stationM[i + 1] - o.stationM[i]) || 1)))
  return {
    x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, ux: (b.x - a.x) / l, uy: (b.y - a.y) / l,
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

function garageDoor(
  id: string, at: P2, d: NonNullable<OsmFeature['style']['garageDoor']>, out: Solids,
  open: Record<'pos' | 'nor' | 'hole' | 'dim' | 'axis', number[]>, ground: (p: P2) => number,
): void {
  const a = (d.outDeg * Math.PI) / 180, n: P2 = { x: Math.sin(a), y: Math.cos(a) }, u: P2 = { x: -n.y, y: n.x }
  const w = d.widthM / 2, h = d.heightM
  // The sill lies on the pavement at the door; on a slope on its upper side.
  const z = Math.max(...[-w, 0, w].map((k) => ground({ x: at.x + n.x * 0.6 + u.x * k, y: at.y + n.y * 0.6 + u.y * k }))) + PAVEMENT_M - 0.02
  const low = Math.min(...[-w, 0, w].map((k) => ground({ x: at.x + n.x * 0.6 + u.x * k, y: at.y + n.y * 0.6 + u.y * k }))) - 0.1
  // A passage says its length where a door says how far it is up.
  const up = d.passageM ? 2 + Math.min(200, d.passageM) / 100 : shutterUp(id, d.open), proud = 0.05
  const corner = (k: number, v: number): void => {
    open.pos.push(at.x + n.x * proud + u.x * w * k, at.y + n.y * proud + u.y * w * k, z + v * h)
    open.nor.push(n.x, n.y, 0)
    open.hole.push(0, w * k, v * h)
    open.dim.push(d.widthM, h, up, (hashId(id) % 97) / 97)
    open.axis.push(-n.x, -n.y)
  }
  for (const [k, v] of [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]]) corner(k, v)
  out.at(at.x, at.y, Math.atan2(n.y, n.x))
  // Jambs and lintel, a hand proud of the wall; the box of the shutter behind it.
  const FRAME = d.passageM ? STONE : METAL
  for (const k of [-1, 1]) out.box(0, k > 0 ? w : -w - 0.16, low, 0.14, k > 0 ? w + 0.16 : -w, z + h + 0.16, FRAME)
  out.box(0, -w, z + h, 0.14, w, z + h + 0.16, FRAME)
  // The sill, and the two posts that keep wheels off the jambs.
  out.box(0, -w, low, 0.32, w, z + 0.015, FRAME)
  if (d.passageM) return
  for (const k of [-1, 1]) out.box(0.42, k * (w + 0.06) - 0.055, low, 0.53, k * (w + 0.06) + 0.055, z + 0.7, BOLLARD)
  if (d.open) {
    stripes(out, -w + 0.1, w - 0.1, 0.24, z + h - 0.16, 0.04, YELLOW, BLACK)
    parkingPlate(out, 0.12, 0, z + h + 0.62, 0.78, false)
  }
  // The lamp that turns when it opens.
  out.box(0, w + 0.3, z + h + 0.02, 0.12, w + 0.42, z + h + 0.18, YELLOW)
}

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
