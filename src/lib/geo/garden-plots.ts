// ─── garden-plots ─────────────────────────────────────────────────────────────
// THE PLOTS OF AN ESTATE OF HOUSES. A cadastre knows where one garden ends and the next
// begins, how big the house on it is and where the water of its pool lies; the map has the
// street and nothing more. Without the plots a hillside of two hundred houses is two hundred
// boxes on one lawn.
//
// The outline of a plot and of a pool are REAL. What stands on the line between two of them
// (a low wall with a hedge, a fence), where the gate is, the drive, what is planted: nobody
// recorded it. It is the usual way of such houses, seeded by the plot's own number, and every
// one of those pieces says so (`_src=viewer`, `#est` in its id, never "observed").
//
// Only plots with a detached or semi-detached house: small, mostly unbuilt, few floors. Not a
// block of flats, not a field. A plot nobody has built on among them stays rough ground.
//
// PURE and worker-safe: outlines in, map elements out; metres round the first plot.

import ClipperLib, { type Path, type Paths } from 'clipper-lib'
import { DATA_SOURCE_TAG } from './buildings'
import type { PseudoWay } from './catastro-fusion'
import { GARDEN_TAG, roll, type GardenGround } from './feature-variation'
import { roadWidth, type LatLonPoint } from './osm-features'

type P = { x: number; y: number }
type Tags = Record<string, string>
export interface PseudoNode { type: 'node'; id: string; tags: Tags; lat: number; lon: number }
/** An outline with holes: the floor round a house. */
export interface PseudoRelation { type: 'relation'; id: string; tags: Tags; members: Array<{ type: 'way'; ref: number; role: 'outer' | 'inner'; geometry: LatLonPoint[] }> }
/** Elements as the map would have them: they go through parseOsmFeatures with the rest. */
export type PlotElement = PseudoWay | PseudoNode | PseudoRelation

export interface GardenPlotInput {
  parcels: ReadonlyArray<{ id: string; ring: ReadonlyArray<LatLonPoint>; areaM2?: number }>
  pools: ReadonlyArray<{ id: string; ring: ReadonlyArray<LatLonPoint> }>
  elements: ReadonlyArray<unknown>
  buildings: ReadonlyArray<{ id: string; ring: ReadonlyArray<LatLonPoint>; floorsAboveGround?: number }>
  /** The nearest to here are done first. */
  centre?: LatLonPoint
  maxPlots?: number
}

/** What a plot of houses is: metres, square metres, shares. */
const PLOT_MIN_M2 = 55, PLOT_MAX_M2 = 3600, HOUSE_MAX_M2 = 480, BUILT_MIN = 0.02, BUILT_MAX = 0.56, ROW_BUILT_MAX = 0.88, ROW_MAX_M2 = 420, FLOORS_MAX = 4
/** An unbuilt plot belongs to the estate when this many houses stand within this far, metres. */
const KIN = 2, KIN_M = 45
export const MAX_GARDEN_PLOTS = 700
/** Off the kerb of a street, metres. */
const OFF_KERB_M = 0.35

const S = 1000
const { Clipper, ClipperOffset, ClipType, PolyType, PolyFillType, JoinType, EndType } = ClipperLib
const toC = (r: ReadonlyArray<P>): Path => r.map((p) => ({ X: Math.round(p.x * S), Y: Math.round(p.y * S) }))
const fromC = (r: Path): P[] => r.map((p) => ({ x: p.X / S, y: p.Y / S }))
const grow = (r: Paths, d: number, line = false): Paths => { const o = new ClipperOffset(2, 0.15 * S), out: Paths = []; o.AddPaths(r, line ? JoinType.jtRound : JoinType.jtMiter, line ? EndType.etOpenButt : EndType.etClosedPolygon); o.Execute(out, d * S); return out }
const mix = (a: Paths, b: Paths, how: number): Paths => { const c = new Clipper(), out: Paths = []; c.AddPaths(a, PolyType.ptSubject, true); if (b.length) c.AddPaths(b, PolyType.ptClip, true); c.Execute(how, out, PolyFillType.pftNonZero, PolyFillType.pftNonZero); return out }
const areaOf = (r: ReadonlyArray<P>): number => { let s = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) s += r[j].x * r[i].y - r[i].x * r[j].y; return s / 2 }
const ccw = (r: P[]): P[] => (areaOf(r) < 0 ? r.reverse() : r)
const inside = (p: P, r: ReadonlyArray<P>): boolean => { let hit = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i].y > p.y !== r[j].y > p.y && p.x < ((r[j].x - r[i].x) * (p.y - r[i].y)) / (r[j].y - r[i].y) + r[i].x) hit = !hit; return hit }
const midOf = (r: ReadonlyArray<P>): P => ({ x: r.reduce((s, p) => s + p.x, 0) / r.length, y: r.reduce((s, p) => s + p.y, 0) / r.length })
const onSeg = (p: P, a: P, b: P): P => { const dx = b.x - a.x, dy = b.y - a.y, t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1))); return { x: a.x + dx * t, y: a.y + dy * t } }
const nearestOn = (p: P, r: ReadonlyArray<P>): { at: P; d: number } => { let best = { at: r[0], d: Infinity }; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const at = onSeg(p, r[j], r[i]), d = Math.hypot(at.x - p.x, at.y - p.y); if (d < best.d) best = { at, d } } return best }
const crosses = (a: P, b: P, r: ReadonlyArray<P>): boolean => { for (let k = 0; k <= 8; k++) if (inside({ x: a.x + ((b.x - a.x) * k) / 8, y: a.y + ((b.y - a.y) * k) / 8 }, r)) return true; return false }

/** Boxes in a grid: which of them may hold a point. */
class Grid {
  private cells = new Map<number, number[]>()
  constructor(private size: number) {}
  private key(cx: number, cy: number): number { return cx * 2_000_003 + cy }
  add(i: number, r: ReadonlyArray<P>, by = 0): void {
    const xs = r.map((p) => p.x), ys = r.map((p) => p.y), f = (v: number): number => Math.floor(v / this.size)
    for (let cx = f(Math.min(...xs) - by); cx <= f(Math.max(...xs) + by); cx++) for (let cy = f(Math.min(...ys) - by); cy <= f(Math.max(...ys) + by); cy++) { const k = this.key(cx, cy), l = this.cells.get(k); if (l) l.push(i); else this.cells.set(k, [i]) }
  }
  at(p: P): readonly number[] { return this.cells.get(this.key(Math.floor(p.x / this.size), Math.floor(p.y / this.size))) ?? [] }
  near(r: ReadonlyArray<P>): number[] {
    const out = new Set<number>(), xs = r.map((p) => p.x), ys = r.map((p) => p.y), f = (v: number): number => Math.floor(v / this.size)
    for (let cx = f(Math.min(...xs)); cx <= f(Math.max(...xs)); cx++) for (let cy = f(Math.min(...ys)); cy <= f(Math.max(...ys)); cy++) for (const i of this.cells.get(this.key(cx, cy)) ?? []) out.add(i)
    return [...out]
  }
}

interface Raw { type?: string; id?: number | string; tags?: Tags; geometry?: Array<LatLonPoint | null>; members?: Array<{ role?: string; geometry?: Array<LatLonPoint | null> }>; lat?: number; lon?: number }
const clean = (g: ReadonlyArray<LatLonPoint | null> | undefined): LatLonPoint[] => (g ?? []).filter((p): p is LatLonPoint => !!p && Number.isFinite(p.lat) && Number.isFinite(p.lon))
const open = (r: LatLonPoint[]): LatLonPoint[] => (r.length > 3 && r[0].lat === r[r.length - 1].lat && r[0].lon === r[r.length - 1].lon ? r.slice(0, -1) : r)
/** Streets a house has its gate on. */
const STREET = /^(residential|living_street|unclassified|tertiary|secondary|primary|service|road|pedestrian|track)(_link)?$/

interface Plot { id: string; r: P[]; area: number; built: P[][]; kind: 'house' | 'empty' | 'other'; c: P }
/** One sample of a plot's edge: the piece from a to b, metres. */
interface Bit { a: P; b: P; what: 'street' | 'next' | 'open'; j: number }

export function gardenPlots(input: GardenPlotInput): PlotElement[] {
  const first = input.parcels[0]?.ring[0] ?? input.pools[0]?.ring[0]
  if (!first) return []
  const ky = 111_132, kx = 111_320 * Math.cos((first.lat * Math.PI) / 180), out: PlotElement[] = []
  const m = (p: LatLonPoint): P => ({ x: (p.lon - first.lon) * kx, y: (p.lat - first.lat) * ky }), back = (p: P): LatLonPoint => ({ lat: first.lat + p.y / ky, lon: first.lon + p.x / kx })
  const ringOf = (r: ReadonlyArray<LatLonPoint>): P[] => ccw(open(clean(r)).map(m))

  // ── What the map has ──
  const streets: Array<{ line: P[]; halfM: number }> = [], roofs: P[][] = [], mappedPools: P[][] = [], greens: P[][] = [], commons: P[][] = [], fences: P[][] = [], trees: P[] = []
  for (const raw of input.elements) {
    const e = raw as Raw, t = e?.tags
    if (!t) continue
    if (e.type === 'node') { if (t['natural'] === 'tree' && Number.isFinite(e.lat) && Number.isFinite(e.lon)) trees.push(m({ lat: e.lat!, lon: e.lon! })); continue }
    const g = clean(e.geometry)
    if (e.type === 'way' && g.length > 1) {
      if (STREET.test(t['highway'] ?? '') && t['area'] !== 'yes' && !/^(yes|building_passage)$/.test(t['tunnel'] ?? '') && !(t['bridge'] && t['bridge'] !== 'no')) streets.push({ line: g.map(m), halfM: roadWidth(t) / 2 })
      if (t['barrier']) fences.push(g.map(m))
    }
    const rings = e.type === 'relation' ? (e.members ?? []).filter((q) => q.role === 'outer').map((q) => clean(q.geometry)) : [g]
    for (const q of rings) if (q.length > 3) {
      // What everybody walks in is nobody's garden, whoever owns the land.
      if (/^(park|playground|pitch|nature_reserve|golf_course)$/.test(t['leisure'] ?? '') || /^(cemetery|recreation_ground)$/.test(t['landuse'] ?? '')) commons.push(ringOf(q))
      if (t['building'] && t['building'] !== 'no') roofs.push(ringOf(q))
      else if (t['leisure'] === 'swimming_pool') mappedPools.push(ringOf(q))
      else if (/^(park|garden|playground|pitch|nature_reserve|golf_course)$/.test(t['leisure'] ?? '') || /^(cemetery|orchard|vineyard|farmland|recreation_ground|forest|grass|allotments)$/.test(t['landuse'] ?? '') || /^(wood|scrub|grassland|heath|water|wetland)$/.test(t['natural'] ?? '') || t['amenity'] === 'parking') greens.push(ringOf(q))
    }
  }
  const streetGrid = new Grid(25), segs: Array<{ a: P; b: P; halfM: number }> = []
  for (const s of streets) for (let i = 1; i < s.line.length; i++) { streetGrid.add(segs.length, [s.line[i - 1], s.line[i]], 14); segs.push({ a: s.line[i - 1], b: s.line[i], halfM: s.halfM }) }
  /** To the kerb of the nearest street, metres. */
  const toKerb = (p: P): number => { let d = Infinity; for (const i of streetGrid.at(p)) { const s = segs[i], q = onSeg(p, s.a, s.b); d = Math.min(d, Math.hypot(q.x - p.x, q.y - p.y) - s.halfM) } return d }

  // ── The pools: real outlines, where nobody had mapped one ──
  const pools: Array<{ id: string; r: P[]; c: P; plot?: Plot }> = []
  const houses = input.buildings.filter((b) => b.ring.length >= 3).map((b) => ({ r: ringOf(b.ring), floors: b.floorsAboveGround ?? 1, homes: b.numberOfBuildingUnits ?? 1 })), roofGrid = new Grid(40)
  // A house in several outlines gives one of them as its own: the rest of it is known by its parts.
  const wings = input.buildings.flatMap((b, i) => (b.ring.length < 3 ? [] : (b.parts ?? []).filter((q) => q.ring.length >= 3).map((q) => ringOf(q.ring)).filter((r) => !inside(midOf(r), ringOf(input.buildings[i].ring)))))
  const allRoofs = [...houses.map((h) => h.r), ...roofs, ...wings]
  allRoofs.forEach((r, i) => roofGrid.add(i, r))
  for (const q of input.pools) {
    const r = ringOf(q.ring)
    if (r.length < 3) continue
    const c = midOf(r), a = Math.abs(areaOf(r))
    if (a < 5 || a > 2500 || mappedPools.some((o) => inside(c, o) || nearestOn(c, o).d < 2.5) || roofGrid.at(c).some((i) => inside(c, allRoofs[i]))) continue
    pools.push({ id: q.id, r, c })
  }

  // ── Which plots have a house, and which are waiting for one ──
  const plots: Plot[] = []
  const seen = new Set<string>()
  for (const q of input.parcels) {
    if (seen.has(q.id)) continue
    seen.add(q.id)
    const r = ringOf(q.ring)
    if (r.length < 3) continue
    const area = Math.abs(areaOf(r)), plot: Plot = { id: q.id, r, area, built: [], kind: 'other', c: midOf(r) }
    plots.push(plot)
    if (commons.some((g) => inside(plot.c, g))) continue
    if (area < PLOT_MIN_M2 || area > PLOT_MAX_M2 || (q.areaM2 ?? area) > PLOT_MAX_M2) continue
    const own = roofGrid.near(r).filter((i) => { const c = midOf(allRoofs[i]); return inside(c, r) || allRoofs[i].filter((p) => inside(p, r)).length > allRoofs[i].length / 2 })
    // The strip a street or a lane keeps is long and thin; nobody builds on it.
    let round = 0
    for (let i = 0; i < r.length; i++) round += Math.hypot(r[i].x - r[(i + 1) % r.length].x, r[i].y - r[(i + 1) % r.length].y)
    if (!own.length) { if ((4 * Math.PI * area) / (round * round) > 0.32 && area > 70) plot.kind = 'empty'; continue }
    const union = mix(own.map((i) => toC(allRoofs[i])), [], ClipType.ctUnion).filter((p) => Clipper.Orientation(p)), built = union.reduce((s, p) => s + Math.abs(Clipper.Area(p)), 0) / S / S
    const wet = pools.some((q) => inside(q.c, r)), floors = own.reduce((s, i) => Math.max(s, houses[i]?.floors ?? 1), 1)
    // A house in a row fills most of its plot, and has its yard behind.
    const row = area < ROW_MAX_M2 && area - built > 9 && own.reduce((n, i) => n + (houses[i]?.homes ?? 0), 0) <= 3
    if (built > HOUSE_MAX_M2 || built / area > (row ? ROW_BUILT_MAX : BUILT_MAX) || floors > FLOORS_MAX || (!wet && (built / area < BUILT_MIN || built < 24)) || built < 8) continue
    plot.kind = 'house'
    plot.built = union.map(fromC)
  }
  const homes = plots.filter((p) => p.kind === 'house')
  for (const p of plots) {
    if (p.kind !== 'empty') continue
    if (greens.some((g) => inside(p.c, g)) || homes.filter((h) => Math.abs(h.c.x - p.c.x) < KIN_M + 20 && nearestOn(h.c, p.r).d < KIN_M).length < KIN) p.kind = 'other'
  }
  const plotGrid = new Grid(30)
  plots.forEach((p, i) => plotGrid.add(i, p.r))
  const plotAt = (p: P): number => plotGrid.at(p).find((i) => inside(p, plots[i].r)) ?? -1
  for (const q of pools) { const i = plotAt(q.c); if (i >= 0) q.plot = plots[i] }
  for (const q of pools) out.push({ type: 'way', id: `cat-pool-${q.id}`, tags: { leisure: 'swimming_pool', ...(q.plot?.kind === 'house' ? { access: 'private' } : {}), [DATA_SOURCE_TAG]: 'catastro' }, geometry: [...q.r, q.r[0]].map(back) })

  const mid = input.centre ? m(input.centre) : { x: 0, y: 0 }, order = plots.map((_, i) => i).filter((i) => plots[i].kind !== 'other')
    .sort((a, b) => Math.hypot(plots[a].c.x - mid.x, plots[a].c.y - mid.y) - Math.hypot(plots[b].c.x - mid.x, plots[b].c.y - mid.y)).slice(0, input.maxPlots ?? MAX_GARDEN_PLOTS)
  const rank = new Map(order.map((i, k) => [i, k]))

  for (const i of order) {
    const plot = plots[i], id = plot.id, dice = (ch: number): number => roll(id, 900 + ch), house = plot.kind === 'house'
    const way = (name: string, line: ReadonlyArray<P>, tags: Tags, shut = false): void => { out.push({ type: 'way', id: `plot-${id}-${name}#est`, tags: { ...tags, [DATA_SOURCE_TAG]: 'viewer' }, geometry: (shut ? [...line, line[0]] : line).map(back) }) }
    const node = (name: string, p: P, tags: Tags): void => { out.push({ type: 'node', id: `plot-${id}-${name}#est`, tags: { ...tags, [DATA_SOURCE_TAG]: 'viewer' }, ...back(p) }) }
    // The map's street may lie a step into the plot: the street stays, the plot gives way.
    const lanes = streetGrid.near(plot.r).map((k) => segs[k]), cut = lanes.length ? mix([toC(plot.r)], lanes.flatMap((s) => grow([toC([s.a, s.b])], s.halfM + OFF_KERB_M, true)), ClipType.ctDifference) : [toC(plot.r)]
    const pieces = cut.filter((p) => Clipper.Orientation(p)).sort((a, b) => Math.abs(Clipper.Area(b)) - Math.abs(Clipper.Area(a)))
    if (!pieces.length) continue
    const tidy = Clipper.CleanPolygons([pieces[0]], 0.12 * S)[0]
    if (!tidy || tidy.length < 3) continue
    const ring = ccw(fromC(tidy))
    if (Math.abs(areaOf(ring)) < plot.area * 0.5) continue
    const mine = pools.filter((q) => q.plot === plot)

    // ── What is on the other side of its edge ──
    const bits: Bit[] = []
    for (let k = 0; k < ring.length; k++) {
      const a = ring[k], b = ring[(k + 1) % ring.length], l = Math.hypot(b.x - a.x, b.y - a.y), n = Math.max(1, Math.round(l / 1.5))
      if (l < 0.05) continue
      const nx = (b.y - a.y) / l, ny = -(b.x - a.x) / l
      for (let s = 0; s < n; s++) {
        const p = { x: a.x + ((b.x - a.x) * s) / n, y: a.y + ((b.y - a.y) * s) / n }, q = { x: a.x + ((b.x - a.x) * (s + 1)) / n, y: a.y + ((b.y - a.y) * (s + 1)) / n }, c = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }
        const j = plotAt({ x: c.x + nx * 0.7, y: c.y + ny * 0.7 }), next = j >= 0 && j !== i
        bits.push({ a: p, b: q, j: next ? j : -1, what: next ? 'next' : toKerb({ x: c.x + nx, y: c.y + ny }) < 7 ? 'street' : 'open' })
      }
    }
    if (bits.length < 3) continue
    /** Stretches of one kind, corners kept. */
    const runs = (want: (b: Bit) => boolean): P[][] => {
      const ok = bits.map(want), n = bits.length, all: P[][] = []
      const start = ok.indexOf(false)
      if (start < 0) return [[...bits.map((b) => b.a), bits[0].a]]
      let run: P[] = []
      for (let k = 1; k <= n; k++) { const b = bits[(start + k) % n]; if (ok[(start + k) % n]) { if (!run.length) run.push(b.a); run.push(b.b) } else { if (run.length) all.push(run); run = [] } }
      return all.filter((l) => Math.hypot(l[0].x - l[l.length - 1].x, l[0].y - l[l.length - 1].y) > 1.2 || l.length > 3)
    }
    const thin = (l: ReadonlyArray<P>): P[] => { const o: P[] = [l[0]]; for (let k = 1; k < l.length - 1; k++) { const a = o[o.length - 1], b = l[k + 1], w = Math.hypot(b.x - a.x, b.y - a.y); if (Math.abs((b.x - a.x) * (l[k].y - a.y) - (b.y - a.y) * (l[k].x - a.x)) > 0.06 * w) o.push(l[k]) } o.push(l[l.length - 1]); return o }
    // Somebody drew the fence there: it is theirs.
    const free = (b: Bit): boolean => { const c = { x: (b.a.x + b.b.x) / 2, y: (b.a.y + b.b.y) / 2 }; return !fences.some((f) => { for (let k = 1; k < f.length; k++) { const q = onSeg(c, f[k - 1], f[k]); if (Math.hypot(q.x - c.x, q.y - c.y) < 1.8) return true } return false }) && !plot.built.some((r) => inside(c, r) || nearestOn(c, r).d < 0.35) }

    if (!house) {
      way('rough', ring, dice(1) < 0.55 ? { natural: 'scrub' } : { natural: 'grassland' }, true)
      const want = Math.min(12, Math.round(plot.area / (70 + 90 * dice(2)))), room: P[] = []
      scatter(id, ring, want, 3.2, (p) => nearestOn(p, ring).d > 1.2, room)
      room.forEach((p, k) => { const s = roll(`${id}#${k}`, 911); node(`tree-${k}`, p, { natural: 'tree', genus: 'Pinus', height: (4 + 6 * s).toFixed(1), diameter_crown: (2.6 + 3.4 * s).toFixed(1) }) })
      if (dice(3) < 0.4) runs((b) => b.what === 'street' && free(b)).forEach((l, k) => way(`mesh-${k}`, thin(l), { barrier: 'fence', fence_type: 'chain_link', height: '1.6' }))
      continue
    }

    // ── The gate: where the way to the house is short and does not go through the pool ──
    const body = plot.built.reduce((a, b) => (Math.abs(areaOf(b)) > Math.abs(areaOf(a)) ? b : a)), lean = dice(4) - 0.5
    interface Way { at: P; u: P; to: P; d: number }
    const doorways: Way[] = []
    bits.forEach((b, k) => {
      const side = [bits[(k + bits.length - 1) % bits.length], b, bits[(k + 1) % bits.length]]
      if (side.some((q) => q.what !== 'street' || !free(q))) return
      const l = Math.hypot(b.b.x - b.a.x, b.b.y - b.a.y), u = { x: (b.b.x - b.a.x) / l, y: (b.b.y - b.a.y) / l }
      // Not on a corner.
      if (side.some((q) => { const w = Math.hypot(q.b.x - q.a.x, q.b.y - q.a.y); return ((q.b.x - q.a.x) * u.x + (q.b.y - q.a.y) * u.y) / w < 0.9 })) return
      const at = { x: (b.a.x + b.b.x) / 2, y: (b.a.y + b.b.y) / 2 }, near = nearestOn(at, body)
      if (near.d > 45 || mine.some((q) => crosses(at, near.at, fromC(grow([toC(q.r)], 1.6)[0] ?? toC(q.r))))) return
      doorways.push({ at, u, to: near.at, d: near.d + lean * 0.5 * ((at.x - plot.c.x) * u.x + (at.y - plot.c.y) * u.y) + Math.abs((near.at.x - at.x) * u.x + (near.at.y - at.y) * u.y) * 0.6 })
    })
    doorways.sort((a, b) => a.d - b.d)
    const cars = doorways[0], foot = cars && doorways.find((w) => { const d = Math.hypot(w.at.x - cars.at.x, w.at.y - cars.at.y); return d > 3.4 && d < 9 }), carsM = 3.2 + 0.8 * dice(5)
    const gates = [...(cars ? [{ ...cars, wideM: carsM }] : []), ...(foot ? [{ ...foot, wideM: 1.1 }] : [])]

    // ── The floor: round the house, the drive, the way to the door, a terrace by the pool ──
    const strip = (w: Way, half: number): Path => {
      const l = Math.hypot(w.to.x - w.at.x, w.to.y - w.at.y) || 1, d = { x: (w.to.x - w.at.x) / l, y: (w.to.y - w.at.y) / l }, e = { x: w.at.x - d.x * 1.2, y: w.at.y - d.y * 1.2 }, f = { x: w.to.x + d.x, y: w.to.y + d.y }, n = { x: -d.y * half, y: d.x * half }
      return toC(ccw([{ x: e.x - n.x, y: e.y - n.y }, { x: f.x - n.x, y: f.y - n.y }, { x: f.x + n.x, y: f.y + n.y }, { x: e.x + n.x, y: e.y + n.y }]))
    }
    const round = grow(plot.built.map(toC), 0.9 + 0.6 * dice(6)), floor: Paths = [...round]
    if (cars) floor.push(strip(cars, carsM / 2))
    if (foot) floor.push(strip(foot, 0.6))
    for (const q of mine) {
      const near = nearestOn(q.c, body)
      if (near.d > 1 && near.d < 22) floor.push(strip({ at: q.c, u: near.at, to: near.at, d: near.d }, 1.4 + 1.6 * dice(7)))
    }
    // The pool brings its own rim.
    const decks = mine.flatMap((q) => grow([toC(q.r)], 1.6))
    const paved = mix(mix(floor, decks, ClipType.ctDifference), [toC(ring)], ClipType.ctIntersection)
    const stone = dice(8) < 0.42 ? 'paving_stones' : dice(8) < 0.72 ? 'concrete' : dice(8) < 0.9 ? 'fine_gravel' : 'paving_stones'
    const area = (name: string, a: { ring: P[]; holes: P[][] }, tags: Tags): void => {
      if (!a.holes.length) { way(name, a.ring, tags, true); return }
      const member = (r: P[], ref: number, role: 'outer' | 'inner'): PseudoRelation['members'][number] => ({ type: 'way', ref, role, geometry: [...r, r[0]].map(back) })
      out.push({ type: 'relation', id: `plot-${id}-${name}#est`, tags: { type: 'multipolygon', ...tags, [DATA_SOURCE_TAG]: 'viewer' }, members: [member(a.ring, 1, 'outer'), ...a.holes.map((h, k) => member(h, k + 2, 'inner'))] })
    }
    areas(paved, 3).slice(0, 4).forEach((a, k) => area(`floor-${k}`, a, { highway: 'pedestrian', area: 'yes', surface: stone }))

    // ── The garden: watered lawn, dry grass or planted ground ──
    const lawn = areas(mix([toC(ring)], [...paved.filter((p) => Clipper.Orientation(p)), ...decks], ClipType.ctDifference), 6)
    const kind = dice(9), main: GardenGround = mine.length ? (kind < 0.6 ? 'watered' : kind < 0.85 ? 'lawn' : 'dry') : kind < 0.22 ? 'watered' : kind < 0.55 ? 'lawn' : kind < 0.85 ? 'dry' : 'planted'
    const ground = (g: GardenGround): Tags => ({ landuse: g === 'dry' ? 'meadow' : 'grass', [GARDEN_TAG]: g })
    // A corner in gravel or bark, away from the street, and beds along the edge: what a lawn leaves over.
    const beds = dice(19) < 0.62 ? mix(mix([toC(ring)], grow([toC(ring)], -(0.9 + 0.7 * dice(20))), ClipType.ctDifference), [...paved, ...decks, ...gates.map((g) => toC([{ x: g.at.x - 3, y: g.at.y - 3 }, { x: g.at.x + 3, y: g.at.y - 3 }, { x: g.at.x + 3, y: g.at.y + 3 }, { x: g.at.x - 3, y: g.at.y + 3 }]))], ClipType.ctDifference) : []
    const along = areas(beds, 5).filter((a) => !a.holes.length).slice(0, 3)
    lawn.slice(0, 5).forEach((a, k) => area(`garden-${k}`, a, ground(main)))
    along.forEach((a, k) => area(`bed-${k}`, a, ground(dice(21) < 0.6 ? 'planted' : 'mulch')))

    // ── The street side ──
    const off = (l: ReadonlyArray<P>, d: number): P[] => l.map((p, k) => { const a = l[Math.max(0, k - 1)], b = l[Math.min(l.length - 1, k + 1)], w = Math.hypot(b.x - a.x, b.y - a.y) || 1; return { x: p.x - ((b.y - a.y) / w) * d, y: p.y + ((b.x - a.x) / w) * d } })
    /** A line with the gates left out. */
    const opened = (l: P[]): P[][] => { const o: P[][] = [[]]; for (const p of l) { if (gates.some((g) => Math.hypot(g.at.x - p.x, g.at.y - p.y) < g.wideM / 2 + 0.75)) { if (o[o.length - 1].length) o.push([]) } else o[o.length - 1].push(p) } return o.filter((s) => s.length > 1) }
    const way0 = dice(10), low = (0.6 + 0.5 * dice(11)).toFixed(2), wall: Tags = { barrier: 'wall', ...(dice(12) < 0.25 ? { wall: 'stone' } : {}) }
    runs((b) => b.what === 'street' && free(b)).forEach((l, k) => {
      const line = thin(l)
      if (way0 < 0.38) { way(`wall-${k}`, line, { ...wall, height: low }); opened(off(l, 0.75)).forEach((s, q) => way(`hedge-${k}-${q}`, thin(s), { barrier: 'hedge', height: (1.4 + 0.6 * dice(13)).toFixed(2) })) }
      else if (way0 < 0.72) { way(`wall-${k}`, line, { ...wall, height: low }); opened(l).forEach((s, q) => way(`rail-${k}-${q}`, thin(s), { barrier: 'fence', fence_type: dice(14) < 0.6 ? 'railing' : 'chain_link', height: (Number(low) + 0.8 + 0.3 * dice(13)).toFixed(2) })) }
      else if (way0 < 0.88) way(`wall-${k}`, line, { ...wall, height: (1.5 + 0.5 * dice(13)).toFixed(2) })
      else { way(`rail-${k}`, line, { barrier: 'fence', fence_type: 'chain_link', height: '1.6' }); opened(off(l, 0.65)).forEach((s, q) => way(`hedge-${k}-${q}`, thin(s), { barrier: 'hedge', height: (1.6 + 0.4 * dice(13)).toFixed(2) })) }
    })
    gates.forEach((g, k) => node(k ? 'door' : 'gate', g.at, { barrier: 'gate', width: g.wideM.toFixed(2), height: (1.45 + 0.35 * dice(15)).toFixed(2), ...(k ? {} : { motorcar: 'yes' }) }))

    // ── Between neighbours: once, by the one that comes first ──
    const other = runs((b) => (b.what === 'open' || (b.j >= 0 && !(rank.has(b.j) && plots[b.j].kind === 'house' && rank.get(b.j)! < rank.get(i)!))) && free(b))
    const between = dice(16)
    other.forEach((l, k) => {
      const line = thin(l)
      if (between < 0.36) way(`side-${k}`, line, { barrier: 'hedge', height: (1.5 + 0.7 * dice(17)).toFixed(2) })
      else if (between < 0.74) way(`side-${k}`, line, { barrier: 'fence', fence_type: 'chain_link', height: '1.5' })
      else way(`side-${k}`, line, { barrier: 'wall', height: (1.2 + 0.6 * dice(17)).toFixed(2) })
    })

    // ── What grows ──
    const spare = Math.abs(areaOf(ring)) - plot.built.reduce((n, r) => n + Math.abs(areaOf(r)), 0)
    /** To the nearest wall, next door's too, as far as a crown reaches. */
    const toWall = (p: P): number => { let d = 6; for (const j of roofGrid.near([{ x: p.x - 6, y: p.y - 6 }, { x: p.x + 6, y: p.y + 6 }])) d = Math.min(d, inside(p, allRoofs[j]) ? 0 : nearestOn(p, allRoofs[j]).d); return d }
    const spots: P[] = [], clear = (p: P): boolean => lawn.some((a) => inside(p, a.ring)) && !lawn.some((a) => a.holes.some((h) => inside(p, h))) && nearestOn(p, ring).d > 1.5 && toWall(p) > 2.4 && !mine.some((q) => inside(p, q.r) || nearestOn(p, q.r).d < 3) && !gates.some((g) => Math.hypot(g.at.x - p.x, g.at.y - p.y) < 3) && !trees.some((t) => Math.hypot(t.x - p.x, t.y - p.y) < 4)
    scatter(id, ring, Math.max(1, Math.min(8, Math.round(plot.area / (90 + 130 * dice(18))))), 3.6, clear, spots)
    spots.forEach((p, k) => node(`tree-${k}`, p, treeTags(roll(`${id}#${k}`, 912), roll(`${id}#${k}`, 913), mine.length > 0, Math.min(0.5 + 0.16 * Math.sqrt(Math.max(0, spare)), 1.6 * toWall(p) - 0.4))))
    // Shrubs along the floor of the house.
    lawn.slice(0, 2).forEach((a, q) => {
      let left = 2
      for (let k = 0; k < a.ring.length && left > 0; k++) {
        const p = a.ring[k], n = a.ring[(k + 1) % a.ring.length], l = Math.hypot(n.x - p.x, n.y - p.y), c = { x: (p.x + n.x) / 2, y: (p.y + n.y) / 2 }
        if (l < 2.6 || nearestOn(c, ring).d < 1.6 || roll(`${id}#${q}:${k}`, 914) > 0.5) continue
        const half = Math.min(l / 2 - 0.5, 2.2), u = { x: (n.x - p.x) / l, y: (n.y - p.y) / l }, e = { x: c.x - u.y * 0.6, y: c.y + u.x * 0.6 }
        way(`shrubs-${q}-${k}`, [{ x: e.x - u.x * half, y: e.y - u.y * half }, { x: e.x + u.x * half, y: e.y + u.y * half }], { barrier: 'hedge', height: (0.55 + 0.5 * roll(`${id}#${k}`, 915)).toFixed(2) })
        left--
      }
    })
  }
  return out
}

/** Outer rings with their holes, the largest first. */
function areas(paths: Paths, least: number): Array<{ ring: P[]; holes: P[][] }> {
  const holes = paths.filter((p) => !Clipper.Orientation(p) && Math.abs(Clipper.Area(p)) > 0.5 * S * S).map(fromC)
  return paths.filter((p) => Clipper.Orientation(p) && Clipper.Area(p) >= least * S * S).map((p) => { const ring = ccw(fromC(p)); return { ring, holes: holes.filter((h) => inside(h[0], ring)) } })
    .sort((a, b) => Math.abs(areaOf(b.ring)) - Math.abs(areaOf(a.ring)))
}

/** Up to `want` spots in a ring, no two nearer than `apart`. */
function scatter(id: string, ring: ReadonlyArray<P>, want: number, apart: number, ok: (p: P) => boolean, into: P[]): void {
  const xs = ring.map((p) => p.x), ys = ring.map((p) => p.y), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0
  for (let k = 0; k < want * 7 && into.length < want; k++) {
    const p = { x: x0 + w * roll(`${id}#${k}`, 921), y: y0 + h * roll(`${id}#${k}`, 922) }
    if (inside(p, ring) && ok(p) && !into.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < apart)) into.push(p)
  }
}

/** Pines first, then olive and fruit trees, a cypress, a palm by the pool. */
/** `roomM`: the widest crown there is place for. It is drawn up to a quarter wider (osm-scene), and that is counted. */
function treeTags(kind: number, size: number, pool: boolean, roomM: number): Tags {
  const t = (h0: number, h1: number, d0: number, d1: number, genus?: string): Tags => {
    const want = d0 + (d1 - d0) * size, wide = Math.min(want, roomM)
    // A tree kept small is kept low too.
    return { natural: 'tree', height: Math.max(2, (h0 + (h1 - h0) * size) * (0.4 + (0.6 * wide) / want)).toFixed(1), diameter_crown: wide.toFixed(1), ...(genus ? { genus } : {}) }
  }
  if (kind < (pool ? 0.18 : 0.08)) return t(3.5, 7.5, 2.6, 4, 'Phoenix')
  if (kind < 0.42) return t(4.5, 8.5, 3.2, 5.6, 'Pinus')
  if (kind < 0.6) return t(4, 8, 1.1, 1.9, 'Cupressus')
  if (kind < 0.82) return t(2.8, 4.6, 2.4, 4, 'Olea')
  return t(2.4, 4.2, 2, 3.4)
}
