// ─── ring-round ───────────────────────────────────────────────────────────────
// A roundabout is a circle, and a map gives it five or eight points.
//
// Drawn from point to point its kerbs came out as a polygon with a corner at every street
// that enters. The ring is often cut into one way for each stretch between two arms, two
// points long: alone they say nothing of a circle, together they do. So the ways that hold
// together are fitted as one, and the stretches between their points bend along it.
//
// Every mapped point stays where it is: the streets that enter are joined there. A ring that
// is no circle (an oval, a square drawn as a gyratory) is left as mapped.
//
// PURE: latitude and longitude.

import type { LatLonPoint } from './osm-features'

interface P { x: number; y: number }

/** Radius of what is rounded, metres: a mini-roundabout to the ring of a motorway junction. */
const R_MIN_M = 3, R_MAX_M = 90
/** How far off the circle a point may be: a share of the radius, and metres. */
const OFF = 0.12, OFF_M = 3
/** The bend left at a point, radians. */
const TURN = 0.2

const key = (p: LatLonPoint): string => `${p.lat.toFixed(7)},${p.lon.toFixed(7)}`

/** The circle nearest to these points (least squares), or null when they lie in a line. */
export function circleOf(pts: ReadonlyArray<P>): { x: number; y: number; r: number } | null {
  const n = pts.length
  if (n < 4) return null
  let mx = 0, my = 0
  for (const p of pts) { mx += p.x / n; my += p.y / n }
  let xx = 0, yy = 0, xy = 0, xz = 0, yz = 0, zz = 0
  for (const p of pts) { const x = p.x - mx, y = p.y - my, z = x * x + y * y; xx += x * x; yy += y * y; xy += x * y; xz += x * z; yz += y * z; zz += z }
  const det = xx * yy - xy * xy
  if (det < 1e-3 * (xx + yy) ** 2) return null
  const a = (xz * yy - yz * xy) / (2 * det), b = (yz * xx - xz * xy) / (2 * det)
  return { x: mx + a, y: my + b, r: Math.sqrt(a * a + b * b + zz / n) }
}

/** The lines of roundabouts, bent along their circle: only those that change, by their place in the list. */
export function roundRings(lines: ReadonlyArray<ReadonlyArray<LatLonPoint>>): Map<number, LatLonPoint[]> {
  const out = new Map<number, LatLonPoint[]>()
  // Ways that share a point are one ring.
  const parent = lines.map((_, i) => i), root = (i: number): number => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i }
  const at = new Map<string, number>()
  lines.forEach((l, i) => l.forEach((p) => { const k = key(p), j = at.get(k); if (j === undefined) at.set(k, i); else parent[root(i)] = root(j) }))
  const groups = new Map<number, number[]>()
  lines.forEach((_, i) => { const r = root(i), g = groups.get(r); if (g) g.push(i); else groups.set(r, [i]) })
  for (const group of groups.values()) {
    const o = lines[group[0]][0]
    if (!o) continue
    const kx = 111_320 * Math.cos((o.lat * Math.PI) / 180), ky = 111_132
    const local = (p: LatLonPoint): P => ({ x: (p.lon - o.lon) * kx, y: (p.lat - o.lat) * ky })
    const each = new Map<string, P>()
    for (const i of group) for (const p of lines[i]) each.set(key(p), local(p))
    const pts = [...each.values()], c = circleOf(pts)
    if (!c || c.r < R_MIN_M || c.r > R_MAX_M || pts.some((p) => Math.abs(Math.hypot(p.x - c.x, p.y - c.y) - c.r) > Math.min(OFF_M, c.r * OFF))) continue
    // Seen round enough of it: a slight bend fits any circle.
    const seen = pts.map((p) => Math.atan2(p.y - c.y, p.x - c.x)).sort((a, b) => a - b)
    if (Math.max(...seen.map((a, i) => (i ? a - seen[i - 1] : a + 2 * Math.PI - seen[seen.length - 1]))) > Math.PI * 0.9) continue
    for (const i of group) {
      const line = lines[i], bent: LatLonPoint[] = []
      line.forEach((p, k) => {
        bent.push(p)
        const q = line[k + 1]
        if (!q) return
        const a = local(p), b = local(q), a0 = Math.atan2(a.y - c.y, a.x - c.x), r0 = Math.hypot(a.x - c.x, a.y - c.y), r1 = Math.hypot(b.x - c.x, b.y - c.y)
        let turn = Math.atan2(b.y - c.y, b.x - c.x) - a0
        turn -= Math.round(turn / (2 * Math.PI)) * 2 * Math.PI
        const n = Math.ceil(Math.abs(turn) / TURN)
        // Across the island: no arc of this ring.
        if (n < 2 || Math.abs(turn) > Math.PI * 0.85) return
        for (let j = 1; j < n; j++) { const f = j / n, r = r0 + (r1 - r0) * f, w = a0 + turn * f; bent.push({ lat: o.lat + (c.y + Math.sin(w) * r) / ky, lon: o.lon + (c.x + Math.cos(w) * r) / kx }) }
      })
      if (bent.length > line.length) out.set(i, bent)
    }
  }
  return out
}
