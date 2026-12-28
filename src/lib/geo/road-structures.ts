// ─── road-structures ──────────────────────────────────────────────────────────
// THE CONCRETE: retaining walls, tunnel mouths, ramps, deck sides, parapets,
// piers. Everything that holds a road up or keeps the ground off it.
//
// It is a mesh of its own, apart from the asphalt, for three reasons that could
// all be seen on screen:
//   • DEPTH. The road layer is a stack of coplanar sheets drawn in order without
//     writing depth. A ramp wall in that stack was painted over whatever road
//     stood in front of it: the saw teeth of every interchange. This mesh is
//     opaque and writes depth.
//   • MATERIAL. The asphalt shader lays its grain in plan, so on a vertical face
//     it smeared into streaks.
//   • LIGHT. A face that looks down gets nothing from a sky light and came out
//     black. See `down` below.
//
// Sizes are the ordinary ones for each thing. None is surveyed: the mesh says so
// in `userData.approximate`.

import { stonyBed } from './track-detail'
import * as THREE from 'three'
import { GrowableArray } from './growable-array'
import type { EarthWay, Earthworks, P2, Portal, Region, RegionVertex } from './earthworks'
import { BANK_SHOULDER_M, betweenWays, onMouth, TRENCH_SHOULDER_M } from './earthworks'
import type { Steps } from './steps'
import { vaultPortal, type Beside } from './tunnel-portal'

export type RGB = readonly [number, number, number]

const CONCRETE: RGB = [0.342, 0.33, 0.296]
const COPING: RGB = [0.502, 0.487, 0.445]
const RETAINING: RGB = [0.285, 0.274, 0.243]
/** Broken stone on a railway deck. */
export const BALLAST: RGB = [0.27, 0.235, 0.19]
const ASPHALT: RGB = [0.24, 0.245, 0.26]
const APRON_M = 14
const APRON_PARTS = 5
/** …and across, so that it can stop at the ramp next to it. */
const APRON_ACROSS = 4
const FLOOR: RGB = [0.16, 0.16, 0.16]
const VERGE: RGB = [0.178, 0.178, 0.162]
const STEEL: RGB = [0.42, 0.44, 0.46]
const LINING: RGB = [0.26, 0.25, 0.22]
const TILE: RGB = [0.626, 0.61, 0.531]
const PAINT: RGB = [0.80, 0.79, 0.75]
/** Brighter than anything the sun lights: seen as a lamp at every hour. */
const LAMP: RGB = [3.4, 3.1, 2.5]
/** The tiled band on the wall of a road tunnel, metres over the bed. */
const BAND_M = [0.7, 2.7] as const

/** The coping stands this far over the street: higher than anything laid on it. */
const COPING_H_M = 0.55
const COPING_W_M = 0.4
const HANDRAIL_M = 1.1
/** A drop this deep gets a handrail on its coping, metres. */
const RAIL_FROM_M = 1
const BARRIER_H_M = 0.85
const BARRIER_W_M = 0.28
/** From the edge of a bank to the middle of its barrier: over the kerb, as on a deck. */
const BANK_BARRIER_IN_M = BANK_SHOULDER_M + BARRIER_W_M / 2 - 0.06
/** Asphalt over the top of the bank under it, metres. */
const DECK_OVER_BANK_M = 0.13
const HEADWALL_T_M = 0.6
/** Masonry of the headwall either side of the opening, metres. */
const JAMB_M = 1.5
/** The walls of a car park's way down, and the stripe along them. */
const CAR_WALL: RGB = [0.366, 0.366, 0.33]
const CAR_STRIPE: RGB = [0.62, 0.42, 0.05]
const POST_EVERY_M = 2
/** Between two joints of a concrete wall, metres. */
const PANEL_M = 2.4
/** A barrier comes down to the ground over this length where it ends, metres. */
const TAPER_M = 5
/** What an underside gives back of the light that falls on its top. */
const UNDERSIDE = 0.5
/** The same where the material adds that light itself. */
const UNDER = 0.8

export interface StructureFrame {
  /** Metres to scene units. */
  mToN: number
  /** Scene z of a level, given the ground it is measured from. */
  z(elevationM: number, groundM: number): number
  /** The same for a road at a point: near the ground it leans as the ground does. */
  roadZ(elevationM: number, groundM: number, x: number, y: number): number
  /** Scene z of the ground as drawn, local metres in. */
  groundZ(x: number, y: number): number
  detailed: boolean
}

/** Opaque triangles with their own normals, in local metres (x, y) and scene z. */
export class StructureSink {
  readonly positions = new GrowableArray('f32')
  readonly normals = new GrowableArray('f32')
  readonly colors = new GrowableArray('f32')
  /** Along a wall, in panels: whole numbers are joints. -1 off walls, -2 on what looks down. */
  readonly panels = new GrowableArray('f32')
  constructor(readonly frame: StructureFrame) {}

  get triangles(): number { return this.positions.length / 9 }

  private put(p: P2, z: number, n: RGB, c: RGB, k: number, panel = -1): void {
    const m = this.frame.mToN
    this.panels.push(panel)
    this.positions.push(p.x * m, p.y * m, z)
    this.normals.push(n[0], n[1], n[2])
    this.colors.push(c[0] * k, c[1] * k, c[2] * k)
  }

  /**
   * One quad, corners in either winding: it is turned to face `n`.
   * `shade` darkens each corner.
   */
  quad(p: readonly [P2, P2, P2, P2], z: readonly [number, number, number, number], n: RGB, c: RGB,
    shade: readonly [number, number, number, number] = [1, 1, 1, 1], lit: RGB = n, panels = 0): void {
    const j: readonly [number, number, number] | undefined = panels ? [0, panels, panels] : undefined
    this.tri([p[0], p[1], p[2]], [z[0], z[1], z[2]], n, c, [shade[0], shade[1], shade[2]], lit, j)
    this.tri([p[0], p[2], p[3]], [z[0], z[2], z[3]], n, c, [shade[0], shade[2], shade[3]], lit, panels ? [0, panels, 0] : undefined)
  }

  tri(p: readonly [P2, P2, P2], z: readonly [number, number, number], n: RGB, c: RGB,
    shade: readonly [number, number, number] = [1, 1, 1], lit: RGB = n, panels?: readonly [number, number, number]): void {
    const m = this.frame.mToN
    const ux = p[1].x - p[0].x, uy = p[1].y - p[0].y, uz = (z[1] - z[0]) / m
    const vx = p[2].x - p[0].x, vy = p[2].y - p[0].y, vz = (z[2] - z[0]) / m
    const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx
    if (cx * cx + cy * cy + cz * cz < 1e-10) return
    const order = cx * n[0] + cy * n[1] + cz * n[2] >= 0 ? [0, 1, 2] : [0, 2, 1]
    // An underside sees the ground, not the sun: the material lights it so.
    const under = lit === FROM_BELOW && this.frame.detailed
    for (const i of order) this.put(p[i], z[i], under ? n : lit, c, shade[i], under ? -2 : lit === LAMP_LIT && this.frame.detailed ? -3 : panels?.[i])
  }

  /** A vertical face from a to b. `n` is horizontal and points at the viewer. */
  wall(a: P2, b: P2, z0a: number, z0b: number, z1a: number, z1b: number, n: P2, c: RGB, foot = 1, head = 1): void {
    // A whole number of panels in each piece, so that they go round a bend.
    const l = Math.hypot(b.x - a.x, b.y - a.y)
    this.quad([a, b, b, a], [z0a, z0b, z1b, z1a], [n.x, n.y, 0], c, [foot, foot, head, head], undefined, l < PANEL_M * 0.4 || c === STEEL ? 0 : Math.max(1, Math.round(l / PANEL_M)))
  }

  flat(p: readonly [P2, P2, P2, P2], z: readonly [number, number, number, number], c: RGB,
    shade?: readonly [number, number, number, number]): void {
    this.quad(p, z, UP, c, shade)
  }

  /**
   * A face that looks down. A soffit is seen by light off the ground, which no
   * lamp in the scene stands for: the material adds it (concreteMaterial), and
   * without one it is lit as if it looked UP and then darkened. Either way it
   * follows the hour of the day and is never black.
   */
  down(p: readonly [P2, P2, P2, P2], z: readonly [number, number, number, number], c: RGB): void {
    const k = this.frame.detailed ? UNDER : UNDERSIDE
    this.quad(p, z, [0, 0, -1], c, [k, k, k, k], FROM_BELOW)
  }

  /** A long low prism on its base line: rail, coping, barrier. */
  beam(a: P2, b: P2, z0a: number, z0b: number, heightM: number, widthM: number, c: RGB, inner = true, heightBM = heightM): void {
    const l = Math.hypot(b.x - a.x, b.y - a.y)
    if (l < 0.02) return
    const n = { x: -(b.y - a.y) / l, y: (b.x - a.x) / l }, h = heightM * this.frame.mToN, hb = heightBM * this.frame.mToN, w = widthM / 2
    const off = (p: P2, k: number): P2 => ({ x: p.x + n.x * w * k, y: p.y + n.y * w * k })
    this.wall(off(a, 1), off(b, 1), z0a, z0b, z0a + h, z0b + hb, n, c)
    if (inner) this.wall(off(a, -1), off(b, -1), z0a, z0b, z0a + h, z0b + hb, { x: -n.x, y: -n.y }, c)
    this.flat([off(a, -1), off(b, -1), off(b, 1), off(a, 1)], [z0a + h, z0b + hb, z0b + hb, z0a + h], c)
  }

  handrail(a: P2, b: P2, za: number, zb: number, heightM: number): void {
    const m = this.frame.mToN, l = Math.hypot(b.x - a.x, b.y - a.y)
    if (l < 0.05) return
    this.beam(a, b, za + (heightM - 0.07) * m, zb + (heightM - 0.07) * m, 0.07, 0.07, STEEL)
    if (!this.frame.detailed) return
    this.beam(a, b, za + (heightM / 2) * m, zb + (heightM / 2) * m, 0.05, 0.05, STEEL)
    const n = Math.max(1, Math.round(l / POST_EVERY_M))
    const d = { x: (b.x - a.x) / l * 0.03, y: (b.y - a.y) / l * 0.03 }
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, p = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }
      this.beam({ x: p.x - d.x, y: p.y - d.y }, { x: p.x + d.x, y: p.y + d.y }, za + (zb - za) * t, za + (zb - za) * t, heightM - 0.05, 0.06, STEEL)
    }
  }
}

const UP: RGB = [0, 0, 1]
/** The same, and known by identity: what is lit with THIS one looks down, and is lit by the ground. */
export const FROM_BELOW: RGB = [0, 0, 1]
/** Said instead of a direction: this face is lit by the lamps of its tunnel, at the shade it is given. */
export const LAMP_LIT: RGB = [0, 0, -1]

/** Road level beside a wall, scene z. */
const roadZ = (f: StructureFrame, v: RegionVertex): number => f.roadZ(v.roadM, v.roadGroundM, v.x, v.y)

/** Every edge of a region with the normal that points INTO it. */
function* edges(r: Region): Generator<{ a: RegionVertex; b: RegionVertex; inward: P2 }> {
  for (const [k, ring] of [r.outer, ...r.holes].entries()) {
    let area = 0
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length]
      area += a.x * b.y - b.x * a.y
    }
    // Interior to the left of an outer ring run anticlockwise, and of a hole
    // run clockwise.
    const s = (area > 0) === (k === 0) ? 1 : -1
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length]
      const l = Math.hypot(b.x - a.x, b.y - a.y)
      if (l < 0.02) continue
      yield { a, b, inward: { x: (-(b.y - a.y) / l) * s, y: ((b.x - a.x) / l) * s } }
    }
  }
}

/** Mark the edges a barrier stands on; a length too short to be one is dropped. */
function keepLong<E extends { a: P2 & { cap?: boolean }; b: P2 }>(list: E[], want: (e: E) => boolean, minM = 7): Array<E & { keep: boolean; from: number; to: number }> {
  const out = list.map((e) => ({ ...e, keep: want(e), from: Infinity, to: Infinity }))
  for (let i = 0; i < out.length;) {
    if (!out[i].keep) { i++; continue }
    let j = i, length = 0
    while (j < out.length && out[j].keep) { length += Math.hypot(out[j].b.x - out[j].a.x, out[j].b.y - out[j].a.y); j++ }
    // A run cut by the start of the ring is judged by both its halves.
    if (length < minM && i > 0 && j < out.length) for (let k = i; k < j; k++) out[k].keep = false
    // How far each edge is from either end of its run, unless a deck goes on there.
    const joined = (a: P2, b: P2): boolean => Math.hypot(a.x - b.x, a.y - b.y) < 0.05
    const ends = (e: E | undefined, at: P2): boolean => !!e && !e.a.cap && (joined(e.a, at) || joined(e.b, at))
    const open = ends(out[i - 1], out[i].a), shut = ends(out[j], out[j - 1].b)
    let run = 0
    for (let k = i; k < j; k++) {
      if (open) out[k].from = run
      run += Math.hypot(out[k].b.x - out[k].a.x, out[k].b.y - out[k].a.y)
      if (shut) out[k].to = length - run
    }
    i = j
  }
  return out
}

const shift = (p: P2, n: P2, d: number): P2 => ({ x: p.x + n.x * d, y: p.y + n.y * d })

/** Stations of a way inside runs, with the unit normal at each. */
function* along(w: EarthWay, runs: ReadonlyArray<readonly [number, number]>): Generator<{
  p: P2; q: P2; np: P2; nq: P2; zp: [number, number]; zq: [number, number]
}> {
  const at = (s: number): { p: P2; e: number; g: number; n: P2 } => {
    let i = 0
    while (i < w.stationM.length - 2 && w.stationM[i + 1] < s) i++
    const t = Math.max(0, Math.min(1, (s - w.stationM[i]) / (w.stationM[i + 1] - w.stationM[i] || 1)))
    const a = w.points[i], b = w.points[i + 1]
    const mix = (x: number, y: number): number => x + (y - x) * t
    // At a vertex of the plan, the mean of both sides: no wedge at a bend.
    const dir = (k: number): P2 => {
      const c = w.points[Math.max(0, Math.min(w.points.length - 2, k))], d = w.points[Math.max(0, Math.min(w.points.length - 2, k)) + 1]
      const l = Math.hypot(d.x - c.x, d.y - c.y) || 1
      return { x: (d.x - c.x) / l, y: (d.y - c.y) / l }
    }
    const u = dir(i), v = t > 0.999 ? dir(i + 1) : t < 0.001 ? dir(i - 1) : u
    const l = Math.hypot(u.x + v.x, u.y + v.y) || 1
    return { p: { x: mix(a.x, b.x), y: mix(a.y, b.y) }, e: mix(w.elevationM[i], w.elevationM[i + 1]),
      g: mix(w.groundM[i], w.groundM[i + 1]), n: { x: -(u.y + v.y) / l, y: (u.x + v.x) / l } }
  }
  for (const [s0, s1] of runs) {
    const knots = [s0, ...w.stationM.filter((s) => s > s0 + 0.05 && s < s1 - 0.05), s1], stops = [s0]
    // Close to the ground it follows every fold of it, as the road on it does.
    for (let i = 1; i < knots.length; i++) {
      const a = at(knots[i - 1]), b = at(knots[i]), n = Math.min(Math.abs(a.e - a.g), Math.abs(b.e - b.g)) < 2 ? Math.max(1, Math.ceil((knots[i] - knots[i - 1]) / 3)) : 1
      for (let k = 1; k <= n; k++) stops.push(knots[i - 1] + ((knots[i] - knots[i - 1]) * k) / n)
    }
    let last = at(stops[0])
    for (let i = 1; i < stops.length; i++) {
      const next = at(stops[i])
      yield { p: last.p, q: next.p, np: last.n, nq: next.n, zp: [last.e, last.g], zq: [next.e, next.g] }
      last = next
    }
  }
}

/** The bottom of a cut and the top of a bank: one strip per way, wide enough to meet the wall. */
function floor(sink: StructureSink, w: EarthWay, runs: ReadonlyArray<readonly [number, number]>, half: (p: P2, side: number, e: number) => number, c: RGB, liftM: number, stepAt?: (p: P2) => boolean): void {
  const f = sink.frame
  for (const s of along(w, runs)) {
    const [pr, qr, ql, pl] = [
      shift(s.p, s.np, -half(shift(s.p, s.np, -w.halfWidthM), -1, s.zp[0])), shift(s.q, s.nq, -half(shift(s.q, s.nq, -w.halfWidthM), -1, s.zq[0])),
      shift(s.q, s.nq, half(shift(s.q, s.nq, w.halfWidthM), 1, s.zq[0])), shift(s.p, s.np, half(shift(s.p, s.np, w.halfWidthM), 1, s.zp[0])),
    ]
    // Further under the road where that bends with the ground: both are chords of it.
    // Its far corner may stand on a bank: no higher than the road's own edge and middle.
    const at = (p: P2, z: readonly [number, number], c0: P2, edge: P2): number => Math.min(f.roadZ(z[0], z[1], p.x, p.y), f.roadZ(z[0], z[1], c0.x, c0.y), f.roadZ(z[0], z[1], edge.x, edge.y)) + (liftM - 0.3 * Math.max(0, 1 - Math.abs(z[0] - z[1]) / 2.4)) * f.mToN
    const hw = w.halfWidthM
    const zpr = at(pr, s.zp, s.p, shift(s.p, s.np, -hw)), zqr = at(qr, s.zq, s.q, shift(s.q, s.nq, -hw))
    const zql = at(ql, s.zq, s.q, shift(s.q, s.nq, hw)), zpl = at(pl, s.zp, s.p, shift(s.p, s.np, hw))
    sink.flat([pr, qr, ql, pl], [zpr, zqr, zql, zpl], c)
    // Two roads of one trench at two depths: the step between their floors has
    // a face, or the sky shows under the higher one.
    const d = FLOOR_STEP_M * f.mToN
    if (stepAt?.(mid(pr, qr))) sink.wall(qr, pr, zqr - d, zpr - d, zqr, zpr, { x: -s.np.x, y: -s.np.y }, c)
    if (stepAt?.(mid(pl, ql))) sink.wall(pl, ql, zpl - d, zql - d, zpl, zql, s.np, c)
  }
}

const mid = (a: P2, b: P2): P2 => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })

/** Is `p` within `d` metres of the line? */
function nearLine(line: ReadonlyArray<P2>, p: P2, d: number): boolean {
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i], dx = b.x - a.x, dy = b.y - a.y
    if (Math.min(a.x, b.x) - d > p.x || Math.max(a.x, b.x) + d < p.x || Math.min(a.y, b.y) - d > p.y || Math.max(a.y, b.y) + d < p.y) continue
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)))
    if (Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy) < d) return true
  }
  return false
}

/** How far a road's floor in a cutting goes past its edge. */
const FLOOR_SIDE_M = TRENCH_SHOULDER_M + 1.4
/** The deepest step between two floors side by side that is closed with a face. */
const FLOOR_STEP_M = 7

/** Is a tunnel mouth drawn at this point of a cutting's end? */
const atMouth = (works: Earthworks, x: number, y: number): boolean => works.portals.some((q) => onMouth(q, x, y, 2))

/** The end of a cutting where the road has come up to the street. */
export const isRampTop = (a: RegionVertex, b: RegionVertex): boolean =>
  a.cap && Math.max(a.roadGroundM - a.roadM, b.roadGroundM - b.roadM) < 0.35

function* cuts(sink: StructureSink, works: Earthworks): Steps<void> {
  const f = sink.frame, m = f.mToN
  const open = works.ways.filter((w) => works.openOn.get(w.id)?.length)
  for (const w of works.ways) {
    const runs = works.openOn.get(w.id)
    // Wider than the trench: what runs past the wall is underground.
    const beside = (p: P2): boolean => open.some((o) => o !== w && nearLine(o.points, p, o.halfWidthM + FLOOR_SIDE_M))
    // A car park's ramps are steep and stand in pairs: the floor of one came up
    // through the lane of the other, so it lies lower and is of the same stuff.
    if (runs?.length) floor(sink, w, runs, () => w.halfWidthM + FLOOR_SIDE_M, w.carPark ? ASPHALT : FLOOR, w.carPark ? 0.02 : 0.1, beside)
  }
  // THE STREET JUST PAST THE TOP OF A RAMP, laid here too. The lid stands a
  // hand over the ground, so from low down its far edge hides a strip of it.
  for (const w of works.ways) for (const run of works.openOn.get(w.id) ?? []) for (const e of [0, 1] as const) {
    const all = [...along(w, [run])], s = all[e === 0 ? 0 : all.length - 1]
    if (!s) continue
    const [p, n, z] = e === 0 ? [s.p, s.np, s.zp] : [s.q, s.nq, s.zq]
    if (z[1] - z[0] > 0.35) continue
    const d = e === 0 ? { x: -n.y, y: n.x } : { x: n.y, y: -n.x }
    const back = (s.q.x - s.p.x) * d.x + (s.q.y - s.p.y) * d.y > 0 === (e === 0) ? { x: -d.x, y: -d.y } : d
    const h = w.halfWidthM + TRENCH_SHOULDER_M + COPING_W_M
    const len = Math.hypot(s.q.x - s.p.x, s.q.y - s.p.y) || 1, drop = Math.min(0.25, Math.abs(s.zq[0] - s.zp[0]) / len)
    // From a step inside the opening, where the road still is the lower one, and
    // then on the ground as it lies: a flat sheet came up through the asphalt
    // wherever the street slopes across.
    const row = (d: number): { l: P2; r: P2; zl: number; zr: number } => {
      const at = shift(p, back, d), l = shift(at, n, -h), r = shift(at, n, h)
      const lay = (c: P2): number => Math.min(f.groundZ(c.x, c.y), d < 0 ? f.z(z[0] + d * drop, z[1]) : Infinity) - 0.03 * m
      return { l, r, zl: lay(l), zr: lay(r) }
    }
    let last = row(-0.8)
    for (let k = 0; k <= APRON_PARTS; k++) {
      const next = row(APRON_M * k / APRON_PARTS)
      // Not over the ramp beside it: this sheet lay across that opening like a shelf.
      const between = (a: P2, b: P2, t: number): P2 => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })
      const over = (t: number): boolean => [0.1, 0.5, 0.9].some((u) => {
        const c = between(between(last.l, last.r, t), between(next.l, next.r, t), u), v = works.cutAt(c.x, c.y)
        return !!v && v.roadGroundM - v.roadM > 0.5
      })
      const zt = (a: number, b: number, t: number): number => a + (b - a) * t
      for (let q = 0; q < APRON_ACROSS; q++) {
        const t0 = q / APRON_ACROSS, t1 = (q + 1) / APRON_ACROSS
        if (over(t0 + 0.02) || over(t1 - 0.02)) continue
        sink.flat([between(last.l, last.r, t0), between(next.l, next.r, t0), between(next.l, next.r, t1), between(last.l, last.r, t1)],
          [zt(last.zl, last.zr, t0), zt(next.zl, next.zr, t0), zt(next.zl, next.zr, t1), zt(last.zl, last.zr, t1)], ASPHALT)
      }
      last = next
    }
  }
  yield
  // …and a sheet between them. The opening shows whatever is behind it, and
  // where two ways part there must not be sky. Only there: one sheet under the
  // whole opening came up through the asphalt wherever a road dips.
  for (const r of works.cuts) {
    yield
    const rim = [...r.outer, ...r.holes.flat()]
    const near = (p: P2): RegionVertex => works.cutAt(p.x, p.y)
      ?? rim.reduce((a, b) => (Math.hypot(b.x - p.x, b.y - p.y) < Math.hypot(a.x - p.x, a.y - p.y) ? b : a))
    // A hand under the floors' edges, so that no crack is left.
    for (const piece of betweenWays(works, r, FLOOR_SIDE_M - 0.3)) {
      const v = [...piece.outer, ...piece.holes.flat()]
      const z = v.map((p) => { const q = near(p); return f.z(q.roadM - 0.05, q.roadGroundM) })
      const to = (l: ReadonlyArray<P2>): THREE.Vector2[] => l.map((p) => new THREE.Vector2(p.x, p.y))
      for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(to(piece.outer), piece.holes.map(to))) {
        sink.tri([v[i], v[j], v[k]], [z[i], z[j], z[k]], UP, FLOOR)
      }
    }
  }
  yield
  for (const r of works.cuts) for (const { a, b, inward } of edges(r)) {
    // An end is a ramp's top or a tunnel's mouth. Where it is neither, the road
    // stops at the edge of what was downloaded, and the hole has to be closed.
    if (isRampTop(a, b) || (a.cap && atMouth(works, (a.x + b.x) / 2, (a.y + b.y) / 2))) continue
    // Nor a stub of parapet where one of two ramps side by side comes up first.
    if (Math.hypot(b.x - a.x, b.y - a.y) < 1.5 && Math.max(a.roadGroundM - a.roadM, b.roadGroundM - b.roadM) < 0.3) continue
    const ga = f.groundZ(a.x, a.y), gb = f.groundZ(b.x, b.y)
    const ta = ga + COPING_H_M * m, tb = gb + COPING_H_M * m
    const ra = Math.min(ga, roadZ(f, a)) - 0.3 * m, rb = Math.min(gb, roadZ(f, b)) - 0.3 * m
    // Darker at the foot: what the opening keeps from the sky.
    sink.wall(a, b, ra, rb, ga, gb, inward, RETAINING, 0.72, 0.95)
    sink.wall(a, b, ga, gb, ta, tb, inward, COPING)
    const oa = shift(a, inward, -COPING_W_M), ob = shift(b, inward, -COPING_W_M)
    sink.flat([a, b, ob, oa], [ta, tb, tb, ta], COPING)
    sink.wall(oa, ob, ga - 0.3 * m, gb - 0.3 * m, ta, tb, { x: -inward.x, y: -inward.y }, COPING)
    if (Math.max(a.groundM - a.roadM, b.groundM - b.roadM) > RAIL_FROM_M) {
      sink.handrail(shift(a, inward, -COPING_W_M / 2), shift(b, inward, -COPING_W_M / 2), ta, tb, HANDRAIL_M - COPING_H_M)
    }
  }
}

function* banks(sink: StructureSink, works: Earthworks): Steps<void> {
  const f = sink.frame, m = f.mToN
  for (const w of works.ways) {
    const runs = works.bankOn.get(w.id)
    if (runs?.length) floor(sink, w, runs, (p, side, e) => {
      void side
      return w.halfWidthM + (works.besideM(p.x, p.y, e, w.id) ? 1.6 : BANK_SHOULDER_M)
    }, VERGE, 0.1)
  }
  yield
  const guarded = (e: { a: RegionVertex; b: RegionVertex; inward: P2 }): boolean => {
    const { a, b, inward } = e
    if (a.cap || Math.min(a.roadM - a.groundM, b.roadM - b.groundM) < 0.9) return false
    return !works.besideM((a.x + b.x) / 2 - inward.x * 1.4, (a.y + b.y) / 2 - inward.y * 1.4, (a.roadM + b.roadM) / 2, '')
  }
  const barrier = (a: RegionVertex, b: RegionVertex, inward: P2, ta: number, tb: number, from: number, to: number): void => {
    if (a.walk) {
      sink.handrail(shift(a, inward, BARRIER_W_M / 2), shift(b, inward, BARRIER_W_M / 2), ta, tb, HANDRAIL_M)
      return
    }
    // In line with the one on the bridge this ramp leads to (deckBay), and as high.
    const ia = shift(a, inward, BANK_BARRIER_IN_M), ib = shift(b, inward, BANK_BARRIER_IN_M)
    // Where it stops it comes down to the road: cut square it stood there like a
    // wall somebody had left behind.
    const l = Math.hypot(b.x - a.x, b.y - a.y), H = BARRIER_H_M + DECK_OVER_BANK_M
    const high = (s: number): number => H * Math.max(0.12, Math.min(1, (from + s) / TAPER_M, (to + l - s) / TAPER_M))
    const stops = [0, TAPER_M - from, l + to - TAPER_M, l].filter((s) => s >= 0 && s <= l).sort((x, y) => x - y)
    if (from + to + l < 2 * TAPER_M) stops.splice(1, 0, Math.max(0, Math.min(l, (to + l - from) / 2)))
    stops.sort((x, y) => x - y)
    for (let i = 1; i < stops.length; i++) {
      const t0 = stops[i - 1] / l, t1 = stops[i] / l
      if (t1 - t0 < 1e-3) continue
      const at = (t: number): P2 => ({ x: ia.x + (ib.x - ia.x) * t, y: ia.y + (ib.y - ia.y) * t })
      sink.beam(at(t0), at(t1), ta + (tb - ta) * t0, ta + (tb - ta) * t1, high(stops[i - 1]), BARRIER_W_M, COPING, true, high(stops[i]))
    }
  }
  for (const r of works.banks) for (const { a, b, inward, keep, from, to } of keepLong([...edges(r)], guarded)) {
    const out = { x: -inward.x, y: -inward.y }
    const ta = roadZ(f, a) + 0.1 * m, tb = roadZ(f, b) + 0.1 * m
    const ga = Math.min(ta, f.groundZ(a.x, a.y)) - 0.3 * m, gb = Math.min(tb, f.groundZ(b.x, b.y)) - 0.3 * m
    sink.wall(a, b, ga, gb, ta, tb, out, CONCRETE, 0.78, 1)
    if (keep) barrier(a, b, inward, ta, tb, from, to)
  }
  yield
  for (const r of works.spans) for (const { a, b, inward, keep, from, to } of keepLong([...edges(r)], guarded, 0)) {
    if (a.cap) continue
    const out = { x: -inward.x, y: -inward.y }, depth = 1 * m
    const ta = roadZ(f, a) + 0.1 * m, tb = roadZ(f, b) + 0.1 * m
    sink.wall(a, b, ta - depth, tb - depth, ta, tb, out, CONCRETE)
    if (keep) barrier(a, b, inward, ta, tb, from, to)
  }
}

/** Undersides of the ground a raised way is carried over another on. */
function spanSoffits(sink: StructureSink, works: Earthworks, runs: ReadonlyMap<string, Array<[number, number]>>): void {
  const f = sink.frame
  for (const w of works.ways) for (const s of along(w, runs.get(w.id) ?? [])) {
    const h = w.halfWidthM + BANK_SHOULDER_M
    const zp = f.z(s.zp[0] - 0.9, s.zp[1]), zq = f.z(s.zq[0] - 0.9, s.zq[1])
    sink.down([shift(s.p, s.np, -h), shift(s.q, s.nq, -h), shift(s.q, s.nq, h), shift(s.p, s.np, h)], [zp, zq, zq, zp], CONCRETE)
  }
}

/** How light it still is this far inside, 0..1. */
export const boreShade = (d: number, length: number): number =>
  Math.max(0, 1 - d / length) ** 2.2 * 0.62 + 0.015

/**
 * Lit as if it faced the ground: the sun never gets into a bore, and leaving it
 * to a shadow map a metre a texel drew bands of light on its floor and walls.
 */
const NO_SUN: readonly [number, number, number] = [0, 0, -1]

/** Half the way to the vault at either side of this one, metres: the two bores of a motorway. */
export function vaultsBeside(p: Portal, others: ReadonlyArray<Portal>): Beside {
  const out: Beside = { left: null, right: null }
  for (const o of others) {
    if (o === p || !o.vault) continue
    const dx = o.at.x - p.at.x, dy = o.at.y - p.at.y, lat = dy * p.into.x - dx * p.into.y, fwd = dx * p.into.x + dy * p.into.y
    if (Math.abs(fwd) > 30 || Math.abs(lat) > 40 || Math.abs(lat) < 2 || o.into.x * p.into.x + o.into.y * p.into.y < 0.8) continue
    const k = lat > 0 ? 'left' : 'right', half = Math.abs(lat) / 2
    out[k] = Math.min(out[k] ?? Infinity, half)
  }
  return out
}

function portal(sink: StructureSink, p: Portal, others: ReadonlyArray<Portal>, way: EarthWay | undefined): void {
  if (p.vault) { vaultPortal(sink, p, way, vaultsBeside(p, others)); return }
  const f = sink.frame, m = f.mToN
  const side: P2 = { x: -p.into.y, y: p.into.x }
  const bed = f.z(p.bedM, p.groundM), top = bed + p.heightM * m
  // ── The bore, going dark ───────────────────────────────────────────────────
  let run = 0
  const length = p.bore.reduce((s, q, i) => s + (i ? Math.hypot(q.x - p.bore[i - 1].x, q.y - p.bore[i - 1].y) : 0), 0)
  const normal = (i: number): P2 => {
    const a = p.bore[Math.max(0, i - 1)], b = p.bore[Math.min(p.bore.length - 1, i + 1)]
    const l = Math.hypot(b.x - a.x, b.y - a.y) || 1
    return { x: -(b.y - a.y) / l, y: (b.x - a.x) / l }
  }
  const h = p.halfWidthM
  // A car park is a lower, lighter thing than a road tunnel: thin jambs, painted
  // walls with the stripe every garage has, a lamp every few metres.
  const car = !!way?.carPark, jamb = car ? 0.34 : JAMB_M
  /** A point `d` to the left of the mouth's middle, on the line it stands on. */
  const onLine = (d: number): P2 => shift(shift(p.at, side, d), p.into, d * p.skew)
  /** The skew fades inside, so that no wall of the bore folds back. */
  const fade = 2 * Math.abs(p.skew) * h + 4
  // By day the light of the mouth, and past it what the lamps give.
  const shadeAt = (d: number): number => (p.through ? Math.max(0.3, boreShade(Math.min(d, length - d), 16)) : Math.max(1.25 * boreShade(d, 24), 0.62 * Math.exp(-d / 50)))
  const road = way?.functional === 'road' ? way : undefined
  for (let i = 0; i + 1 < p.bore.length; i++) {
    const a = p.bore[i], b = p.bore[i + 1], na = i === 0 ? side : normal(i), nb = normal(i + 1)
    const d = Math.hypot(b.x - a.x, b.y - a.y)
    const ka = shadeAt(run), kb = shadeAt(run + d)
    const sa0 = p.skew * h * Math.max(0, 1 - run / fade), sb0 = p.skew * h * Math.max(0, 1 - (run + d) / fade)
    run += d
    const za = f.z(a.bedM, a.groundM), zb = f.z(b.bedM, b.groundM)
    // Never through the street above, where that comes down over the bore.
    const roof = (q: P2, z: number): number => Math.max(z + Math.min(2.4, p.heightM) * m, Math.min(z + p.heightM * m, i > 0 ? f.groundZ(q.x, q.y) - 0.35 * m : Infinity))
    const ca = roof(a, za), cb = roof(b, zb)
    /** Across the bore, `v` metres to the left, at either end of this piece. */
    const at = (v: number): [P2, P2] => [
      shift(shift(a, na, v), p.into, sa0 * v / h), shift(shift(b, nb, v), p.into, sb0 * v / h)]
    const [la, lb] = at(h), [sa, sb] = at(-h)
    const s: [number, number, number, number] = [ka, kb, kb, ka], deep = s.map((k) => k * 0.7) as typeof s
    sink.quad([sa, sb, lb, la], [za + 0.2 * m, zb + 0.2 * m, zb + 0.2 * m, za + 0.2 * m], UP, road ? ASPHALT : FLOOR, s, NO_SUN)
    for (const [q, r, n] of [[la, lb, { x: -na.x, y: -na.y }], [sa, sb, na]] as const) {
      // A pale band to the height of the lamps of a car, on a dark foot.
      const lay = (from: number, to: number, c: RGB): void => {
        const z0 = [Math.min(ca, za + from * m), Math.min(cb, zb + from * m)], z1 = [Math.min(ca, za + to * m), Math.min(cb, zb + to * m)]
        if (z1[0] - z0[0] > 0.01 * m || z1[1] - z0[1] > 0.01 * m) sink.quad([q, r, r, q], [z0[0], z0[1], z1[1], z1[0]], [n.x, n.y, 0], c, s, NO_SUN, road ? 2 : 1)
      }
      if (!road) { lay(0, 99, LINING); continue }
      if (car) { lay(0, 0.85, LINING); lay(0.85, 1.05, CAR_STRIPE); lay(1.05, 99, CAR_WALL); continue }
      lay(0, BAND_M[0], LINING)
      lay(BAND_M[0], BAND_M[1], TILE)
      lay(BAND_M[1], 99, LINING)
    }
    sink.quad([sa, sb, lb, la], [ca, cb, cb, ca], [0, 0, -1], LINING, deep, UP)
    if (!road) continue
    // ── What goes on inside: the paint, and a row of lamps ─────────────────────
    const strip = (v: number, w: number, t0: number, t1: number, z: (t: number) => number, c: RGB, k: readonly [number, number], n: RGB): void => {
      const [a0, b0] = at(v - w / 2), [a1, b1] = at(v + w / 2), mix = (x: P2, y: P2, t: number): P2 => ({ x: x.x + (y.x - x.x) * t, y: x.y + (y.y - x.y) * t })
      sink.quad([mix(a0, b0, t0), mix(a0, b0, t1), mix(a1, b1, t1), mix(a1, b1, t0)], [z(t0), z(t1), z(t1), z(t0)], n, c, [k[0], k[1], k[1], k[0]], n[2] < 0 ? UP : NO_SUN)
    }
    const onRoad = (t: number): number => za + (zb - za) * t + 0.225 * m, w = road.halfWidthM
    if (!car) for (const v of [w - 0.3, 0.3 - w]) strip(v, 0.15, 0, 1, onRoad, PAINT, [ka, kb], UP)
    const lanes = Math.max(1, Math.round((2 * w) / 3.4))
    if (i % 2 === 0 && !car) for (let j = 1; j < lanes; j++) strip(w * (2 * j / lanes - 1), 0.13, 0.1, 0.85, onRoad, PAINT, [ka, kb], UP)
    const glow = Math.exp(-run / 60), hang = (t: number): number => ca + (cb - ca) * t - 0.06 * m
    for (const v of w > 5 ? [w * 0.5, -w * 0.5] : [0]) strip(v, 0.34, 0.3, 0.7, hang, LAMP, [glow, glow], [0, 0, -1])
  }
  if (!p.through) {
    const e = p.bore[p.bore.length - 1], n = normal(p.bore.length - 1), z = f.z(e.bedM, e.groundM), k = 0.09
    sink.quad([shift(e, n, -h), shift(e, n, h), shift(e, n, h), shift(e, n, -h)], [z, z, z + p.heightM * m, z + p.heightM * m],
      [-p.into.x, -p.into.y, 0], LINING, [k, k, k, k])
  }
  // The floor of the bore stands a hand over the bed outside: closed, or a sliver
  // of sky shows under it at the kerb.
  {
    const l = onLine(h), r = onLine(-h)
    sink.wall(r, l, bed - 0.1 * m, bed - 0.1 * m, bed + 0.2 * m, bed + 0.2 * m, { x: -p.into.x, y: -p.into.y }, FLOOR, 0.6, 0.6)
  }
  // The threshold: the bed goes on under the jambs, or the corners show through.
  const sill = (d: number, back: number): P2 => shift(onLine(d), p.into, back)
  sink.flat([sill(-h - jamb, -0.8), sill(-h - jamb, 0.4), sill(h + jamb, 0.4), sill(h + jamb, -0.8)],
    [bed - 0.1 * m, bed - 0.1 * m, bed - 0.1 * m, bed - 0.1 * m], FLOOR)
  // ── The headwall round the opening ─────────────────────────────────────────
  const reach = (s: 1 | -1): number => {
    let ext = jamb
    for (const o of others) {
      if (o === p) continue
      const dx = o.at.x - p.at.x, dy = o.at.y - p.at.y
      const lat = (dx * side.x + dy * side.y) * s, fwd = Math.abs(dx * p.into.x + dy * p.into.y)
      if (fwd < Math.max(6, lat * 1.3) && lat > 0 && o.into.x * p.into.x + o.into.y * p.into.y > 0.8) ext = Math.min(ext, Math.max(0, (lat - h - o.halfWidthM) / 2))
    }
    return ext
  }
  const tilt = Math.hypot(1, p.skew)
  const front: P2 = { x: (-p.into.x + side.x * p.skew) / tilt, y: (-p.into.y + side.y * p.skew) / tilt }
  const eL = h + reach(1), eR = h + reach(-1)
  const L = onLine(eL), R = onLine(-eR), oL = onLine(h), oR = onLine(-h)
  const crownAt = (q: P2): number => Math.max(top + 0.25 * m, f.groundZ(q.x, q.y)) + 0.95 * m
  const cL = crownAt(L), cR = crownAt(R)
  const foot = bed - 0.3 * m
  if (eL > h + 0.02) sink.wall(oL, L, foot, foot, top, top, front, CONCRETE, 0.8, 1)
  if (eR > h + 0.02) sink.wall(R, oR, foot, foot, top, top, front, CONCRETE, 0.8, 1)
  // The frame of the opening, a hand proud of the wall.
  const F = Math.min(0.4, eL - h, eR - h)
  if (F > 0.15) {
    const o = (d: number): P2 => shift(onLine(d), front, 0.12), lintel = top + 0.4 * m
    for (const [d0, d1, n] of [[h, h + F, { x: -side.x, y: -side.y }], [-h, -h - F, side]] as const) {
      sink.wall(o(d0), o(d1), foot, foot, lintel, lintel, front, COPING, 0.85, 1)
      sink.wall(onLine(d0), o(d0), foot, foot, top, top, n, COPING, 0.7, 0.8)
      sink.wall(onLine(d1), o(d1), foot, foot, lintel, lintel, { x: -n.x, y: -n.y }, COPING, 0.7, 0.8)
    }
    sink.wall(o(-h), o(h), top, top, lintel, lintel, front, COPING)
    sink.down([onLine(-h), onLine(h), o(h), o(-h)], [top, top, top, top], COPING)
    sink.flat([onLine(-h - F), onLine(h + F), o(h + F), o(-h - F)], [lintel, lintel, lintel, lintel], COPING)
  }
  const band = 0.32 * m
  sink.wall(R, L, top, top, cR - band, cL - band, front, CONCRETE, 0.92, 1)
  sink.wall(shift(R, front, 0.12), shift(L, front, 0.12), cR - band, cL - band, cR, cL, front, COPING)
  // Thickness: soffit of the lintel, top and back of the parapet, both cheeks.
  const back = (q: P2): P2 => shift(q, front, -HEADWALL_T_M)
  sink.flat([shift(R, front, 0.12), shift(L, front, 0.12), back(L), back(R)], [cR, cL, cL, cR], COPING)
  const gL = f.groundZ(back(L).x, back(L).y) - 0.3 * m, gR = f.groundZ(back(R).x, back(R).y) - 0.3 * m
  sink.wall(back(R), back(L), gR, gL, cR, cL, { x: -front.x, y: -front.y }, CONCRETE)
  sink.wall(shift(L, front, 0.12), back(L), gL, gL, cL, cL, side, CONCRETE)
  sink.wall(shift(R, front, 0.12), back(R), gR, gR, cR, cR, { x: -side.x, y: -side.y }, CONCRETE)
}

/** The slab of a deck: what is seen of it at the edge. The beams are under it (bridge-viaduct), metres. */
export const SLAB_M = 0.42

/** What stands at the edge of a deck: cast barrier, railing on a kerb, or a steel rail on posts. */
export type DeckEdge = 'jersey' | 'railing' | 'guard' | 'timber'

/** The profile of a cast barrier, metres in from its outer face and up: a tyre climbs the foot of it and comes back. */
const JERSEY: ReadonlyArray<readonly [number, number]> = [[0, 0.92], [0.17, 0.92], [0.24, 0.32], [0.42, 0.09], [0.42, 0]]

/** The same all round, `n` out of the road; `two` for one that stands between two carriageways. */
export function jersey(sink: StructureSink, a: P2, b: P2, za: number, zb: number, n: P2, two = false): void {
  const m = sink.frame.mToN
  for (const k of two ? [1, -1] : [1]) {
    const at = two ? 0.09 : 0, pt = (p: P2, [v, h]: readonly [number, number], z: number): { p: P2; z: number } => ({ p: shift(p, n, (at - v) * k), z: z + h * m })
    for (let i = two ? 1 : 0; i + 1 < JERSEY.length; i++) {
      const [v0, h0] = JERSEY[i], [v1, h1] = JERSEY[i + 1], l = Math.hypot(v1 - v0, h1 - h0)
      const p0 = pt(a, JERSEY[i], za), p1 = pt(b, JERSEY[i], zb), q1 = pt(b, JERSEY[i + 1], zb), q0 = pt(a, JERSEY[i + 1], za)
      const out = (h0 - h1) / l, up = (v1 - v0) / l
      sink.quad([p0.p, p1.p, q1.p, q0.p], [p0.z, p1.z, q1.z, q0.z], [-n.x * k * out, -n.y * k * out, up], COPING)
    }
  }
  if (two) { const c = [shift(a, n, -0.09), shift(b, n, -0.09), shift(b, n, 0.09), shift(a, n, 0.09)] as const, h = 0.92 * m; sink.flat(c, [za + h, zb + h, zb + h, za + h], COPING) }
  else sink.wall(a, b, za, zb, za + 0.92 * m, zb + 0.92 * m, n, COPING, 0.94)
}

const GALVANISED: RGB = [0.58, 0.60, 0.61]
/** Between two posts of a guard rail, metres. */
const GUARD_POST_M = 4

/** A steel rail on posts, its face towards the road: `n` points away from it. */
export function guardRail(sink: StructureSink, a: P2, b: P2, za: number, zb: number, n: P2, phase = 0): void {
  const m = sink.frame.mToN, l = Math.hypot(b.x - a.x, b.y - a.y)
  if (l < 0.05) return
  // The rail is a wave of two folds: one crease is enough to catch the light.
  const row = (v: number, h: number): readonly [P2, P2, number, number] => [shift(a, n, v), shift(b, n, v), za + h * m, zb + h * m]
  const rows = [row(0.04, 0.78), row(-0.04, 0.7), row(0.02, 0.61), row(-0.04, 0.52), row(0.04, 0.44)]
  for (let i = 0; i + 1 < rows.length; i++) {
    const [p, q, zp, zq] = rows[i], [r, s, zr, zs] = rows[i + 1], up = i % 2 ? -0.35 : 0.35
    sink.quad([p, q, s, r], [zp, zq, zs, zr], [-n.x * 0.94, -n.y * 0.94, up], GALVANISED)
  }
  sink.wall(shift(a, n, 0.05), shift(b, n, 0.05), za + 0.44 * m, zb + 0.44 * m, za + 0.78 * m, zb + 0.78 * m, n, GALVANISED, 0.8, 0.8)
  const u = { x: (b.x - a.x) / l * 0.05, y: (b.y - a.y) / l * 0.05 }
  for (let s = (GUARD_POST_M - (phase % GUARD_POST_M)) % GUARD_POST_M; s < l; s += GUARD_POST_M) {
    const t = s / l, p = shift({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }, n, 0.12), z = za + (zb - za) * t
    sink.beam({ x: p.x - u.x, y: p.y - u.y }, { x: p.x + u.x, y: p.y + u.y }, z - 0.3 * m, z - 0.3 * m, 1.02, 0.1, GALVANISED)
  }
}

export const HINOKI: RGB = [0.40, 0.255, 0.145], HINOKI_DARK: RGB = [0.27, 0.165, 0.095]

/** The balustrade of an old wooden bridge: square posts with their caps, a round-shouldered rail and two under it. */
export function timberRail(sink: StructureSink, a: P2, b: P2, za: number, zb: number, n: P2): void {
  const m = sink.frame.mToN, l = Math.hypot(b.x - a.x, b.y - a.y)
  if (l < 0.05) return
  const p = shift(a, n, -0.16), q = shift(b, n, -0.16), u = { x: (b.x - a.x) / l, y: (b.y - a.y) / l }
  sink.beam(p, q, za - 0.02 * m, zb - 0.02 * m, 0.2, 0.34, HINOKI_DARK)
  sink.beam(p, q, za + 0.92 * m, zb + 0.92 * m, 0.16, 0.2, HINOKI)
  for (const h of [0.36, 0.64]) sink.beam(p, q, za + h * m, zb + h * m, 0.1, 0.09, HINOKI)
  const k = Math.max(1, Math.round(l / 1.9))
  for (let i = 0; i < k; i++) {
    const t = (i + 0.5) / k, c = { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t }, z = za + (zb - za) * t
    sink.beam({ x: c.x - u.x * 0.09, y: c.y - u.y * 0.09 }, { x: c.x + u.x * 0.09, y: c.y + u.y * 0.09 }, z, z, 1.24, 0.18, HINOKI)
    sink.beam({ x: c.x - u.x * 0.12, y: c.y - u.y * 0.12 }, { x: c.x + u.x * 0.12, y: c.y + u.y * 0.12 }, z + 1.24 * m, z + 1.24 * m, 0.05, 0.24, HINOKI_DARK)
  }
}

/** What stands at the edge of a deck, from its outer line inwards. */
export function deckEdge(sink: StructureSink, kind: DeckEdge, a: P2, b: P2, za: number, zb: number, n: P2): void {
  const m = sink.frame.mToN
  if (kind === 'jersey') { jersey(sink, shift(a, n, 0.05), shift(b, n, 0.05), za - 0.02 * m, zb - 0.02 * m, n); return }
  if (kind === 'timber') { timberRail(sink, a, b, za, zb, n); return }
  // The kerb both others stand on.
  const kerb = kind === 'railing' ? 0.24 : 0.16
  sink.beam(shift(a, n, -0.16), shift(b, n, -0.16), za - 0.02 * m, zb - 0.02 * m, kerb, 0.4, COPING)
  if (kind === 'guard') guardRail(sink, shift(a, n, -0.2), shift(b, n, -0.2), za + 0.06 * m, zb + 0.06 * m, n)
  else sink.handrail(shift(a, n, -0.14), shift(b, n, -0.14), za + (kerb - 0.03) * m, zb + (kerb - 0.03) * m, HANDRAIL_M - 0.12)
}

/** The cornice: a hand proud of the barrier, with a drip under it. `d` is the slab, scene units. */
export function deckCornice(sink: StructureSink, a: P2, b: P2, za: number, zb: number, d: number, n: P2): void {
  const m = sink.frame.mToN, p = 0.13, a1 = shift(a, n, p), b1 = shift(b, n, p)
  sink.wall(a1, b1, za - d, zb - d, za + 0.02 * m, zb + 0.02 * m, n, COPING, 0.9, 1)
  sink.flat([a, b, b1, a1], [za + 0.02 * m, zb + 0.02 * m, zb + 0.02 * m, za + 0.02 * m], COPING)
  sink.down([a, b, b1, a1], [za - d, zb - d, zb - d, za - d], CONCRETE)
}

/**
 * One bay of a deck: the edge of its slab, its underside, and what keeps vehicles
 * on it. `left` and `right` are the gap to the carriageway alongside, which is
 * then the same deck and only wants closing, or null where the deck ends in the air.
 */
export function deckBay(
  sink: StructureSink, q: { l0: P2; l1: P2; r1: P2; r0: P2 }, z: { l0: number; l1: number; r1: number; r0: number },
  depthM: number, side: { left: number | null; right: number | null; barrier: DeckEdge | false },
): void {
  const m = sink.frame.mToN, d = (sink.frame.detailed ? Math.min(depthM, SLAB_M) : depthM) * m
  sink.down([q.l0, q.l1, q.r1, q.r0], [z.l0 - d, z.l1 - d, z.r1 - d, z.r0 - d], CONCRETE)
  for (const [a, b, za, zb, on, other] of [
    [q.l0, q.l1, z.l0, z.l1, side.left, q.r0], [q.r0, q.r1, z.r0, z.r1, side.right, q.l0],
  ] as const) {
    const l = Math.hypot(b.x - a.x, b.y - a.y)
    if (l < 0.02) continue
    let n = { x: -(b.y - a.y) / l, y: (b.x - a.x) / l }
    if ((other.x - a.x) * n.x + (other.y - a.y) * n.y > 0) n = { x: -n.x, y: -n.y }
    if (on !== null) {
      if (on < 0.05) continue
      const c = shift(a, n, on + 0.15), e = shift(b, n, on + 0.15)
      sink.flat([a, b, e, c], [za - 0.06 * m, zb - 0.06 * m, zb - 0.06 * m, za - 0.06 * m], VERGE)
      sink.down([a, b, e, c], [za - d, zb - d, zb - d, za - d], CONCRETE)
      continue
    }
    if (!sink.frame.detailed) {
      sink.wall(a, b, za - d, zb - d, za, zb, n, CONCRETE, 0.9, 1)
      if (side.barrier) sink.beam(shift(a, n, -BARRIER_W_M / 2 + 0.06), shift(b, n, -BARRIER_W_M / 2 + 0.06), za - 0.02 * m, zb - 0.02 * m, BARRIER_H_M, BARRIER_W_M, COPING)
      continue
    }
    deckCornice(sink, a, b, za, zb, d, n)
    if (side.barrier) deckEdge(sink, side.barrier, a, b, za, zb, n)
  }
}

/** A station platform up on its line: how thick its slab is, metres. */
const PLATFORM_SLAB_M = 1.2

/**
 * What holds up a platform beside a raised track: a slab and, under it, the
 * same bank as the track where there is room, open where a street goes through.
 * Beside a line on a viaduct (`onLegs`) it stands on shafts instead.
 */
export function platformBase(
  sink: StructureSink, works: Earthworks, ring: ReadonlyArray<P2>, faces: ReadonlyArray<ReadonlyArray<number>>,
  topZ: (p: P2) => number, elevationM: number, onLegs: boolean,
): void {
  const d = PLATFORM_SLAB_M * sink.frame.mToN
  const sides = (r: ReadonlyArray<P2>, low: (p: P2) => number, high: (p: P2) => number, c: RGB): void => {
    let area = 0
    r.forEach((a, i) => { const b = r[(i + 1) % r.length]; area += a.x * b.y - b.x * a.y })
    const s = area > 0 ? 1 : -1
    r.forEach((a, i) => {
      const b = r[(i + 1) % r.length], l = Math.hypot(b.x - a.x, b.y - a.y)
      if (l < 0.02) return
      const n = { x: (b.y - a.y) / l * s, y: -(b.x - a.x) / l * s }, parts = Math.max(1, Math.ceil(l / 6))
      for (let k = 0; k < parts; k++) {
        const p = { x: a.x + (b.x - a.x) * k / parts, y: a.y + (b.y - a.y) * k / parts }
        const q = { x: a.x + (b.x - a.x) * (k + 1) / parts, y: a.y + (b.y - a.y) * (k + 1) / parts }
        sink.wall(p, q, low(p), low(q), high(p), high(q), n, c, 0.88, 1)
      }
    })
  }
  const under = (p: P2): number => topZ(p) - d
  sides(ring, under, topZ, CONCRETE)
  for (const f of faces) {
    const p = f.map((i) => ring[i]) as [P2, P2, P2]
    sink.tri(p, [under(p[0]), under(p[1]), under(p[2])], [0, 0, -1], CONCRETE, [UNDERSIDE, UNDERSIDE, UNDERSIDE], UP)
  }
  const ground = (p: P2): number => sink.frame.groundZ(p.x, p.y) - 0.2 * sink.frame.mToN
  if (!onLegs) {
    for (const r of works.footing(ring, elevationM, 1)) sides(r, ground, under, RETAINING)
    return
  }
  // Along the longest side, in the middle of the width.
  let a = ring[0], b = ring[1]
  ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length]; if (Math.hypot(q.x - p.x, q.y - p.y) > Math.hypot(b.x - a.x, b.y - a.y)) { a = p; b = q } })
  const l = Math.hypot(b.x - a.x, b.y - a.y), u = { x: (b.x - a.x) / l, y: (b.y - a.y) / l }, n = { x: -u.y, y: u.x }
  const across = ring.map((p) => (p.x - a.x) * n.x + (p.y - a.y) * n.y)
  const mid = (Math.min(...across) + Math.max(...across)) / 2
  for (let s = 5; s < l - 3; s += 13) {
    const p = shift(shift(a, u, s), n, mid)
    if (!works.under(p.x, p.y, elevationM, 0.8, '')) pier(sink, p, u, sink.frame.groundZ(p.x, p.y), under(p), 0.8, Math.abs(mid))
  }
}

/** A shaft and, under a deck wide enough to need it, the beam across its head. */
export function pier(sink: StructureSink, at: P2, dir: P2, baseZ: number, topZ: number, widthM: number, deckHalfM: number): void {
  const m = sink.frame.mToN, wide = deckHalfM > widthM * 2 && (topZ - baseZ) / m > 4
  const beam = 1.1 * m, n: P2 = { x: -dir.y, y: dir.x }
  const zt = wide ? topZ - beam : topZ
  const sides = 8, r = widthM / 2
  const rim = Array.from({ length: sides }, (_, i) => {
    const t = ((i + 0.5) / sides) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t)
    return { p: { x: at.x + (dir.x * c + n.x * s) * r, y: at.y + (dir.y * c + n.y * s) * r } }
  })
  rim.forEach(({ p }, i) => {
    const o = rim[(i + 1) % sides].p
    const mx = (p.x + o.x) / 2 - at.x, my = (p.y + o.y) / 2 - at.y, l = Math.hypot(mx, my) || 1
    sink.wall(p, o, baseZ - 0.3 * m, baseZ - 0.3 * m, zt, zt, { x: mx / l, y: my / l }, CONCRETE, 0.85, 0.95)
  })
  if (!wide) return
  const reach = deckHalfM * 0.78, half = widthM * 0.55
  const c = (u: number, v: number): P2 => ({ x: at.x + n.x * u + dir.x * v, y: at.y + n.y * u + dir.y * v })
  const low = topZ - beam, tip = topZ - beam * 0.45
  for (const s of [1, -1]) {
    const d = { x: dir.x * s, y: dir.y * s }
    sink.quad([c(-reach, half * s), c(-r, half * s), c(-r, half * s), c(-reach, half * s)], [tip, low, topZ, topZ], [d.x, d.y, 0], CONCRETE)
    sink.quad([c(-r, half * s), c(r, half * s), c(r, half * s), c(-r, half * s)], [low, low, topZ, topZ], [d.x, d.y, 0], CONCRETE)
    sink.quad([c(r, half * s), c(reach, half * s), c(reach, half * s), c(r, half * s)], [low, tip, topZ, topZ], [d.x, d.y, 0], CONCRETE)
    const e = reach * s, i = r * s
    sink.wall(c(e, -half), c(e, half), tip, tip, topZ, topZ, { x: n.x * s, y: n.y * s }, CONCRETE)
    sink.down([c(i, -half), c(i, half), c(e, half), c(e, -half)], [low, low, tip, tip], CONCRETE)
  }
  sink.down([c(-r, -half), c(-r, half), c(r, half), c(r, -half)], [low, low, low, low], CONCRETE)
}

/** Two shafts and the beam between them: how a deck stands over a street as wide as itself. */
export function frame(sink: StructureSink, a: P2, b: P2, baseA: number, baseB: number, topZ: number, widthM: number): void {
  const l = Math.hypot(b.x - a.x, b.y - a.y) || 1, along: P2 = { x: (b.x - a.x) / l, y: (b.y - a.y) / l }
  const low = topZ - 1.2 * sink.frame.mToN, n: P2 = { x: -along.y, y: along.x }, h = widthM / 2
  pier(sink, a, along, baseA, low, widthM, 0)
  pier(sink, b, along, baseB, low, widthM, 0)
  const p = shift(a, along, -h), q = shift(b, along, h)
  for (const s of [1, -1]) sink.wall(shift(p, n, h * s), shift(q, n, h * s), low, low, topZ, topZ, { x: n.x * s, y: n.y * s }, CONCRETE)
  for (const [e, s] of [[p, -1], [q, 1]] as const) sink.wall(shift(e, n, -h), shift(e, n, h), low, low, topZ, topZ, { x: along.x * s, y: along.y * s }, CONCRETE)
  sink.down([shift(p, n, -h), shift(q, n, -h), shift(q, n, h), shift(p, n, h)], [low, low, low, low], CONCRETE)
  sink.flat([shift(p, n, -h), shift(q, n, -h), shift(q, n, h), shift(p, n, h)], [topZ, topZ, topZ, topZ], CONCRETE)
}

/** Everything the earthworks ask for. Pauses between kinds, for the main thread. */
export function* appendEarthworks(sink: StructureSink, works: Earthworks): Steps<void> {
  yield* cuts(sink, works)
  yield
  yield* banks(sink, works)
  spanSoffits(sink, works, works.spanOn)
  yield
  const byId = new Map(works.ways.map((w) => [w.id, w]))
  for (const p of works.portals) { portal(sink, p, works.portals, byId.get(p.wayId)); yield }
}

/** Drawn before everything else, so the lid can close over what is inside. */
export const INTERIOR_ORDER = -20
/** The far ground of the map, one plane the size of the world: its depth is not to be trusted, so everything is drawn over it. */
export const FAR_GROUND_ORDER = INTERIOR_ORDER - 1
export const LID_ORDER = -18
/** The lid's name, for whoever has to close the ground again. */
export const GROUND_LID = 'osm-ground-openings'

/**
 * A deck is a slab about a metre thick, and a texel of a district's shadow map
 * is about as wide: in slanting sun its underside shaded its own asphalt in
 * stripes. The slope of what casts, times the texel and a half a shadow reads, is
 * what has to be taken off; with more, light came through low bridges in
 * stripes. One for all: it holds no state of its own.
 */
export const CAST_DEPTH = new THREE.MeshDepthMaterial({
  depthPacking: THREE.RGBADepthPacking, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 4,
})

/**
 * Concrete: joints between its panels, and the cloudiness every cast wall has.
 * Both in metres, so a wall looks as large as it is. A joint thinner than a
 * pixel fades out instead of turning into a row of dots. The place is read in the
 * scene: a packed mesh keeps its vertices in units of its own (geometry-pack).
 */
function concreteMaterial(): THREE.Material {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 })
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aPanel;\nvarying float vPanel;\nvarying vec3 vCast;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPanel = aPanel;\nvec4 castAt = modelMatrix * vec4( position, 1.0 );\nvCast = vec3( castAt.x, -castAt.z, castAt.y );')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying float vPanel;
varying vec3 vCast;
float castHash( vec3 p ) { p = fract( p * 0.1031 ); p += dot( p, p.zyx + 31.32 ); return fract( ( p.x + p.y ) * p.z ); }
float castNoise( vec3 p ) {
  vec3 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( mix( castHash( i ), castHash( i + vec3( 1, 0, 0 ) ), f.x ), mix( castHash( i + vec3( 0, 1, 0 ) ), castHash( i + vec3( 1, 1, 0 ) ), f.x ), f.y ),
    mix( mix( castHash( i + vec3( 0, 0, 1 ) ), castHash( i + vec3( 1, 0, 1 ) ), f.x ), mix( castHash( i + vec3( 0, 1, 1 ) ), castHash( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z );
}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  float px = max( length( dFdx( vCast ) ), length( dFdy( vCast ) ) );
  float far = 1.0 - smoothstep( 0.15, 0.9, px );
  float cloud = castNoise( vCast * vec3( 0.55, 0.55, 0.8 ) ) - 0.5;
  // Streaks run down a wall, not along it.
  float streak = castNoise( vCast * vec3( 3.1, 3.1, 0.22 ) ) - 0.5;
  diffuseColor.rgb *= 1.0 + ( cloud * 0.12 + streak * 0.09 * ( 1.0 - smoothstep( 0.05, 0.4, px ) ) ) * far;
  if ( vPanel > -0.5 ) {
    float d = abs( fract( vPanel + 0.5 ) - 0.5 ) * ${PANEL_M.toFixed(2)};
    float w = max( 0.014, px );
    diffuseColor.rgb *= 1.0 - 0.42 * ( 0.014 / w ) * ( 1.0 - smoothstep( w * 0.6, w * 1.6, d ) );
  }
}
vec3 lampLit = diffuseColor.rgb;`)
      // Inside a tunnel its own lamps are the light, by day and by night, and not the sky.
      .replace('#include <opaque_fragment>', 'if ( vPanel < -2.5 ) outgoingLight = lampLit * vec3( 0.62, 0.575, 0.5 );\n#include <opaque_fragment>')
      // What looks down gets back part of what falls on the ground beside it: of
      // the sky's light, and of the sun's where that is up. No shadow map there:
      // on the underside of a slab a metre thick it drew saw teeth.
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
if ( vPanel < -1.5 ) {
  vec3 upward = normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz ), back = ambientLightColor;
  #if NUM_HEMI_LIGHTS > 0
    back += getHemisphereLightIrradiance( hemisphereLights[ 0 ], upward );
  #endif
  #if defined( USE_ENVMAP ) && defined( ENVMAP_TYPE_CUBE_UV )
    back += getIBLIrradiance( upward );
  #endif
  back *= 0.5;
  #if NUM_DIR_LIGHTS > 0
    back += directionalLights[ 0 ].color * max( 0.0, dot( directionalLights[ 0 ].direction, upward ) ) * 0.2;
  #endif
  reflectedLight.indirectDiffuse += back * BRDF_Lambert( material.diffuseColor );
}`)
  }
  m.customProgramCacheKey = () => 'cast-concrete-under-3'
  // The bed of a raised railway is broken stone (rail-viaduct).
  stonyBed(m, [BALLAST])
  return m
}

export function structureMesh(sink: StructureSink, origin: P2): THREE.Mesh | null {
  if (sink.triangles === 0) return null
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(sink.positions.toFloat32(), 3))
  g.setAttribute('normal', new THREE.BufferAttribute(sink.normals.toFloat32(), 3))
  g.setAttribute('color', new THREE.BufferAttribute(sink.colors.toFloat32(), 3))
  if (sink.frame.detailed) g.setAttribute('aPanel', new THREE.BufferAttribute(sink.panels.toFloat32(), 1))
  else {
    // Unlit: the shape of a wall comes from its shade, so bake one.
    const n = g.getAttribute('normal'), c = g.getAttribute('color')
    for (let i = 0; i < n.count; i++) {
      const k = 0.8 + 0.2 * (n.getX(i) * 0.4 - n.getY(i) * 0.5 + n.getZ(i) * 0.77)
      c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k)
    }
  }
  g.computeBoundingSphere()
  const mesh = new THREE.Mesh(g, sink.frame.detailed
    ? concreteMaterial()
    : new THREE.MeshBasicMaterial({ vertexColors: true }))
  mesh.name = 'osm-road-structures'
  mesh.position.set(origin.x, origin.y, 0)
  mesh.renderOrder = INTERIOR_ORDER
  mesh.userData.approximate = true
  mesh.userData.standsUp = true
  mesh.customDepthMaterial = CAST_DEPTH
  mesh.userData.confidence = 'estimated'
  return mesh
}

/** Toward the eye, more than any ground layer moves (ground-depth-nudge). */
const LID_NUDGE = 0.003
/** Over the ground, above everything laid on it, metres. */
export const LID_LIFT_M = 0.45
/** The same at the top of a ramp, where the street begins again. */
export const LID_TOP_LIFT_M = 0.08

/**
 * THE GROUND IS OPENED WITH A LID THAT CANNOT BE SEEN.
 *
 * Relief, map tiles, paving, grass and kerbs are drawn by half a dozen builders
 * and shaders, and each would need to learn about holes. Instead the inside of
 * the trench is drawn first, and then this surface over the opening, writing
 * depth and no colour: whatever belongs to the ground there fails its depth
 * test and the trench stays. It works the same with the relief on or off.
 *
 * Front faces only: from under the ground there is no lid.
 */
export function lidMesh(positions: Float32Array, origin: P2): THREE.Mesh | null {
  if (positions.length === 0) return null
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  g.computeBoundingSphere()
  const material = new THREE.MeshBasicMaterial({
    colorWrite: false, depthWrite: true, side: THREE.FrontSide,
    // Twice the bias the ground sheets are drawn with (createSurfaceMaterial),
    // which grows with the slope seen: from low down it outweighs the lift.
    polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -24,
  })
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>',
      `#include <project_vertex>\ngl_Position = projectionMatrix * vec4( mvPosition.xyz * ${(1 - LID_NUDGE).toFixed(6)}, 1.0 );\n`)
  }
  material.customProgramCacheKey = () => 'ground-lid'
  const mesh = new THREE.Mesh(g, material)
  mesh.name = GROUND_LID
  mesh.position.set(origin.x, origin.y, 0)
  mesh.renderOrder = LID_ORDER
  mesh.userData.noShadow = true
  mesh.raycast = () => {}
  return mesh
}
