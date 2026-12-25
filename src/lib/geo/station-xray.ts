// ─── station-xray ─────────────────────────────────────────────────────────────
// A SOLVED STATION AS A CUTAWAY: floors with low walls, platforms, stairs with
// their steps, lift shafts and tracks, each at its solved depth, joined to the
// street where the mapped mouths are.
//
// It is drawn like an architect's model with the lids off. Closed boxes, which
// is what this was, hide the one thing the view is for: what leads where. So
// nothing has a ceiling, walls stop at waist height, and the corridors of one
// level are merged into one floor first, so no wall crosses a passage.
//
// WHAT IS A GUESS LOOKS LIKE ONE. A level whose depth rests on nothing mapped
// has broken walls, the draughtsman's dashed line; so do the tracks far from
// any station. The rod beside the nearest mouth gives the depths in metres,
// always with ≈, and is broken over the same levels.
//
// PURE geometry in local metres, z up. The caller owns placement and materials.

import ClipperLib, { type Paths } from 'clipper-lib'
import * as THREE from 'three'
import type { SolvedPart, StationModel } from './station-levels'
import { runToEnd, type Steps } from './steps'

type V = { x: number; y: number }
type P3 = [number, number, number]
type RGB = [number, number, number]

// Dark and saturated on purpose: the faded map round it is pale.
const WALL: RGB = [0.06, 0.2, 0.25]
/**
 * A colour for each level, the same in every station: with six floors one over
 * another, depth alone does not say which corridor belongs to which. Apart in
 * lightness as well as in hue, so they survive being told without the red.
 */
const LEVEL_TONE: ReadonlyArray<RGB> = [
  [0.1, 0.52, 0.5], [0.9, 0.58, 0.12], [0.5, 0.3, 0.74], [0.16, 0.36, 0.72], [0.78, 0.24, 0.36], [0.42, 0.5, 0.14], [0.36, 0.36, 0.4],
]
/** The colour of a storey: −1 is the first one down. */
export function levelTone(level: number): RGB {
  return LEVEL_TONE[Math.min(LEVEL_TONE.length, Math.max(1, Math.ceil(-level))) - 1]
}
const mix = (a: RGB, b: RGB, k: number): RGB => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]
const PLATFORM: RGB = [1, 0.95, 0.78], EDGE: RGB = [1, 0.9, 0.2]
const STAIR: RGB = [0.98, 0.97, 0.92], MOVING: RGB = [0.95, 0.5, 0.16], LIFT: RGB = [0.1, 0.55, 0.78]
const BALLAST: RGB = [0.1, 0.11, 0.14], RAIL: RGB = [0.66, 0.69, 0.74], MOUTH: RGB = [0.05, 0.62, 0.32]
const LINE: Record<'metro' | 'rail', RGB> = { metro: [0.08, 0.36, 0.88], rail: [0.45, 0.3, 0.72] }

const WALL_M = 1.1, RIM_M = 0.24
/** Default widths, metres: OSM gives one for one stair in twenty. */
const WIDTH = { corridor: 3.6, stairs: 2.6, escalator: 1.5, track: 4.2 } as const
/** Dash of what is a guess, metres on and off. */
const DASH_M = 2, TRACK_DASH_M = 9
const LIGHT: P3 = [0.36, 0.28, 0.89]

export interface StationXrayOptions {
  toLocal(p: { lat: number; lon: number }): V
  /** Street level, local metres. */
  groundM(x: number, y: number): number
  /** True where a user's model stands: the model is the truth there. */
  skip?(x: number, y: number): boolean
}

export interface DepthTag { at: P3; level: number; floor?: string; depthM: number; guess: boolean }
export interface StationXray {
  positions: number[]
  colors: number[]
  tags: DepthTag[]
  counts: { platform: number; metro: number; rail: number }
}

class Shell {
  positions: number[] = []; colors: number[] = []
  /** Unlit material: the light is baked by the way each face looks. */
  quad(a: P3, b: P3, c: P3, d: P3, tone: RGB, lit = true): void {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]]
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
    const l = Math.hypot(n[0], n[1], n[2]) || 1
    const k = lit ? 0.6 + 0.4 * Math.abs((n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]) / l) : 1
    for (const p of [a, b, c, a, c, d]) { this.positions.push(p[0], p[1], p[2]); this.colors.push(tone[0] * k, tone[1] * k, tone[2] * k) }
  }
  tri(a: P3, b: P3, c: P3, tone: RGB): void {
    for (const p of [a, b, c]) { this.positions.push(p[0], p[1], p[2]); this.colors.push(...tone) }
  }
  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, tone: RGB): void {
    const c: P3[] = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]]
    for (const f of [[4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]]) this.quad(c[f[0]], c[f[1]], c[f[2]], c[f[3]], tone)
  }
}

const inRing = (p: V, ring: ReadonlyArray<V>): boolean => {
  let hit = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i], b = ring[j]
    if ((a.y > p.y) !== (b.y > p.y) && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) hit = !hit
  }
  return hit
}

const SCALE = 1000
const toPath = (ring: ReadonlyArray<V>): Array<{ X: number; Y: number }> => ring.map((p) => ({ X: Math.round(p.x * SCALE), Y: Math.round(p.y * SCALE) }))

function clip(op: number, subject: Paths, tool: Paths): Array<{ outer: Paths[number]; holes: Paths }> {
  const c = new ClipperLib.Clipper(), tree = new ClipperLib.PolyTree(), F = ClipperLib.PolyFillType.pftNonZero
  if (subject.length) c.AddPaths(subject, ClipperLib.PolyType.ptSubject, true)
  if (tool.length) c.AddPaths(tool, ClipperLib.PolyType.ptClip, true)
  c.Execute(op, tree, F, F)
  const out: Array<{ outer: Paths[number]; holes: Paths }> = []
  const walk = (nodes: ReturnType<typeof tree.Childs>): void => {
    for (const n of nodes) {
      const holes = n.Childs()
      out.push({ outer: n.Contour(), holes: holes.map((h) => h.Contour()) })
      for (const h of holes) walk(h.Childs())
    }
  }
  walk(tree.Childs())
  return out
}

/** Offsets of a line at both sides, mitred, each point with its own height. */
function ribbon(line: ReadonlyArray<P3>, half: number): Array<{ l: P3; r: P3 }> {
  return line.map((p, i) => {
    const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)]
    const ux = p[0] - a[0], uy = p[1] - a[1], vx = b[0] - p[0], vy = b[1] - p[1]
    const lu = Math.hypot(ux, uy), lv = Math.hypot(vx, vy)
    let nx = -(lu ? uy / lu : 0) - (lv ? vy / lv : 0), ny = (lu ? ux / lu : 0) + (lv ? vx / lv : 0)
    const ln = Math.hypot(nx, ny) || 1
    nx /= ln; ny /= ln
    const side = lu ? [-uy / lu, ux / lu] : [-(vy / (lv || 1)), vx / (lv || 1)]
    const k = half * Math.min(1.8, 1 / Math.max(0.5, nx * side[0] + ny * side[1]))
    return { l: [p[0] + nx * k, p[1] + ny * k, p[2]], r: [p[0] - nx * k, p[1] - ny * k, p[2]] }
  })
}

/** Points no farther apart than `step`, heights between them in line. */
function dense(line: ReadonlyArray<P3>, step: number): P3[] {
  const out: P3[] = [line[0]]
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step))
    for (let k = 1; k <= n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n, a[2] + ((b[2] - a[2]) * k) / n])
  }
  return out
}

/** Without the points that a straight piece does not need, to a hand's breadth. */
function straightened(line: ReadonlyArray<P3>): P3[] {
  const out: P3[] = [line[0]]
  for (let i = 0; i < line.length - 1;) {
    let j = i + 1
    for (let k = i + 2; k < line.length; k++) {
      const a = line[i], b = line[k], l2 = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2 || 1
      const off = (p: P3): boolean => {
        const t = ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / l2
        return Math.hypot(p[0] - a[0] - (b[0] - a[0]) * t, p[1] - a[1] - (b[1] - a[1]) * t) > 0.12 || Math.abs(p[2] - a[2] - (b[2] - a[2]) * t) > 0.12
      }
      if (line.slice(i + 1, k).some(off)) break
      j = k
    }
    out.push(line[j])
    i = j
  }
  return out
}

export function buildStationXray(model: StationModel, opts: StationXrayOptions): StationXray {
  return runToEnd(stationXraySteps(model, opts))
}

/** The same, a little at a time. */
export function* stationXraySteps(model: StationModel, opts: StationXrayOptions): Steps<StationXray> {
  const out = new Shell()
  const counts = { platform: 0, metro: 0, rail: 0 }
  const skip = (x: number, y: number): boolean => opts.skip?.(x, y) ?? false

  // A floor is level whatever the street does over it, and a line goes from the
  // level of one station to that of the next: one smooth datum for all of them.
  const own = model.stations.map((): V[] => [])
  for (const p of model.parts) if (p.station >= 0 && p.part.kind !== 'track') for (const q of p.line) own[p.station].push(opts.toLocal(q))
  yield
  const datums = model.stations.map((s, i) => {
    const c = opts.toLocal(s.centre)
    const pts = own[i]
    const heights = pts.map((p) => opts.groundM(p.x, p.y)).sort((a, b) => a - b)
    return { ...c, z: heights[Math.floor(heights.length / 2)] ?? opts.groundM(c.x, c.y), r: Math.max(0, ...pts.map((p) => Math.hypot(p.x - c.x, p.y - c.y))) }
  })
  const zAt = (p: V, depth: number, station: number): number => {
    const g = opts.groundM(p.x, p.y)
    if (depth <= 0) return g - depth
    let z = g / 150 ** 2, w = 1 / 150 ** 2
    if (station >= 0) { z = datums[station].z; w = 1 } else for (const d of datums) {
      const k = 1 / Math.max(1, Math.hypot(p.x - d.x, p.y - d.y) - d.r) ** 2
      z += d.z * k; w += k
    }
    // The flight from the street starts at the pavement it leaves.
    const t = Math.min(1, depth / 4)
    return g + (z / w - g) * t - depth
  }
  const guess = (s: SolvedPart, level: number): boolean =>
    model.stations[s.station]?.levels.find((l) => l.level === level)?.depth === 'typical'

  const wall = (a: P3, b: P3, tone: RGB, h: number, dashed: boolean, from = 0, dash = DASH_M): void => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (len < 0.05) return
    const nx = (-(b[1] - a[1]) / len) * RIM_M, ny = ((b[0] - a[0]) / len) * RIM_M
    const at = (s: number): P3 => [a[0] + ((b[0] - a[0]) * s) / len, a[1] + ((b[1] - a[1]) * s) / len, a[2] + ((b[2] - a[2]) * s) / len]
    const piece = (s0: number, s1: number): void => {
      const p = at(s0), q = at(s1)
      out.quad(p, q, [q[0], q[1], q[2] + h], [p[0], p[1], p[2] + h], tone)
      out.quad([p[0], p[1], p[2] + h], [q[0], q[1], q[2] + h], [q[0] + nx, q[1] + ny, q[2] + h], [p[0] + nx, p[1] + ny, p[2] + h], tone)
    }
    if (!dashed) { piece(0, len); return }
    for (let s = Math.ceil((from - dash) / (2 * dash)) * 2 * dash - from; s < len; s += 2 * dash) {
      if (s + dash > 0) piece(Math.max(0, s), Math.min(len, s + dash))
    }
  }

  // ── Floors, one per station and level ───────────────────────────────────────
  const underground = (s: SolvedPart): boolean => Math.max(...s.depthM) > 1
  const floors = new Map<string, SolvedPart[]>()
  for (const s of model.parts) {
    if (s.station < 0 || !underground(s)) continue
    if (s.part.kind !== 'corridor' && s.part.kind !== 'hall' && s.part.kind !== 'platform') continue
    const level = Math.max(...s.depthM) - Math.min(...s.depthM) < 0.02
    const k = level ? `${s.station}:${s.from}` : `${s.station}:${s.part.id}`
    const list = floors.get(k)
    if (list) list.push(s); else floors.set(k, [s])
  }
  const doors = model.parts.filter((s) => s.station >= 0 && (s.part.kind === 'stairs' || s.part.kind === 'escalator' || s.part.kind === 'lift'))
    .flatMap((s) => [0, s.line.length - 1].map((i) => ({ ...opts.toLocal(s.line[i]), depth: s.depthM[i], station: s.station, r: (s.part.widthM ?? WIDTH.stairs) / 2 + 0.6 })))
  for (const list of floors.values()) {
    yield
    const first = list[0], depth = first.depthM[0]
    const at = opts.toLocal(first.line[0])
    const FLOOR = mix(levelTone(first.from), [0, 0, 0], 0.12), SIDE = mix(levelTone(first.from), [0, 0, 0], 0.55)
    const sloped = list.length === 1 && Math.max(...first.depthM) - Math.min(...first.depthM) >= 0.02
    if (sloped) {
      const line = dense(first.line.map((p, i): P3 => { const q = opts.toLocal(p); return [q.x, q.y, zAt(q, first.depthM[i], first.station)] }), 6)
      const rib = ribbon(line, (first.part.widthM ?? WIDTH.corridor) / 2)
      for (let i = 1; i < rib.length; i++) {
        if (skip(line[i][0], line[i][1])) continue
        out.quad(rib[i - 1].r, rib[i].r, rib[i].l, rib[i - 1].l, FLOOR)
        wall(rib[i - 1].l, rib[i].l, SIDE, WALL_M, false); wall(rib[i].r, rib[i - 1].r, SIDE, WALL_M, false)
      }
      continue
    }
    const z = zAt(at, depth, first.station), dashed = guess(first, first.from)
    const platforms = list.filter((s) => s.part.kind === 'platform')
    const rings = platforms.map((s) => {
      const pts = s.line.map(opts.toLocal)
      if (s.part.area) return pts
      const rib = ribbon(pts.map((p): P3 => [p.x, p.y, 0]), (s.part.widthM ?? 4) / 2)
      return [...rib.map((r) => ({ x: r.l[0], y: r.l[1] })), ...rib.reverse().map((r) => ({ x: r.r[0], y: r.r[1] }))]
    })
    const walked: Paths = []
    for (const s of list) {
      if (s.part.kind === 'platform') continue
      const pts = s.line.map(opts.toLocal)
      if (pts.some((p) => skip(p.x, p.y))) continue
      if (s.part.area) {
        const path = toPath(pts)
        if (!ClipperLib.Clipper.Orientation(path)) path.reverse()
        walked.push(path)
        continue
      }
      const o = new ClipperLib.ClipperOffset(2, 0.05 * SCALE), wide: Paths = []
      o.AddPaths([toPath(pts)], ClipperLib.JoinType.jtMiter, ClipperLib.EndType.etOpenSquare)
      o.Execute(wide, ((s.part.widthM ?? WIDTH.corridor) / 2) * SCALE)
      walked.push(...wide)
    }
    const solid = rings.map((r) => { const p = toPath(r); if (!ClipperLib.Clipper.Orientation(p)) p.reverse(); return p })
    const back = (p: { X: number; Y: number }): V => ({ x: p.X / SCALE, y: p.Y / SCALE })
    const boxes = rings.map((ring) => ({
      ring, x0: Math.min(...ring.map((p) => p.x)), x1: Math.max(...ring.map((p) => p.x)), y0: Math.min(...ring.map((p) => p.y)), y1: Math.max(...ring.map((p) => p.y)),
    }))
    const here = doors.filter((d) => d.station === first.station && Math.abs(d.depth - depth) < 1)
    const slab = (contour: V[], holes: V[][], top: number, tone: RGB): boolean => {
      let faces: number[][]
      const to2 = (r: V[]): THREE.Vector2[] => r.map((p) => new THREE.Vector2(p.x, p.y))
      try { faces = THREE.ShapeUtils.triangulateShape(to2(contour), holes.map(to2)) } catch { return false }
      const all = [...contour, ...holes.flat()]
      for (const f of faces) out.tri([all[f[0]].x, all[f[0]].y, top], [all[f[1]].x, all[f[1]].y, top], [all[f[2]].x, all[f[2]].y, top], tone)
      return faces.length > 0
    }
    if (walked.length > 0) {
      for (const ex of clip(ClipperLib.ClipType.ctDifference, walked, solid)) {
        const contour = ex.outer.map(back), holes = ex.holes.map((h) => h.map(back))
        if (contour.length < 3 || !slab(contour, holes, z, FLOOR)) continue
        yield
        let edges = 0
        for (const ring of [contour, ...holes]) {
          let run = 0
          for (let i = 0; i < ring.length; i++) {
            if (++edges % 40 === 0) yield
            const a = ring[i], b = ring[(i + 1) % ring.length], len = Math.hypot(b.x - a.x, b.y - a.y)
            out.quad([a.x, a.y, z], [b.x, b.y, z], [b.x, b.y, z - 0.35], [a.x, a.y, z - 0.35], SIDE)
            // Open towards the platform it leads to and where stairs arrive.
            const n = Math.max(1, Math.ceil(len / 0.8)), on = (s: number): V => ({ x: a.x + (b.x - a.x) * s, y: a.y + (b.y - a.y) * s })
            // Only what this edge can reach: a concourse has hundreds of edges and of stairs.
            const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, half = len / 2 + 0.5
            const arrive = here.filter((d) => Math.abs(d.x - mx) < half + d.r && Math.abs(d.y - my) < half + d.r)
            const beside = boxes.filter((q) => mx + half > q.x0 && mx - half < q.x1 && my + half > q.y0 && my - half < q.y1)
            const nearPlatform = (p: V): boolean => beside.some((q) => inRing(p, q.ring))
            const px = (b.y - a.y) / (len || 1), py = -(b.x - a.x) / (len || 1)
            for (let k = 0, from = -1; k <= n; k++) {
              const m = on((k + 0.5) / n)
              const shut = k < n && !arrive.some((d) => Math.hypot(d.x - m.x, d.y - m.y) < d.r)
                && !nearPlatform({ x: m.x + px * 0.3, y: m.y + py * 0.3 }) && !nearPlatform({ x: m.x - px * 0.3, y: m.y - py * 0.3 })
              if (shut && from < 0) from = k
              if (shut || from < 0) continue
              const p = on(from / n), q = on(k / n)
              wall([p.x, p.y, z], [q.x, q.y, z], SIDE, WALL_M, dashed, run + (len * from) / n)
              from = -1
            }
            run += len
          }
        }
      }
    }
    rings.forEach((ring) => {
      if (ring.length < 3 || ring.some((p) => skip(p.x, p.y))) return
      const ccw = THREE.ShapeUtils.area(ring.map((p) => new THREE.Vector2(p.x, p.y))) > 0 ? ring : [...ring].reverse()
      if (!slab(ccw, [], z, mix(PLATFORM, levelTone(first.from), 0.42))) return
      counts.platform++
      for (let i = 0; i < ccw.length; i++) {
        const a = ccw[i], b = ccw[(i + 1) % ccw.length], len = Math.hypot(b.x - a.x, b.y - a.y)
        if (len < 0.02) continue
        out.quad([a.x, a.y, z], [b.x, b.y, z], [b.x, b.y, z - 1.1], [a.x, a.y, z - 1.1], SIDE)
        const nx = (-(b.y - a.y) / len) * 0.4, ny = ((b.x - a.x) / len) * 0.4
        if (len > 3 && inRing({ x: (a.x + b.x) / 2 + nx * 3, y: (a.y + b.y) / 2 + ny * 3 }, ccw)) {
          out.quad([a.x, a.y, z + 0.03], [b.x, b.y, z + 0.03], [b.x + nx, b.y + ny, z + 0.03], [a.x + nx, a.y + ny, z + 0.03], EDGE, false)
        }
      }
    })
  }

  // ── What climbs ─────────────────────────────────────────────────────────────
  let climbed = 0
  for (const s of model.parts) {
    if (++climbed % 40 === 0) yield
    const k = s.part.kind
    if (k === 'lift' && s.station >= 0 && underground(s)) {
      const c = opts.toLocal(s.line[0])
      if (skip(c.x, c.y)) continue
      const top = zAt(c, Math.max(0, s.depthM[0]), s.station) + 2.6, foot = zAt(c, s.depthM[1], s.station)
      for (const x of [-1, 1]) for (const y of [-1, 1]) out.box(c.x + x * 1 - 0.09, c.y + y * 1 - 0.09, foot, c.x + x * 1 + 0.09, c.y + y * 1 + 0.09, top, LIFT)
      for (let z = foot + 2.6; z < top + 0.1; z += 2.6) for (const side of [-1, 1]) {
        out.box(c.x - 1, c.y + side - 0.06, z - 0.12, c.x + 1, c.y + side + 0.06, z, LIFT)
        out.box(c.x + side - 0.06, c.y - 1, z - 0.12, c.x + side + 0.06, c.y + 1, z, LIFT)
      }
      out.box(c.x - 0.85, c.y - 0.85, foot, c.x + 0.85, c.y + 0.85, foot + 2.2, LIFT)
      continue
    }
    if ((k !== 'stairs' && k !== 'escalator') || s.station < 0 || !underground(s)) continue
    const pts = s.line.map(opts.toLocal)
    const line = pts.map((p, i): P3 => [p.x, p.y, zAt(p, s.depthM[i], s.station)])
    const total = pts.reduce((n, p, i) => n + (i ? Math.hypot(p.x - pts[i - 1].x, p.y - pts[i - 1].y) : 0), 0)
    const rise = Math.abs(line[line.length - 1][2] - line[0][2])
    if (total < 0.5) continue
    const half = (s.part.widthM ?? (k === 'stairs' ? WIDTH.stairs : WIDTH.escalator)) / 2
    const tone = k === 'stairs' ? STAIR : MOVING
    const steps = Math.max(1, Math.min(48, Math.round(rise / 0.34)))
    const rib = ribbon(dense(line, total / steps + 1e-6), half)
    for (let i = 1; i < rib.length; i++) {
      const a = rib[i - 1], b = rib[i], mx = (a.l[0] + b.r[0]) / 2, my = (a.l[1] + b.r[1]) / 2
      if (skip(mx, my)) continue
      const z = Math.max(a.l[2], b.l[2]), low = Math.min(a.l[2], b.l[2])
      const tread = (p: P3, h: number): P3 => [p[0], p[1], h]
      out.quad(tread(a.r, low), tread(b.r, low), tread(b.l, low), tread(a.l, low), i % 2 ? tone : [tone[0] * 0.86, tone[1] * 0.86, tone[2] * 0.86])
      const up = b.l[2] > a.l[2] ? b : a
      out.quad(tread(up.r, low), tread(up.l, low), tread(up.l, z), tread(up.r, z), [tone[0] * 0.7, tone[1] * 0.7, tone[2] * 0.7])
      for (const side of ['l', 'r'] as const) {
        const p = a[side], q = b[side]
        out.quad([p[0], p[1], p[2] - 0.5], [q[0], q[1], q[2] - 0.5], [q[0], q[1], q[2] + (k === 'escalator' ? 0.5 : 0.25)], [p[0], p[1], p[2] + (k === 'escalator' ? 0.5 : 0.25)], WALL)
      }
    }
    // Where it meets the street: a frame lying on the pavement.
    for (const end of [0, line.length - 1]) {
      if (s.depthM[end] > 1) continue
      const p = line[end], q = line[end === 0 ? Math.min(1, line.length - 1) : line.length - 2], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1
      if (skip(p[0], p[1])) continue
      const ux = (q[0] - p[0]) / l, uy = (q[1] - p[1]) / l, R = half + 0.5, z = p[2] + 0.25
      const c = (u: number, v: number): P3 => [p[0] + ux * u - uy * v, p[1] + uy * u + ux * v, z]
      const F = 0.32, L = 4.2
      out.quad(c(-0.5, -R), c(-0.5 + F, -R), c(-0.5 + F, R), c(-0.5, R), MOUTH, false)
      for (const v of [-R, R - F]) out.quad(c(-0.5, v), c(L, v), c(L, v + F), c(-0.5, v + F), MOUTH, false)
      out.quad(c(L, -R), c(L + F, -R), c(L + F, R), c(L, R), MOUTH, false)
    }
  }

  // ── Tracks ──────────────────────────────────────────────────────────────────
  for (const s of model.parts) {
    if (s.part.kind !== 'track' || !s.part.under) continue
    if (++climbed % 20 === 0) yield
    const system = s.part.system ?? 'rail'
    const line = straightened(s.line.map((p, i): P3 => { const q = opts.toLocal(p); return [q.x, q.y, zAt(q, s.depthM[i], -1)] }))
    const rib = ribbon(line, WIDTH.track / 2), steel = [ribbon(line, 0.82), ribbon(line, 0.66)]
    let run = 0, drawn = false
    for (let i = 1; i < line.length; i++) {
      const len = Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1])
      if (len > 0.02 && !skip((line[i][0] + line[i - 1][0]) / 2, (line[i][1] + line[i - 1][1]) / 2)) {
        const a = rib[i - 1], b = rib[i], up = (p: P3): P3 => [p[0], p[1], p[2] + 0.12]
        out.quad(a.r, b.r, b.l, a.l, BALLAST)
        for (const e of ['l', 'r'] as const) out.quad(up(steel[0][i - 1][e]), up(steel[0][i][e]), up(steel[1][i][e]), up(steel[1][i - 1][e]), RAIL, false)
        const broken = s.order === 'typical'
        // No wall beside a platform, nor between two tracks of one box.
        for (const [p, q] of [[a.l, b.l], [b.r, a.r]] as const) wall(p, q, LINE[system], 0.6, broken, run, TRACK_DASH_M)
        drawn = true
      }
      run += len
    }
    if (drawn) counts[system]++
  }

  // ── The depth rod, at the mouth nearest the middle of each station ──────────
  const tags: DepthTag[] = []
  model.stations.forEach((s, i) => {
    if (!s.levels.some((l) => l.platform) || s.links.length === 0) return
    let best: { x: number; y: number; d: number } | null = null
    for (const p of model.parts) {
      if (p.station !== i || Math.min(...p.depthM) > 1 || (p.part.kind !== 'stairs' && p.part.kind !== 'escalator' && p.part.kind !== 'lift')) continue
      const q = opts.toLocal(p.line[p.depthM[0] <= p.depthM[p.depthM.length - 1] ? 0 : p.line.length - 1]), d = Math.hypot(q.x - datums[i].x, q.y - datums[i].y)
      // Inside the project's own plan its model speaks: the next mouth along carries the rod.
      if ((!best || d < best.d) && !skip(q.x + 2.6, q.y + 2.6)) best = { x: q.x + 2.6, y: q.y + 2.6, d }
    }
    if (!best) return
    const { x, y } = best
    let from = opts.groundM(x, y)
    let shown = Infinity
    for (const l of s.levels) {
      const to = datums[i].z - l.depthM, dashed = l.depth === 'typical', tone = levelTone(l.level)
      for (let z = from; z > to; z -= dashed ? 1 : 200) out.box(x - 0.09, y - 0.09, dashed ? Math.max(to, z - 0.5) : to, x + 0.09, y + 0.09, z, tone)
      out.box(x - 0.7, y - 0.7, to, x + 0.7, y + 0.7, to + 0.12, tone)
      // A mezzanine a step under the street needs no plate of its own over the next one's.
      if ((shown - to < 3 || !Number.isInteger(l.level)) && !l.platform) { from = to; continue }
      shown = to
      tags.push({ at: [x, y, to + 1.6], level: l.level, ...(l.floor ? { floor: l.floor } : {}), depthM: l.depthM, guess: dashed })
      from = to
    }
  })
  return { positions: out.positions, colors: out.colors, tags, counts }
}
