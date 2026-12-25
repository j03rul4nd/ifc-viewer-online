// ─── stair-mesh ───────────────────────────────────────────────────────────────
// Stairs on a slope → treads, risers, cheeks, handrails, a ramp strip.
//
// TWO LEVELS OF DETAIL, WITHOUT A SWITCH ANYWHERE ELSE. Each stair is built
// twice: as steps, one mesh per neighbourhood cell, and as one striped ribbon
// for the whole scene. The same distance splits them, fragment by fragment, so
// there is no seam to pop, the two never lie on top of each other, and a cell
// that is entirely far away draws nothing.
//
// The shape is the ground's and the count is the survey's when it fits
// (stair-flight); cheeks, landings and untagged handrails are typical building
// practice, not data, and the mesh says so in `userData.approximate`.

import * as THREE from 'three'
import { stairTreads, tauten, treadAt, type StairFlight } from './stair-flight'
import { applyGroundDepthNudge } from './ground-depth-nudge'
import { Solids, type P3, type RGB } from './street-solids'
import type { Steps } from './steps'
import { fitRun, roomBoxes, type P2 } from './stair-room'

export interface StairRun {
  /** Centreline and mitred borders, normalized map units, same length. */
  centre: THREE.Vector2[]
  left: THREE.Vector2[]
  right: THREE.Vector2[]
  /** Height of the path's surface over its ground, normalized: the ends meet it. */
  lift: number
  tone: RGB
  escalator: boolean
  stepCount?: number
  handrail?: { left: boolean; right: boolean; centre: boolean }
  rampM?: number
}

export interface StairFrame {
  origin: { nx: number; ny: number }
  mToN: number
  /** Ground as drawn, normalized height at a normalized position. */
  groundZ: (x: number, y: number) => number
}

/** Past this a riser is under a pixel and the striped ribbon says as much, metres. */
export const STAIR_DETAIL_M = 150
const CELL_M = 120
/**
 * Triangles spent on steps, nearest the site first. A district of stairs (El
 * Carmel, 330 of them) takes 200 k; past this the rest keep their ribbon.
 */
const STEP_TRIANGLES = 260_000
/** Stripe of the distant ribbon: several steps, or it would only shimmer. */
const BAND_M = 0.9
/** Ground samples along a stair, metres apart. */
const SAMPLE_M = 0.6
const CHEEK_W = 0.2
const CHEEK_UP = 0.1
const RAIL_H = 0.95
const LIP_M = 0.045
const POST_M = 2
/** Untagged stairs get a handrail from this climb: codes ask for one well below it. */
const RAIL_FROM_M = 1.5

const STEEL: RGB = [0.13, 0.14, 0.15]
const ESCALATOR: RGB = [0.27, 0.29, 0.31]
const GLASS: RGB = [0.34, 0.43, 0.46]
const k = (t: RGB, f: number): RGB => [Math.min(1, t[0] * f), Math.min(1, t[1] * f), Math.min(1, t[2] * f)]

interface Edge { x: number; y: number }

/** Places on a stair by station: its two edges and its middle, local metres. */
class Way {
  readonly at: number[] = [0]
  readonly c: Edge[]; readonly l: Edge[]; readonly r: Edge[]
  constructor(run: StairRun, f: StairFrame) {
    const local = (v: THREE.Vector2): Edge => ({ x: (v.x - f.origin.nx) / f.mToN, y: (v.y - f.origin.ny) / f.mToN })
    this.c = run.centre.map(local); this.l = run.left.map(local); this.r = run.right.map(local)
    for (let i = 1; i < this.c.length; i++) {
      this.at.push(this.at[i - 1] + Math.hypot(this.c[i].x - this.c[i - 1].x, this.c[i].y - this.c[i - 1].y))
    }
  }
  get length(): number { return this.at[this.at.length - 1] }
  private seg(s: number): { i: number; t: number } {
    let i = 0
    while (i < this.at.length - 2 && this.at[i + 1] < s) i++
    const len = this.at[i + 1] - this.at[i]
    return { i, t: len > 0 ? Math.max(0, Math.min(1, (s - this.at[i]) / len)) : 0 }
  }
  /** Across the stair at `s`: 0 is the left edge, 1 the right; metres past an edge with `out`. */
  point(s: number, u: number, out = 0): Edge {
    const { i, t } = this.seg(s)
    const mix = (e: Edge[]): Edge => ({ x: e[i].x + (e[i + 1].x - e[i].x) * t, y: e[i].y + (e[i + 1].y - e[i].y) * t })
    const l = mix(this.l), r = mix(this.r)
    const w = Math.hypot(r.x - l.x, r.y - l.y) || 1
    const v = u + (u > 0.5 ? out : -out) / w
    return { x: l.x + (r.x - l.x) * v, y: l.y + (r.y - l.y) * v }
  }
  /** Stations strictly inside (a, b) where the way bends. */
  bends(a: number, b: number): number[] { return this.at.filter((s) => s > a + 1e-4 && s < b - 1e-4) }
}

/**
 * A stair is mapped to the middle of the street it comes out on, and nobody
 * climbs its first metres there: cut back to the kerb at both ends. `onRoad`
 * asks about a point in local metres. Null when no stair is left.
 */
export function clearOfRoad(run: StairRun, f: StairFrame, onRoad: (p: { x: number; y: number }) => boolean): StairRun | null {
  const way = new Way(run, f)
  const STEP = 0.25
  const end = (from: number, dir: 1 | -1): number => {
    const inside = (s: number): boolean => s >= 0 && s <= way.length
    let s = from
    while (inside(s) && onRoad(way.point(s, 0.5))) s += STEP * dir
    // Slantwise to its street, a corner is still out there. A stair ALONG a
    // street has a whole side there and must not be eaten by it.
    for (let e = s, k = 0; inside(e) && k <= 2 / STEP; k++, e += STEP * dir) {
      if (!onRoad(way.point(e, 0)) && !onRoad(way.point(e, 1))) return e
    }
    return s
  }
  const a = end(0, 1), b = end(way.length, -1)
  if (a === 0 && b === way.length) return run
  if (b - a < 0.6) return null
  const cut = [a, ...way.bends(a, b), b]
  const back = (s: number, u: number): THREE.Vector2 => {
    const p = way.point(s, u)
    return new THREE.Vector2(f.origin.nx + p.x * f.mToN, f.origin.ny + p.y * f.mToN)
  }
  return { ...run, left: cut.map((s) => back(s, 0)), right: cut.map((s) => back(s, 1)), centre: cut.map((s) => back(s, 0.5)) }
}

export interface StairLayer { object: THREE.Group; triangles: number; stairs: number; steps: number }

/** Is there a climb here to cut into steps? The ribbon below is lowered only then. */
export function flightFor(run: StairRun, f: StairFrame): { way: Way; flight: StairFlight } | null {
  const way = new Way(run, f)
  if (!(way.length > 0.6)) return null
  const ground = (p: Edge): number => f.groundZ(f.origin.nx + p.x * f.mToN, f.origin.ny + p.y * f.mToN) / f.mToN
  const n = Math.max(2, Math.ceil(way.length / SAMPLE_M) + 1)
  const s = new Float64Array(n), z = new Float64Array(n)
  for (let i = 0; i < n; i++) {
    s[i] = (way.length * i) / (n - 1)
    const c = ground(way.point(s[i], 0.5))
    // Across a slope the uphill edge decides, or the hill comes through the
    // treads. The two ends stay on the centreline, where the paths meet them.
    const ease = Math.min(1, Math.min(s[i], way.length - s[i]) / 1.2)
    z[i] = c + Math.max(0, ground(way.point(s[i], 0)) - c, ground(way.point(s[i], 1)) - c) * ease
  }
  // The relief is a mesh of 5-10 m facets with a kink at every edge; what was
  // built on it is straight for longer than that. A machine more than a stair.
  tauten(z, run.escalator ? 260 : 25)
  const flight = stairTreads(s, z, run.stepCount)
  return flight && { way, flight }
}

/** Steps of one stair into `out`. Returns how many treads it drew. */
export function appendStair(out: Solids, run: StairRun, f: StairFrame, made = flightFor(run, f)): number {
  if (!made) return 0
  const { way, flight } = made
  const { treads, riserM } = flight
  const lift = run.lift / f.mToN
  const ground = (p: Edge): number => f.groundZ(f.origin.nx + p.x * f.mToN, f.origin.ny + p.y * f.mToN) / f.mToN
  const P = (p: Edge, z: number): P3 => [p.x, p.y, z]
  const tread: RGB = run.escalator ? ESCALATOR : run.tone
  const nosing: RGB = run.escalator ? [0.62, 0.5, 0.14] : k(run.tone, 1.32)
  const riser = k(tread, 0.66)
  out.at(0, 0, 0)

  const strip = (a: number, b: number, z: number, tone: RGB): void => {
    const cuts = [a, ...way.bends(a, b), b]
    for (let i = 1; i < cuts.length; i++) {
      out.quad(P(way.point(cuts[i - 1], 1), z), P(way.point(cuts[i], 1), z), P(way.point(cuts[i], 0), z), P(way.point(cuts[i - 1], 0), z), tone)
    }
  }
  const NOSE = 0.055
  treads.forEach((t, i) => {
    const z = t.z + lift
    const before = treads[i - 1], after = treads[i + 1]
    // The nosing is at whichever end the step falls away from.
    const s0 = before && before.z < t.z ? Math.min(t.s1, t.s0 + NOSE) : t.s0
    const s1 = after && after.z < t.z ? Math.max(s0, t.s1 - NOSE) : t.s1
    if (s0 > t.s0) strip(t.s0, s0, z, nosing)
    if (s1 > s0) strip(s0, s1, z, tread)
    if (t.s1 > s1) strip(s1, t.s1, z, nosing)
    if (after && Math.abs(after.z - t.z) > 1e-4) {
      const l = way.point(t.s1, 0), r = way.point(t.s1, 1)
      const za = z, zb = after.z + lift
      // The worn edge shows on the riser too: from the foot of a stair the
      // treads are out of sight and these lines are all there is to see.
      const edge = Math.max(za, zb) - Math.min(LIP_M, Math.abs(zb - za) * 0.4)
      if (zb > za) {
        out.quad(P(l, za), P(r, za), P(r, edge), P(l, edge), riser)
        out.quad(P(l, edge), P(r, edge), P(r, zb), P(l, zb), nosing)
      } else {
        out.quad(P(r, zb), P(l, zb), P(l, edge), P(r, edge), riser)
        out.quad(P(r, edge), P(l, edge), P(l, za), P(r, za), nosing)
      }
    }
  })

  // Its two ends go down to the ground: a path mapped a little short of the
  // stair would leave the first tread hanging in the air.
  for (const [s, z, dir] of [[0, treads[0].z, 1], [way.length, treads[treads.length - 1].z, -1]] as const) {
    const a = way.point(s, dir > 0 ? 0 : 1), b = way.point(s, dir > 0 ? 1 : 0)
    const low = Math.min(ground(a), ground(b)) - 0.15
    out.quad(P(a, low), P(b, low), P(b, z + lift), P(a, z + lift), riser)
  }

  // The line over the nosings that cheeks, handrails and the ramp follow. It
  // breaks only where the stair does: at bends and at the ends of landings.
  const crest = (s: number): number =>
    Math.max(treadAt(treads, Math.max(0, s - 0.3)), treadAt(treads, s), treadAt(treads, Math.min(way.length, s + 0.3))) + lift
  const marks = new Set<number>([0, way.length, ...way.bends(0, way.length)])
  for (const t of treads) if (t.s1 - t.s0 > 0.85) { marks.add(t.s0); marks.add(t.s1) }
  const ordered = [...marks].sort((a, b) => a - b)
  const line: number[] = [ordered[0]]
  for (let i = 1; i < ordered.length; i++) {
    const gap = ordered[i] - ordered[i - 1]
    if (gap < 0.05 && i < ordered.length - 1) continue
    const pieces = Math.max(1, Math.ceil(gap / POST_M - 0.2))
    for (let j = 1; j <= pieces; j++) line.push(ordered[i - 1] + (gap * j) / pieces)
  }
  const top = line.map(crest)

  const rails = run.escalator ? { left: true, right: true, centre: false }
    : run.handrail ?? (flight.climbM >= RAIL_FROM_M ? { left: true, right: true, centre: false } : { left: false, right: false, centre: false })
  const cheek = k(run.tone, 0.9)
  const up = run.escalator ? 0.18 : CHEEK_UP
  for (const side of [0, 1] as const) {
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1], b = line[i]
      const ia = way.point(a, side), ib = way.point(b, side)
      const oa = way.point(a, side, CHEEK_W), ob = way.point(b, side, CHEEK_W)
      const za = top[i - 1] + up, zb = top[i] + up
      const ga = Math.min(ground(oa) - 0.15, za - 0.2), gb = Math.min(ground(ob) - 0.15, zb - 0.2)
      const face = (p: P3, q: P3, r: P3, t: P3, tone: RGB): void =>
        side === 1 ? out.quad(p, q, r, t, tone) : out.quad(q, p, t, r, tone)
      face(P(oa, za), P(ob, zb), P(ib, zb), P(ia, za), cheek)
      face(P(oa, ga), P(ob, gb), P(ob, zb), P(oa, za), k(cheek, 0.86))
      face(P(ib, zb - up - riserM * 2.2), P(ia, za - up - riserM * 2.2), P(ia, za), P(ib, zb), k(cheek, 0.8))
      if (run.escalator) {
        const pa = way.point(a, side, CHEEK_W / 2), pb = way.point(b, side, CHEEK_W / 2)
        face(P(pa, za), P(pb, zb), P(pb, zb + 0.72), P(pa, za + 0.72), GLASS)
        face(P(pb, zb), P(pa, za), P(pa, za + 0.72), P(pb, zb + 0.72), GLASS)
      }
    }
  }
  // Ends of the cheeks, so they are walls and not folded paper.
  for (const [i, s] of [[0, 0], [line.length - 1, way.length]] as const) for (const side of [0, 1] as const) {
    const a = way.point(s, side), b = way.point(s, side, CHEEK_W), z = top[i] + up
    const flip = (side === 1) === (i === 0)
    const q: [P3, P3, P3, P3] = [P(b, z - 0.6), P(a, z - 0.6), P(a, z), P(b, z)]
    if (flip) out.quad(...q, cheek); else out.quad(q[1], q[0], q[3], q[2], cheek)
  }

  const rail = (u: number, off: number): void => {
    const h = 0.024
    for (let i = 0; i < line.length; i++) {
      const p = way.point(line[i], u, off), z = top[i]
      // Two crossed plates: a post is never more than a few pixels wide.
      if (!run.escalator) for (const [ex, ey] of [[0.022, 0], [0, 0.022]]) {
        out.quad([p.x - ex, p.y - ey, z], [p.x + ex, p.y + ey, z], [p.x + ex, p.y + ey, z + RAIL_H], [p.x - ex, p.y - ey, z + RAIL_H], STEEL)
      }
      if (i === 0) continue
      const q = way.point(line[i - 1], u, off), y = top[i - 1]
      const len = Math.hypot(p.x - q.x, p.y - q.y) || 1
      const nx = (-(p.y - q.y) / len) * h, ny = ((p.x - q.x) / len) * h
      const lo = RAIL_H - 0.045, hi = RAIL_H
      out.quad([q.x - nx, q.y - ny, y + hi], [p.x - nx, p.y - ny, z + hi], [p.x + nx, p.y + ny, z + hi], [q.x + nx, q.y + ny, y + hi], STEEL)
      out.quad([q.x, q.y, y + lo], [p.x, p.y, z + lo], [p.x, p.y, z + hi], [q.x, q.y, y + hi], STEEL)
    }
  }
  if (rails.left) rail(0, CHEEK_W / 2)
  if (rails.right) rail(1, CHEEK_W / 2)
  if (rails.centre) rail(0.5, 0)

  if (run.rampM && !run.escalator) {
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1], b = line[i]
      const oa = way.point(a, 1), ob = way.point(b, 1)
      const width = Math.hypot(way.point(a, 0).x - oa.x, way.point(a, 0).y - oa.y)
      const w = Math.min(run.rampM, width * 0.45)
      const ia = way.point(a, 1, -w), ib = way.point(b, 1, -w)
      const za = top[i - 1] + 0.02, zb = top[i] + 0.02
      out.quad(P(oa, za), P(ob, zb), P(ib, zb), P(ia, za), k(run.tone, 1.12))
      out.quad(P(ib, zb - riserM * 2), P(ia, za - riserM * 2), P(ia, za), P(ib, zb), k(run.tone, 0.7))
    }
  }
  return treads.length
}

/** Cut the runs back to the space between walls and between each other. */
function* inTheirRoom(
  runs: ReadonlyArray<StairRun>, f: StairFrame, buildings: ReadonlyArray<ReadonlyArray<THREE.Vector2>>,
): Steps<StairRun[]> {
  const local = (v: THREE.Vector2): P2 => ({ x: (v.x - f.origin.nx) / f.mToN, y: (v.y - f.origin.ny) / f.mToN })
  const back = (p: P2): THREE.Vector2 => new THREE.Vector2(f.origin.nx + p.x * f.mToN, f.origin.ny + p.y * f.mToN)
  const lines = runs.map((r) => ({ line: r.centre.map(local), halfM: r.left[0].distanceTo(r.right[0]) / 2 / f.mToN }))
  const walls = buildings.map((b) => b.map(local))
  const boxes = roomBoxes(lines.map((l) => l.line)), wallBoxes = roomBoxes(walls)
  const out: StairRun[] = []
  for (let i = 0; i < runs.length; i++) {
    yield
    const fit = fitRun(i, lines, boxes, walls, wallBoxes)
    const cut: StairRun = { ...runs[i], centre: fit.centre.map(back), left: fit.left.map(back), right: fit.right.map(back) }
    out.push(cut.centre.length > 1 && flightFor(cut, f) ? cut : runs[i])
  }
  return out
}

/** The distant stand-in: a ribbon on the ground, striped across. */
function appendBands(pos: number[], col: number[], run: StairRun, way: Way, f: StairFrame): void {
  const lift = run.lift / f.mToN
  const at = (p: Edge): P3 => [p.x, p.y, f.groundZ(f.origin.nx + p.x * f.mToN, f.origin.ny + p.y * f.mToN) / f.mToN + lift]
  const n = Math.max(2, Math.round(way.length / BAND_M))
  const base = run.escalator ? ESCALATOR : run.tone
  for (let i = 0; i < n; i++) {
    const a = (way.length * i) / n, b = (way.length * (i + 1)) / n
    const la = at(way.point(a, 0)), ra = at(way.point(a, 1)), lb = at(way.point(b, 0)), rb = at(way.point(b, 1))
    pos.push(...la, ...ra, ...rb, ...la, ...rb, ...lb)
    const tone = k(base, i % 2 ? 0.74 : 1.1)
    for (let v = 0; v < 6; v++) col.push(...tone)
  }
}

/** All stairs of the scene: near steps by cell, and the far ribbon. */
export function* stairLayerSteps(
  given: ReadonlyArray<StairRun>, f: StairFrame, buildings: ReadonlyArray<ReadonlyArray<THREE.Vector2>> = [],
): Steps<StairLayer | null> {
  const runs = yield* inTheirRoom(given, f, buildings)
  const cells = new Map<string, Solids>()
  const bandPos: number[] = [], bandCol: number[] = []
  /** Stairs the budget left without steps: their ribbon stays close up too. */
  const restPos: number[] = [], restCol: number[] = []
  let stairs = 0, steps = 0, spent = 0
  const fromSite = (r: StairRun): number => Math.hypot(r.centre[0].x - f.origin.nx, r.centre[0].y - f.origin.ny)
  for (const run of runs.sort((a, b) => fromSite(a) - fromSite(b))) {
    yield
    const made = flightFor(run, f)
    if (!made) continue
    stairs++
    const whole = spent > STEP_TRIANGLES
    appendBands(whole ? restPos : bandPos, whole ? restCol : bandCol, run, made.way, f)
    if (whole) continue
    const mid = made.way.point(made.way.length / 2, 0.5)
    const key = `${Math.floor(mid.x / CELL_M)},${Math.floor(mid.y / CELL_M)}`
    let cell = cells.get(key)
    if (!cell) { cell = new Solids(); cells.set(key, cell) }
    const before = cell.pos.length
    steps += appendStair(cell, run, f, made)
    spent += (cell.pos.length - before) / 9
  }
  if (stairs === 0) return null
  const group = new THREE.Group()
  group.name = 'osm-stairs'
  group.position.set(f.origin.nx, f.origin.ny, 0)
  group.scale.setScalar(f.mToN)
  group.userData.approximate = true
  const split = { value: 0 }
  const material = splitByDistance(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0, side: THREE.DoubleSide }), split, '>')
  let triangles = 0
  for (const cell of cells.values()) {
    yield
    const mesh = new THREE.Mesh(quadGeometry(cell), material)
    mesh.name = 'osm-stairs-steps'
    mesh.onBeforeRender = onlyWhenNear(split, mesh.geometry.index!.count)
    triangles += mesh.geometry.index!.count / 3
    group.add(mesh)
  }
  for (const [pos, col, near] of [[bandPos, bandCol, false], [restPos, restCol, true]] as const) {
    if (pos.length === 0) continue
    const far = new THREE.BufferGeometry()
    far.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3))
    far.setAttribute('color', new THREE.BufferAttribute(new Float32Array(col), 3))
    far.computeVertexNormals()
    far.computeBoundingSphere()
    const paint = applyGroundDepthNudge(new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 0.9, metalness: 0, side: THREE.DoubleSide, transparent: true, depthWrite: false,
    }))
    const ribbon = new THREE.Mesh(far, near ? paint : splitByDistance(paint, split, '<'))
    ribbon.name = near ? 'osm-stairs-flat' : 'osm-stairs-far'
    ribbon.renderOrder = 4
    ribbon.userData.receiveOnly = true
    if (!near) ribbon.onBeforeRender = onlyWhenNear(split)
    triangles += pos.length / 9
    group.add(ribbon)
  }
  group.userData.stats = { stairs, steps, triangles }
  return { object: group, triangles, stairs, steps }
}

/**
 * `Solids` holds two triangles per quad; a hillside city has a hundred thousand
 * of them. Shared corners and byte-sized normals and colours make that a third
 * of the memory.
 */
function quadGeometry(s: Solids): THREE.BufferGeometry {
  const quads = s.pos.length / 18
  const pos = new Float32Array(quads * 12), nor = new Int8Array(quads * 16), col = new Uint8Array(quads * 16)
  const index = quads * 4 > 65535 ? new Uint32Array(quads * 6) : new Uint16Array(quads * 6)
  for (let q = 0; q < quads; q++) {
    // Written a b c a c d.
    ;[0, 1, 2, 5].forEach((from, to) => {
      const i = (q * 6 + from) * 3, v = q * 4 + to
      for (let c = 0; c < 3; c++) {
        pos[v * 3 + c] = s.pos[i + c]
        nor[v * 4 + c] = Math.round(s.nor[i + c] * 127)
        col[v * 4 + c] = Math.round(Math.max(0, Math.min(1, s.col[i + c])) * 255)
      }
      col[v * 4 + 3] = 255
    })
    index.set([0, 1, 2, 0, 2, 3].map((c) => q * 4 + c), q * 6)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true))
  g.setAttribute('color', new THREE.BufferAttribute(col, 4, true))
  g.setIndex(new THREE.BufferAttribute(index, 1))
  g.computeBoundingSphere()
  return g
}

/** Drop the fragments on the other side of the split distance. */
function splitByDistance<M extends THREE.MeshStandardMaterial>(material: M, split: { value: number }, drop: '<' | '>'): M {
  const previous = material.onBeforeCompile
  const key = material.customProgramCacheKey.bind(material)
  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material, shader, renderer)
    shader.uniforms.uStairSplit = split
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uStairSplit;')
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\nif ( length( vViewPosition ) ${drop} uStairSplit ) discard;`)
  }
  material.customProgramCacheKey = () => `${key()}|stairs${drop}`
  return material
}

const centre = new THREE.Vector3()
const eye = new THREE.Vector3()

/**
 * Three reads the draw range after this hook, so the decision costs one distance
 * per cell and per frame, needs no camera listener, and is right for every
 * camera that ever draws the scene, a capture's included.
 */
function onlyWhenNear(split: { value: number }, count = 0): THREE.Object3D['onBeforeRender'] {
  return function (this: THREE.Object3D, _renderer, _scene, camera, geometry) {
    const metre = this.matrixWorld.getMaxScaleOnAxis()
    const flat = camera as THREE.OrthographicCamera
    // An orthographic camera has no distance: what it shows per metre is its span.
    if (flat.isOrthographicCamera) split.value = (flat.top - flat.bottom) / flat.zoom < STAIR_DETAIL_M * metre ? 1e30 : 0
    else split.value = STAIR_DETAIL_M * metre
    const ball = geometry.boundingSphere
    if (count === 0 || !ball) return
    const reach = centre.copy(ball.center).applyMatrix4(this.matrixWorld).distanceTo(eye.setFromMatrixPosition(camera.matrixWorld))
    // A negative count is three's way out before the draw call; 0 still makes one.
    geometry.setDrawRange(0, reach < split.value + ball.radius * metre ? count : -1)
  }
}
