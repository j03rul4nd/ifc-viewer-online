// ─── model-in-block ──────────────────────────────────────────────────
// A HOUSE THAT THE MAP HAS AS PART OF A WHOLE BLOCK.
//
// Mappers draw a street block, a campus or a row of houses as one building. The
// file of one house of it lies wholly inside that outline, and the outline is far
// too large to go for it (context-suppression): so the house was never seen. Its
// plot is cut out of the block, which stands on round it, party walls and all.
//
// PURE: outlines in metres in, features out.

import ClipperLib from 'clipper-lib'
import { outlineRemainder } from './building-parts'
import type { Openable } from './host-building'
import type { LatLonPoint } from './osm-features'

interface P { x: number; y: number }

export interface HouseOnMap {
  modelId: string
  /** Outlines of what stands over the ground, metres in the plane of the map. */
  plan: ReadonlyArray<ReadonlyArray<P>>
}

/** With less than this of the house in one outline it stands beside it. */
const HELD_SHARE = 0.55
/** Nobody can tell what this small a thing is a house of: a mast, a stair. */
const LEAST_M2 = 12
/** What is left of the block between the house and the street, and is thinner, was the same front drawn a little off. */
const SLIVER_M = 3
const CLEAR_M = 0.03

const areaOf = (r: ReadonlyArray<P>): number => {
  let a = 0
  for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; a += (p.x - r[0].x) * (q.y - r[0].y) - (q.x - r[0].x) * (p.y - r[0].y) }
  return Math.abs(a) / 2
}
const netOf = (list: ReadonlyArray<{ ring: P[]; holes: P[][] }>): number =>
  list.reduce((a, r) => a + areaOf(r.ring) - r.holes.reduce((b, h) => b + areaOf(h), 0), 0)

/** Outlines pushed out by `d`, square at their corners, joined where they meet. */
function grown(plan: ReadonlyArray<ReadonlyArray<P>>, d: number): P[][] {
  const C = ClipperLib, K = 1000, o = new C.ClipperOffset(2, 50), out: Array<Array<{ X: number; Y: number }>> = []
  o.AddPaths(plan.map((r) => {
    const path = r.map((p) => ({ X: Math.round(p.x * K), Y: Math.round(p.y * K) }))
    return C.Clipper.Orientation(path) ? path : path.reverse()
  }), C.JoinType.jtMiter, C.EndType.etClosedPolygon)
  o.Execute(out, d * K)
  return out.map((r) => r.map((p) => ({ x: p.X / K, y: p.Y / K })))
}

/**
 * Cut the plot of every house out of the building that holds it.
 *
 * `frameOf` gives a building's plan in the same metres.
 * `keep` has the buildings somebody asked to see whole.
 */
export function openBlocks<T extends Openable>(
  features: ReadonlyArray<T>, houses: ReadonlyArray<HouseOnMap>, keep: ReadonlySet<string>,
  frameOf: (f: T) => { ring: P[]; holes: P[][] }, toLatLon: (p: P) => LatLonPoint,
): T[] {
  let out = features as T[]
  for (const house of houses) {
    const plan = house.plan.filter((r) => r.length >= 3), size = plan.reduce((a, r) => a + areaOf(r), 0)
    if (size < LEAST_M2) continue
    const box = [Infinity, Infinity, -Infinity, -Infinity]
    for (const r of plan) for (const p of r) { box[0] = Math.min(box[0], p.x); box[1] = Math.min(box[1], p.y); box[2] = Math.max(box[2], p.x); box[3] = Math.max(box[3], p.y) }
    const next: T[] = []
    let cut = false
    for (const f of out) {
      next.push(f)
      if (f.ring.length < 3 || keep.has(f.id) || f.host) continue
      const { ring, holes } = frameOf(f)
      if (ring.every((p) => p.x < box[0]) || ring.every((p) => p.x > box[2]) || ring.every((p) => p.y < box[1]) || ring.every((p) => p.y > box[3])) continue
      const whole = areaOf(ring) - holes.reduce((a, h) => a + areaOf(h), 0)
      if ((whole - netOf(outlineRemainder(ring, holes, plan))) / size < HELD_SHARE) continue
      // Within reach of the house a thin strip goes too; farther off the block keeps every corner.
      const near = grown(plan, SLIVER_M + 1), clear = grown(plan, CLEAR_M)
      const far = outlineRemainder(ring, holes, near), thick = outlineRemainder(ring, holes, clear, SLIVER_M / 2)
      const back = (r: P[]): LatLonPoint[] => r.map(toLatLon)
      // Party walls: blank as far up as they go, never a front with windows.
      const plots = [...(f.plots ?? []), ...clear.map(back)]
      next.pop()
      for (const rest of joined([...far, ...thick])) next.push({ ...f, ring: back(rest.ring), holes: rest.holes.map(back), plots })
      cut = true
    }
    if (cut) out = next
  }
  return out
}

function joined(list: ReadonlyArray<{ ring: P[]; holes: P[][] }>): Array<{ ring: P[]; holes: P[][] }> {
  const C = ClipperLib, K = 1000, c = new C.Clipper(), tree = new C.PolyTree()
  const path = (r: ReadonlyArray<P>, solid: boolean): Array<{ X: number; Y: number }> => {
    const p = r.map((q) => ({ X: Math.round(q.x * K), Y: Math.round(q.y * K) }))
    return C.Clipper.Orientation(p) === solid ? p : p.reverse()
  }
  for (const r of list) { c.AddPath(path(r.ring, true), C.PolyType.ptSubject, true); for (const h of r.holes) c.AddPath(path(h, false), C.PolyType.ptSubject, true) }
  c.Execute(C.ClipType.ctUnion, tree, C.PolyFillType.pftNonZero, C.PolyFillType.pftNonZero)
  const out: Array<{ ring: P[]; holes: P[][] }> = [], back = (p: ReadonlyArray<{ X: number; Y: number }>): P[] => p.map((q) => ({ x: q.X / K, y: q.Y / K }))
  const visit = (n: ReturnType<typeof tree.Childs>[number]): void => {
    if (!n.IsHole()) out.push({ ring: back(n.Contour()), holes: n.Childs().map((h) => back(h.Contour())) })
    for (const k of n.Childs()) visit(k)
  }
  for (const n of tree.Childs()) visit(n)
  return out
}
