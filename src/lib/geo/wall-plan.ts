// ─── wall-plan ────────────────────────────────────────────────────────────────
// What a wall of the map is made of, and which side of a retaining wall is the high one.
//
// The map says `wall=noise_barrier` or `material=brick` on some and nothing on most: then it
// is the usual one of its kind. A retaining wall is as high as the ground it holds: the
// difference of level between its two sides, read a little off it on each. The elevation
// spreads that step over 10 or 20 metres of slope, and a wall drawn in the middle of a slope
// holds nothing: `heldGround` gives the step back to the ground, high right behind the wall
// and low right in front of it.
//
// PURE: metres in a local plane, metres of elevation.

import type { FeatureStyle } from './osm-features'
import type { WallPattern } from './wall-material'
import { variate } from './feature-variation'

export interface P { x: number; y: number }
type C = readonly [number, number, number]

export interface WallSpec {
  pattern: WallPattern
  tone: C
  thickM: number
  heightM: number
  /** Coping: how far it hangs over each face, and how deep it is. */
  coping?: { overM: number; deepM: number; tone: C }
  /** Real posts, metres apart, as wide as this and this much higher than the wall. Railings and mesh have theirs in the shader. */
  posts?: { everyM: number; wideM: number; overM: number; tone: C }
  merlons?: boolean
  /** A ridge of tiles along it, how far it hangs over each face and how high it rises; a stone foot; and white lines along the plaster. */
  tiles?: { overM: number; riseM: number; footM: number; lines: number }
  glass?: boolean
  /** The height is nobody's: the usual one of the kind. */
  estimated: boolean
}

const RENDER: ReadonlyArray<C> = [[0.52, 0.46, 0.36], [0.56, 0.53, 0.47], [0.50, 0.42, 0.33], [0.47, 0.46, 0.43]]
const CONCRETE: C = [0.43, 0.42, 0.39], STONE: C = [0.42, 0.37, 0.29], BRICK: C = [0.36, 0.17, 0.11], TIMBER: C = [0.30, 0.22, 0.14]
const IRON: C = [0.11, 0.13, 0.12], GALVA: C = [0.40, 0.42, 0.43], COPING: C = [0.52, 0.50, 0.45], ACOUSTIC: C = [0.30, 0.36, 0.31]

/** Metres, where the map gives none. */
export const USUAL_HEIGHT_M: Record<string, number> = { fence: 1.6, wall: 2.0, hedge: 1.3, retaining_wall: 1.2, guard_rail: 0.75, city_wall: 6, handrail: 1.0 }

export function wallSpec(style: Pick<FeatureStyle, 'barrier' | 'barrierHeightM' | 'fenceType' | 'wallType' | 'roofedWall'>, id: string, usualM?: number): WallSpec {
  const kind = style.barrier ?? 'fence', said = `${style.fenceType ?? ''} ${style.wallType ?? ''}`.toLowerCase()
  const estimated = style.barrierHeightM === undefined, h = (own: number): number => style.barrierHeightM ?? usualM ?? own
  const own = USUAL_HEIGHT_M[kind] ?? 1.5
  const cope = { overM: 0.04, deepM: 0.09, tone: COPING }
  if (kind === 'hedge') return { pattern: 'leaves', tone: [0.15, 0.24, 0.10], thickM: 0.9, heightM: h(own), estimated }
  if (kind === 'guard_rail') return { pattern: 'plain', tone: [0.55, 0.57, 0.58], thickM: 0.3, heightM: h(own), posts: { everyM: 4, wideM: 0.11, overM: -0.05, tone: GALVA }, estimated }
  if (kind === 'handrail') return { pattern: 'band', tone: GALVA, thickM: 0.05, heightM: h(own), estimated }
  if (kind === 'city_wall') return { pattern: 'stone', tone: [0.45, 0.37, 0.26], thickM: 1.6, heightM: h(own), merlons: h(own) >= 4, coping: { overM: 0.02, deepM: 0.12, tone: [0.45, 0.38, 0.28] }, estimated }
  if (kind === 'fence') {
    const tall = h(own)
    if (/chain|mesh|barbed|electric|\bwire\b/.test(said)) return { pattern: 'chain', tone: GALVA, thickM: 0.05, heightM: h(2), estimated }
    if (/split_rail|pole|post|ranch|paling_open/.test(said)) return { pattern: 'rails', tone: TIMBER, thickM: 0.1, heightM: style.barrierHeightM ?? Math.min(tall, 1.15), posts: { everyM: 2.4, wideM: 0.12, overM: 0.08, tone: TIMBER }, estimated }
    if (/glass/.test(said)) return { pattern: 'plain', tone: [0.55, 0.66, 0.66], thickM: 0.03, heightM: style.barrierHeightM ?? Math.min(tall, 1.3), glass: true, posts: { everyM: 1.5, wideM: 0.05, overM: 0.02, tone: GALVA }, estimated }
    if (/corrugated|sheet|panel_metal/.test(said)) return { pattern: 'sheet', tone: [0.42, 0.45, 0.46], thickM: 0.06, heightM: h(2), estimated }
    if (/wood|panel|paling|picket|bamboo|wattle/.test(said) && !/railing/.test(said)) return { pattern: 'boards', tone: TIMBER, thickM: 0.06, heightM: tall, posts: { everyM: 2.4, wideM: 0.1, overM: 0.05, tone: TIMBER }, estimated }
    if (/concrete/.test(said)) return { pattern: 'precast', tone: CONCRETE, thickM: 0.14, heightM: tall, coping: { ...cope, overM: 0.02 }, estimated }
    return { pattern: 'railing', tone: IRON, thickM: 0.04, heightM: tall, estimated }
  }
  if (style.roofedWall && kind === 'wall') {
    const boards = style.roofedWall === 'boards', lined = style.roofedWall === 'lined', tall = h(boards ? 1.9 : 2.3)
    return { pattern: boards ? 'boards' : 'plain', tone: boards ? [0.115, 0.080, 0.055] : lined ? [0.50, 0.36, 0.19] : variate(id, 7) < 0.6 ? [0.62, 0.60, 0.54] : [0.52, 0.40, 0.23], thickM: boards ? 0.22 : 0.62, heightM: tall, tiles: { overM: boards ? 0.26 : 0.36, riseM: boards ? 0.24 : 0.36, footM: 0.38, lines: lined ? 5 : 0 }, estimated }
  }
  // Walls. What it is made of: its tags, else the usual one.
  if (/noise|acoustic|sound/.test(said)) {
    const posts = { everyM: 4, wideM: 0.22, overM: 0.05, tone: GALVA }, tall = h(4)
    if (/brick/.test(said)) return { pattern: 'brick', tone: BRICK, thickM: 0.3, heightM: tall, coping: cope, estimated }
    if (/concrete|stone/.test(said)) return { pattern: 'precast', tone: CONCRETE, thickM: 0.2, heightM: tall, posts, estimated }
    if (/wood|timber/.test(said)) return { pattern: 'boards', tone: TIMBER, thickM: 0.14, heightM: tall, posts, estimated }
    if (/glass|plexi|acryl/.test(said)) return { pattern: 'plain', tone: [0.55, 0.66, 0.66], thickM: 0.04, heightM: tall, posts, glass: true, estimated }
    return { pattern: 'acoustic', tone: ACOUSTIC, thickM: 0.12, heightM: tall, posts, estimated }
  }
  if (/jersey/.test(said)) return { pattern: 'precast', tone: CONCRETE, thickM: 0.4, heightM: h(0.85), estimated }
  if (/gabion/.test(said)) return { pattern: 'gabion', tone: [0.47, 0.45, 0.41], thickM: 1, heightM: h(kind === 'wall' ? 1 : own), estimated }
  const held = kind === 'retaining_wall', thickM = held ? 0.45 : 0.3
  if (/brick/.test(said)) return { pattern: 'brick', tone: BRICK, thickM, heightM: h(own), coping: cope, estimated }
  if (/wood|timber/.test(said)) return { pattern: 'boards', tone: TIMBER, thickM: held ? 0.2 : 0.1, heightM: h(own), estimated }
  if (/metal|steel/.test(said)) return { pattern: 'sheet', tone: [0.40, 0.42, 0.42], thickM: 0.08, heightM: h(own), estimated }
  if (/stone|masonry|marble|castle|granite/.test(said)) return { pattern: 'stone', tone: STONE, thickM: thickM + 0.1, heightM: h(own), coping: /dry/.test(said) ? undefined : cope, estimated }
  if (/concrete|block/.test(said)) return { pattern: held ? 'cast' : 'precast', tone: CONCRETE, thickM, heightM: h(own), coping: held ? cope : undefined, estimated }
  // Untagged: a retaining wall in a city is concrete or stone, a garden wall is rendered.
  if (held) return variate(id, 6) > 0.55 ? { pattern: 'stone', tone: STONE, thickM: 0.5, heightM: h(own), coping: cope, estimated } : { pattern: 'cast', tone: CONCRETE, thickM, heightM: h(own), coping: cope, estimated }
  return { pattern: 'render', tone: RENDER[Math.floor(variate(id, 7) * RENDER.length) % RENDER.length], thickM, heightM: h(own), coping: cope, estimated }
}

export interface WallPoint extends P {
  /** Mitred normal, to the left of the line: an offset along it stays parallel to both sides. */
  nx: number; ny: number
  /** Metres along. */
  s: number
}

/** The line with points no further apart than `step`, its corners kept, and mitred normals. */
export function wallLine(raw: ReadonlyArray<P>, step: number): WallPoint[] {
  const line: P[] = []
  for (const p of raw) if (!line.length || Math.hypot(p.x - line[line.length - 1].x, p.y - line[line.length - 1].y) > 0.08) line.push(p)
  if (line.length < 2) return []
  const closed = line.length > 3 && Math.hypot(line[0].x - line[line.length - 1].x, line[0].y - line[line.length - 1].y) < 0.1
  const n = line.length, dir = (i: number): P => { const a = line[i], b = line[i + 1], l = Math.hypot(b.x - a.x, b.y - a.y); return { x: (b.x - a.x) / l, y: (b.y - a.y) / l } }
  const mitre = (i: number): P => {
    const a = i > 0 ? dir(i - 1) : closed ? dir(n - 2) : dir(0), b = i < n - 1 ? dir(i) : closed ? dir(0) : dir(n - 2)
    const x = -(a.y + b.y), y = a.x + b.x, l = Math.hypot(x, y)
    if (l < 0.2) return { x: -b.y, y: b.x }
    // As long as both sides need, and no spike at a sharp corner.
    const k = Math.min(2.2, 1 / Math.max(0.05, (x * -b.y + y * b.x) / l))
    return { x: (x / l) * k, y: (y / l) * k }
  }
  const out: WallPoint[] = []
  let s = 0
  for (let i = 0; i < n; i++) {
    const m = mitre(i)
    out.push({ ...line[i], nx: m.x, ny: m.y, s })
    if (i === n - 1) break
    const b = line[i + 1], l = Math.hypot(b.x - line[i].x, b.y - line[i].y), d = dir(i), k = Math.ceil(l / step)
    for (let j = 1; j < k; j++) out.push({ x: line[i].x + (d.x * l * j) / k, y: line[i].y + (d.y * l * j) / k, nx: -d.y, ny: d.x, s: s + (l * j) / k })
    s += l
  }
  return out
}

/** The two levels at each point of a retaining wall. */
export interface HeldWall { pts: WallPoint[]; side: 1 | -1; hi: number[]; lo: number[]; /** Median difference, metres. */ dropM: number }

/** Below this a wall has nothing to hold in the relief, metres. */
export const HOLDS_FROM_M = 0.5
/** Higher than this and it is a cliff of the raster's, not a wall. */
const MOST_HELD_M = 14

const median = (v: number[]): number => [...v].sort((a, b) => a - b)[v.length >> 1] ?? 0

/** The high side and both levels, read `off` metres from the wall; the least and the most of the way there. */
export function readHeld(pts: WallPoint[], groundM: (x: number, y: number) => number, off: number, smoothBy = 2): HeldWall | null {
  if (pts.length < 2) return null
  const at = (p: WallPoint, k: number, best: (a: number, b: number) => number): number => {
    const l = Math.hypot(p.nx, p.ny) || 1
    let v = NaN
    for (const d of [0.5, 1]) { const z = groundM(p.x + (p.nx / l) * k * off * d, p.y + (p.ny / l) * k * off * d); v = Number.isNaN(v) ? z : best(v, z) }
    return v
  }
  const mean = (k: number): number[] => pts.map((p) => at(p, k, (a, b) => (a + b) / 2))
  const L = mean(1), R = mean(-1), diff = median(L.map((v, i) => v - R[i]))
  if (!Number.isFinite(diff)) return null
  // Lower on the right of its line, where the relief does not say: the map's own convention.
  const side: 1 | -1 = Math.abs(diff) < 0.25 || diff > 0 ? 1 : -1
  let hi = pts.map((p) => at(p, side, Math.max)), lo = pts.map((p) => at(p, -side as 1 | -1, Math.min))
  const even = (v: number[]): number[] => v.map((_, i) => { let s = 0, n = 0; for (let k = Math.max(0, i - smoothBy); k <= Math.min(v.length - 1, i + smoothBy); k++) { s += v[k]; n++ } return s / n })
  hi = even(hi); lo = even(lo)
  hi = hi.map((v, i) => Math.min(Math.max(v, lo[i]), lo[i] + MOST_HELD_M))
  return { pts, side, hi, lo, dropM: median(hi.map((v, i) => v - lo[i])) }
}

/** Full correction this close to the wall, metres, and none from `BAND_M`. */
const FULL_M = 2.8, BAND_M = 5.5
/** Where the ground's own levels are read for the correction. */
export const READ_AT_M = 5.5

/**
 * The ground as retaining walls hold it: high behind them, low in front. Only what the relief
 * already shows is steepened. `cellM`: the ground mesh's own step, which the drop needs.
 */
export function heldGround(walls: ReadonlyArray<HeldWall>, cellM: number): ((x: number, y: number, h: number) => number) | null {
  const mine = walls.filter((w) => w.dropM >= HOLDS_FROM_M)
  if (mine.length === 0) return null
  const CELL = 12, grid = new Map<string, number[]>(), segs: Array<{ w: HeldWall; i: number }> = []
  for (const w of mine) for (let i = 1; i < w.pts.length; i++) {
    const a = w.pts[i - 1], b = w.pts[i], id = segs.push({ w, i }) - 1
    for (let cx = Math.floor((Math.min(a.x, b.x) - BAND_M) / CELL); cx <= Math.floor((Math.max(a.x, b.x) + BAND_M) / CELL); cx++)
      for (let cy = Math.floor((Math.min(a.y, b.y) - BAND_M) / CELL); cy <= Math.floor((Math.max(a.y, b.y) + BAND_M) / CELL); cy++) {
        const k = `${cx},${cy}`, l = grid.get(k)
        if (l) l.push(id); else grid.set(k, [id])
      }
  }
  // The cell that holds the drop lies behind the wall, under its coping and the first step.
  const edge = Math.min(0.9, cellM * 0.4)
  return (x, y, h) => {
    const near = grid.get(`${Math.floor(x / CELL)},${Math.floor(y / CELL)}`)
    if (!near) return h
    let best = BAND_M, signed = 0, hi = 0, lo = 0
    for (const id of near) {
      const { w, i } = segs[id], a = w.pts[i - 1], b = w.pts[i], dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy || 1
      const raw = ((x - a.x) * dx + (y - a.y) * dy) / l2, t = Math.max(0, Math.min(1, raw))
      // Past its two ends a wall holds nothing.
      if ((i === 1 && raw < 0) || (i === w.pts.length - 1 && raw > 1)) continue
      const d = Math.hypot(x - a.x - dx * t, y - a.y - dy * t)
      if (d >= best) continue
      best = d; signed = (dx * (y - a.y) - dy * (x - a.x) >= 0 ? d : -d) * w.side
      hi = w.hi[i - 1] + (w.hi[i] - w.hi[i - 1]) * t; lo = w.lo[i - 1] + (w.lo[i] - w.lo[i - 1]) * t
    }
    if (best >= BAND_M) return h
    const k = best <= FULL_M ? 1 : 1 - (best - FULL_M) / (BAND_M - FULL_M)
    return signed > edge ? h + (Math.max(hi, h) - h) * k : h + (Math.min(lo, h) - h) * k
  }
}
