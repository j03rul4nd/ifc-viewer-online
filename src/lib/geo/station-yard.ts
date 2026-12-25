// ─── station-yard ─────────────────────────────────────────────────────────────
// WHERE THE TRACKS OF A TERMINUS GO: into the hall, and up to a buffer stop.
//
// A station hall is mapped as a building and its tracks run on inside it. Drawn
// as they come, the rails hit a blank wall with windows. Two things are read
// from the map here, both pure geometry:
//
//   hall mouths   where surface tracks cross the outline of a building: one
//                 opening per row of neighbouring tracks, as wide as the row.
//   buffer stops  where a surface track ends short of another one.
//   canopies      the underside of a roof over platforms or tracks, which the
//                 building layer draws from above only, and columns down the
//                 middle of the platforms. Where columns stand is an estimate.
//
// The size of a mouth is an estimate from the trains that pass it. The wall is
// not cut: the inside is painted by a shader on a patch in front of it, the way
// the stairwells of metro-entrance are.
//
// planYard is PURE; the mesh is below it.

import * as THREE from 'three'
import type { LatLonPoint, OsmFeature } from './osm-features'
import { latLonToNormalized } from './geo-math'
import { localFrame, createBarrierMaterial, type StreetFurnitureOptions } from './street-furniture'
import { geometryOf, Solids, solidsGeometry, type P3, type RGB } from './street-solids'
import { drawnGroundM } from './ground-conform'
import type { PatchSamples } from './ground-samples'
import { runSliced, type SliceOptions } from './render-scheduler'
import type { Steps } from './steps'
import { sampleProfile } from './vertical-network'

type V = { x: number; y: number }

export interface HallMouth {
  /** Middle of the opening, on the wall. */
  x: number
  y: number
  /** Into the hall. */
  yaw: number
  widthM: number
  heightM: number
  /** Offsets of its tracks from the middle, to the left looking in. */
  tracks: number[]
  /** How far the hall goes on behind it. */
  depthM: number
  /** Tracks on a viaduct: whose height it is at, and that of the wall it is in. */
  raised?: { track: string; wallM: number }
}
export interface BufferStop { x: number; y: number; /** Along the track, away from the stop. */ yaw: number }
export interface Canopy { ring: V[]; holes: V[][]; /** Nothing says its roof is pitched. */ flat: boolean; /** Top of the roof over its lowest ground. */ heightM: number; posts: Post[] }
/** A column; its beam reaches `left` and `right` of it, across the platform. */
export interface Post { x: number; y: number; yaw: number; left: number; right: number }
export interface YardPlan { mouths: HallMouth[]; stops: BufferStop[]; canopies: Canopy[] }

/** Headroom of a railway with its wire. */
const MOUTH_M = 6.4
/** Lowest hall a train goes into. Halls are often drawn too low, from two storeys of offices. */
const HALL_MIN_M = 5.4
const TRACK_HALF_M = 2.3
/** Tracks farther apart than this have a pier between their openings. */
const ROW_GAP_M = 7.5
const MAX_MOUTHS = 60, MAX_STOPS = 120, MAX_CANOPIES = 80
const POST_EVERY_M = 12, BEAM_M = 6
/** The slab the building layer draws (building-mesh, openCanopy). */
const CANOPY_SLAB_M = 0.25
/** A roof wider than this lets daylight in from above. */
const ROOFLIGHT_FROM_M = 18
/** About a hundred metres of map. */
const ROOF_CELL = 2.5e-6

const keyOf = (p: LatLonPoint): string => `${p.lat.toFixed(7)},${p.lon.toFixed(7)}`

function inRing(p: V, ring: ReadonlyArray<V>): boolean {
  let hit = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i], b = ring[j]
    if ((a.y > p.y) !== (b.y > p.y) && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) hit = !hit
  }
  return hit
}

/** An outline without its jogs of under a metre: a wall is one wall, whatever its nodes. */
function straightened(ring: ReadonlyArray<V>, tol = 1): V[] {
  let far = 0, best = -1
  ring.forEach((p, i) => { const d = Math.hypot(p.x - ring[0].x, p.y - ring[0].y); if (d > best) { best = d; far = i } })
  const keep = new Set([0, far]), closed = [...ring, ring[0]]
  const split = (a: number, b: number): void => {
    const p = closed[a], q = closed[b], l = Math.hypot(q.x - p.x, q.y - p.y) || 1
    let at = -1, most = tol
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs((q.x - p.x) * (closed[i].y - p.y) - (q.y - p.y) * (closed[i].x - p.x)) / l
      if (d > most) { most = d; at = i }
    }
    if (at < 0) return
    keep.add(at); split(a, at); split(at, b)
  }
  split(0, far); split(far, ring.length)
  return [...keep].sort((a, b) => a - b).map((i) => ring[i])
}

/** Columns down the middle of a platform, clear of its edges. */
function postRow(ring: ReadonlyArray<V>): Array<V & { yaw: number }> {
  let best = 0, ux = 1, uy = 0
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length], l = Math.hypot(b.x - a.x, b.y - a.y)
    if (l > best) { best = l; ux = (b.x - a.x) / l; uy = (b.y - a.y) / l }
  })
  if (best < POST_EVERY_M) return []
  const along = ring.map((p) => p.x * ux + p.y * uy), from = Math.min(...along), to = Math.max(...along), out: Array<V & { yaw: number }> = []
  for (let s = from + POST_EVERY_M / 2; s < to && out.length < 60; s += POST_EVERY_M) {
    // The platform's width here, across its length: a curved one bends the row.
    const cuts: number[] = []
    ring.forEach((a, i) => {
      const j = (i + 1) % ring.length, b = ring[j], sa = along[i] - s, sb = along[j] - s
      if ((sa > 0) === (sb > 0)) return
      const t = sa / (sa - sb), x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t
      cuts.push(-x * uy + y * ux)
    })
    cuts.sort((a, b) => a - b)
    if (cuts.length !== 2 || cuts[1] - cuts[0] < 3) continue
    const d = (cuts[0] + cuts[1]) / 2
    out.push({ x: s * ux - d * uy, y: s * uy + d * ux, yaw: Math.atan2(uy, ux) })
  }
  return out
}

const atGrade = (f: OsmFeature): boolean => f.kind === 'rail' && !!f.ring && f.ring.length >= 2 && f.style.railKind !== 'platform'
  && (!f.vertical || ((f.vertical.structure === 'ground' || f.vertical.structure === 'covered') && (f.vertical.layer ?? 0) === 0))

/**
 * Is a point of the map under a building's roof? In the map's own units; the
 * outlines are only measured where their box is hit.
 */
export function hallTester(features: ReadonlyArray<OsmFeature>): (nx: number, ny: number) => boolean {
  const roofs = features.filter((f) => f.kind === 'building' && f.ring && f.ring.length >= 3).map((f) => {
    const ring = f.ring!.map((p) => { const n = latLonToNormalized(p.lat, p.lon); return { x: n.nx, y: n.ny } })
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
    for (const p of ring) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y) }
    return { ring, x0, x1, y0, y1 }
  })
  // Asked for every few metres of track, in a city of thousands of roofs.
  const cells = new Map<string, typeof roofs>()
  for (const r of roofs) for (let i = Math.floor(r.x0 / ROOF_CELL); i <= Math.floor(r.x1 / ROOF_CELL); i++) for (let j = Math.floor(r.y0 / ROOF_CELL); j <= Math.floor(r.y1 / ROOF_CELL); j++) {
    const k = `${i}:${j}`, had = cells.get(k)
    if (had) had.push(r); else cells.set(k, [r])
  }
  return (x, y) => (cells.get(`${Math.floor(x / ROOF_CELL)}:${Math.floor(y / ROOF_CELL)}`) ?? []).some((r) => x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1 && inRing({ x, y }, r.ring))
}

/** Mouths of station halls and buffer stops, in local metres. */
export function* planYardSteps(features: ReadonlyArray<OsmFeature>, toLocal: (p: LatLonPoint) => V): Steps<YardPlan> {
  const out: YardPlan = { mouths: [], stops: [], canopies: [] }
  const lines = features.filter((f) => f.kind === 'rail' && f.ring && f.ring.length >= 2 && f.style.railKind !== 'platform')
  const surface = lines.filter(atGrade)
  // A viaduct goes into a building as a street-level line does, some metres up.
  const aloft = lines.filter((f) => f.vertical?.structure === 'bridge' && f.style.railSystem !== 'tram')
  if (surface.length + aloft.length === 0) return out
  yield

  // ── Buffer stops ────────────────────────────────────────────────────────────
  // A track end is a stop when no other track touches it and there is a platform
  // beside it: elsewhere it is as likely the edge of what was mapped.
  const touched = new Map<string, number>()
  for (const f of lines) for (const p of f.ring!) touched.set(keyOf(p), (touched.get(keyOf(p)) ?? 0) + 1)
  const platforms = features.filter((f) => f.kind === 'rail' && f.style.railKind === 'platform' && f.ring && f.ring.length >= 3 && (f.vertical?.layer ?? 0) >= 0)
    .map((f) => f.ring!.map(toLocal))
  const near = (p: V, rings: V[][], reach: number): boolean => rings.some((r) => r.some((a, i) => {
    const b = r[(i + 1) % r.length], dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy
    const t = l2 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2)) : 0
    return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t) < reach
  }))
  // At the wall of a hall the track goes on inside, whether or not that is mapped.
  const walls = features.filter((f) => f.kind === 'building' && f.ring && f.ring.length >= 3).map((f) => f.ring!.map(toLocal))
    .filter((r) => platforms.some((q) => Math.hypot(q[0].x - r[0].x, q[0].y - r[0].y) < 600))
  for (const f of surface) {
    if (f.style.railSystem === 'tram' || out.stops.length >= MAX_STOPS) continue
    yield
    for (const [end, next] of [[f.ring![0], f.ring![1]], [f.ring![f.ring!.length - 1], f.ring![f.ring!.length - 2]]] as const) {
      if (touched.get(keyOf(end)) !== 1) continue
      const p = toLocal(end), q = toLocal(next)
      if (Math.hypot(q.x - p.x, q.y - p.y) < 0.5 || !near(p, platforms, 14) || near(p, walls, 3)) continue
      out.stops.push({ ...p, yaw: Math.atan2(q.y - p.y, q.x - p.x) })
    }
  }

  // ── Canopies ────────────────────────────────────────────────────────────────
  const rows = platforms.map(postRow)
  const under = [...surface.map((f) => f.ring!.map(toLocal)), ...platforms]
  for (const f of features) {
    if (f.kind !== 'building' || !f.style.openCanopy || f.style.raisedStation || !f.ring || f.ring.length < 3 || out.canopies.length >= MAX_CANOPIES) continue
    yield
    const ring = f.ring.map(toLocal), holes = (f.holes ?? []).map((h) => h.map(toLocal))
    const covered = (p: V): boolean => inRing(p, ring) && !holes.some((h) => inRing(p, h))
    const posts = rows.flat().filter(covered).map((p): Post => {
      const reach = (side: number): number => {
        let d = 0
        while (d < BEAM_M && covered({ x: p.x - Math.sin(p.yaw) * side * (d + 0.5), y: p.y + Math.cos(p.yaw) * side * (d + 0.5) })) d += 0.5
        return d
      }
      return { ...p, left: reach(1), right: reach(-1) }
    })
    if (posts.length === 0 && !under.some((l) => l.some((a, i) => {
      const b = l[Math.min(i + 1, l.length - 1)], n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 8))
      for (let k = 0; k < n; k++) if (covered({ x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n })) return true
      return false
    }))) continue
    out.canopies.push({ ring, holes, flat: !f.style.roofTagged || (f.style.roofShape ?? 'flat') === 'flat', heightM: f.height.heightM, posts })
  }

  // ── Where tracks go into a hall ─────────────────────────────────────────────
  const tracks = [...surface.map((f) => ({ line: f.ring!.map(toLocal), id: '' })), ...aloft.map((f) => ({ line: f.ring!.map(toLocal), id: f.id }))]
  for (const f of features) {
    if (f.kind !== 'building' || !f.ring || f.ring.length < 3 || f.style.openCanopy || f.style.raisedStation) continue
    if ((f.height.minHeightM ?? 0) > 0.5 || f.height.heightM < HALL_MIN_M) continue
    const drawn = f.ring.map(toLocal), ring = straightened(drawn)
    if (ring.length < 3) continue
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
    for (const p of ring) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y) }
    if (Math.max(x1 - x0, y1 - y0) < 30) continue
    yield
    /** By wall: where along it. */
    const walls = new Map<number, number[]>(), aloftOn = new Map<number, string>(), n = ring.length
    for (const { line: t, id } of tracks) for (let k = 1; k < t.length; k++) {
      const a = t[k - 1], b = t[k]
      if (Math.max(a.x, b.x) < x0 || Math.min(a.x, b.x) > x1 || Math.max(a.y, b.y) < y0 || Math.min(a.y, b.y) > y1) continue
      for (let i = 0; i < ring.length; i++) {
        const p = ring[i], q = ring[(i + 1) % ring.length]
        const den = (b.x - a.x) * (q.y - p.y) - (b.y - a.y) * (q.x - p.x), len = Math.hypot(q.x - p.x, q.y - p.y)
        // Square enough to the wall: a track that grazes one goes through no door.
        if (len < 4 || Math.abs(den) < 0.6 * len * Math.hypot(b.x - a.x, b.y - a.y)) continue
        const u = ((p.x - a.x) * (q.y - p.y) - (p.y - a.y) * (q.x - p.x)) / den
        const v = ((p.x - a.x) * (b.y - a.y) - (p.y - a.y) * (b.x - a.x)) / den
        // Tracks are often mapped to end on a node of the wall itself.
        const slack = 0.8 / Math.hypot(b.x - a.x, b.y - a.y)
        if (u < -slack || u > 1 + slack || v < 0 || v > 1) continue
        const w = id ? i + n : i, list = walls.get(w)
        if (id) aloftOn.set(w, aloftOn.get(w) ?? id)
        if (list) list.push(v * len); else walls.set(w, [v * len])
      }
    }
    const side = ring.reduce((s, p, i) => { const q = ring[(i + 1) % ring.length]; return s + p.x * q.y - q.x * p.y }, 0) > 0 ? 1 : -1
    for (const [w, all] of walls) {
      const i = w % n, track = aloftOn.get(w)
      // Two ways meeting at the wall are one track.
      const hits = all.sort((a, b) => a - b).filter((h, k) => k === 0 || h - all[k - 1] > 1)
      const p = ring[i], q = ring[(i + 1) % ring.length], len = Math.hypot(q.x - p.x, q.y - p.y)
      const ux = (q.x - p.x) / len, uy = (q.y - p.y) / len
      const inward = Math.atan2(ux * side, -uy * side)
      for (let from = 0; from < hits.length && out.mouths.length < MAX_MOUTHS;) {
        let to = from
        while (to + 1 < hits.length && hits[to + 1] - hits[to] < ROW_GAP_M) to++
        const s0 = Math.max(0.4, hits[from] - TRACK_HALF_M), s1 = Math.min(len - 0.4, hits[to] + TRACK_HALF_M)
        const mid = (s0 + s1) / 2
        if (s1 - s0 > 3) {
          // Clear of the jogs that were straightened out.
          let out1 = 0
          for (const d of drawn) {
            const along = (d.x - p.x) * ux + (d.y - p.y) * uy, off = ((d.x - p.x) * uy - (d.y - p.y) * ux) * side
            if (along > s0 - 2 && along < s1 + 2 && off < 2) out1 = Math.max(out1, off)
          }
          const at = { x: p.x + ux * mid - Math.cos(inward) * out1, y: p.y + uy * mid - Math.sin(inward) * out1 }
          // The other wall of the hall, straight ahead.
          let depth = 8
          while (depth < 160 && inRing({ x: at.x + Math.cos(inward) * depth, y: at.y + Math.sin(inward) * depth }, ring)) depth += 8
          out.mouths.push({
            ...at, yaw: inward, widthM: s1 - s0, heightM: Math.min(MOUTH_M, f.height.heightM - 0.8), depthM: depth,
            tracks: [...new Set(hits.slice(from, to + 1).map((h) => Math.round((mid - h) * side * 10) / 10))],
            ...(track ? { raised: { track, wallM: f.height.heightM } } : {}),
          })
        }
        from = to + 1
      }
    }
  }
  return out
}

// ── Meshes ────────────────────────────────────────────────────────────────────

export interface YardLayer { object: THREE.Group; plan: YardPlan; triangles: number }

const FRAME: RGB = [0.3, 0.31, 0.32], LINTEL: RGB = [0.62, 0.61, 0.58], SOFFIT: RGB = [1.05, 1.03, 0.98], LIGHT: RGB = [2.6, 2.5, 2.3]
const RED: RGB = [0.62, 0.07, 0.05], WHITE: RGB = [0.86, 0.86, 0.84], STEEL: RGB = [0.2, 0.21, 0.22]
const PANE: RGB = [0.3, 0.38, 0.43], SKY: RGB = [1.7, 1.85, 2]

/** Mouths and buffer stops; null where there is neither. `undefined` means cancelled. */
export function buildYardLayerSliced(
  features: ReadonlyArray<OsmFeature>, opts: StreetFurnitureOptions & { groundGrid?: PatchSamples | null; quality?: string }, slice: SliceOptions = {},
): Promise<YardLayer | null | undefined> {
  return runSliced(yardLayerSteps(features, opts), slice)
}

/** Where a line `off` to the left of the origin, along `u`, runs inside an outline and out of its holes. */
export function chordsOf(rings: ReadonlyArray<ReadonlyArray<V>>, u: V, off: number): Array<[number, number]> {
  const cuts: number[] = []
  for (const ring of rings) for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], da = a.y * u.x - a.x * u.y - off, db = b.y * u.x - b.x * u.y - off
    if ((da > 0) === (db > 0)) continue
    const t = da / (da - db)
    cuts.push((a.x + (b.x - a.x) * t) * u.x + (a.y + (b.y - a.y) * t) * u.y)
  }
  cuts.sort((a, b) => a - b)
  const out: Array<[number, number]> = []
  for (let i = 0; i + 1 < cuts.length; i += 2) out.push([cuts[i], cuts[i + 1]])
  return out
}

/** The top of a roof over platforms: its edge, the joints of the sheets, and rooflights if it is wide. */
function roofTop(solids: Solids, k: Canopy, z: number): void {
  const rings = [k.ring, ...k.holes]
  let yaw = 0, long = 0
  // Along the platforms, or along its longest side.
  for (let i = 0; i < k.ring.length; i++) { const a = k.ring[i], b = k.ring[(i + 1) % k.ring.length], l = Math.hypot(b.x - a.x, b.y - a.y); if (l > long) { long = l; yaw = Math.atan2(b.y - a.y, b.x - a.x) } }
  if (k.posts.length) yaw = k.posts[k.posts.length >> 1].yaw
  const u = { x: Math.cos(yaw), y: Math.sin(yaw) }, v = { x: -u.y, y: u.x }
  const along = k.ring.map((p) => p.x * u.x + p.y * u.y), across = k.ring.map((p) => p.y * u.x - p.x * u.y)
  const s0 = Math.min(...along), s1 = Math.max(...along), t0 = Math.min(...across), t1 = Math.max(...across)
  for (const ring of rings) for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], l = Math.hypot(b.x - a.x, b.y - a.y)
    if (l < 0.4) continue
    solids.at(a.x, a.y, Math.atan2(b.y - a.y, b.x - a.x))
    solids.box(0, -0.12, z - 0.1, l, 0.12, z + 0.22, STEEL)
  }
  const step = Math.max(6, (s1 - s0) / 60)
  for (let s = s0 + step / 2; s < s1; s += step) for (const [a, b] of chordsOf(rings, v, -s)) {
    if (b - a < 1.5) continue
    // Along `v` the offset to the left is minus the way along `u`.
    solids.at(u.x * s + v.x * a, u.y * s + v.y * a, yaw + Math.PI / 2)
    solids.box(0.15, -0.06, z, b - a - 0.15, 0.06, z + 0.07, FRAME)
  }
  if (t1 - t0 < ROOFLIGHT_FROM_M) return
  const rows = Math.max(1, Math.round((t1 - t0) / 13)), gap = (t1 - t0) / rows
  let left = 240
  for (let r = 0; r < rows; r++) {
    const mid = t0 + (r + 0.5) * gap, sides = [chordsOf(rings, u, mid - 1.3), chordsOf(rings, u, mid + 1.3)]
    for (const [a, b] of chordsOf(rings, u, mid)) {
      const from = Math.max(a, ...sides.map((c) => c.find(([p, q]) => q > a && p < b)?.[0] ?? Infinity)) + 2
      const to = Math.min(b, ...sides.map((c) => c.find(([p, q]) => q > a && p < b)?.[1] ?? -Infinity)) - 2
      const n = Math.floor((to - from) / 18)
      for (let i = 0; i < Math.max(n, to - from > 6 ? 1 : 0) && left-- > 0; i++) {
        const w = (to - from) / Math.max(n, 1), x0 = from + i * w + 1.5, x1 = from + (i + 1) * w - 1.5
        solids.at(u.x * x0 + v.x * mid, u.y * x0 + v.y * mid, yaw)
        const L = x1 - x0, h = z + 0.12, ridge = z + 0.75
        solids.box(0, -1.2, z, L, 1.2, h, FRAME)
        solids.quad([0, -1.1, h], [L, -1.1, h], [L, 0, ridge], [0, 0, ridge], PANE)
        solids.quad([L, 1.1, h], [0, 1.1, h], [0, 0, ridge], [L, 0, ridge], PANE)
        solids.tri([0, 1.1, h], [0, -1.1, h], [0, 0, ridge], PANE)
        solids.tri([L, -1.1, h], [L, 1.1, h], [L, 0, ridge], PANE)
        // The sky through it, from the platform.
        solids.quad([0, 1.1, z - CANOPY_SLAB_M - 0.03], [L, 1.1, z - CANOPY_SLAB_M - 0.03], [L, -1.1, z - CANOPY_SLAB_M - 0.03], [0, -1.1, z - CANOPY_SLAB_M - 0.03], SKY)
      }
    }
  }
}

export function* yardLayerSteps(
  features: ReadonlyArray<OsmFeature>, opts: StreetFurnitureOptions & { groundGrid?: PatchSamples | null; quality?: string },
): Steps<YardLayer | null> {
  const L = localFrame(opts)
  const whole = yield* planYardSteps(features, L.toLocal)
  const plan: YardPlan = { mouths: whole.mouths.filter((m) => !L.excluded(m)), stops: whole.stops.filter((m) => !L.excluded(m)),
    canopies: whole.canopies.filter((c) => !c.ring.some((p) => L.excluded(p))) }
  if (plan.mouths.length + plan.stops.length + plan.canopies.length === 0) return null
  const ground = (x: number, y: number): number => {
    const nx = L.origin.nx + x * L.mToN, ny = L.origin.ny + y * L.mToN
    return (opts.groundGrid ? L.frame.zAtElevationM(drawnGroundM(opts.groundGrid, nx, ny)) : L.frame.groundZ(nx, ny)) / L.mToN
  }
  const solids = new Solids()
  const pos: number[] = [], nor: number[] = [], hole: number[] = [], dim: number[] = [], rail: number[] = [], axis: number[] = []
  for (const m of plan.mouths) {
    yield
    const c = Math.cos(m.yaw), s = Math.sin(m.yaw), w = m.widthM / 2
    let z = ground(m.x - c, m.y - s) + 0.1
    if (m.raised) {
      const p = opts.vertical?.get(m.raised.track)
      if (!p) continue
      const at = sampleProfile(p).sample(L.origin.nx + m.x * L.mToN, L.origin.ny + m.y * L.mToN), rise = at.elevationM - at.groundM
      // A wall lower than the train is a roof the line passes over.
      if (m.raised.wallM < rise + 5) continue
      z += rise
      m.heightM = Math.min(MOUTH_M, m.raised.wallM - rise - 0.6)
    }
    const sorted = [...m.tracks].sort((a, b) => a - b), gap = sorted.length > 1 ? (sorted[sorted.length - 1] - sorted[0]) / (sorted.length - 1) : 1e3
    for (const [y, h] of [[w, 0], [-w, 0], [-w, m.heightM], [w, 0], [-w, m.heightM], [w, m.heightM]]) {
      pos.push(m.x - c * 0.3 - s * y, m.y - s * 0.3 + c * y, z + h)
      nor.push(-c, -s, 0)
      hole.push(0, y, h); dim.push(m.depthM, m.widthM, m.heightM, sorted.length); rail.push(sorted[0], gap); axis.push(c, s)
    }
    // The frame looks out of the hall: x is outwards.
    solids.at(m.x, m.y, m.yaw + Math.PI)
    for (const y of [-w, w]) solids.box(0, y - 0.3, z - 0.6, 0.55, y + 0.3, z + m.heightM, FRAME)
    solids.box(0, -w - 0.3, z + m.heightM, 0.65, w + 0.3, z + m.heightM + 0.7, LINTEL)
    solids.box(0.65, -w - 0.3, z + m.heightM, 0.71, w + 0.3, z + m.heightM + 0.12, STEEL)
  }
  for (const b of plan.stops) {
    yield
    const z = ground(b.x, b.y) + 0.12
    solids.at(b.x, b.y, b.yaw)
    for (const y of [-0.78, 0.78]) {
      solids.box(-0.12, y - 0.09, z, 0.12, y + 0.09, z + 1.25, STEEL)
      // The strut that takes the push, behind the post.
      const f = (yy: number): P3[] => [[-1.7, yy, z], [-1.5, yy, z], [0, yy, z + 1.0], [-0.12, yy, z + 1.12]]
      const a = f(y - 0.06), e = f(y + 0.06)
      solids.quad(a[0], a[1], a[2], a[3], STEEL); solids.quad(e[3], e[2], e[1], e[0], STEEL); solids.quad(a[3], e[3], e[0], a[0], STEEL)
    }
    for (let k = 0; k < 6; k++) {
      const y0 = -1.2 + k * 0.4
      solids.box(0.12, y0, z + 0.86, 0.24, y0 + 0.4, z + 1.2, k % 2 ? WHITE : RED)
    }
  }
  for (const k of plan.canopies) {
    yield
    const base = L.frame.groundRangeM(k.ring.map((p) => ({ x: L.origin.nx + p.x * L.mToN, y: L.origin.ny + p.y * L.mToN }))).minM
    const z = L.frame.zAtElevationM(base) / L.mToN + k.heightM - CANOPY_SLAB_M
    const to2 = (r: V[]): THREE.Vector2[] => r.map((p) => new THREE.Vector2(p.x, p.y))
    let faces: number[][] = []
    try { faces = THREE.ShapeUtils.triangulateShape(to2(k.ring), k.holes.map(to2)) } catch { /* a crossed outline: from below it stays open */ }
    const all = [...k.ring, ...k.holes.flat()]
    solids.at(0, 0, 0)
    for (const f of faces) {
      const [a, b, c] = f.map((i) => all[i]), left = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) > 0
      const p = (q: V): P3 => [q.x, q.y, z]
      if (left) solids.tri(p(a), p(c), p(b), SOFFIT); else solids.tri(p(a), p(b), p(c), SOFFIT)
    }
    if (k.flat && opts.quality !== 'simple') roofTop(solids, k, z + CANOPY_SLAB_M)
    for (const q of k.posts) {
      const foot = ground(q.x, q.y)
      if (z - foot < 2.5) continue
      solids.at(q.x, q.y, q.yaw)
      solids.box(-0.14, -0.14, foot, 0.14, 0.14, z, FRAME)
      // The arms that carry the roof out over the edges.
      solids.box(-0.1, -q.right, z - 0.28, 0.1, q.left, z, FRAME)
      solids.quad([-0.1, q.left, z - 0.28], [0.1, q.left, z - 0.28], [0.1, -q.right, z - 0.28], [-0.1, -q.right, z - 0.28], FRAME)
      // A row of lamps over the platform, where there is roof for it.
      if (q.left > 1.2 && q.right > 1.2) for (const y of [-1, 1]) {
        solids.quad([0.6, y + 0.12, z - 0.05], [5, y + 0.12, z - 0.05], [5, y - 0.12, z - 0.05], [0.6, y - 0.12, z - 0.05], LIGHT)
      }
    }
  }
  const group = L.group('osm-station-yard')
  // Sizes come from the trains that pass, not from a survey.
  group.userData.approximate = true
  let triangles = solids.pos.length / 9
  const mesh = new THREE.Mesh(solidsGeometry(solids), createBarrierMaterial())
  mesh.name = 'osm-station-yard-solid'
  group.add(mesh)
  if (pos.length > 0) {
    const inside = new THREE.Mesh(geometryOf({
      position: [pos, 3], normal: [nor, 3], aHole: [hole, 3], aDim: [dim, 4], aRail: [rail, 2], aAxis: [axis, 2],
    }), createHallMaterial())
    inside.name = 'osm-station-yard-hall'
    // On the walls of the buildings, so after them.
    inside.renderOrder = 5.4
    inside.userData.receiveOnly = true
    triangles += pos.length / 9
    group.add(inside)
  }
  return { object: group, plan, triangles }
}

const HALL_GLSL = `
varying vec3 vHole;
varying vec3 vRay;
varying vec4 vDim;
varying vec2 vRail;
// Metres of the hall: x inwards, y to the left, z up from the track bed.
vec3 hall( vec3 p, vec3 ray, out vec3 glow ) {
  float dist = length( ray );
  vec3 d = ray / max( dist, 1e-4 );
  d.x = max( d.x, 1e-3 );
  if ( abs( d.z ) < 1e-4 ) d.z = -1e-4;
  if ( abs( d.y ) < 1e-4 ) d.y = 1e-4;
  const float TOP = 9.5;
  float hw = vDim.y * 0.5 + 5.0;
  float tz = ( d.z < 0.0 ? 0.0 - p.z : TOP - p.z ) / d.z;
  float ty = ( sign( d.y ) * hw - p.y ) / d.y;
  float tx = ( vDim.x - p.x ) / d.x;
  float t = min( tz, min( ty, tx ) );
  vec3 q = p + d * t;
  float pixel = ( dist + t ) * 0.0016;
  float day = 0.75 * exp( -q.x * 0.09 );
  float lamp = 0.13 + 0.09 * exp( -q.x * 0.03 );
  vec3 tone;
  glow = vec3( 0.0 );
  if ( t == tz && d.z < 0.0 ) {
    // The nearest track: its bed and rails; past them, the platform.
    float k = clamp( floor( ( q.y - vRail.x ) / vRail.y + 0.5 ), 0.0, vDim.w - 1.0 );
    float off = abs( q.y - vRail.x - k * vRail.y );
    float tie = smoothstep( 0.30, 0.34, abs( fract( q.x / 0.6 ) - 0.5 ) ) * step( off, 1.25 ) * clamp( 1.4 - pixel / 0.12, 0.0, 1.0 );
    tone = mix( vec3( 0.25, 0.24, 0.22 ), vec3( 0.40, 0.39, 0.36 ), tie );
    float steel = 1.0 - smoothstep( 0.04, 0.04 + pixel, abs( off - 0.75 ) );
    tone = mix( tone, vec3( 0.55, 0.57, 0.60 ), steel );
    float quay = smoothstep( 1.75, 1.75 + pixel, off );
    float line = smoothstep( 1.95, 1.95 + pixel, off ) * ( 1.0 - smoothstep( 2.25, 2.25 + pixel, off ) );
    tone = mix( tone, mix( vec3( 0.52, 0.51, 0.49 ), vec3( 0.75, 0.60, 0.16 ), line ), quay );
  } else if ( t == tz ) {
    // Roof: ribs across, and a strip of glass between every other pair.
    float rib = smoothstep( 0.44, 0.46, abs( fract( q.x / 6.0 ) - 0.5 ) );
    float glass = step( abs( fract( q.y / 7.0 ) - 0.5 ), 0.16 );
    tone = mix( vec3( 0.34, 0.35, 0.36 ), vec3( 0.16 ), rib );
    glow += vec3( 0.72, 0.80, 0.88 ) * glass * ( 1.0 - rib ) * 0.42;
  } else {
    float post = smoothstep( 0.42, 0.44, abs( fract( ( t == tx ? q.y : q.x ) / 6.0 ) - 0.5 ) );
    tone = mix( vec3( 0.46, 0.45, 0.42 ), vec3( 0.24, 0.25, 0.26 ), post );
    float high = step( 4.2, q.z ) * step( q.z, 7.6 );
    glow += vec3( 0.72, 0.80, 0.88 ) * high * ( 1.0 - post ) * 0.22;
  }
  glow += tone * vec3( 1.0, 0.95, 0.86 ) * lamp;
  return tone * max( day, 0.05 );
}
`

/** The inside of a hall behind a mouth in its wall. */
export function createHallMaterial(): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0 })
  m.name = 'osm-station-hall'
  m.customProgramCacheKey = () => 'osm-station-hall'
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec3 aHole;
attribute vec4 aDim;
attribute vec2 aRail;
attribute vec2 aAxis;
varying vec3 vHole;
varying vec3 vRay;
varying vec4 vDim;
varying vec2 vRail;`)
      .replace('#include <project_vertex>', `#include <project_vertex>
{
  vHole = aHole; vDim = aDim; vRail = aRail;
  mat3 toView = mat3( modelViewMatrix );
  vec3 ax = toView * vec3( aAxis, 0.0 );
  vec3 ay = toView * vec3( -aAxis.y, aAxis.x, 0.0 );
  vec3 az = toView * vec3( 0.0, 0.0, 1.0 );
  vec3 eye = isPerspectiveMatrix( projectionMatrix ) ? mvPosition.xyz : vec3( 0.0, 0.0, -30.0 );
  vRay = vec3( dot( eye, ax ) / dot( ax, ax ), dot( eye, ay ) / dot( ay, ay ), dot( eye, az ) / dot( az, az ) );
}`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${HALL_GLSL}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
vec3 hallGlow;
diffuseColor.rgb = hall( vHole, vRay, hallGlow );`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
totalEmissiveRadiance += hallGlow;`)
  }
  return m
}
