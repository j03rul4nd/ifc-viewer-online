/**
 * The model's real plan outline, from its own geometry.
 *
 * Pure and worker-safe: no DOM, no scene, no fragments. The input is a flat
 * triangle soup already projected to the ground plane — six numbers per
 * triangle, `(x, z)` for each corner, metres in the model's world frame (see
 * collect-vertices.ts). Points are returned as `{ x, y }` where `y` is world Z,
 * the same shape `polygonArea` / `convexHull` take.
 *
 * Why a raster and not a polygon union: a union of thousands of slab and wall
 * triangles is slow and fragile, and the answer only has to be good to the
 * half-metre. Each triangle is centre-sampled into a 0.5 m occupancy grid, the
 * grid boundary is traced into rings (holes kept, so a courtyard stays open),
 * and Douglas-Peucker trims the staircase. Memory is one byte per cell, capped.
 */
import { polygonArea, convexHull } from '../context-suppression'

export interface Pt { x: number; y: number }

export type FootprintMethod = 'raster' | 'hull' | 'aabb'

export interface Footprint {
  /** Convex hull of the projected vertices, counter-clockwise. */
  hull: Pt[]
  /** Rings: counter-clockwise outers, clockwise holes. Empty for 'hull'/'aabb'. */
  outline: Pt[][]
  /** Plan area, m² (outers minus holes; hull or box area for the fallbacks). */
  areaM2: number
  method: FootprintMethod
}

export interface FootprintOptions {
  /** Vertex dedupe snap for the hull, metres. */
  snapM?: number
  /** Occupancy raster cell, metres. Grown automatically to respect `maxCells`. */
  cellM?: number
  /** Douglas-Peucker tolerance, metres. */
  simplifyM?: number
  /** Upper bound on raster cells (one byte each). */
  maxCells?: number
}

const DEFAULTS = { snapM: 0.05, cellM: 0.5, simplifyM: 0.2, maxCells: 16_000_000 }

/** Signed area (CCW positive). */
function signedArea(ring: ReadonlyArray<Pt>): number {
  if (ring.length < 3) return 0
  const ox = ring[0].x
  const oy = ring[0].y
  let t = 0
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    t += (ring[j].x - ox) * (ring[i].y - oy) - (ring[i].x - ox) * (ring[j].y - oy)
  }
  return t / 2
}

/** Hull of the projected vertices after snapping duplicates away. */
function snappedHull(tris: ArrayLike<number>, snapM: number): Pt[] {
  const seen = new Set<number>()
  const pts: Pt[] = []
  const inv = 1 / snapM
  for (let i = 0; i + 1 < tris.length; i += 2) {
    const sx = Math.round(tris[i] * inv)
    const sz = Math.round(tris[i + 1] * inv)
    // Exact for |coord| < ~2^26 snaps (millions of km at 5 cm): not a concern.
    const key = sx * 134217728 + sz
    if (seen.has(key)) continue
    seen.add(key)
    pts.push({ x: sx * snapM, y: sz * snapM })
  }
  return convexHull(pts)
}

function perpDist(p: Pt, a: Pt, b: Pt): number {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const len = Math.hypot(dx, dy)
  if (len === 0) return Math.hypot(p.x - a.x, p.y - a.y)
  return Math.abs((p.x - a.x) * dy - (p.y - a.y) * dx) / len
}

function dpOpen(pts: Pt[], tol: number): Pt[] {
  if (pts.length <= 2) return pts.slice()
  const keep = new Uint8Array(pts.length)
  keep[0] = 1
  keep[pts.length - 1] = 1
  const stack: Array<[number, number]> = [[0, pts.length - 1]]
  while (stack.length) {
    const [s, e] = stack.pop()!
    let best = -1
    let bestD = tol
    for (let i = s + 1; i < e; i++) {
      const d = perpDist(pts[i], pts[s], pts[e])
      if (d > bestD) { bestD = d; best = i }
    }
    if (best >= 0) {
      keep[best] = 1
      stack.push([s, best], [best, e])
    }
  }
  return pts.filter((_, i) => keep[i] === 1)
}

/** Douglas-Peucker on a closed ring, split at its two farthest-apart points. */
export function simplifyRing(ring: Pt[], tol: number): Pt[] {
  if (ring.length <= 4) return ring.slice()
  let far = 0
  let farD = -1
  for (let i = 1; i < ring.length; i++) {
    const d = (ring[i].x - ring[0].x) ** 2 + (ring[i].y - ring[0].y) ** 2
    if (d > farD) { farD = d; far = i }
  }
  const a = dpOpen(ring.slice(0, far + 1), tol)
  const b = dpOpen([...ring.slice(far), ring[0]], tol)
  const out = [...a.slice(0, -1), ...b.slice(0, -1)]
  return out.length >= 3 ? out : ring.slice()
}

/**
 * Trace the boundary of a filled cell grid into closed rings, filled side on
 * the left (outers CCW, holes CW). Vertices are cell corners in grid units.
 */
export function traceRings(grid: Uint8Array, w: number, h: number): Array<Array<[number, number]>> {
  const filled = (i: number, j: number): boolean =>
    i >= 0 && j >= 0 && i < w && j < h && grid[j * w + i] === 1
  const W1 = w + 1
  // Directed edges keyed by start corner; a corner has at most two outgoing.
  const out = new Map<number, number[]>()
  const add = (x0: number, y0: number, x1: number, y1: number): void => {
    const k = y0 * W1 + x0
    const list = out.get(k)
    const v = y1 * W1 + x1
    if (list) list.push(v)
    else out.set(k, [v])
  }
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      if (grid[j * w + i] !== 1) continue
      if (!filled(i, j - 1)) add(i, j, i + 1, j)
      if (!filled(i + 1, j)) add(i + 1, j, i + 1, j + 1)
      if (!filled(i, j + 1)) add(i + 1, j + 1, i, j + 1)
      if (!filled(i - 1, j)) add(i, j + 1, i, j)
    }
  }
  const rings: Array<Array<[number, number]>> = []
  for (const startKey of Array.from(out.keys())) {
    while (out.get(startKey)?.length) {
      const ring: Array<[number, number]> = []
      let cur = startKey
      let prevDx = 0
      let prevDy = 0
      for (;;) {
        const list = out.get(cur)
        if (!list || list.length === 0) break
        const cx = cur % W1
        const cy = (cur - cx) / W1
        // At a saddle (diagonal cells) turn right: keeps the two cells apart.
        let pick = 0
        if (list.length > 1) {
          for (let n = 0; n < list.length; n++) {
            const nx = list[n] % W1 - cx
            const ny = (list[n] - (list[n] % W1)) / W1 - cy
            if (prevDx * ny - prevDy * nx < 0) { pick = n; break }
          }
        }
        const next = list.splice(pick, 1)[0]
        if (list.length === 0) out.delete(cur)
        ring.push([cx, cy])
        const nx = next % W1
        const ny = (next - nx) / W1
        prevDx = nx - cx
        prevDy = ny - cy
        cur = next
        if (cur === startKey) break
      }
      // Drop collinear corners: the staircase is all DP needs to see.
      const clean: Array<[number, number]> = []
      for (let n = 0; n < ring.length; n++) {
        const p = ring[(n + ring.length - 1) % ring.length]
        const c = ring[n]
        const q = ring[(n + 1) % ring.length]
        if ((c[0] - p[0]) * (q[1] - c[1]) - (c[1] - p[1]) * (q[0] - c[0]) !== 0) clean.push(c)
      }
      if (clean.length >= 3) rings.push(clean)
    }
  }
  return rings
}

/**
 * Plan outline of a ground-projected triangle soup, or `null` when there is
 * nothing to project (caller then falls back to the bounding box).
 */
export function projectFootprint(
  tris: ArrayLike<number>,
  options: FootprintOptions = {},
): Footprint | null {
  const o = { ...DEFAULTS, ...options }
  const n = tris.length - (tris.length % 6)
  if (n < 6) return null

  let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity
  for (let i = 0; i < n; i += 2) {
    const x = tris[i], z = tris[i + 1]
    if (!Number.isFinite(x) || !Number.isFinite(z)) continue
    if (x < minX) minX = x
    if (x > maxX) maxX = x
    if (z < minZ) minZ = z
    if (z > maxZ) maxZ = z
  }
  if (!(maxX > minX) || !(maxZ > minZ)) return null

  const hull = snappedHull(tris, o.snapM)
  const hullArea = polygonArea(hull)

  let cell = o.cellM
  const spanX = maxX - minX
  const spanZ = maxZ - minZ
  while (Math.ceil(spanX / cell + 2) * Math.ceil(spanZ / cell + 2) > o.maxCells) cell *= 1.5
  const ox = minX - cell
  const oz = minZ - cell
  const w = Math.ceil(spanX / cell) + 3
  const h = Math.ceil(spanZ / cell) + 3
  const grid = new Uint8Array(w * h)
  const inv = 1 / cell
  let any = false

  for (let t = 0; t < n; t += 6) {
    // Grid units, cell centres at integer + 0.5.
    const ax = (tris[t] - ox) * inv, ay = (tris[t + 1] - oz) * inv
    const bx = (tris[t + 2] - ox) * inv, by = (tris[t + 3] - oz) * inv
    const cx = (tris[t + 4] - ox) * inv, cy = (tris[t + 5] - oz) * inv
    const area2 = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)
    if (!Number.isFinite(area2) || Math.abs(area2) < 1e-9) continue // edge-on face: a wall side
    const i0 = Math.max(0, Math.floor(Math.min(ax, bx, cx) - 0.5))
    const i1 = Math.min(w - 1, Math.ceil(Math.max(ax, bx, cx) - 0.5))
    const j0 = Math.max(0, Math.floor(Math.min(ay, by, cy) - 0.5))
    const j1 = Math.min(h - 1, Math.ceil(Math.max(ay, by, cy) - 0.5))
    const s = area2 > 0 ? 1 : -1
    for (let j = j0; j <= j1; j++) {
      const py = j + 0.5
      for (let i = i0; i <= i1; i++) {
        const px = i + 0.5
        const e0 = s * ((bx - ax) * (py - ay) - (by - ay) * (px - ax))
        const e1 = s * ((cx - bx) * (py - by) - (cy - by) * (px - bx))
        const e2 = s * ((ax - cx) * (py - cy) - (ay - cy) * (px - cx))
        if (e0 >= 0 && e1 >= 0 && e2 >= 0) { grid[j * w + i] = 1; any = true }
      }
    }
  }

  if (!any) return { hull, outline: [], areaM2: hullArea, method: 'hull' }

  const outline: Pt[][] = []
  let areaM2 = 0
  for (const ring of traceRings(grid, w, h)) {
    const world = ring.map(([gx, gy]) => ({ x: ox + gx * cell, y: oz + gy * cell }))
    const simple = simplifyRing(world, o.simplifyM)
    const a = signedArea(simple)
    if (a === 0) continue
    areaM2 += a
    outline.push(simple)
  }
  // Outers first (largest first), then holes.
  outline.sort((p, q) => signedArea(q) - signedArea(p))
  return { hull, outline, areaM2: Math.max(0, areaM2), method: 'raster' }
}

/** The AABB stand-in, in the same local frame, for when there is no geometry. */
export function footprintFromAabb(bounds: {
  center: { x: number; z: number }
  size: { x: number; z: number }
}): Footprint {
  const hx = Math.abs(bounds.size.x) / 2
  const hz = Math.abs(bounds.size.z) / 2
  const c = bounds.center
  const ring: Pt[] = [
    { x: c.x - hx, y: c.z - hz }, { x: c.x + hx, y: c.z - hz },
    { x: c.x + hx, y: c.z + hz }, { x: c.x - hx, y: c.z + hz },
  ]
  return { hull: ring, outline: [ring], areaM2: 4 * hx * hz, method: 'aabb' }
}
