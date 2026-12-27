// ─── ground-drape ─────────────────────────────────────────────────────────────
// Bending a flat triangulation onto the ground, only where the ground bends.
//
// ground-conform cuts along EVERY line of the terrain's lattice, which is exact
// and right for a lawn: large, few edges. A street surface is all edge — on a
// district the pavements alone came to half a million vertices — while the
// ground under a street is graded and nearly straight. It floats 16 cm over the
// ground, so a few centimetres of chord cannot show.
//
// Splitting is decided on the EDGE, from the edge alone, so the two triangles
// that share it always agree: no T-junction, no crack.
//
// PURE: no three, no scene.

import type { Steps } from './steps'
import type { Face, Vec2 } from './surface-tessellation'

/** Passes before the split stops: 2⁸ pieces of an edge is past any terrain cell. */
const MAX_PASSES = 8
const FACES_PER_STEP = 1500
/** Where a face is asked about, besides its edges: shares of its first two corners. */
const INSIDE = [[1 / 3, 1 / 3], [0.6, 0.2], [0.2, 0.6], [0.2, 0.2]] as const

export interface DrapeOptions {
  /** Ground height at a point, metres. */
  heightM: (x: number, y: number) => number
  /** How far a triangle may stand off the ground, metres. */
  toleranceM: number
  /** Distance between two looks at the ground along an edge, in the points' unit. */
  sample: number
}

export interface Draped { points: Vec2[]; heights: number[]; faces: Face[] }

export function* drapeSteps(
  points: ReadonlyArray<Vec2>, faces: ReadonlyArray<ReadonlyArray<number>>, o: DrapeOptions,
): Steps<Draped> {
  const pts: Vec2[] = points.map((p) => ({ x: p.x, y: p.y }))
  const h: number[] = pts.map((p) => o.heightM(p.x, p.y))
  let open: Face[] = faces.map((f) => [f[0], f[1], f[2]])
  const done: Face[] = []
  /** Midpoint of a split edge, or -1 for one that is straight enough. */
  const edges = new Map<number, number>()
  const key = (a: number, b: number): number => (a < b ? a * 0x4000000 + b : b * 0x4000000 + a)

  const split = (a: number, b: number, at: number): number => {
    const p = a < b ? pts[a] : pts[b], q = a < b ? pts[b] : pts[a]
    pts.push({ x: p.x + (q.x - p.x) * at, y: p.y + (q.y - p.y) * at })
    h.push(o.heightM(pts[pts.length - 1].x, pts[pts.length - 1].y))
    edges.set(key(a, b), pts.length - 1)
    return pts.length - 1
  }
  /** Where the ground leaves the edge by most, if by more than the tolerance. */
  const look = (a: number, b: number): number => {
    const k = key(a, b), seen = edges.get(k)
    if (seen !== undefined) return seen
    const i = Math.min(a, b), j = Math.max(a, b), p = pts[i], q = pts[j]
    const n = Math.min(40, Math.ceil(Math.hypot(q.x - p.x, q.y - p.y) / o.sample))
    let worst = o.toleranceM, at = -1
    for (let s = 1; s < n; s++) {
      const t = s / n
      const d = Math.abs(o.heightM(p.x + (q.x - p.x) * t, p.y + (q.y - p.y) * t) - (h[i] + (h[j] - h[i]) * t))
      if (d > worst) { worst = d; at = t }
    }
    if (at < 0) { edges.set(k, -1); return -1 }
    return split(a, b, at)
  }

  let work = 0
  for (let pass = 0; pass < MAX_PASSES && open.length > 0; pass++) {
    const next: Face[] = []
    // An edge a neighbour split is split here too, so faces already accepted
    // are looked at again whenever one of their edges changed.
    for (const f of open) {
      if (++work % FACES_PER_STEP === 0) yield
      const m = [look(f[0], f[1]), look(f[1], f[2]), look(f[2], f[0])]
      if (m[0] < 0 && m[1] < 0 && m[2] < 0) {
        const [a, b, c] = f.map((i) => pts[i])
        const l = [Math.hypot(b.x - a.x, b.y - a.y), Math.hypot(c.x - b.x, c.y - b.y), Math.hypot(a.x - c.x, a.y - c.y)]
        const e = l[0] >= l[1] && l[0] >= l[2] ? 0 : l[1] >= l[2] ? 1 : 2
        // Too small to split whatever its middle says: nothing to ask.
        if (l[e] <= o.sample) continue
        // The middle alone misses a crease that crosses near a corner.
        for (const [u, v] of INSIDE) {
          const w = 1 - u - v
          if (Math.abs(o.heightM(a.x * u + b.x * v + c.x * w, a.y * u + b.y * v + c.y * w) - (h[f[0]] * u + h[f[1]] * v + h[f[2]] * w)) > o.toleranceM) {
            split(f[e], f[(e + 1) % 3], 0.5)
            break
          }
        }
      }
    }
    for (const f of [...open, ...done.splice(0)]) {
      const m = [0, 1, 2].map((e) => edges.get(key(f[e], f[(e + 1) % 3])) ?? -1)
      const cuts = m.filter((i) => i >= 0).length
      if (cuts === 0) { done.push(f); continue }
      const [a, b, c] = f, [ab, bc, ca] = m
      if (cuts === 3) next.push([a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca])
      else if (cuts === 1) {
        if (ab >= 0) next.push([a, ab, c], [ab, b, c])
        else if (bc >= 0) next.push([a, b, bc], [a, bc, c])
        else next.push([a, b, ca], [ca, b, c])
      } else if (ab < 0) next.push([ca, bc, c], ...quad(pts, a, b, bc, ca))
      else if (bc < 0) next.push([a, ab, ca], ...quad(pts, ab, b, c, ca))
      else next.push([ab, b, bc], ...quad(pts, a, ab, bc, c))
    }
    open = next
  }
  return { points: pts, heights: h, faces: [...done, ...open] }
}

/** A quad as two triangles, across its shorter diagonal. */
function quad(p: ReadonlyArray<Vec2>, a: number, b: number, c: number, d: number): Face[] {
  const ac = Math.hypot(p[a].x - p[c].x, p[a].y - p[c].y), bd = Math.hypot(p[b].x - p[d].x, p[b].y - p[d].y)
  return ac <= bd ? [[a, b, c], [a, c, d]] : [[a, b, d], [b, c, d]]
}
