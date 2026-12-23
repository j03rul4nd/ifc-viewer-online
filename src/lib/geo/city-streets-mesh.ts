// ─── city-streets-mesh ────────────────────────────────────────────────────────
// A cell's streets as one indexed mesh: what lies on the ground first (drawn in
// painting order, no depth), then what stands on it (decks, their sides and
// piers, with depth). Runs in the cells worker.

import { ShapeUtils, Vector2 } from 'three'
import { cellGroundZ, type StreetFrame } from './city-streets-frame'
import {
  cutShape, decodeStreets, flatStreets, junctionNodes, nearSegment, outOfStreets, overDistrict, ownPieces, paintLines, ribbonOutline, simplifyLine, PAINT_TONE,
  type Box, type OwnedWay, type Poly, type StreetDetail, type TileStreets,
} from './city-streets'
import { bridgeSlabs, deckDepthM, deckGroups, deckSampler, solveHeights, splitRaised, RAISED_M, SLAB_REACH_M, type HeightAt, type Slab } from './city-decks'
import { placePiers } from './deck-supports'
import { SIDEWALK_TONE } from './sidewalks'
import type { Pt } from './city-cells'

export { decodeStreets }

type Tone = readonly [number, number, number]

/** Height of a carriageway over the ground, metres: LINEAR_LIFT_M.road in osm-scene. */
const LIFT_M = 0.25
/** The ground may leave a street's plane by this much before it is split: the lift and a little of the depth nudge. */
const GROUND_TOL_M = 0.35
/** ...and at the far level, a kilometre and more away. */
const FAR_TOL_M = 1.2
const MAX_EDGE_M = 120
const UP: Tone = [0, 0, 1]
/** Concrete of a deck's side, its underside and its piers. */
const CONCRETE: Tone = [0.50, 0.49, 0.47]

export interface StreetMeshData {
  /** Metres around the cell's centre, z over the ground datum. */
  position: Float32Array
  color: Float32Array
  normal: Float32Array
  rough: Float32Array
  index: Uint32Array
  /** Indices of the ground part; what is solid follows. */
  flat: number
  /** Where the solids end: from here on, what is laid over the district's pavement. */
  over: number
  triangles: number
}

/**
 * Split a flat triangulation until it follows `z` within `tol`. Each edge is
 * judged on its own, so the two triangles on it agree and no crack opens.
 */
export function followSurface(
  pts: Pt[], faces: Array<[number, number, number]>, z: (p: Pt) => number, tol = GROUND_TOL_M, maxEdge = MAX_EDGE_M,
): { pts: Pt[]; zs: number[]; faces: Array<[number, number, number]> } {
  const out = pts.slice(), zs = out.map(z)
  const mids = new Map<number, number>()
  const mid = (i: number, j: number): number => {
    const lo = Math.min(i, j), hi = Math.max(i, j), key = lo * 0x4000000 + hi
    const seen = mids.get(key)
    if (seen !== undefined) return seen
    const a = out[lo], b = out[hi], len = Math.hypot(b.x - a.x, b.y - a.y)
    let split = len > maxEdge
    if (!split && len > 3) {
      const n = Math.min(12, Math.max(2, Math.ceil(len / 10)))
      for (let k = 1; k < n && !split; k++) {
        const t = k / n
        split = Math.abs(z({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }) - (zs[lo] + (zs[hi] - zs[lo]) * t)) > tol
      }
    }
    let at = -1
    if (split) { const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; at = out.length; out.push(m); zs.push(z(m)) }
    mids.set(key, at)
    return at
  }
  let work = faces
  const done: Array<[number, number, number]> = []
  for (let pass = 0; pass < 9 && work.length > 0; pass++) {
    const next: Array<[number, number, number]> = []
    for (const [a, b, c] of work) {
      const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a), n = +(ab >= 0) + +(bc >= 0) + +(ca >= 0)
      if (n === 0) { done.push([a, b, c]); continue }
      if (n === 3) { next.push([a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]); continue }
      // Turn it so the edge that stays (n = 2) or the one that splits (n = 1) is a known one.
      if (n === 1) {
        const [p, q, r, m] = ab >= 0 ? [a, b, c, ab] : bc >= 0 ? [b, c, a, bc] : [c, a, b, ca]
        next.push([p, m, r], [m, q, r])
      } else {
        const [p, q, r, m, k] = ab < 0 ? [a, b, c, bc, ca] : bc < 0 ? [b, c, a, ca, ab] : [c, a, b, ab, bc]
        next.push([p, q, m], [p, m, k], [k, m, r])
      }
    }
    work = next
  }
  return { pts: out, zs, faces: work.length > 0 ? done.concat(work) : done }
}

export function triangulatePoly(poly: Poly): { pts: Pt[]; faces: Array<[number, number, number]> } {
  const v = (r: readonly Pt[]): Vector2[] => r.map((p) => new Vector2(p.x, p.y))
  const pts = [...poly.outer, ...poly.holes.flat()]
  // Counter-clockwise from above: the lit material shades by the facing side.
  const faces = (ShapeUtils.triangulateShape(v(poly.outer), poly.holes.map(v)) as Array<[number, number, number]>).map(([a, b, c]) => {
    const p = pts[a], q = pts[b], r = pts[c]
    return ((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x) < 0 ? [a, c, b] : [a, b, c]) as [number, number, number]
  })
  return { pts, faces }
}

/** A list of floats that grows in place: a cell pushes half a million of them. */
class Floats {
  a = new Float32Array(1 << 14); n = 0
  push3(x: number, y: number, z: number): void {
    if (this.n + 3 > this.a.length) { const b = new Float32Array(this.a.length * 2); b.set(this.a); this.a = b }
    this.a[this.n] = x; this.a[this.n + 1] = y; this.a[this.n + 2] = z; this.n += 3
  }
  /** What was written, in a buffer of its own. */
  done(): Float32Array { return this.a.slice(0, this.n) }
}

class Mesh {
  pos = new Floats(); col = new Floats(); nor = new Floats(); rough: number[] = []; idx: number[] = []
  get vertices(): number { return this.rough.length }
  vertex(p: Pt, z: number, tone: Tone, n: Tone, rough: number): number {
    this.pos.push3(p.x, p.y, z); this.col.push3(tone[0], tone[1], tone[2]); this.nor.push3(n[0], n[1], n[2])
    return this.rough.push(rough) - 1
  }
  face(a: number, b: number, c: number): void { this.idx.push(a, b, c) }
  quad(a: Pt, za: number, b: Pt, zb: number, bottomA: number, bottomB: number, tone: Tone, rough: number): void {
    const l = Math.hypot(b.x - a.x, b.y - a.y) || 1, n: Tone = [(b.y - a.y) / l, -(b.x - a.x) / l, 0]
    const i = this.vertex(a, bottomA, tone, n, rough), j = this.vertex(b, bottomB, tone, n, rough)
    const k = this.vertex(b, zb, tone, n, rough), m = this.vertex(a, za, tone, n, rough)
    this.idx.push(i, j, k, i, k, m)
  }
}

export interface StreetRequest {
  detail: StreetDetail
  /** A cell a kilometre and more away: it may leave the ground and its line a little. */
  far?: boolean
  /** The cell's square and the whole tile's, tile units (y down). */
  quarter: Box
  boxes: Box[]
  owned: OwnedWay[]
}

/** Lines of a tile in the cell's metres. */
function inMetres(tile: TileStreets, f: StreetFrame, reach: Box | null, detail: StreetDetail) {
  return tile.lines
    .filter((l) => (detail !== 'majors' || (l.major && l.kind === 'road'))
      && (!reach || (l.x0 < reach.x1 && l.x1 > reach.x0 && l.y0 < reach.y1 && l.y1 > reach.y0)))
    .map((line) => ({ line, pts: line.pts.map(f.toM) }))
}

const flip = (f: StreetFrame, b: Box): Box => {
  const a = f.toM({ x: b.x0, y: b.y1 }), c = f.toM({ x: b.x1, y: b.y0 })
  return { x0: a.x, y0: a.y, x1: c.x, y1: c.y }
}

/** A tile's heights, solved once for its four cells: per tile, the last ground and district asked for. */
const solved = new WeakMap<TileStreets, { under: unknown; owned: string; frame: StreetFrame; heights: Map<string, HeightAt> }>()

function tileHeights(tile: TileStreets, f: StreetFrame, req: StreetRequest): Map<string, HeightAt> {
  // Ways by their ends, tile units: the same whichever cell asks.
  const owned = req.owned.map((o) => [o.pts[0], o.pts[o.pts.length - 1]].map((p) => `${Math.round(f.origin.x / f.mToN + p.x)},${Math.round(f.origin.y / f.mToN + p.y)}`).join() + o.aboveM.join()).join(';')
  let hit = solved.get(tile)
  if (!hit || hit.under !== f.under || hit.owned !== owned) {
    const heights = solveHeights(inMetres(tile, f, null, 'full'), (p) => cellGroundZ(f, p), flip(f, { x0: 0, y0: 0, x1: tile.extent, y1: tile.extent }), req.owned)
    solved.set(tile, hit = { under: f.under, owned, frame: f, heights })
  }
  if (hit.frame === f) return hit.heights
  // Solved around another cell's centre.
  const from = hit.frame, dx = (f.origin.x - from.origin.x) / f.mToN, dy = (f.origin.y - from.origin.y) / f.mToN
  return new Map([...hit.heights].map(([id, h]) => [id, (at: number, p: Pt) => h(at, { x: p.x + dx, y: p.y + dy })]))
}

/** null = nothing to draw there. */
export function buildStreetMesh(tile: TileStreets, f: StreetFrame, req: StreetRequest): StreetMeshData | null {
  if (req.detail === 'none') return null
  const full = req.detail === 'full'
  const square = flip(f, req.quarter)
  const pad = 45 / f.metresPerTileUnit
  const reach = { x0: req.quarter.x0 - pad, y0: req.quarter.y0 - pad, x1: req.quarter.x1 + pad, y1: req.quarter.y1 + pad }
  const z = (p: Pt): number => cellGroundZ(f, p)
  const near = inMetres(tile, f, reach, req.detail)
  const pieces = outOfStreets(near.flatMap(({ line, pts }) => ownPieces(line, req.far ? simplifyLine(pts, 2) : pts, req.boxes, req.owned)))

  let flat = pieces, groups: ReturnType<typeof deckGroups> = [], slabs: Slab[] = []
  if (full && (near.some((l) => l.line.vertical.structure === 'bridge') || req.owned.some((o) => Math.max(...o.aboveM) > RAISED_M))) {
    const split = splitRaised(pieces, tileHeights(tile, f, req))
    flat = split.flat
    const wide = bridgeSlabs(tile.bridges.map((b) => ({ outer: b.outer.map(f.toM), holes: b.holes.map((h) => h.map(f.toM)), layer: b.layer })), split.decks, req.owned)
    slabs = wide.slabs
    groups = deckGroups(wide.decks)
  }
  const nodes = full ? junctionNodes(near) : []
  const areas = full ? tile.areas
    .filter((a) => a.outer.some((p) => p.x > reach.x0 && p.x < reach.x1 && p.y > reach.y0 && p.y < reach.y1))
    .map((a) => ({ ...a, outer: a.outer.map(f.toM), holes: a.holes.map((h) => h.map(f.toM)) })) : []
  const { surfaces, paint } = flatStreets(flat, areas, square, req.boxes, req.detail, nodes)

  const mesh = new Mesh()
  const slope = (p: Pt, here: number): Tone => {
    const dx = (z({ x: p.x + 6, y: p.y }) - here) / 6, dy = (z({ x: p.x, y: p.y + 6 }) - here) / 6
    const l = Math.hypot(dx, dy, 1)
    return [-dx / l, -dy / l, 1 / l]
  }
  const lay = (pts: Pt[], faces: Array<[number, number, number]>, tone: Tone, rough: number, lift: number, deck?: (p: Pt) => number): void => {
    const laid = deck || f.under ? followSurface(pts, faces, deck ?? z, req.far ? FAR_TOL_M : GROUND_TOL_M) : { pts, zs: pts.map(() => 0), faces }
    const base = mesh.vertices
    laid.pts.forEach((p, i) => mesh.vertex(p, laid.zs[i] + lift, tone, !f.under ? UP : slope(p, deck ? z(p) : laid.zs[i]), rough))
    for (const [a, b, c] of laid.faces) mesh.face(base + a, base + b, base + c)
  }
  for (const s of surfaces) for (const poly of s.polys) { const t = triangulatePoly(poly); lay(t.pts, t.faces, s.tone, s.rough, LIFT_M) }
  const stripes = (quads: Pt[][], lift: number, deck?: (p: Pt) => number): void => {
    if (quads.length === 0) return
    lay(quads.flat(), quads.flatMap((_, i): Array<[number, number, number]> => [[i * 4, i * 4 + 1, i * 4 + 2], [i * 4, i * 4 + 2, i * 4 + 3]]), PAINT_TONE, 0.22, lift, deck)
  }
  stripes(paint, LIFT_M + 0.02)
  // A deck's lines are with the ground's: that part is drawn after the solids,
  // and never fights them for depth.
  const decks = groups.map((group) => ({ group, level: deckLevel(group, z) }))
  for (const { group, level } of decks) stripes(paintLines(group, nodes, square), 0.04, level)
  const flatIndices = mesh.idx.length
  for (const { group, level } of decks) solid(mesh, group, level, square, z, near)
  for (const { shape, leads } of slabs) {
    const top = deckLevel(leads, z, SLAB_REACH_M)
    solid(mesh, leads, (p) => top(p) - 0.06, square, z, near, cutShape(shape, square, req.boxes))
  }
  const over = mesh.idx.length
  const onGround = req.owned.filter((o) => Math.min(...o.aboveM) <= RAISED_M)
  for (const s of overDistrict(surfaces, onGround, square)) for (const poly of s.polys) { const t = triangulatePoly(poly); lay(t.pts, t.faces, s.tone, s.rough, LIFT_M) }
  if (mesh.idx.length > over) stripes(paint.filter((q) => onGround.some((o) => o.kind === 'carriageway' && besideWay(q, o))), LIFT_M + 0.02)

  if (mesh.idx.length === 0) return null
  return {
    position: mesh.pos.done(), color: mesh.col.done(), normal: mesh.nor.done(),
    rough: Float32Array.from(mesh.rough), index: Uint32Array.from(mesh.idx), flat: flatIndices, over, triangles: mesh.idx.length / 3,
  }
}

/** Does a line's quad come near enough to a district way to be under its pavement? */
function besideWay(quad: readonly Pt[], w: OwnedWay): boolean {
  const a = quad[0], b = quad[1], n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 8))
  for (let k = 0; k <= n; k++) if (nearLine({ x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n }, w.pts) < w.halfM + 20) return true
  return false
}

/** Height of a structure's surface over the plan: straight from station to station, whatever the ground under it does. */
function deckLevel(group: ReturnType<typeof deckGroups>[number], z: (p: Pt) => number, reachM?: number): (p: Pt) => number {
  const at = deckSampler(group, reachM)
  const heights = new Map(group.map((run) => [run, run.pts.map((p, i) => z(p) + run.above[i])]))
  return (p) => { const d = at(p), h = heights.get(d.run)!; return h[d.from] + (h[d.from + 1] - h[d.from]) * d.t + LIFT_M }
}

/**
 * One structure: its deck, the walls down to the ground or the deck's underside,
 * and its piers. `slab`: the bridge's own outline, paved, which the runs carry.
 */
function solid(
  mesh: Mesh, group: ReturnType<typeof deckGroups>[number], level: (p: Pt) => number, square: Box, z: (p: Pt) => number,
  near: ReadonlyArray<{ line: { id: string; halfM: number; cls: string }; pts: Pt[] }>, slab?: Poly[],
): void {
  const top = group.reduce((a, b) => (b.line.rank > a.line.rank ? b : a)).line
  const deckPoint = deckSampler(group, slab && SLAB_REACH_M)
  const [tone, rough] = slab ? [SIDEWALK_TONE, 0.55] : [top.tone, top.rough]
  for (const poly of slab ?? ribbonOutline(group, square)) {
    const t = triangulatePoly(poly)
    const laid = followSurface(t.pts, t.faces, level, 0.15, 40)
    const base = mesh.vertices
    laid.pts.forEach((p, i) => mesh.vertex(p, laid.zs[i], tone, UP, rough))
    const sides = new Map<number, [number, number]>()
    for (const [a, b, c] of laid.faces) {
      mesh.face(base + a, base + b, base + c)
      for (const [i, j] of [[a, b], [b, c], [c, a]] as Array<[number, number]>) {
        const key = Math.min(i, j) * 0x4000000 + Math.max(i, j)
        if (sides.has(key)) sides.delete(key); else sides.set(key, [i, j])
      }
    }
    const under = laid.pts.map((p, i) => {
      const d = deckPoint(p), ground = z(p)
      return d.run.bridge ? Math.max(ground, laid.zs[i] - deckDepthM(d.run)) : ground
    })
    const onEdge = (p: Pt, q: Pt): boolean =>
      [square.x0, square.x1].some((x) => Math.abs(p.x - x) < 0.02 && Math.abs(q.x - x) < 0.02)
      || [square.y0, square.y1].some((y) => Math.abs(p.y - y) < 0.02 && Math.abs(q.y - y) < 0.02)
    for (const [i, j] of sides.values()) {
      const p = laid.pts[i], q = laid.pts[j]
      // The cell's edge is not a side, and neither is the end where the street goes on.
      if (onEdge(p, q) || deckPoint({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }).past) continue
      mesh.quad(p, laid.zs[i], q, laid.zs[j], under[i], under[j], CONCRETE, 0.3)
    }
    // The underside, where there is room to see it.
    const ceiling = laid.pts.map((p, i) => mesh.vertex(p, under[i], CONCRETE, [0, 0, -1], 0.3))
    for (const [a, b, c] of laid.faces) {
      if ([a, b, c].some((i) => under[i] - z(laid.pts[i]) < 2)) continue
      mesh.idx.push(ceiling[a], ceiling[c], ceiling[b])
    }
  }
  if (slab) return
  for (const run of group) {
    if (!run.bridge) continue
    let s = 0
    const profile = run.pts.map((p, i) => {
      if (i > 0) s += Math.hypot(p.x - run.pts[i - 1].x, p.y - run.pts[i - 1].y)
      const g = z(p)
      return { x: p.x, y: p.y, stationM: s, elevationM: g + run.above[i] + LIFT_M, groundM: g }
    })
    for (const pier of placePiers(profile, run.line.cls, deckDepthM(run))) {
      if (pier.x < square.x0 || pier.x >= square.x1 || pier.y < square.y0 || pier.y >= square.y1) continue
      // Never in the middle of the street it is crossing.
      if (near.some((l) => l.line.id !== run.line.id && l.line.cls === 'vehicular' && nearLine(pier, l.pts) < l.line.halfM + pier.widthM)) continue
      const h = pier.widthM / 2
      const ring = [[-h, -h], [h, -h], [h, h], [-h, h]].map(([dx, dy]) => ({ x: pier.x + dx, y: pier.y + dy }))
      ring.forEach((p, i) => mesh.quad(p, pier.topM, ring[(i + 1) % 4], pier.topM, pier.baseM, pier.baseM, CONCRETE, 0.3))
    }
  }
}

function nearLine(p: Pt, pts: readonly Pt[]): number {
  let best = Infinity
  for (let i = 1; i < pts.length; i++) best = Math.min(best, nearSegment(p, pts[i - 1], pts[i]))
  return best
}
