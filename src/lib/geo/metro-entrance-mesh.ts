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
import { ENTRANCE_DEFAULTS, entrancePlanSteps, footprintCorners, type EntrancePlan } from './metro-entrance'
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

/** What the shader needs to know about a stairwell besides its sizes, in one number. */
const modeOf = (p: EntrancePlan, portal = false): number =>
  (p.escalator ? 1 : p.escalatorSide > 0 ? 2 : p.escalatorSide < 0 ? 3 : 0) + 4 * (p.turn + 1) + (portal ? 12 : 0)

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

  const solids = new Solids(), glass = new Solids(), holes = new Openings(), doors = new Openings()
  const counts: EntranceLayer['counts'] = { stairs: 0, lift: 0, facade: 0, sign: 0 }
  for (const p of plans) {
    yield
    counts[p.kind]++
    if (p.kind === 'stairs') openStairs(p, solids, glass, holes, ground)
    else if (p.kind === 'lift') liftCabin(p, solids, glass, ground)
    else if (p.kind === 'facade') doorway(p, solids, doors, ground)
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
  for (const [set, name, order] of [[holes, 'osm-street-access-stairwell', 4.6], [doors, 'osm-street-access-doorway', 5.4]] as const) {
    if (set.pos.length === 0) continue
    const portal = set === doors
    const mesh = new THREE.Mesh(geometryOf({
      position: [set.pos, 3], normal: [portal ? set.axis.map((v, i) => (i % 3 === 2 ? 0 : -v)) : set.pos.map((_, i) => (i % 3 === 2 ? 1 : 0)), 3],
      aHole: [set.hole, 3], aDim: [set.dim, 4], aAxis: [set.axis, 3],
    }), createStairwellMaterial(portal))
    mesh.name = name
    // An opening: after the paving and the roads (4), which write no depth, and
    // before the buildings (5). A doorway lies on a building's wall, after it.
    mesh.renderOrder = order
    mesh.userData.receiveOnly = true
    triangles += set.pos.length / 9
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
function openStairs(p: EntrancePlan, out: Solids, glass: Solids, holes: Openings, ground: (x: number, y: number) => number): void {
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
    holes.axis.push(c, s, modeOf(p))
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
    const z0 = g(x0, y0), z1 = g(x1, y1), top = PAVEMENT_M
    out.quad([x0, y0, z0 - 0.1], [x1, y1, z1 - 0.1], [x1, y1, z1 + top], [x0, y0, z0 + top], STONE)
  }
  riser(-back, w / 2, -back, -w / 2); riser(-back, -w / 2, 0, -w / 2); riser(0, w / 2, -back, w / 2)
  run(l, -w / 2 - T, l + T, w / 2 + T, [[l + T / 2, -w / 2 - T / 2], [l + T / 2, w / 2 + T / 2]])
  // A stone pier each side of the first step: what the railing is held by.
  for (const side of [-1, 1] as const) {
    const y = side * (w / 2 + T / 2), z = g(0, y) + PAVEMENT_M
    out.box(-0.14, y - 0.13, z - 1, 0.12, y + 0.13, z + 1.12, STONE, (x, v) => Math.min(foot(x, v), z))
    out.box(-0.17, y - 0.16, z + 1.12, 0.15, y + 0.16, z + 1.18, FRAME)
  }
  // Machinery does not stand in the rain: a glass roof over an escalator, and
  // over any stair mapped as covered.
  if (p.covered || p.escalator) canopy(p, out, glass, Math.max(g(0, 0), g(l, 0)) + PAVEMENT_M)
}

/** A glass roof on four slim posts, higher over the way in. */
function canopy(p: EntrancePlan, out: Solids, glass: Solids, base: number): void {
  const { lengthM: l, widthM: w } = p
  const y = w / 2 + 0.24, x0 = -0.5, x1 = l + 0.3, H0 = 2.95, H1 = 2.65, t = 0.055
  glass.at(p.x, p.y, p.yaw)
  const top = (x: number): number => base + H0 + ((H1 - H0) * (x - x0)) / (x1 - x0)
  for (const side of [-1, 1] as const) {
    for (const x of [0.45, l + T_POST]) out.box(x - t, side * y - t, base, x + t, side * y + t, top(x), FRAME)
    beam(out, [x0, side * y, top(x0)], [x1, side * y, top(x1)], 0.07, 0.14, FRAME)
  }
  const bays = Math.max(2, Math.round((x1 - x0) / 1.3))
  for (let k = 0; k <= bays; k++) {
    const x = x0 + ((x1 - x0) * k) / bays
    beam(out, [x, -y - 0.18, top(x)], [x, y + 0.18, top(x)], 0.06, k === 0 || k === bays ? 0.16 : 0.08, FRAME)
  }
  glass.quad([x0, -y - 0.18, top(x0) + 0.09], [x1, -y - 0.18, top(x1) + 0.09], [x1, y + 0.18, top(x1) + 0.09], [x0, y + 0.18, top(x0) + 0.09], [0.66, 0.78, 0.8])
}
const T_POST = 0.08

/** A bar of rectangular section between two points of the plan being built. */
function beam(out: Solids, a: P3, b: P3, wide: number, high: number, tone: RGB): void {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (-(b[1] - a[1]) / l) * wide / 2, ny = ((b[0] - a[0]) / l) * wide / 2
  const c = (p: P3, s: number, z: number): P3 => [p[0] + nx * s, p[1] + ny * s, p[2] + z]
  const h = high / 2
  out.quad(c(a, -1, h), c(b, -1, h), c(b, 1, h), c(a, 1, h), tone)
  out.quad(c(a, 1, -h), c(b, 1, -h), c(b, -1, -h), c(a, -1, -h), tone)
  out.quad(c(a, -1, -h), c(b, -1, -h), c(b, -1, h), c(a, -1, h), tone)
  out.quad(c(b, 1, -h), c(a, 1, -h), c(a, 1, h), c(b, 1, h), tone)
  out.quad(c(a, 1, -h), c(a, -1, -h), c(a, -1, h), c(a, 1, h), tone)
  out.quad(c(b, -1, -h), c(b, 1, -h), c(b, 1, h), c(b, -1, h), tone)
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
  // The car, standing at street level behind the glass, lit from its ceiling:
  // what makes it a lift and not a bus shelter.
  const c0 = -h + 0.2, c1 = h - 0.16, cy = h - 0.2, CAR: RGB = [0.62, 0.64, 0.65]
  out.box(c0, -cy, base + 0.02, c1, cy, base + 0.1, [0.2, 0.21, 0.22])
  out.box(c0, -cy, base + 2.18, c1, cy, base + 2.26, FRAME)
  out.quad([c0 + 0.1, cy - 0.1, base + 2.175], [c1 - 0.1, cy - 0.1, base + 2.175], [c1 - 0.1, 0.1 - cy, base + 2.175], [c0 + 0.1, 0.1 - cy, base + 2.175], [1.5, 1.45, 1.3])
  out.box(c0, -cy, base + 0.1, c0 + 0.05, cy, base + 2.18, CAR)
  for (const y of [-cy, cy - 0.05]) out.box(c0, y, base + 0.1, c1, y + 0.05, base + 1.0, CAR)
  out.box(c0 + 0.06, -cy + 0.06, base + 0.94, c0 + 0.1, cy - 0.06, base + 0.99, STEEL)
  // Doors: two leaves of glass in steel frames, half open to neither side.
  for (const side of [-1, 1]) {
    const y0 = side < 0 ? -0.52 : 0.012, y1 = side < 0 ? -0.012 : 0.52
    for (const y of [y0, y1 - 0.06]) out.box(h - 0.03, y, base + 0.06, h + 0.03, y + 0.06, base + 2.14, [0.5, 0.52, 0.54])
    for (const z of [0.06, 2.06]) out.box(h - 0.03, y0, base + z, h + 0.03, y1, base + z + 0.08, [0.5, 0.52, 0.54])
  }
  for (const y of [-0.62, 0.56]) out.box(h - 0.05, y, base, h + 0.05, y + 0.06, base + 2.2, FRAME)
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

/**
 * An entrance in a building: a lit lobby with its stairs going down behind the
 * door frame, a canopy over it and the sign beside it. The wall is not cut: the
 * lobby is painted by the stairwell shader on a patch lying on it.
 */
function doorway(p: EntrancePlan, out: Solids, doors: Openings, ground: (x: number, y: number) => number): void {
  const c = Math.cos(p.yaw), s = Math.sin(p.yaw)
  const z = ground(p.x + c * 0.6, p.y + s * 0.6) + PAVEMENT_M - 0.05
  const w = p.widthM / 2, H = 2.5
  const at = (y: number, h: number): void => {
    // Looking in: x goes into the wall, so left and right change places.
    doors.pos.push(p.x + c * 0.06 + s * y, p.y + s * 0.06 - c * y, z + h)
    doors.hole.push(0, y, h)
    doors.dim.push(0, p.widthM, p.riserM, ENTRANCE_DEFAULTS.steps)
    doors.axis.push(-c, -s, modeOf(p, true))
  }
  for (const [y, h] of [[-w, 0], [w, H], [w, 0], [-w, 0], [-w, H], [w, H]]) at(y, h)
  out.at(p.x, p.y, p.yaw)
  // The threshold, with the warning strip before the stairs inside.
  out.box(0.02, -w, z - 0.4, 0.5, w, z + 0.02, STONE)
  for (const y of [-w, w]) out.box(0.01, y - 0.09, z - 0.4, 0.16, y + 0.09, z + H + 0.1, FRAME)
  out.box(0.01, -w - 0.09, z + H, 0.16, w + 0.09, z + H + 0.1, FRAME)
  // Canopy: a thin plate on two brackets, its edge in the sign's blue.
  out.box(0, -w - 0.3, z + 2.72, 1.3, w + 0.3, z + 2.8, FRAME)
  out.quad([0, w + 0.3, z + 2.715], [1.3, w + 0.3, z + 2.715], [1.3, -w - 0.3, z + 2.715], [0, -w - 0.3, z + 2.715], [0.8, 0.8, 0.78])
  out.box(1.3, -w - 0.3, z + 2.62, 1.35, w + 0.3, z + 2.9, SIGN_BLUE)
  for (const y of [-w - 0.1, w + 0.1]) beam(out, [0, y, z + 3.25], [1.2, y, z + 2.84], 0.05, 0.05, FRAME)
  // Over the canopy: beside it the plate hid the sign from one side of the street.
  out.box(0, w - 0.38, z + 4.06, 1, w - 0.32, z + 4.12, STEEL)
  stationSign(out, 0.8, w - 0.35, z + 0.86, 0)
}

// ── The stairwell shader ──────────────────────────────────────────────────────

const STAIRWELL_GLSL = `
varying vec3 vHole;
varying vec3 vRay;
varying vec4 vDim;
varying float vMode;
// Everything below in metres of the stairwell: x along the way down, y across,
// z up from the pavement at its head. A PORTAL is the same stairs behind a
// doorway in a wall: the patch stands upright at x = 0 and there is a ceiling.
float tiles( vec2 at, float pixel ) {
  // Courses run level while the stairs drop, which is what tells the eye it is
  // looking at a wall that goes down and not at a grey ramp.
  float joint = max( smoothstep( 0.47, 0.49, abs( fract( at.y / 0.30 ) - 0.5 ) ),
    smoothstep( 0.485, 0.495, abs( fract( at.x / 0.60 ) - 0.5 ) ) );
  return 1.0 - 0.26 * joint * clamp( 1.3 - pixel / 0.03, 0.0, 1.0 );
}
vec3 stairwell( vec3 p, vec3 ray, out vec3 glow ) {
  const float GOING = ${(0.3).toFixed(2)};
  const float SLAB = 0.42;      // edge of the street slab the flight goes under
  const float HEAD = 2.35;      // headroom over the nosings
  float mode = floor( vMode + 0.5 );
  float portal = step( 11.5, mode );
  mode -= portal * 12.0;
  float turn = floor( mode / 4.0 ) - 1.0;
  float kind = mod( mode, 4.0 ); // 0 stairs, 1 escalator, 2 and 3 an escalator on the left, on the right
  float LIP = portal * 0.9;     // the first step
  float dist = length( ray );
  vec3 d = ray / max( dist, 1e-4 );
  if ( portal < 0.5 ) d.z = min( d.z, -1e-3 );
  else { d.x = max( d.x, 1e-3 ); if ( abs( d.z ) < 1e-4 ) d.z = -1e-4; }
  float L = vDim.x, hw = vDim.y * 0.5, r = vDim.z, n = vDim.w;
  float k = r / GOING, D = n * r;
  float foot = LIP + n * GOING;
  float far = foot + ( turn == 0.0 ? 14.0 : 3.0 );
  glow = vec3( 0.0 );
  // Tactile paving: rows of studs, or their mean once a stud is under a pixel.
  if ( portal < 0.5 && p.x < 0.0 ) {
    vec2 stud = abs( fract( p.xy / 0.1 ) - 0.5 );
    float dot3 = 1.0 - smoothstep( 0.22, 0.30, length( stud ) );
    vec3 pad = vec3( 0.50, 0.42, 0.22 ) * ( 0.86 + 0.24 * mix( 0.3, dot3, clamp( 1.0 - dist * 0.0016 / 0.02, 0.0, 1.0 ) ) );
    // The stone the first step is cut from.
    return mix( pad, vec3( 0.60, 0.59, 0.56 ), smoothstep( -0.13, -0.12, p.x ) );
  }

  float t = d.z < 0.0 ? ( -D - p.z ) / d.z : 1e5;   // the landing at the bottom
  float part = 0.0;   // 0 floor, 1 tread, 2 riser, 3 wall, 4 slab edge, 5 end wall, 6 ceiling, 7 passage
  float along = 0.0;  // place across the tread, for its nosing
  if ( portal > 0.5 && d.z < 0.0 ) {
    float tf = -p.z / d.z;
    if ( p.x + d.x * tf <= LIP ) t = tf;
  }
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
    float te = ( far - p.x ) / d.x;
    if ( te >= 0.0 && te < t ) { t = te; part = 5.0; }
    if ( portal < 0.5 ) {
      te = ( L - p.x ) / d.x;
      if ( te >= 0.0 && te < t && p.z + d.z * te > -SLAB ) { t = te; part = 4.0; }
    }
  }
  // The ceiling: level behind a doorway, then down with the flight.
  if ( portal > 0.5 && d.z > 0.0 ) {
    float tc = ( 2.5 - p.z ) / d.z;
    if ( tc < t && p.x + d.x * tc < LIP + 0.3 ) { t = tc; part = 6.0; }
  }
  // The step between the two ceilings.
  if ( portal > 0.5 && p.x < LIP + 0.3 ) {
    float tb = ( LIP + 0.3 - p.x ) / d.x;
    if ( tb < t && p.z + d.z * tb > HEAD - k * 0.3 ) { t = tb; part = 4.0; }
  }
  if ( slope > 1e-4 ) {
    float tc = ( HEAD - over ) / slope;
    float x = p.x + d.x * tc;
    if ( tc >= 0.0 && tc < t && x > ( portal > 0.5 ? LIP + 0.3 : L ) && x < foot ) { t = tc; part = 6.0; }
  }

  vec3 q = p + d * t;
  // Round the corner at the foot, where the map has the passage go.
  float x0 = foot + 0.25, x1 = far - 0.25;
  if ( part == 3.0 && turn * d.y > 0.0 && q.x > x0 && q.x < x1 && q.z < -D + 2.3 ) {
    float ts = 1e5;
    if ( d.z < 0.0 ) ts = ( -D - q.z ) / d.z;
    float tx = d.x > 0.0 ? ( x1 - q.x ) / max( d.x, 1e-4 ) : ( x0 - q.x ) / min( d.x, -1e-4 );
    part = tx < ts ? 7.0 : 0.0;
    q += d * min( min( ts, tx ), 14.0 );
    t += min( min( ts, tx ), 14.0 );
  }
  float pixel = ( dist + t ) * 0.0016;
  float up = q.z + max( min( k * ( q.x - LIP ), D ), 0.0 ); // height over the flight
  bool moving = kind == 1.0 || ( kind == 2.0 && q.y > hw - 1.15 ) || ( kind == 3.0 && q.y < 1.15 - hw );
  // Daylight comes in from the opening; under the slab the lamps take over, and
  // they are on by night as well.
  float day = portal > 0.5 ? exp( -max( q.x, 0.0 ) * 0.45 ) * 0.7
    : exp( min( q.z, 0.0 ) * 0.40 ) * exp( -max( q.x - L, 0.0 ) * 0.7 );
  float inside = portal > 0.5 ? smoothstep( -0.4, 1.2, q.x ) : max( smoothstep( L - 1.6, L + 0.6, q.x ), 0.5 * smoothstep( 0.8, 3.0, -q.z ) );
  float lamp = inside * ( 0.34 + 0.07 * cos( q.x * 2.4 ) ) * ( part == 6.0 ? 0.7 : 1.0 );
  if ( abs( q.y ) > hw + 0.05 ) lamp = 0.42 * exp( -( abs( q.y ) - hw ) * 0.07 );
  vec3 tone;
  if ( part == 4.0 ) tone = vec3( 0.40, 0.39, 0.37 );
  else if ( part == 6.0 ) tone = vec3( 0.55, 0.55, 0.54 );
  else if ( part == 5.0 || part == 7.0 ) {
    float h = q.z + D;
    float a = part == 5.0 ? q.y : abs( q.y );
    tone = vec3( 0.66, 0.66, 0.63 ) * tiles( vec2( a, h ), pixel );
    // The band every station has at the height of the eyes, in our own blue.
    float band = smoothstep( 1.42, 1.42 + pixel, h ) * ( 1.0 - smoothstep( 1.80, 1.80 + pixel, h ) );
    tone = mix( tone, vec3( 0.03, 0.12, 0.38 ), band );
    if ( part == 5.0 && turn != 0.0 ) {
      // An arrow on it, towards the passage.
      vec2 c = vec2( q.y * turn, h - 1.61 );
      float head2 = step( abs( c.y ), 0.11 ) * step( abs( c.x - 0.12 + abs( c.y ) ), 0.045 );
      float shaft = step( abs( c.y ), 0.028 ) * step( abs( c.x + 0.05 ), 0.17 );
      tone = mix( tone, vec3( 0.92 ), max( head2, shaft ) );
    }
  }
  else if ( part == 3.0 ) {
    tone = vec3( 0.62, 0.62, 0.59 ) * ( 0.66 + 0.34 * smoothstep( 0.0, 0.7, up ) ) * tiles( q.xz, pixel );
    // A darker skirting follows the steps.
    tone *= mix( 1.0, 0.55, 1.0 - smoothstep( 0.20, 0.20 + pixel, up ) );
    // Handrail on each wall.
    float rail = 1.0 - smoothstep( 0.03, 0.03 + pixel * 1.5, abs( up - 0.95 ) );
    tone = mix( tone, vec3( 0.12, 0.13, 0.14 ), rail * clamp( 0.05 / pixel, 0.0, 1.0 ) );
    // A line of light along the top of the wall, once under the street.
    float strip = ( 1.0 - smoothstep( 0.035, 0.035 + pixel, abs( up - 2.12 ) ) ) * inside * clamp( 0.07 / pixel, 0.0, 1.0 );
    glow += vec3( 1.0, 0.93, 0.80 ) * strip * 0.9;
  }
  else if ( part == 2.0 ) tone = ( moving ? vec3( 0.12, 0.13, 0.14 ) : vec3( 0.30, 0.29, 0.28 ) ) * ( 0.75 + 0.35 * along );
  else if ( part == 1.0 ) {
    tone = moving ? vec3( 0.20, 0.21, 0.22 ) : vec3( 0.53, 0.52, 0.49 );
    // A pale nosing on each step and shade in the corner behind it, melting
    // into their mean before they can shimmer.
    float near = clamp( 1.6 - pixel / ( 0.10 * max( -d.z, 0.12 ) ), 0.0, 1.0 );
    float nose = 1.0 - smoothstep( 0.17, 0.24, along );
    vec3 edge = moving ? vec3( 0.66, 0.52, 0.12 ) : vec3( 0.78, 0.76, 0.70 );
    tone = mix( tone, edge, mix( 0.15, nose, near ) );
    tone *= mix( 0.80, 0.46 + 0.54 * smoothstep( 1.0, 0.35, along ), near );
    float side = hw - abs( q.y );
    // Balustrades of an escalator, and the one between it and the stairs.
    float belt = kind == 1.0 ? side : kind == 2.0 ? min( abs( q.y - hw + 1.15 ), max( side, 0.0 ) ) : kind == 3.0 ? min( abs( q.y + hw - 1.15 ), max( side, 0.0 ) ) : 1.0;
    if ( belt < 0.13 && ( kind == 1.0 || abs( q.y ) > hw - 1.4 ) && ( kind != 2.0 || q.y > 0.0 ) && ( kind != 3.0 || q.y < 0.0 ) ) tone = vec3( 0.07, 0.07, 0.08 );
    tone *= 0.7 + 0.3 * smoothstep( 0.0, 0.35, side );
  }
  else {
    // Station floor: large slabs.
    vec2 f = abs( fract( q.xy / 0.6 ) - 0.5 );
    tone = vec3( 0.46, 0.45, 0.43 ) * ( 1.0 - 0.18 * smoothstep( 0.48, 0.495, max( f.x, f.y ) ) * clamp( 1.3 - pixel / 0.03, 0.0, 1.0 ) );
  }
  glow += tone * vec3( 1.0, 0.90, 0.74 ) * lamp;
  return tone * max( day, 0.03 );
}
`

/** Lit like the pavement it lies in, so it follows the sun, the looks and the night. */
export function createStairwellMaterial(portal = false): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial(portal ? { roughness: 0.95, metalness: 0 } : {
    roughness: 0.95, metalness: 0,
    // In the transparent pass for the reason the roads are: the relief is drawn
    // there too, and an opaque patch would be painted over by it.
    transparent: true, depthWrite: false,
    // A slope factor any larger lets the hole show through its own parapet when
    // looked at from the height of a person.
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4,
  })
  m.name = 'osm-stairwell'
  m.customProgramCacheKey = () => (portal ? 'osm-stairwell-portal' : 'osm-stairwell')
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec3 aHole;
attribute vec4 aDim;
attribute vec3 aAxis;
varying vec3 vHole;
varying vec3 vRay;
varying vec4 vDim;
varying float vMode;`)
      .replace('#include <project_vertex>', `#include <project_vertex>
{
  vHole = aHole; vDim = aDim; vMode = aAxis.z;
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
vec3 wellGlow;
diffuseColor.rgb = stairwell( vHole, vRay, wellGlow );`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
totalEmissiveRadiance += wellGlow;`)
  }
  return portal ? m : applyGroundDepthNudge(m)
}
