// ─── meet-platforms ───────────────────────────────────────────────────────────
// A track runs beside the platform it serves.
//
// OSM's `layer` only orders what crosses: at Tochomae the platforms are on −3 and
// their own rails on −4, and the depths worked out from that put the
// train far under the platform's feet. Where a tunnel runs along a platform, close to its edge,
// for the length of a few cars, that platform is its own: the rails come up (or
// down) to it, and go back to their depth along the line at a grade a train climbs.
// Every height here is an estimate before and after.

import type { P3, Track } from '../../trains/rail-tracks'

/** Middle of a track to the edge of its platform, as people map them. */
const BESIDE_M = 3.4
/** One floor; further off only when nothing else runs beside that platform. */
const REACH_M = 6.6, FAR_M = 18
/** Rails under the platform's edge. */
const RAIL_UNDER_M = 1.35
/** Beside it for at least this long. */
const LEAST_M = 40
/** Back to its own depth at a grade a metro climbs: 5 m in 180 m, steepest in the middle. */
const easeOf = (by: number): number => Math.max(120, Math.abs(by) / 0.028)

/** Tracks of one line this near each other share a station's height. */
const ROOM_M = 17

interface Anchor { s: number; by: number }

function edgeAt(p: P3, ux: number, uy: number, ring: ReadonlyArray<P3>): number {
  let best = Infinity
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy)
    // Along it: a track that crosses under a platform is not its own.
    if (l < 0.5 || Math.abs((dx * ux + dy * uy) / l) < 0.94) continue
    const k = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (l * l)))
    best = Math.min(best, Math.hypot(a.x + dx * k - p.x, a.y + dy * k - p.y))
  }
  return best
}

const span = (r: ReadonlyArray<Anchor>): number => r[r.length - 1].s - r[0].s
const smooth = (k: number): number => k * k * (3 - 2 * k)

function shift(anchors: ReadonlyArray<Anchor>, s: number): number {
  let a: Anchor | null = null, b: Anchor | null = null
  for (const x of anchors) if (x.s <= s) a = x; else { b = x; break }
  const fade = (x: Anchor): number => x.by * (1 - smooth(Math.min(1, Math.abs(x.s - s) / easeOf(x.by))))
  if (a && b) return b.s - a.s < easeOf(a.by) + easeOf(b.by) ? a.by + (b.by - a.by) * smooth((s - a.s) / Math.max(1e-6, b.s - a.s)) : fade(a) + fade(b)
  return a ? fade(a) : b ? fade(b) : 0
}

/** Moves the heights of `tracks` in place. */
export function meetPlatforms(tracks: ReadonlyArray<Track>, platforms: ReadonlyArray<ReadonlyArray<P3>>): void {
  const boxes = platforms.filter((r) => r.length > 2).map((ring) => ({ ring, z: ring[0].z, x0: Math.min(...ring.map((p) => p.x)) - 5, x1: Math.max(...ring.map((p) => p.x)) + 5, y0: Math.min(...ring.map((p) => p.y)) - 5, y1: Math.max(...ring.map((p) => p.y)) + 5 }))
  const was = tracks.map((t) => t.pts.map((p) => p.z)), by = new Map<Track, Anchor[]>()
  const below = (t: Track, i: number): boolean => t.under.some(([a, b]) => t.s[i] >= a - 0.5 && t.s[i] <= b + 0.5)
  const beside = (p: P3, t: Track, i: number, d: { ring: ReadonlyArray<P3>; x0: number; x1: number; y0: number; y1: number }): boolean => {
    if (p.x < d.x0 || p.x > d.x1 || p.y < d.y0 || p.y > d.y1) return false
    const a = t.pts[Math.max(0, i - 1)], b = t.pts[Math.min(t.pts.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.y - a.y) || 1
    return edgeAt(p, (b.x - a.x) / l, (b.y - a.y) / l, d.ring) < BESIDE_M
  }
  // The least distance in height at which any track runs beside each platform.
  const best = boxes.map((d) => { let m = Infinity; for (const t of tracks) t.pts.forEach((p, i) => { const dz = Math.abs(d.z - RAIL_UNDER_M - p.z); if (dz < m && dz < FAR_M && beside(p, t, i, d)) m = dz }); return m })
  for (const t of tracks) {
    if (t.given || t.under.length === 0) continue
    const found: Anchor[][] = []
    let run: Anchor[] = []
    const close = (): void => { if (run.length > 1 && run[run.length - 1].s - run[0].s >= LEAST_M) found.push(run); run = [] }
    t.pts.forEach((p, i) => {
      if (!below(t, i)) { close(); return }
      let near: number | null = null
      for (const [k, d] of boxes.entries()) {
        const dz = d.z - RAIL_UNDER_M - p.z, far = Math.abs(dz)
        if (far > REACH_M && (far > FAR_M || best[k] < far - 2.5)) continue
        if ((near === null || Math.abs(near) > far) && beside(p, t, i, d)) near = dz
      }
      if (near !== null) { const last = run[run.length - 1]; if (last && Math.abs(last.by - near) > 0.05 * (t.s[i] - last.s) + 0.2) close(); run.push({ s: t.s[i], by: near }) } else if (run.length > 0 && t.s[i] - run[run.length - 1].s > 25) close()
    })
    close()
    // The longest platforms first; one that no train could climb to from them is another line's.
    const kept: Anchor[][] = []
    for (const r of found.sort((a, b) => span(b) - span(a))) if (kept.every((k) => { const [a, b] = k[0].s < r[0].s ? [k, r] : [r, k], from = a[a.length - 1], to = b[0]; return Math.abs(to.by - from.by) <= 0.03 * (to.s - from.s) + 0.05 })) kept.push(r)
    if (kept.length > 0) by.set(t, kept.flat().sort((a, b) => a.s - b.s))
  }
  if (by.size === 0) return
  const apply = (list: ReadonlyArray<Track>): void => { for (const t of list) { const a = by.get(t); if (a) t.pts.forEach((p, i) => { p.z = was[tracks.indexOf(t)][i] + shift(a, t.s[i]) }) } }
  apply([...by.keys()])
  // A station is one room: a track of the same line in it, too far from any mapped edge, lies as high as its neighbours.
  const moved = [...by.keys()], along: Track[] = []
  tracks.forEach((t, k) => {
    if (by.has(t) || t.given || !t.line || t.length < 100) return
    const anchors: Anchor[] = []
    t.pts.forEach((p, i) => {
      if (!below(t, i)) return
      let d = ROOM_M, dz: number | null = null
      for (const o of moved) if (o.line === t.line) { const w = was[tracks.indexOf(o)]; o.pts.forEach((q, j) => { const m = Math.hypot(q.x - p.x, q.y - p.y); if (m < d && Math.abs(w[j] - was[k][i]) < 1.5) { d = m; dz = q.z - w[j] } }) }
      if (dz !== null) anchors.push({ s: t.s[i], by: dz })
    })
    if (anchors.length > 1) { by.set(t, anchors); along.push(t) }
  })
  apply(along)
  // What branches off a track that has moved leaves it at its new height.
  for (let pass = 0; pass < 2; pass++) {
    const more: Track[] = []
    tracks.forEach((t, k) => {
      if (by.has(t) || t.given || t.under.length === 0) return
      const ends = [0, t.pts.length - 1].map((i): Anchor | null => {
        const p = t.pts[i], z = was[k][i]
        let d = 1.5, off: number | null = null
        for (const [o] of by) { const w = was[tracks.indexOf(o)]; for (let j = 1; j < o.pts.length; j++) {
          const a = o.pts[j - 1], b = o.pts[j], dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy
          const f = l2 > 0 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2)) : 0, m = Math.hypot(a.x + dx * f - p.x, a.y + dy * f - p.y)
          if (m < d && Math.abs(w[j] - z) < 8) { d = m; off = a.z * (1 - f) + b.z * f - z }
        } }
        return off !== null ? { s: t.s[i], by: off } : null
      })
      // An end that stays where it was holds its place, on a short piece as well.
      if (ends.some(Boolean)) { by.set(t, ends.map((e, i) => e ?? { s: t.s[i ? t.pts.length - 1 : 0], by: 0 })); more.push(t) }
    })
    apply(more)
  }
}
