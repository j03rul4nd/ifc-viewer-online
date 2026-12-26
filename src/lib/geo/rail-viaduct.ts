// ─── rail-viaduct ─────────────────────────────────────────────────────────────
// TRACKS SIDE BY SIDE SHARE ONE DECK.
//
// OSM maps every track as a line of its own. Drawn one by one, a metro line over
// an avenue was two grey planks with a gap, each on its own row of thin posts,
// and a station throat was a dozen ribbons with grass between. Here each track
// carries its half of the ground to the next one: where two are close the deck
// (or the ballast) runs on from one to the other, and only a free side has an
// edge, a parapet, and a wing under it. Columns stand under the middle of the
// whole group.
//
// Depth, parapet and spans are typical ones, not a survey (see deck-supports).
//
// planViaducts and trackSides are PURE: metres, x east, y north, z up.

import { frame, pier, type StructureSink } from './road-structures'

interface P2 { x: number; y: number }
export interface ViaductPoint extends P2 { /** Level of the track bed. */ z: number; groundZ: number }
export interface ViaductTrack { id: string; pts: ViaductPoint[]; /** Ballast on it, or a bare slab. */ ballast: boolean }

/** Track centres no further apart than this lie on one bed. */
export const JOIN_M = 6.6
/** Middle of a track to the free edge of its deck: walkway and parapet. */
const FREE_M = 2.45
export const DECK_M = 1.5
const WING_M = 0.4, WING_IN_M = 1.05
const PARAPET_M = 0.95, PARAPET_W_M = 0.18
const STEP_M = 4
const SPAN_M = 28
const PIER_M = 1.6
/** Room under a deck that is worth a column. */
const LEAST_CLEAR_M = 3
type RGB = [number, number, number]
const SLAB: RGB = [0.319, 0.313, 0.296], STONE: RGB = [0.27, 0.235, 0.19], CONCRETE: RGB = [0.366, 0.36, 0.336]

interface Seg { a: ViaductPoint; b: ViaductPoint; id: string }

/** Tracks by place, to ask what lies either side of a point. */
export class TrackField {
  private readonly cells = new Map<string, Seg[]>()
  constructor(tracks: ReadonlyArray<{ id: string; pts: ReadonlyArray<ViaductPoint> }>, private readonly cell = 24) {
    for (const t of tracks) for (let i = 1; i < t.pts.length; i++) {
      const a = t.pts[i - 1], b = t.pts[i], s = { a, b, id: t.id }
      for (let x = Math.floor(Math.min(a.x, b.x) / cell); x <= Math.floor(Math.max(a.x, b.x) / cell); x++) for (let y = Math.floor(Math.min(a.y, b.y) / cell); y <= Math.floor(Math.max(a.y, b.y) / cell); y++) {
        const k = `${x}:${y}`, had = this.cells.get(k)
        if (had) had.push(s); else this.cells.set(k, [s])
      }
    }
  }
  /** Offsets to the left of the other tracks at this level, across a point, nearest first on each side. */
  across(p: ViaductPoint, ux: number, uy: number, id: string, reach: number, drop = 0.9): number[] {
    const out: number[] = [], seen = new Set<Seg>(), n = Math.ceil(reach / this.cell)
    const cx = Math.floor(p.x / this.cell), cy = Math.floor(p.y / this.cell)
    for (let x = cx - n; x <= cx + n; x++) for (let y = cy - n; y <= cy + n; y++) for (const s of this.cells.get(`${x}:${y}`) ?? []) {
      if (s.id === id || seen.has(s)) continue
      seen.add(s)
      const sa = (s.a.x - p.x) * ux + (s.a.y - p.y) * uy, sb = (s.b.x - p.x) * ux + (s.b.y - p.y) * uy
      // Where they end side by side they are still side by side.
      if (Math.min(sa, sb) > 0.01 || Math.max(sa, sb) < -0.01 || Math.abs(sa - sb) < 1e-6) continue
      const t = Math.max(0, Math.min(1, sa / (sa - sb))), d = -(s.a.x + (s.b.x - s.a.x) * t - p.x) * uy + (s.a.y + (s.b.y - s.a.y) * t - p.y) * ux
      if (Math.abs(d) > reach || Math.abs(s.a.z + (s.b.z - s.a.z) * t - p.z) > drop) continue
      out.push(d)
    }
    return out.sort((a, b) => a - b)
  }
}

export interface DeckSection extends ViaductPoint {
  ux: number; uy: number; s: number
  left: number; right: number
  /** Nothing joined on that side: an edge. */
  freeLeft: boolean; freeRight: boolean
}

export function resample(pts: ReadonlyArray<ViaductPoint>, step = STEP_M): DeckSection[] {
  const s = [0]
  for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y))
  const total = s[s.length - 1]
  if (!(total > 0.3)) return []
  const n = Math.max(1, Math.ceil(total / step)), out: DeckSection[] = []
  let i = 1
  for (let k = 0; k <= n; k++) {
    const at = (total * k) / n
    while (i < pts.length - 1 && s[i] < at) i++
    const a = pts[i - 1], b = pts[i], t = (at - s[i - 1]) / (s[i] - s[i - 1] || 1)
    out.push({ s: at, x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t, groundZ: a.groundZ + (b.groundZ - a.groundZ) * t, ux: 1, uy: 0, left: FREE_M, right: FREE_M, freeLeft: true, freeRight: true })
  }
  out.forEach((p, k) => {
    const a = out[Math.max(0, k - 1)], b = out[Math.min(out.length - 1, k + 1)], l = Math.hypot(b.x - a.x, b.y - a.y) || 1
    p.ux = (b.x - a.x) / l; p.uy = (b.y - a.y) / l
  })
  return out
}

/** How far a track's own bed reaches on each side, section by section. */
export function trackSides(track: { id: string; pts: ReadonlyArray<ViaductPoint> }, field: TrackField, freeM = FREE_M, join = JOIN_M, step = STEP_M): DeckSection[] {
  const out = resample(track.pts, step)
  for (const p of out) {
    // A hair along from the node itself: there every track of a switch is at zero.
    const o = field.across(p, p.ux, p.uy, track.id, join)
    const l = o.find((d) => d > 0.05), r = [...o].reverse().find((d) => d < -0.05)
    if (l !== undefined) { p.left = l / 2; p.freeLeft = false }
    if (r !== undefined) { p.right = -r / 2; p.freeRight = false }
    if (p.freeLeft) p.left = freeM
    if (p.freeRight) p.right = freeM
  }
  return out
}

/** Only the sections that say something: a straight deck of one width is one piece, up to 40 m. */
export function thinned(secs: ReadonlyArray<DeckSection>, keep: (p: DeckSection) => boolean = () => false): DeckSection[] {
  const out: DeckSection[] = []
  for (let i = 0; i < secs.length;) {
    out.push(secs[i])
    let j = i + 1
    for (let e = j + 1; e < secs.length && e - i <= 10; e++) {
      const a = secs[i], b = secs[e]
      const same = secs.slice(i + 1, e).every((m) => {
        const t = (m.s - a.s) / (b.s - a.s || 1), off = (k: 'x' | 'y' | 'z' | 'left' | 'right'): number => Math.abs(a[k] + (b[k] - a[k]) * t - m[k])
        return !keep(m) && m.freeLeft === a.freeLeft && m.freeLeft === b.freeLeft && m.freeRight === a.freeRight && m.freeRight === b.freeRight
          && Math.hypot(off('x'), off('y')) < 0.05 && off('z') < 0.03 && off('left') < 0.06 && off('right') < 0.06
      })
      if (!same) break
      j = e
    }
    i = j
  }
  return out
}

export interface ViaductPier { at: P2; dir: P2; baseZ: number; topZ: number; halfM: number; legs?: [P2, P2] }

/** Columns under each group of joined tracks, clear of what passes below. */
export function planPiers(
  tracks: ReadonlyArray<ViaductTrack>, field: TrackField, sections: ReadonlyMap<string, DeckSection[]>,
  free: (p: P2, z: number, id: string) => boolean, skip: (p: P2) => boolean,
): ViaductPier[] {
  const out: ViaductPier[] = []
  const near = (p: P2, r: number): boolean => out.some((q) => Math.hypot(q.at.x - p.x, q.at.y - p.y) < r)
  for (const t of tracks) {
    const secs = sections.get(t.id)!
    let next = SPAN_M / 2
    for (let k = 0; k < secs.length; k++) {
      const p = secs[k]
      // The leftmost track of a group stands for all of it.
      if (p.s < next || !p.freeLeft) continue
      if (skip(p) || p.z - DECK_M - p.groundZ < LEAST_CLEAR_M) continue
      let done = false, portal: ViaductPier | null = null
      for (const jump of [0, 1, -1, 2, -2, 3, -3]) {
        const q = secs[k + jump]
        if (!q || done || q.z - DECK_M - q.groundZ < LEAST_CLEAR_M || skip(q)) continue
        let low = 0
        for (const d of field.across(q, q.ux, q.uy, t.id, 40).filter((x) => x < 0).reverse()) { if (low - d > JOIN_M) break; low = d }
        const r = low - FREE_M, l = FREE_M, mid = (r + l) / 2, half = (l - r) / 2
        const at = (d: number): P2 => ({ x: q.x - q.uy * d, y: q.y + q.ux * d })
        const top = q.z - DECK_M, dir = { x: q.ux, y: q.uy }
        for (let off = 0; off <= half * 0.45 && !done; off += 0.6) for (const d of off ? [mid + off, mid - off] : [mid]) {
          if (done || !free(at(d), top, t.id) || near(at(d), 9)) continue
          out.push({ at: at(d), dir, baseZ: q.groundZ, topZ: top, halfM: half })
          done = true
        }
        if (done || portal) continue
        const leg = (s: 1 | -1): P2 | null => { for (let d = half * 0.5; d <= half + 7; d += 0.7) if (free(at(mid + s * d), top, t.id)) return at(mid + s * d); return null }
        const a = leg(1), b = leg(-1)
        if (a && b && !near(at(mid), 9)) portal = { at: at(mid), dir, baseZ: q.groundZ, topZ: top, halfM: half, legs: [a, b] }
      }
      if (!done && portal) out.push(portal)
      if (done || portal) next = p.s + SPAN_M; else next = p.s + STEP_M * 2
    }
  }
  return out
}

/** Decks, parapets and columns of every raised track. Sections come back for whoever stands on them. */
export function appendRailViaducts(
  sink: StructureSink, tracks: ReadonlyArray<ViaductTrack>,
  free: (p: P2, z: number, id: string) => boolean,
  /** Inside a station, which has edges and columns of its own. */
  inStation: (p: P2) => boolean,
): number {
  if (!tracks.length) return 0
  const m = sink.frame.mToN, field = new TrackField(tracks), sections = new Map(tracks.map((t) => [t.id, trackSides(t, field)]))
  const ends = new Map<string, number>(), key = (p: P2): string => `${Math.round(p.x * 5)}:${Math.round(p.y * 5)}`
  for (const t of tracks) for (const p of t.pts) ends.set(key(p), (ends.get(key(p)) ?? 0) + 1)
  for (const t of tracks) {
    const all = sections.get(t.id)!, edge = (p: DeckSection): boolean => { const q = all[all.indexOf(p) + 1]; return !!q && inStation(p) !== inStation(q) }
    const secs = thinned(all, edge), bed = t.ballast ? STONE : SLAB
    const at = (p: DeckSection, d: number): P2 => ({ x: p.x - p.uy * d, y: p.y + p.ux * d })
    for (let i = 1; i < secs.length; i++) {
      const a = secs[i - 1], b = secs[i], za = a.z * m, zb = b.z * m, D = DECK_M * m, W = WING_M * m
      sink.flat([at(a, -a.right), at(b, -b.right), at(b, b.left), at(a, a.left)], [za, zb, zb, za], bed)
      const station = inStation({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })
      const wing = (s: { left: number; right: number; freeLeft: boolean; freeRight: boolean }, side: 1 | -1): number => {
        const e = side > 0 ? s.left : s.right
        return side * ((side > 0 ? s.freeLeft : s.freeRight) ? Math.max(0, e - WING_IN_M) : e)
      }
      sink.down([at(a, wing(a, -1)), at(b, wing(b, -1)), at(b, wing(b, 1)), at(a, wing(a, 1))], [za - D, zb - D, zb - D, za - D], CONCRETE)
      for (const s of [1, -1] as const) {
        const fa = s > 0 ? a.freeLeft : a.freeRight, fb = s > 0 ? b.freeLeft : b.freeRight
        if (!fa && !fb) continue
        const ea = s * (s > 0 ? a.left : a.right), eb = s * (s > 0 ? b.left : b.right), n = { x: -a.uy * s, y: a.ux * s }
        const p = at(a, ea), q = at(b, eb), pi = at(a, wing(a, s)), qi = at(b, wing(b, s))
        sink.quad([p, q, qi, pi], [za - W, zb - W, zb - D, za - D], [n.x * 0.7, n.y * 0.7, -0.7], CONCRETE, [0.72, 0.72, 0.6, 0.6], [n.x * 0.5, n.y * 0.5, 0.85])
        const rise = station ? 0 : PARAPET_M * m
        sink.wall(p, q, za - W, zb - W, za + rise, zb + rise, n, CONCRETE, 0.92)
        if (station) continue
        const pw = at(a, ea - s * PARAPET_W_M), qw = at(b, eb - s * PARAPET_W_M)
        sink.wall(pw, qw, za, zb, za + rise, zb + rise, { x: -n.x, y: -n.y }, CONCRETE, 0.8)
        sink.flat([p, q, qw, pw], [za + rise, zb + rise, zb + rise, za + rise], CONCRETE)
      }
    }
    // The end of a deck that no other one goes on from.
    for (const [p, s] of [[secs[0], -1], [secs[secs.length - 1], 1]] as const) {
      if (!p || (ends.get(key(p)) ?? 0) > 1) continue
      sink.wall(at(p, -p.right), at(p, p.left), (p.z - DECK_M) * m, (p.z - DECK_M) * m, p.z * m, p.z * m, { x: p.ux * s, y: p.uy * s }, CONCRETE)
    }
  }
  const piers = planPiers(tracks, field, sections, free, inStation)
  for (const p of piers) {
    if (p.legs) frame(sink, p.legs[0], p.legs[1], sink.frame.groundZ(p.legs[0].x, p.legs[0].y), sink.frame.groundZ(p.legs[1].x, p.legs[1].y), p.topZ * m, PIER_M * 0.8)
    else pier(sink, p.at, p.dir, p.baseZ * m, p.topZ * m, p.halfM > 3 ? PIER_M : PIER_M * 0.75, p.halfM)
  }
  return piers.length
}
