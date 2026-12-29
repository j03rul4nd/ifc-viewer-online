// ─── dam-course ───────────────────────────────────────────────────────────────
// A river ends at a dam and begins again under it.
//
// The map draws the course of a river in one line through its reservoir and its dam, and the
// ribbon drawn along that line climbed the wall as a strip of water in the air. Nothing flows
// there: the water stands behind the wall, and what goes through does so inside it. The line
// is opened at the dam, and close to it given points of its own, so that the river under the
// foot lies on its bed and not on a chord from there to the crest.
//
// PURE: metres in a local plane.

import type { LatLonPoint, OsmFeature } from './osm-features'

interface P { x: number; y: number }

/** Clear of an outline, metres: the foot of a high wall stands out from the crest that was drawn, and a high wall is a long one. */
const offM = (pts: ReadonlyArray<P>, area: boolean): number => {
  let l = 0
  for (const p of pts) l = Math.max(l, Math.hypot(p.x - pts[0].x, p.y - pts[0].y))
  return (area ? 2 : 4) + Math.min(38, l * 0.2)
}
const STEP_M = 3
/** Nearer than this to a dam the course is given a point every other step. */
const NEAR_M = 180

/** The runs of a course that are clear of the dams, with points of their own near them. Null: none is near. */
export function openAtDams(line: ReadonlyArray<P>, dams: ReadonlyArray<{ pts: ReadonlyArray<P>; area: boolean }>): P[][] | null {
  const rooms = dams.map((d) => offM(d.pts, d.area))
  const off = (p: P): number => {
    let best = Infinity
    for (const [k, { pts, area }] of dams.entries()) {
      let inside = false
      const room = rooms[k]
      for (let i = area ? 0 : 1, j = area ? pts.length - 1 : 0; i < pts.length; j = i++) {
        const a = pts[j], b = pts[i], dx = b.x - a.x, dy = b.y - a.y, t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)))
        best = Math.min(best, Math.hypot(a.x + dx * t - p.x, a.y + dy * t - p.y) - room)
        if (area && a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside
      }
      if (inside) return -1
    }
    return best
  }
  const runs: P[][] = [[]]
  let cut = false
  const add = (p: P, d: number): void => {
    if (d < 0) { cut = true; if (runs[runs.length - 1].length) runs.push([]) } else runs[runs.length - 1].push(p)
  }
  for (let i = 0; i < line.length; i++) {
    const p = line[i], d = off(p)
    if (i > 0) {
      const a = line[i - 1], l = Math.hypot(p.x - a.x, p.y - a.y)
      // Further from any dam than it is long: nothing of it can touch one.
      if (Math.min(d, off(a)) < NEAR_M + l) for (let k = 1, n = Math.ceil(l / STEP_M); k < n; k++) {
        const q = { x: a.x + ((p.x - a.x) * k) / n, y: a.y + ((p.y - a.y) * k) / n }, e = off(q)
        if (e < 0 || (e < NEAR_M && (k % 2 === 0 || e < STEP_M))) add(q, e)
      }
    }
    add(p, d)
  }
  return cut ? runs.filter((r) => r.length > 1) : null
}

/** Every course of the list opened at its dams, in place. `buffer` gives a line its banks. */
export function endCoursesAtDams(features: OsmFeature[], buffer: (line: ReadonlyArray<LatLonPoint>, widthM: number) => LatLonPoint[] | null): void {
  const works = features.filter((f) => f.style.infra?.kind === 'dam' && f.ring && f.ring.length > 1)
  if (works.length === 0) return
  const o = works[0].ring![0], kx = 111_320 * Math.cos((o.lat * Math.PI) / 180), ky = 111_132
  const at = (p: LatLonPoint): P => ({ x: (p.lon - o.lon) * kx, y: (p.lat - o.lat) * ky }), back = (p: P): LatLonPoint => ({ lat: o.lat + p.y / ky, lon: o.lon + p.x / kx })
  const dams = works.map((f) => { const r = f.ring!, a = r[0], b = r[r.length - 1]; return { pts: r.map(at), area: r.length > 3 && a.lat === b.lat && a.lon === b.lon } })
  for (let i = features.length - 1; i >= 0; i--) {
    const f = features[i]
    if (f.kind !== 'water' || !f.waterCourse) continue
    const runs = openAtDams(f.waterCourse.line.map(at), dams)
    if (!runs) continue
    const { widthM } = f.waterCourse, parts = runs.flatMap((r, k): OsmFeature[] => {
      const line = r.map(back), ring = buffer(line, widthM)
      return ring ? [{ ...f, id: k === 0 ? f.id : `${f.id}~${k}`, ring, waterCourse: { line, widthM } }] : []
    })
    features.splice(i, 1, ...parts)
  }
}

/** Nothing is paved on a dam by guesswork: is this outline clear of every one? */
export function clearOfDams(features: ReadonlyArray<OsmFeature>): (ring: ReadonlyArray<LatLonPoint>) => boolean {
  const works = features.filter((f) => f.style.infra?.kind === 'dam' && f.ring && f.ring.length > 1).map((f) => f.ring!)
  if (works.length === 0) return () => true
  const o = works[0][0], kx = 111_320 * Math.cos((o.lat * Math.PI) / 180), ky = 111_132, M = 25
  return (ring) => !ring.some((p) => works.some((w) => w.some((a, i) => {
    const b = w[Math.min(w.length - 1, i + 1)], dx = (b.lon - a.lon) * kx, dy = (b.lat - a.lat) * ky, px = (p.lon - a.lon) * kx, py = (p.lat - a.lat) * ky
    const t = Math.max(0, Math.min(1, (px * dx + py * dy) / (dx * dx + dy * dy || 1)))
    return Math.hypot(px - dx * t, py - dy * t) < M
  })))
}
