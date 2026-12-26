// ─── elevated-station ─────────────────────────────────────────────────────────
// THE BODY OF A RAISED STATION, SWEPT ALONG ITS TRACKS.
//
// station-form says what there is and where; this draws it: columns on the
// median or either side of the street and never in a lane, the hall slung under
// the tracks, platforms with their edges and stairs, the roof, and the ways up
// from the pavement. All of it in the station's own frame, so it bends with the
// line and the train always passes between the platforms.
//
// Sizes are typical ones: `userData.approximate` says so, as the yard's do.

import * as THREE from 'three'
import type { OsmFeature } from './osm-features'
import { localFrame, createBarrierMaterial, type StreetFurnitureOptions } from './street-furniture'
import { geometryOf, Solids, solidsGeometry, type P3, type RGB } from './street-solids'
import { sampleProfile } from './vertical-network'
import { runSliced, type SliceOptions } from './render-scheduler'
import type { Steps } from './steps'
import { shelteredForms } from './station-platforms'
import { bandStrip, gradeStrips, hashOf, type PlatformStrip } from './platforms/platform-strip'
import { OVER_WIRE_M, piersUnder } from './platforms/over-tracks'
import { frontsOf } from './platforms/station-front'
import { stationRoofs } from './platforms/station-roof'
import { connectedDeck } from './bridge-access'
import { liftsOn, stairsOn } from './platforms/platform-stairs'
import { platformLayerSteps } from './platforms/platform-layer'
import {
  inRing, stationForm, stationGroups, STREET_CLEAR_M, TRACK_DECK_M, type PlatformBand, type StationForm, type TrackLevel, type V,
} from './station-form'

const FLOOR: RGB = [0.296, 0.285, 0.264], COPING: RGB = [0.626, 0.61, 0.562], TACTILE: RGB = [0.8, 0.62, 0.12]
const CONCRETE: RGB = [0.342, 0.336, 0.313], SOFFIT: RGB = [0.178, 0.178, 0.17], EDGE: RGB = [0.445, 0.438, 0.411]
const STEEL: RGB = [0.36, 0.38, 0.4], ROOF: RGB = [0.502, 0.531, 0.547], UNDER_ROOF: RGB = [0.626, 0.626, 0.593]
const SEAM: RGB = [0.233, 0.253, 0.264]
const PANEL: RGB = [0.473, 0.487, 0.487], DARK: RGB = [0.17, 0.185, 0.2], SIGN: RGB = [0.07, 0.14, 0.27], WHITE: RGB = [0.88, 0.88, 0.86]
const LAMP: RGB = [2.2, 2.15, 2]
const GLASS: RGB = [0.2, 0.27, 0.31], SKYLIGHT: RGB = [0.42, 0.52, 0.57]
/** One column every so many sections (4 m each). */
const BAY = 5
const COLUMN_R = 0.75
/** Rise over run of an escalator, which a station stair keeps to. */
const CLIMB = 0.56

/** What stands or runs under a station: nothing may be put in its way. */
export interface StreetPlan {
  lanes: Array<{ a: V; b: V; half: number }>
  buildings: V[][]
}
export function streetPlan(features: ReadonlyArray<OsmFeature>, toLocal: (p: { lat: number; lon: number }) => V, near: ReadonlyArray<V>, reach: number): StreetPlan {
  const close = (p: V): boolean => near.some((q) => Math.abs(q.x - p.x) < reach && Math.abs(q.y - p.y) < reach)
  const out: StreetPlan = { lanes: [], buildings: [] }
  for (const f of features) {
    if (f.kind === 'building' && f.ring && !f.style.raisedStation && !f.style.openCanopy && (f.height.minHeightM ?? 0) < 3) {
      const ring = f.ring.map(toLocal)
      if (ring.some(close)) out.buildings.push(ring)
      continue
    }
    const low = !f.vertical || f.vertical.structure === 'ground' || f.vertical.structure === 'covered'
    if (!f.ring || f.widthM === undefined || !low || (f.kind !== 'road' && f.kind !== 'rail')) continue
    if (f.kind === 'road' && (f.style.roadClass !== 'vehicular' || f.style.crossing)) continue
    const line = f.ring.map(toLocal)
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1], b = line[i]
      if (near.some((q) => Math.min(a.x, b.x) - reach < q.x && Math.max(a.x, b.x) + reach > q.x && Math.min(a.y, b.y) - reach < q.y && Math.max(a.y, b.y) + reach > q.y)) out.lanes.push({ a, b, half: f.widthM / 2 })
    }
  }
  return out
}
const toSegment = (p: V, a: V, b: V): number => {
  const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy, t = l2 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2)) : 0
  return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t)
}
export function clearOfLanes(plan: StreetPlan, p: V, r: number): boolean {
  return !plan.lanes.some((l) => toSegment(p, l.a, l.b) < l.half + r)
}
const clearOfWalls = (plan: StreetPlan, p: V, r: number): boolean =>
  !plan.buildings.some((ring) => inRing(p, ring) || ring.some((a, i) => toSegment(p, a, ring[(i + 1) % ring.length]) < r))

/** Offsets of the columns of one bay: one in the middle, two either side, or none that fit. */
export function columnsAt(plan: StreetPlan, at: (d: number) => V, right: number, left: number): number[] {
  const mid = (right + left) / 2, half = (left - right) / 2
  for (let k = 0; k <= half * 0.4; k += 0.5) for (const d of k ? [mid + k, mid - k] : [mid]) if (clearOfLanes(plan, at(d), COLUMN_R + 0.35)) return [d]
  const side = (s: 1 | -1): number | null => {
    for (let k = half * 0.4; k <= half + 5; k += 0.5) if (clearOfLanes(plan, at(mid + s * k), COLUMN_R + 0.35) && clearOfWalls(plan, at(mid + s * k), COLUMN_R)) return mid + s * k
    return null
  }
  const l = side(1), r = side(-1)
  return l !== null && r !== null ? [r, l] : []
}

/** Strips and walls between sections, in the station's own frame. */
class Sweep {
  constructor(readonly form: StationForm, readonly out: Solids) {}
  p(i: number, d: number, z: number): P3 { const s = this.form.sections[i]; return [s.x - s.uy * d, s.y + s.ux * d, z] }
  /** A flat strip from `right` to `left`, seen from above or from below. */
  flat(i: number, r0: number, l0: number, z0: number, r1: number, l1: number, z1: number, tone: RGB, up = true): void {
    if (l0 - r0 < 0.02 && l1 - r1 < 0.02) return
    const a = this.p(i, r0, z0), b = this.p(i + 1, r1, z1), c = this.p(i + 1, l1, z1), d = this.p(i, l0, z0)
    if (up) this.out.quad(a, b, c, d, tone); else this.out.quad(d, c, b, a, tone)
  }
  /** An upright face along the line that looks left (+1) or right (−1). */
  wall(i: number, d0: number, d1: number, lo0: number, hi0: number, lo1: number, hi1: number, side: 1 | -1, tone: RGB): void {
    const a = this.p(i, d0, lo0), b = this.p(i + 1, d1, lo1), c = this.p(i + 1, d1, hi1), d = this.p(i, d0, hi0)
    if (side < 0) this.out.quad(a, b, c, d, tone); else this.out.quad(b, a, d, c, tone)
  }
  /** An upright face across the line that looks back (−1) or on (+1). */
  across(i: number, r: number, l: number, lo: number, hi: number, side: 1 | -1, tone: RGB): void {
    const a = this.p(i, l, lo), b = this.p(i, r, lo), c = this.p(i, r, hi), d = this.p(i, l, hi)
    if (side < 0) this.out.quad(a, b, c, d, tone); else this.out.quad(b, a, d, c, tone)
  }
  /** A box of a given length along the line about section `i`. */
  block(i: number, r: number, l: number, lo: number, hi: number, along: number, tone: RGB): void {
    const s = this.form.sections[i]
    this.out.at(s.x, s.y, Math.atan2(s.uy, s.ux))
    this.out.box(-along / 2, r, lo, along / 2, l, hi, tone)
    this.out.quad([along / 2, r, lo], [-along / 2, r, lo], [-along / 2, l, lo], [along / 2, l, lo], tone)
    this.out.at(0, 0, 0)
  }
  /** Something with a thin profile that runs along: a beam, a gutter, a handrail. */
  beam(i: number, d0: number, d1: number, z0: number, z1: number, w: number, h: number, tone: RGB): void {
    this.flat(i, d0 - w / 2, d0 + w / 2, z0 + h, d1 - w / 2, d1 + w / 2, z1 + h, tone)
    this.flat(i, d0 - w / 2, d0 + w / 2, z0, d1 - w / 2, d1 + w / 2, z1, tone, false)
    this.wall(i, d0 + w / 2, d1 + w / 2, z0, z0 + h, z1, z1 + h, 1, tone)
    this.wall(i, d0 - w / 2, d1 - w / 2, z0, z0 + h, z1, z1 + h, -1, tone)
  }
}

function column(out: Solids, at: V, z0: number, z1: number, r: number, tone: RGB): void {
  const N = 12
  out.at(at.x, at.y, 0)
  for (let k = 0; k < N; k++) {
    const a = (k / N) * Math.PI * 2, b = ((k + 1) / N) * Math.PI * 2
    out.quad([Math.cos(a) * r, Math.sin(a) * r, z0], [Math.cos(b) * r, Math.sin(b) * r, z0], [Math.cos(b) * r, Math.sin(b) * r, z1], [Math.cos(a) * r, Math.sin(a) * r, z1], tone)
  }
  out.at(0, 0, 0)
}

interface Well { from: number; to: number; right: number; left: number; upTo: 1 | -1 }

/** Stairs from the hall up to a platform: where the slab is left open for them. */
function wellsOf(band: PlatformBand, climbM: number, sectionM: number): Well[] {
  const run = Math.max(2, Math.round(climbM / CLIMB / sectionM)), n = band.to - band.from
  if (n < run * 2 + 8) return []
  const out: Well[] = []
  for (const [k, upTo] of [[0.3, -1], [0.7, 1]] as const) {
    const from = band.from + Math.round(n * k - run / 2), at = from - band.from
    const wide = Math.min(...Array.from({ length: run + 1 }, (_, i) => band.left[at + i] - band.right[at + i]))
    // Room to walk past it: 1.6 m on the side of the train.
    const island = band.trackRight && band.trackLeft, w = Math.min(3.2, wide - (island ? 3.4 : 2.1))
    if (w < 1.3) continue
    const r = band.right[at], l = band.left[at], mid = (r + l) / 2
    const [a, b] = island ? [mid - w / 2, mid + w / 2] : band.trackRight ? [l - 0.35 - w, l - 0.35] : [r + 0.35, r + 0.35 + w]
    out.push({ from, to: from + run, right: a, left: b, upTo })
  }
  return out
}

/** The plain one, of simple detail: platforms/ draws the others. */
function drawPlatform(S: Sweep, lv: TrackLevel, band: PlatformBand, wells: Well[]): void {
  const { out } = S
  for (let k = 0; k < band.to - band.from; k++) {
    const i = band.from + k, j = i + 1, r0 = band.right[k], r1 = band.right[k + 1], l0 = band.left[k], l1 = band.left[k + 1], z0 = lv.platformZ[i], z1 = lv.platformZ[j]
    const well = wells.find((w) => i >= w.from && i < w.to)
    if (well) { S.flat(i, r0, well.right, z0, r1, well.right, z1, FLOOR); S.flat(i, well.left, l0, z0, well.left, l1, z1, FLOOR) } else S.flat(i, r0, l0, z0, r1, l1, z1, FLOOR)
    for (const [on, e0, e1, s] of [[band.trackRight, r0, r1, 1], [band.trackLeft, l0, l1, -1]] as const) {
      // A platform's slab reaches out over the ballast: a lip, and shadow under it.
      S.wall(i, e0, e1, z0 - 0.28, z0, z1 - 0.28, z1, -s as 1 | -1, EDGE)
      S.wall(i, e0 + s * 0.35, e1 + s * 0.35, lv.railZ[i] - 0.8, z0 - 0.28, lv.railZ[j] - 0.8, z1 - 0.28, -s as 1 | -1, SOFFIT)
      if (!on) continue
      const strip = (from: number, to: number, tone: RGB): void => {
        const a = e0 + s * from, b = e0 + s * to, c = e1 + s * from, d = e1 + s * to
        S.flat(i, Math.min(a, b), Math.max(a, b), z0 + 0.015, Math.min(c, d), Math.max(c, d), z1 + 0.015, tone)
      }
      strip(0, 0.28, COPING)
      strip(0.85, 1.2, TACTILE)
    }
  }
  for (const [i, k, side] of [[band.from, 0, -1], [band.to, band.to - band.from, 1]] as const) {
    S.across(i, band.right[k], band.left[k], lv.railZ[i] - 0.8, lv.platformZ[i], side, EDGE)
    out.rail(S.p(i, band.right[k] + 0.3, 0).slice(0, 2) as [number, number], S.p(i, band.left[k] - 0.3, 0).slice(0, 2) as [number, number], lv.platformZ[i], lv.platformZ[i], 1.1, STEEL)
  }
}
/** Treads from `lo` to `hi`, with a string either side and a balustrade. */
function flight(out: Solids, glass: Solids, foot: V, yaw: number, run: number, w: number, lo: number, hi: number, detailed: boolean): void {
  const n = Math.max(4, Math.round((hi - lo) / 0.165)), g = run / n, h = (hi - lo) / n
  out.at(foot.x, foot.y, yaw); glass.at(foot.x, foot.y, yaw)
  if (detailed) for (let k = 0; k < n; k++) {
    out.quad([k * g, -w, lo + k * h], [k * g, w, lo + k * h], [k * g, w, lo + (k + 1) * h], [k * g, -w, lo + (k + 1) * h].map((v) => v) as P3, SOFFIT)
    out.quad([k * g, -w, lo + (k + 1) * h], [(k + 1) * g, -w, lo + (k + 1) * h], [(k + 1) * g, w, lo + (k + 1) * h], [k * g, w, lo + (k + 1) * h], CONCRETE)
  } else out.quad([0, -w, lo], [run, -w, hi], [run, w, hi], [0, w, lo], CONCRETE)
  out.quad([run, -w, hi - 0.45], [0, -w, lo - 0.45], [0, w, lo - 0.45], [run, w, hi - 0.45], SOFFIT)
  for (const s of [-1, 1]) {
    const a = s * w, b = s * (w + 0.16)
    const face = (y: number, z: number, h2: number, tone: RGB, sink: Solids): void => {
      const q: P3[] = [[0, y, lo + z], [run, y, hi + z], [run, y, hi + z + h2], [0, y, lo + z + h2]]
      sink.quad(q[0], q[1], q[2], q[3], tone); sink.quad(q[1], q[0], q[3], q[2], tone)
    }
    face(b, -0.45, 0.75, PANEL, out); face(a, 0, 0.3, PANEL, out)
    out.quad([0, Math.min(a, b), lo + 0.3], [run, Math.min(a, b), hi + 0.3], [run, Math.max(a, b), hi + 0.3], [0, Math.max(a, b), lo + 0.3], PANEL)
    face((a + b) / 2, 0.3, 0.72, GLASS, glass)
    out.quad([0, Math.min(a, b), lo + 1.06], [run, Math.min(a, b), hi + 1.06], [run, Math.max(a, b), hi + 1.06], [0, Math.max(a, b), lo + 1.06], STEEL)
    face(b, 1.0, 0.06, STEEL, out); face(a, 1.0, 0.06, STEEL, out)
  }
  out.at(0, 0, 0); glass.at(0, 0, 0)
}

function drawWell(S: Sweep, glass: Solids, lv: TrackLevel, w: Well, floorZ: number, detailed: boolean): void {
  const top = w.upTo > 0 ? w.to : w.from, foot = w.upTo > 0 ? w.from : w.to
  const a = S.p(foot, (w.right + w.left) / 2, 0), b = S.p(top, (w.right + w.left) / 2, 0), run = Math.hypot(b[0] - a[0], b[1] - a[1])
  flight(S.out, glass, { x: a[0], y: a[1] }, Math.atan2(b[1] - a[1], b[0] - a[0]), run, (w.left - w.right) / 2 - 0.2, floorZ, lv.platformZ[top], detailed)
  // Its three closed sides at platform level.
  for (let i = w.from; i < w.to; i++) for (const d of [w.right, w.left]) {
    for (const s of [1, -1] as const) {
      const g = new Sweep(S.form, glass)
      g.wall(i, d, d, lv.platformZ[i] - 0.3, lv.platformZ[i] + 1.05, lv.platformZ[i + 1] - 0.3, lv.platformZ[i + 1] + 1.05, s, GLASS)
      S.wall(i, d, d, floorZ, lv.platformZ[i] - 0.3, floorZ, lv.platformZ[i + 1] - 0.3, s, SOFFIT)
    }
    S.beam(i, d, d, lv.platformZ[i] + 1.05, lv.platformZ[i + 1] + 1.05, 0.08, 0.05, STEEL)
  }
  for (const s of [1, -1] as const) S.across(foot, w.right, w.left, lv.platformZ[foot] - 0.3, lv.platformZ[foot] + 1.1, s, PANEL)
}

/** The deck that carries the tracks: whole across the station, open where stairs come up. */
function drawTrackDeck(S: Sweep, lv: TrackLevel, wells: Well[], bottom: number): void {
  const N = S.form.sections.length
  for (let i = 0; i + 1 < N; i++) {
    const j = i + 1, t0 = lv.railZ[i] - 0.75, t1 = lv.railZ[j] - 0.75, b0 = lv.railZ[i] - bottom, b1 = lv.railZ[j] - bottom
    const holes = wells.filter((w) => i >= w.from && i < w.to).sort((a, b) => a.right - b.right)
    let r0 = lv.right[i], r1 = lv.right[j]
    for (const h of [...holes, null]) {
      const l0 = h ? h.right : lv.left[i], l1 = h ? h.right : lv.left[j]
      S.flat(i, r0, l0, t0, r1, l1, t1, CONCRETE)
      S.flat(i, r0, l0, b0, r1, l1, b1, SOFFIT, false)
      if (h) { r0 = h.left; r1 = h.left }
    }
    // The edge beam: what the station shows the street.
    for (const [d0, d1, s] of [[lv.left[i], lv.left[j], 1], [lv.right[i], lv.right[j], -1]] as const) {
      S.wall(i, d0 + s * 0.12, d1 + s * 0.12, b0, lv.platformZ[i], b1, lv.platformZ[j], s, EDGE)
      S.flat(i, s > 0 ? d0 : d0 - 0.12, s > 0 ? d0 + 0.12 : d0, b0, s > 0 ? d1 : d1 - 0.12, s > 0 ? d1 + 0.12 : d1, b1, EDGE, false)
      S.wall(i, d0 + s * 0.14, d1 + s * 0.14, b0 + 0.35, b0 + 0.6, b1 + 0.35, b1 + 0.6, s, DARK)
    }
  }
  for (const [i, s] of [[0, -1], [N - 1, 1]] as const) S.across(i, lv.right[i] - 0.12, lv.left[i] + 0.12, lv.railZ[i] - bottom, lv.railZ[i] - 0.75, s, EDGE)
}

/** Outer side of a level: a parapet, glass over it in every other bay, posts. */
function drawSides(S: Sweep, glass: Solids, lv: TrackLevel, headM: number, detailed: boolean): void {
  const N = S.form.sections.length, G = new Sweep(S.form, glass)
  for (const s of [1, -1] as const) for (let i = 0; i + 1 < N; i++) {
    const j = i + 1, d0 = (s > 0 ? lv.left[i] : lv.right[i]) + s * 0.05, d1 = (s > 0 ? lv.left[j] : lv.right[j]) + s * 0.05, z0 = lv.platformZ[i], z1 = lv.platformZ[j]
    for (const q of [1, -1] as const) S.wall(i, d0 + q * 0.07, d1 + q * 0.07, z0, z0 + 0.95, z1, z1 + 0.95, q, PANEL)
    S.flat(i, d0 - 0.09, d0 + 0.09, z0 + 0.95, d1 - 0.09, d1 + 0.09, z1 + 0.95, STEEL)
    if (i % 3 !== 2) for (const q of [1, -1] as const) G.wall(i, d0, d1, z0 + 0.95, z0 + 2.15, z1 + 0.95, z1 + 2.15, q, GLASS)
    if (detailed && i % 3 !== 2) S.beam(i, d0, d1, z0 + 2.15, z1 + 2.15, 0.08, 0.06, STEEL)
    if (i % 2 === 0) S.block(i, d0 - 0.09, d0 + 0.09, z0, z0 + headM, 0.18, STEEL)
  }
}

function roofSkin(S: Sweep, glass: Solids, i: number, prof: (k: number, i: number) => [number, number], K: number, lit: (k: number) => boolean): void {
  const G = new Sweep(S.form, glass)
  for (let k = 0; k < K; k++) {
    const [d0, z0] = prof(k, i), [e0, y0] = prof(k + 1, i), [d1, z1] = prof(k, i + 1), [e1, y1] = prof(k + 1, i + 1)
    const T = lit(k) ? G : S, tone = lit(k) ? SKYLIGHT : ROOF
    T.out.quad(T.p(i, d0, z0), T.p(i + 1, d1, z1), T.p(i + 1, e1, y1), T.p(i, e0, y0), tone)
    T.out.quad(T.p(i, e0, y0 - 0.14), T.p(i + 1, e1, y1 - 0.14), T.p(i + 1, d1, z1 - 0.14), T.p(i, d0, z0 - 0.14), lit(k) ? SKYLIGHT : UNDER_ROOF)
  }
  // Gutters.
  for (const [k, s] of [[0, -1], [K, 1]] as const) {
    const [d0, z0] = prof(k, i), [d1, z1] = prof(k, i + 1)
    S.wall(i, d0 + s * 0.02, d1 + s * 0.02, z0 - 0.3, z0 + 0.04, z1 - 0.3, z1 + 0.04, s, STEEL)
    S.wall(i, d0, d1, z0 - 0.3, z0, z1 - 0.3, z1, -s as 1 | -1, STEEL)
  }
}
/** The edge of a roof seen from its ends, and the ribs that carry it. */
function rib(S: Sweep, i: number, prof: (k: number, i: number) => [number, number], K: number, along: number, depth: number, tone: RGB): void {
  const s = S.form.sections[i], P = (d: number, z: number, e: number): P3 => { const p = S.p(i, d, z); return [p[0] + s.ux * e, p[1] + s.uy * e, z] }
  for (let k = 0; k < K; k++) {
    const [d, z] = prof(k, i), [e, y] = prof(k + 1, i), h = along / 2
    for (const q of [1, -1]) {
      const a = P(d, z - depth, q * h), b = P(e, y - depth, q * h), c = P(e, y - 0.02, q * h), f = P(d, z - 0.02, q * h)
      if (q < 0) S.out.quad(b, a, f, c, tone); else S.out.quad(a, b, c, f, tone)
    }
    S.out.quad(P(d, z - depth, -h), P(e, y - depth, -h), P(e, y - depth, h), P(d, z - depth, h), tone)
  }
}

function drawVault(S: Sweep, glass: Solids, form: StationForm, lv: TrackLevel, detailed: boolean): void {
  const N = form.sections.length, K = 10
  const head = lv.wired ? 4.9 : 3.5
  const prof = (k: number, i: number): [number, number] => {
    const r = lv.right[i] - 0.9, l = lv.left[i] + 0.9, w = l - r, u = k / K * 2 - 1, rise = Math.min(4.2, w * 0.17)
    return [r + (w * k) / K, lv.platformZ[i] + head + rise * (1 - u * u)]
  }
  for (let i = 0; i + 1 < N; i++) roofSkin(S, glass, i, prof, K, (k) => (k === 4 || k === 5) && i % 6 !== 5)
  for (let i = 0; i < N; i += 2) rib(S, i, prof, K, i === 0 ? 0.3 : 0.16, i === 0 ? 0.42 : 0.3, STEEL)
  if (N % 2 === 0) rib(S, N - 1, prof, K, 0.3, 0.42, STEEL)
  // The joints of the sheets, standing on it.
  if (detailed) for (let i = 1; i + 1 < N; i++) rib(S, i, (k, j) => { const [d, z] = prof(k, j); return [d, z + 0.09] }, K, 0.07, 0.07, SEAM)
  drawSides(S, glass, lv, head - 0.1, detailed)
  if (detailed) for (const band of lv.platforms) for (let k = 1; k + 1 < band.to - band.from; k += 2) {
    const i = band.from + k, d = (band.right[k] + band.left[k]) / 2, z = lv.platformZ[i] + head - 0.35
    S.flat(i, d - 0.1, d + 0.1, z, d - 0.1, d + 0.1, z, LAMP, false)
  }
}

/** A roof over each platform and none over the tracks: a wing on a row of posts. */
function drawCanopies(S: Sweep, glass: Solids, lv: TrackLevel): void {
  const K = 4
  for (const band of lv.platforms) {
    const n = band.to - band.from, inset = Math.min(4, Math.round(n * 0.08)), island = band.trackRight && band.trackLeft
    const prof = (k: number, i: number): [number, number] => {
      const q = i - band.from, over = lv.wired ? 0.1 : -0.55, r = band.right[q] + (band.trackRight ? over : -0.5), l = band.left[q] - (band.trackLeft ? over : -0.5)
      const u = k / K, z = lv.platformZ[i] + 3.35
      // An island's roof is low in the middle, where the gutter is; one side leans to the track.
      return [r + (l - r) * u, z + (island ? 0.75 * Math.abs(u * 2 - 1) : 0.7 * (band.trackRight ? 1 - u : u))]
    }
    for (let i = band.from + inset; i < band.to - inset; i++) roofSkin(S, glass, i, prof, K, () => false)
    for (const i of [band.from + inset, band.to - inset]) rib(S, i, prof, K, 0.12, 0.26, STEEL)
    for (let i = band.from + inset + 1; i < band.to - inset; i += 2) {
      const q = i - band.from, d = island ? (band.right[q] + band.left[q]) / 2 : band.trackRight ? band.left[q] - 0.25 : band.right[q] + 0.25
      rib(S, i, prof, K, 0.14, 0.26, STEEL)
      // A wide one has two rows, clear of the middle where people walk.
      const spread = band.left[q] - band.right[q] > 9 ? (band.left[q] - band.right[q]) * 0.2 : 0
      for (const e of island && spread ? [d - spread, d + spread] : [d]) S.block(i, e - 0.12, e + 0.12, lv.platformZ[i] - 0.1, lv.platformZ[i] + 3.45, 0.24, STEEL)
    }
  }
}

/** The hall between street and tracks: slab, glazed sides, closed ends. */
function drawConcourse(S: Sweep, glass: Solids, form: StationForm, detailed: boolean): void {
  const c = form.concourse!, G = new Sweep(form, glass), lv = form.levels[0], z = c.floorZ
  const R = (i: number): number => Math.max(form.right[i], lv.right[i] - 0.1), L = (i: number): number => Math.min(form.left[i], lv.left[i] + 0.1)
  for (let i = c.from; i < c.to; i++) {
    const j = i + 1, top0 = lv.railZ[i] - TRACK_DECK_M, top1 = lv.railZ[j] - TRACK_DECK_M
    S.flat(i, R(i), L(i), z, R(j), L(j), z, FLOOR)
    S.flat(i, R(i), L(i), z - 0.5, R(j), L(j), z - 0.5, SOFFIT, false)
    for (const [d0, d1, s] of [[L(i), L(j), 1], [R(i), R(j), -1]] as const) {
      S.wall(i, d0, d1, z - 0.5, z + 0.85, z - 0.5, z + 0.85, s, EDGE)
      S.wall(i, d0 - s * 0.15, d1 - s * 0.15, z, z + 0.85, z, z + 0.85, -s as 1 | -1, PANEL)
      const g = Math.min(top0, top1) - 0.55
      for (const q of [1, -1] as const) G.wall(i, d0 - s * 0.08, d1 - s * 0.08, z + 0.85, g, z + 0.85, g, q, GLASS)
      S.wall(i, d0, d1, g, top0, g, top1, s, PANEL)
      S.beam(i, d0 - s * 0.05, d1 - s * 0.05, z + 0.85, z + 0.85, 0.16, 0.06, STEEL)
      if (detailed) S.beam(i, d0 - s * 0.05, d1 - s * 0.05, z + 2.1, z + 2.1, 0.08, 0.05, STEEL)
      S.block(i, d0 - 0.1, d0 + 0.1, z + 0.85, top0, 0.14, STEEL)
    }
    // Lamps in the soffit light the street, as they do under every one of these.
    if (detailed && i % 3 === 1) { const m = (R(i) + L(i)) / 2; for (const d of [m - 3, m + 3]) S.flat(i, d - 0.12, d + 0.12, z - 0.52, d - 0.12, d + 0.12, z - 0.52, LAMP, false) }
  }
  for (const [i, s] of [[c.from, -1], [c.to, 1]] as const) {
    const top = lv.railZ[i] - TRACK_DECK_M
    S.across(i, R(i), L(i), z - 0.5, z + 0.85, s, EDGE)
    for (const q of [1, -1] as const) G.across(i, R(i), L(i), z + 0.85, top - 0.9, q, GLASS)
    S.across(i, R(i), L(i), top - 0.9, top, s, PANEL)
    const m = (R(i) + L(i)) / 2, w = Math.min(3.4, (L(i) - R(i)) * 0.3)
    S.block(i, m - w, m + w, top - 0.8, top - 0.12, 0.3, SIGN)
    S.block(i, m - w, m + w, top - 0.66, top - 0.58, 0.34, WHITE)
  }
}

/** A ground floor under low tracks: shops and doors where no street passes, open where one does. */
function drawGroundFloor(S: Sweep, glass: Solids, form: StationForm, plan: StreetPlan): void {
  const N = form.sections.length, lv = form.levels[0], G = new Sweep(form, glass)
  const open = form.sections.map((s, i) => [0, 0.25, 0.5, 0.75, 1].some((t) => { const d = lv.right[i] + (lv.left[i] - lv.right[i]) * t; return !clearOfLanes(plan, { x: s.x - s.uy * d, y: s.y + s.ux * d }, 1.2) }))
  for (let i = 0; i + 1 < N; i++) {
    const j = i + 1
    if (open[i] || open[j]) {
      // The wall of the building beside the passage.
      for (const [at, o, s] of [[i, open[i], 1], [j, open[j], -1]] as const) if (!o) S.across(at, lv.right[at], lv.left[at], form.sections[at].groundZ - 0.5, lv.railZ[at] - TRACK_DECK_M, s as 1 | -1, CONCRETE)
      continue
    }
    for (const [d0, d1, s] of [[lv.left[i], lv.left[j], 1], [lv.right[i], lv.right[j], -1]] as const) {
      const g0 = form.sections[i].groundZ, g1 = form.sections[j].groundZ, t0 = lv.railZ[i] - TRACK_DECK_M, t1 = lv.railZ[j] - TRACK_DECK_M
      S.wall(i, d0, d1, t0 - 0.9, t0, t1 - 0.9, t1, s, CONCRETE)
      S.wall(i, d0 - s * 0.25, d1 - s * 0.25, g0 - 0.5, g0 + 0.35, g1 - 0.5, g1 + 0.35, s, CONCRETE)
      if (i % 4 === 3) S.wall(i, d0 - s * 0.2, d1 - s * 0.2, g0, t0 - 0.9, g1, t1 - 0.9, s, PANEL)
      else G.wall(i, d0 - s * 0.25, d1 - s * 0.25, g0 + 0.35, t0 - 0.9, g1 + 0.35, t1 - 0.9, s, GLASS)
      S.block(i, d0 - 0.28, d0 + 0.28, g0 - 0.5, t0, 0.5, CONCRETE)
    }
  }
  for (const [i, s] of [[0, -1], [N - 1, 1]] as const) if (!open[i]) S.across(i, lv.right[i], lv.left[i], form.sections[i].groundZ - 0.5, lv.railZ[i] - TRACK_DECK_M, s, CONCRETE)
}

/** Ways up from the pavement that nobody mapped: a stair and a lift on each side of the street. */
export interface StreetStair { foot: V; yaw: number; run: number; lo: number; hi: number; /** The bridge from its head to the hall. */ head: V; door: V; lift: V }
export function streetStairs(form: StationForm, plan: StreetPlan, groundAt: (p: V) => number, mapped: ReadonlyArray<V>): StreetStair[] {
  const c = form.concourse, out: StreetStair[] = []
  if (!c) return out
  const step = form.sections[1].s - form.sections[0].s
  for (const side of [1, -1] as const) for (const [end, dir] of [[0.12, 1], [0.88, -1]] as const) {
    let best: StreetStair | null = null
    for (const shift of [0, 2, -2, 4, -4, 6]) {
      const i = Math.round(c.from + (c.to - c.from) * end) + shift
      if (i < c.from + 1 || i > c.to - 1 || best) continue
      const s = form.sections[i], wall = side > 0 ? form.left[i] : form.right[i]
      const at = (d: number, along: number): V => ({ x: s.x - s.uy * d + s.ux * along, y: s.y + s.ux * d + s.uy * along })
      for (let off = 2; off <= 16 && !best; off += 0.5) {
        const d = wall + side * off, lo = groundAt(at(d, 0)) + 0.15, run = (c.floorZ - lo) / CLIMB
        if (run < 4 || run > 24) break
        // All of it on the pavement: feet, middle and head, clear of cars and of fronts.
        const line = Array.from({ length: 8 }, (_, k) => at(d, -dir * ((run + 3.4) * k) / 7 + dir * 1.8))
        if (!line.every((p) => clearOfLanes(plan, p, 1.5) && clearOfWalls(plan, p, 1.5))) continue
        // Where one is mapped, that one is drawn.
        if (mapped.some((p) => line.some((q) => Math.hypot(p.x - q.x, p.y - q.y) < 22))) break
        const foot = at(d, -dir * run)
        best = { foot, yaw: Math.atan2(s.uy * dir, s.ux * dir), run, lo: groundAt(foot) + 0.12, hi: c.floorZ, head: at(d, 0), door: at(wall - side * 0.2, dir * 0.9), lift: at(d, dir * 3.2) }
      }
    }
    if (best) out.push(best)
  }
  return step > 0 ? out : []
}
function drawStreetStair(out: Solids, glass: Solids, st: StreetStair, groundAt: (p: V) => number, detailed: boolean): void {
  const w = 1.15, c = Math.cos(st.yaw), s = Math.sin(st.yaw)
  flight(out, glass, st.foot, st.yaw, st.run, w, st.lo, st.hi, detailed)
  // The landing at its head, and the bridge across to the hall.
  const dx = st.door.x - st.head.x, dy = st.door.y - st.head.y, acrossM = -dx * s + dy * c, z = st.hi
  out.at(st.head.x, st.head.y, st.yaw); glass.at(st.head.x, st.head.y, st.yaw)
  const y0 = Math.min(-w - 0.16, acrossM), y1 = Math.max(w + 0.16, acrossM)
  out.box(0, y0, z - 0.4, 2, y1, z, CONCRETE)
  out.quad([2, y0, z - 0.4], [0, y0, z - 0.4], [0, y1, z - 0.4], [2, y1, z - 0.4], SOFFIT)
  for (const [x, a, b] of [[0.04, acrossM > 0 ? w + 0.16 : y0, acrossM > 0 ? y1 : -w - 0.16], [1.96, y0, y1]] as const) {
    if (b - a < 0.3) continue
    glass.quad([x, a, z], [x, b, z], [x, b, z + 1.05], [x, a, z + 1.05], GLASS); glass.quad([x, b, z], [x, a, z], [x, a, z + 1.05], [x, b, z + 1.05], GLASS)
    out.box(x - 0.04, a, z + 1.05, x + 0.04, b, z + 1.11, STEEL)
  }
  // A roof the length of it, on posts.
  const slope = (st.hi - st.lo) / st.run, H = 2.7, up = (x: number): number => z + Math.min(0, x) * slope + H
  const top = (x0: number, x1: number, a: number, b: number): void => {
    const q = (e: number, x: number, y: number): P3 => [x, y, up(x) + e]
    out.quad(q(0.1, x0, a), q(0.1, x1, a), q(0.1, x1, b), q(0.1, x0, b), ROOF); out.quad(q(0, x0, b), q(0, x1, b), q(0, x1, a), q(0, x0, a), UNDER_ROOF)
    out.quad(q(-0.12, x0, a), q(-0.12, x1, a), q(0.1, x1, a), q(0.1, x0, a), STEEL); out.quad(q(-0.12, x1, b), q(-0.12, x0, b), q(0.1, x0, b), q(0.1, x1, b), STEEL)
  }
  top(-st.run + 0.6, 0, -w - 0.5, w + 0.5); top(0, 2.2, Math.min(-w - 0.5, y0), Math.max(w + 0.5, y1))
  for (let x = -st.run + 1; x < 2; x += Math.max(2.5, st.run / 4)) for (const y of [-w - 0.25, w + 0.17]) out.box(x, y, up(x) - H - 0.4, x + 0.08, y + 0.08, up(x), STEEL)
  const g = groundAt(st.head)
  for (const y of [-w, w - 0.3]) out.box(0.6, y, g - 0.4, 0.95, y + 0.35, z - 0.4, CONCRETE)
  // The lift beside it.
  out.at(st.lift.x, st.lift.y, st.yaw); glass.at(st.lift.x, st.lift.y, st.yaw)
  const b = groundAt(st.lift) - 0.3, t = z + 3.1
  for (const [q, r] of [[[-1, -1], [1, -1]], [[1, -1], [1, 1]], [[1, 1], [-1, 1]], [[-1, 1], [-1, -1]]] as const) glass.quad([q[0], q[1], b], [r[0], r[1], b], [r[0], r[1], t], [q[0], q[1], t], GLASS)
  for (const x of [-1, 1]) for (const y of [-1, 1]) out.box(x - 0.07, y - 0.07, b, x + 0.07, y + 0.07, t, STEEL)
  for (const h of [z, z + 2.3]) out.box(-1.03, -1.03, h - 0.12, 1.03, 1.03, h, STEEL)
  out.box(-1.1, -1.1, t, 1.1, 1.1, t + 0.2, PANEL)
  out.at(0, 0, 0); glass.at(0, 0, 0)
}

function drawColumns(S: Sweep, form: StationForm, plan: StreetPlan): number {
  const N = form.sections.length, c = form.concourse, lv = form.levels[0], out = S.out
  let stood = 0
  for (let i = Math.min(2, N - 1); i < N; i += BAY) {
    const s = form.sections[i], hall = c && i >= c.from && i <= c.to
    const under = hall ? c.floorZ - 0.5 : lv.railZ[i] - TRACK_DECK_M
    if (under - s.groundZ < 2.2) continue
    const at = (d: number): V => ({ x: s.x - s.uy * d, y: s.y + s.ux * d }), r = form.right[i], l = form.left[i]
    const ds = columnsAt(plan, at, r, l)
    if (!ds.length) continue
    stood++
    const depth = Math.min(1, under - s.groundZ - STREET_CLEAR_M + 0.3)
    for (const d of ds) column(out, at(d), s.groundZ - 1, under, COLUMN_R, CONCRETE)
    if (depth > 0.25) {
      // One column carries both sides on a head that thins outwards; two carry a beam.
      const yaw = Math.atan2(s.uy, s.ux)
      out.at(s.x, s.y, yaw)
      const cut = ds.length > 1 ? [[Math.min(r, ds[0] - 1), 0], [Math.max(l, ds[1] + 1), 0]] : [[r + 0.6, 0.65], [ds[0] - 1.4, 0], [ds[0] + 1.4, 0], [l - 0.6, 0.65]]
      for (let k = 0; k + 1 < cut.length; k++) {
        const [y0, t0] = cut[k], [y1, t1] = cut[k + 1], a = under - depth * (1 - t0), b = under - depth * (1 - t1), h = 0.85
        out.quad([-h, y1, b], [-h, y0, a], [-h, y0, under], [-h, y1, under], CONCRETE)
        out.quad([h, y0, a], [h, y1, b], [h, y1, under], [h, y0, under], CONCRETE)
        out.quad([h, y0, a], [-h, y0, a], [-h, y1, b], [h, y1, b], SOFFIT)
      }
      for (const [y, t, q] of [[cut[0][0], cut[0][1], -1], [cut[cut.length - 1][0], cut[cut.length - 1][1], 1]] as const) out.box(-0.85, q > 0 ? y - 0.02 : y, under - depth * (1 - t), 0.85, q > 0 ? y : y + 0.02, under, CONCRETE)
      out.at(0, 0, 0)
    }
    // Between storeys, and from the hall to the first deck, two rows inside the walls.
    if (hall) for (const d of [r + (l - r) * 0.24, r + (l - r) * 0.76]) column(out, at(d), c.floorZ, lv.railZ[i] - TRACK_DECK_M, 0.35, PANEL)
  }
  for (let k = 1; k < form.levels.length; k++) {
    const lo = form.levels[k - 1], hi = form.levels[k]
    for (let i = 2; i < N; i += BAY) for (const s of [1, -1] as const) {
      const sec = form.sections[i], d = s > 0 ? Math.min(lo.left[i], hi.left[i]) - 0.6 : Math.max(lo.right[i], hi.right[i]) + 0.6
      column(out, { x: sec.x - sec.uy * d, y: sec.y + sec.ux * d }, lo.platformZ[i] - 0.4, hi.railZ[i] - TRACK_DECK_M, 0.4, CONCRETE)
    }
  }
  return stood
}

export interface RaisedStationLayer {
  object: THREE.Group; forms: StationForm[]; triangles: number
  /** Vertices of the solid mesh that belong to each mapped thing, for picking. */
  ranges: Array<{ start: number; end: number; id: string }>
}

export function buildRaisedStationsSliced(
  features: ReadonlyArray<OsmFeature>, opts: StreetFurnitureOptions & { quality?: string }, slice: SliceOptions = {},
): Promise<RaisedStationLayer | null | undefined> {
  return runSliced(raisedStationSteps(features, opts), slice)
}

/** The ground a building stands on, as building-mesh has it: the lowest under its outline. */
const baseOf = (L: ReturnType<typeof localFrame>, ring: ReadonlyArray<V>): number =>
  L.frame.zAtElevationM(L.frame.groundRangeM(ring.map((p) => ({ x: L.origin.nx + p.x * L.mToN, y: L.origin.ny + p.y * L.mToN }))).minM) / L.mToN

export function* raisedStationForms(features: ReadonlyArray<OsmFeature>, opts: StreetFurnitureOptions, detailed = false): Steps<{ raised: StationForm[]; grade: StationForm[]; strips: PlatformStrip[] }> {
  const L = localFrame(opts), groups = stationGroups(features, L.toLocal), samplers = new Map<string, ReturnType<typeof sampleProfile> | null>()
  const levelAt = (id: string, p: V): { z: number; groundZ: number } | null => {
    let s = samplers.get(id)
    if (s === undefined) { const prof = opts.vertical?.get(id); s = prof ? sampleProfile(prof) : null; samplers.set(id, s) }
    if (!s) return null
    const { elevationM, groundM } = s.sample(L.origin.nx + p.x * L.mToN, L.origin.ny + p.y * L.mToN), groundZ = L.frame.zAtElevationM(groundM) / L.mToN
    return { z: groundZ + elevationM - groundM, groundZ }
  }
  const walks = features.filter((f) => f.kind === 'road' && f.vertical?.structure === 'bridge' && f.style.roadClass === 'pedestrian' && !f.style.accessKind && f.ring && f.ring.length > 1 && f.widthM !== undefined)
  const out: StationForm[] = []
  for (const g of groups) {
    yield
    // The outline went away because a model stands in its place: its platforms go with it.
    if (!g.building && g.platforms.some((f) => f.style.raisedStation !== undefined && f.style.raisedStation !== g.id)) continue
    const form = stationForm(g, L.toLocal, levelAt, (ring, sections) => {
      const zs: number[] = []
      for (const w of walks) for (const e of [w.ring![0], w.ring![w.ring!.length - 1]]) {
        const p = L.toLocal(e)
        const near = ring ? inRing(p, ring) || ring.some((a, i) => toSegment(p, a, ring[(i + 1) % ring.length]) < 2.5)
          : sections.some((s) => Math.hypot(s.x - p.x, s.y - p.y) < 12)
        const z = near ? levelAt(w.id, p) : null
        if (z) zs.push(z.z)
      }
      return zs
    })
    if (form && !form.sections.some((s) => L.excluded(s))) out.push(form)
  }
  yield
  const decks = features.filter((f) => f.kind !== 'building' && f.vertical?.structure === 'bridge' && f.ring && f.ring.length > 1 && f.style.railKind !== 'platform')
    .map((f) => { const line = f.ring!.map(L.toLocal), h = f.kind === 'rail' ? 2.6 : (f.widthM ?? 4) / 2 + 0.6; return { id: f.id, line, h, x0: Math.min(...line.map((p) => p.x)) - h, x1: Math.max(...line.map((p) => p.x)) + h, y0: Math.min(...line.map((p) => p.y)) - h, y1: Math.max(...line.map((p) => p.y)) + h } })
  const overAt = (p: V, above: number): number => {
    let low = Infinity
    for (const d of decks) {
      if (p.x < d.x0 || p.x > d.x1 || p.y < d.y0 || p.y > d.y1 || !d.line.some((b, i) => i > 0 && toSegment(p, d.line[i - 1], b) < d.h + 2)) continue
      const z = levelAt(d.id, p)?.z
      if (z !== undefined && z > above) low = Math.min(low, z - 1.2)
    }
    return low
  }
  yield
  // In detail every platform on the ground is drawn whole (platforms/); simply, it is a slab and here its roof.
  if (detailed) return { raised: out, grade: [], strips: gradeStrips(features, L.toLocal, levelAt, overAt, L.groundM, (r) => baseOf(L, r)).filter((p) => !p.at.some((q) => L.excluded(q))) }
  return { raised: out, grade: shelteredForms(features, L.toLocal, levelAt, overAt).filter((f) => !f.sections.some((s) => L.excluded(s))), strips: [] }
}

export function* raisedStationSteps(features: ReadonlyArray<OsmFeature>, opts: StreetFurnitureOptions & { quality?: string }): Steps<RaisedStationLayer | null> {
  const L = localFrame(opts), detailed = opts.quality !== 'simple'
  const { raised: forms, grade, strips } = yield* raisedStationForms(features, opts, detailed)
  // Columns between the tracks under a building that stands over them.
  const piers = detailed ? piersUnder(features, L.toLocal).filter((p) => !L.excluded(p)).map((p) => { return { ...p, lo: L.groundM(p), hi: baseOf(L, p.under) + OVER_WIRE_M } }) : []
  const ceilings = detailed ? features.filter((f) => f.style.overTracks && f.ring).map((f) => { const ring = f.ring!.map(L.toLocal); return { ring, holes: (f.holes ?? []).map((h) => h.map(L.toLocal)), z: baseOf(L, ring) + f.height.minHeightM, ...(f.style.stationHall ? { bandM: f.height.heightM - f.height.minHeightM } : {}) } }).filter((c) => !c.ring.some((p) => L.excluded(p))) : []
  const fronts = detailed ? frontsOf(features, L.toLocal).filter((f) => !L.excluded(f)).map((f) => ({ ...f, z: L.groundM({ x: f.x + Math.cos(f.out) * 0.8, y: f.y + Math.sin(f.out) * 0.8 }) })) : []
  const roofs = detailed ? stationRoofs(features, L.toLocal, hashOf).filter((r) => !r.ring.some((p) => L.excluded(p))).map((r) => ({
    cells: r.cells, z: baseOf(L, r.ring) + r.f.height.heightM,
  })) : []
  if (!forms.length && !grade.length && !strips.length && !piers.length && !fronts.length && !roofs.length) return null
  const facts = new Map(features.filter((f) => f.style.platformFacts).map((f) => [f.id, f.style.platformFacts!]))
  const stairs = new Map(features.filter((f) => f.style.platformStairs).map((f) => [f.id, f.style.platformStairs!]))
  const solids = new Solids(), glass = new Solids(), ranges: RaisedStationLayer['ranges'] = []
  const groundAt = (p: V): number => L.groundM(p)
  const steps = features.filter((f) => f.kind === 'road' && f.style.accessKind && (f.ring || f.point)).flatMap((f) => (f.ring ?? [f.point!]).map(L.toLocal))
  for (const form of forms) {
    yield
    const from = solids.pos.length / 3, S = new Sweep(form, solids), top = form.levels[form.levels.length - 1], step = form.sections[1].s - form.sections[0].s
    const plan = streetPlan(features, L.toLocal, form.sections.filter((_, i) => i % 5 === 0), 60)
    form.levels.forEach((lv, k) => {
      const wells = new Map<PlatformBand, Well[]>()
      const floor = k ? null : form.concourse
      for (const band of lv.platforms) {
        // Where its stairs are mapped, those; else two as they usually are.
        const w = floor && !(detailed && stairs.has(band.id ?? '')) ? wellsOf(band, lv.platformZ[band.from] - floor.floorZ, step).filter((x) => x.from > floor.from + 1 && x.to < floor.to - 1) : []
        wells.set(band, w)
        if (detailed) strips.push(bandStrip(form, lv, band, w, facts.get(band.id ?? ''), lv === top && form.roof === 'canopies')); else drawPlatform(S, lv, band, w)
        if (floor) for (const x of w) drawWell(S, glass, lv, x, floor.floorZ, detailed)
      }
      drawTrackDeck(S, lv, [...wells.values()].flat(), TRACK_DECK_M)
      if (lv !== top) drawSides(S, glass, lv, 2.1, detailed)
    })
    yield
    if (form.concourse) drawConcourse(S, glass, form, detailed)
    if (form.groundFloor) drawGroundFloor(S, glass, form, plan)
    drawColumns(S, form, plan)
    if (form.roof === 'vault') drawVault(S, glass, form, top, detailed); else { if (!detailed) drawCanopies(S, glass, top); drawSides(S, glass, top, 1, detailed) }
    for (const st of streetStairs(form, plan, groundAt, steps)) if (!L.excluded(st.foot)) drawStreetStair(solids, glass, st, groundAt, detailed)
    ranges.push({ start: from, end: solids.pos.length / 3, id: form.building ?? form.id })
  }
  // Platforms on the ground keep their slab; only the roof was missing.
  for (const form of grade) {
    yield
    const from = solids.pos.length / 3, S = new Sweep(form, solids)
    drawCanopies(S, glass, form.levels[0])
    ranges.push({ start: from, end: solids.pos.length / 3, id: form.id })
  }
  // A soffit is seen by light off the street, which no lamp of the scene stands for. Turned
  // to the sky it caught the sun through the roof, in stripes; so it looks down, and lighter.
  for (const s of [solids, glass]) for (let i = 0; i < s.nor.length; i += 3) {
    if (s.nor[i + 2] < -0.6) for (let k = 0; k < 3; k++) if (s.col[i + k] < 1.5) s.col[i + k] *= 1.7
  }
  const group = L.group('osm-raised-stations')
  group.userData.approximate = true
  if (solids.pos.length) {
    const mesh = new THREE.Mesh(solidsGeometry(solids), createBarrierMaterial())
    mesh.name = 'osm-raised-station'
    mesh.userData.pickRanges = ranges
    group.add(mesh)
  }
  if (glass.pos.length) {
    const panes = new THREE.Mesh(geometryOf({ position: [glass.pos, 3], normal: [glass.nor, 3], color: [glass.col, 3] }), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.18, metalness: 0.35 }))
    panes.name = 'osm-raised-station-glass'
    group.add(panes)
  }
  for (const p of strips) { const mapped = stairs.get(p.id); if (mapped) p.stairs = stairsOn(p, mapped, L.toLocal) }
  // A lift to a footbridge is drawn with that bridge.
  const shafts = detailed ? features.filter((f) => f.style.platformLift && f.point && !(opts.vertical && connectedDeck(new THREE.Vector2(L.origin.nx + L.toLocal(f.point).x * L.mToN, L.origin.ny + L.toLocal(f.point).y * L.mToN), features, opts.vertical, L.mToN))) : []
  if (shafts.length) for (const p of strips) { const own = shafts.filter((f) => f.style.platformLift === p.id); if (own.length) p.lifts = liftsOn(p, own.map((f) => f.point!), L.toLocal) }
  const platforms = yield* platformLayerSteps(strips, piers, fronts, roofs, ceilings)
  if (platforms) group.add(...platforms.objects)
  return { object: group, forms, triangles: (solids.pos.length + glass.pos.length) / 9 + (platforms?.triangles ?? 0), ranges }
}
