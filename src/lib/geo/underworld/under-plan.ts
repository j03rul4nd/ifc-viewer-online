// ─── under-plan ───────────────────────────────────────────────────────────────
// WHAT IS UNDER THE STREET, AS ONE CALM PICTURE.
//
// The x-ray view fades the map and lays everything it knows over it: thirty
// colours, no order, nothing to hold on to. This is the other way round. The
// city is gone, but for a sheet of glass at the street with its outlines, and
// what is below is drawn in the order somebody reads it:
//
//   1  trains and platforms   solid, lit
//   2  passages, stairs, exits   thin glass, their edges as lines
//   3  tunnels   a tube of glass in the colour the map gives the line
//   4  the rest   road tunnels, the city above: barely there
//
// Tunnels are made from the very tracks the trains run on (train-scene), so a
// train is always inside its tube. Nothing here is a survey: OSM has no depths,
// and every level carries whether its depth was deduced or is a typical one.
//
// PURE geometry in local metres, z up. Materials: under-mesh. Camera: under-view.

import ClipperLib, { type Paths } from 'clipper-lib'
import * as THREE from 'three'
import type { SolvedPart, StationModel } from '../station-levels'
import type { P3, Track } from '../../trains/rail-tracks'
import type { Steps } from '../steps'

type V = { x: number; y: number }
type T3 = [number, number, number]

const tone = (hex: number): T3 => new THREE.Color(hex).toArray() as T3
const TONE = {
  platform: tone(0xf0e4cc), platformSide: tone(0x8d8576), edge: tone(0xf2c53d), lamp: tone(0xfff3d6),
  bed: tone(0x2b323c), rail: tone(0xaab4c0), floor: tone(0x86a9c4), floorLine: tone(0x9cc3de),
  stair: tone(0xb9cbd8), moving: tone(0x93a9bd), lift: tone(0x8fd0ea), exit: tone(0xd8f5e4), exitLine: tone(0x9fe8c0),
  street: tone(0x7f9ab5), building: tone(0x6f8bab), road: tone(0xb98a3c), plain: tone(0x7f93aa), column: tone(0x6d7682),
}

/** What the solid shader draws on a face. */
export const KIND = { plain: 0, platform: 1, bed: 2, lamp: 3 } as const

/** Line index of what belongs to the city above: no choice of a line dims it. */
export const CITY = -2

/** Inside of the tube, middle of it over the rails, and how much of its foot is open. */
export const TUBE_R = 2.75, TUBE_UP = 1.75
const TUBE_SIDES = 14, TUBE_OPEN = 0.62
/** Room over a platform, and from the bed to the platform. */
export const ROOM_M = 4.3, PLATFORM_OVER_RAIL_M = 1
const PASSAGE_WALL_M = 1.3
/** A passage this wide is one people walk along, not a way to a stair; and its lamps, metres apart. */
const MAIN_PASSAGE_M = 4.5, LAMP_STEP_M = 6
/** How high the city above stands on its sheet: the feet of the buildings, no more. */
const CITY_FEET_M = 6
/** Loops round a station every ten metres down: depth told without a number. */
const RING_M = 28
/** A platform this far from a station's name still answers to it. */
const NAME_REACH_M = 330
const LEVEL_REACH_M = 170
const WIDTH = { corridor: 3.6, stairs: 2.6, escalator: 1.5 } as const

/** Growable vertex data. */
export class Soup {
  pos: number[] = []; nor: number[] = []; col: number[] = []
  /** kind, height of the floor it belongs to, line (−1 none), metres along. */
  meta: number[] = []
  /** Opacity for glass and lines; metres across for solids. */
  a: number[] = []
  vert(p: T3, n: T3, c: T3, kind: number, z: number, line: number, along: number, a: number): void {
    this.pos.push(p[0], p[1], p[2]); this.nor.push(n[0], n[1], n[2]); this.col.push(c[0], c[1], c[2])
    this.meta.push(kind, z, line, along); this.a.push(a)
  }
  quad(q: [T3, T3, T3, T3], c: T3, kind: number, z: number, line: number, along: [number, number, number, number], a: [number, number, number, number]): void {
    const [p0, p1, , p3] = q
    const u = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]], v = [p3[0] - p0[0], p3[1] - p0[1], p3[2] - p0[2]]
    const m: T3 = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...m) || 1
    const n: T3 = [m[0] / l, m[1] / l, m[2] / l]
    for (const i of [0, 1, 2, 0, 2, 3]) this.vert(q[i], n, c, kind, z, line, along[i], a[i])
  }
  line(p: T3, q: T3, c: T3, z: number, line: number, a: number, b = a): void {
    this.vert(p, [0, 0, 1], c, 0, z, line, 0, a); this.vert(q, [0, 0, 1], c, 0, z, line, 0, b)
  }
}

export interface UnderLevel { level: number; floor?: string; depthM: number; z: number; platform: boolean; /** Nothing mapped measures its depth. */ guess: boolean }
export interface UnderStation {
  id: string
  name?: string
  /** Middle of its platforms, on the lowest one's floor. */
  at: P3
  streetZ: number
  /** The way its platforms run. */
  along: V
  halfLengthM: number
  /** From the street down. */
  levels: UnderLevel[]
  /** Indices of `lines`. */
  lines: number[]
}
export interface UnderLine { name: string; /** As mapped, or null. */ colour: string | null; tone: T3 }
/** A tunnel for picking: points on the rails. */
export interface UnderRun { line: number; pts: P3[] }
export interface UnderPlan {
  solid: Soup; glass: Soup; edges: Soup
  stations: UnderStation[]; lines: UnderLine[]; runs: UnderRun[]
  /** Exits with something written on them, at the street. */
  exits: Array<{ name: string; at: P3 }>
  streets: Array<{ name: string; at: P3 }>
  floorZ: number
}

export interface UnderInput {
  model: StationModel
  tracks: ReadonlyArray<Track>
  toLocal(p: { lat: number; lon: number }): V
  /** Street level, local metres. */
  groundM(x: number, y: number): number
  /** True where a user's model stands: the model is the truth there. */
  skip?(x: number, y: number): boolean
  streets: ReadonlyArray<{ pts: V[]; widthM: number; name?: string }>
  buildings: ReadonlyArray<V[]>
  /** Stations as somebody mapped their names: a complex joined by its passages has several. */
  places: ReadonlyArray<{ name: string; operator?: string } & V>
  operators?: Readonly<Record<string, string>>
  roadTunnels: ReadonlyArray<{ pts: P3[]; widthM: number }>
}

/**
 * Height of a point of a station, from its depth: a floor is level whatever the
 * street does over it, and a line goes from the level of one station to the next.
 */
export function underHeights(model: StationModel, toLocal: UnderInput['toLocal'], groundM: UnderInput['groundM']): (p: V, depthM: number, station: number) => number {
  const own = model.stations.map((): V[] => [])
  for (const p of model.parts) if (p.station >= 0 && p.part.kind !== 'track') for (const q of p.line) own[p.station].push(toLocal(q))
  const datums = model.stations.map((s, i) => {
    const c = toLocal(s.centre), h = own[i].map((p) => groundM(p.x, p.y)).sort((a, b) => a - b)
    return { ...c, z: h[Math.floor(h.length / 2)] ?? groundM(c.x, c.y), r: own[i].reduce((m, p) => Math.max(m, Math.hypot(p.x - c.x, p.y - c.y)), 0) }
  })
  return (p, depth, station) => {
    const g = groundM(p.x, p.y)
    if (depth <= 0) return g - depth
    let z = g / 150 ** 2, w = 1 / 150 ** 2
    if (station >= 0) { z = datums[station].z; w = 1 } else for (const d of datums) {
      const k = 1 / Math.max(1, Math.hypot(p.x - d.x, p.y - d.y) - d.r) ** 2
      z += d.z * k; w += k
    }
    return g + (z / w - g) * Math.min(1, depth / 4) - depth
  }
}

/** The mapped colour of a line, light enough to be seen in the dark. */
export function lineTone(hex: string | undefined): T3 {
  if (!hex) return TONE.plain
  const c = new THREE.Color(hex), l = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b
  if (l < 0.2) c.lerp(new THREE.Color(1, 1, 1), Math.min(0.45, (0.2 - l) * 1.9))
  return c.toArray() as T3
}

const SCALE = 1000
const inRing = (p: V, ring: ReadonlyArray<V>): boolean => {
  let hit = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i], b = ring[j]
    if ((a.y > p.y) !== (b.y > p.y) && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) hit = !hit
  }
  return hit
}
const toSegment = (p: V, a: V, b: V): number => {
  const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy
  const k = l2 > 0 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2)) : 0
  return Math.hypot(a.x + dx * k - p.x, a.y + dy * k - p.y)
}
const toRing = (p: V, ring: ReadonlyArray<V>): number => {
  if (inRing(p, ring)) return 0
  let d = Infinity
  for (let i = 0; i < ring.length; i++) d = Math.min(d, toSegment(p, ring[i], ring[(i + 1) % ring.length]))
  return d
}
const path = (ring: ReadonlyArray<V>): Array<{ X: number; Y: number }> => {
  const p = ring.map((q) => ({ X: Math.round(q.x * SCALE), Y: Math.round(q.y * SCALE) }))
  if (!ClipperLib.Clipper.Orientation(p)) p.reverse()
  return p
}
function union(subject: Paths): Array<{ outer: V[]; holes: V[][] }> {
  if (subject.length === 0) return []
  const c = new ClipperLib.Clipper(), tree = new ClipperLib.PolyTree(), F = ClipperLib.PolyFillType.pftNonZero
  c.AddPaths(subject, ClipperLib.PolyType.ptSubject, true)
  c.Execute(ClipperLib.ClipType.ctUnion, tree, F, F)
  const back = (r: Paths[number]): V[] => r.map((p) => ({ x: p.X / SCALE, y: p.Y / SCALE }))
  const out: Array<{ outer: V[]; holes: V[][] }> = []
  const walk = (nodes: ReturnType<typeof tree.Childs>): void => { for (const n of nodes) { const h = n.Childs(); out.push({ outer: back(n.Contour()), holes: h.map((x) => back(x.Contour())) }); for (const x of h) walk(x.Childs()) } }
  walk(tree.Childs())
  return out
}
function widened(line: ReadonlyArray<V>, half: number): Paths {
  const o = new ClipperLib.ClipperOffset(2, 0.05 * SCALE), out: Paths = []
  o.AddPaths([line.map((q) => ({ X: Math.round(q.x * SCALE), Y: Math.round(q.y * SCALE) }))], ClipperLib.JoinType.jtMiter, ClipperLib.EndType.etOpenSquare)
  o.Execute(out, half * SCALE)
  return out
}
function triangles(outer: V[], holes: V[][]): Array<[V, V, V]> {
  const v2 = (r: V[]): THREE.Vector2[] => r.map((p) => new THREE.Vector2(p.x, p.y)), all = [...outer, ...holes.flat()]
  try { return THREE.ShapeUtils.triangulateShape(v2(outer), holes.map(v2)).map((f) => [all[f[0]], all[f[1]], all[f[2]]]) } catch { return [] }
}
/** Sides of a line at a half width, one pair a point. */
function sides(pts: ReadonlyArray<P3>, i: number): V {
  const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.y - a.y) || 1
  return { x: -(b.y - a.y) / l, y: (b.x - a.x) / l }
}

/** The middle of a long platform and its width, cut across the way it runs: a curved one keeps its curve. */
export function middleOf(ring: ReadonlyArray<V>, stepM = 6): { pts: Array<V & { half: number }>; along: V } {
  const n = ring.length, c = ring.reduce((m, p) => ({ x: m.x + p.x / n, y: m.y + p.y / n }), { x: 0, y: 0 })
  let far = 0, u: V = { x: 1, y: 0 }
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { const d = Math.hypot(ring[i].x - ring[j].x, ring[i].y - ring[j].y); if (d > far) { far = d; u = { x: (ring[j].x - ring[i].x) / d, y: (ring[j].y - ring[i].y) / d } } }
  const v = { x: -u.y, y: u.x }, S = ring.map((p) => ({ s: (p.x - c.x) * u.x + (p.y - c.y) * u.y, t: (p.x - c.x) * v.x + (p.y - c.y) * v.y }))
  // On the same rule as the paving (metres along `u` from the origin), so that the light on the floor lies under its lamp.
  const s0 = Math.min(...S.map((p) => p.s)), s1 = Math.max(...S.map((p) => p.s)), o = c.x * u.x + c.y * u.y, pts: Array<V & { half: number }> = []
  const all: number[] = []
  for (let k = Math.ceil((s0 + 1 + o) / stepM); k * stepM - o < s1 - 1; k++) all.push(k * stepM - o)
  for (const s of all.length > 0 ? all : [(s0 + s1) / 2]) {
    const t: number[] = []
    for (let i = 0; i < n; i++) { const a = S[i], b = S[(i + 1) % n]; if ((a.s > s) !== (b.s > s)) t.push(a.t + ((b.t - a.t) * (s - a.s)) / (b.s - a.s)) }
    if (t.length < 2) continue
    const lo = Math.min(...t), hi = Math.max(...t), m = (lo + hi) / 2
    pts.push({ x: c.x + u.x * s + v.x * m, y: c.y + u.y * s + v.y * m, half: (hi - lo) / 2 })
  }
  return { pts, along: u }
}

export function* underPlanSteps(input: UnderInput): Steps<UnderPlan> {
  const { model, toLocal, groundM } = input
  const solid = new Soup(), glass = new Soup(), edges = new Soup()
  const skip = (x: number, y: number): boolean => input.skip?.(x, y) ?? false
  const zAt = underHeights(model, toLocal, groundM)
  yield
  const lines: UnderLine[] = [], lineOf = new Map<string, number>()
  const lineIndex = (t: Track): number => {
    if (!t.line) return -1
    // The two ways of a line are two tracks and often two names; its colour and name together tell it.
    const k = t.line
    const had = lineOf.get(k)
    if (had !== undefined) { if (!lines[had].colour && t.colour) lines[had] = { name: k, colour: t.colour, tone: lineTone(t.colour) }; return had }
    lines.push({ name: k, colour: t.colour ?? null, tone: lineTone(t.colour) })
    lineOf.set(k, lines.length - 1)
    return lines.length - 1
  }
  for (const t of input.tracks) lineIndex(t)

  // ── Platforms ───────────────────────────────────────────────────────────────
  interface Deck { ring: V[]; z: number; station: number; line: number; mid: ReturnType<typeof middleOf>; box: [number, number, number, number] }
  const decks: Deck[] = []
  for (const s of model.parts) {
    if (s.part.kind !== 'platform' || s.station < 0 || Math.max(...s.depthM) <= 1) continue
    let ring = s.line.map(toLocal)
    if (!s.part.area) { const w = union(widened(ring, (s.part.widthM ?? 4) / 2))[0]; if (!w) continue; ring = w.outer }
    if (ring.length > 2 && Math.hypot(ring[0].x - ring[ring.length - 1].x, ring[0].y - ring[ring.length - 1].y) < 0.01) ring = ring.slice(0, -1)
    if (ring.length < 3 || ring.some((p) => skip(p.x, p.y))) continue
    if (THREE.ShapeUtils.area(ring.map((p) => new THREE.Vector2(p.x, p.y))) < 0) ring.reverse()
    const xs = ring.map((p) => p.x), ys = ring.map((p) => p.y)
    decks.push({ ring, z: zAt(ring[0], s.depthM[0], s.station), station: s.station, line: -1, mid: middleOf(ring), box: [Math.min(...xs) - 8, Math.min(...ys) - 8, Math.max(...xs) + 8, Math.max(...ys) + 8] })
  }
  yield
  const deckAt = (p: P3, reach: number): Deck | null => {
    for (const d of decks) {
      if (p.x < d.box[0] || p.y < d.box[1] || p.x > d.box[2] || p.y > d.box[3] || p.z > d.z + 2 || p.z < d.z - 3.5) continue
      if (toRing(p, d.ring) < reach) return d
    }
    return null
  }

  // ── Tunnels, along the tracks the trains run on ─────────────────────────────
  interface Station { p: P3; s: number; deck: Deck | null; n: V }
  const runs: Array<{ line: number; pts: Station[]; colour: T3 }> = []
  for (const t of input.tracks) {
    const line = lineIndex(t), colour = line < 0 ? TONE.plain : lines[line].tone
    const under = (i: number): boolean => {
      const p = t.pts[i], s = t.s[i]
      return !skip(p.x, p.y) && groundM(p.x, p.y) - p.z > 3 && (t.given === true || t.under.some(([a, b]) => s >= a - 0.5 && s <= b + 0.5))
    }
    let run: Station[] = []
    const end = (): void => { if (run.length > 1) runs.push({ line, pts: run, colour }); run = [] }
    for (let i = 0; i < t.pts.length; i++) {
      if (!under(i)) { end(); continue }
      const p = t.pts[i], last = run[run.length - 1]
      // Mapped points can lie centimetres apart; a tube needs none of those.
      if (last && Math.hypot(p.x - last.p.x, p.y - last.p.y) < 1.2 && i < t.pts.length - 1) continue
      run.push({ p, s: t.s[i], deck: deckAt(p, 3.4), n: { x: 0, y: 0 } })
    }
    end()
  }
  for (const r of runs) { const pts = r.pts.map((q) => q.p); r.pts.forEach((q, i) => { q.n = sides(pts, i) }) }
  yield
  // Tracks beside each other share one tube: no wall of glass between them.
  const CELL = 12, cells = new Map<string, Array<{ run: number; p: P3; q: P3 }>>()
  runs.forEach((r, run) => { for (let i = 1; i < r.pts.length; i++) {
    const p = r.pts[i - 1].p, q = r.pts[i].p, m = Math.max(1, Math.ceil(Math.hypot(q.x - p.x, q.y - p.y) / CELL)), seen = new Set<string>()
    for (let k = 0; k <= m; k++) { const key = `${Math.floor((p.x + ((q.x - p.x) * k) / m) / CELL)}:${Math.floor((p.y + ((q.y - p.y) * k) / m) / CELL)}`; if (seen.has(key)) continue; seen.add(key); const l = cells.get(key); if (l) l.push({ run, p, q }); else cells.set(key, [{ run, p, q }]) }
  } })
  const insideOther = (run: number, x: number, y: number, z: number): boolean => {
    const cx = Math.floor(x / CELL), cy = Math.floor(y / CELL)
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const c of cells.get(`${cx + i}:${cy + j}`) ?? []) {
      if (c.run === run || Math.abs(c.p.z + TUBE_UP - z) > TUBE_R) continue
      if (Math.hypot(toSegment({ x, y }, c.p, c.q), z - c.p.z - TUBE_UP) < TUBE_R - 0.12) return true
    }
    return false
  }
  let done = 0
  for (const [run, r] of runs.entries()) {
    const ring = (st: Station): Array<{ p: T3; n: T3 }> => Array.from({ length: TUBE_SIDES + 1 }, (_, k) => {
      const a = -Math.PI / 2 + TUBE_OPEN + ((2 * Math.PI - 2 * TUBE_OPEN) * k) / TUBE_SIDES, c = Math.cos(a), s = Math.sin(a)
      return { p: [st.p.x + st.n.x * c * TUBE_R, st.p.y + st.n.y * c * TUBE_R, st.p.z + TUBE_UP + s * TUBE_R], n: [st.n.x * c, st.n.y * c, s] }
    })
    const at = (st: Station, off: number, up: number): T3 => [st.p.x + st.n.x * off, st.p.y + st.n.y * off, st.p.z + up]
    let had = ring(r.pts[0])
    for (let i = 1; i < r.pts.length; i++) {
      if (++done % 60 === 0) yield
      const a = r.pts[i - 1], b = r.pts[i], now = ring(b), z = (a.p.z + b.p.z) / 2, near = a.deck ?? b.deck
      if (near && near.line < 0) near.line = r.line
      const al: [number, number, number, number] = [a.s, b.s, b.s, a.s]
      for (let k = 0; k < TUBE_SIDES; k++) {
        const x = (had[k].p[0] + now[k + 1].p[0]) / 2, y = (had[k].p[1] + now[k + 1].p[1]) / 2, h = (had[k].p[2] + now[k + 1].p[2]) / 2
        // Open to the platform: there it is one room.
        if (near && (toRing({ x, y }, near.ring) < 1.6 || h > near.z + ROOM_M - 1.4) || insideOther(run, x, y, h)) continue
        for (const [q, s] of [[had[k], a.s], [now[k], b.s], [now[k + 1], b.s], [had[k], a.s], [now[k + 1], b.s], [had[k + 1], a.s]] as const) glass.vert(q.p, q.n, r.colour, 1, z, r.line, s, 0.2)
      }
      const flat = (o0: number, o1: number, up: number, c: T3, kind: number): void => solid.quad([at(a, o0, up), at(b, o0, up), at(b, o1, up), at(a, o1, up)], c, kind, z, r.line, al, [o0, o0, o1, o1])
      flat(-1.55, 1.55, -0.34, TONE.bed, KIND.bed)
      for (const o of [-0.72, 0.72]) flat(o - 0.05, o + 0.05, 0, TONE.rail, KIND.plain)
      // The line's own colour along the foot of its walls, or above it only grey rails would be seen.
      for (const o of [-1.68, 1.68]) flat(o - 0.09, o + 0.09, -0.26, r.colour, KIND.lamp)
      // From afar the strips are thinner than a pixel, a line never is.
      if (r.line >= 0) for (const o of [-1.68, 1.68]) edges.line(at(a, o, -0.2), at(b, o, -0.2), r.colour, z, r.line, 0.75)
      had = now
    }
  }
  yield

  // ── Platforms and their rooms ───────────────────────────────────────────────
  const ringEdges = (ring: V[], z: number, c: T3, a: number, zMeta: number, line = -1): void => ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length]; edges.line([p.x, p.y, z], [q.x, q.y, z], c, zMeta, line, a) })
  const rooms = new Map<string, { station: number; z: number; paths: Paths }>()
  for (const d of decks) {
    yield
    const { ring, z } = d
    for (const f of triangles(ring, [])) {
      // Along and across are kept in the plan's own metres: the paving is laid along the platform.
      f.forEach((p) => solid.vert([p.x, p.y, z], [0, 0, 1], TONE.platform, KIND.platform, z, -1, p.x * d.mid.along.x + p.y * d.mid.along.y, -p.x * d.mid.along.y + p.y * d.mid.along.x))
    }
    const beds: Paths = [path(ring)]
    for (const r of runs) for (let i = 1; i < r.pts.length; i++) if (r.pts[i].deck === d || r.pts[i - 1].deck === d) {
      const a = r.pts[i - 1], b = r.pts[i], w = 2.35
      beds.push(path([{ x: a.p.x + a.n.x * w, y: a.p.y + a.n.y * w }, { x: b.p.x + b.n.x * w, y: b.p.y + b.n.y * w }, { x: b.p.x - b.n.x * w, y: b.p.y - b.n.y * w }, { x: a.p.x - a.n.x * w, y: a.p.y - a.n.y * w }]))
    }
    const key = `${d.station}:${Math.round(z)}`, room = rooms.get(key)
    if (room) room.paths.push(...beds); else rooms.set(key, { station: d.station, z, paths: beds })
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length], len = Math.hypot(b.x - a.x, b.y - a.y)
      if (len < 0.05) continue
      const nx = -(b.y - a.y) / len, ny = (b.x - a.x) / len
      const P = (p: V, o: number, h: number): T3 => [p.x + nx * o, p.y + ny * o, h]
      solid.quad([P(a, 0, z - 1.15), P(b, 0, z - 1.15), P(b, 0, z), P(a, 0, z)], TONE.platformSide, KIND.plain, z, -1, [0, len, len, 0], [0, 0, 1, 1])
      if (len < 2) continue
      // Coping, and the yellow strip a step back from the edge, where a train runs beside it.
      solid.quad([P(a, 0, z + 0.012), P(b, 0, z + 0.012), P(b, 0.3, z + 0.012), P(a, 0.3, z + 0.012)], [0.8, 0.8, 0.78], KIND.plain, z, -1, [0, len, len, 0], [0, 0, 1, 1])
      const m: P3 = { x: (a.x + b.x) / 2 - nx * 1.6, y: (a.y + b.y) / 2 - ny * 1.6, z: z - 1 }
      if (runs.some((r) => r.pts.some((q, k) => k > 0 && q.deck === d && toSegment(m, r.pts[k - 1].p, q.p) < 1.8))) solid.quad([P(a, 0.85, z + 0.016), P(b, 0.85, z + 0.016), P(b, 1.15, z + 0.016), P(a, 1.15, z + 0.016)], TONE.edge, KIND.plain, z, -1, [0, len, len, 0], [0, 0, 1, 1])
    }
    // Lamps down the middle, and columns under them where the platform is wide enough to have any.
    const mid = d.mid.pts
    for (let i = 0; i < mid.length; i++) {
      const m = mid[i], b = mid[Math.min(i + 1, mid.length - 1)], a = mid[Math.max(0, i - 1)], l = Math.hypot(b.x - a.x, b.y - a.y) || 1, ux = (b.x - a.x) / l, uy = (b.y - a.y) / l
      if (m.half < 0.8) continue
      const c = (s: number, t: number, h: number): T3 => [m.x + ux * s - uy * t, m.y + uy * s + ux * t, z + h]
      const box = (s: number, t: number, h0: number, h1: number, col: T3, kind: number, t0 = 0): void => {
        for (const [p, q] of [[[-s, -t], [s, -t]], [[s, -t], [s, t]], [[s, t], [-s, t]], [[-s, t], [-s, -t]]]) solid.quad([c(p[0], p[1] + t0, h0), c(q[0], q[1] + t0, h0), c(q[0], q[1] + t0, h1), c(p[0], p[1] + t0, h1)], col, kind, z, -1, [0, 1, 1, 0], [0, 0, 1, 1])
        solid.quad([c(-s, -t + t0, h1), c(s, -t + t0, h1), c(s, t + t0, h1), c(-s, t + t0, h1)], col, kind, z, -1, [0, 1, 1, 0], [0, 0, 1, 1])
        solid.quad([c(-s, t + t0, h0), c(s, t + t0, h0), c(s, -t + t0, h0), c(-s, -t + t0, h0)], col, kind, z, -1, [0, 1, 1, 0], [0, 0, 1, 1])
      }
      for (const t0 of m.half > 3 ? [-m.half * 0.55, m.half * 0.55] : [0]) box(1.9, 0.09, 3.5, 3.58, TONE.lamp, KIND.lamp, t0)
      if (m.half > 2.4 && i % 2 === 1) box(0.28, 0.28, 0, ROOM_M - 0.2, TONE.column, KIND.plain)
    }
  }
  for (const { z, paths } of rooms.values()) {
    yield
    for (const r of union(paths)) {
      const low = z - 1.35, high = z + ROOM_M
      ringEdges(r.outer, low, TONE.floorLine, 0.5, z); ringEdges(r.outer, high, TONE.floorLine, 0.62, z)
      r.outer.forEach((p, i) => {
        const q = r.outer[(i + 1) % r.outer.length], len = Math.hypot(q.x - p.x, q.y - p.y)
        glass.quad([[p.x, p.y, low], [q.x, q.y, low], [q.x, q.y, high], [p.x, p.y, high]], TONE.floor, 0, z, -1, [0, len, len, 0], [0.2, 0.2, 0.05, 0.05])
      })
    }
  }

  // ── Passages and halls: one floor a level ───────────────────────────────────
  const floors = new Map<string, SolvedPart[]>()
  const down = (s: SolvedPart): boolean => Math.max(...s.depthM) > 1
  for (const s of model.parts) {
    if (s.station < 0 || !down(s) || (s.part.kind !== 'corridor' && s.part.kind !== 'hall')) continue
    const level = Math.max(...s.depthM) - Math.min(...s.depthM) < 0.02, k = level ? `${s.station}:${s.from}` : `${s.station}:${s.part.id}`
    const l = floors.get(k); if (l) l.push(s); else floors.set(k, [s])
  }
  for (const list of floors.values()) {
    yield
    const first = list[0]
    if (Math.max(...first.depthM) - Math.min(...first.depthM) >= 0.02) {
      const pts = first.line.map((q, i): P3 => { const p = toLocal(q); return { ...p, z: zAt(p, first.depthM[i], first.station) } }), h = (first.part.widthM ?? WIDTH.corridor) / 2
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1], b = pts[i], n = sides([a, b], 0)
        if (skip((a.x + b.x) / 2, (a.y + b.y) / 2)) continue
        const L = (p: P3, k: number): T3 => [p.x + n.x * h * k, p.y + n.y * h * k, p.z]
        glass.quad([L(a, -1), L(b, -1), L(b, 1), L(a, 1)], TONE.floor, 2, (a.z + b.z) / 2, -1, [0, 1, 1, 0], [0.24, 0.24, 0.24, 0.24])
        for (const k of [-1, 1]) edges.line(L(a, k), L(b, k), TONE.floorLine, (a.z + b.z) / 2, -1, 0.5)
      }
      continue
    }
    const z = zAt(toLocal(first.line[0]), first.depthM[0], first.station), wide: Paths = []
    for (const s of list) {
      const pts = s.line.map(toLocal)
      if (pts.some((p) => skip(p.x, p.y))) continue
      if (s.part.area) wide.push(path(pts)); else wide.push(...widened(pts, (s.part.widthM ?? WIDTH.corridor) / 2))
      // A long passage is read by what runs along it: the yellow line underfoot, and its lamps overhead.
      if (s.part.area || (s.part.widthM ?? 0) < MAIN_PASSAGE_M) continue
      let next = LAMP_STEP_M / 2, at = 0
      for (let i = 1; i < pts.length; i++) {
        const p = pts[i - 1], q = pts[i], len = Math.hypot(q.x - p.x, q.y - p.y)
        if (len < 0.05) continue
        const ux = (q.x - p.x) / len, uy = (q.y - p.y) / len, c = (u: number, v: number, h: number): T3 => [p.x + ux * u - uy * v, p.y + uy * u + ux * v, z + h]
        solid.quad([c(0, -0.15, 0.02), c(len, -0.15, 0.02), c(len, 0.15, 0.02), c(0, 0.15, 0.02)], TONE.edge, KIND.plain, z, -1, [0, len, len, 0], [0, 0, 1, 1])
        for (; next < at + len; next += LAMP_STEP_M) for (const v of [-1, 1]) {
          const u = next - at, o = v * s.part.widthM! * 0.26, h = 2.9
          solid.quad([c(u - 1.2, o + 0.1, h), c(u + 1.2, o + 0.1, h), c(u + 1.2, o - 0.1, h), c(u - 1.2, o - 0.1, h)], TONE.lamp, KIND.lamp, z, -1, [0, 1, 1, 0], [0, 0, 1, 1])
          solid.quad([c(u - 1.2, o - 0.1, h + 0.06), c(u + 1.2, o - 0.1, h + 0.06), c(u + 1.2, o + 0.1, h + 0.06), c(u - 1.2, o + 0.1, h + 0.06)], TONE.lamp, KIND.lamp, z, -1, [0, 1, 1, 0], [0, 0, 1, 1])
        }
        at += len
      }
    }
    for (const r of union(wide)) {
      for (const f of triangles(r.outer, r.holes)) for (const p of f) glass.vert([p.x, p.y, z], [0, 0, 1], TONE.floor, 2, z, -1, 0, 0.2)
      for (const ring of [r.outer, ...r.holes]) {
        ringEdges(ring, z, TONE.floorLine, 0.7, z)
        ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length]; glass.quad([[p.x, p.y, z], [q.x, q.y, z], [q.x, q.y, z + PASSAGE_WALL_M], [p.x, p.y, z + PASSAGE_WALL_M]], TONE.floor, 0, z, -1, [0, 1, 1, 0], [0.42, 0.42, 0.06, 0.06]) })
      }
    }
  }

  // ── What climbs, and the light that falls in where it meets the street ──────
  const exits: UnderPlan['exits'] = []
  const shaft = (x: number, y: number, ux: number, uy: number, half: number, long: number, deep: number): void => {
    const g = groundM(x, y), c = (u: number, v: number, h: number): T3 => [x + ux * u - uy * v, y + uy * u + ux * v, g + h]
    const ring: Array<[number, number]> = [[-0.4, -half], [long, -half], [long, half], [-0.4, half]]
    ring.forEach(([u, v], i) => {
      const [p, q] = ring[(i + 1) % 4], foot = -Math.max(4, Math.min(12, deep))
      glass.quad([c(u, v, 0), c(p, q, 0), c(p, q, 7), c(u, v, 7)], TONE.exit, 3, g, -1, [0, 1, 1, 0], [0.5, 0.5, 0, 0])
      glass.quad([c(u, v, foot), c(p, q, foot), c(p, q, 0), c(u, v, 0)], TONE.exit, 3, g, -1, [0, 1, 1, 0], [0.03, 0.03, 0.5, 0.5])
      edges.line(c(u, v, 0.05), c(p, q, 0.05), TONE.exitLine, g, -1, 0.95)
    })
  }
  let climbed = 0
  for (const s of model.parts) {
    if (++climbed % 30 === 0) yield
    const k = s.part.kind
    if (k === 'entrance' && s.part.name && s.line[0]) { const p = toLocal(s.line[0]); if (!skip(p.x, p.y)) exits.push({ name: s.part.name, at: { ...p, z: groundM(p.x, p.y) } }) }
    if (s.station < 0 || !down(s)) continue
    if (k === 'lift') {
      const p = toLocal(s.line[0]), top = zAt(p, Math.max(0, s.depthM[0]), s.station) + 2.6, foot = zAt(p, s.depthM[1] ?? s.depthM[0], s.station)
      if (skip(p.x, p.y)) continue
      const ring: V[] = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => ({ x: p.x + u, y: p.y + v }))
      ring.forEach((a, i) => { const b = ring[(i + 1) % 4]; glass.quad([[a.x, a.y, foot], [b.x, b.y, foot], [b.x, b.y, top], [a.x, a.y, top]], TONE.lift, 0, foot, -1, [0, 1, 1, 0], [0.22, 0.22, 0.1, 0.1]); edges.line([a.x, a.y, foot], [a.x, a.y, top], TONE.lift, foot, -1, 0.55) })
      for (let z = foot; z < top; z += 2.6) ringEdges(ring, z, TONE.lift, 0.35, foot)
      if (s.depthM[0] < 1) shaft(p.x, p.y, 1, 0, 1.1, 1.1, top - 2.6 - foot)
      continue
    }
    if (k !== 'stairs' && k !== 'escalator') continue
    const pts = s.line.map((q, i): P3 => { const p = toLocal(q); return { ...p, z: zAt(p, s.depthM[i], s.station) } })
    const total = pts.reduce((n, p, i) => n + (i ? Math.hypot(p.x - pts[i - 1].x, p.y - pts[i - 1].y) : 0), 0)
    if (total < 0.5) continue
    const half = (s.part.widthM ?? WIDTH[k]) / 2, c = k === 'stairs' ? TONE.stair : TONE.moving
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], len = Math.hypot(b.x - a.x, b.y - a.y)
      if (len < 0.05 || skip((a.x + b.x) / 2, (a.y + b.y) / 2)) continue
      const n = sides([a, b], 0), steps = Math.max(1, Math.min(60, Math.round(Math.abs(b.z - a.z) / 0.2)))
      const at = (t: number, v: number, z: number): T3 => [a.x + (b.x - a.x) * t + n.x * v, a.y + (b.y - a.y) * t + n.y * v, z]
      for (let j = 0; j < steps; j++) {
        const t0 = j / steps, t1 = (j + 1) / steps, z0 = a.z + (b.z - a.z) * t0, z1 = a.z + (b.z - a.z) * t1, tread = Math.min(z0, z1), shade: T3 = [c[0] * 0.55, c[1] * 0.55, c[2] * 0.55]
        solid.quad([at(t0, -half, tread), at(t1, -half, tread), at(t1, half, tread), at(t0, half, tread)], c, KIND.plain, tread, -1, [0, 1, 1, 0], [0, 0, 1, 1])
        if (steps > 1) { const t = b.z > a.z ? t1 : t0; solid.quad([at(t, -half, tread), at(t, half, tread), at(t, half, Math.max(z0, z1)), at(t, -half, Math.max(z0, z1))], shade, KIND.plain, tread, -1, [0, 1, 1, 0], [0, 0, 1, 1]) }
      }
      for (const v of [-half, half]) {
        edges.line(at(0, v, a.z + 1), at(1, v, b.z + 1), TONE.floorLine, (a.z + b.z) / 2, -1, 0.6)
        glass.quad([at(0, v, a.z - 0.3), at(1, v, b.z - 0.3), at(1, v, b.z + 1), at(0, v, a.z + 1)], TONE.floor, 0, (a.z + b.z) / 2, -1, [0, 1, 1, 0], [0.22, 0.22, 0.12, 0.12])
      }
    }
    for (const end of [0, pts.length - 1]) {
      if (s.depthM[end] > 1) continue
      const p = pts[end], q = pts[end === 0 ? 1 : pts.length - 2], l = Math.hypot(q.x - p.x, q.y - p.y) || 1
      if (!skip(p.x, p.y)) shaft(p.x, p.y, (q.x - p.x) / l, (q.y - p.y) / l, half + 0.4, Math.min(4.5, Math.max(2, total * 0.5)), Math.abs(pts[0].z - pts[pts.length - 1].z))
    }
  }
  yield

  // ── The rest: road tunnels, and the city above as a sheet of glass ──────────
  for (const r of input.roadTunnels) for (let i = 1; i < r.pts.length; i++) {
    const a = r.pts[i - 1], b = r.pts[i], n = sides([a, b], 0), h = r.widthM / 2, z = (a.z + b.z) / 2
    if (skip((a.x + b.x) / 2, (a.y + b.y) / 2)) continue
    const at = (p: P3, k: number, up: number): T3 => [p.x + n.x * h * k, p.y + n.y * h * k, p.z + up]
    glass.quad([at(a, -1, 0), at(b, -1, 0), at(b, 1, 0), at(a, 1, 0)], TONE.road, 2, z, -1, [0, 1, 1, 0], [0.1, 0.1, 0.1, 0.1])
    for (const k of [-1, 1]) { edges.line(at(a, k, 0), at(b, k, 0), TONE.road, z, -1, 0.3); edges.line(at(a, k, 5), at(b, k, 5), TONE.road, z, -1, 0.14) }
  }
  let street = 0
  const named = new Map<string, { name: string; at: P3; m: number }>()
  for (const r of input.streets) {
    if (++street % 80 === 0) yield
    let m = 0
    for (let i = 1; i < r.pts.length; i++) {
      const p = r.pts[i - 1], q = r.pts[i], a: P3 = { ...p, z: groundM(p.x, p.y) }, b: P3 = { ...q, z: groundM(q.x, q.y) }, n = sides([a, b], 0), h = r.widthM / 2
      m += Math.hypot(q.x - p.x, q.y - p.y)
      const at = (o: P3, k: number): T3 => [o.x + n.x * h * k, o.y + n.y * h * k, o.z]
      glass.quad([at(a, -1), at(b, -1), at(b, 1), at(a, 1)], TONE.street, 4, a.z, -1, [0, 1, 1, 0], [0.11, 0.11, 0.11, 0.11])
    }
    if (!r.name || r.pts.length < 2) continue
    const c = r.pts[Math.floor(r.pts.length / 2)], had = named.get(r.name)
    if (!had || m > had.m) named.set(r.name, { name: r.name, at: { ...c, z: groundM(c.x, c.y) }, m: m + (had?.m ?? 0) }); else had.m += m
  }
  let built = 0
  for (const ring of input.buildings) {
    if (++built % 60 === 0) yield
    const z = Math.min(...ring.map((p) => groundM(p.x, p.y)))
    ring.forEach((p, i) => {
      const q = ring[(i + 1) % ring.length]
      edges.line([p.x, p.y, z], [q.x, q.y, z], TONE.building, z, CITY, 0.6)
      edges.line([p.x, p.y, z + CITY_FEET_M], [q.x, q.y, z + CITY_FEET_M], TONE.building, z, CITY, 0.26)
      glass.quad([[p.x, p.y, z], [q.x, q.y, z], [q.x, q.y, z + CITY_FEET_M], [p.x, p.y, z + CITY_FEET_M]], TONE.building, 4, z, -1, [0, 1, 1, 0], [0.2, 0.2, 0.05, 0.05])
    })
    // The block itself, a pane on the sheet: what is over one's head has a size.
    for (const f of triangles(ring, [])) for (const p of f) glass.vert([p.x, p.y, z], [0, 0, 1], TONE.building, 4, z, -1, 0, 0.13)
  }

  // ── What there is to go to ──────────────────────────────────────────────────
  // One name, one place, whoever runs its lines.
  const places: Array<{ name: string } & V> = []
  for (const p of input.places) if (!places.some((q) => q.name === p.name && Math.hypot(q.x - p.x, q.y - p.y) < NAME_REACH_M)) places.push({ name: p.name, x: p.x, y: p.y })
  const groups = new Map<string, { name?: string; station: number; decks: Deck[] }>()
  for (const d of decks) {
    const m = d.mid.pts[Math.floor(d.mid.pts.length / 2)] ?? d.ring[0], runBy = d.line >= 0 ? input.operators?.[lines[d.line].name] : undefined
    // Its own company's station first: eleven are called the same, and the nearest may be a neighbour's.
    const own = runBy ? input.places.filter((p) => p.operator && p.operator.split(';').some((o) => o === runBy) && Math.hypot(p.x - m.x, p.y - m.y) < NAME_REACH_M) : []
    const named = (own.length > 0 ? own : input.places).map((p) => ({ p, d: Math.hypot(p.x - m.x, p.y - m.y) })).sort((a, b) => a.d - b.d)[0]
    const at = named && named.d < NAME_REACH_M ? places.findIndex((q) => q.name === named.p.name && Math.hypot(q.x - named.p.x, q.y - named.p.y) < NAME_REACH_M) : -1
    const key = at >= 0 ? `p${at}` : `s${d.station}`, g = groups.get(key)
    if (g) g.decks.push(d); else groups.set(key, { ...(at >= 0 ? { name: places[at].name } : model.stations[d.station].name ? { name: model.stations[d.station].name } : {}), station: d.station, decks: [d] })
  }
  const stations = [...groups].map(([id, g]): UnderStation => {
    const s = model.stations[g.station], i = g.station
    // The deepest platform with a name to it; the longest where two are as deep.
    const low = [...g.decks].sort((a, b) => Math.round(a.z) - Math.round(b.z) || b.mid.pts.length - a.mid.pts.length)[0]
    const m = low.mid.pts[Math.floor(low.mid.pts.length / 2)] ?? { ...low.ring[0] }, datum = zAt(m, 10, i) + 10
    // Of a whole complex, the floors that are near these platforms.
    const here = new Set<number>()
    for (const p of model.parts) if (p.station === i && down(p) && p.part.kind !== 'track') p.line.forEach((q, k) => { const v = toLocal(q); if (g.decks.some((d) => Math.hypot(v.x - d.mid.pts[Math.floor(d.mid.pts.length / 2)]?.x, v.y - d.mid.pts[Math.floor(d.mid.pts.length / 2)]?.y) < LEVEL_REACH_M)) { if (k === 0) here.add(p.from); if (k === p.line.length - 1) here.add(p.to) } })
    return {
      id, ...(g.name ? { name: g.name } : {}), at: { x: m.x, y: m.y, z: low.z }, streetZ: groundM(m.x, m.y), along: low.mid.along, halfLengthM: Math.max(20, low.mid.pts.length * 3),
      levels: s.levels.filter((l) => l.depthM > 1 && (g.decks.some((d) => Math.abs(d.z - datum + l.depthM) < 1) || (Number.isInteger(l.level) && here.has(l.level) && datum - l.depthM > low.z - 0.5))).map((l) => ({
        level: l.level, ...(l.floor ? { floor: l.floor } : {}), depthM: l.depthM, z: datum - l.depthM, platform: g.decks.some((d) => Math.abs(d.z - datum + l.depthM) < 1), guess: l.depth === 'typical',
      })),
      lines: [...new Set(runs.filter((r) => r.line >= 0 && r.pts.some((q) => q.deck && g.decks.includes(q.deck))).map((r) => r.line))],
    }
  })
  // A rule from the street to the platform at the end of each, a tick every five metres: depth where it is.
  for (const s of stations) if (s.name) {
    const x = s.at.x + s.along.x * (s.halfLengthM + 3), y = s.at.y + s.along.y * (s.halfLengthM + 3)
    if (skip(x, y)) continue
    edges.line([x, y, s.at.z], [x, y, s.streetZ], TONE.lamp, s.at.z, CITY, 0.5)
    for (let d = 0; d <= s.streetZ - s.at.z; d += 5) for (const [u, v] of [[1, 0], [0, 1]]) { const h = d % 10 === 0 ? 1.4 : 0.7; edges.line([x - u * h, y - v * h, s.streetZ - d], [x + u * h, y + v * h, s.streetZ - d], TONE.lamp, s.at.z, CITY, 0.6) }
  }
  for (const s of stations) if (s.name) for (let d = 10; d <= s.streetZ - s.at.z + 3; d += 10) {
    const z = s.streetZ - d, u = s.along, l = s.halfLengthM, ring: T3[] = []
    for (let k = 0; k < 40; k++) { const a = (k / 40) * Math.PI * 2, c = Math.cos(a) * RING_M, w = Math.sin(a) * RING_M, e = k < 10 || k >= 30 ? l : -l; ring.push([s.at.x + u.x * (c + e) - u.y * w, s.at.y + u.y * (c + e) + u.x * w, z]) }
    ring.forEach((p, i) => edges.line(p, ring[(i + 1) % ring.length], TONE.floorLine, z, -1, 0.34))
  }
  const lowest = runs.reduce((m, r) => r.pts.reduce((n, q) => Math.min(n, q.p.z), m), Math.min(0, ...decks.map((d) => d.z)))
  return {
    solid, glass, edges, stations, lines, exits, floorZ: lowest - 3,
    runs: runs.map((r) => ({ line: r.line, pts: r.pts.map((q) => q.p) })),
    streets: [...named.values()].sort((a, b) => b.m - a.m).slice(0, 24).map(({ name, at }) => ({ name, at })),
  }
}
