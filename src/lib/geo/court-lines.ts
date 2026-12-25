// ─── court-lines ──────────────────────────────────────────────────────────────
// The lines of a sports court, where its outline says which court it is.
//
// OSM gives a pitch its `sport` and its outline, never its lines. The lines are
// a standard, so they can be drawn honestly ONLY where the outline has the size
// the standard asks for: a rectangle that near 28 by 15 m tagged basketball is a
// basketball court. A yard of any other shape stays a coloured floor.
//
// PURE: metres in, rings out.

import type { P2 } from './street-surface'

/** Width of a painted line, metres: a standard 5 to 12 cm, a little over so it survives. */
const LINE_M = 0.1
/** How much of its rectangle an outline has to fill to be one. */
const RECT_SHARE = 0.9

interface Court {
  /** Field of play, metres. */
  long: number; wide: number
  /** How much smaller than that the outline may be (a court drawn on its own lines), and how much larger (with its run-off). */
  under: number; over: readonly [number, number]
  /** Follows the outline's size: a football pitch has no single one. */
  stretch?: boolean
}
const COURTS: Readonly<Record<string, Court>> = {
  tennis: { long: 23.77, wide: 10.97, under: 0.6, over: [17, 10] },
  basketball: { long: 28, wide: 15, under: 4, over: [6, 5] },
  handball: { long: 40, wide: 20, under: 2.5, over: [6, 6] },
  futsal: { long: 40, wide: 20, under: 6, over: [6, 6] },
  volleyball: { long: 18, wide: 9, under: 0.5, over: [10, 8] },
  padel: { long: 20, wide: 10, under: 0.5, over: [1.5, 1.5] },
  soccer: { long: 105, wide: 68, under: 20, over: [16, 24], stretch: true },
}

/** The upright rectangle an outline fills: centre, long axis and both sizes. */
export function rectOfRing(ring: ReadonlyArray<P2>): { c: P2; u: P2; long: number; wide: number; share: number } | null {
  const n = ring.length
  if (n < 4) return null
  let best: { c: P2; u: P2; long: number; wide: number; area: number } | null = null, area = 0
  for (let i = 0; i < n; i++) {
    const a = ring[i], b = ring[(i + 1) % n], len = Math.hypot(b.x - a.x, b.y - a.y)
    area += (a.x * b.y - b.x * a.y) / 2
    if (len < 1) continue
    const u = { x: (b.x - a.x) / len, y: (b.y - a.y) / len }
    let s0 = Infinity, s1 = -Infinity, t0 = Infinity, t1 = -Infinity
    for (const p of ring) {
      const s = p.x * u.x + p.y * u.y, t = p.y * u.x - p.x * u.y
      s0 = Math.min(s0, s); s1 = Math.max(s1, s); t0 = Math.min(t0, t); t1 = Math.max(t1, t)
    }
    const box = (s1 - s0) * (t1 - t0)
    if (best && box >= best.area) continue
    const s = (s0 + s1) / 2, t = (t0 + t1) / 2, along = s1 - s0 >= t1 - t0
    best = {
      c: { x: u.x * s - u.y * t, y: u.y * s + u.x * t }, u: along ? u : { x: -u.y, y: u.x },
      long: Math.max(s1 - s0, t1 - t0), wide: Math.min(s1 - s0, t1 - t0), area: box,
    }
  }
  return best && best.area > 0 ? { ...best, share: Math.abs(area) / best.area } : null
}

/** The court's painted lines as rings, or none where the outline is not that court. */
export function courtLines(sport: string | undefined, ring: ReadonlyArray<P2>): P2[][] {
  const court = sport ? COURTS[sport] : undefined
  const r = court ? rectOfRing(ring) : null
  if (!court || !r || r.share < RECT_SHARE) return []
  if (r.long < court.long - court.under || r.wide < court.wide - court.under
    || r.long > court.long + court.over[0] || r.wide > court.wide + court.over[1]) return []
  // A court drawn a little small is the outline's; a football pitch keeps a metre of grass.
  const margin = court.stretch ? 1 : LINE_M / 2
  const L = court.stretch ? r.long - 2 * margin : Math.min(court.long, r.long - 2 * margin)
  const W = court.stretch ? r.wide - 2 * margin : Math.min(court.wide, r.wide - 2 * margin)
  const out: P2[][] = []
  const at = (s: number, t: number): P2 => ({ x: r.c.x + r.u.x * s - r.u.y * t, y: r.c.y + r.u.y * s + r.u.x * t })
  const h = LINE_M / 2, l2 = L / 2, w2 = W / 2
  const box = (s0: number, t0: number, s1: number, t1: number): void => { out.push([at(s0, t0), at(s1, t0), at(s1, t1), at(s0, t1)]) }
  /** A line along the court, across it, and an arc about a point of its axis. */
  const along = (s0: number, s1: number, t: number): void => box(Math.min(s0, s1) - h, t - h, Math.max(s0, s1) + h, t + h)
  const across = (s: number, t0: number, t1: number): void => box(s - h, Math.min(t0, t1) - h, s + h, Math.max(t0, t1) + h)
  const arc = (s: number, t: number, radius: number, from: number, to: number): void => {
    const n = Math.max(4, Math.ceil((Math.abs(to - from) / Math.PI) * 14))
    for (let i = 0; i < n; i++) {
      const a = from + ((to - from) * i) / n, b = from + ((to - from) * (i + 1)) / n
      out.push([
        at(s + Math.cos(a) * (radius - h), t + Math.sin(a) * (radius - h)), at(s + Math.cos(a) * (radius + h), t + Math.sin(a) * (radius + h)),
        at(s + Math.cos(b) * (radius + h), t + Math.sin(b) * (radius + h)), at(s + Math.cos(b) * (radius - h), t + Math.sin(b) * (radius - h)),
      ])
    }
  }
  for (const k of [-1, 1]) { along(-l2, l2, k * w2); across(k * l2, -w2, w2) }
  const ends = [-1, 1] as const
  if (sport === 'tennis') {
    for (const k of ends) { along(-l2, l2, k * 4.115); across(k * 6.4, -4.115, 4.115) }
    along(-6.4, 6.4, 0)
  } else if (sport === 'padel') {
    for (const k of ends) across(k * 6.95, -w2, w2)
    along(-6.95, 6.95, 0)
  } else if (sport === 'volleyball') {
    across(0, -w2, w2)
    for (const k of ends) across(k * 3, -w2, w2)
  } else {
    across(0, -w2, w2)
    arc(0, 0, sport === 'basketball' ? 1.8 : sport === 'soccer' ? 9.15 : 3, 0, Math.PI * 2)
    for (const k of ends) {
      const goal = k * l2
      if (sport === 'basketball') {
        for (const t of ends) along(goal, goal - k * 5.8, t * 2.45)
        across(goal - k * 5.8, -2.45, 2.45)
        const hoop = goal - k * 1.575, reach = 6.75, side = w2 - 0.9, a = Math.asin(Math.min(1, side / reach))
        for (const t of ends) along(goal, hoop - k * Math.cos(a) * reach, t * side)
        if (k > 0) arc(hoop, 0, reach, Math.PI - a, Math.PI + a)
        else arc(hoop, 0, reach, -a, a)
      } else if (sport === 'soccer') {
        for (const [deep, half] of [[16.5, 20.16], [5.5, 9.16]]) {
          for (const t of ends) along(goal, goal - k * deep, t * Math.min(half, w2 - 1))
          across(goal - k * deep, -Math.min(half, w2 - 1), Math.min(half, w2 - 1))
        }
      } else {
        // Handball and futsal: two quarter circles joined by the goal's width.
        for (const t of ends) arc(goal, t * 1.5, 6, k > 0 ? (t > 0 ? Math.PI / 2 : Math.PI) : (t > 0 ? 0 : -Math.PI / 2), k > 0 ? (t > 0 ? Math.PI : Math.PI * 1.5) : (t > 0 ? Math.PI / 2 : 0))
        across(goal - k * 6, -1.5, 1.5)
      }
    }
  }
  return out
}
