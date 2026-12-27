// ─── station-platforms ────────────────────────────────────────────────────────
// WHAT THE TAGS OF TRACKS AND PLATFORMS SAY THAT ONE TAG ALONE DOES NOT.
//
//   a covered track   `tunnel=yes` with `covered=yes`, or on level 0, is a track
//                     under a building at street level. Read as a bore it dived
//                     seven metres between two platforms, a dozen tracks wide.
//   a platform's top  is where the door of its trains is, so it follows from the
//                     line beside it. An estimate, unless `height` is mapped.
//   a sheltered one   says so (`covered`, `shelter`, `indoor`), and often nobody
//                     drew its roof.
//
// PURE.

import type { VerticalTags } from './vertical'
import type { LatLonPoint, OsmFeature } from './osm-features'
import { inRing, platformOverRailM, stationForm, type LevelAt, type StationForm, type StationGroup, type V } from './station-form'

/** The rail's head over the bed the platforms are measured from. */
const RAIL_HEAD_M = 0.33
const MIN_PLATFORM_M = 40
/** What a canopy needs over the platform. */
const CANOPY_ROOM_M = 4.6

const said = (v: string | undefined): boolean => v !== undefined && v !== 'no'

/** How a railway is carried, when its tunnel is only a roof over it. */
export function railVertical(t: Record<string, string> | undefined, v: VerticalTags): VerticalTags {
  // A roof over a raised track leaves it raised.
  if (v.structure === 'covered' && t?.['railway'] && v.layer >= 1 && !said(t['tunnel']) && (storeyOf(t) ?? 0) >= 1) return { ...v, structure: 'bridge' }
  if (v.structure !== 'tunnel' || !t?.['railway'] || t['location'] === 'underground') return v
  const levels = (t['level'] ?? '').split(/[;,]/).map(Number).filter((n) => Number.isFinite(n))
  const above = t['level'] !== undefined && levels.length > 0 && Math.min(...levels) >= 0
  // Said to be on an upper storey: whatever the tunnel is, it is over the street.
  if (above && Math.min(...levels) >= 1) return { ...v, structure: 'ground', layer: Math.max(0, v.layer) }
  if ((said(t['covered']) && v.layer >= 0 && (above || t['level'] === undefined)) || (above && Math.max(...levels) === 0)) return { ...v, structure: 'covered', layer: Math.max(0, v.layer) }
  return v
}

/** The storey over the street a track is said to run on, or nothing. */
export function storeyOf(t: Record<string, string>): number | undefined {
  const l = (t['level'] ?? '').split(/[;,]/).map(Number).filter((n) => Number.isFinite(n))
  return l.length && Math.min(...l) >= 1 ? Math.min(...l) : undefined
}

/**
 * A raised line stays raised where one of its ways forgets to say how: `level=2`
 * between an embankment and a bridge is neither at street level nor a mistake.
 * Only from way to way that touch, so an odd `level` in a yard changes nothing.
 */
export function carryRaisedLines(features: ReadonlyArray<OsmFeature>): void {
  const key = (p: LatLonPoint): string => `${p.lat.toFixed(7)},${p.lon.toFixed(7)}`
  const ends = new Map<string, OsmFeature[]>(), queue: OsmFeature[] = []
  for (const f of features) {
    if (f.kind !== 'rail' || f.style.railKind === 'platform' || !f.ring || f.ring.length < 2 || !f.vertical) continue
    if (f.vertical.embanked || f.vertical.structure === 'bridge') queue.push(f)
    else if (f.style.storey && f.vertical.structure === 'ground') for (const p of f.ring) { const k = key(p), had = ends.get(k); if (had) had.push(f); else ends.set(k, [f]) }
  }
  for (let q = 0; q < queue.length; q++) for (const p of queue[q].ring!) for (const f of ends.get(key(p)) ?? []) {
    if (f.vertical!.embanked) continue
    f.vertical = { ...f.vertical!, embanked: true }
    queue.push(f)
  }
}

export function isSheltered(t: Record<string, string>): boolean {
  return said(t['covered']) || said(t['shelter']) || said(t['indoor'])
}

const boxOf = (l: ReadonlyArray<V>): number[] => [Math.min(...l.map((p) => p.x)), Math.min(...l.map((p) => p.y)), Math.max(...l.map((p) => p.x)), Math.max(...l.map((p) => p.y))]
const near = (p: V, ring: ReadonlyArray<V>): number => {
  let best = Infinity
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy
    const t = l2 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2)) : 0
    best = Math.min(best, Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t))
  }
  return best
}

export interface Beside { f: OsmFeature; ring: V[]; /** Metres of each track along its edge. */ tracks: Array<{ f: OsmFeature; m: number }> }
/** Every surface platform with the tracks that run along it. */
export function besides(features: ReadonlyArray<OsmFeature>, toLocal: (p: LatLonPoint) => V): Beside[] {
  const under = (f: OsmFeature): boolean => f.vertical?.structure === 'tunnel' || (f.vertical?.layer ?? 0) < 0
  const slabs = features.filter((f) => f.kind === 'rail' && f.style.railKind === 'platform' && f.ring && f.ring.length >= 3 && !under(f))
    .map((f): Beside & { box: number[] } => { const ring = (f.style.clearRing ?? f.ring!).map(toLocal), b = boxOf(ring); return { f, ring, tracks: [], box: [b[0] - 6, b[1] - 6, b[2] + 6, b[3] + 6] } })
  for (const f of features) {
    if (f.kind !== 'rail' || f.style.railKind === 'platform' || !f.ring || under(f)) continue
    const line = f.ring.map(toLocal)
    for (const s of slabs) {
      // `into`: a line that passes over the platform or under it does not stop there.
      let m = 0, into = 0
      for (let i = 1; i < line.length; i++) {
        const a = line[i - 1], b = line[i]
        if (Math.max(a.x, b.x) < s.box[0] || Math.min(a.x, b.x) > s.box[2] || Math.max(a.y, b.y) < s.box[1] || Math.min(a.y, b.y) > s.box[3]) continue
        const l = Math.hypot(b.x - a.x, b.y - a.y), n = Math.max(1, Math.ceil(l / 2))
        for (let k = 0; k < n; k++) {
          const p = { x: a.x + ((b.x - a.x) * (k + 0.5)) / n, y: a.y + ((b.y - a.y) * (k + 0.5)) / n }
          if (p.x > s.box[0] && p.x < s.box[2] && p.y > s.box[1] && p.y < s.box[3]) { if (near(p, s.ring) < 4) m += l / n; if (inRing(p, s.ring) && near(p, s.ring) > 1) into += l / n }
        }
      }
      if (m > 8 && into < 3) s.tracks.push({ f, m })
    }
  }
  return slabs
}

export function planOf(features: ReadonlyArray<OsmFeature>): (p: LatLonPoint) => V {
  const o = features.find((f) => f.ring?.length)?.ring![0] ?? { lat: 0, lon: 0 }, kx = 111_320 * Math.cos((o.lat * Math.PI) / 180)
  return (p) => ({ x: (p.lon - o.lon) * kx, y: (p.lat - o.lat) * 111_132 })
}

/** Half a car with its doors, and a hand's width of air. */
export const PLATFORM_CLEAR_M = 1.55
/** Further out than this it is not a careless line but another place. */
const PUSH_MAX_M = 2.4

/**
 * The edge of a platform kept clear of the trains beside it. Tracks and
 * platforms are mapped by hand, often from the air, and some edges come nearer
 * to the middle of the track than half a car: the train would run through the
 * platform. What moves is the drawn edge; the mapped ring stays as it is.
 * Returns null when nothing had to move.
 */
export function clearOfTracks(ring: ReadonlyArray<V>, lines: ReadonlyArray<ReadonlyArray<V>>, clearM = PLATFORM_CLEAR_M): V[] | null {
  const at = (p: V): { d: number; q: V; u: V } => {
    let d = Infinity, q = p, u = { x: 0, y: 0 }
    for (const l of lines) for (let i = 1; i < l.length; i++) {
      const a = l[i - 1], b = l[i], dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy
      const t = l2 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2)) : 0
      const x = a.x + dx * t, y = a.y + dy * t, m = Math.hypot(p.x - x, p.y - y)
      if (m < d) { d = m; q = { x, y }; const l = Math.sqrt(l2) || 1; u = { x: dx / l, y: dy / l } }
    }
    return { d, q, u }
  }
  const out: V[] = []
  let moved = false
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], l = Math.hypot(b.x - a.x, b.y - a.y), n = Math.max(1, Math.ceil(l / 5))
    const steps: V[] = []
    let here = false
    for (let k = 0; k < n; k++) {
      const p = { x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n }, { d, q, u } = at(p)
      // A step along the track either way: at the end of a platform the track is on its very edge.
      const inside = d < clearM + PUSH_MAX_M && [-0.5, 0.5].some((k) => inRing({ x: q.x + u.x * k, y: q.y + u.y * k }, ring)), push = inside ? d + clearM : clearM - d
      if (d < 0.02 || push <= 0.005 || push > PUSH_MAX_M) { steps.push(p); continue }
      const s = (inside ? -push : push) / d
      steps.push({ x: p.x + (p.x - q.x) * s, y: p.y + (p.y - q.y) * s })
      here = moved = true
    }
    // An edge that is clear all along keeps its two corners and no more.
    out.push(...(here ? steps : steps.slice(0, 1)))
  }
  return moved ? out : null
}

/** A track that runs less than this beside a platform, and through it, crosses it. */
const ALONG_M = 25

/**
 * A platform with tracks across it is not where those tracks are: trains would
 * run through it. Often it is the stop of a metro line below, mapped without
 * its level. Under tracks on a viaduct it stays in the street; at the tracks'
 * own level, or said to be lower, it is underground.
 */
function parkCrossed(features: ReadonlyArray<OsmFeature>, plan: (p: LatLonPoint) => V): Set<OsmFeature> {
  const out = new Set<OsmFeature>()
  const lines = features.filter((f) => f.kind === 'rail' && f.style.railKind !== 'platform' && f.style.railSystem !== 'tram' && f.ring && f.vertical && f.vertical.structure !== 'tunnel' && f.vertical.layer >= 0)
    .map((f) => ({ f, line: f.ring!.map(plan) }))
  for (const p of features) {
    if (p.kind !== 'rail' || p.style.railKind !== 'platform' || !p.ring || p.ring.length < 3 || !p.vertical || p.vertical.structure === 'tunnel') continue
    const ring = p.ring.map(plan), b = boxOf(ring), low = p.vertical.layer < 0
    let level = 0, over = 0
    for (const { f, line } of lines) {
      let into = 0, along = 0, tight = 0
      for (let i = 1; i < line.length; i++) {
        const a = line[i - 1], c = line[i]
        if (Math.max(a.x, c.x) < b[0] || Math.min(a.x, c.x) > b[2] || Math.max(a.y, c.y) < b[1] || Math.min(a.y, c.y) > b[3]) continue
        const l = Math.hypot(c.x - a.x, c.y - a.y), n = Math.max(1, Math.ceil(l / 1))
        for (let k = 0; k < n; k++) {
          const q = { x: a.x + ((c.x - a.x) * (k + 0.5)) / n, y: a.y + ((c.y - a.y) * (k + 0.5)) / n }
          if (inRing(q, ring)) { along += l / n; if (near(q, ring) > 1) into += l / n }
          else if (low && near(q, ring) < 1.4) tight += l / n
        }
      }
      if ((into < 0.8 && tight < 10) || (!low && along > ALONG_M)) continue
      if (f.vertical!.structure === 'bridge' || f.vertical!.embanked || f.vertical!.layer > Math.max(0, p.vertical.layer)) over++; else level++
    }
    if (low ? level > 0 : level > 1) p.vertical = { ...p.vertical, structure: 'tunnel', layer: Math.min(-1, p.vertical.layer) }
    else if (over > 1) out.add(p)
  }
  return out
}

/** Give every platform nobody measured the height its trains need, in place. */
export function settlePlatformHeights(features: ReadonlyArray<OsmFeature>): void {
  const plan = planOf(features), o = plan({ lat: 0, lon: 0 }), one = plan({ lat: 1, lon: 1 })
  const apart = parkCrossed(features, plan)
  for (const s of besides(features, plan)) {
    // Served by none of them, so not raised to them either.
    if (apart.has(s.f)) { s.f.style.platformTracks = []; continue }
    if (s.tracks.length) s.f.style.platformTracks = s.tracks.map((t) => t.f.id)
    const clear = s.tracks.length ? clearOfTracks(s.ring, s.tracks.filter((t) => t.m > 14).map((t) => t.f.ring!.map(plan))) : null
    if (clear) s.f.style.clearRing = clear.map((p) => ({ lat: (p.y - o.y) / (one.y - o.y), lon: (p.x - o.x) / (one.x - o.x) }))
    if (s.f.style.platformTagged || !s.tracks.length) continue
    const t = s.tracks.reduce((a, b) => (b.m > a.m ? b : a)).f.style
    s.f.style.platformHeightM = (t.railSystem === 'tram' ? 0 : RAIL_HEAD_M) + platformOverRailM(t.railSystem, t.railGaugeM)
  }
}

/** Platforms beside a line on an embankment, that share tracks: a station up there, level like any. */
export function bankedStations(features: ReadonlyArray<OsmFeature>, toLocal: (p: LatLonPoint) => V): StationGroup[] {
  const out: StationGroup[] = [], of = new Map<OsmFeature, StationGroup>()
  for (const s of besides(features, toLocal)) {
    if (s.f.style.raisedStation) continue
    const all = s.tracks.reduce((a, t) => a + t.m, 0), up = s.tracks.reduce((a, t) => a + (t.f.vertical?.embanked || t.f.vertical?.structure === 'bridge' ? t.m : 0), 0)
    if (all < MIN_PLATFORM_M || up < all * 0.6) continue
    let g: StationGroup = { id: s.f.id, platforms: [s.f], tracks: [], banked: true }
    out.push(g)
    for (const t of s.tracks) {
      const had = of.get(t.f)
      if (had && had !== g) {
        had.platforms.push(...g.platforms); had.tracks.push(...g.tracks)
        for (const q of g.tracks) of.set(q, had)
        out.splice(out.indexOf(g), 1); g = had
      } else if (!had) { g.tracks.push(t.f); of.set(t.f, g) }
    }
  }
  return out
}

/** Sheltered platforms at grade whose roof nobody mapped, as sections to put one on. */
export function shelteredForms(features: ReadonlyArray<OsmFeature>, toLocal: (p: LatLonPoint) => V, levelAt: LevelAt,
  /** The underside of the lowest deck over a point that is above a height, or Infinity. */
  overAt: (p: V, above: number) => number = () => Infinity): StationForm[] {
  const roofs = features.filter((f) => f.kind === 'building' && f.ring && f.ring.length >= 3 && !f.style.raisedStation).map((f) => { const ring = f.ring!.map(toLocal); return { ring, box: boxOf(ring) } })
  const covered = (p: V): boolean => roofs.some((r) => p.x > r.box[0] && p.x < r.box[2] && p.y > r.box[1] && p.y < r.box[3] && inRing(p, r.ring))
  const out: StationForm[] = []
  for (const s of besides(features, toLocal)) {
    if (!s.f.style.sheltered || s.f.style.raisedStation || !s.tracks.length) continue
    const b = boxOf(s.ring)
    if (Math.hypot(b[2] - b[0], b[3] - b[1]) < MIN_PLATFORM_M) continue
    const group: StationGroup = { id: s.f.id, platforms: [s.f], tracks: s.tracks.map((t) => t.f) }
    const form = stationForm(group, toLocal, levelAt)
    const band = form?.levels[0].platforms[0]
    if (!form || !band || form.levels.length > 1) continue
    const top = (s.f.style.platformHeightM ?? 0.88) - RAIL_HEAD_M
    form.levels[0].platformZ = form.levels[0].railZ.map((z) => z + top)
    form.concourse = null
    // Not under a hall, a roof somebody did map or a deck that leaves no room for one.
    const free = form.sections.slice(band.from, band.to + 1).map((q, k) => {
      const d = (band.right[k] + band.left[k]) / 2, at = { x: q.x - q.uy * d, y: q.y + q.ux * d }, z = form.levels[0].platformZ[band.from + k]
      return !covered(at) && overAt(at, z + 0.5) > z + CANOPY_ROOM_M
    })
    const parts: typeof form.levels[0]['platforms'] = []
    for (let i = 0; i < free.length; i++) {
      let e = i
      while (e < free.length && free[e]) e++
      if (e - i >= 5) parts.push({ ...band, from: band.from + i, to: band.from + e - 1, right: band.right.slice(i, e), left: band.left.slice(i, e) })
      i = Math.max(i, e)
    }
    if (!parts.length) continue
    form.levels[0].platforms = parts
    out.push(form)
  }
  return out
}
