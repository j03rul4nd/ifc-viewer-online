// ─── platform-stairs ──────────────────────────────────────────────────────────
// THE STAIRS AND ESCALATORS MAPPED ON A PLATFORM, and what is built round them.
//
// They are lines of the map: where they run, which are escalators and, by their
// levels, whether they go down to a passage or up to a concourse. On the floor
// they were missing: a platform had no way off it. Going down, the opening is
// the one of the metro's mouths (metro-entrance-mesh paints the flight in it);
// going up, a flight is built as far as the building over the tracks.
//
// How wide a flight is, and which way one goes without `incline`: an ESTIMATE.
//
// PURE but for the soup it writes to.

import type { LatLonPoint, OsmFeature } from '../osm-features'
import type { P3, RGB } from '../street-solids'
import { bar } from './platform-body'
import { KIND, type PlatformSoup } from './platform-material'
import { lengthOf, stripAt, type PlatformStrip, type StripAt, type StripLift, type StripStair } from './platform-strip'

type V = { x: number; y: number }
/** As mapped: from the end that is on the platform to the other. */
export interface PlatformStair { on: LatLonPoint; off: LatLonPoint; up: boolean; moving: boolean; widthM?: number }

interface Raw { type?: string; id?: number; tags?: Record<string, string>; geometry?: LatLonPoint[] }
const RISER_M = 0.165, GOING_M = 0.3, LONGEST_M = 46
const levels = (t: Record<string, string>): number[] => (t['level'] ?? '').split(';').map(Number.parseFloat).filter(Number.isFinite)
const within = (p: LatLonPoint, r: ReadonlyArray<LatLonPoint>): boolean => {
  let hit = false
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i].lat > p.lat) !== (r[j].lat > p.lat) && p.lon < ((r[j].lon - r[i].lon) * (p.lat - r[i].lat)) / (r[j].lat - r[i].lat) + r[i].lon) hit = !hit
  return hit
}

/** Give every platform in the open, in place, the stairs mapped on it. */
export function markPlatformStairs(features: ReadonlyArray<OsmFeature>, elements: ReadonlyArray<unknown>): void {
  const quays = features.filter((f) => f.kind === 'rail' && f.style.railKind === 'platform' && f.ring && f.ring.length > 2 && f.vertical?.structure !== 'tunnel' && (f.vertical?.layer ?? 0) >= 0 && (f.style.platformStrip || f.style.raisedStation))
    .map((f) => ({ f, y0: Math.min(...f.ring!.map((p) => p.lat)), y1: Math.max(...f.ring!.map((p) => p.lat)), x0: Math.min(...f.ring!.map((p) => p.lon)), x1: Math.max(...f.ring!.map((p) => p.lon)), lifts: [] as Array<{ f: OsmFeature; lv: number[] }>, found: [] as Array<{ line: LatLonPoint[]; t: Record<string, string>; lv: number[] }> }))
  if (!quays.length) return
  const own = new Map<string, number[]>(), seen = new Set<number>(), lifts = new Map(features.filter((f) => f.style.accessKind === 'elevator' && f.point).map((f) => [f.id, f]))
  for (const raw of elements) {
    const e = raw as Raw, t = e?.tags
    if (!t) continue
    if (t['railway'] === 'platform' && t['level']) own.set(`${e.type === 'relation' ? 'r' : 'w'}${e.id}`, levels(t))
    const lift = t['highway'] === 'elevator' ? lifts.get(`${e.type === 'way' ? 'w' : 'n'}${e.id}`) : undefined
    if (lift) { lifts.delete(lift.id); quays.find((q) => within(lift.point!, q.f.ring!))?.lifts.push({ f: lift, lv: levels(t) }) }
    if (t['highway'] !== 'steps' || !e.geometry || e.geometry.length < 2 || seen.has(e.id!)) continue
    seen.add(e.id!)
    const a = e.geometry[0], b = e.geometry[e.geometry.length - 1]
    for (const q of quays) if (a.lat > q.y0 && a.lat < q.y1 && a.lon > q.x0 && a.lon < q.x1 && within(a, q.f.ring!) && within(b, q.f.ring!)) { q.found.push({ line: [a, b], t, lv: levels(t) }); break }
  }
  for (const q of quays) {
    if (!q.found.length && !q.lifts.length) continue
    // Its level: its own tag, or the one most of its stairs have in common.
    let level = own.get(q.f.id.replace(/-\d+$/, ''))?.[0]
    if (level === undefined) {
      const votes = new Map<number, number>()
      for (const s of [...q.found, ...q.lifts]) if (s.lv.length > 1) for (const n of new Set(s.lv)) if (n >= 0 && n <= 4) votes.set(n, (votes.get(n) ?? 0) + 1)
      level = [...votes].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0]?.[0]
    }
    const out: PlatformStair[] = []
    for (const { line: [a, b], t, lv } of q.found) {
      let up: boolean
      if (lv.length > 1) { if (level === undefined || !lv.includes(level)) continue; up = Math.max(...lv) > level }
      // Without levels, the hall of a station on a viaduct is under it; what is said to be under the street is not its own.
      else if (!lv.length && q.f.style.raisedStation && !(Number(t['layer']) < 0)) up = false
      else continue
      const rises = t['incline'] === 'up' ? true : t['incline'] === 'down' ? false : null
      // The foot of what goes up is on the platform, the head of what goes down.
      const first = rises === null ? true : rises === up, width = Number.parseFloat(t['width'] ?? '')
      out.push({ on: first ? a : b, off: first ? b : a, up, moving: !!t['conveying'] && t['conveying'] !== 'no', ...(width > 0.6 && width < 8 ? { widthM: width } : {}) })
    }
    if (out.length) q.f.style.platformStairs = out
    // Only what goes up: a lift to a passage below is drawn with the ways in from the street.
    for (const { f, lv } of q.lifts) if (level !== undefined && lv.includes(level) && Math.max(...lv) > level) f.style.platformLift = q.f.id
  }
}

/** A point as metres along the strip and off its middle. */
function onStrip(p: PlatformStrip, v: V): { s: number; d: number; off: number } {
  let best = { s: 0, d: 0, off: Infinity }
  for (let i = 1; i < p.at.length; i++) {
    const a = p.at[i - 1], b = p.at[i], dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1, k = Math.max(0, Math.min(1, ((v.x - a.x) * dx + (v.y - a.y) * dy) / (l * l)))
    const ex = v.x - a.x - dx * k, ey = v.y - a.y - dy * k, off = Math.hypot(ex, ey)
    if (off < best.off) best = { s: a.s + (b.s - a.s) * k, d: (dx * ey - dy * ex) / l, off }
  }
  return best
}

/** The mapped stairs of a platform in its own measures; those side by side are one opening. */
export function stairsOn(p: PlatformStrip, stairs: ReadonlyArray<PlatformStair>, toLocal: (q: LatLonPoint) => V): StripStair[] {
  const L = lengthOf(p), one = stairs.flatMap((t) => {
    const a = onStrip(p, toLocal(t.on)), b = onStrip(p, toLocal(t.off)), long = Math.abs(b.s - a.s)
    if (long < 3 || long > LONGEST_M || Math.abs(a.d - b.d) > 3 || a.off > 12) return []
    return [{ from: Math.min(a.s, b.s), to: Math.max(a.s, b.s), dir: Math.sign(b.s - a.s) as 1 | -1, d: (a.d + b.d) / 2, up: t.up, moving: t.moving, w: t.widthM ?? (t.moving ? 1.25 : 1.9) }]
  }).sort((a, b) => a.from - b.from)
  const groups: Array<typeof one> = []
  for (const t of one) {
    const g = groups.find((x) => x[0].up === t.up && x.some((o) => Math.min(o.to, t.to) - Math.max(o.from, t.from) > 0.4 * Math.min(o.to - o.from, t.to - t.from) && Math.abs(o.d - t.d) < 3.6))
    if (g) g.push(t); else groups.push([t])
  }
  const out: StripStair[] = []
  for (const g of groups) {
    // Side by side they go the way most of them are said to.
    const dir = g.reduce((s, t) => s + t.dir, 0) < 0 ? -1 : 1, from = Math.max(2.5, Math.min(...g.map((t) => t.from))), to = Math.min(L - 2.5, Math.max(...g.map((t) => t.to)))
    if (to - from < 3 || out.some((o) => o.from < to + 1.5 && o.to > from - 1.5)) continue
    let right = -Infinity, left = Infinity
    for (let s = from; s <= to; s += 2) { const q = stripAt(p, s); right = Math.max(right, q.right + (q.onRight ? 1.55 : 0.3)); left = Math.min(left, q.left - (q.onLeft ? 1.55 : 0.3)) }
    const want = g.reduce((s, t) => s + t.w, 0) + 0.12 * (g.length - 1), wide = Math.min(want, left - right)
    if (wide < 1.05) continue
    const mid = Math.max(right + wide / 2, Math.min(left - wide / 2, g.reduce((s, t) => s + t.d, 0) / g.length)), moving = g.filter((t) => t.moving), still = g.filter((t) => !t.moving)
    // Looking down the flight: which side the escalator is on.
    const side = moving.length && still.length ? ((moving[0].d - still[0].d) * dir > 0 ? 2 : 3) : moving.length ? 1 : 0
    out.push({ from, to, dir, right: mid - wide / 2, left: mid + wide / 2, up: g[0].up, kind: side as 0 | 1 | 2 | 3 })
  }
  return out
}

/** The mapped lifts of a platform that have a building to go up to, clear of its flights. Their size is an estimate. */
export function liftsOn(p: PlatformStrip, points: ReadonlyArray<LatLonPoint>, toLocal: (q: LatLonPoint) => V): StripLift[] {
  const out: StripLift[] = []
  for (const at of points) {
    const q = onStrip(p, toLocal(at)), hall = p.halls?.find((h) => q.s - 1.4 > h.from && q.s + 1.4 < h.to)
    if (!hall || q.off > 12) continue
    const c = stripAt(p, q.s), right = c.right + (c.onRight ? 1.55 : 0.3) + 1, left = c.left - (c.onLeft ? 1.55 : 0.3) - 1
    if (left < right) continue
    const d = Math.max(right, Math.min(left, q.d)), well = { from: q.s - 1.2, to: q.s + 1.2, right: d - 1, left: d + 1 }
    if ([...(p.stairs ?? []), ...out].some((w) => w.from < well.to + 0.2 && w.to > well.from - 0.2 && w.right < well.left && w.left > well.right)) continue
    out.push({ ...well, clearM: hall.clearM })
  }
  return out
}

/** A shaft of glass in a steel frame, its door along the platform. */
export function drawLifts(p: PlatformStrip, out: PlatformSoup, fine: PlatformSoup): void {
  for (const t of p.lifts ?? []) {
    const a = stripAt(p, t.from), b = stripAt(p, t.to), m = (t.right + t.left) / 2, top = t.clearM, cover = 0.85
    const box = (to: PlatformSoup, q: StripAt, r: StripAt, d0: number, d1: number, z0: number, z1: number, tone: RGB, kind: typeof KIND[keyof typeof KIND]): void => bar(to, q, r, d0, d1, d0, d1, z0, z1, z0, z1, tone, cover, kind, 'tbrlse')
    box(out, a, b, t.right, t.left, 0, 0.35, PANEL, KIND.wall)
    box(out, on(a, 0.05), on(b, -0.05), t.right + 0.05, t.left - 0.05, 0.35, top, [0.10, 0.125, 0.13], KIND.glass)
    for (const q of [a, on(b, -0.12)]) for (const d of [t.right, t.left - 0.12]) box(out, q, on(q, 0.12), d, d + 0.12, 0.35, top, COPING, KIND.steel)
    for (const z of [2.45, top - 0.25]) box(out, on(a, -0.01), on(b, 0.01), t.right - 0.01, t.left + 0.01, z, z + 0.14, COPING, KIND.steel)
    // Two leaves, the gap between them and the plate with the buttons.
    for (const d of [m - 0.5, m + 0.01]) box(out, on(b, -0.02), on(b, 0.05), d, d + 0.49, 0.02, 2.12, [0.34, 0.35, 0.355], KIND.steel)
    box(fine, on(b, -0.02), on(b, 0.04), m + 0.62, m + 0.76, 0.95, 1.25, BELT, KIND.steel)
  }
}

/** Patches for the shader of the metro's stairwells. */
export interface Openings { pos: number[]; hole: number[]; dim: number[]; axis: number[] }
const PANEL: RGB = [0.46, 0.462, 0.45], COPING: RGB = [0.40, 0.415, 0.42], TREAD: RGB = [0.30, 0.292, 0.272], RISER: RGB = [0.22, 0.215, 0.2], BELT: RGB = [0.03, 0.03, 0.032], NOSE: RGB = [0.52, 0.36, 0.04]

export function drawStairs(p: PlatformStrip, out: PlatformSoup, fine: PlatformSoup, holes: Openings): void {
  for (const t of p.stairs ?? []) {
    const long = t.to - t.from, w = t.left - t.right, mid = (t.left + t.right) / 2, head = t.dir > 0 ? t.from : t.to
    if (t.up) { drawUp(p, t, out, fine); continue }
    const open = Math.min(long, Math.max(4.8, long * 0.62)), n = Math.max(6, Math.round(long / GOING_M)), end = head + t.dir * open
    // The opening, with a pad of studs before its first step.
    const a = stripAt(p, head), b = stripAt(p, end), l = Math.hypot(b.x - a.x, b.y - a.y), ux = (b.x - a.x) / l, uy = (b.y - a.y) / l
    const v = (x: number, y: number): void => {
      const k = Math.max(0, Math.min(1, x / l)), off = mid * t.dir
      holes.pos.push(a.x + ux * x - uy * (y + off), a.y + uy * x + ux * (y + off), a.z + (b.z - a.z) * k + 0.012)
      holes.hole.push(x, y, 0); holes.dim.push(l, w, RISER_M, n); holes.axis.push(ux, uy, 4 + t.kind + 24)
    }
    for (const [x, y] of [[-0.36, -w / 2], [l, -w / 2], [l, w / 2], [-0.36, -w / 2], [l, w / 2], [-0.36, w / 2]]) v(x, y)
    // Its three closed sides: a panel, a rail on it, posts.
    const lo = Math.min(head, end), hi = Math.max(head, end), cover = 0.85, N = Math.max(1, Math.round((hi - lo) / 3))
    for (let i = 0; i < N; i++) {
      const q = stripAt(p, lo + ((hi - lo) * i) / N), r = stripAt(p, lo + ((hi - lo) * (i + 1)) / N)
      for (const d of [t.right - 0.05, t.left + 0.05]) {
        bar(out, q, r, d - 0.04, d + 0.04, d - 0.04, d + 0.04, 0, 0.98, 0, 0.98, PANEL, cover, KIND.wall, 'rl')
        bar(out, q, r, d - 0.06, d + 0.06, d - 0.06, d + 0.06, 0.98, 1.06, 0.98, 1.06, COPING, cover, KIND.steel, 'tbrlse')
        bar(fine, { ...q, s: q.s }, on(q, 0.06), d - 0.05, d + 0.05, d - 0.05, d + 0.05, 0, 1.2, 0, 1.2, COPING, cover, KIND.steel, 'trlse')
      }
    }
    const back = stripAt(p, end), e0 = t.dir > 0 ? back : on(back, -0.1), e1 = t.dir > 0 ? on(back, 0.1) : back
    bar(out, e0, e1, t.right - 0.09, t.left + 0.09, t.right - 0.09, t.left + 0.09, 0, 0.98, 0, 0.98, PANEL, cover, KIND.wall, 'rlse')
    bar(out, on(e0, -0.02), on(e1, 0.02), t.right - 0.11, t.left + 0.11, t.right - 0.11, t.left + 0.11, 0.98, 1.06, 0.98, 1.06, COPING, cover, KIND.steel)
  }
}
const on = (q: StripAt, e: number): StripAt => ({ ...q, s: q.s + e, x: q.x + q.ux * e, y: q.y + q.uy * e })

/** Up to the building over it, as steep as stairs are. */
function drawUp(p: PlatformStrip, t: StripStair, out: PlatformSoup, fine: PlatformSoup): void {
  const foot = t.dir > 0 ? t.from : t.to, hall = p.halls?.find((h) => foot + t.dir * 4 > h.from && foot + t.dir * 4 < h.to)
  if (!hall) return
  // As much of it as there is height and building for.
  const run = Math.min(hall.clearM * (GOING_M / RISER_M), t.dir > 0 ? hall.to - foot : foot - hall.from, 14), n = Math.round(run / GOING_M), rise = hall.clearM / n, at = (k: number): StripAt => stripAt(p, foot + t.dir * k * GOING_M)
  const sill = (k: number): number => k * rise
  for (let k = 0; k < n; k++) {
    const q = at(k), r = at(k + 1), a = t.dir > 0 ? q : r, b = t.dir > 0 ? r : q, belt = t.kind === 1 ? [[t.right, t.left]] : t.kind === 0 ? [] : [((t.kind === 2) === (t.dir > 0)) ? [t.left - 1.2, t.left] : [t.right, t.right + 1.2]]
    bar(out, a, b, t.right, t.left, t.right, t.left, sill(k + 1) - 0.05, sill(k + 1), sill(k + 1) - 0.05, sill(k + 1), TREAD, 0.9, KIND.concrete, 't')
    const f: P3[] = [t.left, t.right].map((d) => [q.x - q.uy * d, q.y + q.ux * d, q.z] as P3), z0 = sill(k), z1 = sill(k + 1), c: P3[] = [[f[0][0], f[0][1], f[0][2] + z0], [f[1][0], f[1][1], f[1][2] + z0], [f[1][0], f[1][1], f[1][2] + z1], [f[0][0], f[0][1], f[0][2] + z1]]
    if (t.dir > 0) out.quad(c[0], c[1], c[2], c[3], RISER, KIND.concrete, undefined, 0.8); else out.quad(c[1], c[0], c[3], c[2], RISER, KIND.concrete, undefined, 0.8)
    const e = t.dir > 0 ? on(a, 0.04) : on(b, -0.04)
    bar(fine, t.dir > 0 ? a : e, t.dir > 0 ? e : b, t.right, t.left, t.right, t.left, z1 - 0.02, z1 + 0.003, z1 - 0.02, z1 + 0.003, NOSE, 0.9, KIND.plain, 't')
    for (const [r0, l0] of belt) bar(out, a, b, r0, l0, r0, l0, z1, z1 + 0.012, z1, z1 + 0.012, [0.12, 0.125, 0.13], 0.9, KIND.steel, 't')
  }
  // Its slab, and a wall of panels on either side with a rail on it.
  const M = 6
  for (let i = 0; i < M; i++) {
    const k0 = (n * i) / M, k1 = (n * (i + 1)) / M, q = at(k0), r = at(k1), z0 = sill(k0), z1 = sill(k1), [a, b, za, zb] = t.dir > 0 ? [q, r, z0, z1] : [r, q, z1, z0]
    bar(out, a, b, t.right, t.left, t.right, t.left, za - 0.45, za, zb - 0.45, zb, RISER, 0.8, KIND.concrete, 'b')
    for (const d of [t.right - 0.05, t.left + 0.05]) {
      bar(out, a, b, d - 0.05, d + 0.05, d - 0.05, d + 0.05, Math.max(0, za - 0.45), za + 0.98, Math.max(0, zb - 0.45), zb + 0.98, PANEL, 0.85, KIND.wall, 'rlse')
      bar(out, a, b, d - 0.07, d + 0.07, d - 0.07, d + 0.07, za + 0.98, za + 1.06, zb + 0.98, zb + 1.06, t.kind ? BELT : COPING, 0.85, KIND.steel, 'tbrlse')
    }
  }
}
