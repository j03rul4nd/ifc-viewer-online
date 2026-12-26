// ─── ski-lifts3d ──────────────────────────────────────────────────────────────
// The lifts of a resort on its relief. What machine each one is and its sizes come from
// lift-types, its shapes from lift-parts and lift-stations; here they are put in place:
//
//   • supports: stations on a pad level with the ground they cover, towers at the mapped
//     vertices (evenly spaced where the way has none), as high as the rope needs over
//     the relief (`solveCable`)
//   • the rope loop and the vehicles that travel it (ski-lift-motion)
//   • towers with a shape near and another far, their heads tilted with the rope
//   • stations by type, turned to their line. In a mapped building that building is the
//     station and gets an opening where the line goes in; where a user's model stands,
//     nothing, and the rope docks to it.
//
// NOTHING HERE IS SURVEYED but the plan: tower heights, sag and the shape of the
// stations are estimates (`userData.estimated`), and so are the colours of cabins.
//
// Scene convention (repo-wide): x = east, y = up, z = −north, metres.

import * as THREE from 'three'
import type { LonLat, SkiLift, SkiStation } from './ski-data'
import { createLiftMotion, type LiftLoop, type Ride, type RideState } from './ski-lift-motion'
import { cabinSize, liftSpec, type LiftSpec } from './lift-types'
import { LIFT_COLORS, bubbleGeometry, cabinParts, chairParts, footParts, fuse, joinFused, moved, headParts, padParts, shaftParts, towParts, type Part } from './lift-parts'
import { mouthParts, signPlace, stationParts, stationPlan, type StationEnd } from './lift-stations'
import type { SignText } from './ski-signs'
import { nearFarInstances } from './lift-lod'
import { runToEnd, type Steps } from '../geo/steps'
import { attachSnowCap } from './ski-ground-shader'

export interface Lifts3dProjection {
  project(lon: number, lat: number): { x: number; z: number }
  groundAt(x: number, z: number): number | null
}

export type P3 = { x: number; y: number; z: number }

/** Mid-span sag as a fraction of the span. */
export const SAG_RATIO = 0.018

/** Instance ceilings on a desktop; scaled by `capScale`. */
export const MAX_VEHICLES = 6000
export const MAX_PYLONS = 2500

/** Bodies of cabins and backs of chairs, one per lift. Generic: no resort's livery is known here. */
export const LIFT_TINTS = ['#84302c', '#39424a', '#c9ced2', '#2b5577', '#6d2733', '#4d6a74'] as const // theme-allow-color: 3D scene material
const HOOD = '#54697a' // theme-allow-color: 3D scene material

/** Nearer than this a vehicle or a tower has its full shape, metres. */
const NEAR_VEHICLE_M = 170
const NEAR_TOWER_M = 230

function ground(proj: Lifts3dProjection, x: number, z: number): number {
  const g = proj.groundAt(x, z)
  return g !== null && Number.isFinite(g) ? g : 0
}

/**
 * The level a station stands at: as high as the ground it covers, so the hill does not come
 * through its floor. But only a little: people walk in from the low side, so on a slope the
 * station digs into the hill rather than stand on a bank above its own queue.
 */
export function padLevel(proj: Lifts3dProjection, x: number, z: number, heading: number, plan: { ahead: number; behind: number; half: number }): number {
  const at = ground(proj, x, z), s = Math.sin(heading), c = Math.cos(heading)
  let top = at
  for (const f of [-plan.behind, 0, plan.ahead * 0.5, plan.ahead * 0.85]) for (const r of [-plan.half, 0, plan.half]) {
    top = Math.max(top, ground(proj, x + s * f + c * r, z + c * f - s * r))
  }
  return Math.min(top, at + 1.1)
}

/**
 * The cable supports of a lift in the scene: both stations and the pylons.
 * Mapped pylon vertices are used as they are; when the way maps none, every
 * inner vertex is a pylon (old snapshots) and long spans get evenly spaced
 * ones so a cable never floats over a ridge.
 */
export function liftSupportTops(lift: Pick<SkiLift, 'kind' | 'line' | 'pylons' | 'mid'>, proj: Lifts3dProjection, spec: LiftSpec = liftSpec(lift)): Support[] {
  const flat = lift.line.map(([lon, lat]) => proj.project(lon, lat))
  if (flat.length < 2) return []
  const mapped = lift.pylons && lift.pylons.length ? new Set(lift.pylons) : null
  const mid = new Set(lift.mid ?? [])
  const keep = flat.map((_, i) => i === 0 || i === flat.length - 1 || !mapped || mapped.has(i) || mid.has(i))
  const pts: Array<{ x: number; z: number; station: boolean }> = []
  for (let i = 0; i < flat.length; i++) {
    if (!keep[i]) continue
    const p = flat[i]
    const prev = pts[pts.length - 1]
    if (prev && !mapped && spec.pylonEveryM > 0) {
      // Even pylons on long unmapped spans.
      const d = Math.hypot(p.x - prev.x, p.z - prev.z)
      const n = Math.floor(d / spec.pylonEveryM)
      for (let k = 1; k <= n; k++) {
        const t = k / (n + 1)
        pts.push({ x: prev.x + (p.x - prev.x) * t, z: prev.z + (p.z - prev.z) * t, station: false })
      }
    }
    pts.push({ x: p.x, z: p.z, station: i === 0 || i === flat.length - 1 || mid.has(i) })
  }
  const plan = stationPlan(spec)
  // The tower next to a station is a low one: the rope leaves the hall nearly level.
  const high = (i: number): number => {
    let y = spec.pylonM
    for (const n of [pts[i - 1], pts[i + 1]]) if (n?.station) y = Math.min(y, spec.stationM + Math.max(1.2, 0.16 * Math.hypot(n.x - pts[i].x, n.z - pts[i].z)))
    return Math.max(y, Math.min(spec.pylonM, spec.stationM + 1.2))
  }
  return pts.map((p, i) => {
    const to = pts[i + 1] ?? { x: 2 * p.x - pts[i - 1].x, z: 2 * p.z - pts[i - 1].z }
    const heading = Math.atan2(to.x - p.x, to.z - p.z) + (i === pts.length - 1 ? Math.PI : 0)
    const base = p.station && spec.type !== 'carpet' ? padLevel(proj, p.x, p.z, heading, plan) : ground(proj, p.x, p.z)
    return { x: p.x, y: base + (p.station ? spec.stationM : high(i)), z: p.z, base, station: p.station }
  })
}

/** `exit`: where the rope leaves a station's own frame, level with its wheel; no tower stands there. */
export type Support = P3 & { base: number; station: boolean; exit?: boolean }

/**
 * Pylons as high as their cable needs. Every span is checked against the ground
 * under it, sag included, and the pylons beside a span that touches go up; a pylon
 * in a hollow goes up to the line between its neighbours, because a cable rests on
 * its rollers and never hangs up from them. Heights stay an estimate.
 */
export function solveCable(sup: readonly Support[], spec: Pick<LiftSpec, 'type' | 'clearanceM' | 'tallestM'>, proj: Lifts3dProjection, sagRatio = SAG_RATIO): Support[] {
  const out = sup.map((s) => ({ ...s }))
  if (spec.type === 'carpet' || out.length < 3) return out
  const need = spec.clearanceM, most = spec.tallestM
  const raise = (i: number, y: number): boolean => {
    const s = out[i]
    if (!s || s.station || s.exit) return false
    const to = Math.min(s.base + most, y)
    if (to <= s.y + 0.05) return false
    s.y = to
    return true
  }
  const home = (s: Support): boolean => s.station || s.exit === true
  const spans = out.slice(1).map((b, i) => {
    const a = out[i], n = Math.min(12, Math.max(3, Math.round(Math.hypot(b.x - a.x, b.z - a.z) / 15)))
    return Array.from({ length: n - 1 }, (_, k) => {
      const t = (k + 1) / n
      return { t, ground: ground(proj, a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t) }
    })
  })
  for (let pass = 0; pass < 10; pass++) {
    let moved = false
    for (let i = 1; i < out.length - 1; i++) {
      const a = out[i - 1], b = out[i], c = out[i + 1]
      const la = Math.hypot(b.x - a.x, b.z - a.z), lc = Math.hypot(c.x - b.x, c.z - b.z)
      if (la + lc > 0) moved = raise(i, a.y + (c.y - a.y) * (la / (la + lc)) + 0.3) || moved
    }
    spans.forEach((samples, i) => {
      let low = 0, where = 0.5
      for (const { t, ground: g } of samples) {
        const short = g + need * Math.min(1, 4 * Math.min(home(out[i]) ? t : 1, home(out[i + 1]) ? 1 - t : 1) + 0.35) - sagPoint(out[i], out[i + 1], t, sagRatio).y
        if (short > low) { low = short; where = t }
      }
      if (low > 0) {
        moved = raise(i, out[i].y + low * (where < 0.6 ? 1.1 : 0.4)) || moved
        moved = raise(i + 1, out[i + 1].y + low * (where > 0.4 ? 1.1 : 0.4)) || moved
      }
    })
    if (!moved) break
  }
  return out
}

/**
 * Towers a line cannot do without. A long span nobody mapped a tower on may run into a
 * ridge; no tower beside it can be raised then, so one is put where the hill is highest.
 */
export function towersOverRidges(sup: readonly Support[], spec: LiftSpec, proj: Lifts3dProjection, sagRatio = SAG_RATIO): Support[] {
  const out = [...sup]
  for (let added = 0, i = 1; i < out.length && added < 6;) {
    const a = out[i - 1], b = out[i], len = Math.hypot(b.x - a.x, b.z - a.z)
    let worst = 0, at = 0.5
    // Only where both ends are stations: a span with a tower can be raised by it.
    if ((a.station || a.exit) && (b.station || b.exit) && len > 60) for (let k = 2; k < 30; k++) {
      const p = sagPoint(a, b, k / 30, sagRatio), short = ground(proj, p.x, p.z) + spec.clearanceM * 0.6 - p.y
      if (short > worst) { worst = short; at = k / 30 }
    }
    if (worst <= 0) { i++; continue }
    const x = a.x + (b.x - a.x) * at, z = a.z + (b.z - a.z) * at, base = ground(proj, x, z)
    out.splice(i, 0, { x, z, base, y: base + spec.pylonM, station: false })
    added++; i++
  }
  return out
}

/**
 * The rope runs level from the wheel to the mouth of its hall and only climbs from there:
 * straight to the first tower it went out through the roof, cabins and all. `reach` says how
 * far the mouth is from station `i` towards its neighbour.
 */
export function withExits(sup: readonly Support[], proj: Lifts3dProjection, reach: (i: number, to: Support) => number, level: (i: number) => boolean = () => false): Support[] {
  const out: Support[] = []
  const between = (i: number, to: Support): Support | null => {
    const s = sup[i], len = Math.hypot(to.x - s.x, to.z - s.z), e = reach(i, to)
    if (!(e > 0.5) || len < e + 6) return null
    const x = s.x + ((to.x - s.x) * e) / len, z = s.z + ((to.z - s.z) * e) / len
    // On a steep hill the ground is higher there already: a cabin must still fit under the rope.
    const base = ground(proj, x, z)
    if (level(i)) return { x, z, base, y: s.y, station: false, exit: true }
    return { x, z, base, y: Math.max(s.y, Math.min(s.y + 2.2, base + (s.y - s.base))), station: false, exit: true }
  }
  sup.forEach((s, i) => {
    const before = s.station && sup[i - 1] ? between(i, sup[i - 1]) : null, after = s.station && sup[i + 1] ? between(i, sup[i + 1]) : null
    if (before) out.push(before)
    out.push(s)
    if (after) out.push(after)
  })
  return out
}

/** Point on the sagging cable between two support tops at fraction t. */
export function sagPoint(a: P3, b: P3, t: number, sagRatio = SAG_RATIO): P3 {
  const span = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z)
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t - 4 * span * sagRatio * t * (1 - t), z: a.z + (b.z - a.z) * t }
}

/** Supports shifted sideways (horizontal normal of the local direction) by `off` metres. */
export function offsetTrack(sup: readonly P3[], off: number): P3[] {
  return sup.map((p, i) => {
    const a = sup[Math.max(0, i - 1)]; const b = sup[Math.min(sup.length - 1, i + 1)]
    const dx = b.x - a.x; const dz = b.z - a.z; const len = Math.hypot(dx, dz) || 1
    return { x: p.x - (dz / len) * off, y: p.y, z: p.z + (dx / len) * off }
  })
}

/** Ropes of one side of a lift, metres off its middle: one that hauls, or two that carry and one that hauls under them. */
export function ropeOffsets(type: LiftSpec['type']): ReadonlyArray<readonly [number, number]> {
  return type === 'tram' || type === 'tricable' ? [[-0.45, 0], [0.45, 0], [0, -0.42]] : [[0, 0]]
}

/** Every rope of a lift as pairs of points, sag included. */
export function ropeSegments(spec: LiftSpec, sup: readonly P3[], sagRatio = SAG_RATIO, out: number[] = []): number[] {
  if (spec.trackM <= 0) return out
  for (const side of [1, -1]) for (const [dx, dy] of ropeOffsets(spec.type)) {
    const t = offsetTrack(sup, (side * spec.trackM) / 2 + dx)
    for (let i = 1; i < t.length; i++) {
      let a = t[i - 1]
      const n = Math.min(16, Math.max(3, Math.round(Math.hypot(t[i].x - a.x, t[i].z - a.z) / 14)))
      for (let k = 1; k <= n; k++) {
        const b = k === n ? t[i] : sagPoint(t[i - 1], t[i], k / n, sagRatio)
        out.push(a.x, a.y + dy, a.z, b.x, b.y + dy, b.z)
        a = b
      }
    }
  }
  return out
}

/** Where a user's model takes a lift's cable, in scene metres. */
export interface LiftDock {
  x: number; z: number
  /** Cable height; null = nobody said, so it is estimated from the ground. */
  y: number | null
  /** The model has a wheel of its own: the rope stays level this far, to its opening. */
  levelM?: number
}

export interface Lifts3dOptions {
  /** Instance cap multiplier (scene-budget propCapScale: ×0.25 on low-memory phones). */
  capScale?: number
  sagRatio?: number
  /** Ceiling on cabins, chairs and hangers together, before `capScale`. */
  maxVehicles?: number
  /** Ends of lifts whose station is a loaded model: no generic one there. */
  docks?: ReadonlyMap<string, { first?: LiftDock; last?: LiftDock }>
  /** Is this on a run? A tower there has foam round its foot. */
  onRun?: (x: number, z: number) => boolean
  /** Mapped station buildings are drawn by somebody else (the district's buildings). */
  buildingsElsewhere?: boolean
}

export interface BuiltLifts3d {
  group: THREE.Group
  /** Cable support tops per lift id (the cables follow the same supports). */
  supports: Map<string, Support[]>
  /** What each lift does; one that is not in the list is unknown. Null = no source. */
  setRunning(states: ReadonlyMap<string, RideState> | null): void
  /** True while a lift with a state of its own moves. */
  moving(): boolean
  /** What each lift is taken to be. */
  specs: Map<string, LiftSpec>
  /** Boards with the mapped number and name, for ski-signs. */
  signs: SignText[]
  stats: { vehicles: number; pylons: number; stations: number; footprints: number; mouths: number; triangles: number; docked: number }
  dispose(): void
}

const NEAR_FOOTPRINT_M = 45

/** Extruded footprint (scene ring), base at the ring's lowest ground, top at +height. */
function extrude(ring: Array<{ x: number; z: number }>, base: number, height: number): THREE.BufferGeometry | null {
  const pts = ring.slice()
  if (pts.length > 2 && pts[0].x === pts[pts.length - 1].x && pts[0].z === pts[pts.length - 1].z) pts.pop()
  if (pts.length < 3) return null
  // Shape in (x, −z) so the extrusion along +Z maps to +y after the rotation below.
  const shape = new THREE.Shape(pts.map((p) => new THREE.Vector2(p.x, -p.z)))
  const g = new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false })
  g.rotateX(-Math.PI / 2)
  g.translate(0, base, 0)
  return g
}

function insideRing(ring: ReadonlyArray<{ x: number; z: number }>, x: number, z: number): boolean {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i], b = ring[j]
    if ((a.z > z) !== (b.z > z) && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) inside = !inside
  }
  return inside
}

/** Up one cable, round the far wheel, down the other and round the near one. */
export function liftLoop(sup: ReadonlyArray<P3 & { station?: boolean }>, trackM: number, sagRatio = SAG_RATIO): P3[] {
  const half = trackM / 2
  const R = offsetTrack(sup, half), L = offsetTrack(sup, -half)
  const out: P3[] = []
  const along = (t: readonly P3[]): void => {
    for (let i = 1; i < t.length; i++) for (let k = 0; k < 6; k++) out.push(sagPoint(t[i - 1], t[i], k / 6, sagRatio))
    out.push({ ...t[t.length - 1] })
  }
  const turn = (end: P3, prev: P3, from: P3): void => {
    const dx = end.x - prev.x, dz = end.z - prev.z, len = Math.hypot(dx, dz) || 1
    const a0 = Math.atan2(from.z - end.z, from.x - end.x)
    // Round the outside of the wheel: through the point furthest along the line.
    const out0 = Math.atan2(dz / len, dx / len)
    const sweep = Math.sin(out0 - a0) >= 0 ? Math.PI : -Math.PI
    for (let k = 1; k < 6; k++) { const a = a0 + (sweep * k) / 6; out.push({ x: end.x + Math.cos(a) * half, y: end.y, z: end.z + Math.sin(a) * half }) }
  }
  along(R)
  turn(sup[sup.length - 1], sup[sup.length - 2], R[R.length - 1])
  along([...L].reverse())
  turn(sup[0], sup[1], L[0])
  return out
}

/** Where a line leaves a mapped building: on the wall, facing out along the line. */
export function wallCrossing(ring: ReadonlyArray<{ x: number; z: number }>, from: P3, to: P3): { t: number; x: number; z: number; heading: number } | null {
  const dx = to.x - from.x, dz = to.z - from.z, len = Math.hypot(dx, dz) || 1
  let best: { t: number; x: number; z: number; heading: number } | null = null
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[j], ex = ring[i].x - a.x, ez = ring[i].z - a.z, det = dx * ez - dz * ex
    if (Math.abs(det) < 1e-9) continue
    const t = ((a.x - from.x) * ez - (a.z - from.z) * ex) / det, u = ((a.x - from.x) * dz - (a.z - from.z) * dx) / det
    if (t < 0 || t > 1 || u < 0 || u > 1 || (best && t < best.t)) continue
    // Square to the wall, unless the line leaves at a slant no wall would be opened for.
    const wl = Math.hypot(ex, ez) || 1, side = Math.sign((dx * ez - dz * ex)) || 1, nx = (side * ez) / wl, nz = (-side * ex) / wl
    const straight = (nx * dx + nz * dz) / len > 0.6
    best = { t, x: from.x + dx * t, z: from.z + dz * t, heading: straight ? Math.atan2(nx, nz) : Math.atan2(dx, dz) }
  }
  return best
}

function hashOf(id: string): number {
  let h = 2166136261
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619)
  return h >>> 0
}

const X_AXIS = new THREE.Vector3(1, 0, 0), Y_AXIS = new THREE.Vector3(0, 1, 0)

export function buildLifts3d(lifts: readonly SkiLift[], stations: readonly SkiStation[], proj: Lifts3dProjection, options: Lifts3dOptions = {}): BuiltLifts3d {
  return runToEnd(buildLifts3dSteps(lifts, stations, proj, options))
}

/** The same in slices: a big resort has sixty lifts and a hundred stations. */
export function* buildLifts3dSteps(lifts: readonly SkiLift[], stations: readonly SkiStation[], proj: Lifts3dProjection, options: Lifts3dOptions = {}): Steps<BuiltLifts3d> {
  const capScale = options.capScale ?? 1
  const sagRatio = options.sagRatio ?? SAG_RATIO
  const group = new THREE.Group()
  group.name = 'ski-lifts-3d'
  group.userData.estimated = 'tower heights, cable sag, station shapes and colours are estimates; the plan is OpenStreetMap'
  const geometries: THREE.BufferGeometry[] = []
  const materials: THREE.Material[] = []
  const supports = new Map<string, Support[]>()
  const specs = new Map<string, LiftSpec>()

  const mat = (extra: THREE.MeshLambertMaterialParameters) => {
    const m = new THREE.MeshLambertMaterial(extra); materials.push(m); return m
  }
  const mParts = mat({ vertexColors: true })
  attachSnowCap(mParts)

  // Vehicle budget: shrink density evenly when the resort would exceed the cap.
  const vehicleCap = Math.max(50, Math.floor((options.maxVehicles ?? MAX_VEHICLES) * capScale))
  const pylonCap = Math.max(50, Math.floor(MAX_PYLONS * capScale))
  let docked = 0
  const stationRings = stations.filter((s) => s.footprint).map((s) => ({ s, ring: s.footprint!.map(([lon, lat]) => proj.project(lon, lat)) }))
  const lay = (lift: SkiLift) => {
    const spec = liftSpec(lift)
    specs.set(lift.id, spec)
    const tops = liftSupportTops(lift, proj, spec)
    const dock = options.docks?.get(lift.id)
    for (const [d, i] of [[dock?.first, 0], [dock?.last, tops.length - 1]] as const) {
      if (!d || !tops[i]) continue
      const base = ground(proj, d.x, d.z)
      tops[i] = { x: d.x, z: d.z, base, y: d.y ?? base + spec.stationM, station: true }
      docked++
    }
    // In a mapped hall the wheel turns just behind the opening. At the mapped end of the line
    // the rope ran the length of the building, through its roof on a slope and past its wall
    // where the hall is narrower than the lift.
    if (spec.trackM > 0) for (const [i, j, held] of [[0, 1, dock?.first], [tops.length - 1, tops.length - 2, dock?.last]] as const) {
      const s = tops[i], to = tops[j], hall = s && to && !held && stationRings.find(({ ring }) => insideRing(ring, s.x, s.z))
      const wall = hall && wallCrossing(hall.ring, s, to), far = wall ? Math.hypot(wall.x - s.x, wall.z - s.z) : 0, back = spec.trackM / 2 + 1.4
      if (!wall || far <= back) continue
      const x = wall.x + ((s.x - wall.x) * back) / far, z = wall.z + ((s.z - wall.z) * back) / far
      if (!insideRing(hall.ring, x, z)) continue
      const base = ground(proj, wall.x, wall.z)
      tops[i] = { ...s, x, z, base, y: base + spec.stationM }
    }
    const ahead = stationPlan(spec).ahead
    const out = spec.type === 'carpet' || spec.type === 'rope' ? tops : withExits(tops, proj, (i, to) => {
      const held = i === 0 ? dock?.first : i === tops.length - 1 ? dock?.last : undefined
      if (held) return held.levelM ?? 0
      const hall = stationRings.find(({ ring }) => insideRing(ring, tops[i].x, tops[i].z))
      const wall = hall && wallCrossing(hall.ring, tops[i], to)
      return wall ? Math.hypot(wall.x - tops[i].x, wall.z - tops[i].z) + 1.4 : ahead
    }, (i) => !!(i === 0 ? dock?.first?.levelM : i === tops.length - 1 ? dock?.last?.levelM : 0))
    const sup = solveCable(spec.type === 'carpet' ? out : towersOverRidges(out, spec, proj, sagRatio), spec, proj, sagRatio)
    supports.set(lift.id, sup)
    let len = 0
    for (let i = 1; i < sup.length; i++) len += Math.hypot(sup[i].x - sup[i - 1].x, sup[i].z - sup[i - 1].z)
    return { lift, sup, spec, dock, len, wanted: spec.spacingM > 0 ? (2 * len * spec.group) / spec.spacingM : spec.spacingM < 0 ? 2 : 0 }
  }
  const plans: Array<ReturnType<typeof lay>> = []
  for (const lift of lifts) { plans.push(lay(lift)); if (plans.length % 8 === 0) yield }
  const wanted = plans.reduce((n, p) => n + p.wanted, 0)
  const density = wanted > vehicleCap ? vehicleCap / wanted : 1

  const loops: LiftLoop[] = [], loopOf: string[] = []
  /** Vehicles by shape: one pair of draw calls each. */
  const fleet = new Map<string, { near: () => Part[]; far: () => Part[]; tow: boolean; bubble: number; rides: Ride[] }>()
  const board = (key: string, near: () => Part[], far: () => Part[], more: { tow?: boolean; bubble?: number } = {}): Ride[] => {
    let f = fleet.get(key)
    if (!f) fleet.set(key, f = { near, far, tow: more.tow ?? false, bubble: more.bubble ?? 0, rides: [] })
    return f.rides
  }
  const shafts: Record<LiftSpec['tower'], THREE.Matrix4[]> = { tube: [], lattice: [], post: [] }
  const feet: THREE.Matrix4[] = [], pads: THREE.Matrix4[] = []
  const heads = new Map<string, { spec: LiftSpec; list: THREE.Matrix4[] }>()
  const solids: Array<{ key: string; parts: () => Part[]; at: THREE.Matrix4 }> = []
  const shapeOf = (spec: LiftSpec): string => `${spec.type}:${spec.trackM.toFixed(2)}:${spec.seats}:${spec.stationM}`
  const signs: SignText[] = []
  const belts: number[] = [], galleries: number[] = [], hoops: number[] = []
  const usedFootprints = new Set<string>()
  let footprints = 0, pylons = 0, ends = 0, mouths = 0
  const q = new THREE.Quaternion(), tilt = new THREE.Quaternion()
  const at = (x: number, y: number, z: number, heading: number, pitch = 0, sx = 1, sy = 1, sz = 1) =>
    new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q.setFromAxisAngle(Y_AXIS, heading).multiply(tilt.setFromAxisAngle(X_AXIS, -pitch)).clone(), new THREE.Vector3(sx, sy, sz))


  let done = 0
  for (const { lift, sup, spec, dock, len } of plans) {
    if (++done % 6 === 0) yield
    if (sup.length < 2) continue
    if (spec.type === 'carpet') { carpet(sup, spec, proj, belts, galleries, hoops); continue }

    for (let i = 0; i < sup.length; i++) {
      const s = sup[i]
      if (s.station || s.exit || pylons >= pylonCap) continue
      pylons++
      const a = sup[Math.max(0, i - 1)]; const b = sup[Math.min(sup.length - 1, i + 1)]
      const run = Math.hypot(b.x - a.x, b.z - a.z), heading = Math.atan2(b.x - a.x, b.z - a.z)
      // Its foot goes a metre into the ground: a slope never shows under it.
      const top = s.y + (spec.tower === 'lattice' ? -1 : spec.tower === 'post' ? spec.type === 'rope' ? 0.12 : 0.42 : 0.9)
      const h = Math.max(1, top - s.base) + 1
      const r = spec.towerRadiusM * (spec.tower === 'lattice' ? Math.min(1.45, Math.max(0.5, h / 34)) : h > 24 ? 1 + (h - 24) / 40 : 1)
      shafts[spec.tower].push(at(s.x, s.base - 1, s.z, heading, 0, r, h, r))
      if (spec.tower === 'tube') {
        feet.push(at(s.x, s.base, s.z, heading, 0, r, 1, r))
        if (options.onRun?.(s.x, s.z)) pads.push(at(s.x, s.base, s.z, heading, 0, r, 1, r))
      }
      else if (spec.tower === 'lattice') for (const cx of [-1, 1]) for (const cz of [-1, 1]) {
        feet.push(at(s.x + r * (cx * Math.cos(heading) + cz * Math.sin(heading)), s.base, s.z + r * (cz * Math.cos(heading) - cx * Math.sin(heading)), heading, 0, 0.42, 1, 0.42))
      }
      // Wider ropes and narrower ones share a head when half a metre apart.
      const key = `${spec.type}:${Math.round(spec.trackM * 2)}`
      const head = heads.get(key) ?? { spec, list: [] }
      heads.set(key, head)
      head.list.push(at(s.x, s.y, s.z, heading, Math.atan2(b.y - a.y, run || 1)))
    }

    const title = [lift.ref, lift.name].filter((t, i, l) => t && l.indexOf(t) === i && !(i === 0 && lift.name?.includes(t))).join(' · ')
    // Stations: a loaded model, a mapped building, or a generic one turned to the line.
    const climbs = sup[sup.length - 1].base >= sup[0].base - 8
    sup.forEach((s, i) => {
      if (!s.station) return
      const first = i === 0, last = i === sup.length - 1
      if ((first && dock?.first) || (last && dock?.last)) return
      const hit = stationRings.find(({ ring }) => insideRing(ring, s.x, s.z) || (!options.buildingsElsewhere && ring.some((p) => Math.hypot(p.x - s.x, p.z - s.z) < NEAR_FOOTPRINT_M)))
      const out = [sup[i - 1], sup[i + 1]].filter((n): n is Support => !!n)
      if (hit) {
        // The building is the station: it only wants an opening where the line goes through its wall.
        for (const next of out) {
          const wall = wallCrossing(hit.ring, s, next)
          if (!wall || !insideRing(hit.ring, s.x, s.z)) continue
          mouths++
          const frame = at(wall.x, sagPoint(s, next, wall.t, sagRatio).y, wall.z, wall.heading)
          solids.push({ key: `mouth:${shapeOf(spec)}`, parts: () => mouthParts(spec), at: frame })
          if (title) signs.push({ text: title, h: 0.7, at: frame.clone().multiply(new THREE.Matrix4().makeTranslation(0, 1.85, 0.12)) })
        }
        if (options.buildingsElsewhere || usedFootprints.has(hit.s.id)) return
        usedFootprints.add(hit.s.id)
        const base = Math.min(...hit.ring.map((p) => ground(proj, p.x, p.z)))
        const g = extrude(hit.ring, base - 1, (hit.s.heightM ?? spec.stationM + 3.4) + 1)
        if (g) { footprints++; solids.push({ key: hit.s.id, parts: () => [{ g, color: LIFT_COLORS.shell }], at: new THREE.Matrix4() }) }
        return
      }
      const end: StationEnd = !first && !last ? 'mid' : first === climbs ? 'load' : 'unload'
      // One nose per direction the line leaves in: two at an intermediate station.
      for (const next of out) {
        ends++
        const frame = at(s.x, s.base, s.z, Math.atan2(next.x - s.x, next.z - s.z))
        solids.push({ key: `${end}:${shapeOf(spec)}`, parts: () => stationParts(spec, end), at: frame })
        const board = end === 'load' && title ? signPlace(spec) : null
        if (board) signs.push({ text: title, h: board.h, at: frame.clone().multiply(new THREE.Matrix4().makeRotationY(Math.PI).setPosition(0, board.y, board.z)) })
      }
    })

    if (spec.spacingM === 0 || spec.trackM <= 0) continue
    const up = climbs ? sup : [...sup].reverse()
    const tint = LIFT_TINTS[hashOf(lift.id) % LIFT_TINTS.length]
    if (spec.spacingM < 0) {
      const plan = stationPlan(spec), size = cabinSize(spec)
      loopOf.push(lift.id)
      const loop = loops.push({ points: shuttlePath(up, spec.trackM, sagRatio), speedMps: spec.speedMps, shuttleDockM: Math.max(1.5, plan.ahead - size.d / 2 - 1) }) - 1
      const rides = board(`${spec.type}-${Math.round(size.d * 2)}`, () => cabinParts(size, spec.type, true), () => cabinParts(size, spec.type, false))
      for (const phase of [0, 0.5]) rides.push({ loop, phase, tint })
      continue
    }
    const points = liftLoop(up, spec.trackM, sagRatio)
    const creeps = spec.type !== 'chair-fixed' && spec.tower !== 'post' && spec.spacingM > 0
    const long = spec.type === 'chair' ? 1.5 : cabinSize(spec).d
    // Never slower than leaves room between two vehicles.
    const slow = creeps ? Math.max(1, Math.min(spec.type === 'chair' ? 4.5 : 9, (spec.spacingM / spec.group) / (long + 0.8))) : 1
    const slowAt = slow > 1.2 ? stationCreep(up, spec, slow) : undefined
    loopOf.push(lift.id)
    const loop = loops.push({ points, speedMps: spec.speedMps, slowAt }) - 1
    const extra = slowAt ? 2 * (slow - 1) * (stationPlan(spec).ahead * 1.6 + (Math.PI * spec.trackM) / 2) : 0
    const groups = Math.max(1, Math.floor((2 * len / spec.spacingM) * density + (density === 1 ? extra / spec.spacingM : 0)))
    const cabins = (seats: number): Ride[] => {
      const size = cabinSize({ type: spec.type, seats })
      return board(`cabin-${spec.type === 'tricable' ? 'big' : 'one'}-${Math.round(size.d * 5)}`, () => cabinParts(size, spec.type, true), () => cabinParts(size, spec.type, false))
    }
    const chairs = (seats: number): Ride[] => board(`chair-${seats}-${spec.bubble ? 1 : 0}-${spec.type === 'chair-fixed' ? 0 : 1}`,
      () => chairParts(seats, true, spec.type !== 'chair-fixed'), () => chairParts(seats, false, true), { bubble: spec.bubble ? seats : 0 })
    for (let i = 0; i < groups; i++) for (let k = 0; k < spec.group; k++) {
      const phase = (i + 0.5) / groups + (k * (long + 5)) / Math.max(1, 2 * len)
      // On a line of both, every fourth is a cabin.
      const list = spec.type === 'chair' || spec.type === 'chair-fixed' ? chairs(spec.seats)
        : spec.type === 'mixed' ? (i % 4 === 0 ? cabins(8) : chairs(Math.min(8, spec.seats)))
          : spec.type === 'tbar' || spec.type === 'jbar' || spec.type === 'platter' || spec.type === 'rope'
            ? board(spec.type, () => towParts(spec.type as 'tbar', Math.max(0.2, spec.stationM + 0.6)), () => towParts(spec.type as 'tbar', Math.max(0.2, spec.stationM + 0.6)), { tow: spec.type !== 'rope' })
            : cabins(spec.seats)
      list.push({ loop, phase, tint })
    }
  }

  yield
  let triangles = 0
  const trisOf = (g: THREE.BufferGeometry) => (g.index ? g.index.count : g.getAttribute('position').count) / 3
  const keep = (parts: readonly Part[]): THREE.BufferGeometry => { const g = fuse(parts); geometries.push(g); return g }
  const towers = (near: Part[], far: Part[], list: THREE.Matrix4[], name: string): void => {
    if (!list.length) return
    const a = keep(near), b = keep(far)
    // Near ones are a dozen at a time: what a frame draws is mostly the far shape.
    triangles += trisOf(b) * list.length + (trisOf(a) - trisOf(b)) * Math.min(12, list.length)
    group.add(...nearFarInstances(a, b, mParts, list, NEAR_TOWER_M, name))
  }
  for (const style of ['tube', 'lattice', 'post'] as const) towers(shaftParts(style, true), shaftParts(style, false), shafts[style], `ski-pylons-${style}`)
  for (const [key, { spec, list }] of heads) towers(headParts(spec, true), headParts(spec, false), list, `ski-pylon-heads-${key}`)
  if (pads.length) {
    const g = keep(padParts()), im = new THREE.InstancedMesh(g, mParts, pads.length)
    pads.forEach((m, i) => im.setMatrixAt(i, m))
    im.computeBoundingSphere(); im.name = 'ski-pylon-pads'; triangles += trisOf(g) * pads.length
    group.add(im)
  }
  if (feet.length) {
    const g = keep(footParts()), im = new THREE.InstancedMesh(g, mParts, feet.length)
    feet.forEach((m, i) => im.setMatrixAt(i, m))
    im.computeBoundingSphere(); im.name = 'ski-pylon-feet'; triangles += trisOf(g) * feet.length
    group.add(im)
  }

  yield
  const motion = createLiftMotion(loops)
  const mRide = mat({ vertexColors: true })
  mRide.defines = { LIFT_TINT: '' }
  const mTow = mat({ vertexColors: true })
  mTow.defines = { LIFT_TOW: '' }
  const mBubble = mat({ color: HOOD, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false })
  let vehicles = 0
  for (const [key, f] of fleet) {
    yield
    vehicles += f.rides.length
    const near = keep(f.near()), far = keep(f.far())
    triangles += trisOf(far) * f.rides.length + (trisOf(near) - trisOf(far)) * Math.min(20, f.rides.length)
    const m = f.tow || !near.getAttribute('aBody') ? mTow : mRide
    if (m === mTow && !f.tow) group.add(motion.vehicles(near, plainRide(), f.rides, `ski-${key}`))
    else if (f.tow) group.add(motion.vehicles(near, mTow, f.rides, `ski-${key}`))
    else group.add(...motion.nearFar(near, far, m, f.rides, NEAR_VEHICLE_M, `ski-${key}`))
    if (f.bubble) {
      const hood = bubbleGeometry(f.bubble)
      geometries.push(hood)
      triangles += trisOf(hood) * f.rides.length
      group.add(motion.vehicles(hood, mBubble, f.rides, `ski-bubble-${key}`))
    }
  }
  function plainRide(): THREE.MeshLambertMaterial { return mat({ vertexColors: true }) }

  if (solids.length) {
    // One mesh for every station: each is different enough that instances would be a call apiece.
    // Two lifts of a kind have the same station: it is put together once and moved.
    const fused: THREE.BufferGeometry[] = [], molds = new Map<string, THREE.BufferGeometry>()
    for (const { key, parts, at: m } of solids) {
      let mold = molds.get(key)
      if (!mold) { molds.set(key, mold = fuse(parts())); yield }
      fused.push(moved(mold, m))
      if (fused.length % 16 === 0) yield
    }
    for (const g of molds.values()) g.dispose()
    const g = joinFused(fused)
    geometries.push(g)
    triangles += trisOf(g)
    const mesh = new THREE.Mesh(g, mParts); mesh.name = 'ski-stations'; group.add(mesh)
  }
  const strip = (positions: number[], material: THREE.Material, name: string): void => {
    if (!positions.length) return
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    g.computeVertexNormals()
    geometries.push(g)
    triangles += positions.length / 9
    const mesh = new THREE.Mesh(g, material)
    mesh.name = name; group.add(mesh)
  }
  if (belts.length) strip(belts, mat({ color: LIFT_COLORS.steel, side: THREE.DoubleSide }), 'ski-magic-carpets')
  if (hoops.length) strip(hoops, mat({ color: LIFT_COLORS.shell, side: THREE.DoubleSide }), 'ski-carpet-frames')
  if (galleries.length) {
    strip(galleries, mat({ color: LIFT_COLORS.sky, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false }), 'ski-galleries')
  }

  let disposed = false
  return {
    group,
    supports,
    specs,
    signs,
    setRunning(states) { motion.setRunning(states && loopOf.map((id) => states.get(id) ?? 'unknown')) },
    moving: () => motion.moving(),
    stats: { vehicles, pylons, triangles: Math.round(triangles), docked, stations: ends + mouths + footprints, footprints, mouths },
    dispose() {
      if (disposed) return
      disposed = true
      group.removeFromParent()
      for (const c of group.children) if ((c as THREE.InstancedMesh).isInstancedMesh) (c as THREE.InstancedMesh).dispose()
      motion.dispose()
      for (const g of geometries) g.dispose()
      for (const m of materials) m.dispose()
      group.clear()
    },
  }
}

/** Up one track, then down the other: the two halves a pair of cabins goes to and fro on. */
export function shuttlePath(sup: readonly P3[], trackM: number, sagRatio = SAG_RATIO): P3[] {
  const one = (t: readonly P3[]): P3[] => {
    const out: P3[] = []
    for (let i = 1; i < t.length; i++) for (let k = 0; k < 10; k++) out.push(sagPoint(t[i - 1], t[i], k / 10, sagRatio))
    out.push({ ...t[t.length - 1] })
    return out
  }
  return [...one(offsetTrack(sup, trackM / 2)), ...one(offsetTrack(sup, -trackM / 2)).reverse()]
}

/** How much slower a loop is travelled in its two stations, easing in and out under the hood. */
function stationCreep(sup: readonly P3[], spec: LiftSpec, slow: number): (d: number, lengthM: number) => number {
  const turn = (Math.PI * spec.trackM) / 2, reach = stationPlan(spec).ahead
  return (d, total) => {
    // The loop starts at the bottom, turns once at half its length and once at its end.
    const far = (total - turn * 2) / 2 + turn / 2, near = total - turn / 2
    const off = Math.min(Math.abs(d - far), Math.abs(d - near), Math.abs(d + total - near)) - turn / 2
    const x = Math.min(1, Math.max(0, (reach * 1.1 - off) / (reach * 0.6)))
    return 1 + (slow - 1) * x * x * (3 - 2 * x)
  }
}

/** A belt a few centimetres proud of the snow, its kerbs, and the gallery over it when it has one. */
function carpet(sup: readonly P3[], spec: LiftSpec, proj: Lifts3dProjection, belts: number[], galleries: number[], hoops: number[]): void {
  const pts: P3[] = []
  for (let i = 1; i < sup.length; i++) {
    const a = sup[i - 1]; const b = sup[i]
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 3))
    for (let k = i === 1 ? 0 : 1; k <= n; k++) {
      const x = a.x + (b.x - a.x) * (k / n); const z = a.z + (b.z - a.z) * (k / n)
      pts.push({ x, y: ground(proj, x, z) + 0.35, z })
    }
  }
  const edge = (off: number, dy: number) => offsetTrack(pts, off).map((p) => ({ ...p, y: p.y + dy }))
  const sheet = (to: number[], L: P3[], R: P3[], from = 1, until = pts.length): void => {
    for (let i = from; i < until; i++) {
      to.push(L[i - 1].x, L[i - 1].y, L[i - 1].z, R[i - 1].x, R[i - 1].y, R[i - 1].z, L[i].x, L[i].y, L[i].z)
      to.push(R[i - 1].x, R[i - 1].y, R[i - 1].z, R[i].x, R[i].y, R[i].z, L[i].x, L[i].y, L[i].z)
    }
  }
  // The belt, and the low kerb each side that carries its rollers.
  sheet(belts, edge(0.36, 0), edge(-0.36, 0))
  for (const [L, R] of [[edge(0.62, 0.09), edge(0.36, 0.09)], [edge(-0.36, 0.09), edge(-0.62, 0.09)], [edge(0.62, -0.7), edge(0.62, 0.09)], [edge(-0.62, 0.09), edge(-0.62, -0.7)]]) sheet(hoops, L, R)
  if (!spec.covered) return
  const arch = Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * Math.PI; return edge(Math.cos(a) * 1.35, 0.1 + Math.pow(Math.sin(a), 0.8) * 2.35) })
  for (let j = 1; j < arch.length; j++) sheet(galleries, arch[j - 1], arch[j])
  // A hoop every third metre, two hands wide.
  for (let i = 0; i < pts.length; i++) {
    const n = i + 1 < pts.length ? i + 1 : i - 1, a = pts[i], b = pts[n], len = Math.hypot(b.x - a.x, b.z - a.z) || 1, ux = ((b.x - a.x) / len) * 0.07, uz = ((b.z - a.z) / len) * 0.07
    for (let j = 1; j < arch.length; j++) {
      const p = arch[j - 1][i], r = arch[j][i], y = 0.02
      hoops.push(p.x - ux, p.y + y, p.z - uz, p.x + ux, p.y + y, p.z + uz, r.x - ux, r.y + y, r.z - uz, p.x + ux, p.y + y, p.z + uz, r.x + ux, r.y + y, r.z + uz, r.x - ux, r.y + y, r.z - uz)
    }
  }
}

/** Lon/lat of the two ends of a lift (bottom, top). */
export function liftEnds(line: readonly LonLat[]): [LonLat, LonLat] | null {
  return line.length >= 2 ? [line[0], line[line.length - 1]] : null
}
