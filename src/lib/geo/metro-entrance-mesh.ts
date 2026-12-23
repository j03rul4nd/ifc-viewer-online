// ─── metro-entrance-mesh ──────────────────────────────────────────────────────
// Entrance plans → meshes. Four draw calls at most, however many entrances:
// the openings, the solids (parapets, posts, cabins, canopies), the glass.
//
// ── How the pavement gets a hole without cutting it ───────────────────────────
//
// The ground is opaque, belongs to other modules (relief, map tiles, the paving
// and the road layer all cross the same spot) and exists in two forms, with
// terrain and without. Cutting all of them for a 3 × 5 m opening would mean a
// rebuild of each; a stencil would need a buffer every render target of the app
// would have to carry. So nothing is cut. The opening is a flat patch lying on
// the pavement whose fragment shader follows the view ray DOWN into the
// stairwell and paints what it meets: treads, risers, side walls, the edge of
// the slab, and the dark. The parallax is exact, so from any camera above the
// ground it is a hole, and it costs a few dozen triangles for the whole city.
// It is an ordinary depth-tested surface to everything else, so parapets,
// people and buildings in front of it cover it as they should.
//
// It cannot be entered: a camera that goes under the ground sees no stairwell.
// The underground view has its own layer for that.

import * as THREE from 'three'
import type { OsmFeature } from './osm-features'
import { entrancePlanSteps, footprintCorners, type EntrancePlan } from './metro-entrance'
import { createBarrierMaterial, localFrame, type StreetFurnitureOptions } from './street-furniture'
import { applyGroundDepthNudge } from './ground-depth-nudge'
import { drawnGroundM } from './ground-conform'
import type { PatchSamples } from './ground-samples'
import { runToEnd, type Steps } from './steps'
import { geometryOf, Solids, solidsGeometry, type P3, type RGB } from './street-solids'
import { runSliced, type SliceOptions } from './render-scheduler'

export interface EntranceLayerOptions extends StreetFurnitureOptions {
  groundGrid?: PatchSamples | null
}
export interface EntranceLayer {
  object: THREE.Group
  count: number
  counts: Record<EntrancePlan['kind'], number>
  triangles: number
  plans: EntrancePlan[]
}

/** Top of the pavement above the ground, plus a hair: the opening lies on it. */
const PAVEMENT_M = 0.32
/** Parapet round the opening: a low stone kerb and an open railing on it. */
const KERB_H = 0.24
const RAIL_TOP = 1.1

const STONE: RGB = [0.66, 0.64, 0.6]
const STEEL: RGB = [0.1, 0.115, 0.125]
const FRAME: RGB = [0.33, 0.35, 0.37]
const DARK: RGB = [0.035, 0.04, 0.05]
const SIGN_BLUE: RGB = [0.02, 0.1, 0.36]
const SIGN_WHITE: RGB = [0.9, 0.92, 0.94]

/** The station sign: a round plate on a post, the same from both sides. */
function stationSign(out: Solids, x: number, y: number, z: number, post = 3.05): void {
  const R = 0.42, T = 0.05, SEG = 20
  if (post > 0) out.box(x - 0.045, y - 0.045, z - 0.3, x + 0.045, y + 0.045, z + post - R * 0.4, STEEL)
  const cz = z + (post > 0 ? post : 2.75)
  // OUR OWN PLATE, ON PURPOSE. Every operator's symbol is a registered mark
  // and OSM only names the network, so an official-looking logo would be both
  // somebody's property and, often, wrong. A plain blue disc with a drawn "M"
  // is what says "underground station" without claiming whose.
  const ring = (r: number, k: number): [number, number] => [r * Math.cos((2 * Math.PI * k) / SEG), r * Math.sin((2 * Math.PI * k) / SEG)]
  for (const side of [-1, 1] as const) {
    const px = x + side * T
    const face = (pts: Array<[number, number]>, off: number, tone: RGB): void => {
      const p = pts.map(([u, w]): P3 => [px + side * off, y + u * side, cz + w])
      out.quad(p[0], p[1], p[2], p[3], tone)
    }
    for (let k = 0; k < SEG; k += 2) face([[0, 0], ring(R, k), ring(R, k + 1), ring(R, k + 2)], 0, SIGN_BLUE)
    for (let k = 0; k < SEG; k++) face([ring(R * 0.86, k), ring(R * 0.93, k), ring(R * 0.93, k + 1), ring(R * 0.86, k + 1)], 0.004, SIGN_WHITE)
    const h = 0.17, w = 0.2, t = 0.052
    face([[-w - t / 2, -h], [-w + t / 2, -h], [-w + t / 2, h], [-w - t / 2, h]], 0.006, SIGN_WHITE)
    face([[w - t / 2, -h], [w + t / 2, -h], [w + t / 2, h], [w - t / 2, h]], 0.006, SIGN_WHITE)
    face([[-w - t / 2, h], [-t / 2, -h * 0.35], [t / 2, -h * 0.35], [-w + t / 2 + 0.012, h]], 0.007, SIGN_WHITE)
    face([[-t / 2, -h * 0.35], [t / 2, -h * 0.35], [w + t / 2, h], [w - t / 2 - 0.012, h]], 0.007, SIGN_WHITE)
  }
  for (let k = 0; k < SEG; k++) {
    const [u0, w0] = ring(R, k), [u1, w1] = ring(R, k + 1)
    out.quad([x - T, y + u0, cz + w0], [x + T, y + u0, cz + w0], [x + T, y + u1, cz + w1], [x - T, y + u1, cz + w1], STEEL)
  }
}

/** The patches the shader opens: position, plus where that is in the stairwell. */
class Openings {
  pos: number[] = []; hole: number[] = []; dim: number[] = []; axis: number[] = []
}

export function buildEntranceLayer(features: ReadonlyArray<OsmFeature>, opts: EntranceLayerOptions): EntranceLayer | null {
  return runToEnd(entranceLayerSteps(features, opts))
}

/** `buildEntranceLayer` a slice at a time; `undefined` means cancelled. */
export function buildEntranceLayerSliced(
  features: ReadonlyArray<OsmFeature>, opts: EntranceLayerOptions, slice: SliceOptions = {},
): Promise<EntranceLayer | null | undefined> {
  return runSliced(entranceLayerSteps(features, opts), slice)
}

function* entranceLayerSteps(
  features: ReadonlyArray<OsmFeature>, opts: EntranceLayerOptions,
): Steps<EntranceLayer | null> {
  if (!features.some((f) => f.style.access)) return null
  const L = localFrame(opts)
  const plans = (yield* entrancePlanSteps(features, L.toLocal)).filter((p) => !L.excluded(p))
  if (plans.length === 0) return null
  // The ground as DRAWN, not as sampled: between the grid's corners the two
  // differ by centimetres, and a patch that lies on the pavement shows them.
  const ground = (x: number, y: number): number => {
    const nx = L.origin.nx + x * L.mToN, ny = L.origin.ny + y * L.mToN
    return (opts.groundGrid ? L.frame.zAtElevationM(drawnGroundM(opts.groundGrid, nx, ny)) : L.frame.groundZ(nx, ny)) / L.mToN
  }

  const solids = new Solids(), glass = new Solids(), holes = new Openings()
  const counts: EntranceLayer['counts'] = { stairs: 0, lift: 0, facade: 0, sign: 0 }
  for (const p of plans) {
    yield
    counts[p.kind]++
    if (p.kind === 'stairs') openStairs(p, solids, holes, ground)
    else if (p.kind === 'lift') liftCabin(p, solids, glass, ground)
    else if (p.kind === 'facade') doorway(p, solids, ground)
    if (p.sign && (p.kind === 'stairs' || p.kind === 'sign')) {
      solids.at(p.sign.x, p.sign.y, p.yaw)
      stationSign(solids, 0, 0, ground(p.sign.x, p.sign.y) + PAVEMENT_M - 0.05)
    }
  }

  const group = L.group('osm-street-access')
  // No depth, length or width here is a survey: see each plan's `estimated`.
  group.userData.approximate = true
  group.userData.plans = plans
  let triangles = 0
  if (solids.pos.length > 0) {
    const mesh = new THREE.Mesh(solidsGeometry(solids), createBarrierMaterial())
    mesh.name = 'osm-street-access-solid'
    triangles += solids.pos.length / 9
    group.add(mesh)
  }
  if (holes.pos.length > 0) {
    const mesh = new THREE.Mesh(geometryOf({
      position: [holes.pos, 3], normal: [holes.pos.map((_, i) => (i % 3 === 2 ? 1 : 0)), 3],
      aHole: [holes.hole, 3], aDim: [holes.dim, 4], aAxis: [holes.axis, 3],
    }), createStairwellMaterial())
    mesh.name = 'osm-street-access-stairwell'
    // After the paving and the roads (4), which write no depth, and before the
    // buildings (5).
    mesh.renderOrder = 4.6
    mesh.userData.receiveOnly = true
    triangles += holes.pos.length / 9
    group.add(mesh)
  }
  if (glass.pos.length > 0) {
    const material = new THREE.MeshStandardMaterial({
      vertexColors: true, transparent: true, opacity: 0.32, roughness: 0.08, metalness: 0, side: THREE.DoubleSide, depthWrite: false,
    })
    const mesh = new THREE.Mesh(geometryOf({ position: [glass.pos, 3], normal: [glass.nor, 3], color: [glass.col, 3] }), material)
    mesh.name = 'osm-street-access-glass'
    mesh.renderOrder = 5.5
    mesh.userData.noShadow = true
    triangles += glass.pos.length / 9
    group.add(mesh)
  }
  return { object: group, count: plans.length, counts, triangles, plans }
}

/** The opening and its parapet on three sides. */
function openStairs(p: EntrancePlan, out: Solids, holes: Openings, ground: (x: number, y: number) => number): void {
  const { lengthM: l, widthM: w } = p
  const c = Math.cos(p.yaw), s = Math.sin(p.yaw)
  const world = (x: number, y: number): [number, number] => [p.x + x * c - y * s, p.y + x * s + y * c]
  const g = (x: number, y: number): number => ground(...world(x, y))
  // Heights are kept relative to the pavement at the head: the stairs start
  // there and are level, whatever the pavement does beside them.
  const head = g(0, 0) + PAVEMENT_M
  const NX = 4, NY = 2, back = 0.55
  const corner = (i: number, j: number): void => {
    const x = -back + ((l + back) * i) / NX, y = -w / 2 + (w * j) / NY
    const [X, Y] = world(x, y)
    const z = ground(X, Y) + PAVEMENT_M
    holes.pos.push(X, Y, z)
    holes.hole.push(x, y, z - head)
    holes.dim.push(l, w, p.riserM, p.steps)
    holes.axis.push(c, s, p.escalator ? 1 : 0)
  }
  for (let i = 0; i < NX; i++) for (let j = 0; j < NY; j++) {
    for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) corner(i + a, j + b)
  }

  out.at(p.x, p.y, p.yaw)
  const T = 0.16
  const foot = (x: number, y: number): number => g(x, y) - 0.1
  // The kerb is level where the ground is, and steps with it where it is not.
  const bays = Math.max(1, Math.round(l / 2.6))
  const run = (x0: number, y0: number, x1: number, y1: number, rail: [[number, number], [number, number]]): void => {
    const top = Math.max(g(x0, y0), g(x1, y0), g(x0, y1), g(x1, y1)) + PAVEMENT_M + KERB_H
    out.box(x0, y0, top - 1, x1, y1, top, STONE, (x, y) => Math.min(foot(x, y), top - 0.1))
    const [a, b] = rail
    out.rail(a, b, top, top, RAIL_TOP - KERB_H - 0.03, STEEL)
    const h = 0.025, z = top + RAIL_TOP - KERB_H
    out.box(Math.min(a[0], b[0]) - h, Math.min(a[1], b[1]) - h, z - 0.05, Math.max(a[0], b[0]) + h, Math.max(a[1], b[1]) + h, z, STEEL)
    for (const [px, py] of [a, b]) out.box(px - 0.03, py - 0.03, top, px + 0.03, py + 0.03, z, STEEL)
  }
  for (const side of [-1, 1] as const) {
    const y0 = side < 0 ? -w / 2 - T : w / 2, y1 = y0 + T, ym = (y0 + y1) / 2
    for (let k = 0; k < bays; k++) {
      const x0 = (l * k) / bays, x1 = (l * (k + 1)) / bays
      run(x0, y0, x1, y1, [[x0 + 0.04, ym], [x1 - 0.04, ym]])
    }
  }
  // The step under the threshold. Paving covers it where there is any; on bare
  // ground the opening would hang a hand above it without one.
  const riser = (x0: number, y0: number, x1: number, y1: number): void => {
    const z0 = g(x0, y0), z1 = g(x1, y1), top = PAVEMENT_M - 0.01
    out.quad([x0, y0, z0 - 0.1], [x1, y1, z1 - 0.1], [x1, y1, z1 + top], [x0, y0, z0 + top], STONE)
  }
  riser(-back, w / 2, -back, -w / 2); riser(-back, -w / 2, 0, -w / 2); riser(0, w / 2, -back, w / 2)
  run(l, -w / 2 - T, l + T, w / 2 + T, [[l + T / 2, -w / 2 - T / 2], [l + T / 2, w / 2 + T / 2]])
}

/** A street lift: glass on a steel frame, a roof, doors on the side people come from. */
function liftCabin(p: EntrancePlan, out: Solids, glass: Solids, ground: (x: number, y: number) => number): void {
  const h = p.widthM / 2, H = 2.75
  const zs = footprintCorners({ at: p, yaw: p.yaw, l: h, w: p.widthM, back: h }).map((q) => ground(q.x, q.y))
  const base = Math.max(...zs) + PAVEMENT_M, low = Math.min(...zs) - 0.1
  out.at(p.x, p.y, p.yaw)
  glass.at(p.x, p.y, p.yaw)
  out.box(-h - 0.06, -h - 0.06, low, h + 0.06, h + 0.06, base + 0.06, STONE)
  for (const x of [-1, 1]) for (const y of [-1, 1]) {
    out.box(x * h - 0.05, y * h - 0.05, base, x * h + 0.05, y * h + 0.05, base + H, FRAME)
  }
  out.box(-h - 0.12, -h - 0.12, base + H, h + 0.12, h + 0.12, base + H + 0.16, FRAME)
  out.box(-h - 0.02, -h - 0.02, base + 2.2, h + 0.02, h + 0.02, base + 2.3, FRAME)
  // The car, standing at street level behind the glass: what makes it a lift
  // and not a bus shelter.
  out.box(-h + 0.22, -h + 0.22, base + 0.08, h - 0.3, h - 0.22, base + 2.15, [0.09, 0.1, 0.11])
  // Doors, half steel, with the gap between the leaves.
  for (const side of [-1, 1]) out.box(h - 0.04, side < 0 ? -0.5 : 0.012, base + 0.06, h + 0.03, side < 0 ? -0.012 : 0.5, base + 2.14, [0.46, 0.48, 0.5])
  out.box(h, 0.68, base + 1, h + 0.05, 0.8, base + 1.25, DARK)
  const pane = (a: [number, number], b: [number, number]): void => glass.quad(
    [a[0], a[1], base + 0.08], [b[0], b[1], base + 0.08], [b[0], b[1], base + H], [a[0], a[1], base + H], [0.62, 0.78, 0.82],
  )
  pane([-h, -h], [h, -h]); pane([h, -h], [h, h]); pane([h, h], [-h, h]); pane([-h, h], [-h, -h])
  if (p.metro) {
    // On the roof edge over the doors, where it is seen from both ends of the street.
    out.box(h - 0.03, -0.03, base + H + 0.1, h + 0.03, 0.03, base + H + 0.4, STEEL)
    stationSign(out, h, 0, base + H + 0.75 - 2.75, 0)
  }
}

/** An entrance in a building: a dark doorway under a canopy, and the sign beside it. */
function doorway(p: EntrancePlan, out: Solids, ground: (x: number, y: number) => number): void {
  const c = Math.cos(p.yaw), s = Math.sin(p.yaw)
  const z = ground(p.x + c * 0.6, p.y + s * 0.6) + PAVEMENT_M - 0.05
  const w = p.widthM / 2
  out.at(p.x, p.y, p.yaw)
  out.box(0.01, -w, z - 0.4, 0.05, w, z + 2.5, DARK)
  for (const y of [-w, w]) out.box(0.01, y - 0.08, z - 0.4, 0.14, y + 0.08, z + 2.6, FRAME)
  out.box(0, -w - 0.25, z + 2.6, 1.15, w + 0.25, z + 2.74, FRAME)
  out.box(1.15, -w - 0.25, z + 2.52, 1.2, w + 0.25, z + 2.82, SIGN_BLUE)
  out.box(0, w + 0.62, z + 3.28, 0.75, w + 0.68, z + 3.34, STEEL)
  stationSign(out, 0.55, w + 0.65, z + 0.1, 0)
}

// ── The stairwell shader ──────────────────────────────────────────────────────

const STAIRWELL_GLSL = `
varying vec3 vHole;
varying vec3 vRay;
varying vec4 vDim;
varying float vEsc;
// Everything below in metres of the stairwell: x along the way down, y across,
// z up from the pavement at its head.
vec3 stairwell( vec3 p, vec3 ray, out float glow ) {
  const float GOING = ${(0.3).toFixed(2)};
  const float LIP = 0.0;        // the first step; the warning strip lies before it
  const float SLAB = 0.42;      // edge of the street slab the flight goes under
  float dist = length( ray );
  vec3 d = ray / max( dist, 1e-4 );
  d.z = min( d.z, -1e-3 );
  float L = vDim.x, hw = vDim.y * 0.5, r = vDim.z, n = vDim.w;
  float k = r / GOING, D = n * r;
  glow = 0.0;
  // Tactile paving: rows of studs, or their mean once a stud is under a pixel.
  if ( p.x < LIP ) {
    vec2 stud = abs( fract( p.xy / 0.1 ) - 0.5 );
    float dot3 = 1.0 - smoothstep( 0.22, 0.30, length( stud ) );
    return vec3( 0.50, 0.42, 0.22 ) * ( 0.86 + 0.24 * mix( 0.3, dot3, clamp( 1.0 - dist * 0.0016 / 0.02, 0.0, 1.0 ) ) );
  }

  float t = ( -D - p.z ) / d.z;   // the landing at the bottom
  float part = 0.0;               // 0 floor, 1 tread, 2 riser, 3 wall, 4 slab edge
  float along = 0.0;              // place across the tread, for its nosing
  // The flight lies between two planes, one through the nosings and one through
  // the inner corners: only the two or three steps between them can be hit.
  float slope = d.z + k * d.x;
  float over = p.z + k * ( p.x - LIP );
  if ( slope < -1e-4 ) {
    float tIn = max( 0.0, -over / slope );
    float first = floor( ( p.x + d.x * tIn - LIP ) / GOING );
    for ( int j = -2; j <= 2; j ++ ) {
      float i = first + float( j );
      if ( i < 0.0 || i >= n ) continue;
      float x0 = LIP + i * GOING;
      float tt = ( -( i + 1.0 ) * r - p.z ) / d.z;
      float x = p.x + d.x * tt;
      if ( tt >= 0.0 && tt < t && x >= x0 && x <= x0 + GOING ) { t = tt; part = 1.0; along = ( x - x0 ) / GOING; }
      if ( d.x < 0.0 ) {
        float tr = ( x0 - p.x ) / d.x;
        float z = p.z + d.z * tr;
        if ( tr >= 0.0 && tr < t && z <= -i * r && z >= -( i + 1.0 ) * r ) { t = tr; part = 2.0; along = ( -i * r - z ) / r; }
      }
    }
  }
  float tw = abs( d.y ) > 1e-4 ? ( sign( d.y ) * hw - p.y ) / d.y : 1e5;
  if ( tw < t ) { t = max( tw, 0.0 ); part = 3.0; }
  if ( d.x > 1e-4 ) {
    float te = ( L - p.x ) / d.x;
    if ( te >= 0.0 && te < t && p.z + d.z * te > -SLAB ) { t = te; part = 4.0; }
  }

  vec3 q = p + d * t;
  float pixel = ( dist + t ) * 0.0016;
  // Height over the flight, for the handrail and the shade where wall meets step.
  float up = q.z + max( min( k * ( q.x - LIP ), D ), 0.0 );
  // Daylight comes in from above: it fades with depth, and faster under the slab.
  float light = exp( min( q.z, 0.0 ) * 0.62 ) * exp( -max( q.x - L, 0.0 ) * 1.1 );
  vec3 tone;
  if ( part > 3.5 ) tone = vec3( 0.40, 0.39, 0.37 );
  else if ( part > 2.5 ) {
    tone = vec3( 0.60, 0.60, 0.57 ) * ( 0.62 + 0.38 * smoothstep( 0.0, 0.7, up ) );
    // Tiled: the courses run level while the stairs drop, which is what tells
    // the eye it is looking at a wall that goes down and not at a grey ramp.
    float joint = max( smoothstep( 0.47, 0.49, abs( fract( q.z / 0.30 ) - 0.5 ) ),
      smoothstep( 0.485, 0.495, abs( fract( q.x / 0.60 ) - 0.5 ) ) );
    tone *= 1.0 - 0.30 * joint * clamp( 1.3 - pixel / 0.03, 0.0, 1.0 );
    // A darker skirting follows the steps.
    tone *= mix( 1.0, 0.55, 1.0 - smoothstep( 0.20, 0.20 + pixel, up ) );
    // Handrail on each wall.
    float rail = 1.0 - smoothstep( 0.03, 0.03 + pixel * 1.5, abs( up - 0.95 ) );
    tone = mix( tone, vec3( 0.12, 0.13, 0.14 ), rail * clamp( 0.05 / pixel, 0.0, 1.0 ) );
  }
  else if ( part > 1.5 ) tone = vec3( 0.27, 0.26, 0.25 ) * ( 0.75 + 0.35 * along );
  else if ( part > 0.5 ) {
    tone = mix( vec3( 0.50, 0.49, 0.46 ), vec3( 0.20, 0.21, 0.22 ), vEsc );
    // A pale nosing on each step and shade in the corner behind it, melting
    // into their mean before they can shimmer.
    float near = clamp( 1.6 - pixel / ( 0.10 * max( -d.z, 0.12 ) ), 0.0, 1.0 );
    float nose = 1.0 - smoothstep( 0.17, 0.24, along );
    vec3 edge = mix( vec3( 0.74, 0.72, 0.66 ), vec3( 0.66, 0.52, 0.12 ), vEsc );
    tone = mix( tone, edge, mix( 0.15, nose, near ) );
    tone *= mix( 0.82, 0.5 + 0.5 * smoothstep( 1.0, 0.35, along ), near );
    float side = hw - abs( q.y );
    if ( vEsc > 0.5 && side < 0.22 ) tone = vec3( 0.09, 0.09, 0.10 );
    tone *= 0.7 + 0.3 * smoothstep( 0.0, 0.35, side );
  }
  else tone = vec3( 0.36, 0.35, 0.34 );
  // A lamp somewhere round the corner: the dark at the bottom is a corridor.
  glow = 0.05 * smoothstep( 1.4, 3.2, -q.z ) * exp( -abs( q.x - L - 1.2 ) * 0.5 );
  return tone * max( light, 0.03 );
}
`

/** Lit like the pavement it lies in, so it follows the sun, the looks and the night. */
export function createStairwellMaterial(): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({
    roughness: 0.95, metalness: 0,
    // In the transparent pass for the reason the roads are: the relief is drawn
    // there too, and an opaque patch would be painted over by it.
    transparent: true, depthWrite: false,
    // A slope factor any larger lets the hole show through its own parapet when
    // looked at from the height of a person.
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4,
  })
  m.name = 'osm-stairwell'
  m.customProgramCacheKey = () => 'osm-stairwell'
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec3 aHole;
attribute vec4 aDim;
attribute vec3 aAxis;
varying vec3 vHole;
varying vec3 vRay;
varying vec4 vDim;
varying float vEsc;`)
      .replace('#include <project_vertex>', `#include <project_vertex>
{
  vHole = aHole; vDim = aDim; vEsc = aAxis.z;
  // The view ray in the stairwell's own axes. Through view space, so the large
  // world offsets of a map never enter it.
  mat3 toView = mat3( modelViewMatrix );
  vec3 ax = toView * vec3( aAxis.xy, 0.0 );
  vec3 ay = toView * vec3( -aAxis.y, aAxis.x, 0.0 );
  vec3 az = toView * vec3( 0.0, 0.0, 1.0 );
  vec3 eye = isPerspectiveMatrix( projectionMatrix ) ? mvPosition.xyz : vec3( 0.0, 0.0, -30.0 );
  vRay = vec3( dot( eye, ax ) / dot( ax, ax ), dot( eye, ay ) / dot( ay, ay ), dot( eye, az ) / dot( az, az ) );
}`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${STAIRWELL_GLSL}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
float wellGlow;
diffuseColor.rgb = stairwell( vHole, vRay, wellGlow );`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
totalEmissiveRadiance += vec3( 1.0, 0.86, 0.62 ) * wellGlow;`)
  }
  return applyGroundDepthNudge(m)
}
