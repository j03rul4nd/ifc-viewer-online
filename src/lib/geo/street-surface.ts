// ─── street-surface ───────────────────────────────────────────────────────────
// ONE carriageway, one kerb line, one pavement — whatever the junction.
//
// road-network solves a junction node by node, and an avenue with two
// carriageways is four to twelve near nodes: each got its own fan, the fans and
// ribbons overlapped, and the crossing read as shards. What a street really has
// is one asphalt surface with one outline. So everything that lies on the ground
// is joined here as polygons, and the kerb, the pavement and the islands are all
// derived from that single outline: they cannot disagree with it.
//
//   carriageway = union of every span, closed: slivers filled, kerbs rounded
//   pavement    = the streets' bands + mapped sidewalks − carriageway − gardens
//   walkways    = paths and cycle tracks − carriageway
//   kerbs       = the outline, joined across tiles into whole lines
//   islands     = the outline's holes
//
// Worked per tile, with a margin wider than anything a tile decides on, so two
// neighbours cut the same shape and no step is a long task.
//
// PURE: metres in a local planar frame in, polygons out. Clipper works on
// integers: millimetres here.

import * as THREE from 'three'
import ClipperLib, { type Path, type Paths, type PolyNode } from 'clipper-lib'
import { mitredBorders } from './road-network'
import type { Steps } from './steps'

const {
  Clipper, ClipperOffset, PolyTree, ClipType, PolyType, PolyFillType, JoinType, EndType,
} = ClipperLib

export interface P2 { x: number; y: number }

/** A stretch of carriageway lying on the ground. */
export interface SurfaceSpan {
  centre: ReadonlyArray<P2>
  halfWidths: ReadonlyArray<number>
  /** A roundabout's ring: the hole it leaves is its island, whatever the size. */
  ring?: boolean
  /** What it is paved in: spans of one key share a tone. '' is plain asphalt. */
  key: string
}

/** A path, a cycle track, a mapped sidewalk: a strip that gives way to asphalt. */
export interface SurfaceStrip {
  centre: ReadonlyArray<P2>
  halfWidths: ReadonlyArray<number>
  key: string
}

export interface StreetSurfaceInput {
  spans: ReadonlyArray<SurfaceSpan>
  /** Node caps: they close the outside of the turn where two spans meet. */
  caps: ReadonlyArray<{ at: P2; radius: number }>
  /** Extra asphalt: gore areas. */
  patches?: ReadonlyArray<ReadonlyArray<P2>>
  /**
   * The pavement, as pieces that may overlap. `firm` was stated by somebody (a
   * mapped sidewalk, a tagged one); the rest gives way to a mapped garden.
   */
  pavement: ReadonlyArray<{ ring: ReadonlyArray<P2>; firm: boolean }>
  walks: ReadonlyArray<SurfaceStrip>
  walkCaps?: ReadonlyArray<{ at: P2; radius: number; key: string }>
  /** Walk keys drawn over the pavement too (a cycle track), not only beside it. */
  overPavement?: ReadonlySet<string>
  /** Ground somebody mapped as something else: gardens, water, sand. */
  soft: ReadonlyArray<ReadonlyArray<P2>>
}

export interface SurfacePolygon { outer: P2[]; holes: P2[][] }

export interface KerbLine {
  points: P2[]
  closed: boolean
  /** One per segment: pavement stands behind it, so it has a kerb. */
  kerbed: boolean[]
  /** One per segment: the asphalt here is a roundabout's ring. */
  ring: boolean[]
}

export interface StreetSurfaces {
  carriageway: Array<{ key: string; polygons: SurfacePolygon[] }>
  pavement: SurfacePolygon[]
  walks: Array<{ key: string; polygons: SurfacePolygon[] }>
  /** The carriageway's outline, asphalt on the LEFT of the direction of travel. */
  kerbs: KerbLine[]
  /** Is this point on the ground-level carriageway? */
  onCarriageway(x: number, y: number): boolean
}

/** Side of a work tile, metres. Small: a sweep costs more than its length. */
const TILE_M = 100
/** Context read around a tile. Wider than any corner it decides on. */
const MARGIN_M = 18
const MM = 1000
/** Clefts narrower than twice this are drawing noise, never a kerb. */
const SLIVER_M = 0.6
/** Kerb radius at a street corner, metres: what a delivery van turns on. */
const CORNER_RADIUS_M = 6
/** The arc never starts further from the corner than this, however sharp it is. */
const CORNER_REACH_M = 9
/** A bend smaller than this (radians) is the road's own curve, not a corner. */
const CORNER_MIN_TURN = 0.35
/** Flatness of a rounded corner, metres. */
const ARC_TOLERANCE_M = 0.05
/** Pieces smaller than this are not worth a triangle, square metres. */
const MIN_PIECE_M2 = 0.6
/** A gap in the pavement smaller than this is where two strips failed to meet. */
const MIN_PAVEMENT_HOLE_M2 = 4
/** A hole in the asphalt smaller than this is noise between ribbons. */
const MIN_HOLE_M2 = 3

const mm = (v: number): number => Math.round(v * MM)
const toPath = (ring: ReadonlyArray<P2>): Path => ring.map((p) => ({ X: mm(p.x), Y: mm(p.y) }))
const fromPath = (path: Path): P2[] => path.map((p) => ({ x: p.X / MM, y: p.Y / MM }))

interface Boxed { path: Path; minX: number; minY: number; maxX: number; maxY: number }

function boxed(path: Path): Boxed {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
  for (const p of path) {
    if (p.X < minX) minX = p.X
    if (p.X > maxX) maxX = p.X
    if (p.Y < minY) minY = p.Y
    if (p.Y > maxY) maxY = p.Y
  }
  return { path, minX, minY, maxX, maxY }
}

/** Counter-clockwise, so that every subject winds the same way under NonZero. */
function ccw(path: Path): Path {
  return Clipper.Area(path) < 0 ? path.slice().reverse() : path
}

// ── Strips to rings ────────────────────────────────────────────────────────────

/** Segments per ring: short rings reach fewer tiles, and shared ends weld exactly. */
const RING_SEGMENTS = 8

function disc(at: P2, radius: number): P2[] {
  const n = Math.max(10, Math.min(28, Math.ceil(Math.PI / Math.acos(1 - Math.min(0.5, 0.06 / Math.max(0.1, radius))))))
  const out: P2[] = []
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2
    out.push({ x: at.x + Math.cos(a) * radius, y: at.y + Math.sin(a) * radius })
  }
  return out
}

/**
 * A strip of varying width as rings, clean whatever the curve.
 *
 * On a hairpin tighter than the road is wide the inner border runs backwards
 * and the ring folds over itself. Those stretches are laid as plain boxes with a
 * disc at each vertex instead: more pieces, and the union makes one of them.
 */
export function stripRings(
  centre: ReadonlyArray<P2>, halfWidths: ReadonlyArray<number>, extra: readonly [number, number] = [0, 0],
): P2[][] {
  const line: THREE.Vector2[] = []
  const half: number[] = []
  centre.forEach((p, i) => {
    const last = line[line.length - 1]
    if (last && Math.hypot(last.x - p.x, last.y - p.y) < 0.02) return
    line.push(new THREE.Vector2(p.x, p.y))
    half.push(halfWidths[Math.min(i, halfWidths.length - 1)])
  })
  if (line.length < 2) return []
  const left = mitredBorders(line, half.map((h) => h + extra[0])).left
  const right = mitredBorders(line, half.map((h) => h + extra[1])).right
  const folds = (i: number): boolean => {
    const dx = line[i + 1].x - line[i].x, dy = line[i + 1].y - line[i].y
    return (left[i + 1].x - left[i].x) * dx + (left[i + 1].y - left[i].y) * dy <= 0
      || (right[i + 1].x - right[i].x) * dx + (right[i + 1].y - right[i].y) * dy <= 0
  }
  const sharp = (i: number): boolean => {
    if (i <= 0 || i >= line.length - 1) return false
    const ax = line[i].x - line[i - 1].x, ay = line[i].y - line[i - 1].y
    const bx = line[i + 1].x - line[i].x, by = line[i + 1].y - line[i].y
    return ax * bx + ay * by < 0.5 * Math.hypot(ax, ay) * Math.hypot(bx, by)
  }
  const plain: boolean[] = []
  for (let i = 0; i < line.length - 1; i++) plain.push(folds(i) || sharp(i) || sharp(i + 1))
  // A box next to a mitred ring must not leave its half of the corner open.
  const boxes = plain.map((p, i) => p || !!plain[i - 1] || !!plain[i + 1])

  const rings: P2[][] = []
  let i = 0
  while (i < line.length - 1) {
    if (boxes[i]) {
      const dx = line[i + 1].x - line[i].x, dy = line[i + 1].y - line[i].y
      const len = Math.hypot(dx, dy)
      const nx = -dy / len, ny = dx / len
      const at = (k: number, side: number): P2 => {
        const w = side > 0 ? half[k] + extra[0] : -(half[k] + extra[1])
        return { x: line[k].x + nx * w, y: line[k].y + ny * w }
      }
      rings.push([at(i, -1), at(i + 1, -1), at(i + 1, 1), at(i, 1)])
      for (const k of [i, i + 1]) {
        if (k > 0 && k < line.length - 1) rings.push(disc(line[k], half[k] + Math.min(extra[0], extra[1])))
      }
      i++
      continue
    }
    let j = i
    while (j < line.length - 1 && !boxes[j] && j - i < RING_SEGMENTS) j++
    rings.push([...right.slice(i, j + 1), ...left.slice(i, j + 1).reverse()])
    i = j
  }
  return rings
}

// ── Clipper, in the four forms used here ───────────────────────────────────────

function union(paths: Paths): Paths {
  const out: Paths = []
  if (paths.length === 0) return out
  const c = new Clipper()
  c.AddPaths(paths, PolyType.ptSubject, true)
  c.Execute(ClipType.ctUnion, out, PolyFillType.pftNonZero, PolyFillType.pftNonZero)
  return out
}

function clip(type: number, a: Paths, b: Paths): Paths {
  const out: Paths = []
  if (a.length === 0) return out
  const c = new Clipper()
  c.AddPaths(a, PolyType.ptSubject, true)
  if (b.length) c.AddPaths(b, PolyType.ptClip, true)
  c.Execute(type, out, PolyFillType.pftNonZero, PolyFillType.pftNonZero)
  return out
}

function offset(paths: Paths, metres: number): Paths {
  const out: Paths = []
  if (paths.length === 0) return out
  const c = new ClipperOffset(3)
  c.AddPaths(paths, JoinType.jtMiter, EndType.etClosedPolygon)
  c.Execute(out, metres * MM)
  return out
}

/** Out and back in, mitred: narrow clefts fill, every real corner comes back. */
const close = (paths: Paths, metres: number): Paths => offset(offset(paths, metres), -metres)

function polygons(type: number, a: Paths, b: Paths): SurfacePolygon[] {
  const out: SurfacePolygon[] = []
  if (a.length === 0) return out
  const tree = new PolyTree()
  const c = new Clipper(Clipper.ioStrictlySimple)
  c.AddPaths(a, PolyType.ptSubject, true)
  if (b.length) c.AddPaths(b, PolyType.ptClip, true)
  c.Execute(type, tree, PolyFillType.pftNonZero, PolyFillType.pftNonZero)
  const visit = (node: PolyNode): void => {
    for (const child of node.Childs()) {
      if (!child.IsHole() && Math.abs(Clipper.Area(child.Contour())) >= MIN_PIECE_M2 * MM * MM) {
        out.push({
          outer: fromPath(child.Contour()),
          holes: child.Childs().map((h) => fromPath(h.Contour())),
        })
      }
      for (const hole of child.Childs()) visit(hole)
    }
  }
  visit(tree)
  return out
}

// ── The outline ────────────────────────────────────────────────────────────────

/**
 * The patch of asphalt that turns one inside corner into a kerb return.
 *
 * `path` has the asphalt on its left, so a right turn is a corner the kerb cuts
 * back into. The arc is a parabola held by the corner itself: tangent to both
 * kerbs, which is what the eye checks, and cheap to give any reach.
 */
function cornerPatch(path: ReadonlyArray<P2>, i: number, roomBack: number, roomOn: number): P2[] | null {
  const n = path.length
  const at = path[i], p = path[(i + n - 1) % n], q = path[(i + 1) % n]
  const ax = at.x - p.x, ay = at.y - p.y, bx = q.x - at.x, by = q.y - at.y
  const turn = Math.atan2(ax * by - ay * bx, ax * bx + ay * by)
  if (turn > -CORNER_MIN_TURN) return null
  // R / tan(θ/2) with θ the angle of the corner, π − |turn|.
  const wish = CORNER_RADIUS_M * Math.tan(Math.min(-turn, Math.PI - 0.1) / 2)
  const reach = Math.min(CORNER_REACH_M, wish, roomBack, roomOn)
  if (reach < 0.4) return null
  const along = (step: 1 | -1): { end: P2; via: P2[] } => {
    let left = reach, k = i
    const via: P2[] = []
    for (let guard = 0; guard < n; guard++) {
      const a = path[k], b = path[(k + step + n) % n]
      const len = Math.hypot(b.x - a.x, b.y - a.y)
      if (len >= left) return { end: { x: a.x + ((b.x - a.x) * left) / len, y: a.y + ((b.y - a.y) * left) / len }, via }
      left -= len
      k = (k + step + n) % n
      via.push(path[k])
    }
    return { end: path[k], via }
  }
  const back = along(-1), on = along(1)
  const steps = Math.max(3, Math.min(10, Math.ceil(Math.sqrt((reach * Math.sin(-turn / 2)) / (8 * ARC_TOLERANCE_M)) + 1)))
  const arc: P2[] = []
  for (let k = 1; k < steps; k++) {
    const t = k / steps, u = 1 - t
    arc.push({
      x: u * u * on.end.x + 2 * u * t * at.x + t * t * back.end.x,
      y: u * u * on.end.y + 2 * u * t * at.y + t * t * back.end.y,
    })
  }
  return [back.end, ...back.via.slice().reverse(), at, ...on.via, on.end, ...arc]
}

/** Every inside corner of an outline, rounded. Neighbours share the kerb between them. */
function cornerPatches(outline: Paths): Path[] {
  const out: Path[] = []
  for (const raw of outline) {
    const path = fromPath(raw)
    const n = path.length
    if (n < 3) continue
    const station = [0]
    for (let i = 0; i < n; i++) {
      const a = path[i], b = path[(i + 1) % n]
      station.push(station[i] + Math.hypot(b.x - a.x, b.y - a.y))
    }
    const total = station[n]
    const corners: number[] = []
    for (let i = 0; i < n; i++) {
      const p = path[(i + n - 1) % n], at = path[i], q = path[(i + 1) % n]
      const ax = at.x - p.x, ay = at.y - p.y, bx = q.x - at.x, by = q.y - at.y
      if (Math.atan2(ax * by - ay * bx, ax * bx + ay * by) <= -CORNER_MIN_TURN) corners.push(i)
    }
    corners.forEach((i, k) => {
      const prev = corners[(k + corners.length - 1) % corners.length], next = corners[(k + 1) % corners.length]
      const back = corners.length > 1 ? (station[i] - station[prev] + total) % total : total
      const on = corners.length > 1 ? (station[next] - station[i] + total) % total : total
      const patch = cornerPatch(path, i, back * 0.48, on * 0.48)
      if (!patch) return
      const p = toPath(patch)
      if (Math.abs(Clipper.Area(p)) > 0.05 * MM * MM) out.push(ccw(p))
    })
  }
  return out
}

/** Fill the slivers and round the inside corners, leaving medians open. */
export function closeOutline(raw: Paths): Paths {
  const shape = close(raw, SLIVER_M).filter((p) => {
    const a = Clipper.Area(p) / (MM * MM)
    return a > 0 ? a > MIN_PIECE_M2 : a < -MIN_HOLE_M2
  })
  const patches = cornerPatches(shape)
  return patches.length ? union([...shape, ...patches]) : shape
}

/** Is a point inside a set of rings (even-odd)? Bucketed by row. */
class RingTest {
  private readonly rows = new Map<number, number[]>()
  constructor(paths: Paths, private readonly size = 4 * MM) {
    for (const path of paths) this.add(path)
  }
  private add(path: Path): void {
    for (let i = 0, j = path.length - 1; i < path.length; j = i++) {
      const a = path[j], b = path[i]
      if (a.Y === b.Y) continue
      const from = Math.floor(Math.min(a.Y, b.Y) / this.size), to = Math.floor(Math.max(a.Y, b.Y) / this.size)
      for (let r = from; r <= to; r++) {
        const row = this.rows.get(r)
        if (row) row.push(a.X, a.Y, b.X, b.Y)
        else this.rows.set(r, [a.X, a.Y, b.X, b.Y])
      }
    }
  }
  has(X: number, Y: number): boolean {
    const row = this.rows.get(Math.floor(Y / this.size))
    if (!row) return false
    let inside = false
    for (let i = 0; i < row.length; i += 4) {
      const ay = row[i + 1], by = row[i + 3]
      if ((ay > Y) !== (by > Y) && X < ((row[i + 2] - row[i]) * (Y - ay)) / (by - ay) + row[i]) inside = !inside
    }
    return inside
  }
}

/** Pieces of outline, joined end to end across the tiles that cut them. */
function* chainKerbs(pieces: ReadonlyArray<KerbLine>): Steps<KerbLine[]> {
  // Two tiles round the same crossing to within a millimetre or two.
  const cell = 0.02
  const starts = new Map<string, number[]>()
  const key = (ix: number, iy: number): string => `${ix}:${iy}`
  pieces.forEach((k, i) => {
    if (k.closed) return
    const p = k.points[0]
    const id = key(Math.round(p.x / cell), Math.round(p.y / cell))
    const at = starts.get(id)
    if (at) at.push(i)
    else starts.set(id, [i])
  })
  yield
  const next = new Int32Array(pieces.length).fill(-1)
  const hasPrev = new Uint8Array(pieces.length)
  pieces.forEach((k, i) => {
    if (k.closed) return
    const p = k.points[k.points.length - 1]
    const ix = Math.round(p.x / cell), iy = Math.round(p.y / cell)
    let best = -1, bestD = cell * 2
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
      for (const j of starts.get(key(ix + dx, iy + dy)) ?? []) {
        if (hasPrev[j]) continue
        const d = Math.hypot(pieces[j].points[0].x - p.x, pieces[j].points[0].y - p.y)
        if (d < bestD) { bestD = d; best = j }
      }
    }
    if (best >= 0) { next[i] = best; hasPrev[best] = 1 }
  })
  yield
  const out: KerbLine[] = pieces.filter((k) => k.closed)
  const done = new Uint8Array(pieces.length)
  const walk = (first: number): void => {
    const points: P2[] = [], kerbed: boolean[] = [], ring: boolean[] = []
    let i = first, closed = false
    for (;;) {
      done[i] = 1
      const k = pieces[i]
      points.push(...(points.length ? k.points.slice(1) : k.points))
      kerbed.push(...k.kerbed)
      ring.push(...k.ring)
      i = next[i]
      if (i < 0) break
      if (i === first) { closed = true; points.pop(); break }
    }
    out.push({ points, closed, kerbed, ring })
  }
  for (let i = 0; i < pieces.length; i++) if (!pieces[i].closed && !hasPrev[i]) walk(i)
  for (let i = 0; i < pieces.length; i++) if (!pieces[i].closed && !done[i]) walk(i)
  return out
}

interface Tile {
  roads: Path[]
  keyed: Map<string, Path[]>
  bands: Path[]
  firm: Path[]
  rings: Path[]
  walks: Map<string, Path[]>
  soft: Path[]
}

/** Join everything at ground level into the surfaces a street is made of. */
export function* streetSurfaceSteps(input: StreetSurfaceInput): Steps<StreetSurfaces> {
  const tiles = new Map<string, Tile>()
  const T = TILE_M * MM, M = MARGIN_M * MM
  const put = (ring: ReadonlyArray<P2>, into: (t: Tile, path: Path) => void, create = true): void => {
    if (ring.length < 3) return
    const path = ccw(toPath(ring))
    const b = boxed(path)
    for (let i = Math.floor((b.minX - M) / T); i <= Math.floor((b.maxX + M) / T); i++) {
      for (let j = Math.floor((b.minY - M) / T); j <= Math.floor((b.maxY + M) / T); j++) {
        const id = `${i}:${j}`
        let t = tiles.get(id)
        if (!t) {
          if (!create) continue
          tiles.set(id, t = { roads: [], keyed: new Map(), bands: [], firm: [], rings: [], walks: new Map(), soft: [] })
        }
        into(t, path)
      }
    }
  }
  const putKeyed = (map: 'keyed' | 'walks', key: string) => (t: Tile, path: Path): void => {
    const list = t[map].get(key)
    if (list) list.push(path)
    else t[map].set(key, [path])
  }

  let n = 0
  for (const s of input.spans) {
    if (++n % 40 === 0) yield
    for (const ring of stripRings(s.centre, s.halfWidths)) {
      put(ring, (t, p) => { t.roads.push(p) })
      if (s.key) put(ring, putKeyed('keyed', s.key))
      if (s.ring) put(ring, (t, p) => { t.rings.push(p) })
    }
  }
  for (const c of input.caps) if (c.radius > 0) put(disc(c.at, c.radius), (t, p) => { t.roads.push(p) })
  for (const ring of input.patches ?? []) put(ring, (t, p) => { t.roads.push(p) })
  yield
  for (const piece of input.pavement) {
    if (++n % 200 === 0) yield
    put(piece.ring, (t, p) => { (piece.firm ? t.firm : t.bands).push(p) })
  }
  for (const s of input.walks) {
    if (++n % 40 === 0) yield
    for (const ring of stripRings(s.centre, s.halfWidths)) put(ring, putKeyed('walks', s.key))
  }
  for (const c of input.walkCaps ?? []) put(disc(c.at, c.radius), putKeyed('walks', c.key))
  for (const ring of input.soft) {
    if (++n % 40 === 0) yield
    put(ring, (t, p) => { t.soft.push(p) }, false)
  }

  const carriageway = new Map<string, SurfacePolygon[]>()
  const walks = new Map<string, SurfacePolygon[]>()
  const pavement: SurfacePolygon[] = []
  const pieces: KerbLine[] = []
  const tests = new Map<string, RingTest>()
  const add = (map: Map<string, SurfacePolygon[]>, key: string, list: SurfacePolygon[]): void => {
    const has = map.get(key)
    if (has) for (const p of list) has.push(p)
    else map.set(key, list)
  }

  for (const [id, tile] of tiles) {
    yield
    const [ti, tj] = id.split(':').map(Number)
    const x0 = ti * T, y0 = tj * T, x1 = x0 + T, y1 = y0 + T
    const rect: Paths = [[{ X: x0, Y: y0 }, { X: x1, Y: y0 }, { X: x1, Y: y1 }, { X: x0, Y: y1 }]]
    const raw = union(tile.roads)
    yield
    const shape = closeOutline(raw)
    yield
    // Coordinates a hair apart make slivers and nothing else.
    const outline = Clipper.CleanPolygons(shape, 0.015 * MM).filter((p) => p.length >= 3)
    const own = clip(ClipType.ctIntersection, outline, rect)
    tests.set(id, new RingTest(own))

    // What is not plain asphalt keeps its own key; asphalt is the rest.
    const others: Path[] = []
    for (const [key, rings] of tile.keyed) {
      const part = clip(ClipType.ctIntersection, union(rings), own)
      const free = others.length ? clip(ClipType.ctDifference, part, others) : part
      add(carriageway, key, polygons(ClipType.ctUnion, free, []))
      others.push(...part)
    }
    add(carriageway, '', others.length
      ? polygons(ClipType.ctDifference, own, union(others))
      : polygons(ClipType.ctUnion, own, []))
    yield

    let band: Paths = []
    if (tile.bands.length || tile.firm.length) {
      band = union([...tile.bands, ...tile.firm])
      yield
      const kept = tile.soft.length && tile.bands.length
        ? union([...clip(ClipType.ctDifference, union(tile.bands), tile.soft), ...tile.firm]) : band
      const inTile = clip(ClipType.ctIntersection, kept, rect)
      for (const p of polygons(ClipType.ctDifference, inTile, outline)) {
        p.holes = p.holes.filter((h) => Math.abs(ringAreaM2(h)) > MIN_PAVEMENT_HOLE_M2)
        pavement.push(p)
      }
      yield
    }
    for (const [key, rings] of tile.walks) {
      const under = input.overPavement?.has(key) || band.length === 0 ? outline : union([...outline, ...band])
      add(walks, key, polygons(ClipType.ctDifference, clip(ClipType.ctIntersection, union(rings), rect), under))
      yield
    }

    // The outline this tile owns, without the cuts the tile itself made.
    const behind = new RingTest(band)
    const around = new RingTest(tile.rings.length ? union(tile.rings) : [])
    for (const path of own) {
      const m = path.length
      const seam = (i: number): boolean => {
        const a = path[i], b = path[(i + 1) % m]
        return (a.X === b.X && (a.X === x0 || a.X === x1)) || (a.Y === b.Y && (a.Y === y0 || a.Y === y1))
      }
      // Asphalt is on the left, so the pavement is a step to the right.
      const beside = (test: RingTest, i: number, step: number): boolean => {
        const a = path[i], b = path[(i + 1) % m]
        const dx = b.X - a.X, dy = b.Y - a.Y, len = Math.hypot(dx, dy) || 1
        return test.has((a.X + b.X) / 2 + (dy / len) * step * MM, (a.Y + b.Y) / 2 - (dx / len) * step * MM)
      }
      const kerbed = (i: number): boolean => beside(behind, i, 0.25)
      const ringed = (i: number): boolean => beside(around, i, -0.8)
      let first = -1
      for (let i = 0; i < m; i++) if (seam(i)) { first = i; break }
      const pts = fromPath(path)
      if (first < 0) {
        pieces.push({ points: pts, closed: true, kerbed: path.map((_, i) => kerbed(i)), ring: path.map((_, i) => ringed(i)) })
        continue
      }
      let run: KerbLine | null = null
      for (let s = 1; s <= m; s++) {
        const i = (first + s) % m
        if (seam(i)) { if (run) pieces.push(run); run = null; continue }
        run ??= { points: [pts[i]], closed: false, kerbed: [], ring: [] }
        run.points.push(pts[(i + 1) % m])
        run.kerbed.push(kerbed(i))
        run.ring.push(ringed(i))
      }
      if (run) pieces.push(run)
    }
  }
  yield
  const kerbs = yield* chainKerbs(pieces)

  return {
    carriageway: [...carriageway].map(([key, list]) => ({ key, polygons: list })).filter((c) => c.polygons.length > 0),
    pavement,
    walks: [...walks].map(([key, list]) => ({ key, polygons: list })).filter((c) => c.polygons.length > 0),
    kerbs,
    onCarriageway(x, y) {
      const X = x * MM, Y = y * MM
      return tests.get(`${Math.floor(X / T)}:${Math.floor(Y / T)}`)?.has(X, Y) ?? false
    },
  }
}

/** Square metres of island a ring road may hold. Past it, it is a district. */
const RING_ISLAND_MAX_M2 = 9000
/** A hole this small is a refuge or a splitter, whatever goes round it. */
const SMALL_ISLAND_M2 = 160

/**
 * The outline's holes that are islands, minus what somebody mapped inside.
 *
 * A roundabout drawn as nine ways has no way to say it is one ring; its asphalt
 * does. The hole it encloses is the island however the ring was cut up.
 */
export function islandSurfaces(kerbs: KerbLine[], soft: ReadonlyArray<ReadonlyArray<P2>>): SurfacePolygon[] {
  const out: SurfacePolygon[] = []
  for (const k of kerbs) {
    if (!k.closed || k.points.length < 3) continue
    const area = -ringAreaM2(k.points)
    if (area <= 0 || area > RING_ISLAND_MAX_M2) continue
    let total = 0, ring = 0
    k.points.forEach((a, i) => {
      const b = k.points[(i + 1) % k.points.length], len = Math.hypot(b.x - a.x, b.y - a.y)
      total += len
      if (k.ring[i]) ring += len
    })
    const roundabout = ring > total * 0.6
    if (!roundabout && area > SMALL_ISLAND_M2) continue
    k.kerbed.fill(true)
    const path = ccw(toPath(k.points)), box = boxed(path)
    const inside = soft.map((r) => boxed(ccw(toPath(r))))
      .filter((b) => b.minX < box.maxX && b.maxX > box.minX && b.minY < box.maxY && b.maxY > box.minY).map((b) => b.path)
    out.push(...polygons(ClipType.ctDifference, [path], inside))
  }
  return out
}

/** Signed area of a closed ring, square metres. Holes in the asphalt are negative. */
export function ringAreaM2(ring: ReadonlyArray<P2>): number {
  let a = 0
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) a += ring[j].x * ring[i].y - ring[i].x * ring[j].y
  return a / 2
}

/** Triangles of a polygon with holes. Null when the triangulator gives up. */
export function triangulateSurface(p: SurfacePolygon): { points: P2[]; faces: number[][] } | null {
  const v = (r: P2[]): THREE.Vector2[] => r.map((q) => new THREE.Vector2(q.x, q.y))
  const outer = v(p.outer), holes = p.holes.map(v)
  const faces = THREE.ShapeUtils.triangulateShape(outer, holes)
  return faces.length ? { points: [...outer, ...holes.flat()], faces } : null
}
