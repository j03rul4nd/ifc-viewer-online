// ─── city-wall-plan ───────────────────────────────────────────────────────────
// How a town wall is built, from its footprint: how high its walk is, which of its faces
// looks out, where its towers stand out of it, where it was pulled down or arched over for a
// street, and how what is left of a ruin runs up and down.
//
// The outline is data. The height is data where it is tagged; the rest (breastwork, merlons,
// plinth, how much a tower stands above the walk) is the habit of who built it: an ESTIMATE.
//
// PURE: metres in a local plane, metres of elevation.

import ClipperLib, { type Path, type Paths, type PolyNode } from 'clipper-lib'
import { variate } from './feature-variation'
import type { RampartMaterial, RampartPart, RampartSchool } from './city-wall-tags'

const { Clipper, ClipperOffset, ClipType, EndType, JoinType, PolyFillType, PolyTree, PolyType } = ClipperLib
const MM = 1000

export interface P { x: number; y: number }

export interface School {
  /** Of the whole wall, merlons included, where nobody mapped it, metres. */
  heightM: number
  /** Breastwork before the walk, and the merlon on it. */
  breastM: number; merlonM: number; merlonWideM: number; gapM: number; breastThickM: number
  /** A tower stands this many times as high as its curtain. */
  tower: number
  /** The wider foot. */
  plinthM: number; plinthOutM: number
  /** A course that stands out under the walk. */
  cordon: boolean
  /** Merlon: with a cap, as a leaf, plain, or stepped. */
  merlon: 'cap' | 'leaf' | 'plain' | 'step'
  /** Inner towers under a pointed roof. */
  roofed: boolean
}

export const SCHOOLS: Readonly<Record<RampartSchool, School>> = {
  lanna: { heightM: 5, breastM: 0.6, merlonM: 0.95, merlonWideM: 0.85, gapM: 0.28, breastThickM: 0.55, tower: 1.15, plinthM: 0.55, plinthOutM: 0.3, cordon: true, merlon: 'leaf', roofed: false },
  china: { heightM: 12, breastM: 0.75, merlonM: 1.0, merlonWideM: 1.7, gapM: 0.55, breastThickM: 0.5, tower: 1, plinthM: 1.2, plinthOutM: 0.35, cordon: true, merlon: 'plain', roofed: false },
  castile: { heightM: 9, breastM: 1.0, merlonM: 0.95, merlonWideM: 0.95, gapM: 0.75, breastThickM: 0.6, tower: 1.3, plinthM: 0.7, plinthOutM: 0.16, cordon: false, merlon: 'cap', roofed: false },
  languedoc: { heightM: 8.5, breastM: 1.0, merlonM: 1.05, merlonWideM: 1.6, gapM: 0.75, breastThickM: 0.5, tower: 1.4, plinthM: 1.3, plinthOutM: 0.4, cordon: false, merlon: 'plain', roofed: true },
  maghreb: { heightM: 7, breastM: 0.8, merlonM: 0.8, merlonWideM: 0.75, gapM: 0.5, breastThickM: 0.45, tower: 1.2, plinthM: 0.4, plinthOutM: 0.08, cordon: false, merlon: 'step', roofed: false },
  europe: { heightM: 7, breastM: 0.95, merlonM: 0.9, merlonWideM: 1.1, gapM: 0.7, breastThickM: 0.5, tower: 1.35, plinthM: 0.8, plinthOutM: 0.22, cordon: true, merlon: 'plain', roofed: false },
}

export interface WallWay { a: P; b: P; widthM: number; heightM: number; open: boolean }
export interface WallPiece {
  id: string
  part: RampartPart
  school: RampartSchool
  material: RampartMaterial
  /** Counter-clockwise, not closed. */
  ring: P[]
  heightM?: number
  ruined?: boolean
  /** No battlements: what is left of a wall. */
  plain?: boolean
  /** One end of the gap a gate stands in. */
  leaves?: boolean
  ways: WallWay[]
}

/** A point of a drawn outline. */
export interface Edge extends P {
  /** Out of the masonry, unit. For the side that starts here and, smoothed, for the point. */
  nx: number; ny: number; sx: number; sy: number
  /** Metres along the outline. */
  s: number
  /** The wall behind this point is this thick. */
  thickM: number
  /** What the side that starts here is. */
  face: 'out' | 'in' | 'cut' | 'tower'
  /** Ground at the foot, and the walk's level, metres of elevation. */
  footM: number; walkM: number
}

export interface WallSolid {
  id: string
  part: RampartPart
  school: RampartSchool
  material: RampartMaterial
  ruined: boolean
  plain?: boolean
  estimated: boolean
  /** The whole height, as told to the user. */
  heightM: number
  outer: Edge[]
  holes: Edge[][]
  /** Flat top, all round merlons, a roof on it. */
  roof?: { at: P; radiusM: number; riseM: number }
}

export interface Arch {
  id: string; school: RampartSchool; material: RampartMaterial
  /** Across the way, one row of points a column: where it comes out in front and behind. */
  columns: Array<{ front: P; back: P; rise: number }>
  /** Along the way, unit, from front to back. */
  dir: P
  groundM: number; walkM: number
  /** Which end looks out of town: -1 the front, 1 the back, 0 neither. */
  out: -1 | 0 | 1
  widthM: number; springM: number
}

export interface WallPlan { solids: WallSolid[]; arches: Arch[]; doors: Array<{ a: P; b: P; material: RampartMaterial }> }

const area2 = (r: ReadonlyArray<P>): number => { let a = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += r[j].x * r[i].y - r[i].x * r[j].y; return a }
export const inRing = (p: P, r: ReadonlyArray<P>): boolean => {
  let hit = false
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i].y > p.y) !== (r[j].y > p.y) && p.x < ((r[j].x - r[i].x) * (p.y - r[i].y)) / (r[j].y - r[i].y) + r[i].x) hit = !hit
  return hit
}
const toPath = (r: ReadonlyArray<P>): Path => r.map((p) => ({ X: Math.round(p.x * MM), Y: Math.round(p.y * MM) }))
const fromPath = (p: Path): P[] => p.map((q) => ({ x: q.X / MM, y: q.Y / MM }))
const unit = (a: P, b: P): P => { const l = Math.hypot(b.x - a.x, b.y - a.y) || 1; return { x: (b.x - a.x) / l, y: (b.y - a.y) / l } }

/** Mean width of an outline, metres. */
export function meanThickM(r: ReadonlyArray<P>): number {
  let round = 0
  for (let i = 0; i < r.length; i++) { const b = r[(i + 1) % r.length]; round += Math.hypot(b.x - r[i].x, b.y - r[i].y) }
  return round ? Math.abs(area2(r)) / round : 0
}

/** A minus B as rings with their holes. */
function minus(a: ReadonlyArray<P>, b: ReadonlyArray<ReadonlyArray<P>>): Array<{ outer: P[]; holes: P[][] }> {
  const c = new Clipper(), tree = new PolyTree()
  c.AddPaths([toPath(a)], PolyType.ptSubject, true)
  if (b.length) c.AddPaths(b.map((r) => { const p = toPath(r); return Clipper.Orientation(p) ? p : p.reverse() }), PolyType.ptClip, true)
  c.Execute(ClipType.ctDifference, tree, PolyFillType.pftNonZero, PolyFillType.pftNonZero)
  const out: Array<{ outer: P[]; holes: P[][] }> = []
  const walk = (n: PolyNode): void => {
    for (const k of n.Childs()) {
      if (!k.IsHole()) {
        const outer = fromPath(k.Contour())
        if (area2(outer) < 0) outer.reverse()
        // Not a sliver left between a street and a corner.
        if (outer.length > 2 && area2(outer) / 2 > 0.6) out.push({ outer, holes: k.Childs().filter((h) => h.IsHole()).map((h) => { const r = fromPath(h.Contour()); return area2(r) > 0 ? r.reverse() : r }) })
      }
      walk(k)
    }
  }
  walk(tree)
  return out
}

/**
 * The places these pieces enclose: pieces near each other are one circuit, its gates and what
 * was pulled down included, and what is inside it is the town.
 */
export function circuits(pieces: ReadonlyArray<WallPiece>, reachM = 15): Array<{ ring: P[]; wide: P[]; mid: P; encloses: boolean }> {
  const grow = (paths: Paths, by: number): Paths => { const o = new ClipperOffset(2), r: Paths = []; o.AddPaths(paths, JoinType.jtSquare, EndType.etClosedPolygon); o.Execute(r, by * MM); return r }
  if (!pieces.length) return []
  const c = new Clipper(), all: Paths = []
  c.AddPaths(grow(pieces.map((p) => toPath(p.ring)), reachM), PolyType.ptSubject, true)
  c.Execute(ClipType.ctUnion, all, PolyFillType.pftNonZero, PolyFillType.pftNonZero)
  const own = pieces.map((p) => ({ at: p.ring[0], area: Math.abs(area2(p.ring)) / 2 }))
  return all.filter((p) => Clipper.Area(p) > 0).flatMap((p) => grow([p], -reachM)).map((p) => {
    const ring = fromPath(p)
    let masonry = 0
    for (const o of own) if (inRing(o.at, ring)) masonry += o.area
    let x = 0, y = 0, a = 0
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const k = ring[j].x * ring[i].y - ring[i].x * ring[j].y; a += k; x += (ring[j].x + ring[i].x) * k; y += (ring[j].y + ring[i].y) * k }
    return { ring, wide: grown(ring, 1), mid: { x: x / (3 * a || 1), y: y / (3 * a || 1) }, encloses: Math.abs(area2(ring)) / 2 > Math.max(400, masonry * 3.5) }
  }).filter((r) => r.ring.length > 2)
}

export interface PlanInput {
  pieces: ReadonlyArray<WallPiece>
  groundM: (x: number, y: number) => number
  /** Water beside a wall is the moat before it. */
  wet?: (x: number, y: number) => boolean
  excluded?: (p: P) => boolean
}

const STEP_M = 3

export function* planWalls(input: PlanInput): Generator<undefined, WallPlan, void> {
  const { pieces, groundM } = input
  const solids: WallSolid[] = [], arches: Arch[] = [], doors: WallPlan['doors'] = []
  if (!pieces.length) return { solids, arches, doors }
  const rings = circuits(pieces)
  yield
  let cx = 0, cy = 0, n = 0
  for (const p of pieces) for (const q of p.ring) { cx += q.x; cy += q.y; n++ }
  cx /= n; cy /= n

  for (const piece of pieces) {
    yield
    const S = SCHOOLS[piece.school], thick = meanThickM(piece.ring), at0 = piece.ring[0]
    if (input.excluded && piece.ring.length < 60 && piece.ring.some(input.excluded)) continue
    const mine = rings.find((r) => r.encloses && inRing(at0, r.wide))
    // The inner of two circuits is the higher one: that is what it is for.
    const [inner, before] = mine && pieces.length > 8 ? rank(piece, pieces, mine.mid) : [false, false]
    const usual = S.heightM * (inner ? 1.2 : before ? 0.8 : 1)
    const curtain = Math.min(usual, 3.4 * thick + 1.5)
    const tall = piece.part === 'curtain' ? curtain : usual * S.tower * (piece.part === 'gate' ? 1.12 : 1)
    const ruined = piece.ruined === true, total = piece.heightM ?? (ruined ? curtain * 0.7 : tall)
    const crown = ruined || piece.plain ? 0 : S.breastM + S.merlonM, walk = Math.max(1.2, total - crown)

    // What looks out of town: away from what the circuit encloses, else to the moat, else away from the middle of it all.
    const looksOut = (x: number, y: number, nx: number, ny: number, w: number): boolean => {
      if (mine) return !inRing({ x: x + nx * 9, y: y + ny * 9 }, mine.ring) || nx * (x - mine.mid.x) + ny * (y - mine.mid.y) > 0.3 * Math.hypot(x - mine.mid.x, y - mine.mid.y)
      if (input.wet) for (const d of [8, 16, 26, 38]) {
        const front = input.wet(x + nx * d, y + ny * d), behind = input.wet(x - nx * (w + d), y - ny * (w + d))
        if (front !== behind) return front
      }
      return nx * (x - cx) + ny * (y - cy) >= 0
    }

    // ── The streets through it ──
    const corridors: P[][] = []
    for (const w of piece.ways) {
      const d = unit(w.a, w.b), long = Math.hypot(w.b.x - w.a.x, w.b.y - w.a.y), half = (w.open ? w.widthM + 1.6 : w.widthM) / 2
      // No arch where the wall is hardly higher than a man: a gap.
      const open = w.open || ruined || walk < w.heightM + 0.5
      const quad = [[-1.2, -half], [long + 1.2, -half], [long + 1.2, half], [-1.2, half]].map(([s, t]) => ({ x: w.a.x + d.x * s - d.y * t, y: w.a.y + d.y * s + d.x * t }))
      corridors.push(quad)
      if (open) continue
      // What stands over the way, column by column across it.
      const N = 12, columns: Arch['columns'] = [], spring = Math.max(1.3, w.heightM - half)
      const mid = { x: (w.a.x + w.b.x) / 2, y: (w.a.y + w.b.y) / 2 }
      for (let k = 0; k <= N; k++) {
        const t = -half + (2 * half * k) / N, o = { x: mid.x - d.y * t, y: mid.y + d.x * t }
        // Out both ways to the faces: the crossings nearest to the middle of the wall.
        let f = -Infinity, b = Infinity
        for (let j = 0; j < piece.ring.length; j++) {
          const p = piece.ring[j], q = piece.ring[(j + 1) % piece.ring.length], ex = q.x - p.x, ey = q.y - p.y, den = d.x * ey - d.y * ex
          if (Math.abs(den) < 1e-9) continue
          const s = ((p.x - o.x) * ey - (p.y - o.y) * ex) / den, u = ((p.x - o.x) * d.y - (p.y - o.y) * d.x) / den
          if (u < 0 || u > 1) continue
          if (s <= 0 && s > f) f = s
          if (s >= 0 && s < b) b = s
        }
        if (f < -long * 0.5 - 6 || b > long * 0.5 + 6) { f = -long / 2; b = long / 2 }
        const c = Math.min(1, Math.abs(t) / half), pointed = piece.school === 'languedoc' || piece.school === 'maghreb'
        const rise = pointed ? half * 1.15 * Math.pow(1 - Math.pow(c, 1.7), 0.62) : half * Math.sqrt(Math.max(0, 1 - c * c))
        columns.push({ front: { x: o.x + d.x * f, y: o.y + d.y * f }, back: { x: o.x + d.x * b, y: o.y + d.y * b }, rise: spring + rise })
      }
      const g = groundM(mid.x, mid.y), a = looksOut(w.a.x, w.a.y, -d.x, -d.y, long), z = looksOut(w.b.x, w.b.y, d.x, d.y, long)
      arches.push({ id: piece.id, school: piece.school, material: piece.material, columns, dir: d, groundM: g, walkM: level(groundM, mid, d) + walk, out: a === z ? 0 : a ? -1 : 1, widthM: half * 2, springM: spring })
    }
    const bodies = corridors.length ? minus(piece.ring, corridors) : [{ outer: [...piece.ring], holes: [] as P[][] }]
    for (const body of bodies) {
      const flat = piece.part !== 'curtain'
      // A tower's top is level, whatever the ground under it does.
      let deck: number | null = null
      if (flat) { const g = body.outer.map((p) => groundM(p.x, p.y)); deck = Math.max(g.reduce((s, v) => s + v, 0) / g.length + walk, Math.max(...g) + 2.6) }
      const cut = (p: P, q: P): boolean => { const m = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }; return piece.ways.some((w, i) => { const c = corridors[i], d = unit(w.a, w.b), e = unit(p, q); return Math.abs(e.x * d.x + e.y * d.y) > 0.999 && [[c[0], c[1]], [c[2], c[3]]].some(([a, b]) => { const l = Math.hypot(b.x - a.x, b.y - a.y) || 1; return Math.abs(((m.x - a.x) * (b.y - a.y) - (m.y - a.y) * (b.x - a.x)) / l) < 0.05 }) }) }
      const all = [body.outer, ...body.holes]
      const lines = all.map((r) => outline(r, all, ruined ? 0.8 : STEP_M))
      yield
      const usualThick = lines[0].map((e) => e.thickM).sort((a, b) => a - b)[Math.floor(lines[0].length * 0.3)] ?? thick
      for (const line of lines) {
        line.forEach((e, i) => {
          const q = line[(i + 1) % line.length], m = { x: (e.x + q.x) / 2, y: (e.y + q.y) / 2 }
          e.face = corridors.length && cut(e, q) ? 'cut' : flat || looksOut(m.x, m.y, e.nx, e.ny, Math.min(e.thickM, 14)) ? 'out' : 'in'
          const g = groundM(e.x, e.y), g1 = groundM(e.x + e.sx * 0.9, e.y + e.sy * 0.9)
          e.footM = Math.min(g, Number.isFinite(g1) ? g1 : g)
          const w = Math.min(e.thickM, 12) / 2
          e.walkM = deck ?? level(groundM, { x: e.x - e.sx * w, y: e.y - e.sy * w }, { x: -e.sy, y: e.sx }) + walk
        })
        if (deck === null) even(line, 2)
        if (ruined) line.forEach((e) => {
          // What is left of it, broken off in steps: by the place itself, so that both faces of a stretch agree.
          const k = 0.5 + 0.28 * Math.sin(e.x * 0.17 + e.y * 0.11) + 0.22 * Math.sin(e.x * 0.47 - e.y * 0.41 + 1.3), low = e.walkM - walk
          const bite = variate(`${piece.id}:${Math.round(e.x / 1.7)}:${Math.round(e.y / 1.7)}`, 3)
          e.walkM = low + walk * Math.round((0.5 + 0.42 * k + (bite > 0.72 ? -0.16 : 0.05 * bite)) * 12) / 12
        })
      }
      if (lines[0].some((e) => !Number.isFinite(e.walkM) || !Number.isFinite(e.footM))) continue
      const roof = !ruined && S.roofed && inner && piece.part === 'tower' ? roofOf(body.outer) : undefined
      const solid: WallSolid = { id: piece.id, part: piece.part, school: piece.school, material: piece.material, ruined, ...(piece.plain ? { plain: true } : {}), estimated: piece.heightM === undefined, heightM: total, outer: lines[0], holes: lines.slice(1), ...(roof ? { roof } : {}) }
      solids.push(solid)
      // ── Towers drawn as part of the outline ──
      if (piece.part === 'curtain' && !ruined && lines[0].length > 24) {
        for (const t of bulges(lines[0], usualThick)) solids.push(towerOf(solid, t, S, usualThick))
      }
    }
  }
  for (const [a, b] of gapEnds(pieces)) doors.push({ a, b, material: pieces[0].material })
  return { solids, arches, doors }
}

/** Of a double wall: whether another stretch stands before this one, and whether one stands behind it. */
function rank(piece: WallPiece, all: ReadonlyArray<WallPiece>, mid: P): [boolean, boolean] {
  let x = 0, y = 0
  for (const p of piece.ring) { x += p.x / piece.ring.length; y += p.y / piece.ring.length }
  const d = unit(mid, { x, y }), hits = (s: number): boolean => all.some((o) => {
    if (o === piece || o.part === 'gate') return false
    for (let i = 0; i < o.ring.length; i++) {
      const p = o.ring[i], q = o.ring[(i + 1) % o.ring.length], ex = q.x - p.x, ey = q.y - p.y, den = d.x * ey - d.y * ex
      if (Math.abs(den) < 1e-9) continue
      const t = (((p.x - x) * ey - (p.y - y) * ex) / den) * s, u = ((p.x - x) * d.y - (p.y - y) * d.x) / den
      if (t > 7 && t < 42 && u >= 0 && u <= 1) return true
    }
    return false
  })
  return [hits(1), hits(-1)]
}

const grown = (r: ReadonlyArray<P>, by: number): P[] => {
  const o = new ClipperOffset(2), out: Paths = []
  o.AddPaths([toPath(r)], JoinType.jtMiter, EndType.etClosedPolygon); o.Execute(out, by * MM)
  return out.length ? fromPath(out[0]) : [...r]
}

/** Ground under a wall as it was levelled for it: the bumps of a raster are not in its walk. */
function level(groundM: (x: number, y: number) => number, p: P, along: P): number {
  let s = 0, n = 0
  for (const [d, w] of [[0, 2], [-5, 1.5], [5, 1.5], [-11, 1], [11, 1]] as const) { const g = groundM(p.x + along.x * d, p.y + along.y * d); if (Number.isFinite(g)) { s += g * w; n += w } }
  return n ? s / n : groundM(p.x, p.y)
}

function even(line: Edge[], half: number): void {
  const v = line.map((e) => e.walkM), n = line.length
  line.forEach((e, i) => { let s = 0, k = 0; for (let j = -half; j <= half; j++) { const q = (i + j + n) % n; if (Math.hypot(line[q].x - e.x, line[q].y - e.y) < 12) { s += v[q]; k++ } } e.walkM = s / k })
}

/** An outline with points no further apart than `step`, normals out of the masonry and the thickness behind each. */
export function outline(ring: ReadonlyArray<P>, all: ReadonlyArray<ReadonlyArray<P>>, step: number): Edge[] {
  const r = ring.filter((p, i) => { const q = ring[(i + ring.length - 1) % ring.length]; return Math.hypot(p.x - q.x, p.y - q.y) > 0.05 }), n = r.length
  // Out is to the right of a ring that runs counter-clockwise, and of a hole that runs clockwise.
  const nor = r.map((p, i) => { const u = unit(p, r[(i + 1) % n]); return { x: u.y, y: -u.x } })
  const out: Edge[] = []
  let s = 0
  for (let i = 0; i < n; i++) {
    const a = r[i], b = r[(i + 1) % n], l = Math.hypot(b.x - a.x, b.y - a.y), k = Math.max(1, Math.ceil(l / step)), m = nor[i], was = nor[(i + n - 1) % n]
    const turn = was.x * m.x + was.y * m.y, mx = was.x + m.x, my = was.y + m.y, ml = Math.hypot(mx, my) || 1
    for (let j = 0; j < k; j++) {
      const f = j / k, soft = j === 0 && turn > -0.6
      out.push({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, nx: m.x, ny: m.y, sx: soft ? mx / ml : m.x, sy: soft ? my / ml : m.y, s: s + l * f, thickM: 0, face: 'out', footM: 0, walkM: 0 })
    }
    s += l
  }
  for (let i = 0; i < out.length; i++) {
    const e = out[i], q = out[(i + 1) % out.length], x = (e.x + q.x) / 2 - e.nx * 0.02, y = (e.y + q.y) / 2 - e.ny * 0.02
    let best = 60
    for (const h of all) for (let j = 0, k = h.length - 1; j < h.length; k = j++) {
      const p = h[k], ex = h[j].x - p.x, ey = h[j].y - p.y, den = -e.nx * ey + e.ny * ex
      if (Math.abs(den) < 1e-9) continue
      const t = ((p.x - x) * ey - (p.y - y) * ex) / den, u = ((p.x - x) * -e.ny - (p.y - y) * -e.nx) / den
      if (t > 0.02 && t < best && u >= 0 && u <= 1) best = t
    }
    e.thickM = best
  }
  return out
}

/** Runs of an outline where the wall is much thicker than usual: its towers. First and last point. */
export function bulges(line: ReadonlyArray<Edge>, usual: number): Array<{ from: number; to: number }> {
  const n = line.length, thick = line.map((e) => e.face === 'out' && e.thickM > usual * 1.45 + 0.4), out: Array<{ from: number; to: number }> = []
  const start = thick.indexOf(false)
  if (start < 0) return out
  let from = -1, last = -1
  const close = (): void => {
    if (from < 0) return
    const a = line[from % n], b = line[(last + 1) % n], long = ((b.s - a.s) + (b.s < a.s ? line[n - 1].s : 0)), chord = Math.hypot(a.x - b.x, a.y - b.y)
    // It goes out and comes back: a corner of the wall is thick too, and does not.
    if (long > 5 && long < 60 && chord > 1.5 && chord < 22 && long > chord * 1.35) out.push({ from: from % n, to: (last + 1) % n })
    from = -1
  }
  for (let k = 0; k < n; k++) {
    const i = start + k
    if (thick[i % n]) { if (from < 0) from = i; last = i } else if (from >= 0 && i - last > 2) close()
  }
  close()
  return out
}

/** The largest piece of `a` inside `b`, counter-clockwise; `a` itself where there is none. */
function clipped(a: P[], b: ReadonlyArray<P>): P[] {
  const c = new Clipper(), out: Paths = []
  c.AddPath(toPath(a), PolyType.ptSubject, true); c.AddPath(toPath(b), PolyType.ptClip, true)
  c.Execute(ClipType.ctIntersection, out, PolyFillType.pftNonZero, PolyFillType.pftNonZero)
  const most = out.map(fromPath).sort((p, q) => Math.abs(area2(q)) - Math.abs(area2(p)))[0]
  if (!most || Math.abs(area2(most)) < Math.abs(area2(a)) * 0.4) return a
  return area2(most) < 0 ? most.reverse() : most
}

function towerOf(of: WallSolid, t: { from: number; to: number }, S: School, usual: number): WallSolid {
  const line = of.outer, n = line.length, run: Edge[] = []
  for (let i = t.from; ; i = (i + 1) % n) { run.push(line[i]); if (i === t.to) break }
  const a = run[0], b = run[run.length - 1], before = line[(t.from + n - 2) % n], after = line[(t.to + 1) % n]
  const back = Math.min(8, before.thickM, after.thickM, usual * 1.2)
  // Closed over the walk to the inner face of the curtain.
  // Square to its own opening: the sides next to it may already belong to the next tower or a gate.
  const c = unit(a, b), i = { x: -c.y, y: c.x }
  const ring: P[] = [...run.map((e) => ({ x: e.x, y: e.y })), { x: b.x + i.x * back, y: b.y + i.y * back }, { x: a.x + i.x * back, y: a.y + i.y * back }]
  // On a corner of the town its back would hang in the air: only what has masonry under it.
  const top0 = clipped(ring, grown(line, 0.01))
  const crown = S.breastM + S.merlonM, base = run.reduce((s, e) => s + e.walkM, 0) / run.length
  const walk = base + (of.heightM - crown) * (S.tower - 1)
  const top = outline(top0, [top0], STEP_M)
  for (const e of top) { e.walkM = Math.max(walk, base + 1.2); e.face = 'out'; const f = run.find((r) => Math.hypot(r.x - e.x, r.y - e.y) < 0.02); e.footM = f ? f.footM : base - 0.3 }
  for (let i = t.from; i !== t.to; i = (i + 1) % n) line[i].face = 'tower'
  return { ...of, part: 'tower', outer: top, holes: [], heightM: of.heightM * S.tower, estimated: true, roof: undefined }
}

/** A round enough tower, not a barbican: where its roof stands. */
function roofOf(ring: ReadonlyArray<P>): WallSolid['roof'] {
  let x = 0, y = 0
  const a = area2(ring)
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const k = ring[j].x * ring[i].y - ring[i].x * ring[j].y; x += (ring[j].x + ring[i].x) * k; y += (ring[j].y + ring[i].y) * k }
  const at = { x: x / (3 * a), y: y / (3 * a) }, far = Math.max(...ring.map((p) => Math.hypot(p.x - at.x, p.y - at.y)))
  if (Math.abs(a) / 2 < 0.5 * Math.PI * far * far || far < 2.4 || far > 11) return undefined
  return { at, radiusM: far, riseM: far * 1.45 }
}

/** The two ends a gate in a gap stands between: facing sides of two stretches, near each other. */
function gapEnds(pieces: ReadonlyArray<WallPiece>): Array<[P, P]> {
  const out: Array<[P, P]> = [], mine = pieces.filter((p) => p.leaves && p.part === 'curtain' && p.school === 'lanna')
  for (let i = 0; i < mine.length; i++) for (let j = i + 1; j < mine.length; j++) {
    let best = 9, pair: [P, P] | null = null
    const mids = (r: ReadonlyArray<P>): P[] => r.map((p, k) => { const q = r[(k + 1) % r.length]; return { p, q, m: { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }, l: Math.hypot(q.x - p.x, q.y - p.y) } }).filter((v) => v.l > 2 && v.l < 9).map((v) => v.m)
    for (const a of mids(mine[i].ring)) for (const b of mids(mine[j].ring)) { const d = Math.hypot(a.x - b.x, a.y - b.y); if (d < best && d > 2) { best = d; pair = [a, b] } }
    if (pair) out.push(pair)
  }
  return out
}
