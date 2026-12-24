// ─── ski-lifts3d ──────────────────────────────────────────────────────────────
// Lifts as low-poly 3D objects on the terrain, by lift type:
//
//   • gondola / cable car / funitel — cabins hanging from the cable, spaced from
//     the mapped capacity and occupancy (or a fixed ~60 m), tall tubular pylons
//   • chair lift — chairs sized by occupancy, with a hood when `bubble=yes`
//   • drag lift / platter / T-bar / J-bar / rope tow — hangers with a disc or a bar
//   • magic carpet — a flat belt on the ground
//   • tapered pylons with a crossarm and its two trains of rollers at the mapped
//     pylon vertices (evenly spaced when the way carries none), as high as the cable
//     needs over the relief (`solveCable`)
//   • stations by type, turned to their line: a covered drive terminal on two legs, or
//     the plain wheel of a drag lift; inside a mapped building, nothing; in the place
//     of a user's model, nothing either, and the cable docks to it.
//
// NOTHING HERE IS SURVEYED but the plan: pylon heights, cable sag and the shape of the
// stations are estimates (`userData.estimated`).
//
// Everything repeated is one instanced mesh per part (a few draw calls for the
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
import type { LonLat, SkiLift, SkiStation } from './ski-data'
import { createLiftMotion, type LiftLoop } from './ski-lift-motion'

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
  gondola: { pylonM: 22, stationM: 5, trackM: 6.5, pylonEveryM: 280, speedMps: 6, spacingM: 60, station: [34, 16, 11], pylonRadiusM: 0.75 },
  chair: { pylonM: 12, stationM: 4.3, trackM: 5.2, pylonEveryM: 130, speedMps: 5, spacingM: 30, station: [20, 11, 7], pylonRadiusM: 0.45 },
  drag: { pylonM: 8, stationM: 4.5, trackM: 3, pylonEveryM: 90, speedMps: 3, spacingM: 14, station: [5, 4, 3.5], pylonRadiusM: 0.25 },
  rope: { pylonM: 1.6, stationM: 1.4, trackM: 1.2, pylonEveryM: 40, speedMps: 2, spacingM: 0, station: [2.5, 2, 2.2], pylonRadiusM: 0.1 },
  carpet: { pylonM: 0, stationM: 0, trackM: 0, pylonEveryM: 0, speedMps: 0, spacingM: 0, station: [0, 0, 0], pylonRadiusM: 0 },
}

/** Mid-span sag as a fraction of the span. */
export const SAG_RATIO = 0.025

/** Instance ceilings on a desktop; scaled by `capScale`. */
export const MAX_VEHICLES = 6000
export const MAX_PYLONS = 2500

export const LIFT_GREYS = { pylon: '#8c9196', steel: '#5b6066', station: '#a9aeb3', seat: '#3c4146', belt: '#2f3236' } as const // theme-allow-color: 3D scene material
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
export function liftSupportTops(lift: Pick<SkiLift, 'kind' | 'line' | 'pylons' | 'mid'>, proj: Lifts3dProjection): Array<P3 & { base: number; station: boolean }> {
  const f = FAMILY[liftFamily(lift.kind)]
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
    if (prev && !mapped && f.pylonEveryM > 0) {
      // Even pylons on long unmapped spans.
      const d = Math.hypot(p.x - prev.x, p.z - prev.z)
      const n = Math.floor(d / f.pylonEveryM)
      for (let k = 1; k <= n; k++) {
        const t = k / (n + 1)
        pts.push({ x: prev.x + (p.x - prev.x) * t, z: prev.z + (p.z - prev.z) * t, station: false })
      }
    }
    pts.push({ x: p.x, z: p.z, station: i === 0 || i === flat.length - 1 || mid.has(i) })
  }
  return pts.map((p) => {
    const base = ground(proj, p.x, p.z)
    return { x: p.x, y: base + (p.station ? f.stationM : f.pylonM), z: p.z, base, station: p.station }
  })
}

/** Room left under the cable, metres: a loaded chair or cabin over deep snow. */
const CLEARANCE_M: Record<LiftFamily, number> = { gondola: 7.5, chair: 6.5, drag: 3, rope: 0.8, carpet: 0 }
/** Tallest pylon worth believing, metres. */
const TALLEST_M: Record<LiftFamily, number> = { gondola: 62, chair: 32, drag: 13, rope: 3, carpet: 0 }

type Support = P3 & { base: number; station: boolean }

/**
 * Pylons as high as their cable needs. Every span is checked against the ground
 * under it, sag included, and the pylons beside a span that touches go up; a pylon
 * in a hollow goes up to the line between its neighbours, because a cable rests on
 * its rollers and never hangs up from them. Heights stay an estimate.
 */
export function solveCable(sup: readonly Support[], fam: LiftFamily, proj: Lifts3dProjection, sagRatio = SAG_RATIO): Support[] {
  const out = sup.map((s) => ({ ...s }))
  if (fam === 'carpet' || out.length < 3) return out
  const need = CLEARANCE_M[fam], most = TALLEST_M[fam]
  const raise = (i: number, y: number): boolean => {
    const s = out[i]
    if (!s || s.station) return false
    const to = Math.min(s.base + most, y)
    if (to <= s.y + 0.05) return false
    s.y = to
    return true
  }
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
        const short = g + need * Math.min(1, 4 * Math.min(out[i].station ? t : 1, out[i + 1].station ? 1 - t : 1) + 0.35) - sagPoint(out[i], out[i + 1], t, sagRatio).y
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

/** Box with its four upright edges cut off: eight flat sides, flaring from `bottom` to `top`. */
function chamfered(w: number, h: number, d: number, y: number, top = 1, bottom = 1, open = false): THREE.BufferGeometry {
  // An octagon reaches its flat sides at cos(22.5°) of its radius.
  const k = 0.5 / Math.cos(Math.PI / 8)
  return new THREE.CylinderGeometry(k * top, k * bottom, h, 8, 1, open).rotateY(Math.PI / 8).scale(w, 1, d).translate(0, y, 0)
}

/**
 * Local frame of a vehicle: origin at the cable grip, +z along the line,
 * hanging in −y. A tapered 8–10 seat cabin: body-colour lower shell and roof
 * cap around a dark wrap-around window band, a grip on the cable and a hanger
 * arm down to a roof mount (so nothing floats). About 130 triangles in all.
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
    ]),
    body: merge([
      chamfered(w - 0.1, 0.26, d - 0.1, roofTop - 0.13, 0.82, 1), // roof cap
      chamfered(w, 0.95, d, roofTop - 2.3 + 0.475, 1, 0.84), // lower shell
      ...[-1, 1].map((sx) => box(0.1, 1.12, 0.1, sx * (w / 2 - 0.05), roofTop - 0.81, 0)), // door posts
    ]),
    glass: chamfered(w - 0.05, 1.14, d - 0.05, roofTop - 0.81, 0.95, 1, true),
  }
}

/** Several parts in one mesh, each in its own colour: one draw call per vehicle type. */
function coloured(parts: ReadonlyArray<readonly [THREE.BufferGeometry, string]>): THREE.BufferGeometry {
  const c = new THREE.Color()
  const out = merge(parts.map(([g]) => g.clone()))
  const col = new Float32Array(out.getAttribute('position').count * 3)
  let at = 0
  for (const [g, hex] of parts) {
    c.set(hex)
    const n = g.index ? g.index.count : g.getAttribute('position').count
    for (let i = 0; i < n; i++, at++) { col[at * 3] = c.r; col[at * 3 + 1] = c.g; col[at * 3 + 2] = c.b }
    g.dispose()
  }
  out.setAttribute('color', new THREE.BufferAttribute(col, 3))
  return out
}

const SNOW = '#e9eef4', SHELL = '#d5d9dd', CONCRETE = '#a7a8a6', BAND = '#2f3b46', LEG = '#7b8188' // theme-allow-color: 3D scene material

/**
 * A drive terminal: the covered nose every modern lift ends in. Local frame: origin on
 * the ground under the wheel, +z out along the line, the cable at `cableM`.
 */
export function terminalGeometry(fam: 'gondola' | 'chair', cableM: number): THREE.BufferGeometry {
  const big = fam === 'gondola'
  const w = FAMILY[fam].trackM + (big ? 3.4 : 2.6), L = big ? 27 : 19, from = -L * 0.24
  const h = big ? 2.9 : 2.2, y0 = cableM - 0.55, zc = from + L / 2
  // Side view of the shell: a rounded back, a flat roof and a raked nose over the line.
  const side = new THREE.Shape()
  side.moveTo(from + 0.6, 0); side.quadraticCurveTo(from - 0.5, 0, from - 0.4, h * 0.55); side.quadraticCurveTo(from, h, from + 2.2, h)
  side.lineTo(from + L - 5, h); side.quadraticCurveTo(from + L - 1.2, h * 0.96, from + L, h * 0.34); side.lineTo(from + L - 0.5, 0)
  const extrude = (sh: THREE.Shape, wide: number): THREE.BufferGeometry =>
    // The shape's x is the line's z: turn it a quarter about the upright.
    new THREE.ExtrudeGeometry(sh, { depth: wide, bevelEnabled: false, curveSegments: 4 }).translate(0, 0, -wide / 2).rotateY(-Math.PI / 2)
  const snow = new THREE.Shape()
  snow.moveTo(from + 0.7, h); snow.lineTo(from + L - 4.6, h); snow.lineTo(from + L - 5.4, h + 0.32); snow.lineTo(from + 1.6, h + 0.36)
  const wheel = FAMILY[fam].trackM / 2
  return coloured([
    [extrude(side, w).translate(0, y0, 0), SHELL],
    [box(w + 0.06, h * 0.34, L * 0.62, 0, y0 + h * 0.52, zc - L * 0.05), BAND],
    [extrude(snow, w * 0.94).translate(0, y0, 0), SNOW],
    [box(big ? 1.5 : 1.1, y0 + 0.4, 1.5, 0, (y0 + 0.4) / 2, from + L * 0.24), LEG],
    [box(big ? 1.3 : 0.95, y0 + 0.4, 1.2, 0, (y0 + 0.4) / 2, from + L * 0.72), LEG],
    // The wheel the cable turns round, seen from below.
    [new THREE.CylinderGeometry(wheel, wheel, 0.3, 16).translate(0, y0 - 0.05, 0), LEG],
    // The platform, a hand over the snow, and deep enough to stay in it on a slope.
    [box(w + 3.4, 2.6, L * 0.86, 0, -1.15, zc), CONCRETE],
    // The operator's hut beside the track.
    [box(2.3, 2.5, 3, w / 2 + 2.6, 1.35, from + L * 0.5), SHELL],
    [box(2.36, 0.9, 2.5, w / 2 + 2.6, 1.8, from + L * 0.5), BAND],
    [box(2.8, 0.3, 3.5, w / 2 + 2.6, 2.75, from + L * 0.5), SNOW],
  ])
}

/** The end of a drag lift: a wheel on an A-frame, and a hut. */
export function dragStationGeometry(cableM: number): THREE.BufferGeometry {
  return coloured([
    [strut(0.16, [-1.5, 0, -0.4], [0, cableM + 0.2, 0], 5), LEG],
    [strut(0.16, [1.5, 0, -0.4], [0, cableM + 0.2, 0], 5), LEG],
    [strut(0.12, [0, 0, -3.4], [0, cableM + 0.2, 0], 5), LEG],
    [new THREE.CylinderGeometry(FAMILY.drag.trackM / 2, FAMILY.drag.trackM / 2, 0.18, 14).translate(0, cableM, 0), LEG],
    [box(2, 2.6, 2.4, 3.6, 1, -1), SHELL],
    [box(2.06, 0.8, 1.8, 3.6, 1.5, -1), BAND],
    [box(2.5, 0.28, 2.9, 3.6, 2.42, -1), SNOW],
  ])
}

/**
 * The head of a pylon at unit height 0: crossarm and, under each end, the train of
 * rollers the cable runs on. +z along the line.
 */
export function pylonHeadGeometry(fam: 'gondola' | 'chair' | 'drag'): THREE.BufferGeometry {
  const t = FAMILY[fam].trackM / 2, k = fam === 'gondola' ? 1 : fam === 'chair' ? 0.75 : 0.35
  const trainM = fam === 'gondola' ? 5.2 : fam === 'chair' ? 3.6 : 0.9
  const parts: THREE.BufferGeometry[] = [
    box(t * 2 + 0.7 * k, 0.55 * k, 0.6 * k, 0, 0.95 * k, 0),
  ]
  for (const s of [-1, 1]) {
    parts.push(box(0.14 * k + 0.05, 0.9 * k, 0.4 * k, s * t, 0.55 * k, 0), box(0.12, 0.26 * k, trainM, s * t, 0.02, 0))
    const wheels = fam === 'drag' ? 1 : 4
    for (let i = 0; i < wheels; i++) {
      parts.push(new THREE.CylinderGeometry(0.24 * k + 0.05, 0.24 * k + 0.05, 0.16, 6).rotateZ(Math.PI / 2)
        .translate(s * (t + 0.1), -0.1 * k, wheels === 1 ? 0 : ((i + 0.5) / wheels - 0.5) * trainM))
    }
    // The catwalk a fitter stands on.
    if (fam !== 'drag') parts.push(box(0.7 * k, 0.06, trainM * 0.8, s * (t + 0.55), 0.35 * k, 0))
  }
  return merge(parts)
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

/** Where a user's model takes a lift's cable, in scene metres. */
export interface LiftDock {
  x: number; z: number
  /** Cable height; null = nobody said, so it is estimated from the ground. */
  y: number | null
}

export interface Lifts3dOptions {
  /** Instance cap multiplier (scene-budget propCapScale: ×0.25 on low-memory phones). */
  capScale?: number
  sagRatio?: number
  /** Ceiling on cabins, chairs and hangers together, before `capScale`. */
  maxVehicles?: number
  /** Ends of lifts whose station is a loaded model: no generic one there. */
  docks?: ReadonlyMap<string, { first?: LiftDock; last?: LiftDock }>
  /** Mapped station buildings are drawn by somebody else (the district's buildings). */
  buildingsElsewhere?: boolean
}

export interface BuiltLifts3d {
  group: THREE.Group
  /** Cable support tops per lift id (the cables follow the same supports). */
  supports: Map<string, Array<P3 & { base: number; station: boolean }>>
  stats: { vehicles: number; pylons: number; stations: number; footprints: number; triangles: number; docked: number }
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

export function buildLifts3d(lifts: readonly SkiLift[], stations: readonly SkiStation[], proj: Lifts3dProjection, options: Lifts3dOptions = {}): BuiltLifts3d {
  const capScale = options.capScale ?? 1
  const sagRatio = options.sagRatio ?? SAG_RATIO
  const group = new THREE.Group()
  group.name = 'ski-lifts-3d'
  group.userData.estimated = 'pylon heights, cable sag and station shapes are estimates; the plan is OpenStreetMap'
  const geometries: THREE.BufferGeometry[] = []
  const materials: THREE.Material[] = []
  const supports = new Map<string, Array<P3 & { base: number; station: boolean }>>()

  const mat = (color: string, extra: THREE.MeshLambertMaterialParameters = {}) => {
    const m = new THREE.MeshLambertMaterial({ color, ...extra }); materials.push(m); return m
  }
  const mStation = mat(LIFT_GREYS.station)
  const mPylon = mat(LIFT_GREYS.pylon); const mSteel = mat(LIFT_GREYS.steel)
  const mParts = mat('#ffffff', { vertexColors: true, flatShading: true }) // theme-allow-color: 3D scene material
  const mBelt = mat(LIFT_GREYS.belt)

  // Vehicle budget: shrink density evenly when the resort would exceed the cap.
  const vehicleCap = Math.max(50, Math.floor((options.maxVehicles ?? MAX_VEHICLES) * capScale))
  const pylonCap = Math.max(50, Math.floor(MAX_PYLONS * capScale))
  let docked = 0
  const plans = lifts.map((lift) => {
    const fam = liftFamily(lift.kind)
    const tops = liftSupportTops(lift, proj)
    const dock = options.docks?.get(lift.id)
    for (const [d, i] of [[dock?.first, 0], [dock?.last, tops.length - 1]] as const) {
      if (!d || !tops[i]) continue
      const base = ground(proj, d.x, d.z)
      tops[i] = { x: d.x, z: d.z, base, y: d.y ?? base + FAMILY[fam].stationM, station: true }
      docked++
    }
    const sup = solveCable(tops, fam, proj, sagRatio)
    supports.set(lift.id, sup)
    let len = 0
    for (let i = 1; i < sup.length; i++) len += Math.hypot(sup[i].x - sup[i - 1].x, sup[i].z - sup[i - 1].z)
    // A cable car is two big cabins that pass each other, not a string of them.
    const spacing = lift.kind === 'cable_car' ? len : vehicleSpacingM(lift)
    return { lift, sup, fam, spacing, dock, wanted: spacing > 0 ? (2 * len) / spacing : 0 }
  })
  const wanted = plans.reduce((n, p) => n + p.wanted, 0)
  const density = wanted > vehicleCap ? vehicleCap / wanted : 1

  type Ride = { loop: number; phase: number }
  const loops: LiftLoop[] = []
  const cabins: Ride[] = []; const trams: Ride[] = []; const chairs = new Map<string, Ride[]>(); const discs: Ride[] = []; const tbars: Ride[] = []
  const pylons: Inst = { m: [] }; const heads = { gondola: { m: [] } as Inst, chair: { m: [] } as Inst, drag: { m: [] } as Inst }
  const ends = { gondola: { m: [] } as Inst, chair: { m: [] } as Inst, drag: { m: [] } as Inst }
  const belts: number[] = []
  const footprintGeoms: THREE.BufferGeometry[] = []
  const usedFootprints = new Set<string>()
  const q = new THREE.Quaternion(); const up = new THREE.Vector3(0, 1, 0)
  const at = (x: number, y: number, z: number, heading: number, sx = 1, sy = 1, sz = 1) =>
    new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q.setFromAxisAngle(up, heading).clone(), new THREE.Vector3(sx, sy, sz))

  const stationRings = stations.filter((s) => s.footprint).map((s) => ({ s, ring: s.footprint!.map(([lon, lat]) => proj.project(lon, lat)) }))

  for (const { lift, sup, fam, spacing, dock } of plans) {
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
      const edge = (off: number, dy: number) => offsetTrack(pts, off).map((p) => ({ ...p, y: p.y + dy }))
      // The belt, and the low kerb each side that carries its rollers.
      for (const [L, R] of [[edge(0.6, 0), edge(-0.6, 0)], [edge(0.85, 0.08), edge(0.6, 0.08)], [edge(-0.6, 0.08), edge(-0.85, 0.08)], [edge(0.85, -0.6), edge(0.85, 0.08)], [edge(-0.85, 0.08), edge(-0.85, -0.6)]]) {
        for (let i = 1; i < pts.length; i++) {
          belts.push(L[i - 1].x, L[i - 1].y, L[i - 1].z, R[i - 1].x, R[i - 1].y, R[i - 1].z, L[i].x, L[i].y, L[i].z)
          belts.push(R[i - 1].x, R[i - 1].y, R[i - 1].z, R[i].x, R[i].y, R[i].z, L[i].x, L[i].y, L[i].z)
        }
      }
      continue
    }

    const shape = fam === 'gondola' || fam === 'chair' ? fam : 'drag'
    for (let i = 0; i < sup.length; i++) {
      const s = sup[i]
      if (s.station || pylons.m.length >= pylonCap) continue
      const a = sup[Math.max(0, i - 1)]; const b = sup[Math.min(sup.length - 1, i + 1)]
      const heading = Math.atan2(b.x - a.x, b.z - a.z)
      // Its foot goes a metre into the ground: a slope never shows under it.
      const h = Math.max(1, s.y - s.base) + 1 + (fam === 'rope' ? 0 : shape === 'drag' ? 0.3 : 0.7)
      const r = f.pylonRadiusM * (h > 30 ? 1.5 : 1)
      pylons.m.push(at(s.x, s.base - 1, s.z, heading, r, h, r))
      if (fam !== 'rope') heads[shape].m.push(at(s.x, s.y, s.z, heading))
    }

    // Stations: a loaded model, a mapped building, or a generic one turned to the line.
    sup.forEach((s, i) => {
      if (!s.station) return
      if ((i === 0 && dock?.first) || (i === sup.length - 1 && dock?.last)) return
      const hit = stationRings.find(({ ring }) => insideRing(ring, s.x, s.z) || (!options.buildingsElsewhere && ring.some((p) => Math.hypot(p.x - s.x, p.z - s.z) < NEAR_FOOTPRINT_M)))
      if (hit) {
        if (options.buildingsElsewhere || usedFootprints.has(hit.s.id)) return
        usedFootprints.add(hit.s.id)
        const base = Math.min(...hit.ring.map((p) => ground(proj, p.x, p.z)))
        const h = hit.s.heightM ?? Math.max(f.stationM + 3, 6)
        const g = extrude(hit.ring, base - 1, h + 1)
        if (g) footprintGeoms.push(g)
        return
      }
      if (fam === 'rope') return
      // One nose per direction the line leaves in: two at an intermediate station.
      for (const next of [sup[i - 1], sup[i + 1]]) {
        if (next) ends[shape].m.push(at(s.x, s.base, s.z, Math.atan2(next.x - s.x, next.z - s.z)))
      }
    })

    if (spacing > 0 && f.trackM > 0) {
      const loop = loops.push({ points: liftLoop(sup, f.trackM, sagRatio), speedMps: f.speedMps }) - 1
      let len = 0
      for (let i = 1; i < sup.length; i++) len += Math.hypot(sup[i].x - sup[i - 1].x, sup[i].z - sup[i - 1].z)
      const n = Math.max(lift.kind === 'cable_car' ? 2 : 1, Math.floor(((2 * len) / spacing) * density))
      const list = lift.kind === 'cable_car' ? trams : fam === 'gondola' ? cabins
        : fam === 'chair' ? (() => {
          const key = `${Math.min(8, Math.max(1, Math.round(lift.occupancy ?? 4)))}:${lift.bubble ? 1 : 0}`
          const l = chairs.get(key) ?? []; chairs.set(key, l); return l
        })() : lift.kind === 't-bar' || lift.kind === 'j-bar' ? tbars : discs
      for (let i = 0; i < n; i++) list.push({ loop, phase: (i + 0.5) / n })
    }
  }

  let triangles = 0
  const trisOf = (g: THREE.BufferGeometry) => (g.index ? g.index.count : g.getAttribute('position').count) / 3
  const addInst = (geo: THREE.BufferGeometry, material: THREE.Material, list: Inst, name: string) => {
    geometries.push(geo)
    if (!list.m.length) return
    const im = new THREE.InstancedMesh(geo, material, list.m.length)
    list.m.forEach((m, i) => im.setMatrixAt(i, m))
    im.instanceMatrix.needsUpdate = true
    im.computeBoundingSphere()
    im.name = name
    triangles += trisOf(geo) * list.m.length
    group.add(im)
  }

  addInst(new THREE.CylinderGeometry(0.72, 1.15, 1, 8, 1, true).translate(0, 0.5, 0), mPylon, pylons, 'ski-pylons')
  for (const k of ['gondola', 'chair', 'drag'] as const) addInst(pylonHeadGeometry(k), mSteel, heads[k], `ski-pylon-heads-${k}`)
  addInst(terminalGeometry('gondola', FAMILY.gondola.stationM), mParts, ends.gondola, 'ski-stations')
  addInst(terminalGeometry('chair', FAMILY.chair.stationM), mParts, ends.chair, 'ski-stations-chair')
  addInst(dragStationGeometry(FAMILY.drag.stationM), mParts, ends.drag, 'ski-stations-drag')

  const motion = createLiftMotion(loops)
  const mRide = mat('#ffffff', { vertexColors: true }) // theme-allow-color: 3D scene material
  const mBubble = mat(GLASS, { transparent: true, opacity: 0.55 })
  const ride = (geo: THREE.BufferGeometry, m: THREE.MeshLambertMaterial, list: Ride[], name: string) => {
    if (list.length) { triangles += trisOf(geo) * list.length; group.add(motion.vehicles(geo, m, list, name)) }
    geometries.push(geo)
  }
  const cabin = (k: number): THREE.BufferGeometry => {
    const c = cabinGeometry()
    return coloured([[c.body, CABIN_ACCENT], [c.glass, CABIN_GLASS], [c.steel, LIFT_GREYS.steel]]).scale(k, k === 1 ? 1 : 1.25, k * (k === 1 ? 1 : 1.35))
  }
  ride(cabin(1), mRide, cabins, 'ski-cabins')
  if (trams.length) ride(cabin(2), mRide, trams, 'ski-cable-cars')
  for (const [key, list] of chairs) {
    const [seats, bubble] = key.split(':').map(Number)
    const c = chairGeometry(seats, bubble === 1)
    ride(coloured([[c.seat, LIFT_GREYS.seat], [c.steel, LIFT_GREYS.steel]]), mRide, list, `ski-chairs-${key}`)
    if (c.glass) ride(c.glass, mBubble, list, `ski-chair-bubbles-${key}`)
  }
  const hanger = (tbar: boolean) => coloured([[hangerGeometry(tbar), LIFT_GREYS.steel]])
  ride(hanger(false), mRide, discs, 'ski-platters')
  ride(hanger(true), mRide, tbars, 'ski-tbars')

  if (footprintGeoms.length) {
    const g = merge(footprintGeoms)
    geometries.push(g)
    triangles += trisOf(g)
    const mesh = new THREE.Mesh(g, mStation); mesh.name = 'ski-station-buildings'; group.add(mesh)
  }
  if (belts.length) {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(belts, 3))
    g.computeVertexNormals()
    geometries.push(g)
    triangles += belts.length / 9
    mBelt.side = THREE.DoubleSide
    const mesh = new THREE.Mesh(g, mBelt)
    mesh.name = 'ski-magic-carpets'; group.add(mesh)
  }

  const vehicles = cabins.length + trams.length + discs.length + tbars.length + [...chairs.values()].reduce((n, l) => n + l.length, 0)
  let disposed = false
  return {
    group,
    supports,
    stats: {
      vehicles, pylons: pylons.m.length, triangles: Math.round(triangles), docked,
      stations: ends.gondola.m.length + ends.chair.m.length + ends.drag.m.length + footprintGeoms.length, footprints: footprintGeoms.length,
    },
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

/** Lon/lat of the two ends of a lift (bottom, top). */
export function liftEnds(line: readonly LonLat[]): [LonLat, LonLat] | null {
  return line.length >= 2 ? [line[0], line[line.length - 1]] : null
}
