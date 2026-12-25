// ─── road-clearance ──────────────────────────────────────────────────────────
// Keeps a carriageway off the buildings it runs past.
//
// WHY THIS EXISTS. A road's width is almost never surveyed: `roadWidth` reads
// `width`, else `lanes × 3.2 m`, else a per-class default. Its centreline is
// often not surveyed either — Middle Huaihai Road outside Wukang Mansion is
// tagged `source=interpolation` and runs 2.6 m from the façade, while four
// lanes give it a 6.7 m half-width. Buffered blindly, the asphalt went four
// metres into the building, and with a loaded IFC on that plot the model
// "ate" the street.
//
// A building outline, by contrast, IS surveyed (and a loaded model is the
// ground truth itself). So where the two disagree the footprint wins: the
// ribbon keeps its width on the free side and gives up only the side that
// would enter the footprint, shifting its centre so the markings still sit
// inside what is drawn. It is never narrower than `minHalf`, and a vertex whose
// centreline is itself inside a footprint (a building passage, an arcade) is
// left alone: the road really does go through there.
//
// PURE: geometry in, geometry out.

import * as THREE from 'three'
import { mitredBorders, type RoadJunctionSurface, type RoadRibbon } from './road-network'

type P = { x: number; y: number }

/** Width a side may regain per unit of length — a 1:3 taper. */
const TAPER_SLOPE = 1 / 3

interface Poly { pts: ReadonlyArray<P>; minX: number; minY: number; maxX: number; maxY: number }

/** Footprints bucketed on a coarse grid; queried by bounding box. */
export interface FootprintIndex {
  query(minX: number, minY: number, maxX: number, maxY: number): Poly[]
  readonly size: number
}

export function buildFootprintIndex(
  rings: ReadonlyArray<ReadonlyArray<P>>, cell: number,
): FootprintIndex {
  const polys: Poly[] = []
  for (const r of rings) {
    if (r.length < 3) continue
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
    for (const p of r) {
      minX = Math.min(minX, p.x); minY = Math.min(minY, p.y)
      maxX = Math.max(maxX, p.x); maxY = Math.max(maxY, p.y)
    }
    polys.push({ pts: r, minX, minY, maxX, maxY })
  }
  const grid = new Map<string, number[]>()
  const key = (i: number, j: number) => `${i},${j}`
  polys.forEach((p, k) => {
    for (let i = Math.floor(p.minX / cell); i <= Math.floor(p.maxX / cell); i++) {
      for (let j = Math.floor(p.minY / cell); j <= Math.floor(p.maxY / cell); j++) {
        const b = grid.get(key(i, j))
        if (b) b.push(k); else grid.set(key(i, j), [k])
      }
    }
  })
  return {
    size: polys.length,
    query(minX, minY, maxX, maxY) {
      const seen = new Set<number>()
      const out: Poly[] = []
      const i0 = Math.floor(minX / cell), i1 = Math.floor(maxX / cell)
      const j0 = Math.floor(minY / cell), j1 = Math.floor(maxY / cell)
      // A query wider than the grid is a degenerate input; scan instead.
      if ((i1 - i0 + 1) * (j1 - j0 + 1) > 4096) {
        return polys.filter((p) => p.maxX >= minX && p.minX <= maxX && p.maxY >= minY && p.minY <= maxY)
      }
      for (let i = i0; i <= i1; i++) {
        for (let j = j0; j <= j1; j++) {
          for (const k of grid.get(key(i, j)) ?? []) {
            if (seen.has(k)) continue
            seen.add(k)
            const p = polys[k]
            if (p.maxX >= minX && p.minX <= maxX && p.maxY >= minY && p.minY <= maxY) out.push(p)
          }
        }
      }
      return out
    },
  }
}

export function pointInRing(p: P, ring: ReadonlyArray<P>): boolean {
  let c = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i], b = ring[j]
    if ((a.y > p.y) !== (b.y > p.y) && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) c = !c
  }
  return c
}

/** Distance along `dir` (unit) from `o` to the first footprint edge, or Infinity. */
function rayHit(o: P, dir: P, polys: ReadonlyArray<Poly>): number {
  let best = Infinity
  for (const poly of polys) {
    const r = poly.pts
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const a = r[j], b = r[i]
      const ex = b.x - a.x, ey = b.y - a.y
      const den = dir.x * ey - dir.y * ex
      if (Math.abs(den) < 1e-30) continue
      const ax = a.x - o.x, ay = a.y - o.y
      const t = (ax * ey - ay * ex) / den
      const u = (ax * dir.y - ay * dir.x) / den
      if (t > 0 && u >= 0 && u <= 1 && t < best) best = t
    }
  }
  return best
}

/** Distance from `o` along the unit `dir` to the first footprint, up to `max`; Infinity past it. */
export function reachTo(index: FootprintIndex, o: P, dir: P, max: number): number {
  const x = o.x + dir.x * max, y = o.y + dir.y * max
  const near = index.query(Math.min(o.x, x), Math.min(o.y, y), Math.max(o.x, x), Math.max(o.y, y))
  if (near.length === 0) return Infinity
  const hit = rayHit(o, dir, near)
  return hit <= max ? hit : Infinity
}

/** The footprints whose box comes within `reach` of the given box. */
function within(polys: ReadonlyArray<Poly>, minX: number, minY: number, maxX: number, maxY: number, reach: number): Poly[] {
  return polys.filter((p) => p.maxX >= minX - reach && p.minX <= maxX + reach && p.maxY >= minY - reach && p.minY <= maxY + reach)
}

/** Slack on a reach, so that rounding never drops a footprint exactly on it. */
const REACH_SLACK = 1.01

export interface ClearanceOptions {
  /** Air left between asphalt and façade. */
  margin: number
  /** Never narrow a side below this. */
  minHalf: number
  /** Densify the centreline to at most this spacing before testing. */
  step: number
}

/**
 * The ribbon, pulled clear of every footprint in `index`. Returns the SAME
 * object when nothing touched it — the common case, and the cheap one.
 */
export function clearRibbon(
  ribbon: RoadRibbon, index: FootprintIndex, o: ClearanceOptions,
): RoadRibbon {
  const cleared = clearCentreline(ribbon, index, o)
  if (cleared === ribbon) return ribbon
  const { left, right, joins } = mitredBorders(cleared.centre, cleared.halfWidths)
  return { ...cleared, left, right, joins }
}

/** The same for anything that is a centreline with half-widths. */
export function clearCentreline<R extends { centre: THREE.Vector2[]; halfWidths: number[] }>(
  ribbon: R, index: FootprintIndex, o: ClearanceOptions,
): R {
  if (index.size === 0 || ribbon.centre.length < 2) return ribbon
  const maxHalf = Math.max(...ribbon.halfWidths)
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
  for (const p of ribbon.centre) {
    minX = Math.min(minX, p.x); minY = Math.min(minY, p.y)
    maxX = Math.max(maxX, p.x); maxY = Math.max(maxY, p.y)
  }
  const near = index.query(minX - maxHalf, minY - maxHalf, maxX + maxHalf, maxY + maxHalf)
  if (near.length === 0) return ribbon

  // Densify, carrying the half-width along.
  const centre: THREE.Vector2[] = []
  const halves: number[] = []
  for (let i = 0; i < ribbon.centre.length - 1; i++) {
    const a = ribbon.centre[i], b = ribbon.centre[i + 1]
    const ha = ribbon.halfWidths[i], hb = ribbon.halfWidths[i + 1] ?? ha
    const n = Math.max(1, Math.ceil(a.distanceTo(b) / o.step))
    for (let k = 0; k < n; k++) {
      centre.push(a.clone().lerp(b, k / n))
      halves.push(ha + (hb - ha) * (k / n))
    }
  }
  centre.push(ribbon.centre[ribbon.centre.length - 1].clone())
  halves.push(ribbon.halfWidths[ribbon.halfWidths.length - 1])

  // Per-side room at each sample: rays along the normal catch the façades the
  // road runs alongside; footprint CORNERS that poke in between two rays are
  // caught by projecting each corner onto the centreline.
  const m = centre.length
  const normals: Array<P | null> = []
  const passage: boolean[] = []
  const pos: number[] = []
  const neg: number[] = []
  for (let i = 0; i < m; i++) {
    const c = centre[i]
    const h = halves[i]
    const d = centre[Math.min(m - 1, i + 1)].clone().sub(centre[Math.max(0, i - 1)])
    // A façade further off than the road is wide takes nothing from it: a long
    // way passes hundreds of buildings, and each sample only meets a few.
    const beside = within(near, c.x, c.y, c.x, c.y, (h + o.margin) * REACH_SLACK)
    const inside = beside.some((p) => pointInRing(c, p.pts))
    passage.push(inside)
    if (d.lengthSq() === 0 || inside) { normals.push(null); pos.push(h); neg.push(h); continue }
    d.normalize()
    const n = { x: -d.y, y: d.x }
    normals.push(n)
    pos.push(Math.min(h, rayHit(c, n, beside) - o.margin))
    neg.push(Math.min(h, rayHit(c, { x: -n.x, y: -n.y }, beside) - o.margin))
  }
  for (let i = 0; i < m - 1; i++) {
    const a = centre[i], b = centre[i + 1]
    const ex = b.x - a.x, ey = b.y - a.y
    const l2 = ex * ex + ey * ey
    if (l2 === 0) continue
    const l = Math.sqrt(l2)
    const reach = Math.max(halves[i], halves[i + 1]) + o.margin
    const beside = within(near, Math.min(a.x, b.x), Math.min(a.y, b.y), Math.max(a.x, b.x), Math.max(a.y, b.y), reach * REACH_SLACK)
    for (const poly of beside) {
      for (const q of poly.pts) {
        const t = ((q.x - a.x) * ex + (q.y - a.y) * ey) / l2
        if (t < 0 || t > 1) continue
        const side = (ex * (q.y - a.y) - ey * (q.x - a.x)) / l
        if (Math.abs(side) > reach) continue
        for (const k of [i, i + 1]) {
          if (!normals[k]) continue
          const room = Math.abs(side) - o.margin
          if (side > 0) pos[k] = Math.min(pos[k], room)
          else neg[k] = Math.min(neg[k], room)
        }
      }
    }
  }
  // Floor, then a slope limit so a narrowing is a taper, not a notch that the
  // mitre turns into a spike. Only ever lowers a value, so it stays clear.
  let touched = false
  for (let i = 0; i < m; i++) {
    pos[i] = Math.max(o.minHalf, pos[i]); neg[i] = Math.max(o.minHalf, neg[i])
  }
  for (const arr of [pos, neg]) {
    for (let i = 1; i < m; i++) arr[i] = Math.min(arr[i], arr[i - 1] + o.step * TAPER_SLOPE)
    for (let i = m - 2; i >= 0; i--) arr[i] = Math.min(arr[i], arr[i + 1] + o.step * TAPER_SLOPE)
  }
  const newCentre: THREE.Vector2[] = []
  const newHalves: number[] = []
  for (let i = 0; i < m; i++) {
    const c = centre[i], n = normals[i], h = halves[i]
    if (!n || passage[i]) { newCentre.push(c); newHalves.push(h); continue }
    const p = Math.min(h, pos[i]), q = Math.min(h, neg[i])
    if (p < h - 1e-9 * h || q < h - 1e-9 * h) touched = true
    const shift = (p - q) / 2
    newCentre.push(new THREE.Vector2(c.x + n.x * shift, c.y + n.y * shift))
    newHalves.push((p + q) / 2)
  }
  if (!touched) return ribbon
  return { ...ribbon, centre: newCentre, halfWidths: newHalves }
}

/**
 * A junction polygon with every vertex that lies inside a footprint pulled
 * back towards the node. The polygon is star-shaped about `at`, so moving a
 * vertex along its own ray keeps it so.
 */
export function clearJunction(
  j: RoadJunctionSurface, index: FootprintIndex, margin: number,
): RoadJunctionSurface {
  if (index.size === 0) return j
  let touched = false
  const polygon = j.polygon.map((v) => {
    const near = index.query(Math.min(v.x, j.at.x), Math.min(v.y, j.at.y), Math.max(v.x, j.at.x), Math.max(v.y, j.at.y))
    if (near.length === 0 || near.some((p) => pointInRing(j.at, p.pts))) return v
    const dir = v.clone().sub(j.at)
    const len = dir.length()
    if (len === 0) return v
    dir.divideScalar(len)
    const hit = rayHit(j.at, dir, near)
    if (hit - margin >= len) return v
    touched = true
    return j.at.clone().addScaledVector(dir, Math.max(0, hit - margin))
  })
  return touched ? { ...j, polygon } : j
}
