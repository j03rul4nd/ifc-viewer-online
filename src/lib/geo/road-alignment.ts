// ─── road-alignment ───────────────────────────────────────────────────────────
// FAST ROADS AS CURVES, THROUGH THE POINTS THEY WERE MAPPED BY.
//
// A mapper puts the vertices of a bend ON the road and lets the chords cut its
// inside; and he cuts the road itself into ways wherever a tag changes. Rounded
// one piece at a time, off the vertices, a motorway came out as facets that ran
// inside its bend, with a kink at every node. A road that is driven at speed has
// one tangent at every point. So these get a curve through every vertex, with the
// tangent at a node shared by the two pieces that go on as each other; and a slip
// road leaves along the road it leaves.
//
// The curve never goes far from the chord (OFF_M): the mapped line is the only
// evidence there is, and what stands beside the road was mapped with it.
//
// PURE: any planar unit, `mToN` of them to a metre.

import type * as THREE from 'three'

export interface AlignedEdge { points: THREE.Vector2[]; from: number; to: number }

/** Two pieces that turn more than this into each other do not go on as one (35°). */
const ONWARD_COS = 0.819
/** The curve stays this near the mapped line, metres. */
export const OFF_M = 1.3
/** One facet per this much turn, radians. */
const FACET = 0.045
const LEAST_M = 0.5

interface End { edge: number; atStart: boolean; dir: THREE.Vector2; long: number }

/** Rewrites the points of `which` edges. End points do not move. */
export function alignEdges(edges: ReadonlyArray<AlignedEdge>, which: (edge: number) => boolean, mToN: number): void {
  const nodes = new Map<number, End[]>()
  const chosen: number[] = []
  edges.forEach((e, i) => {
    if (!which(i)) return
    // Two points on top of each other have no direction between them.
    const p = e.points.filter((q, k) => k === 0 || k === e.points.length - 1 || q.distanceTo(e.points[k - 1]) > LEAST_M * mToN)
    if (p.length > 2 && p[p.length - 1].distanceTo(p[p.length - 2]) < LEAST_M * mToN) p.splice(p.length - 2, 1)
    if (p.length < 2 || p[0].distanceTo(p[1]) < 1e-15) return
    e.points = p
    chosen.push(i)
    for (const atStart of [true, false]) {
      const a = atStart ? p[0] : p[p.length - 1], b = atStart ? p[1] : p[p.length - 2], long = a.distanceTo(b)
      const end = { edge: i, atStart, dir: b.clone().sub(a).divideScalar(long || 1), long }, k = atStart ? e.from : e.to, l = nodes.get(k)
      if (l) l.push(end); else nodes.set(k, [end])
    }
  })
  /** The way INTO each edge at its ends, where it is not the chord's. */
  const into = new Map<string, THREE.Vector2>()
  const key = (e: End): string => `${e.edge}:${e.atStart}`
  for (const ends of nodes.values()) {
    const pairs: Array<{ a: End; b: End; cos: number }> = []
    ends.forEach((a, i) => { for (const b of ends.slice(i + 1)) { const cos = -a.dir.dot(b.dir); if (cos > ONWARD_COS) pairs.push({ a, b, cos }) } })
    pairs.sort((p, q) => q.cos - p.cos)
    for (const { a, b } of pairs) {
      const had = into.get(key(a)), has = into.get(key(b))
      if (had && has) continue
      // The third road takes the line of the two that go through.
      if (had) { into.set(key(b), had.clone().negate()); continue }
      if (has) { into.set(key(a), has.clone().negate()); continue }
      // Of the circle through the three points: the shorter chord counts for more.
      const t = a.dir.clone().multiplyScalar(b.long).sub(b.dir.clone().multiplyScalar(a.long)).normalize()
      into.set(key(a), t); into.set(key(b), t.clone().negate())
    }
  }
  for (const i of chosen) edges[i].points = curve(edges[i].points, into.get(`${i}:true`), into.get(`${i}:false`)?.clone().negate(), mToN)
}

/** A curve through all of `p`, `first` and `last` its direction of travel at the ends. */
export function curve(p: ReadonlyArray<THREE.Vector2>, first: THREE.Vector2 | undefined, last: THREE.Vector2 | undefined, mToN: number): THREE.Vector2[] {
  const n = p.length, chord = p.slice(1).map((q, i) => q.clone().sub(p[i])), long = chord.map((c) => c.length())
  const unit = chord.map((c, i) => c.clone().divideScalar(long[i] || 1))
  /** Direction arriving at and leaving each point: the same one, but at a corner. */
  const arrive: THREE.Vector2[] = [], leave: THREE.Vector2[] = []
  for (let i = 0; i < n; i++) {
    if (i === 0) { leave.push(first ?? unit[0]); arrive.push(leave[0]); continue }
    if (i === n - 1) { arrive.push(last ?? unit[n - 2]); leave.push(arrive[i]); continue }
    if (unit[i - 1].dot(unit[i]) < ONWARD_COS) { arrive.push(unit[i - 1]); leave.push(unit[i]); continue }
    const t = unit[i - 1].clone().multiplyScalar(long[i]).add(unit[i].clone().multiplyScalar(long[i - 1])).normalize()
    arrive.push(t); leave.push(t)
  }
  const out = [p[0].clone()]
  for (let i = 0; i + 1 < n; i++) {
    const a = leave[i], b = arrive[i + 1], u = unit[i], l = long[i]
    const turn = (v: THREE.Vector2): number => Math.atan2(u.x * v.y - u.y * v.x, u.dot(v))
    const ta = turn(a), tb = turn(b), off = 0.15 * l * (Math.abs(Math.sin(ta)) + Math.abs(Math.sin(tb)))
    const pull = l * Math.min(1, (OFF_M * mToN) / Math.max(off, 1e-30))
    const steps = Math.min(16, Math.ceil((Math.abs(ta) + Math.abs(tb)) / FACET))
    for (let k = 1; k < steps; k++) {
      const t = k / steps, t2 = t * t, t3 = t2 * t
      out.push(p[i].clone().multiplyScalar(2 * t3 - 3 * t2 + 1).add(a.clone().multiplyScalar(pull * (t3 - 2 * t2 + t)))
        .add(p[i + 1].clone().multiplyScalar(3 * t2 - 2 * t3)).add(b.clone().multiplyScalar(pull * (t3 - t2))))
    }
    out.push(p[i + 1].clone())
  }
  return out
}
