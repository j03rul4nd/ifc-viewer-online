// ─── ski-lifts3d ──────────────────────────────────────────────────────────────
// Lifts as low-poly 3D objects on the terrain, by lift type:
//
//   • gondola / cable car / funitel — cabins hanging from the cable, spaced from
//     the mapped capacity and occupancy (or a fixed ~60 m), tall tubular pylons
//   • chair lift — chairs sized by occupancy, with a hood when `bubble=yes`
//   • drag lift / platter / T-bar / J-bar / rope tow — hangers with a disc or a bar
//   • magic carpet — a flat belt on the ground
//   • tubular pylons with a crossarm at the mapped pylon vertices (evenly spaced
//     when the way carries none), and station buildings at both ends: the OSM
//     footprint when one is mapped next to the end, else a box sized by type.
//
// Everything repeated is one InstancedMesh per part (a few draw calls for the
// whole resort), capped by `capScale` (×0.25 on low-memory phones). Colours are
// neutral greys with one accent. The real cabin and chair colours of each
// Grandvalira lift are NOT verified (no source fetched), so no livery is copied:
// the red accent is a generic choice, not the resort's.
//
// Pure geometry helpers (supports, spacing, sampling) are exported and tested;
// buildLifts3d needs a projection with a terrain sampler and returns a group
// with one dispose().
//
// Scene convention (repo-wide): x = east, y = up, z = −north, metres.

import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type { LonLat, SkiLift, SkiStation } from './ski-data'

export interface Lifts3dProjection {
  project(lon: number, lat: number): { x: number; z: number }
  groundAt(x: number, z: number): number | null
}

export type P3 = { x: number; y: number; z: number }

/** How a lift type is drawn. */
export type LiftFamily = 'gondola' | 'chair' | 'drag' | 'rope' | 'carpet'

export function liftFamily(kind: string): LiftFamily {
  switch (kind) {
    case 'gondola': case 'cable_car': case 'mixed_lift': case 'funitel': case 'funicular': return 'gondola'
    case 'chair_lift': return 'chair'
    case 'magic_carpet': return 'carpet'
    case 'rope_tow': return 'rope'
    default: return 'drag'
  }
}

interface FamilySpec {
  /** Cable height above the ground at a pylon / at a station, metres. */
  pylonM: number
  stationM: number
  /** Distance between the up and the down cable, metres. */
  trackM: number
  /** Pylon spacing when the way maps none, metres. */
  pylonEveryM: number
  /** Default line speed, m/s, and vehicle spacing when capacity is unknown, metres. */
  speedMps: number
  spacingM: number
  /** Generic station box: along × across × height, metres. */
  station: [number, number, number]
  pylonRadiusM: number
}

export const FAMILY: Record<LiftFamily, FamilySpec> = {
  gondola: { pylonM: 22, stationM: 9, trackM: 6.5, pylonEveryM: 280, speedMps: 6, spacingM: 60, station: [34, 16, 11], pylonRadiusM: 0.75 },
  chair: { pylonM: 12, stationM: 6, trackM: 5.2, pylonEveryM: 130, speedMps: 5, spacingM: 30, station: [20, 11, 7], pylonRadiusM: 0.45 },
  drag: { pylonM: 8, stationM: 4.5, trackM: 3, pylonEveryM: 90, speedMps: 3, spacingM: 14, station: [5, 4, 3.5], pylonRadiusM: 0.25 },
  rope: { pylonM: 1.6, stationM: 1.4, trackM: 1.2, pylonEveryM: 40, speedMps: 2, spacingM: 0, station: [2.5, 2, 2.2], pylonRadiusM: 0.1 },
  carpet: { pylonM: 0, stationM: 0, trackM: 0, pylonEveryM: 0, speedMps: 0, spacingM: 0, station: [0, 0, 0], pylonRadiusM: 0 },
}

/** Mid-span sag as a fraction of the span. */
export const SAG_RATIO = 0.025

/** Instance ceilings on a desktop; scaled by `capScale`. */
export const MAX_VEHICLES = 6000
export const MAX_PYLONS = 2500

export const LIFT_GREYS = { pylon: '#8c9196', steel: '#5b6066', station: '#a9aeb3', roof: '#6f757b', seat: '#3c4146', belt: '#2f3236' } as const // theme-allow-color: 3D scene material
/** The one accent: gondola cabin bodies. Generic, not the resort's verified livery. */
export const CABIN_ACCENT = '#b8312f' // theme-allow-color: 3D scene material
const GLASS = '#5f7d92' // theme-allow-color: 3D scene material
/** Tinted cabin windows (opaque: no sorting, reads as dark glass). */
const CABIN_GLASS = '#3d5262' // theme-allow-color: 3D scene material

function ground(proj: Lifts3dProjection, x: number, z: number): number {
  const g = proj.groundAt(x, z)
  return g !== null && Number.isFinite(g) ? g : 0
}

/**
 * Vehicle spacing along one cable, metres: line speed × (seconds between
 * vehicles) = speed × 3600 × occupancy / capacity. Falls back to the family's
 * fixed spacing, clamped to something a viewer reads as plausible.
 */
export function vehicleSpacingM(lift: Pick<SkiLift, 'kind' | 'capacity' | 'occupancy'>): number {
  const f = FAMILY[liftFamily(lift.kind)]
  if (!f.spacingM) return 0
  const cap = lift.capacity ?? null; const occ = lift.occupancy ?? null
  const fromCap = cap && occ && cap > 0 && occ > 0 ? (f.speedMps * 3600 * occ) / cap : null
  const s = fromCap ?? f.spacingM
  const [lo, hi] = liftFamily(lift.kind) === 'gondola' ? [25, 160] : liftFamily(lift.kind) === 'chair' ? [10, 60] : [8, 30]
  return Math.min(hi, Math.max(lo, s))
}

/**
 * The cable supports of a lift in the scene: both stations and the pylons.
 * Mapped pylon vertices are used as they are; when the way maps none, every
 * inner vertex is a pylon (old snapshots) and long spans get evenly spaced
 * ones so a cable never floats over a ridge.
 */
export function liftSupportTops(lift: Pick<SkiLift, 'kind' | 'line' | 'pylons'>, proj: Lifts3dProjection): Array<P3 & { base: number; station: boolean }> {
  const f = FAMILY[liftFamily(lift.kind)]
  const flat = lift.line.map(([lon, lat]) => proj.project(lon, lat))
  if (flat.length < 2) return []
  const mapped = lift.pylons && lift.pylons.length ? new Set(lift.pylons) : null
  const keep = flat.map((_, i) => i === 0 || i === flat.length - 1 || !mapped || mapped.has(i))
  const pts: Array<{ x: number; z: number; station: boolean }> = []
  for (let i = 0; i < flat.length; i++) {
    if (!keep[i]) continue
    const p = flat[i]
    const prev = pts[pts.length - 1]
    if (prev && !mapped && f.pylonEveryM > 0) {
      // Even pylons on long unmapped spans.
      const d = Math.hypot(p.x - prev.x, p.z - prev.z)
      const n = Math.floor(d / f.pylonEveryM)
      for (let k = 1; k <= n; k++) {
        const t = k / (n + 1)
        pts.push({ x: prev.x + (p.x - prev.x) * t, z: prev.z + (p.z - prev.z) * t, station: false })
      }
    }
    pts.push({ x: p.x, z: p.z, station: i === 0 || i === flat.length - 1 })
  }
  return pts.map((p) => {
    const base = ground(proj, p.x, p.z)
    return { x: p.x, y: base + (p.station ? f.stationM : f.pylonM), z: p.z, base, station: p.station }
  })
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

/** Points every `spacing` metres along a track (horizontal distance), starting half a spacing in. */
export function samplesAlong(track: readonly P3[], spacing: number, sagRatio = SAG_RATIO): Array<P3 & { heading: number }> {
  const out: Array<P3 & { heading: number }> = []
  if (track.length < 2 || spacing <= 0) return out
  let next = spacing / 2
  let walked = 0
  for (let i = 1; i < track.length; i++) {
    const a = track[i - 1]; const b = track[i]
    const d = Math.hypot(b.x - a.x, b.z - a.z)
    const heading = Math.atan2(b.x - a.x, b.z - a.z)
    while (next <= walked + d && d > 0) {
      const t = (next - walked) / d
      // Keep vehicles out of the stations (first/last 6 m).
      const total = walked + d
      if (!(i === track.length - 1 && total - next < 6)) out.push({ ...sagPoint(a, b, t, sagRatio), heading })
      next += spacing
    }
    walked += d
  }
  return out
}

// ── Low-poly parts ────────────────────────────────────────────────────────────

/** Non-indexed position + normal merge (all inputs from three's primitives). */
function merge(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const flat = parts.map((g) => (g.index ? g.toNonIndexed() : g))
  const n = flat.reduce((k, g) => k + g.getAttribute('position').count, 0)
  const pos = new Float32Array(n * 3); const nor = new Float32Array(n * 3)
  let off = 0
  for (const g of flat) {
    g.computeVertexNormals()
    pos.set(g.getAttribute('position').array as Float32Array, off * 3)
    nor.set(g.getAttribute('normal').array as Float32Array, off * 3)
    off += g.getAttribute('position').count
  }
  for (const g of parts) g.dispose()
  for (const g of flat) g.dispose()
  const out = new THREE.BufferGeometry()
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3))
  return out
}

const box = (w: number, h: number, d: number, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z)
const rod = (r: number, h: number, x = 0, yTop = 0, z = 0, seg = 5) => new THREE.CylinderGeometry(r, r, h, seg).translate(x, yTop - h / 2, z)

/** Rounded (bevelled) box centred at (x, y, z); low segment counts keep it cheap. */
const rbox = (w: number, h: number, d: number, r: number, x = 0, y = 0, z = 0, seg = 1) =>
  new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2 - 0.01, h / 2 - 0.01, d / 2 - 0.01)).translate(x, y, z)
/** Rod from a to b (local frame). */
function strut(r: number, a: [number, number, number], b: [number, number, number], seg = 3): THREE.BufferGeometry {
  const va = new THREE.Vector3(...a); const vb = new THREE.Vector3(...b)
  const len = va.distanceTo(vb)
  const g = new THREE.CylinderGeometry(r, r, len, seg, 1, true)
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.clone().sub(va).normalize()))
  return g.translate((va.x + vb.x) / 2, (va.y + vb.y) / 2, (va.z + vb.z) / 2)
}

/** Gondola cabin outer size (8–10 seats): across × height × along, metres. */
export const CABIN_SIZE_M = { w: 1.95, h: 2.3, d: 2.25 } as const

/**
 * Local frame of a vehicle: origin at the cable grip, +z along the line,
 * hanging in −y. A rounded 8–10 seat cabin: body-colour lower shell and roof
 * cap around a dark wrap-around window band, a grip on the cable and a hanger
 * arm down to a roof mount (so nothing floats).
 */
export function cabinGeometry(): { body: THREE.BufferGeometry; glass: THREE.BufferGeometry; steel: THREE.BufferGeometry } {
  const { w, d } = CABIN_SIZE_M
  const roofTop = -1.5
  return {
    steel: merge([
      box(0.32, 0.34, 0.7, 0, 0, 0), // grip clamped on the cable
      strut(0.065, [0, -0.15, 0], [0, -0.75, 0.12], 4),
      strut(0.065, [0, -0.75, 0.12], [0, roofTop - 0.02, 0], 4), // hanger arm, slight dog-leg
      box(0.6, 0.08, 0.6, 0, roofTop - 0.02, 0), // roof mount plate
      box(w - 0.4, 0.08, d - 0.4, 0, roofTop - 2.3 - 0.03, 0), // floor skirt
    ]),
    body: merge([
      rbox(w - 0.16, 0.28, d - 0.16, 0.12, 0, roofTop - 0.14, 0), // roof cap
      rbox(w, 0.95, d, 0.22, 0, roofTop - 2.3 + 0.475, 0), // lower shell
      // Corner pillars between the windows.
      ...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => box(0.13, 1.14, 0.13, sx * (w / 2 - 0.1), roofTop - 0.81, sz * (d / 2 - 0.1)))),
    ]),
    glass: rbox(w - 0.06, 1.14, d - 0.06, 0.2, 0, roofTop - 0.81, 0),
  }
}

/** Chair: grip, hanger, seat cushion, tilted back, safety bar with footrest. */
export function chairGeometry(seats: number, bubble: boolean): { seat: THREE.BufferGeometry; steel: THREE.BufferGeometry; glass: THREE.BufferGeometry | null } {
  const w = Math.max(1, seats) * 0.58
  const hw = w / 2
  const back = box(w, 0.6, 0.09).rotateX(-0.22).translate(0, -2.72, -0.2)
  return {
    steel: merge([
      box(0.22, 0.24, 0.5, 0, 0, 0), // grip
      strut(0.05, [0, -0.1, -0.25], [0, -2.45, -0.25], 4),
      box(w, 0.06, 0.06, 0, -2.45, -0.25), // top rail behind the back
      strut(0.035, [-hw, -2.45, -0.25], [-hw, -3.02, 0.05], 4), strut(0.035, [hw, -2.45, -0.25], [hw, -3.02, 0.05], 4),
      // Safety bar: pivots at the rail ends, comes down in front of the riders.
      strut(0.03, [-hw, -2.45, -0.25], [-hw, -2.6, 0.55], 4), strut(0.03, [hw, -2.45, -0.25], [hw, -2.6, 0.55], 4),
      box(w, 0.045, 0.045, 0, -2.6, 0.55),
      strut(0.025, [-hw * 0.5, -2.6, 0.55], [-hw * 0.5, -3.35, 0.62], 4), strut(0.025, [hw * 0.5, -2.6, 0.55], [hw * 0.5, -3.35, 0.62], 4),
      box(w * 0.7, 0.04, 0.16, 0, -3.36, 0.62), // footrest
    ]),
    seat: merge([box(w, 0.12, 0.55, 0, -3.05, 0.1), back]),
    glass: bubble ? merge([box(w + 0.12, 0.06, 0.95, 0, -2.42, 0.3), box(w + 0.12, 0.85, 0.06, 0, -2.85, 0.78)]) : null,
  }
}

export function hangerGeometry(tbar: boolean): THREE.BufferGeometry {
  return tbar
    ? merge([rod(0.035, 5.2, 0, 0, 0), box(1.1, 0.07, 0.07, 0, -5.2, 0)])
    : merge([rod(0.03, 5.6, 0, 0, 0), new THREE.CylinderGeometry(0.22, 0.22, 0.06, 8).translate(0, -5.6, 0)])
}

// ── Build ─────────────────────────────────────────────────────────────────────

export interface Lifts3dOptions {
  /** Instance cap multiplier (scene-budget propCapScale: ×0.25 on low-memory phones). */
  capScale?: number
  sagRatio?: number
  /** Colour override per lift cable (status colours). */
  liftColor?: ((lift: SkiLift) => string | null) | null
}

export interface BuiltLifts3d {
  group: THREE.Group
  /** Cable support tops per lift id (the 2D cables follow the same supports). */
  supports: Map<string, Array<P3 & { base: number; station: boolean }>>
  stats: { vehicles: number; pylons: number; stations: number; footprints: number }
  dispose(): void
}

type Inst = { m: THREE.Matrix4[] }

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

export function buildLifts3d(lifts: readonly SkiLift[], stations: readonly SkiStation[], proj: Lifts3dProjection, options: Lifts3dOptions = {}): BuiltLifts3d {
  const capScale = options.capScale ?? 1
  const sagRatio = options.sagRatio ?? SAG_RATIO
  const group = new THREE.Group()
  group.name = 'ski-lifts-3d'
  const geometries: THREE.BufferGeometry[] = []
  const materials: THREE.Material[] = []
  const supports = new Map<string, Array<P3 & { base: number; station: boolean }>>()

  const mat = (color: string, extra: THREE.MeshLambertMaterialParameters = {}) => {
    const m = new THREE.MeshLambertMaterial({ color, ...extra }); materials.push(m); return m
  }
  const mStation = mat(LIFT_GREYS.station); const mRoof = mat(LIFT_GREYS.roof)
  const mPylon = mat(LIFT_GREYS.pylon); const mSteel = mat(LIFT_GREYS.steel)
  const mCabin = mat(CABIN_ACCENT); const mSeat = mat(LIFT_GREYS.seat)
  const mGlass = mat(GLASS, { transparent: true, opacity: 0.55 })
  const mBelt = mat(LIFT_GREYS.belt)
  const mt = (c: string) => mat(c)

  // Vehicle budget: shrink density evenly when the resort would exceed the cap.
  const vehicleCap = Math.max(50, Math.floor(MAX_VEHICLES * capScale))
  const pylonCap = Math.max(50, Math.floor(MAX_PYLONS * capScale))
  const plans = lifts.map((lift) => {
    const sup = liftSupportTops(lift, proj)
    supports.set(lift.id, sup)
    const fam = liftFamily(lift.kind)
    const spacing = vehicleSpacingM(lift)
    let len = 0
    for (let i = 1; i < sup.length; i++) len += Math.hypot(sup[i].x - sup[i - 1].x, sup[i].z - sup[i - 1].z)
    return { lift, sup, fam, spacing, wanted: spacing > 0 ? (2 * len) / spacing : 0 }
  })
  const wanted = plans.reduce((n, p) => n + p.wanted, 0)
  const density = wanted > vehicleCap ? vehicleCap / wanted : 1

  const cabins: Inst = { m: [] }; const chairs = new Map<string, Inst>(); const discs: Inst = { m: [] }; const tbars: Inst = { m: [] }
  const pylons: Inst = { m: [] }; const arms: Inst = { m: [] }; const boxes: Inst = { m: [] }; const belts: number[] = []
  const footprintGeoms: THREE.BufferGeometry[] = []
  const usedFootprints = new Set<string>()
  const q = new THREE.Quaternion(); const up = new THREE.Vector3(0, 1, 0)
  const at = (x: number, y: number, z: number, heading: number, sx = 1, sy = 1, sz = 1) =>
    new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q.setFromAxisAngle(up, heading).clone(), new THREE.Vector3(sx, sy, sz))

  const stationRings = stations.filter((s) => s.footprint).map((s) => ({ s, ring: s.footprint!.map(([lon, lat]) => proj.project(lon, lat)) }))
  const stationNodes = stations.filter((s) => !s.footprint)

  for (const { lift, sup, fam, spacing } of plans) {
    const f = FAMILY[fam]
    if (sup.length < 2) continue

    if (fam === 'carpet') {
      // Flat belt 1.2 m wide, a few centimetres proud of the snow, draped every 3 m.
      const pts: P3[] = []
      for (let i = 1; i < sup.length; i++) {
        const a = sup[i - 1]; const b = sup[i]
        const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 3))
        for (let k = i === 1 ? 0 : 1; k <= n; k++) {
          const x = a.x + (b.x - a.x) * (k / n); const z = a.z + (b.z - a.z) * (k / n)
          pts.push({ x, y: ground(proj, x, z) + 0.35, z })
        }
      }
      const L = offsetTrack(pts, 0.6); const R = offsetTrack(pts, -0.6)
      for (let i = 1; i < pts.length; i++) {
        belts.push(L[i - 1].x, L[i - 1].y, L[i - 1].z, R[i - 1].x, R[i - 1].y, R[i - 1].z, L[i].x, L[i].y, L[i].z)
        belts.push(R[i - 1].x, R[i - 1].y, R[i - 1].z, R[i].x, R[i].y, R[i].z, L[i].x, L[i].y, L[i].z)
      }
      continue
    }

    // Pylons: tube + crossarm across the line.
    for (let i = 0; i < sup.length; i++) {
      const s = sup[i]
      if (s.station || pylons.m.length >= pylonCap) continue
      const a = sup[Math.max(0, i - 1)]; const b = sup[Math.min(sup.length - 1, i + 1)]
      const heading = Math.atan2(b.x - a.x, b.z - a.z)
      const h = Math.max(1, s.y - s.base + 0.6)
      pylons.m.push(at(s.x, s.base, s.z, heading, f.pylonRadiusM, h, f.pylonRadiusM))
      arms.m.push(at(s.x, s.y + 0.4, s.z, heading, f.trackM + 1.2, Math.max(0.15, f.pylonRadiusM * 0.6), Math.max(0.2, f.pylonRadiusM)))
    }

    // Stations at both ends: a mapped footprint nearby, else a generic box.
    for (const end of [sup[0], sup[sup.length - 1]]) {
      const next = end === sup[0] ? sup[1] : sup[sup.length - 2]
      const heading = Math.atan2(end.x - next.x, end.z - next.z)
      const hit = stationRings.find(({ ring }) => ring.some((p) => Math.hypot(p.x - end.x, p.z - end.z) < NEAR_FOOTPRINT_M))
      if (hit) {
        if (usedFootprints.has(hit.s.id)) continue
        usedFootprints.add(hit.s.id)
        const base = Math.min(...hit.ring.map((p) => ground(proj, p.x, p.z)))
        const h = hit.s.heightM ?? Math.max(f.stationM + 3, 6)
        const g = extrude(hit.ring, base - 1, h + 1)
        if (g) footprintGeoms.push(g)
        continue
      }
      const [L, W, H] = f.station
      if (!L) continue
      // The box sits behind the cable end (the bullwheel is inside it).
      const cx = end.x + Math.sin(heading) * (L * 0.3); const cz = end.z + Math.cos(heading) * (L * 0.3)
      boxes.m.push(at(cx, ground(proj, cx, cz) - 1, cz, heading, W, H + 1, L))
    }

    // Vehicles on both tracks (up on the right, down on the left).
    if (spacing > 0 && (fam === 'gondola' || fam === 'chair' || fam === 'drag')) {
      const step = spacing / density
      for (const side of [1, -1]) {
        // Reversing the line flips its normal, so the same offset lands on the other side.
        const track = offsetTrack(side === 1 ? sup : [...sup].reverse(), f.trackM / 2)
        for (const v of samplesAlong(track, step, sagRatio)) {
          const m = at(v.x, v.y, v.z, v.heading)
          if (fam === 'gondola') cabins.m.push(m)
          else if (fam === 'chair') {
            const key = `${Math.min(8, Math.max(1, Math.round(lift.occupancy ?? 4)))}:${lift.bubble ? 1 : 0}`
            const list = chairs.get(key) ?? { m: [] }
            list.m.push(m); chairs.set(key, list)
          } else if (lift.kind === 't-bar' || lift.kind === 'j-bar') tbars.m.push(m)
          else discs.m.push(m)
        }
      }
    }
  }

  // Station nodes with no lift end near them (e.g. intermediate stations) get a modest box.
  for (const s of stationNodes) {
    const p = proj.project(s.at[0], s.at[1])
    const covered = [...supports.values()].some((sup) => sup.length && [sup[0], sup[sup.length - 1]].some((e) => Math.hypot(e.x - p.x, e.z - p.z) < 60))
    if (covered) continue
    const nearRing = stationRings.find(({ ring }) => ring.some((r) => Math.hypot(r.x - p.x, r.z - p.z) < NEAR_FOOTPRINT_M))
    if (nearRing && !usedFootprints.has(nearRing.s.id)) {
      usedFootprints.add(nearRing.s.id)
      const base = Math.min(...nearRing.ring.map((r) => ground(proj, r.x, r.z)))
      const g = extrude(nearRing.ring, base - 1, (nearRing.s.heightM ?? 9) + 1)
      if (g) footprintGeoms.push(g)
    } else if (!nearRing) {
      boxes.m.push(at(p.x, ground(proj, p.x, p.z) - 1, p.z, 0, 14, 9, 22))
    }
  }

  const addInst = (geo: THREE.BufferGeometry, material: THREE.Material, list: Inst, name: string) => {
    geometries.push(geo)
    if (!list.m.length) return
    const im = new THREE.InstancedMesh(geo, material, list.m.length)
    list.m.forEach((m, i) => im.setMatrixAt(i, m))
    im.instanceMatrix.needsUpdate = true
    im.computeBoundingSphere()
    im.name = name
    group.add(im)
  }

  // Unit parts scaled per instance.
  addInst(new THREE.CylinderGeometry(1, 1.15, 1, 8).translate(0, 0.5, 0), mPylon, pylons, 'ski-pylons')
  addInst(new THREE.BoxGeometry(1, 1, 1), mSteel, arms, 'ski-pylon-arms')
  const stationBox = merge([new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0)])
  addInst(stationBox, mStation, boxes, 'ski-stations')
  addInst(merge([new THREE.BoxGeometry(1.08, 0.08, 1.06).translate(0, 1.0, 0)]), mRoof, boxes, 'ski-station-roofs')

  const cab = cabinGeometry()
  addInst(cab.body, mCabin, cabins, 'ski-cabins')
  addInst(cab.glass, mt(CABIN_GLASS), cabins, 'ski-cabin-glass')
  addInst(cab.steel, mSteel, cabins, 'ski-cabin-hangers')
  for (const [key, list] of chairs) {
    const [seats, bubble] = key.split(':').map(Number)
    const c = chairGeometry(seats, bubble === 1)
    addInst(c.seat, mSeat, list, `ski-chairs-${key}`)
    addInst(c.steel, mSteel, list, `ski-chair-frames-${key}`)
    if (c.glass) addInst(c.glass, mGlass, list, `ski-chair-bubbles-${key}`)
  }
  addInst(hangerGeometry(false), mSteel, discs, 'ski-platters')
  addInst(hangerGeometry(true), mSteel, tbars, 'ski-tbars')

  if (footprintGeoms.length) {
    const g = merge(footprintGeoms)
    geometries.push(g)
    const mesh = new THREE.Mesh(g, mStation); mesh.name = 'ski-station-buildings'; group.add(mesh)
  }
  if (belts.length) {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(belts, 3))
    g.computeVertexNormals()
    geometries.push(g)
    mBelt.side = THREE.DoubleSide
    const mesh = new THREE.Mesh(g, mBelt)
    mesh.name = 'ski-magic-carpets'; group.add(mesh)
  }

  const vehicles = cabins.m.length + discs.m.length + tbars.m.length + [...chairs.values()].reduce((n, l) => n + l.m.length, 0)
  let disposed = false
  return {
    group,
    supports,
    stats: { vehicles, pylons: pylons.m.length, stations: boxes.m.length + footprintGeoms.length, footprints: footprintGeoms.length },
    dispose() {
      if (disposed) return
      disposed = true
      group.removeFromParent()
      for (const c of group.children) if ((c as THREE.InstancedMesh).isInstancedMesh) (c as THREE.InstancedMesh).dispose()
      for (const g of geometries) g.dispose()
      for (const m of materials) m.dispose()
      group.clear()
    },
  }
}

/** Lon/lat of the two ends of a lift (bottom, top). */
export function liftEnds(line: readonly LonLat[]): [LonLat, LonLat] | null {
  return line.length >= 2 ? [line[0], line[line.length - 1]] : null
}
