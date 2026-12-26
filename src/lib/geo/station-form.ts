// ─── station-form ─────────────────────────────────────────────────────────────
// A RAISED STATION AS ONE THING, FROM SCATTERED DATA.
//
// OSM has the pieces: tracks on a viaduct, now and then a platform, an outline
// tagged `building=train_station`. Drawn one by one they were a block of flats
// standing in the avenue with trains going through it, or platforms in the air.
// Read together they are a section repeated along the line: tracks at one or
// two heights, platforms beside them, a concourse underneath, a roof on top.
//
//   which    a station outline a raised track runs through, else long platforms
//            beside a raised track
//   where    a frame along its main track: `s` metres along, `d` metres to the
//            left. Everything is a strip in that frame, so a curve costs nothing
//   heights  tracks as solved (vertical-network). A platform is where its train's
//            door is. The concourse is what fits between street and track
//
// What the survey does not have is worked out and says so: `source` on a
// platform, `estimated` on the concourse. Nothing here is a measurement.
//
// PURE: no three.js. Metres, x east, y north, z up in the caller's own zero.

import type { LatLonPoint, OsmFeature } from './osm-features'

export interface V { x: number; y: number }
type ToLocal = (p: LatLonPoint) => V
/** Height of a way at a point, and of the ground under it; null when unsolved. */
export type LevelAt = (id: string, p: V) => { z: number; groundZ: number } | null

/** Top of the running rail over the level of its way: ballast, sleeper, rail. */
export const RAIL_TOP_M = 0.73
/** Centre of a track to the edge of a platform beside it. */
export const PLATFORM_REACH_M = 1.62
const SECTION_M = 4
const MIN_STATION_M = 40
const MAX_STATION_M = 340
/** Wider across than this, it is a building with a line through it, not a station box. */
const MAX_BOX_M = 52
/** Two tracks this far apart in height are on two storeys. */
const STOREY_GAP_M = 3.2
/** Track centres at least this far apart have room for a platform between them. */
const ISLAND_GAP_M = 6
/** Under the rail: the deck and its beams. */
export const TRACK_DECK_M = 1.5
/** Least headroom of a street under anything built over it. */
export const STREET_CLEAR_M = 4.7
const SLAB_M = 0.5
const CONCOURSE_HEAD_M = 2.7

export interface StationGroup {
  /** The outline, or the first platform. */
  id: string
  building?: OsmFeature
  platforms: OsmFeature[]
  /** Up on an embankment, not on a structure: its tracks are one storey whatever their `layer`. */
  banked?: boolean
  tracks: OsmFeature[]
}

export interface Section { s: number; x: number; y: number; ux: number; uy: number; groundZ: number }
export interface PlatformBand {
  id?: string
  source: 'mapped' | 'estimated'
  /** First and last section it reaches. */
  from: number
  to: number
  /** Right and left edge, per section of `from`..`to`. */
  right: number[]
  left: number[]
  /** Is there a track at that edge? */
  trackRight: boolean
  trackLeft: boolean
}
export interface TrackLevel {
  /** Top of rail per section. */
  railZ: number[]
  platformZ: number[]
  /** Offsets of its tracks, per section; NaN where one is not there. */
  tracks: number[][]
  wired: boolean
  platforms: PlatformBand[]
  /** Outer edges of tracks and platforms together. */
  right: number[]
  left: number[]
}
export interface StationForm {
  id: string
  name?: string
  building?: string
  sections: Section[]
  /** From the lowest up. */
  levels: TrackLevel[]
  /** Outer walls per section. */
  right: number[]
  left: number[]
  /** Floor of the hall under the tracks. Its size is an estimate. */
  concourse: { from: number; to: number; floorZ: number; topZ: number; estimated: boolean } | null
  /** No hall under the tracks, but height for one: a ground floor where no street passes. */
  groundFloor: boolean
  /** A whole roof, or one over each platform. */
  roof: 'vault' | 'canopies' | 'none'
  /** How far the outline is from a mapped one. */
  confidence: 'mapped' | 'deduced'
}

const bridged = (f: OsmFeature): boolean => f.vertical?.structure === 'bridge'
const isTrack = (f: OsmFeature): boolean => f.kind === 'rail' && f.style.railKind !== 'platform' && !!f.ring && f.ring.length >= 2 && f.style.railSystem !== 'tram'
const isPlatform = (f: OsmFeature): boolean => f.kind === 'rail' && f.style.railKind === 'platform' && !!f.ring && f.ring.length >= 3

export function inRing(p: V, ring: ReadonlyArray<V>): boolean {
  let hit = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i], b = ring[j]
    if ((a.y > p.y) !== (b.y > p.y) && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) hit = !hit
  }
  return hit
}
const boxOf = (l: ReadonlyArray<V>): [number, number, number, number] => {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (const p of l) { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y) }
  return [x0, y0, x1, y1]
}
/** Points every `step` metres of a line that lie in a box. */
function walk(line: ReadonlyArray<V>, step: number, b: ReadonlyArray<number>, visit: (p: V, len: number) => void): void {
  for (let i = 1; i < line.length; i++) {
    const p = line[i - 1], q = line[i]
    if (Math.max(p.x, q.x) < b[0] || Math.min(p.x, q.x) > b[2] || Math.max(p.y, q.y) < b[1] || Math.min(p.y, q.y) > b[3]) continue
    const l = Math.hypot(q.x - p.x, q.y - p.y), n = Math.max(1, Math.ceil(l / step))
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n, at = { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t }
      if (at.x >= b[0] && at.x <= b[2] && at.y >= b[1] && at.y <= b[3]) visit(at, l / n)
    }
  }
}
function distanceTo(p: V, line: ReadonlyArray<V>, closed = false): number {
  let best = Infinity
  for (let i = closed ? 0 : 1; i < line.length; i++) {
    const a = line[(i + line.length - 1) % line.length], b = line[i], dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy
    const t = l2 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2)) : 0
    best = Math.min(best, Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t))
  }
  return best
}

export interface Chain { line: V[]; /** The way each segment came from. */ seg: string[]; pieces: string[] }
/** Ways joined end to end into tracks, straight on at a switch. */
export function chainsOf(ways: ReadonlyArray<{ id: string; line: ReadonlyArray<V> }>): Chain[] {
  const left = ways.filter((w) => w.line.length > 1).map((w) => ({ ...w })), out: Chain[] = []
  const heading = (a: V, b: V): number => Math.atan2(b.y - a.y, b.x - a.x)
  while (left.length) {
    const w = left.shift()!, line = [...w.line], seg = line.slice(1).map(() => w.id), pieces = [w.id]
    for (const tail of [true, false]) for (;;) {
      const end = tail ? line[line.length - 1] : line[0], before = tail ? line[line.length - 2] : line[1], dir = heading(before, end)
      let best = -1, turn = 0.35, flip = false
      left.forEach((o, i) => {
        for (const f of [false, true]) {
          const p = f ? o.line[o.line.length - 1] : o.line[0], q = f ? o.line[o.line.length - 2] : o.line[1]
          if (Math.hypot(p.x - end.x, p.y - end.y) > 0.3) continue
          const d = heading(p, q) - dir, t = Math.abs(Math.atan2(Math.sin(d), Math.cos(d)))
          if (t < turn) { turn = t; best = i; flip = f }
        }
      })
      if (best < 0) break
      const [o] = left.splice(best, 1), more = (flip ? [...o.line].reverse() : [...o.line]).slice(1)
      pieces.push(o.id)
      if (tail) { line.push(...more); seg.push(...more.map(() => o.id)) } else { line.unshift(...more.reverse()); seg.unshift(...more.map(() => o.id)) }
    }
    out.push({ line, seg, pieces })
  }
  return out
}

/** Which mapped things are one raised station. Needs no heights: the parser can ask. */
export function stationGroups(features: ReadonlyArray<OsmFeature>, toLocal: ToLocal): StationGroup[] {
  const tracks = features.filter((f) => isTrack(f) && bridged(f)).map((f) => ({ f, line: f.ring!.map(toLocal) }))
  if (tracks.length === 0) return []
  const out: StationGroup[] = []
  const platforms = features.filter((f) => isPlatform(f) && (f.vertical?.structure ?? 'ground') !== 'tunnel' && (f.vertical?.layer ?? 0) >= 0)
    .map((f) => ({ f, ring: (f.style.clearRing ?? f.ring!).map(toLocal), used: false }))
    .filter((p) => { const b = boxOf(p.ring); return Math.hypot(b[2] - b[0], b[3] - b[1]) >= MIN_STATION_M })
  // On the ground beside a bridge is on the ground: its own tracks say so.
  const grounded = features.filter((f) => isTrack(f) && !bridged(f) && f.vertical?.structure !== 'tunnel').map((f) => f.ring!.map(toLocal))

  for (const f of features) {
    if (f.kind !== 'building' || !f.ring || f.ring.length < 4 || f.label !== 'Train station' || f.isBuildingPart) continue
    const ring = f.ring.map(toLocal), box = boxOf(ring)
    if (Math.hypot(box[2] - box[0], box[3] - box[1]) < MIN_STATION_M) continue
    let area = 0
    ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length]; area += (p.x * q.y - q.x * p.y) / 2 })
    const mine = tracks.map((t) => { let m = 0; walk(t.line, 4, box, (p, l) => { if (inRing(p, ring)) m += l }); return { t, m } }).filter((x) => x.m >= 4)
    // A track is often cut into ways at its switches: the longest chain of them is the run.
    const run = Math.max(0, ...chainsOf(mine.map((x) => ({ id: x.t.f.id, line: x.t.line }))).map((c) => c.pieces.reduce((m, id) => m + mine.find((x) => x.t.f.id === id)!.m, 0)))
    if (run < MIN_STATION_M || Math.abs(area) / run > MAX_BOX_M) continue
    const held = platforms.filter((p) => !p.used && p.ring.filter((q) => inRing(q, ring) || distanceTo(q, ring, true) < 6).length >= p.ring.length * 0.5)
    held.forEach((p) => { p.used = true })
    out.push({ id: f.id, building: f, platforms: held.map((p) => p.f), tracks: mine.map((x) => x.t.f) })
  }

  // Platforms on their own, with whatever stands across the tracks from them.
  for (const p of platforms) {
    if (p.used) continue
    const box = boxOf(p.ring).map((v, i) => v + (i < 2 ? -8 : 8))
    const beside = (line: ReadonlyArray<V>): number => { let m = 0; walk(line, 4, box, (q, l) => { if (!inRing(q, p.ring) && distanceTo(q, p.ring, true) < 4) m += l }); return m }
    const mine = tracks.map((t) => ({ t, m: beside(t.line) })).filter((x) => x.m > 12)
    if (mine.reduce((m, x) => Math.max(m, x.m), 0) < MIN_STATION_M * 0.6) continue
    if (Math.max(0, ...grounded.map(beside)) > Math.max(...mine.map((x) => x.m))) continue
    p.used = true
    const group: StationGroup = { id: p.f.id, platforms: [p.f], tracks: mine.map((x) => x.t.f) }, held = [p]
    // From each platform on to the next across its tracks: a dozen side by side are one station.
    for (let h = 0; h < held.length; h++) for (const q of platforms) {
      if (q.used) continue
      const from = held[h], beside = q.ring.filter((v) => distanceTo(v, from.ring, true) < 24).length
      if (beside < q.ring.length * 0.4) continue
      const along = (line: ReadonlyArray<V>, reach: number): number => { let m = 0; walk(line, 4, boxOf(q.ring).map((v, i) => v + (i < 2 ? -13 : 13)), (v, l) => { if (distanceTo(v, q.ring, true) < reach) m += l }); return m }
      if (!tracks.some((t) => group.tracks.includes(t.f) && along(t.line, 13) > 12)) continue
      q.used = true
      held.push(q); group.platforms.push(q.f)
      for (const t of tracks) if (!group.tracks.includes(t.f) && along(t.line, 4) > 12) group.tracks.push(t.f)
    }
    out.push(group)
  }
  return out
}

/** Mark, in place, what a station's own model draws, so the block and the slabs are left out. */
export function markRaisedStations(features: ReadonlyArray<OsmFeature>): void {
  const first = features.find((f) => f.ring?.length)
  if (!first) return
  const o = first.ring![0], kx = 111_320 * Math.cos((o.lat * Math.PI) / 180)
  const plan = (p: LatLonPoint): V => ({ x: (p.lon - o.lon) * kx, y: (p.lat - o.lat) * 111_132 })
  for (const g of stationGroups(features, plan)) {
    for (const f of [...(g.building ? [g.building] : []), ...g.platforms]) f.style.raisedStation = g.id
    // A roof mapped over its platforms with no height is drawn with them, where they are.
    const slabs = g.platforms.map((f) => f.ring!.map(plan))
    if (!g.building) for (const f of features) {
      if (f.kind !== 'building' || !f.style.openCanopy || !f.ring || !f.height.estimated || f.style.raisedStation) continue
      const ring = f.ring.map(plan)
      if (ring.filter((p) => slabs.some((q) => inRing(p, q) || distanceTo(p, q, true) < 4)).length > ring.length * 0.7) f.style.raisedStation = g.id
    }
  }
}

/** Where a line across the axis at a section meets a polyline: offsets to the left. */
export function cuts(s: Section, line: ReadonlyArray<V>, closed: boolean, reach = 45, where?: number[]): number[] {
  const out: number[] = []
  for (let i = closed ? 0 : 1; i < line.length; i++) {
    const a = line[(i + line.length - 1) % line.length], b = line[i]
    const sa = (a.x - s.x) * s.ux + (a.y - s.y) * s.uy, sb = (b.x - s.x) * s.ux + (b.y - s.y) * s.uy
    if ((sa > 0) === (sb > 0)) continue
    const t = sa / (sa - sb), d = -(a.x + (b.x - a.x) * t - s.x) * s.uy + (a.y + (b.y - a.y) * t - s.y) * s.ux
    if (Math.abs(d) < reach) { out.push(d); where?.push(i - 1) }
  }
  return where ? out : out.sort((p, q) => p - q)
}

/** The stretch of a main track that is the station, cut into sections. */
function axisOf(line: ReadonlyArray<V>, inside: (p: V) => boolean): Section[] {
  const pts: V[] = []
  let started = false
  // Finely, so the ends land within a metre of the outline.
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i], l = Math.hypot(b.x - a.x, b.y - a.y), n = Math.max(1, Math.ceil(l))
    for (let k = 0; k < n; k++) {
      const p = { x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n }
      if (inside(p)) { pts.push(p); started = true } else if (started && pts.length > MIN_STATION_M) { i = line.length; break }
    }
  }
  if (pts.length < 3) return []
  // The mean direction over a few metres: nodes a metre apart would shake the walls.
  const total = Math.min(MAX_STATION_M, pts.slice(1).reduce((s, p, i) => s + Math.hypot(p.x - pts[i].x, p.y - pts[i].y), 0))
  const along = [0]
  for (let i = 1; i < pts.length; i++) along.push(along[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y))
  const at = (s: number): V => {
    let i = 1
    while (i < pts.length - 1 && along[i] < s) i++
    const t = Math.max(0, Math.min(1, (s - along[i - 1]) / (along[i] - along[i - 1] || 1)))
    return { x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * t, y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * t }
  }
  const n = Math.max(2, Math.round(total / SECTION_M)), out: Section[] = []
  for (let i = 0; i <= n; i++) {
    const s = (total * i) / n, p = at(s), a = at(Math.max(0, s - 10)), b = at(Math.min(total, s + 10)), l = Math.hypot(b.x - a.x, b.y - a.y) || 1
    out.push({ s, x: p.x, y: p.y, ux: (b.x - a.x) / l, uy: (b.y - a.y) / l, groundZ: 0 })
  }
  return out
}

/** Hold the last known value over gaps, and take out one-section spikes. */
function filled(v: number[]): number[] {
  const out = v.slice()
  for (let i = 1; i < out.length; i++) if (!Number.isFinite(out[i])) out[i] = out[i - 1]
  for (let i = out.length - 2; i >= 0; i--) if (!Number.isFinite(out[i])) out[i] = out[i + 1]
  return out
}
function eased(v: number[], passes = 2): number[] {
  let out = v
  for (let k = 0; k < passes; k++) out = out.map((x, i) => (out[Math.max(0, i - 1)] + 2 * x + out[Math.min(out.length - 1, i + 1)]) / 4)
  return out
}

/** Platform over the rail: what the trains of the line need. An estimate unless mapped. */
export function platformOverRailM(system: string | undefined, gaugeM: number | undefined): number {
  if (system === 'tram') return 0.3
  if (system === 'subway' || system === 'light_rail' || system === 'monorail') return 1.05
  // Lines of 1067 mm that carry commuters are built with level boarding.
  if (gaugeM !== undefined && gaugeM > 1.03 && gaugeM < 1.1) return 1.1
  return 0.76
}

export function stationForm(
  group: StationGroup, toLocal: ToLocal, levelAt: LevelAt,
  /** Levels at which footbridges reach the outline, if any. */
  bridgesAt?: (ring: ReadonlyArray<V> | null, sections: ReadonlyArray<Section>) => number[],
): StationForm | null {
  const byId = new Map(group.tracks.map((f) => [f.id, f])), tracks = chainsOf(group.tracks.map((f) => ({ id: f.id, line: f.ring!.map(toLocal) })))
  const outline = group.building?.ring?.map(toLocal) ?? null
  const slabs = group.platforms.map((f) => ({ f, ring: f.ring!.map(toLocal) }))
  const inside = outline ? (p: V): boolean => inRing(p, outline)
    : (p: V): boolean => slabs.some((q) => distanceTo(p, q.ring, true) < 6 || inRing(p, q.ring))
  // The longest run through it leads; one of a pair is as good as the other.
  let lead: Section[] = []
  for (const t of tracks) { const a = axisOf(t.line, inside); if (a.length && (!lead.length || a[a.length - 1].s > lead[lead.length - 1].s + 2)) lead = a }
  if (lead.length < 3 || lead[lead.length - 1].s < MIN_STATION_M) return null
  const sections = lead, N = sections.length
  /** Platforms on their own may be a dozen abreast; an outline says how wide it is. */
  const acrossM = outline ? MAX_BOX_M / 2 : 130

  // ── Tracks, by storey ───────────────────────────────────────────────────────
  interface Run { at: number[]; z: number[]; mid: number; layer: number; wired: boolean; system?: string; gauge?: number }
  const runs: Run[] = []
  for (const t of tracks) {
    const at: number[] = [], z: number[] = []
    let known = 0
    for (const s of sections) {
      const where: number[] = [], c = cuts(s, t.line, false, acrossM, where)
      // A line that comes back past the station is cut twice: the nearer one is ours.
      const d = c.length ? c.reduce((m, x) => (Math.abs(x) < Math.abs(m) ? x : m)) : NaN
      const l = Number.isFinite(d) ? levelAt(t.seg[where[c.indexOf(d)]], { x: s.x - s.uy * d, y: s.y + s.ux * d }) : null
      at.push(l ? d : NaN); z.push(l ? l.z : NaN)
      if (l) { known++; s.groundZ = l.groundZ }
    }
    if (known < 3) continue
    const zs = z.filter(Number.isFinite).sort((a, b) => a - b)
    const f = byId.get(t.pieces[0])!
    runs.push({ at, z, mid: zs[zs.length >> 1], layer: f.vertical?.layer ?? 0, wired: f.style.overheadWire === true, system: f.style.railSystem, gauge: f.style.railGaugeM })
  }
  if (!runs.length) return null
  runs.sort((a, b) => a.mid - b.mid)
  const storeys: Run[][] = []
  for (const r of runs) {
    const last = storeys[storeys.length - 1]
    if (last && r.mid - last[last.length - 1].mid < STOREY_GAP_M) last.push(r); else storeys.push([r])
  }
  const span = outline ? sections.map((s) => {
    const c = cuts(s, outline, true)
    // The stretch of the outline the axis is in: a wing further off is not the box.
    for (let i = 0; i + 1 < c.length; i += 2) if (c[i] <= 0.5 && c[i + 1] >= -0.5) return [c[i], c[i + 1]]
    return [NaN, NaN]
  }) : null

  const levels = storeys.slice(0, 3).map((storey): TrackLevel => {
    const mean = sections.map((_, i) => { const z = storey.map((r) => r.z[i]).filter(Number.isFinite); return z.length ? z.reduce((a, b) => a + b, 0) / z.length : NaN })
    const railZ = eased(filled(mean), 4).map((z) => z + RAIL_TOP_M)
    // Two ways one after the other are one track; two within a metre are the same.
    const tracksAt = sections.map((_, i) => storey.map((r) => r.at[i]).filter(Number.isFinite).sort((a, b) => a - b).filter((d, k, all) => k === 0 || d - all[k - 1] > 1.6))
    const count = Math.max(...tracksAt.map((t) => t.length)), full = tracksAt.filter((t) => t.length === count)
    const usual = Array.from({ length: count }, (_, k) => full.map((t) => t[k]).sort((a, b) => a - b)[full.length >> 1])
    const lanes = usual.map((u) => sections.map((_, i) => tracksAt[i].reduce((m, d) => (Math.abs(d - u) < 2.6 && !(Math.abs(m - u) <= Math.abs(d - u)) ? d : m), NaN)))
    const rises = platformOverRailM(storey[0].system, storey[0].gauge)
    const platformZ = railZ.map((z) => z + rises)
    const platforms: PlatformBand[] = []
    // Between storeys the platform's own layer decides, as the tracks' does; without one, the lowest.
    const mine = storeys.length === 1 ? slabs : slabs.filter((q) => {
      const layer = q.f.vertical?.layer ?? 0, own = storeys.findIndex((o) => o.some((r) => r.layer === layer))
      return storeys[Math.max(0, own)] === storey
    })
    const clearOf = (d: number, i: number, side: 1 | -1): number => {
      // An edge drawn over the rails moves back to where the train just passes.
      let e = d
      for (const l of lanes) if (Number.isFinite(l[i]) && Math.abs(l[i] - e) < PLATFORM_REACH_M + 0.9) e = l[i] - side * PLATFORM_REACH_M
      return e
    }
    for (const q of mine) {
      const right: number[] = [], left: number[] = []
      let from = -1, to = -1
      sections.forEach((s, i) => {
        const c = cuts(s, q.ring, true, acrossM)
        if (c.length < 2 || c[c.length - 1] - c[0] < 1.2) { if (from >= 0 && to < 0) to = i - 1; return }
        if (to >= 0) return
        if (from < 0) from = i
        const lo = c[0], hi = c[c.length - 1]
        const r = clearOf(lo, i, -1), l = clearOf(hi, i, 1)
        right.push(r < l ? r : lo); left.push(r < l ? l : hi)
      })
      if (from < 0) continue
      if (to < 0) to = N - 1
      if (to - from < 4) continue
      const beside = (edge: number[]): boolean => lanes.some((l) => { let n = 0; edge.forEach((e, k) => { if (Math.abs(l[from + k] - e) < 3) n++ }); return n > edge.length * 0.3 })
      platforms.push({ id: q.f.id, source: 'mapped', from, to, right, left, trackRight: beside(right), trackLeft: beside(left) })
    }
    if (platforms.length === 0 && usual.length) {
      const band = (right: (i: number) => number, left: (i: number) => number, trackRight: boolean, trackLeft: boolean): void => {
        const r = sections.map((_, i) => right(i)), l = sections.map((_, i) => left(i))
        platforms.push({ source: 'estimated', from: 0, to: N - 1, right: eased(filled(r)), left: eased(filled(l)), trackRight, trackLeft })
      }
      let wide = -1
      for (let k = 1; k < usual.length; k++) if (usual[k] - usual[k - 1] >= ISLAND_GAP_M && (wide < 0 || usual[k] - usual[k - 1] > usual[wide] - usual[wide - 1])) wide = k
      if (wide > 0) band((i) => lanes[wide - 1][i] + PLATFORM_REACH_M, (i) => lanes[wide][i] - PLATFORM_REACH_M, true, true)
      else {
        const lo = lanes[0], hi = lanes[lanes.length - 1]
        const room = (i: number, side: 1 | -1): number => {
          const edge = span?.[i]?.[side > 0 ? 1 : 0], t = (side > 0 ? hi : lo)[i]
          return Math.max(3, Math.min(7, Number.isFinite(edge) ? side * (edge! - t) - PLATFORM_REACH_M - 0.4 : 4))
        }
        band((i) => hi[i] + PLATFORM_REACH_M, (i) => hi[i] + PLATFORM_REACH_M + room(i, 1), true, false)
        band((i) => lo[i] - PLATFORM_REACH_M - room(i, -1), (i) => lo[i] - PLATFORM_REACH_M, false, true)
      }
    }
    // A track that leaves before the end leaves the wall where it was.
    const held = lanes.map(filled)
    const right = sections.map((_, i) => Math.min(...held.map((l) => (Number.isFinite(l[i]) ? l[i] - 2.1 : Infinity)), ...platforms.map((p) => (i >= p.from && i <= p.to ? p.right[i - p.from] : Infinity))))
    const left = sections.map((_, i) => Math.max(...held.map((l) => (Number.isFinite(l[i]) ? l[i] + 2.1 : -Infinity)), ...platforms.map((p) => (i >= p.from && i <= p.to ? p.left[i - p.from] : -Infinity))))
    return { railZ, platformZ, tracks: lanes, wired: storey.some((r) => r.wired), platforms, right: filled(right.map((v) => (Number.isFinite(v) ? v : NaN))), left: filled(left.map((v) => (Number.isFinite(v) ? v : NaN))) }
  })

  // ── Walls ───────────────────────────────────────────────────────────────────
  const edge = (side: 'right' | 'left'): number[] => eased(filled(sections.map((_, i) => {
    const k = side === 'right' ? 0 : 1, out = side === 'right' ? Math.min : Math.max
    const need = out(...levels.map((l) => l[side][i])), drawn = span?.[i]?.[k]
    if (drawn === undefined || !Number.isFinite(drawn)) return need
    // A mapped outline is believed while it holds the tracks and is not a hall further off.
    return out(need, k ? Math.min(drawn, need + 6) : Math.max(drawn, need - 6))
  })))
  const right = edge('right'), left = edge('left')

  // ── The hall under the tracks ───────────────────────────────────────────────
  const ground = Math.max(...sections.map((s) => s.groundZ)), rail = Math.min(...levels[0].railZ)
  const ceiling = rail - TRACK_DECK_M, lowest = ground + STREET_CLEAR_M + SLAB_M
  let concourse: StationForm['concourse'] = null
  const reached = (bridgesAt?.(outline, sections) ?? []).filter((z) => z >= lowest - 0.6 && z <= ceiling - 2.3).sort((a, b) => a - b)
  if (ceiling - lowest >= CONCOURSE_HEAD_M - 0.3) {
    // Footbridges that end at the station end at its floor.
    const floorZ = reached.length ? reached[reached.length >> 1] : Math.max(lowest, ceiling - 4.2)
    const trim = N > 24 ? Math.round(N * 0.12) : 0
    concourse = { from: trim, to: N - 1 - trim, floorZ, topZ: ceiling, estimated: reached.length === 0 }
  }
  return {
    id: group.id, name: group.building?.name ?? group.platforms.find((p) => p.name)?.name, building: group.building?.id,
    sections, levels, right, left, concourse, groundFloor: !concourse && ceiling - ground > 2.6 && ceiling - ground < 9,
    roof: outline ? 'vault' : 'canopies', confidence: outline ? 'mapped' : 'deduced',
  }
}

/** Is a point inside a raised station? Its outline, or beside its platforms. */
export function stationTester(features: ReadonlyArray<OsmFeature>, toLocal: ToLocal): (p: V) => boolean {
  const areas = features.filter((f) => f.style.raisedStation && f.ring).map((f) => {
    const ring = f.ring!.map(toLocal), reach = f.kind === 'building' ? 0 : 6
    return { ring, reach, box: boxOf(ring).map((v, i) => v + (i < 2 ? -reach : reach)) }
  })
  return (p) => areas.some((a) => p.x >= a.box[0] && p.y >= a.box[1] && p.x <= a.box[2] && p.y <= a.box[3] && (inRing(p, a.ring) || (a.reach > 0 && distanceTo(p, a.ring, true) < a.reach)))
}
