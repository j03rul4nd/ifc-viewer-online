// ─── ground-conform ───────────────────────────────────────────────────────────
// Cutting a park, a beach or a square along the triangles of the drawn ground.
//
// A layer laid on the relief used to be split until its edges were short enough,
// on its own outline, and its corners put at the ground's height. Two different
// triangulations of one uneven surface only agree at their corners: between
// them the ground came up through the lawn in pale shards, metres long where the
// elevation is rough or the grid is wide, and no lift or depth bias settles that
// at every distance. Cut along the ground's own triangles, every piece lies IN
// one of them, so there is nothing left to come through.
//
// The ground is two grids: the fine patch (geo-terrain) and, beyond it, the
// lattice the map tiles are lifted on (tile-displace). Both are three's
// PlaneGeometry, whose cells split where column + row is a whole number: three
// families of parallel lines, which is all that is cut along here. A cell of the
// patch that is itself split (ground-near) is cut again along its own.
//
// Pure: no three, no fetch.

import { coarseTexelN, latticeSurfaceN } from './coarse-dem'
import { isSplit, nearHeightM } from './ground-near'
import type { PatchSamples } from './ground-samples'
import { runToEnd, type Steps } from './steps'
import type { Face, Vec2 } from './surface-tessellation'

/** Polygons cut between two pauses: about a millisecond. */
const CUTS_PER_STEP = 400

/** Nearer than this to a line, in cells, a corner is on it. */
const ON_LINE = 1e-5

/**
 * The height the ground is DRAWN at, metres: the patch's heights across each of
 * its triangles (samplePatchM is bilinear, and differs inside a cell), and the
 * tiles' lattice beyond it.
 */
export function drawnGroundM(p: PatchSamples, nx: number, ny: number): number {
  const { grid, heights: h } = p, verts = grid + 1
  const gx = ((nx - p.centre.nx) / p.sizeN + 0.5) * grid
  const gy = (0.5 - (ny - p.centre.ny) / p.sizeN) * grid
  if (p.coarse && (gx < 0 || gy < 0 || gx > grid || gy > grid)) return latticeSurfaceN(p.coarse, nx, ny)
  const near = p.near ? nearHeightM(p.near, gx, gy) : null
  if (near !== null) return near
  const fx = Math.min(grid, Math.max(0, gx)), fy = Math.min(grid, Math.max(0, gy))
  const i = Math.min(grid - 1, Math.floor(fx)), j = Math.min(grid - 1, Math.floor(fy))
  const u = fx - i, v = fy - j, k = j * verts + i
  const a = h[k], b = h[k + verts], c = h[k + verts + 1], d = h[k + 1]
  return u + v <= 1 ? a + u * (d - a) + v * (b - a) : c + (1 - u) * (b - c) + (1 - v) * (d - c)
}

/** A grid's lines: column = ax·x + bx, row = ay·y + by, in the points' own unit. */
interface Lines { ax: number; bx: number; ay: number; by: number }

/**
 * Cut a triangulation along the drawn ground. `points` are normalized once
 * scaled by `unitN` and moved to `origin`. Null when it would take more than
 * `maxPoints`: the caller keeps its own, coarser split.
 *
 * Neighbours stay joined: a cut on a shared edge is worked out from the edge
 * alone, and both sides use the same point.
 */
export function conformToGround(...args: Parameters<typeof conformSteps>): Conformed | null {
  return runToEnd(conformSteps(...args))
}

export interface Conformed { points: Vec2[]; faces: Face[] }

/** `conformToGround`, handing the main thread back as it goes (see steps). */
export function* conformSteps(
  points: ReadonlyArray<Vec2>, faces: ReadonlyArray<ReadonlyArray<number>>,
  ground: PatchSamples, origin: Vec2, unitN: number, maxPoints: number,
): Steps<Conformed | null> {
  const pts: Vec2[] = points.map((p) => ({ x: p.x, y: p.y }))
  const half = ground.sizeN / 2, cell = ground.sizeN / ground.grid
  const fine: Lines = {
    ax: unitN / cell, bx: (origin.x - ground.centre.nx + half) / cell,
    ay: -unitN / cell, by: (ground.centre.ny + half - origin.y) / cell,
  }
  // The patch's own extent, in the points' unit.
  const x0 = (ground.centre.nx - half - origin.x) / unitN, x1 = x0 + ground.sizeN / unitN
  const y0 = (ground.centre.ny - half - origin.y) / unitN, y1 = y0 + ground.sizeN / unitN
  let wide: Lines | null = null
  if (ground.coarse) {
    const t = coarseTexelN(ground.coarse)
    wide = { ax: unitN / t, bx: (origin.x + 0.5) / t, ay: -unitN / t, by: (0.5 - origin.y) / t }
  }

  // About a point per cell: what cannot fit is refused before any of it is cut.
  const cellArea = unitArea(fine), wideArea = wide ? unitArea(wide) : Infinity
  let expected = pts.length
  for (const [i, j, k] of faces) {
    const a = pts[i], b = pts[j], c = pts[k]
    const area = Math.abs((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)) / 2
    const inPatch = [a, b, c].every((p) => p.x >= x0 && p.x <= x1 && p.y >= y0 && p.y <= y1)
    expected += area / (inPatch ? cellArea : wideArea)
  }
  if (expected > maxPoints) return null

  let polys: number[][] = faces.map((f) => [f[0], f[1], f[2]])
  if (wide) {
    const beyond = (poly: number[]): boolean => poly.some((i) => pts[i].x < x0 || pts[i].x > x1 || pts[i].y < y0 || pts[i].y > y1)
    const cut = yield* cutAlong(pts, polys.filter(beyond), wide, maxPoints)
    if (!cut) return null
    polys = [...polys.filter((p) => !beyond(p)), ...cut]
  }
  const over = (poly: number[]): boolean => {
    let a = Infinity, b = -Infinity, c = Infinity, d = -Infinity
    for (const i of poly) { const p = pts[i]; a = Math.min(a, p.x); b = Math.max(b, p.x); c = Math.min(c, p.y); d = Math.max(d, p.y) }
    return b > x0 && a < x1 && d > y0 && c < y1
  }
  const near = yield* cutAlong(pts, polys.filter(over), fine, maxPoints)
  if (!near) return null
  polys = [...polys.filter((p) => !over(p)), ...near]
  const finer = ground.near
  if (finer) {
    const inSplit = (poly: number[]): boolean => {
      let x = 0, y = 0
      for (const i of poly) { x += pts[i].x; y += pts[i].y }
      return isSplit(finer, Math.floor(fine.ax * (x / poly.length) + fine.bx), Math.floor(fine.ay * (y / poly.length) + fine.by))
    }
    const k = finer.n, whole: number[][] = [], again: number[][] = []
    for (const p of polys) (inSplit(p) ? again : whole).push(p)
    yield
    const cut = yield* cutAlong(pts, again, { ax: fine.ax * k, bx: fine.bx * k, ay: fine.ay * k, by: fine.by * k }, maxPoints)
    if (!cut) return null
    polys = whole
    for (const p of cut) polys.push(p)
  }

  yield
  const out: Face[] = []
  for (const poly of polys) {
    for (let i = 1; i < poly.length - 1; i++) {
      const a = pts[poly[0]], b = pts[poly[i]], c = pts[poly[i + 1]]
      // Corners in a line: a sliver with no area, left by a cut through a corner.
      if (Math.abs((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)) > 1e-9 * unitArea(fine)) out.push([poly[0], poly[i], poly[i + 1]])
    }
  }
  return { points: pts, faces: out }
}

/** Area of one fine cell, in the points' unit. */
const unitArea = (l: Lines): number => Math.abs(1 / (l.ax * l.ay))

/** Cut convex polygons along columns, rows and diagonals. New corners go to `pts`. */
function* cutAlong(pts: Vec2[], polys: number[][], l: Lines, maxPoints: number): Steps<number[][] | null> {
  const families: Array<[number, number, number]> = [
    [l.ax, 0, l.bx], [0, l.ay, l.by], [l.ax, l.ay, l.bx + l.by],
  ]
  let current = polys
  for (const [a, b, c] of families) {
    const at = (i: number): number => {
      const s = a * pts[i].x + b * pts[i].y + c, r = Math.round(s)
      return Math.abs(s - r) < ON_LINE ? r : s
    }
    /** Corners cut into each edge, from its lower-numbered end. */
    const edges = new Map<number, Map<number, number>>()
    const cross = (i: number, j: number, si: number, sj: number, line: number): number => {
      const lo = Math.min(i, j), hi = Math.max(i, j), key = lo * 0x4000000 + hi
      let on = edges.get(key)
      if (!on) edges.set(key, on = new Map())
      const seen = on.get(line)
      if (seen !== undefined) return seen
      const [p, q, sp, sq] = i < j ? [pts[i], pts[j], si, sj] : [pts[j], pts[i], sj, si]
      const t = (line - sp) / (sq - sp)
      pts.push({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t })
      on.set(line, pts.length - 1)
      return pts.length - 1
    }
    const next: number[][] = []
    let cuts = 0
    for (const poly of current) {
      if (++cuts >= CUTS_PER_STEP) { cuts = 0; yield }
      const s = poly.map(at)
      let min = Infinity, max = -Infinity
      for (const v of s) { if (v < min) min = v; if (v > max) max = v }
      const first = Math.floor(min) + 1, last = Math.ceil(max) - 1
      if (first > last) { next.push(poly); continue }
      if (pts.length + (last - first) * 2 > maxPoints) return null
      cuts += (last - first) >> 1
      // The outline with every crossing in it; a strip is what lies in its band.
      const strips: number[][] = Array.from({ length: last - first + 2 }, () => [])
      const put = (i: number, v: number): void => {
        const k = Math.floor(v) - first + 1
        if (Number.isInteger(v)) { // on a line: a corner of both its strips
          if (k - 1 >= 0) strips[k - 1].push(i)
          if (k < strips.length) strips[k].push(i)
        } else strips[k].push(i)
      }
      for (let e = 0; e < poly.length; e++) {
        const i = poly[e], j = poly[(e + 1) % poly.length], si = s[e], sj = s[(e + 1) % poly.length]
        put(i, si)
        if (si < sj) for (let k = Math.floor(si) + 1; k < sj; k++) put(cross(i, j, si, sj, k), k)
        else for (let k = Math.ceil(si) - 1; k > sj; k--) put(cross(i, j, si, sj, k), k)
      }
      for (const strip of strips) if (strip.length >= 3) next.push(strip)
    }
    current = next
    if (pts.length > maxPoints) return null
  }
  return current
}
