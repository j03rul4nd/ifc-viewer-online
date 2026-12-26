// ─── city-streets ─────────────────────────────────────────────────────────────
// The streets of the far city: a cell's `transportation` lines as surfaces.
//
// The full-detail district draws its streets from Overpass. Past its box the
// cells drew buildings standing on the flat picture of a map. Here the same
// vector tile that gives a cell its buildings gives it its streets too, with
// the district's own rules for what a way is (omtTags + resolveFeatureStyle),
// how wide (roadWidth, sidewalkSides) and how high (vertical-network), so the
// two meet with the same width, tone and level.
//
//   mid — pavements, carriageways by class, paths, rail, line paint on the
//         bigger roads, and bridges as decks (city-decks).
//   far — the main roads only, simplified, flat, no paint.
//
// One polygon union per tone, painted in order (paths, pavement, then the
// lesser class, then the greater), so a junction is one surface and nothing overlaps
// inside a tone. Tunnels are not drawn.
//
// ESTIMATED: the tiles carry class, bridge, tunnel, layer and one-way, but no
// width, lanes or heights. Widths are the class default, lane lines follow from
// that width, and a deck's height is what its crossings need.
//
// Works in metres around the cell's centre (x east, y north). Pure: no three,
// no fetch.

import ClipperLib from 'clipper-lib'
import type { IntPoint, Path, Paths, PolyNode } from 'clipper-lib'
import { omtTags } from './omt-fallback'
import { railWidth, resolveFeatureStyle, roadWidth, functionalType, ROAD_CLASS_ROUGHNESS, type RoadClass } from './osm-features'
import { ASPHALT_TONE, sidewalkSides, SIDEWALK_TONE } from './sidewalks'
import { readVerticalTags, type VerticalTags, type FunctionalType } from './vertical'
import { groupRings, ringArea2, type Pt } from './city-cells'

/** What a cell draws of its streets. */
export type StreetDetail = 'full' | 'majors' | 'none'

type Tone = [number, number, number]

/** One way of a data tile, in tile units (y down). */
export interface StreetLine {
  id: string
  pts: Pt[]
  kind: 'road' | 'rail'
  cls: RoadClass
  /** Painting order: a higher rank is drawn over a lower one. */
  rank: number
  major: boolean
  halfM: number
  /** Pavement each side, metres; 0 = none. */
  paveM: number
  tone: Tone
  rough: number
  oneway: boolean
  /** A tramway: it may run in a street. */
  tram: boolean
  vertical: VerticalTags
  functional: FunctionalType
  x0: number; y0: number; x1: number; y1: number
}

export interface TileStreets {
  extent: number
  lines: StreetLine[]
  /** Squares and pedestrian areas. */
  areas: Array<{ outer: Pt[]; holes: Pt[][]; tone: Tone; rough: number }>
  /** Mapped outlines of bridges, with their layer. */
  bridges: Array<Poly & { layer: number }>
}

const RANK: Readonly<Record<string, number>> = {
  service: 10, living_street: 11, residential: 12, unclassified: 13, tertiary: 14,
  secondary: 15, primary: 16, trunk: 17, motorway: 18,
}
const RAIL_RANK = 20
const PATH_SUBCLASSES = new Set(['pedestrian', 'cycleway', 'steps', 'path', 'footway'])
/** Slabs: what a square is paved in when nobody says (SURFACE_ROUGHNESS.paving_stones). */
const PAVED_ROUGH = 0.55

interface VTFeature { type: number; properties: Record<string, unknown>; loadGeometry(): Array<Array<{ x: number; y: number }>> }
export interface VTLayer { length: number; extent: number; feature(i: number): VTFeature }

/** The district's tags for a tile feature, with what `omtTags` leaves out. */
function streetTags(f: VTFeature): Record<string, string> | null {
  const p = f.properties
  if (Number(p.indoor) === 1 || Number(p.level) < 0) return null
  const cls = String(p.class ?? '')
  // The district draws neither: a race track and a bus-only lane are not in its classes.
  if (cls === 'raceway' || cls === 'busway') return null
  const tags = omtTags({ layer: 'transportation', type: f.type as 1 | 2 | 3, props: p })
  if (!tags) return null
  const layer = Number(p.layer)
  if (p.brunnel === 'bridge' && layer > 0) tags.layer = String(layer)
  else if (!p.brunnel && layer) tags.layer = String(layer)
  if (Number(p.oneway) === 1) tags.oneway = 'yes'
  if (p.surface === 'unpaved') tags.surface = 'unpaved'
  if (cls === 'path' && f.type === 2) {
    const sub = String(p.subclass ?? 'footway')
    // Station platforms and indoor corridors are not ways on the street.
    if (!PATH_SUBCLASSES.has(sub)) return null
    tags.highway = sub
  }
  return tags
}

/**
 * A pavement in town goes on to the façade. The cells do not measure where that
 * is: the band is this much wider, and what runs under a building is hidden.
 */
const TO_FACADE_M = 3

/**
 * Is a street in town? Buildings stand along at least half of it, as the
 * district asks of its own (osm-scene). Everything in tile units.
 */
export function builtUp(buildings: ReadonlyArray<{ outer: readonly Pt[] }>, cell: number): (pts: readonly Pt[]) => boolean {
  const taken = new Set<number>()
  const key = (x: number, y: number): number => (Math.floor(x / cell) + 1024) * 65536 + Math.floor(y / cell) + 1024
  for (const b of buildings) for (const p of b.outer) taken.add(key(p.x, p.y))
  return (pts) => {
    let hits = 0, asked = 0
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], n = Math.max(1, Math.round(Math.hypot(b.x - a.x, b.y - a.y) / cell))
      for (let k = 0; k < n; k++) {
        const x = a.x + ((b.x - a.x) * (k + 0.5)) / n, y = a.y + ((b.y - a.y) * (k + 0.5)) / n
        asked++
        hits += +[-1, 0, 1].some((dx) => [-1, 0, 1].some((dy) => taken.has(key(x + dx * cell, y + dy * cell))))
      }
    }
    return hits * 2 >= asked
  }
}

/** `inTown`: does a street have a pavement nobody has to state? (sidewalks.ts) */
export function decodeStreets(layer: VTLayer | undefined, tileId: string, inTown: (pts: readonly Pt[]) => boolean): TileStreets {
  const out: TileStreets = { extent: layer?.extent ?? 4096, lines: [], areas: [], bridges: [] }
  if (!layer) return out
  for (let i = 0; i < layer.length; i++) {
    const f = layer.feature(i)
    if (f.type !== 2 && f.type !== 3) continue
    if (f.type === 3 && f.properties.class === 'bridge') {
      const level = Number(f.properties.layer)
      if (level > 0) for (const g of groupRings(f.loadGeometry())) out.bridges.push({ ...g, layer: level })
      continue
    }
    const tags = streetTags(f)
    if (!tags || tags.man_made) continue
    const vertical = readVerticalTags(tags)
    if (vertical.structure === 'tunnel') continue
    const kind = tags.railway ? 'rail' as const : 'road' as const
    const style = resolveFeatureStyle(kind, tags)
    const tone = kind === 'road' && style.roadClass === 'vehicular' && (!style.surface || style.surface === 'asphalt')
      ? ASPHALT_TONE : style.tone ?? [0.14, 0.14, 0.15]
    if (f.type === 3) {
      if (vertical.structure !== 'ground') continue
      for (const g of groupRings(f.loadGeometry())) out.areas.push({ ...g, tone, rough: PAVED_ROUGH })
      continue
    }
    const cls: RoadClass = kind === 'rail' ? 'vehicular' : style.roadClass ?? 'vehicular'
    const base = (tags.highway ?? '').replace(/_link$/, '')
    const rank = kind === 'rail' ? RAIL_RANK : cls === 'vehicular' ? RANK[base] ?? 12 : cls === 'track' ? 2 : 1
    // Tiles never state a pavement: it is the usual one of the class.
    const paveM = kind === 'road' && cls === 'vehicular' && vertical.structure === 'ground' ? sidewalkSides(tags)?.left ?? 0 : 0
    f.loadGeometry().forEach((part, k) => {
      const pts = part.filter((p, j) => j === 0 || p.x !== part[j - 1].x || p.y !== part[j - 1].y).map((p) => ({ x: p.x, y: p.y }))
      if (pts.length < 2) return
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
      for (const p of pts) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y) }
      out.lines.push({
        id: `${tileId}/${i}/${k}`, pts, kind, cls, rank, major: rank >= RANK.secondary && rank < RAIL_RANK,
        halfM: (kind === 'rail' ? railWidth(tags) : roadWidth(tags)) / 2,
        paveM: paveM > 0 && inTown(pts) ? paveM + TO_FACADE_M : 0,
        tone, rough: kind === 'rail' ? 0.85 : ROAD_CLASS_ROUGHNESS[cls],
        oneway: style.oneway === true, tram: tags.railway === 'tram', vertical, functional: functionalType(kind, cls),
        x0, y0, x1, y1,
      })
    })
  }
  return out
}

// ── Who draws what ────────────────────────────────────────────────────────────

export type WayKind = 'rail' | 'carriageway' | 'path'
export const wayKind = (kind: 'road' | 'rail', cls: RoadClass): WayKind =>
  kind === 'rail' ? 'rail' : cls === 'vehicular' ? 'carriageway' : 'path'

/** A way the district draws past its own box, in the cell's metres. */
export interface OwnedWay {
  /** Rails share the axis of the street they run in: only like replaces like. */
  kind: WayKind
  pts: Pt[]
  halfM: number
  /** Height of its two ends over the ground, metres. */
  aboveM: [number, number]
}
export interface Box { x0: number; y0: number; x1: number; y1: number }

/** A tile line this near a district way, and parallel to it, IS that way. */
const SAME_WAY_M = 2.5

/** A stretch of a line, in metres, as this cell draws it. */
export interface Piece {
  line: StreetLine
  pts: Pt[]
  /** Metres along the whole line where the stretch starts. */
  at: number
  /** Half width at an end where a district way stops there, else undefined. */
  joinA?: number
  joinB?: number
}

const lerp = (a: Pt, b: Pt, t: number): Pt => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })

/**
 * The runs of a polyline where `keep` holds: sampled every `step` metres, each
 * change pinned to a couple of centimetres.
 */
export function cutLine(pts: readonly Pt[], keep: (p: Pt, dir: Pt, at: number) => boolean, step = 2): Array<{ pts: Pt[]; at: number }> {
  const out: Array<{ pts: Pt[]; at: number }> = []
  let run: { pts: Pt[]; at: number } | null = null
  let s = 0
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i]
    const len = Math.hypot(b.x - a.x, b.y - a.y)
    if (len < 1e-6) continue
    const dir = { x: (b.x - a.x) / len, y: (b.y - a.y) / len }
    const holds = (t: number): boolean => keep(lerp(a, b, t), dir, s + t * len)
    const n = Math.max(1, Math.ceil(len / step))
    let on = holds(1e-3 / len)
    if (!on) run = null
    else if (!run) { run = { pts: [a], at: s }; out.push(run) }
    for (let k = 1; k <= n; k++) {
      const t = k === n ? 1 - 1e-3 / len : k / n
      const now = holds(t)
      if (now === on) continue
      let lo = (k - 1) / n, hi = t
      while ((hi - lo) * len > 0.02) { const m = (lo + hi) / 2; if (holds(m) === on) lo = m; else hi = m }
      const p = lerp(a, b, (lo + hi) / 2)
      if (on) { run!.pts.push(p); run = null } else { run = { pts: [p], at: s + ((lo + hi) / 2) * len }; out.push(run) }
      on = now
    }
    if (on) run!.pts.push(b)
    s += len
  }
  return out.filter((r) => r.pts.length > 1)
}

export function nearSegment(p: Pt, a: Pt, b: Pt): number {
  const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy
  const t = l2 > 0 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2)) : 0
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy)
}

/** Beside a stretch of a way, not past its end: the next street starts right there. */
function alongside(p: Pt, s: { a: Pt; b: Pt; dx: number; dy: number }): boolean {
  const t = (p.x - s.a.x) * s.dx + (p.y - s.a.y) * s.dy
  const len = (s.b.x - s.a.x) * s.dx + (s.b.y - s.a.y) * s.dy
  return t > -0.05 && t < len + 0.05 && Math.abs((p.y - s.a.y) * s.dx - (p.x - s.a.x) * s.dy) < SAME_WAY_M
}

/**
 * What is left of a line once the district has drawn its part: nothing inside
 * its boxes, and nothing along the ways it draws whole past them. Cut on the
 * CENTRELINE: a street that runs just outside a box is drawn in full, because
 * the district has no such street.
 */
export function ownPieces(line: StreetLine, pts: Pt[], boxes: readonly Box[], owned: readonly OwnedWay[]): Piece[] {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (const p of pts) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y) }
  const near = boxes.filter((b) => x0 < b.x1 && x1 > b.x0 && y0 < b.y1 && y1 > b.y0)
  const segs: Array<{ a: Pt; b: Pt; dx: number; dy: number }> = []
  const ends: Array<{ p: Pt; halfM: number }> = []
  const kind = wayKind(line.kind, line.cls)
  for (const w of owned) {
    if (w.kind !== kind) continue
    for (let i = 1; i < w.pts.length; i++) {
      const a = w.pts[i - 1], b = w.pts[i], l = Math.hypot(b.x - a.x, b.y - a.y)
      if (l < 1e-6 || Math.min(a.x, b.x) > x1 + 3 || Math.max(a.x, b.x) < x0 - 3 || Math.min(a.y, b.y) > y1 + 3 || Math.max(a.y, b.y) < y0 - 3) continue
      segs.push({ a, b, dx: (b.x - a.x) / l, dy: (b.y - a.y) / l })
    }
    ends.push({ p: w.pts[0], halfM: w.halfM }, { p: w.pts[w.pts.length - 1], halfM: w.halfM })
  }
  if (near.length === 0 && segs.length === 0) return [{ line, pts, at: 0 }]
  const total = lengthM(pts)
  const join = (p: Pt, at: number): number | undefined => {
    // Only where the line was cut: a side street that starts on a district way keeps its own width.
    if (at < 0.05 || at > total - 0.05) return ends.find((e) => Math.hypot(e.p.x - p.x, e.p.y - p.y) < 0.6)?.halfM
    return ends.find((e) => Math.hypot(e.p.x - p.x, e.p.y - p.y) < 4)?.halfM
  }
  return cutLine(pts, (p, dir) => !near.some((b) => p.x > b.x0 && p.x < b.x1 && p.y > b.y0 && p.y < b.y1)
    && !segs.some((s) => Math.abs(s.dx * dir.x + s.dy * dir.y) > 0.94 && alongside(p, s)))
    .filter((r) => lengthM(r.pts) > 0.5)
    .map((r) => ({
      line, pts: r.pts, at: r.at,
      joinA: line.cls === 'vehicular' ? join(r.pts[0], r.at) : undefined,
      joinB: line.cls === 'vehicular' ? join(r.pts[r.pts.length - 1], r.at + lengthM(r.pts)) : undefined,
    }))
}

/**
 * A tram's bed, only where it has one of its own. In a street the rails lie in
 * the tarmac: a band of ballast there is a street that nobody can drive.
 */
export function outOfStreets(pieces: readonly Piece[]): Piece[] {
  if (!pieces.some((p) => p.line.tram)) return pieces.slice()
  const box = (pts: readonly Pt[]) => ({
    x0: Math.min(...pts.map((p) => p.x)), x1: Math.max(...pts.map((p) => p.x)), y0: Math.min(...pts.map((p) => p.y)), y1: Math.max(...pts.map((p) => p.y)),
  })
  const streets = pieces.filter((p) => p.line.kind === 'road' && p.line.cls === 'vehicular').map((p) => ({ ...p, box: box(p.pts) }))
  return pieces.flatMap((tram): Piece[] => {
    if (!tram.line.tram) return [tram]
    const b = box(tram.pts), near = streets.filter((s) => {
      const h = s.line.halfM
      return s.line.vertical.structure === tram.line.vertical.structure && s.box.x0 - h < b.x1 && s.box.x1 + h > b.x0 && s.box.y0 - h < b.y1 && s.box.y1 + h > b.y0
    })
    if (near.length === 0) return [tram]
    const inStreet = (p: Pt): boolean => near.some(({ pts, line }) => pts.some((q, i) => i > 0 && nearSegment(p, pts[i - 1], q) < line.halfM))
    return cutLine(tram.pts, (p) => !inStreet(p)).filter((r) => lengthM(r.pts) > 4).map((r) => ({ line: tram.line, pts: r.pts, at: tram.at + r.at }))
  })
}

export function lengthM(pts: readonly Pt[]): number {
  let s = 0
  for (let i = 1; i < pts.length; i++) s += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y)
  return s
}

// ── Polygons ──────────────────────────────────────────────────────────────────

const { Clipper, ClipperOffset, PolyTree, ClipType, PolyType, PolyFillType, JoinType, EndType } = ClipperLib
/** Clipper works on integers: a centimetre. */
const CM = 100
const int = (p: Pt): IntPoint => ({ X: Math.round(p.x * CM), Y: Math.round(p.y * CM) })

export interface Poly { outer: Pt[]; holes: Pt[][] }

/** Concave corners closer than this are rounded off: the kerb of a street corner. */
const KERB_RADIUS_M = 1.5
/** Chord error of a rounded corner, metres. */
const ARC_M = 0.2
/** Half width reached by a street that meets a district one of another width, metres from the join. */
const TAPER_M = 45
const TAPER_MIN_M = 0.2

/** A ribbon whose half width runs from `h0` to `h1`: one quad a stretch. */
function taperPaths(pts: readonly Pt[], h0: number, h1: number): Paths {
  const total = lengthM(pts), out: Paths = []
  let s = 0
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], len = Math.hypot(b.x - a.x, b.y - a.y)
    if (len < 1e-6) continue
    const nx = -(b.y - a.y) / len, ny = (b.x - a.x) / len
    const ha = h0 + ((h1 - h0) * s) / total, hb = h0 + ((h1 - h0) * (s + len)) / total
    out.push([
      { x: a.x - nx * ha, y: a.y - ny * ha }, { x: b.x - nx * hb, y: b.y - ny * hb },
      { x: b.x + nx * hb, y: b.y + ny * hb }, { x: a.x + nx * ha, y: a.y + ny * ha },
    ].map(int))
    // A disc at each bend, and at both ends: like the round caps of the other ribbons.
    for (const [c, h] of (i === 1 ? [[a, ha], [b, hb]] : [[b, hb]]) as Array<[Pt, number]>) {
      out.push(Array.from({ length: 16 }, (_, k) => int({ x: c.x + h * Math.cos((k * Math.PI) / 8), y: c.y + h * Math.sin((k * Math.PI) / 8) })))
    }
    s += len
  }
  for (const p of out) if (!Clipper.Orientation(p)) p.reverse()
  return out
}

/** Ribbons of a set of pieces, each its own width plus `extraM`: merged by width, `sets` of them. */
function ribbons(pieces: readonly Piece[], extraM: (l: StreetLine) => number, coarse: boolean): { paths: Paths; sets: number } {
  const byHalf = new Map<number, Paths>()
  const out: Paths = []
  let tapers = 0
  const add = (half: number, pts: readonly Pt[]): void => {
    const key = Math.round(half * CM)
    let list = byHalf.get(key)
    if (!list) byHalf.set(key, list = [])
    list.push(pts.map(int))
  }
  for (const p of pieces) {
    const extra = extraM(p.line), half = p.line.halfM
    let pts: Pt[] = p.pts
    const len = lengthM(pts)
    const joins: Array<['A' | 'B', number | undefined]> = [['A', p.joinA], ['B', p.joinB]]
    for (const [end, h] of joins) {
      if (h === undefined || Math.abs(h - half) < TAPER_MIN_M) continue
      const reach = Math.min(TAPER_M, p.joinA !== undefined && p.joinB !== undefined ? len / 2 : len)
      const from = end === 'A' ? pts : [...pts].reverse()
      const [head] = cutLine(from, (_q, _d, at) => at < reach)
      const [rest] = cutLine(from, (_q, _d, at) => at >= reach)
      if (head) { out.push(...taperPaths(head.pts, h + extra, half + extra)); tapers = 2 }
      pts = rest ? (end === 'A' ? rest.pts : [...rest.pts].reverse()) : []
      if (pts.length < 2) break
    }
    if (pts.length > 1) add(half + extra, pts)
  }
  for (const [half, paths] of byHalf) {
    const off = new ClipperOffset(2, (coarse ? 0.6 : ARC_M) * CM)
    off.AddPaths(paths, JoinType.jtRound, EndType.etOpenRound)
    const solution: Paths = []
    off.Execute(solution, half)
    for (const s of solution) out.push(s)
  }
  return { paths: out, sets: byHalf.size + tapers }
}

function combine(op: number, subject: Paths, clip: Paths): Paths {
  const c = new Clipper()
  c.AddPaths(subject, PolyType.ptSubject, true)
  c.AddPaths(clip, PolyType.ptClip, true)
  const out: Paths = []
  c.Execute(op, out, PolyFillType.pftNonZero, PolyFillType.pftNonZero)
  return out
}

/**
 * Pieces as one merged outline, `extraM` wider, with its inner corners rounded
 * to `radiusM`: laid out that much too wide, merged and brought back in.
 */
function outline(pieces: readonly Piece[], extraM: (l: StreetLine) => number, radiusM: number, coarse = false): Paths {
  const { paths, sets } = ribbons(pieces, (l) => extraM(l) + radiusM, coarse)
  // One width comes out merged already.
  const merged = sets < 2 ? paths : combine(ClipType.ctUnion, paths, [])
  if (merged.length === 0) return merged
  if (radiusM === 0) return merged
  const off = new ClipperOffset(2, ARC_M * CM)
  off.AddPaths(merged, JoinType.jtRound, EndType.etClosedPolygon)
  const out: Paths = []
  off.Execute(out, -radiusM * CM)
  return out
}

/** Cut to the cell and split into outlines with their holes. */
function toPolys(paths: Paths, square: Paths): Poly[] {
  if (paths.length === 0) return []
  const c = new Clipper()
  c.AddPaths(Clipper.CleanPolygons(paths, 0.02 * CM), PolyType.ptSubject, true)
  c.AddPaths(square, PolyType.ptClip, true)
  const tree = new PolyTree()
  c.Execute(ClipType.ctIntersection, tree, PolyFillType.pftNonZero, PolyFillType.pftNonZero)
  const back = (path: Path): Pt[] => path.map((q) => ({ x: q.X / CM, y: q.Y / CM }))
  // Outlines sit at the even levels of the tree, the holes of each right under it.
  const out: Poly[] = []
  const walk = (outer: PolyNode): void => {
    const holes = outer.Childs()
    if (Math.abs(Clipper.Area(outer.Contour())) > 0.5 * CM * CM) {
      out.push({ outer: back(outer.Contour()), holes: holes.map((h) => h.Contour()).filter((h) => h.length > 2).map(back) })
    }
    for (const h of holes) h.Childs().forEach(walk)
  }
  tree.Childs().forEach(walk)
  return out
}

/** One tone's surface; the list is in painting order. */
export interface StreetSurface { polys: Poly[]; tone: Tone; rough: number; /** A carriageway. */ road?: boolean }

export interface FlatStreets {
  surfaces: StreetSurface[]
  /** Line paint: thin quads, over every surface. */
  paint: Pt[][]
}

/** District units: CENTRE_LINE_M, LANE_LINE_M, LANE_DASH_M, LANE_GAP_M and CENTRE_LINE_MIN_WIDTH_M in osm-scene. */
const LINE_HALF_M = 0.17, LANE_HALF_M = 0.13, DASH_M = 3, GAP_M = 5, CENTRE_LINE_MIN_WIDTH_M = 6.5
export const PAINT_TONE: Tone = [0.80, 0.78, 0.68]

const boxPath = (b: Box): Path => {
  const p = [{ x: b.x0, y: b.y0 }, { x: b.x1, y: b.y0 }, { x: b.x1, y: b.y1 }, { x: b.x0, y: b.y1 }].map(int)
  return Clipper.Orientation(p) ? p : p.reverse()
}

/** Squares, paths, pavements, carriageways and rail, painted in that order. */
export function flatStreets(
  pieces: readonly Piece[], areas: ReadonlyArray<Poly & { tone: Tone; rough: number }>,
  square: Box, boxes: readonly Box[], detail: StreetDetail, nodes: ReadonlyArray<JunctionNode>,
): FlatStreets {
  const cut = [boxPath(square)]
  const coarse = detail === 'majors'
  const surfaces: StreetSurface[] = []
  const add = (polys: Poly[], tone: Tone, rough: number, road = false): void => { if (polys.length > 0) surfaces.push({ polys, tone, rough, road }) }
  if (!coarse) {
    const byTone = new Map<string, { tone: Tone; rough: number; paths: Paths }>()
    for (const a of areas) {
      const key = a.tone.join()
      let g = byTone.get(key)
      if (!g) byTone.set(key, g = { tone: a.tone, rough: a.rough, paths: [] })
      for (const [ring, hole] of [[a.outer, false], ...a.holes.map((h) => [h, true] as const)] as Array<[Pt[], boolean]>) {
        const p = ring.map(int)
        if (Clipper.Orientation(p) === hole) p.reverse()
        g.paths.push(p)
      }
    }
    // The district draws the part of a square inside its box.
    const district = boxes.map(boxPath)
    for (const g of byTone.values()) add(toPolys(combine(ClipType.ctDifference, g.paths, district), cut), g.tone, g.rough)
  }
  const groups = new Map<string, Piece[]>()
  for (const p of pieces) {
    // Tarmac is one surface whatever the class of street, as it is in the district.
    const key = p.line.tone === ASPHALT_TONE ? 'asphalt' : `${p.line.rank}|${p.line.tone.join()}`, list = groups.get(key)
    if (list) list.push(p); else groups.set(key, [p])
  }
  const lay = (walk: boolean): void => {
    for (const same of [...groups.values()].filter((g) => g[0].line.rank < RANK.service === walk).sort((x, y) => x[0].line.rank - y[0].line.rank)) {
      const l = same[0].line
      const shape = outline(same, () => 0, walk || coarse || l.kind === 'rail' ? 0 : KERB_RADIUS_M, coarse || walk)
      add(toPolys(shape, cut), l.tone, l.rough, !walk && l.kind === 'road')
    }
  }
  // Paths go under the pavement: a footway mapped along a street IS its pavement.
  lay(true)
  if (!coarse) add(toPolys(outline(pieces.filter((p) => p.line.paveM > 0), (l) => l.paveM, KERB_RADIUS_M * 2), cut), SIDEWALK_TONE, PAVED_ROUGH)
  lay(false)
  return { surfaces, paint: coarse ? [] : paintLines(pieces, nodes, square) }
}

/** How far from its kerb a district street may lay pavement: up to the walls (street-pavement). */
const DISTRICT_PAVEMENT_M = 14
/** ...and from the edge of a footway mapped as a street's pavement. */
const FOOTWAY_PAVEMENT_M = 6

/**
 * The carriageways again, where a district way comes by. The district lays its
 * pavement without knowing the streets it has no data for, and so across their
 * mouths. This part is drawn over it, as far as the district's own tarmac.
 */
export function overDistrict(surfaces: readonly StreetSurface[], owned: readonly OwnedWay[], square: Box): StreetSurface[] {
  const near = owned.filter((w) => {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
    for (const p of w.pts) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y) }
    const r = w.halfM + DISTRICT_PAVEMENT_M
    return x0 - r < square.x1 && x1 + r > square.x0 && y0 - r < square.y1 && y1 + r > square.y0
  })
  if (near.length === 0) return []
  const band = (ways: readonly OwnedWay[], extraM: (w: OwnedWay) => number): Paths => ways.flatMap((w) => {
    const off = new ClipperOffset(2, 0.6 * CM), out: Paths = []
    off.AddPaths([w.pts.map(int)], JoinType.jtRound, EndType.etOpenRound)
    off.Execute(out, (w.halfM + extraM(w)) * CM)
    return out
  })
  const reach = band(near.filter((w) => w.kind !== 'rail'), (w) => (w.kind === 'carriageway' ? DISTRICT_PAVEMENT_M : FOOTWAY_PAVEMENT_M))
  // Nor over its tarmac, which carries its paint, nor over its rails.
  const keep = band(near.filter((w) => w.kind !== 'path'), () => 0)
  const cut = [boxPath(square)]
  return surfaces.filter((s) => s.road).map((s) => {
    const tar = s.polys.flatMap((p) => [p.outer, ...p.holes]).map((r) => r.map(int))
    return { ...s, polys: toPolys(combine(ClipType.ctDifference, combine(ClipType.ctIntersection, tar, reach), keep), cut) }
  }).filter((s) => s.polys.length > 0)
}

/** A gap between twin decks smaller than this is their joint, not a hole. */
const JOINT_M2 = 25

/** The outline of a deck's ribbons, cut to the cell (city-decks). */
export function ribbonOutline(pieces: readonly Piece[], square: Box): Poly[] {
  return toPolys(outline(pieces, () => 0, KERB_RADIUS_M), [boxPath(square)])
    .map((p) => ({ ...p, holes: p.holes.filter((h) => Math.abs(ringArea2(h)) > 2 * JOINT_M2) }))
}

/** A mapped shape, cut to the cell and without what the district draws. */
export function cutShape(shape: Poly, square: Box, boxes: readonly Box[]): Poly[] {
  const rings = [shape.outer, ...shape.holes].map((r, i) => { const p = r.map(int); return Clipper.Orientation(p) === (i === 0) ? p : p.reverse() })
  return toPolys(combine(ClipType.ctDifference, rings, boxes.map(boxPath)), [boxPath(square)])
}

// ── Paint ─────────────────────────────────────────────────────────────────────

/** Where three or more carriageway arms meet: no line is painted across it. */
export interface JunctionNode { x: number; y: number; radiusM: number }

export function junctionNodes(lines: ReadonlyArray<{ line: StreetLine; pts: Pt[] }>): JunctionNode[] {
  const at = new Map<string, { p: Pt; arms: number; half: number }>()
  for (const { line, pts } of lines) {
    if (line.kind !== 'road' || line.cls !== 'vehicular') continue
    pts.forEach((p, i) => {
      const key = `${line.pts[i].x},${line.pts[i].y}`
      const n = at.get(key) ?? { p, arms: 0, half: 0 }
      n.arms += i === 0 || i === pts.length - 1 ? 1 : 2
      n.half = Math.max(n.half, line.halfM)
      at.set(key, n)
    })
  }
  return [...at.values()].filter((n) => n.arms >= 3).map((n) => ({ ...n.p, radiusM: n.half + 2 }))
}

/** Lane lines a one-way carriageway of this width would carry, as offsets from its axis. */
function laneOffsets(halfM: number): number[] {
  const n = Math.round((2 * halfM - 0.6) / 3.2)
  return Array.from({ length: Math.max(0, n - 1) }, (_, i) => -halfM + (2 * halfM * (i + 1)) / n)
}

function strip(a: Pt, b: Pt, half: number, off: number): Pt[] {
  const l = Math.hypot(b.x - a.x, b.y - a.y) || 1
  const nx = -(b.y - a.y) / l, ny = (b.x - a.x) / l
  return [
    { x: a.x + nx * (off - half), y: a.y + ny * (off - half) }, { x: b.x + nx * (off - half), y: b.y + ny * (off - half) },
    { x: b.x + nx * (off + half), y: b.y + ny * (off + half) }, { x: a.x + nx * (off + half), y: a.y + ny * (off + half) },
  ]
}

export function paintLines(pieces: readonly Piece[], nodes: readonly JunctionNode[], square: Box): Pt[][] {
  const out: Pt[][] = []
  const inside = (p: Pt): boolean => p.x >= square.x0 && p.x < square.x1 && p.y >= square.y0 && p.y < square.y1
  for (const { line, pts, at: from } of pieces) {
    if (line.kind !== 'road' || line.cls !== 'vehicular') continue
    const lanes = line.oneway && line.rank >= RANK.tertiary ? laneOffsets(line.halfM) : []
    const centre = !line.oneway && 2 * line.halfM >= CENTRE_LINE_MIN_WIDTH_M
    if (!centre && lanes.length === 0) continue
    const near = nodes.filter((n) => n.x > square.x0 - 60 && n.x < square.x1 + 60 && n.y > square.y0 - 60 && n.y < square.y1 + 60)
    for (const run of cutLine(pts, (p) => inside(p) && !near.some((n) => Math.hypot(n.x - p.x, n.y - p.y) < n.radiusM))) {
      if (centre) for (let i = 1; i < run.pts.length; i++) out.push(strip(run.pts[i - 1], run.pts[i], LINE_HALF_M, 0))
      if (lanes.length === 0) continue
      // Phase from the line's own start, so a dash cut by a cell border goes on in the next.
      for (const dash of cutLine(run.pts, (_p, _d, at) => (from + run.at + at) % (DASH_M + GAP_M) < DASH_M, 1)) {
        for (let i = 1; i < dash.pts.length; i++) for (const off of lanes) out.push(strip(dash.pts[i - 1], dash.pts[i], LANE_HALF_M, off))
      }
    }
  }
  return out
}

/** Open Douglas–Peucker, for the far level. */
export function simplifyLine(pts: readonly Pt[], tol: number): Pt[] {
  if (pts.length < 3) return pts.slice()
  const keep = new Uint8Array(pts.length)
  keep[0] = keep[pts.length - 1] = 1
  const stack: Array<[number, number]> = [[0, pts.length - 1]]
  while (stack.length > 0) {
    const [a, b] = stack.pop()!
    let worst = tol, at = -1
    for (let i = a + 1; i < b; i++) { const d = nearSegment(pts[i], pts[a], pts[b]); if (d > worst) { worst = d; at = i } }
    if (at > 0) { keep[at] = 1; stack.push([a, at], [at, b]) }
  }
  return pts.filter((_, i) => keep[i])
}
