// ─── stream-bed ───────────────────────────────────────────────────────────────
// A STREAM THAT RUNS ONLY AFTER RAIN IS A BED OF STONES, NOT A BLUE LINE.
//
// Round the Mediterranean, and wherever summers are dry, the map has most small streams as
// `intermittent=yes`. Drawn as water they were three metres of flat blue across a dry hillside.
// The tag says what is there most days: a bed of gravel, wandering in width, with stones in it
// and cane along it, a little below the land beside it.
//
// The course and the tag are the map's. The depth, the stones and the cane are ESTIMATES: a grid
// of ten to twenty five metres does not have a gully three metres wide. Where it does show one,
// nothing more is dug.
//
// PURE: metres in, metres out.

import { variate } from './feature-variation'
import { latLonToNormalized, metresToNormalized } from './geo-math'
import type { LatLonPoint, OsmFeature } from './osm-features'

export interface P { x: number; y: number }

/** Courses that dry out; a river or a canal that does is an area of its own. */
const SMALL = new Set(['stream', 'ditch', 'drain', 'brook'])
const NOT_ALWAYS = new Set(['yes', 'dry', 'spring', 'winter', 'summer', 'autumn', 'wet_season', 'dry_season'])

/** Does the map say that this small stream is dry part of the year? */
export function isDryCourse(tags: Record<string, string> | undefined): boolean {
  const t = tags ?? {}
  return SMALL.has(t['waterway'] ?? '') && (t['intermittent'] === 'yes' || t['ephemeral'] === 'yes' || NOT_ALWAYS.has(t['seasonal'] ?? ''))
}

/** Gravel and dust of a dry bed, linear. */
export const DRY_BED_TONE: [number, number, number] = [0.262, 0.226, 0.170]

/** How far below the land beside it, metres, and the run of its banks for each metre up. */
export const GULLY_M = 1.1, GULLY_RUN = 2
/** The land beside it is looked at so far out, metres. */
const BESIDE_M = 11
/** Nothing is dug this near a street or a wall, metres; from there it goes down as a bank does. */
const ROOM_M = 0.8
/** Dug this far from the model: beyond it a metre is not seen. */
const REACH_M = 900
const STEP_M = 4

const hyp = Math.hypot

/** The line with a point every few metres. */
export function dense(line: ReadonlyArray<P>, step = STEP_M): P[] {
  const out: P[] = line.length ? [{ ...line[0] }] : []
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i], n = Math.max(1, Math.round(hyp(b.x - a.x, b.y - a.y) / step))
    for (let k = 1; k <= n; k++) out.push({ x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n })
  }
  return out
}

/** Half the width of the bed at each point: it swells and narrows as it goes. */
export function bedHalves(line: ReadonlyArray<P>, widthM: number, key: string): number[] {
  const a = variate(key, 91) * 6.28, b = variate(key, 92) * 6.28
  let s = 0
  return line.map((p, i) => {
    if (i) s += hyp(p.x - line[i - 1].x, p.y - line[i - 1].y)
    return (widthM / 2) * (1 + 0.24 * Math.sin(s / 6.5 + a) + 0.18 * Math.sin(s / 2.9 + b))
  })
}

/** The outline of the bed, or null where the line is a point. */
export function bedOutline(line: ReadonlyArray<LatLonPoint>, widthM: number, key: string): LatLonPoint[] | null {
  if (line.length < 2 || !(widthM > 0)) return null
  const o = line[0], ky = 111_132, kx = 111_320 * Math.max(0.01, Math.cos((o.lat * Math.PI) / 180))
  const pts = dense(line.map((p) => ({ x: (p.lon - o.lon) * kx, y: (p.lat - o.lat) * ky }))), half = bedHalves(pts, widthM, key)
  const left: LatLonPoint[] = [], right: LatLonPoint[] = []
  pts.forEach((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = hyp(b.x - a.x, b.y - a.y)
    if (l < 1e-6) return
    const nx = (-(b.y - a.y) / l) * half[i], ny = ((b.x - a.x) / l) * half[i]
    left.push({ lat: o.lat + (p.y + ny) / ky, lon: o.lon + (p.x + nx) / kx })
    right.push({ lat: o.lat + (p.y - ny) / ky, lon: o.lon + (p.x - nx) / kx })
  })
  return left.length < 2 ? null : [...left, ...right.reverse(), left[0]]
}

export interface Bed { line: ReadonlyArray<P>; widthM: number }
/** What stays as it is: a street with half its width, or the wall of a house. */
export interface Kept { line: ReadonlyArray<P>; halfM: number }

/** The ground with the beds a little below it, or null where there are none. */
export function streamGullies(beds: ReadonlyArray<Bed>, groundM: (x: number, y: number) => number, kept: ReadonlyArray<Kept> = []): ((x: number, y: number, h: number) => number) | null {
  const CELL = 16, spread = GULLY_M * GULLY_RUN + 3
  interface Seg { a: P; b: P; half: number; da: number; db: number }
  const cells = new Map<number, { beds: Seg[]; kept: Seg[] }>(), key = (i: number, j: number): number => (i + 32768) * 65536 + j + 32768
  const put = (s: Seg, by: number, what: 'beds' | 'kept'): void => {
    for (let i = Math.floor((Math.min(s.a.x, s.b.x) - by) / CELL); i <= Math.floor((Math.max(s.a.x, s.b.x) + by) / CELL); i++) for (let j = Math.floor((Math.min(s.a.y, s.b.y) - by) / CELL); j <= Math.floor((Math.max(s.a.y, s.b.y) + by) / CELL); j++) {
      const k = key(i, j), c = cells.get(k)
      if (c) c[what].push(s); else if (what === 'beds') cells.set(k, { beds: [s], kept: [] })
    }
  }
  for (const { line, widthM } of beds) {
    const pts = dense(line, 8)
    if (pts.length < 2) continue
    const deep = pts.map((p, i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = hyp(b.x - a.x, b.y - a.y) || 1
      const nx = (-(b.y - a.y) / l) * BESIDE_M, ny = ((b.x - a.x) / l) * BESIDE_M
      const shown = Math.min(groundM(p.x + nx, p.y + ny), groundM(p.x - nx, p.y - ny)) - groundM(p.x, p.y)
      return Math.max(0, Math.min(GULLY_M, GULLY_M - shown))
    })
    for (let i = 1; i < pts.length; i++) if (deep[i] + deep[i - 1] > 0.3 && Math.min(hyp(pts[i].x, pts[i].y), hyp(pts[i - 1].x, pts[i - 1].y)) < REACH_M) put({ a: pts[i - 1], b: pts[i], half: widthM / 2 + 0.4, da: deep[i - 1], db: deep[i] }, spread + widthM / 2, 'beds')
  }
  if (!cells.size) return null
  for (const { line, halfM } of kept) for (let i = 1; i < line.length; i++) put({ a: line[i - 1], b: line[i], half: halfM, da: 0, db: 0 }, halfM + ROOM_M + spread, 'kept')
  const near = (x: number, y: number, { a, b }: Seg): { d: number; t: number } => {
    const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy, t = l2 > 0 ? Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / l2)) : 0
    return { d: hyp(x - a.x - dx * t, y - a.y - dy * t), t }
  }
  return (x, y, h) => {
    const c = cells.get(key(Math.floor(x / CELL), Math.floor(y / CELL)))
    if (!c) return h
    let dig = 0
    for (const s of c.beds) { const { d, t } = near(x, y, s); dig = Math.max(dig, s.da + (s.db - s.da) * t - Math.max(0, d - s.half) / GULLY_RUN) }
    // The streets and walls that hold the ground up: none is left to ask once nothing is dug.
    for (let i = 0; i < c.kept.length && dig > 0; i++) { const s = c.kept[i]; dig = Math.min(dig, Math.max(0, near(x, y, s).d - s.half - ROOM_M) / GULLY_RUN) }
    return dig > 0 ? h - dig : h
  }
}

/** Dry beds of a district: a course that is drawn as bare ground. */
export const dryCourses = (features: ReadonlyArray<OsmFeature>): OsmFeature[] => features.filter((f) => f.kind === 'rock' && f.waterCourse)

/** The same on the map's own plane, for the ground correction; null where there are none. */
export function streamGullyGround(features: ReadonlyArray<OsmFeature>, measuredM: (nx: number, ny: number) => number, anchorLat: number, anchorLon: number): ((nx: number, ny: number, h: number) => number) | null {
  const dry = dryCourses(features)
  if (!dry.length) return null
  const o = latLonToNormalized(anchorLat, anchorLon), k = metresToNormalized(anchorLat)
  const local = (p: LatLonPoint): P => { const n = latLonToNormalized(p.lat, p.lon); return { x: (n.nx - o.nx) / k, y: (n.ny - o.ny) / k } }
  const kept: Kept[] = []
  for (const f of features) {
    if (!f.ring || f.ring.length < 2) continue
    if (f.kind === 'building') kept.push({ line: f.ring.map(local), halfM: 0.6 })
    else if ((f.kind === 'road' || f.kind === 'rail') && (f.vertical?.structure ?? 'ground') === 'ground') kept.push({ line: f.ring.map(local), halfM: (f.widthM ?? 0) / 2 + (f.style.roadClass === 'vehicular' ? 1.6 : 0.3) })
  }
  const at = streamGullies(dry.map((f) => ({ line: f.waterCourse!.line.map(local), widthM: f.waterCourse!.widthM })), (x, y) => measuredM(o.nx + x * k, o.ny + y * k), kept)
  return at && ((nx, ny, h) => at((nx - o.nx) / k, (ny - o.ny) / k, h))
}

export interface Loose { x: number; y: number; size: number; turn: number }

/** Stones in the bed and cane beside it, in patches. */
export function bedDressing(line: ReadonlyArray<P>, widthM: number, key: string): { stones: Loose[]; cane: Loose[] } {
  const pts = dense(line, 1.1), half = bedHalves(pts, widthM, key), stones: Loose[] = [], cane: Loose[] = []
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], l = hyp(b.x - a.x, b.y - a.y)
    if (l < 0.05) continue
    const nx = -(b.y - a.y) / l, ny = (b.x - a.x) / l, v = (n: number): number => variate(`${key}:${i}`, n)
    if (v(1) < 0.62) {
      // More of them against the banks, where the water leaves them; one in a dozen is a boulder.
      const u = (v(2) < 0.5 ? -1 : 1) * Math.sqrt(v(3)) * 1.05 * half[i]
      stones.push({ x: b.x + nx * u, y: b.y + ny * u, size: v(4) < 0.08 ? 0.5 + 0.4 * v(5) : 0.17 + 0.28 * v(5), turn: v(6) * 6.28 })
    }
    const patch = 0.5 + 0.30 * Math.sin(b.x * 0.09 + b.y * 0.13) + 0.20 * Math.sin(b.x * 0.23 - b.y * 0.17 + 1.7)
    if (patch < 0.46) for (const q of [-1, 1]) if (v(7 + q) < 0.75) {
      const out = half[i] + 0.1 + 1.3 * v(9 + q)
      cane.push({ x: b.x + nx * out * q, y: b.y + ny * out * q, size: 0.9 + 0.9 * v(12 + q), turn: v(14 + q) * 6.28 })
    }
  }
  return { stones, cane }
}
