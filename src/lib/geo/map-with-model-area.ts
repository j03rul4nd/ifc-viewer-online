// ─── map-with-model-area ──────────────────────────────────────────────────────
// The ground the detailed district covers.
//
// It was a square of 1.4 km round the anchor, whatever the model. A road or a
// railway of three kilometres stood in its city at one point and crossed bare
// map for the rest. Here the district follows the model: a strip along its plan,
// asked for in the SAME single Overpass query (a polygon instead of a box) and
// never more ground than a device's budget pays for. A model that fits in the
// square gets the square, unchanged.
//
// It also answers how far the district reaches when a heavy model leaves less
// room for it (map-with-model): the features are cut from what is held, so no
// change of size asks anybody for anything.
//
// Plan metres from the anchor: x east, y north. PURE.

import type { LatLonPoint, OsmFeature } from './osm-features'
import type { LatLonBox } from './district-blocks'
import { FULL_HALF_M } from './map-with-model'

export interface PlanPoint { x: number; y: number }

export interface DistrictArea {
  /** Covered squares, metres from the anchor. One, or the cells of a strip. */
  boxes: ReadonlyArray<{ x0: number; y0: number; x1: number; y1: number }>
  /** What to ask Overpass for when it is a strip; null = the square. */
  outline: PlanPoint[] | null
  /** Overall reach from the anchor, for the relief under it. */
  reachM: number
  /** Square metres. */
  areaM2: number
}

/** A model that comes closer than this to the square's edge needs a strip. */
const EDGE_M = 180
/** Most ground a strip may cover: twice the square's. */
export const MAX_STRIP_M2 = 2 * (2 * FULL_HALF_M) ** 2
/** Narrower than this a street beside the model has no other side. */
const MIN_STRIP_HALF_M = 140
const CELL_M = 100
/** One sample of the model's middle line each so many metres. */
const STEP_M = 150

export function squareArea(halfM = FULL_HALF_M): DistrictArea {
  return { boxes: [{ x0: -halfM, y0: -halfM, x1: halfM, y1: halfM }], outline: null, reachM: halfM, areaM2: (2 * halfM) ** 2 }
}

/** Does this plan leave the usual square? */
export function needsStrip(plan: ReadonlyArray<ReadonlyArray<PlanPoint>>, halfM = FULL_HALF_M): boolean {
  return plan.some((ring) => ring.some((p) => Math.max(Math.abs(p.x), Math.abs(p.y)) > halfM - EDGE_M))
}

/** Points along the edges, not the corners alone: a box has four, a kilometre apart. */
function edgePoints(plan: ReadonlyArray<ReadonlyArray<PlanPoint>>, every: number): PlanPoint[] {
  const pts: PlanPoint[] = []
  for (const ring of plan) for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length]
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / every))
    for (let k = 0; k < n; k++) pts.push({ x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n })
  }
  return pts
}

/**
 * The model's middle line: along its longest direction, the middle of its plan
 * at each step. Right for what is long (a road, a line, a bridge) and bends; a
 * loop comes out as the line through its middle, inside a strip wide enough.
 */
export function middleLine(plan: ReadonlyArray<ReadonlyArray<PlanPoint>>, step = STEP_M): PlanPoint[] {
  const pts = edgePoints(plan, step / 3)
  if (pts.length === 0) return []
  let mx = 0, my = 0
  for (const p of pts) { mx += p.x; my += p.y }
  mx /= pts.length; my /= pts.length
  let xx = 0, xy = 0, yy = 0
  for (const p of pts) { const x = p.x - mx, y = p.y - my; xx += x * x; xy += x * y; yy += y * y }
  const turn = 0.5 * Math.atan2(2 * xy, xx - yy), c = Math.cos(turn), s = Math.sin(turn)
  const along = pts.map((p) => ({ a: (p.x - mx) * c + (p.y - my) * s, o: -(p.x - mx) * s + (p.y - my) * c }))
  let lo = Infinity, hi = -Infinity
  for (const p of along) { lo = Math.min(lo, p.a); hi = Math.max(hi, p.a) }
  const n = Math.max(1, Math.round((hi - lo) / step))
  const out: PlanPoint[] = []
  const back = (a: number, o: number): PlanPoint => ({ x: mx + a * c - o * s, y: my + a * s + o * c })
  for (let i = 0; i <= n; i++) {
    const a = lo + ((hi - lo) * i) / n
    let min = Infinity, max = -Infinity
    for (const p of along) if (Math.abs(p.a - a) <= (hi - lo) / n / 2 + 1) { min = Math.min(min, p.o); max = Math.max(max, p.o) }
    if (min <= max) out.push(back(a, (min + max) / 2))
  }
  return out
}

const toSegment = (p: PlanPoint, a: PlanPoint, b: PlanPoint): number => {
  const dx = b.x - a.x, dy = b.y - a.y, l = dx * dx + dy * dy
  const t = l ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l)) : 0
  return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t)
}
const toLine = (p: PlanPoint, line: ReadonlyArray<PlanPoint>): number => {
  let d = Math.hypot(p.x - line[0].x, p.y - line[0].y)
  for (let i = 1; i < line.length; i++) d = Math.min(d, toSegment(p, line[i - 1], line[i]))
  return d
}
const lengthOf = (l: ReadonlyArray<PlanPoint>): number => l.reduce((n, p, i) => (i ? n + Math.hypot(p.x - l[i - 1].x, p.y - l[i - 1].y) : 0), 0)

/**
 * Is that line what the model is? A campus is wide, a file with one stray object
 * a kilometre off is mostly nothing in between, and a box round a diagonal says
 * nothing of where it runs: all three are better served by the square.
 */
function isLong(plan: ReadonlyArray<ReadonlyArray<PlanPoint>>, line: ReadonlyArray<PlanPoint>, half: number): boolean {
  const pts = edgePoints(plan, STEP_M / 3)
  if (pts.filter((p) => toLine(p, line) <= half).length < 0.7 * pts.length) return false
  let gap = 0
  for (let i = 1; i < line.length; i++) { const d = Math.hypot(line[i].x - line[i - 1].x, line[i].y - line[i - 1].y); if (d > 3 * STEP_M) gap += d }
  return gap < 0.3 * lengthOf(line)
}

/** The part of a line within `most` metres of road, round the point nearest the anchor. */
function keepNear(line: PlanPoint[], most: number): PlanPoint[] {
  if (lengthOf(line) <= most) return line
  let at = 0
  line.forEach((p, i) => { if (Math.hypot(p.x, p.y) < Math.hypot(line[at].x, line[at].y)) at = i })
  let i = at, j = at, n = 0
  for (;;) {
    const back = i > 0 ? Math.hypot(line[i].x - line[i - 1].x, line[i].y - line[i - 1].y) : Infinity
    const on = j < line.length - 1 ? Math.hypot(line[j + 1].x - line[j].x, line[j + 1].y - line[j].y) : Infinity
    const next = Math.min(back, on)
    if (n + next > most) break
    n += next
    // Both ways in turn, so the anchor stays in the middle of what is drawn.
    if (at - i <= j - at ? back < Infinity : on === Infinity) i--; else j++
  }
  return line.slice(i, j + 1)
}

/** A ring round a line at a distance, for the query: every covered cell lies inside it. */
function ringRound(line: ReadonlyArray<PlanPoint>, half: number): PlanPoint[] {
  const left: PlanPoint[] = [], right: PlanPoint[] = []
  line.forEach((p, i) => {
    const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)]
    const l = Math.hypot(b.x - a.x, b.y - a.y) || 1, ux = (b.x - a.x) / l, uy = (b.y - a.y) / l
    const end = i === 0 ? -half : i === line.length - 1 ? half : 0
    const x = p.x + ux * end, y = p.y + uy * end
    left.push({ x: x - uy * half, y: y + ux * half })
    right.push({ x: x + uy * half, y: y - ux * half })
  })
  return [...left, ...right.reverse()]
}

/**
 * The ground for a model with this plan. `share` is the map's part of the
 * device (0 to 1): a strip gets narrower first and shorter only after. Nothing is
 * built further than `reach` from the anchor, where the measured relief ends.
 */
export function districtArea(plan: ReadonlyArray<ReadonlyArray<PlanPoint>>, share = 1, reach = Infinity): DistrictArea {
  if (!needsStrip(plan)) return squareArea()
  const whole = middleLine(plan)
  if (whole.length < 2) return squareArea()
  const most = MAX_STRIP_M2 * Math.max(0.25, Math.min(1, share))
  const half = Math.max(MIN_STRIP_HALF_M, Math.min(400, most / (2 * Math.max(1, lengthOf(whole) + 600))))
  if (!isLong(plan, whole, half)) return squareArea()
  const line = keepNear(whole.filter((p) => Math.max(Math.abs(p.x), Math.abs(p.y)) <= reach), Math.max(600, most / (2 * half) - 2 * half))
  if (line.length < 2) return squareArea()
  // Rows of cells joined end to end: few boxes, and the far city is told each of them.
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
  for (const p of line) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y) }
  const i0 = Math.floor((x0 - half) / CELL_M), i1 = Math.ceil((x1 + half) / CELL_M)
  const j0 = Math.floor((y0 - half) / CELL_M), j1 = Math.ceil((y1 + half) / CELL_M)
  const boxes: Array<{ x0: number; y0: number; x1: number; y1: number }> = []
  let areaM2 = 0
  for (let j = j0; j < j1; j++) {
    let from: number | null = null
    for (let i = i0; i <= i1; i++) {
      const inside = i < i1 && Math.max(Math.abs(i), Math.abs(i + 1), Math.abs(j), Math.abs(j + 1)) * CELL_M <= reach && toLine({ x: (i + 0.5) * CELL_M, y: (j + 0.5) * CELL_M }, line) <= half
      if (inside) { from ??= i; continue }
      if (from === null) continue
      const b = { x0: from * CELL_M, y0: j * CELL_M, x1: i * CELL_M, y1: (j + 1) * CELL_M }
      const above = boxes.find((o) => o.y1 === b.y0 && o.x0 === b.x0 && o.x1 === b.x1)
      if (above) above.y1 = b.y1; else boxes.push(b)
      areaM2 += (b.x1 - b.x0) * CELL_M
      from = null
    }
  }
  const reachM = Math.max(...boxes.map((b) => Math.max(-b.x0, b.x1, -b.y0, b.y1)))
  return { boxes, outline: ringRound(line, half + CELL_M), reachM, areaM2 }
}

const M_PER_LAT = 111_320

export function toLatLon(p: PlanPoint, at: LatLonPoint): LatLonPoint {
  return { lat: at.lat + p.y / M_PER_LAT, lon: at.lon + p.x / (M_PER_LAT * Math.cos((at.lat * Math.PI) / 180)) }
}
export function toPlan(p: LatLonPoint, at: LatLonPoint): PlanPoint {
  return { x: (p.lon - at.lon) * M_PER_LAT * Math.cos((at.lat * Math.PI) / 180), y: (p.lat - at.lat) * M_PER_LAT }
}

/** The covered ground as boxes of the map. */
export function areaBoxes(area: DistrictArea, at: LatLonPoint): LatLonBox[] {
  return area.boxes.map((b) => {
    const sw = toLatLon({ x: b.x0, y: b.y0 }, at), ne = toLatLon({ x: b.x1, y: b.y1 }, at)
    return { south: sw.lat, west: sw.lon, north: ne.lat, east: ne.lon }
  })
}

/** The covered ground drawn in to `halfM`: what a smaller share leaves of it. */
export function shrinkArea(area: DistrictArea, halfM: number): DistrictArea {
  if (halfM >= FULL_HALF_M) return area
  if (!area.outline) return squareArea(halfM)
  return area   // a strip was sized for its share when it was asked for
}

/**
 * The features on that ground. Whatever touches it stays, as the far city leaves
 * out whatever touches it: a building on the line is drawn once, and whole.
 */
export function trimToArea(features: ReadonlyArray<OsmFeature>, boxes: ReadonlyArray<LatLonBox>): OsmFeature[] {
  return features.filter((f) => {
    if (f.isSea) return true
    let s = Infinity, n = -Infinity, w = Infinity, e = -Infinity
    const at = f.ring && f.ring.length ? f.ring : f.point ? [f.point] : []
    if (at.length === 0) return true
    for (const p of at) { s = Math.min(s, p.lat); n = Math.max(n, p.lat); w = Math.min(w, p.lon); e = Math.max(e, p.lon) }
    return boxes.some((b) => s <= b.north && n >= b.south && w <= b.east && e >= b.west)
  })
}

/** The strip as Overpass writes a polygon, or null for the usual box. */
export function overpassPolygon(area: DistrictArea, at: LatLonPoint): string | null {
  if (!area.outline) return null
  return area.outline.map((p) => { const q = toLatLon(p, at); return `${q.lat.toFixed(5)} ${q.lon.toFixed(5)}` }).join(' ')
}
