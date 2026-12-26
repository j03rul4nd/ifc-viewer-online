// ─── platform-strip ───────────────────────────────────────────────────────────
// A PLATFORM AS WHAT IT IS: something long beside a track.
//
// An outline has no along and no across, so it can carry a colour and nothing
// else. Cut across its track every few metres it is a strip: two edges, a height,
// a track at one side or both, a roof from here to there. Everything that is
// drawn on a platform (platform-body) and everything that stands on it
// (platform-fit) is placed in that frame, so it bends with the line.
//
// Raised stations have theirs already (station-form); this makes the same strip
// of a platform on the ground, from its outline and the tracks beside it.
//
// PURE. Metres, x east, y north, z up.

import type { LatLonPoint, OsmFeature } from '../osm-features'
import { chainsOf, cuts, inRing, type LevelAt, type PlatformBand, type StationForm, type TrackLevel, type V } from '../station-form'
import { besides, planOf } from '../station-platforms'
import type { PlatformFacts } from './platform-facts'

/** Stairs down to a hall: where the floor is left open. Metres along, and offsets across. */
export interface StripWell { from: number; to: number; right: number; left: number }
/** Mapped stairs: along, across, which way they go from the platform's level (`dir`, along the strip), and whether that is up. */
export interface StripStair extends StripWell { dir: 1 | -1; up: boolean; /** 0 stairs, 1 an escalator, 2 and 3 both, the escalator on the left or the right. */ kind: 0 | 1 | 2 | 3 }
/** A mapped lift, up to `clearM` over the floor. */
export interface StripLift extends StripWell { clearM: number }
/** One cut across: its middle, the way the strip runs, its height and half widths (`right` is negative). */
export interface StripAt { s: number; x: number; y: number; ux: number; uy: number; z: number; foot: number; right: number; left: number; onRight: boolean; onLeft: boolean }
export interface PlatformStrip {
  id: string
  at: StripAt[]
  wired: boolean
  /** Where it has a roof of its own, and where another one is over it. Metres along. */
  roofs: Array<[number, number]>
  under: Array<[number, number]>
  wells: StripWell[]
  stairs?: StripStair[]
  lifts?: StripLift[]
  /** On a deck that is drawn elsewhere: it has no wall down to the ground. */
  raised: boolean
  /** A kerb beside a tram. */
  low: boolean
  facts: PlatformFacts
  /** Same for the platforms of one station: they were built together. */
  family: number
  /** Where a building stands over it, and how high over the floor that begins. */
  halls?: Array<{ from: number; to: number; clearM: number }>
}

const STEP_M = 4
/** The strip has to be the platform: of its outline it covers at least this. */
const LIKE = 0.86
const MIN_M = 14
/** Rail head over the level of its way less the platform's own reference, as station-platforms has it. */
const BED_M = 0.4

export const lengthOf = (p: PlatformStrip): number => p.at[p.at.length - 1].s
export const hashOf = (s: string): number => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0 }
/** 0 to 1, the same every time for the same thing. */
export const chance = (seed: number, k: number): number => { let h = Math.imul(seed ^ Math.imul(k + 1, 0x9e3779b1), 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 }

/** The strip at any point along it. */
export function stripAt(p: PlatformStrip, s: number): StripAt {
  const l = p.at
  let i = 1
  while (i < l.length - 1 && l[i].s < s) i++
  const a = l[i - 1], b = l[i], t = Math.max(0, Math.min(1, (s - a.s) / (b.s - a.s || 1))), m = (k: 'x' | 'y' | 'z' | 'foot' | 'right' | 'left'): number => a[k] + (b[k] - a[k]) * t
  const ux = a.ux + (b.ux - a.ux) * t, uy = a.uy + (b.uy - a.uy) * t, n = Math.hypot(ux, uy) || 1, near = t < 0.5 ? a : b
  return { s, x: m('x'), y: m('y'), ux: ux / n, uy: uy / n, z: m('z'), foot: m('foot'), right: m('right'), left: m('left'), onRight: near.onRight, onLeft: near.onLeft }
}
export const inside = (list: ReadonlyArray<readonly [number, number]>, s: number): boolean => list.some(([a, b]) => s >= a && s <= b)

const FADE_M = 3.5
/** How much roof is over the strip at `s`, on its middle line. */
export function coverAt(p: PlatformStrip, s: number): number {
  if (inside(p.under, s)) return 0.95
  let k = 0
  for (const [a, b] of p.roofs) k = Math.max(k, Math.min(1, Math.max(0, Math.min(s - a + 1, b + 1 - s) / FADE_M)))
  return k
}

/** Take the shaking of a hand-drawn edge out of it, never outwards: the track is there. */
function steady(v: number[], out: 1 | -1): number[] {
  for (let k = 0; k < 5; k++) {
    const soft = v.map((x, i) => (i === 0 || i === v.length - 1 ? x : (v[i - 1] + 2 * x + v[i + 1]) / 4))
    // A true jog, where a stair begins or a platform narrows, is not a shake.
    v = v.map((x, i) => (Math.abs(x - soft[i]) > 0.35 ? x : out > 0 ? Math.min(x, soft[i]) : Math.max(x, soft[i])))
  }
  return v
}

/** The strip of one platform of a raised station. */
export function bandStrip(form: StationForm, lv: TrackLevel, band: PlatformBand, wells: ReadonlyArray<{ from: number; to: number; right: number; left: number }>, facts: PlatformFacts | undefined, roofed: boolean): PlatformStrip {
  const s0 = form.sections[band.from].s, right = steady(band.right, -1), left = steady(band.left, 1)
  const at = right.map((r, k): StripAt => {
    const i = band.from + k, q = form.sections[i], d = (r + left[k]) / 2, h = (left[k] - r) / 2
    return { s: q.s - s0, x: q.x - q.uy * d, y: q.y + q.ux * d, ux: q.ux, uy: q.uy, z: lv.platformZ[i], foot: lv.railZ[i] - 0.8, right: -h, left: h, onRight: band.trackRight, onLeft: band.trackLeft }
  })
  const L = at[at.length - 1].s, inset = Math.min(14, L * 0.07)
  return {
    id: band.id ?? form.id, at, wired: lv.wired, raised: true, low: false, facts: facts ?? { numbers: [], ...(form.name ? { name: form.name } : {}) }, family: hashOf(form.name ?? form.id),
    roofs: roofed ? [[inset, L - inset]] : [], under: roofed ? [] : [[0, L]],
    wells: wells.map((w) => { const k = w.from - band.from, d = (right[k] + left[k]) / 2; return { from: form.sections[w.from].s - s0, to: form.sections[w.to].s - s0, right: w.right - d, left: w.left - d } }),
  }
}

const areaOf = (r: ReadonlyArray<V>): number => Math.abs(r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p.x * q.y - q.x * p.y }, 0)) / 2

/** Where a platform is cut by a line across: the piece the last cut was in, small gaps closed. */
function span(c: number[], was: [number, number] | null): [number, number] | null {
  const parts: Array<[number, number]> = []
  for (let i = 0; i + 1 < c.length; i += 2) { const last = parts[parts.length - 1]; if (last && c[i] - last[1] < 1.2) last[1] = c[i + 1]; else parts.push([c[i], c[i + 1]]) }
  if (!parts.length) return null
  const over = (p: [number, number]): number => (was ? Math.min(p[1], was[1]) - Math.max(p[0], was[0]) : 0) * 10 + p[1] - p[0]
  return parts.reduce((a, b) => (over(b) > over(a) ? b : a))
}

/** The strips of every platform that lies on the ground and is not part of a raised station. Heights are zero. */
export function gradePlans(features: ReadonlyArray<OsmFeature>, toLocal: (p: LatLonPoint) => V): Array<{ f: OsmFeature; strip: PlatformStrip; /** The way and the point of the track it is as high as, per cut. */ rail: Array<{ id: string; p: V }> }> {
  const out: ReturnType<typeof gradePlans> = []
  for (const b of besides(features, toLocal)) {
    const f = b.f
    if (f.style.raisedStation || !b.tracks.length || f.style.platformTracks?.length === 0) continue
    const chains = chainsOf(b.tracks.map((t) => ({ id: t.f.id, line: t.f.ring!.map(toLocal) })))
    const run = (c: { pieces: string[] }): number => c.pieces.reduce((m, id) => m + (b.tracks.find((t) => t.f.id === id)?.m ?? 0), 0)
    const lead = chains.reduce((a, c) => (run(c) > run(a) ? c : a))
    const got = cutAlong(lead, b.ring)
    if (!got) continue
    const covered = got.reduce((a, q, i) => (i ? a + ((q.left - q.right + got[i - 1].left - got[i - 1].right) / 2) * (q.s - got[i - 1].s) : 0), 0)
    if (covered < areaOf(b.ring) * LIKE || covered > areaOf(b.ring) * 1.12) continue
    const r = steady(got.map((q) => q.right), -1), l = steady(got.map((q) => q.left), 1)
    got.forEach((q, i) => { q.right = r[i]; q.left = l[i] })
    const lines = b.tracks.map((t) => t.f.ring!.map(toLocal)), beside = (p: V): boolean => lines.some((l) => l.some((q, i) => i > 0 && offSegment(p, l[i - 1], q) < 3.4))
    const at = got.map((q): StripAt => {
      const P = (d: number): V => ({ x: q.x - q.uy * d, y: q.y + q.ux * d }), m = P((q.right + q.left) / 2), h = (q.left - q.right) / 2
      return { s: q.s, x: m.x, y: m.y, ux: q.ux, uy: q.uy, z: 0, foot: 0, right: -h, left: h, onRight: beside(P(q.right)), onLeft: beside(P(q.left)) }
    })
    const tram = b.tracks.every((t) => t.f.style.railSystem === 'tram')
    out.push({
      f, rail: got.map((q) => ({ id: q.id, p: { x: q.x, y: q.y } })),
      strip: {
        id: f.id, at, raised: false, low: tram, wells: [], roofs: [], under: [], wired: b.tracks.some((t) => t.f.style.overheadWire === true),
        facts: f.style.platformFacts ?? { numbers: [] }, family: hashOf(f.style.platformFacts?.name ?? f.id),
      },
    })
  }
  return out
}

const offSegment = (p: V, a: V, b: V): number => {
  const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy, t = l2 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2)) : 0
  return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t)
}

interface Cut { s: number; x: number; y: number; ux: number; uy: number; right: number; left: number; id: string }
/** Cut an outline across a track, from its one end to the other. */
function cutAlong(track: { line: V[]; seg: string[] }, ring: ReadonlyArray<V>): Cut[] | null {
  const { line } = track, along = [0]
  for (let i = 1; i < line.length; i++) along.push(along[i - 1] + Math.hypot(line[i].x - line[i - 1].x, line[i].y - line[i - 1].y))
  const total = along[along.length - 1], n = line.length
  const point = (s: number): V & { i: number } => {
    // Past the end of a track at its buffer stop the platform goes on.
    let i = 1
    while (i < n - 1 && along[i] < s) i++
    const t = (s - along[i - 1]) / (along[i] - along[i - 1] || 1)
    return { x: line[i - 1].x + (line[i].x - line[i - 1].x) * t, y: line[i - 1].y + (line[i].y - line[i - 1].y) * t, i }
  }
  const frame = (s: number): Cut => {
    const p = point(s), a = point(s - 9), b = point(s + 9), l = Math.hypot(b.x - a.x, b.y - a.y) || 1
    return { s, x: p.x, y: p.y, ux: (b.x - a.x) / l, uy: (b.y - a.y) / l, right: 0, left: 0, id: track.seg[p.i - 1] }
  }
  const cut = (s: number, was: [number, number] | null): [number, number] | null => {
    const q = frame(s), c = span(cuts({ ...q, groundZ: 0 }, ring, true, 60), was)
    return c && c[1] - c[0] > 0.5 ? c : null
  }
  // The longest run of cuts, a metre apart, from a little before the track to a little after.
  let from = NaN, best: [number, number] | null = null
  for (let s = -60; s <= total + 61; s += 1) {
    const hit = s <= total + 60 && cut(s, null) !== null
    if (hit && Number.isNaN(from)) from = s
    if (!hit && !Number.isNaN(from)) { if (!best || s - 1 - from > best[1] - best[0]) best = [from, s - 1]; from = NaN }
  }
  if (!best || best[1] - best[0] < MIN_M) return null
  // The very ends, to a few centimetres.
  const end = (good: number, bad: number): number => { for (let k = 0; k < 6; k++) { const m = (good + bad) / 2; if (cut(m, null)) good = m; else bad = m } return good }
  const s0 = end(best[0], best[0] - 1), s1 = end(best[1], best[1] + 1), steps = Math.max(3, Math.round((s1 - s0) / STEP_M)), out: Cut[] = []
  // From the middle out: there it is surely the platform and not a tip of it.
  const mid = steps >> 1, all: Array<[number, number] | null> = new Array(steps + 1).fill(null), S = (i: number): number => s0 + ((s1 - s0) * i) / steps
  all[mid] = cut(S(mid), null)
  for (let i = mid + 1; i <= steps; i++) all[i] = cut(S(i), all[i - 1])
  for (let i = mid - 1; i >= 0; i--) all[i] = cut(S(i), all[i + 1])
  for (let i = 0; i <= steps; i++) {
    const c = all[i]
    if (!c) { if (i === 0 || i === steps) continue; return null }
    out.push({ ...frame(S(i)), s: S(i) - s0, right: c[0], left: c[1] })
  }
  const o = out[0].s
  for (const q of out) q.s -= o
  return out.length > 3 ? out : null
}

/** Mark, in place, the platforms that are drawn as strips: the plain slab is left out (osm-scene). */
export function markStrips(features: ReadonlyArray<OsmFeature>): void {
  for (const p of gradePlans(features, planOf(features))) p.f.style.platformStrip = true
}

/** A platform's own height, people and the canopy's beams. */
const CANOPY_ROOM_M = 4.6
const MIN_ROOF_M = 9

/** The strips of the platforms on the ground, at their height, with the roofs the map gives them. */
export function gradeStrips(
  features: ReadonlyArray<OsmFeature>, toLocal: (p: LatLonPoint) => V, levelAt: LevelAt, overAt: (p: V, above: number) => number, groundAt: (p: V) => number,
  /** The ground a building with this outline stands on. */
  baseAt: (ring: ReadonlyArray<V>) => number = (r) => groundAt(r[0]),
): PlatformStrip[] {
  const roofs = features.filter((f) => f.kind === 'building' && f.ring && f.ring.length >= 3 && !f.style.raisedStation).map((f) => {
    const ring = f.ring!.map(toLocal)
    return { ring, over: f.style.overTracks ? f.height.minHeightM : 0, x0: Math.min(...ring.map((p) => p.x)), x1: Math.max(...ring.map((p) => p.x)), y0: Math.min(...ring.map((p) => p.y)), y1: Math.max(...ring.map((p) => p.y)) }
  })
  const covered = (p: V): boolean => roofs.some((r) => p.x > r.x0 && p.x < r.x1 && p.y > r.y0 && p.y < r.y1 && inRing(p, r.ring))
  const out: PlatformStrip[] = []
  for (const { f, strip, rail } of gradePlans(features, toLocal)) {
    const h = (f.style.platformHeightM ?? 0.55) + BED_M
    strip.at.forEach((q, i) => { const l = levelAt(rail[i].id, rail[i].p), bed = (l?.z ?? groundAt(rail[i].p)) + BED_M; q.z = bed - BED_M + h; q.foot = Math.min(bed - 0.35, groundAt(q) - 0.2) })
    const L = lengthOf(strip), over = strip.at.map((q) => covered(q) || overAt(q, q.z + 0.5) <= q.z + CANOPY_ROOM_M)
    const runs = (want: boolean): Array<[number, number]> => {
      const r: Array<[number, number]> = []
      for (let i = 0; i < over.length; i++) if (over[i] === want) { let e = i; while (e + 1 < over.length && over[e + 1] === want) e++; r.push([strip.at[i].s, strip.at[e].s]); i = e }
      return r
    }
    strip.under = runs(true)
    // Under a concourse there are columns and lamps of its own (platform-body, drawHall).
    strip.halls = strip.under.flatMap(([a, b]) => {
      const m = stripAt(strip, (a + b) / 2), r = roofs.find((x) => x.over && inRing(m, x.ring))
      return r && b - a > 8 ? [{ from: a, to: b, clearM: baseAt(r.ring) + r.over - m.z }] : []
    })
    if (f.style.sheltered) {
      // The roof of a stop is a shelter in its middle; that of a station leaves only the ends in the rain.
      const small = strip.low || L < 45
      strip.roofs = runs(false).map(([a, b]): [number, number] => {
        if (small) { const m = (a + b) / 2, half = Math.min(6, (b - a) * 0.3); return [m - half, m + half] }
        const inset = Math.min(8, (b - a) * 0.06)
        return [a + inset, b - inset]
      }).filter(([a, b]) => b - a >= (small ? 5 : MIN_ROOF_M))
    }
    out.push(strip)
  }
  return out
}
