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
//   floors      = squares, courts and car parks − carriageway, the small over the large
//   walkways    = paths and cycle tracks − carriageway − floors
//   borders     = a course of stone where a square ends, an edging where paving meets earth
//   kerbs       = the outline, joined across tiles into whole lines
//   islands     = the outline's holes
//
// Every square metre is of ONE of them, by that order of priority. Drawn as
// sheets over each other, two tones met wherever one mapper's line ran inside
// another's, and a square looked like a stack of cut paper.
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
  /** Metres at each end where its paving gives way to the street it runs into. */
  inset?: readonly [number, number]
}

/** A path, a cycle track, a mapped sidewalk: a strip that gives way to asphalt. */
export interface SurfaceStrip {
  centre: ReadonlyArray<P2>
  halfWidths: ReadonlyArray<number>
  key: string
}

/** A paved area mapped as one: a square, a court, a car park. */
export interface SurfaceFloor {
  outer: ReadonlyArray<P2>
  /** What is set into it and is not paved: gardens, basins. */
  holes: ReadonlyArray<ReadonlyArray<P2>>
  /** What it is made of: neighbours of one key are one floor. '' is drawn elsewhere. */
  key: string
  /** At the level of the asphalt, with the kerb round it: a car park. */
  flat?: boolean
  /** Finished with a border course along its edge. */
  framed?: boolean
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
  /** Squares, esplanades, courts: they win over the pavement and the paths. */
  floors?: ReadonlyArray<SurfaceFloor>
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
  floors: Array<{ key: string; polygons: SurfacePolygon[] }>
  /** By the key of the floor it finishes; EDGING is the one between paving and lawn. */
  borders: Array<{ key: string; polygons: SurfacePolygon[] }>
  /** The carriageway's outline, asphalt on the LEFT of the direction of travel. */
  kerbs: KerbLine[]
  /** The asphalt of each work tile, in clipper units: what the test below reads. */
  asphalt: ReadonlyMap<string, Paths>
  /** Is this point on the ground-level carriageway? */
  onCarriageway(x: number, y: number): boolean
}

/** Side of a work tile, metres. Small: a sweep costs more than its length. */
const TILE_M = 100
/** Context read around a tile. Wider than any corner it decides on. */
const MARGIN_M = 18
/** What only has to reach past a seam needs less, and costs less to join. */
const NEAR_MARGIN_M = 13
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
/** A hole in the asphalt smaller than this is noise between ribbons, not an island. */
const MIN_HOLE_M2 = 12
/** A hole this small is a refuge or a splitter, whatever goes round it. */
const SMALL_ISLAND_M2 = 160
/** But a mini-roundabout's island may be this small. */
const MIN_RING_HOLE_M2 = 3
/**
 * Half the widest strip left between two paved things that is paved too.
 * Estimated: nobody maps the leftover between a sidewalk and the square behind
 * it, and unpaved ground there would have been mapped as a garden.
 */
const SEAM_M = 2.2

/** The course of stone that finishes a square, metres. */
const BORDER_M = 0.9
/** A floor smaller than this has no room for one. */
const MIN_FRAMED_M2 = 90
/** The stone where paving ends against grass. */
const EDGING_M = 0.16
/** The key of that stone among the borders. */
export const EDGING = 'edging'
/** Two floors of one kind this near are one: mappers leave a hair between them. */
const FLOOR_JOIN_M = 0.35

/** Pavement narrower than twice this, and short, is a tooth in the kerb. */
const TOOTH_M = 2.6
const TOOTH_M2 = 14
/** The same for a bite of asphalt out of the pavement. */
const BITE_M = 0.9
const BITE_M2 = 7
/** The most line a tooth has round it, and how far beside it the kerb has to go on straight. */
const TOOTH_ROUND_M = 13
const TOOTH_SIDE_M = 3
/** A bend this small needs nothing; past the second it is a corner; past the third, a spike. */
const BEND_MIN = 0.09
const BEND_MAX = 1.3
const CORNER_MAX = 2.9
/** How far a softened bend may leave the drawn one, and be left from its curve, metres. */
const BEND_OFF_M = 0.22
const BEND_FLAT_M = 0.06
/** Where the curve of a corner starts, metres from it: no kerb is laid to a point. */
const NOSE_REACH_M = 1.5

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

/** A strip without its first and last metres. Null when nothing is left. */
function shorten(s: { centre: ReadonlyArray<P2>; halfWidths: ReadonlyArray<number> }, start: number, end: number): { centre: P2[]; halfWidths: number[] } | null {
  const at = [0]
  for (let i = 1; i < s.centre.length; i++) at.push(at[i - 1] + Math.hypot(s.centre[i].x - s.centre[i - 1].x, s.centre[i].y - s.centre[i - 1].y))
  const last = at[at.length - 1] - end
  if (last - start < 0.5) return null
  const centre: P2[] = [], halfWidths: number[] = []
  const put = (d: number): void => {
    let i = 1
    while (i < at.length - 1 && at[i] < d) i++
    const t = (d - at[i - 1]) / (at[i] - at[i - 1] || 1), a = s.centre[i - 1], b = s.centre[i]
    centre.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })
    halfWidths.push(s.halfWidths[i - 1] + (s.halfWidths[i] - s.halfWidths[i - 1]) * t)
  }
  put(start)
  for (let i = 1; i < at.length - 1; i++) if (at[i] > start + 0.01 && at[i] < last - 0.01) { centre.push(s.centre[i]); halfWidths.push(s.halfWidths[i]) }
  put(last)
  return { centre, halfWidths }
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

const rectOf = (x0: number, y0: number, x1: number, y1: number, by = 0): Path =>
  [{ X: x0 - by, Y: y0 - by }, { X: x1 + by, Y: y0 - by }, { X: x1 + by, Y: y1 + by }, { X: x0 - by, Y: y1 + by }]

/** Everything around a tile, to cut with: one sweep instead of two. */
function frameOf(x0: number, y0: number, x1: number, y1: number): Paths {
  const far = 20_000 * MM
  return [
    rectOf(x0 - far, y0 - far, x1 + far, y0), rectOf(x0 - far, y1, x1 + far, y1 + far),
    rectOf(x0 - far, y0, x0, y1), rectOf(x1, y0, x1 + far, y1),
  ]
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

/**
 * Fill the slivers and round the inside corners, leaving medians open.
 * `island` says of a small hole that it is a roundabout's.
 */
export function closeOutline(raw: Paths, island: (hole: Path) => boolean = () => false): Paths {
  const worth = (p: Path): boolean => {
    const a = Clipper.Area(p) / (MM * MM)
    return a > 0 ? a > MIN_PIECE_M2 : a < -MIN_HOLE_M2 || (a < -MIN_RING_HOLE_M2 && island(p))
  }
  const shape = close(raw, SLIVER_M).filter(worth)
  const patches = cornerPatches(shape)
  // The patches eat into the smallest holes, so they are asked about again.
  return patches.length ? union([...shape, ...patches]).filter(worth) : shape
}

/**
 * Teeth and bites out of the kerb: what is left where ribbons of several widths
 * end near each other. Walked, not offset: a tooth is a detour of the line that
 * comes back to within a car's width of where it left, on a kerb that goes on
 * nearly straight. A median keeps its nose, because either side of a nose the
 * line runs back beside itself, and a small island stays whole.
 */
export function smoothTeeth(shape: Paths): Paths {
  return shape.map((path) => {
    const n = path.length
    if (n < 5) return path
    const cum = [0]
    for (let i = 0; i < n; i++) { const a = path[i], b = path[(i + 1) % n]; cum.push(cum[i] + Math.hypot(b.X - a.X, b.Y - a.Y)) }
    const total = cum[n]
    if (total < 2 * TOOTH_ROUND_M * MM) return path
    const s = (i: number): number => cum[i % n] + (i >= n ? total : 0)
    /** The point `d` along the line from corner `i`, either way. */
    const along = (i: number, d: number): Path[number] => {
      const step = d < 0 ? -1 : 1
      let left = Math.abs(d), k = i % n
      for (let guard = 0; guard < n; guard++) {
        const q = (k + step + n) % n, a = path[k], b = path[q], len = Math.hypot(b.X - a.X, b.Y - a.Y)
        if (len >= left && len > 0) return { X: a.X + ((b.X - a.X) * left) / len, Y: a.Y + ((b.Y - a.Y) * left) / len }
        left -= len
        k = q
      }
      return path[k]
    }
    let gone: Uint8Array | null = null
    for (let i = 0; i < n; i++) {
      if (gone?.[i]) continue
      let cut = 0, twice = 0
      const a = path[i]
      for (let j = i + 1; j < i + n; j++) {
        const arc = s(j) - s(i)
        if (arc > TOOTH_ROUND_M * MM || gone?.[j % n]) break
        const b = path[j % n], q = path[(j - 1) % n]
        twice += (q.X - a.X) * (b.Y - a.Y) - (b.X - a.X) * (q.Y - a.Y)
        if (j < i + 2) continue
        const chord = Math.hypot(b.X - a.X, b.Y - a.Y), area = twice / 2 / (MM * MM)
        // Asphalt is on the left: a loop to the right went round pavement.
        const [wide, most] = area < 0 ? [TOOTH_M, TOOTH_M2] : [BITE_M, BITE_M2]
        if (chord > 2 * wide * MM || arc < chord * 1.2 || Math.abs(area) < 0.15 || Math.abs(area) > most) continue
        const p = along(i, -TOOTH_SIDE_M * MM), r = along(j, TOOTH_SIDE_M * MM)
        if (Math.hypot(r.X - p.X, r.Y - p.Y) < chord + 1.7 * TOOTH_SIDE_M * MM) continue
        cut = j
      }
      if (!cut) continue
      gone ??= new Uint8Array(n)
      for (let k = i + 1; k < cut; k++) gone[k % n] = 1
    }
    return gone ? path.filter((_, k) => !gone![k]) : path
  })
}

/** A closed line with its bends drawn as curves: a kerb is laid round, not in chords. */
export function softenBends(path: Path): Path {
  const n = path.length
  if (n < 4) return path
  const len = path.map((p, i) => { const q = path[(i + 1) % n]; return Math.hypot(q.X - p.X, q.Y - p.Y) })
  const out: Path = []
  for (let i = 0; i < n; i++) {
    const p = path[(i + n - 1) % n], at = path[i], q = path[(i + 1) % n]
    const back = len[(i + n - 1) % n], on = len[i]
    const ax = at.X - p.X, ay = at.Y - p.Y, bx = q.X - at.X, by = q.Y - at.Y
    const bend = Math.atan2(ax * by - ay * bx, ax * bx + ay * by), turn = Math.abs(bend)
    // Asphalt is on the left: a corner to the right is a nose of pavement. One to
    // the left is where a street ends, and that is square.
    if (turn < BEND_MIN || turn > (bend < 0 ? CORNER_MAX : BEND_MAX) || back < 1 || on < 1) { out.push(at); continue }
    const sag = Math.sin(turn / 2)
    const reach = Math.min(back * 0.49, on * 0.49, turn > BEND_MAX ? NOSE_REACH_M * MM : (2 * BEND_OFF_M * MM) / sag)
    const steps = Math.min(8, Math.ceil(Math.sqrt((reach * sag) / (4 * BEND_FLAT_M * MM))))
    if (steps < 2) { out.push(at); continue }
    const a = { X: at.X - (ax / back) * reach, Y: at.Y - (ay / back) * reach }
    const b = { X: at.X + (bx / on) * reach, Y: at.Y + (by / on) * reach }
    for (let k = 0; k <= steps; k++) {
      const t = k / steps, u = 1 - t
      out.push({ X: Math.round(u * u * a.X + 2 * u * t * at.X + t * t * b.X), Y: Math.round(u * u * a.Y + 2 * u * t * at.Y + t * t * b.Y) })
    }
  }
  return out
}

/**
 * What the rings go round. A wide road ends ON the ring's centreline, so its end
 * and its cap reach over the inner kerb and bite the island; the kerb is the
 * ring's alone. Whole rings, whatever number of ways they are drawn in.
 */
function ringIslands(ring: ReadonlyArray<SurfaceSpan>): Boxed[] {
  if (ring.length === 0) return []
  const ends = ring.flatMap((s) => [[s.centre[0], s.halfWidths[0]], [s.centre[s.centre.length - 1], s.halfWidths[s.halfWidths.length - 1]]] as const)
  // Two of its pieces that turn away from the island part on the inside.
  const joints = ends.flatMap(([p, half], i) => ends.slice(i + 1)
    .filter(([q]) => Math.hypot(p.x - q.x, p.y - q.y) < 0.5).map(([, other]) => disc(p, Math.min(half, other))))
  const rings = [...ring.flatMap((s) => stripRings(s.centre, s.halfWidths)), ...joints].map((r) => ccw(toPath(r)))
  return close(union(rings), SLIVER_M)
    .filter((p) => { const a = -Clipper.Area(p) / (MM * MM); return a > MIN_RING_HOLE_M2 && a < RING_ISLAND_MAX_M2 })
    .map((p) => boxed(ccw(p)))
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

/** The question 'is there asphalt here?', a tile's index built when first asked about. */
export function asphaltTest(asphalt: ReadonlyMap<string, Paths>): (x: number, y: number) => boolean {
  const T = TILE_M * MM
  const tests = new Map<string, RingTest>()
  return (x, y) => {
    const X = x * MM, Y = y * MM
    const id = `${Math.floor(X / T)}:${Math.floor(Y / T)}`
    let test = tests.get(id)
    if (!test) {
      const rings = asphalt.get(id)
      if (!rings) return false
      tests.set(id, test = new RingTest(rings))
    }
    return test.has(X, Y)
  }
}

/** Is there something of `test` beside segment `i`? Asphalt is on the left, so its pavement is a step to the RIGHT. */
function beside(test: RingTest, path: Path, i: number, step: number): boolean {
  const a = path[i], b = path[(i + 1) % path.length]
  const dx = b.X - a.X, dy = b.Y - a.Y, len = Math.hypot(dx, dy) || 1
  return test.has((a.X + b.X) / 2 + (dy / len) * step * MM, (a.Y + b.Y) / 2 - (dx / len) * step * MM)
}

/** Metres of kerb asked about at once. */
const KERB_ASK_M = 3

/** A long side of the outline cut where the pavement beside it begins or ends. */
function splitWhere(path: Path, paved: (p: Path[number]) => boolean): Path {
  const out: Path = []
  path.forEach((a, i) => {
    out.push(a)
    const b = path[(i + 1) % path.length], dx = b.X - a.X, dy = b.Y - a.Y, len = Math.hypot(dx, dy)
    const n = Math.floor(len / (KERB_ASK_M * MM))
    // The cuts a tile makes run along an axis, and are nobody's kerb.
    if (n < 2) return
    const at = (t: number): Path[number] => ({ X: a.X + dx * t, Y: a.Y + dy * t })
    const holds = (t: number): boolean => { const p = at(t); return paved({ X: p.X + (dy / len) * 0.25 * MM, Y: p.Y - (dx / len) * 0.25 * MM }) }
    let was = holds(0.5 / n)
    for (let k = 1; k < n; k++) {
      const now = holds((k + 0.5) / n)
      if (now === was) continue
      let lo = (k - 0.5) / n, hi = (k + 0.5) / n
      while ((hi - lo) * len > 0.1 * MM) { const m = (lo + hi) / 2; if (holds(m) === was) lo = m; else hi = m }
      const p = at((lo + hi) / 2)
      out.push({ X: Math.round(p.X), Y: Math.round(p.Y) })
      was = now
    }
  })
  return out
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
  /** The roads that end at a ring, not in it: kept off its island. */
  arms: Path[]
  islands: Path[]
  floors: Array<{ floor: SurfaceFloor; paths: Paths }>
  keyed: Map<string, Path[]>
  bands: Path[]
  firm: Path[]
  rings: Path[]
  walks: Map<string, Path[]>
  soft: Path[]
}

/** Rings of water and green with more points than this are cut to each tile. */
const LONG_SHORE = 400

/** The part of a ring inside a rectangle, edge by edge (Sutherland–Hodgman). */
function cutToRect(path: Path, x0: number, y0: number, x1: number, y1: number): Path {
  let out = path
  for (const [axis, at, keep] of [['X', x0, 1], ['X', x1, -1], ['Y', y0, 1], ['Y', y1, -1]] as const) {
    const from = out
    out = []
    for (let i = 0, j = from.length - 1; i < from.length; j = i++) {
      const a = from[j], b = from[i], ia = (a[axis] - at) * keep >= 0, ib = (b[axis] - at) * keep >= 0
      if (ia !== ib) { const t = (at - a[axis]) / (b[axis] - a[axis]); out.push({ X: Math.round(a.X + (b.X - a.X) * t), Y: Math.round(a.Y + (b.Y - a.Y) * t) }) }
      if (ib) out.push(b)
    }
  }
  return out
}

/** Join everything at ground level into the surfaces a street is made of. */
export function* streetSurfaceSteps(input: StreetSurfaceInput): Steps<StreetSurfaces> {
  const tiles = new Map<string, Tile>()
  const T = TILE_M * MM
  const put = (ring: ReadonlyArray<P2>, into: (t: Tile, path: Path) => void, create = true, margin = MARGIN_M): void => {
    if (ring.length < 3) return
    const M = margin * MM
    const path = ccw(toPath(ring))
    const b = boxed(path)
    for (let i = Math.floor((b.minX - M) / T); i <= Math.floor((b.maxX + M) / T); i++) {
      for (let j = Math.floor((b.minY - M) / T); j <= Math.floor((b.maxY + M) / T); j++) {
        const id = `${i}:${j}`
        let t = tiles.get(id)
        if (!t) {
          if (!create) continue
          tiles.set(id, t = { roads: [], arms: [], islands: [], floors: [], keyed: new Map(), bands: [], firm: [], rings: [], walks: new Map(), soft: [] })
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
  const islands = ringIslands(input.spans.filter((s) => s.ring))
  yield
  /** Does it run INTO an island, like the tram road that cuts a roundabout in two? */
  const enters = (line: ReadonlyArray<P2>): boolean => islands.some((b) => line.some((p) => {
    const at = { X: mm(p.x), Y: mm(p.y) }
    return at.X > b.minX && at.X < b.maxX && at.Y > b.minY && at.Y < b.maxY && Clipper.PointInPolygon(at, b.path) === 1
  }))
  const asArm = (t: Tile, p: Path): void => { t.arms.push(p) }, asRoad = (t: Tile, p: Path): void => { t.roads.push(p) }
  for (const s of input.spans) {
    if (++n % 40 === 0) yield
    const cut = !!s.key && !!s.inset && s.inset[0] + s.inset[1] > 0
    if (cut) {
      const kept = shorten(s, s.inset![0], s.inset![1])
      if (kept) for (const ring of stripRings(kept.centre, kept.halfWidths)) put(ring, putKeyed('keyed', s.key))
    }
    const own = s.ring || islands.length === 0 || enters(s.centre) ? asRoad : asArm
    for (const ring of stripRings(s.centre, s.halfWidths)) {
      put(ring, own)
      if (s.key && !cut) put(ring, putKeyed('keyed', s.key))
      if (s.ring) put(ring, (t, p) => { t.rings.push(p) })
    }
  }
  for (const c of input.caps) if (c.radius > 0) put(disc(c.at, c.radius), enters([c.at]) ? asRoad : asArm)
  for (const b of islands) put(fromPath(b.path), (t, p) => { t.islands.push(p) }, false)
  for (const ring of input.patches ?? []) put(ring, (t, p) => { t.roads.push(p) })
  yield
  for (const piece of input.pavement) {
    if (++n % 200 === 0) yield
    put(piece.ring, (t, p) => { (piece.firm ? t.firm : t.bands).push(p) }, true, NEAR_MARGIN_M)
  }
  for (const s of input.walks) {
    if (++n % 40 === 0) yield
    for (const ring of stripRings(s.centre, s.halfWidths)) put(ring, putKeyed('walks', s.key), true, NEAR_MARGIN_M)
  }
  for (const c of input.walkCaps ?? []) put(disc(c.at, c.radius), putKeyed('walks', c.key), true, NEAR_MARGIN_M)
  for (const ring of input.soft) {
    if (++n % 40 === 0) yield
    if (ring.length <= LONG_SHORE) { put(ring, (t, p) => { t.soft.push(p) }, false, NEAR_MARGIN_M); continue }
    // A lake a hundred kilometres long came whole to every tile it touches, forty thousand points
    // each time, and one road beside it took minutes. A tile takes the part of the shore it can see.
    const M = (NEAR_MARGIN_M + 25) * MM, ids = [...tiles.keys()].map((id) => id.split(':').map(Number))
    const whole = cutToRect(ccw(toPath(ring)), Math.min(...ids.map((t) => t[0])) * T - M, Math.min(...ids.map((t) => t[1])) * T - M, (Math.max(...ids.map((t) => t[0])) + 1) * T + M, (Math.max(...ids.map((t) => t[1])) + 1) * T + M)
    for (const [i, j] of ids) {
      if (++n % 40 === 0) yield
      const part = cutToRect(whole, i * T - M, j * T - M, (i + 1) * T + M, (j + 1) * T + M)
      if (part.length > 2) tiles.get(`${i}:${j}`)!.soft.push(part)
    }
  }
  // The smallest first: a mosaic is set into its square, not the square over it.
  const floorsIn = (input.floors ?? []).filter((f) => f.outer.length > 2)
    .map((f) => ({ f, area: Math.abs(ringAreaM2(f.outer)) })).sort((a, b) => a.area - b.area)
  for (const { f } of floorsIn) {
    if (++n % 40 === 0) yield
    const holes = f.holes.filter((h) => h.length > 2).map((h) => ccw(toPath(h)))
    const paths = clip(ClipType.ctDifference, union([ccw(toPath(f.outer))]), holes)
    put(f.outer, (t) => { t.floors.push({ floor: f, paths }) }, true, NEAR_MARGIN_M)
  }

  const carriageway = new Map<string, SurfacePolygon[]>()
  const walks = new Map<string, SurfacePolygon[]>()
  const floors = new Map<string, SurfacePolygon[]>(), borders = new Map<string, SurfacePolygon[]>()
  const pavement: SurfacePolygon[] = []
  const pieces: KerbLine[] = []
  const asphalt = new Map<string, Paths>()
  const add = (map: Map<string, SurfacePolygon[]>, key: string, list: SurfacePolygon[]): void => {
    const has = map.get(key)
    if (has) for (const p of list) has.push(p)
    else map.set(key, list)
  }

  for (const [id, tile] of tiles) {
    yield
    const [ti, tj] = id.split(':').map(Number)
    const x0 = ti * T, y0 = tj * T, x1 = x0 + T, y1 = y0 + T
    const rect: Paths = [rectOf(x0, y0, x1, y1)]
    const raw = union(tile.islands.length
      ? [...clip(ClipType.ctDifference, union(tile.arms), tile.islands), ...tile.roads] : [...tile.roads, ...tile.arms])
    yield
    const around = new RingTest(tile.rings.length ? union(tile.rings) : [])
    const shape = closeOutline(raw, (hole) => {
      let on = 0
      for (let i = 0; i < hole.length; i++) if (beside(around, hole, i, -0.8)) on++
      return on * 2 > hole.length
    })
    yield
    // Coordinates a hair apart make slivers and nothing else.
    const outline = Clipper.CleanPolygons(smoothTeeth(shape), 0.03 * MM).filter((p) => p.length >= 3).map(softenBends)
    const own = clip(ClipType.ctIntersection, outline, rect)
    asphalt.set(id, own)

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

    const near = [rectOf(x0, y0, x1, y1, NEAR_MARGIN_M * MM)]
    // Floors, the small ones first; what one of them takes the next does not get.
    const flat: Path[] = [], raised: Path[] = []
    if (tile.floors.length) {
      const byKey = new Map<string, { floor: SurfaceFloor; paths: Path[] }>()
      let taken: Paths = []
      const mixed = new Set(tile.floors.map((t) => t.floor.key)).size > 1
      for (const { floor, paths } of tile.floors) {
        const has = byKey.get(floor.key)
        const free = mixed && taken.length ? clip(ClipType.ctDifference, paths, taken) : paths
        // Only a hole has to be resolved before it is cut with.
        if (mixed) taken = paths.length > 1 && taken.length ? union([...taken, ...paths]) : [...taken, ...paths]
        if (has) { for (const p of free) has.paths.push(p) } else byKey.set(floor.key, { floor, paths: [...free] })
      }
      yield
      let others: Path[] = []
      for (const [key, { floor, paths }] of byKey) {
        // Closed, so that two halves of one square share no line; what is
        // mapped between them, or already laid, stays what it is.
        const whole = paths.length > 1 ? close(clip(ClipType.ctIntersection, paths, near), FLOOR_JOIN_M) : paths
        const part = clip(ClipType.ctIntersection, clip(ClipType.ctDifference, whole, [...outline, ...others, ...(whole.length < paths.length ? tile.soft : [])]), near)
        others = [...others, ...part]
        for (const p of part) (floor.flat ? flat : raised).push(p)
        yield
        if (key === '') continue
        let field = part
        if (floor.framed) {
          const wide = part.filter((p) => Clipper.Area(p) < 0 || Clipper.Area(p) > MIN_FRAMED_M2 * MM * MM)
          const core = offset(wide, -BORDER_M)
          if (core.length) {
            add(borders, key, polygons(ClipType.ctDifference, clip(ClipType.ctIntersection, wide, rect), core))
            const small = part.filter((p) => !wide.includes(p))
            field = [...core, ...small]
          }
        }
        add(floors, key, polygons(ClipType.ctIntersection, field, rect))
        yield
      }
    }

    // Paths of one winding need no union to be cut WITH, only to be asked about:
    // each union here is a sweep of the whole tile.
    let band: Paths = []
    const outside = [...outline, ...frameOf(x0, y0, x1, y1), ...flat, ...raised]
    if (tile.bands.length || tile.firm.length || raised.length) {
      band = union([...tile.bands, ...tile.firm])
      yield
      const hard = clip(ClipType.ctIntersection, [...band, ...outline, ...flat, ...raised, ...[...tile.walks.values()].flat()], near)
      yield
      const wide = offset(hard, SEAM_M)
      yield
      // A patch this small with streets and pavement all round is their floor too.
      const joined = offset(wide, -SEAM_M).filter((p) => { const a = Clipper.Area(p) / (MM * MM); return a > 0 || a < -SMALL_ISLAND_M2 })
      yield
      // The leftover strips between the pavement and what else is paved.
      // What a square was mapped round is not a leftover of it.
      const set = tile.floors.flatMap((t) => t.paths.filter((p) => Clipper.Area(p) < 0).map(ccw))
      const seams = clip(ClipType.ctDifference, joined, [...hard, ...tile.soft, ...outline, ...set])
        .filter((p) => Math.abs(Clipper.Area(p)) > MIN_PIECE_M2 * MM * MM)
      yield
      const loose = tile.soft.length && tile.bands.length ? (tile.firm.length ? union(tile.bands) : band) : null
      yield
      if (seams.length) band = union([...band, ...seams])
      yield
      const kept = loose ? union([...clip(ClipType.ctDifference, loose, tile.soft), ...tile.firm, ...seams]) : band
      yield
      // Paving that ends against a lawn is finished with a stone. Against ground
      // nobody mapped there is no edge to finish: a stone there drew the limit of
      // the data across squares that go on.
      if (tile.soft.length) {
        const beside = clip(ClipType.ctDifference, offset(tile.soft, EDGING_M), [...tile.soft, ...outline, ...flat])
        yield
        const edging = clip(ClipType.ctIntersection, clip(ClipType.ctIntersection, beside, [...kept, ...raised]), rect)
        yield
        add(borders, EDGING, polygons(ClipType.ctUnion, edging, []))
      }
      for (const p of polygons(ClipType.ctDifference, kept, outside)) {
        p.holes = p.holes.filter((h) => Math.abs(ringAreaM2(h)) > MIN_PAVEMENT_HOLE_M2 || raised.length > 0)
        pavement.push(p)
      }
      yield
    }
    for (const [key, rings] of tile.walks) {
      const under = input.overPavement?.has(key) ? outside : [...outside, ...band]
      add(walks, key, polygons(ClipType.ctDifference, rings, under))
      yield
    }

    // The outline this tile owns, without the cuts the tile itself made.
    const behind = new RingTest(raised.length ? union([...band, ...raised]) : band)
    // A car park is one asphalt with the street that enters it: the kerb goes round both.
    const kerbed = flat.length ? clip(ClipType.ctIntersection, close(union([...outline, ...flat]), 0.05), rect) : own
    for (const line of kerbed) {
      const path = splitWhere(line, (at) => behind.has(at.X, at.Y))
      const m = path.length
      const seam = (i: number): boolean => {
        const a = path[i], b = path[(i + 1) % m]
        return (a.X === b.X && (a.X === x0 || a.X === x1)) || (a.Y === b.Y && (a.Y === y0 || a.Y === y1))
      }
      const paved = (i: number): boolean => beside(behind, path, i, 0.25)
      const ringed = (i: number): boolean => beside(around, path, i, -0.8)
      let first = -1
      for (let i = 0; i < m; i++) if (seam(i)) { first = i; break }
      const pts = fromPath(path)
      if (first < 0) {
        pieces.push({ points: pts, closed: true, kerbed: path.map((_, i) => paved(i)), ring: path.map((_, i) => ringed(i)) })
        continue
      }
      let run: KerbLine | null = null
      for (let s = 1; s <= m; s++) {
        const i = (first + s) % m
        if (seam(i)) { if (run) pieces.push(run); run = null; continue }
        run ??= { points: [pts[i]], closed: false, kerbed: [], ring: [] }
        run.points.push(pts[(i + 1) % m])
        run.kerbed.push(paved(i))
        run.ring.push(ringed(i))
      }
      if (run) pieces.push(run)
    }
  }
  yield
  const kerbs = yield* chainKerbs(pieces)

  const listed = (map: Map<string, SurfacePolygon[]>): StreetSurfaces['walks'] =>
    [...map].map(([key, list]) => ({ key, polygons: list })).filter((c) => c.polygons.length > 0)
  return {
    carriageway: listed(carriageway),
    pavement,
    walks: listed(walks), floors: listed(floors), borders: listed(borders),
    kerbs,
    asphalt,
    onCarriageway: asphaltTest(asphalt),
  }
}

/** Square metres of island a ring road may hold. Past it, it is a district. */
const RING_ISLAND_MAX_M2 = 9000

/**
 * The outline's holes that are islands, minus what somebody mapped inside.
 *
 * A roundabout drawn as nine ways has no way to say it is one ring; its asphalt
 * does. The hole it encloses is the island however the ring was cut up.
 */
export function islandSurfaces(kerbs: KerbLine[], soft: ReadonlyArray<ReadonlyArray<P2>>): SurfacePolygon[] {
  const out: SurfacePolygon[] = []
  let gardens: Boxed[] | null = null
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
    gardens ??= soft.map((r) => boxed(ccw(toPath(r))))
    const inside = gardens.filter((b) => b.minX < box.maxX && b.maxX > box.minX && b.minY < box.maxY && b.maxY > box.minY).map((b) => b.path)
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

type Tessellated = { points: P2[]; faces: number[][] }

function tessellate(p: SurfacePolygon): Tessellated {
  const v = (r: P2[]): THREE.Vector2[] => r.map((q) => new THREE.Vector2(q.x, q.y))
  const outer = v(p.outer), holes = p.holes.map(v)
  return { faces: THREE.ShapeUtils.triangulateShape(outer, holes), points: [...outer, ...holes.flat()] }
}

/** Square metres the triangles cover beyond the polygon's own, or short of them. */
function strays(p: SurfacePolygon, t: Tessellated): number {
  let sum = 0
  for (const [i, j, k] of t.faces) {
    const a = t.points[i], b = t.points[j], c = t.points[k]
    sum += Math.abs((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)) / 2
  }
  return Math.abs(sum - Math.abs(ringAreaM2(p.outer)) + p.holes.reduce((n, h) => n + Math.abs(ringAreaM2(h)), 0))
}

/** How far a polygon is drawn in to part what touches itself, metres. */
const PART_M = 0.004

/**
 * Triangles of a polygon with holes. Null when the triangulator gives up.
 *
 * Where a border runs back a millimetre from itself, rounding crosses it, and ear
 * clipping then lays sheets well outside the polygon: pavement across a street.
 * The area tells, and a hair drawn in the polygon is simple again.
 */
export function triangulateSurface(p: SurfacePolygon): Tessellated | null {
  const first = tessellate(p)
  const off = strays(p, first)
  if (off < 0.02) return first.faces.length ? first : null
  const ring = (r: ReadonlyArray<P2>, out: boolean): Path => { const c = ccw(toPath(r)); return out ? c : c.reverse() }
  const again: Tessellated = { points: [], faces: [] }
  let left = 0
  for (const q of polygons(ClipType.ctUnion, offset([ring(p.outer, true), ...p.holes.map((h) => ring(h, false))], -PART_M), [])) {
    const t = tessellate(q), from = again.points.length
    left += strays(q, t)
    for (const v of t.points) again.points.push(v)
    for (const f of t.faces) again.faces.push(f.map((i) => i + from))
  }
  const best = left < off ? again : first
  return best.faces.length ? best : null
}
