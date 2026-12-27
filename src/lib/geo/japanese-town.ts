// ─── japanese-town ────────────────────────────────────────────────────────────
// THE OLD CITIES OF JAPAN, those whose centre kept its wooden houses: which building is one,
// which way it looks, and how high the rest may be guessed.
//
// Half the houses of such a district are only an outline and the word "yes". A wooden town
// house is told by its plot (small, narrow to its street, deep) and by the street (narrow,
// paved with stone, near a temple). How many of those that could be one are one is a SHARE,
// chosen by the building's id: an ESTIMATE, said so in the style and never in the name.
//
// PURE: features and raw elements in, styles set.

import { hashId, variate } from './feature-variation'
import { sacredBox } from './japanese-halls'
import type { MachiyaKind } from './machiya'
import type { LatLonPoint, OsmFeature } from './osm-features'

type Tags = Record<string, string>
interface Raw { type: string; id: number; tags?: Tags; lat?: number; lon?: number; geometry?: ReadonlyArray<LatLonPoint | null> }
interface P { x: number; y: number }

/** South, west, north, east: cities spared by fire and war, whose centres are known for these houses. */
const OLD: ReadonlyArray<readonly [number, number, number, number]> = [
  [34.93, 135.665, 35.075, 135.81], // Kyoto
  [36.55, 136.63, 36.59, 136.68], // Kanazawa
  [36.13, 137.245, 36.155, 137.27], // Takayama
  [34.665, 135.815, 34.69, 135.845], // Nara
]
export const isOldTown = (lat: number, lon: number): boolean => OLD.some(([s, w, n, e]) => lat >= s && lat <= n && lon >= w && lon <= e)

/** Plots a town house can be, square metres, and its front, metres. */
const LEAST_M2 = 22, MOST_M2 = 330, FRONT_M: readonly [number, number] = [2.8, 13]
/** A guess never makes such a centre higher than it is allowed to be. */
const GUESS_TOP_M = 14.5
const STONE = /^(sett|paving_stones|cobblestone|unhewn_cobblestone|stone|paved)$/
const FOOD = /^(restaurant|cafe|bar|pub|fast_food|ice_cream|tea|teahouse|izakaya)$/, INN = /^(hotel|guest_house|hostel|ryokan)$/
const LIVED = /^(yes|house|residential|detached|retail|commercial|terrace|shop|restaurant|semidetached_house|traditional|ryokan|hotel)$/

/** A grid of points and boxes, sixteen metres a cell. */
class Grid<T> {
  private readonly m = new Map<string, T[]>()
  put(x0: number, y0: number, x1: number, y1: number, v: T): void { for (let i = Math.floor(x0 / 16); i <= Math.floor(x1 / 16); i++) for (let j = Math.floor(y0 / 16); j <= Math.floor(y1 / 16); j++) { const k = `${i},${j}`, l = this.m.get(k); if (l) l.push(v); else this.m.set(k, [v]) } }
  at(x: number, y: number): ReadonlyArray<T> { return this.m.get(`${Math.floor(x / 16)},${Math.floor(y / 16)}`) ?? [] }
}
const inside = (p: P, r: ReadonlyArray<P>): boolean => { let hit = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i].y > p.y !== r[j].y > p.y && p.x < ((r[j].x - r[i].x) * (p.y - r[i].y)) / (r[j].y - r[i].y) + r[i].x) hit = !hit; return hit }
const toLine = (p: P, a: P, b: P): number => { const dx = b.x - a.x, dy = b.y - a.y, t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t) }

interface Way { a: P; b: P; half: number; stone: boolean; busy: boolean; roofed: boolean }

/** Before the shops are told their signs: a wooden house carries a cloth, not a neon. */
export function markTown(features: ReadonlyArray<OsmFeature>, elements: ReadonlyArray<unknown>): void {
  const first = features.find((f) => f.ring?.length || f.point), o = first?.ring?.[0] ?? first?.point
  if (!o || !isOldTown(o.lat, o.lon)) return
  const kx = 111_320 * Math.cos((o.lat * Math.PI) / 180), ky = 111_132, m = (p: LatLonPoint): P => ({ x: (p.lon - o.lon) * kx, y: (p.lat - o.lat) * ky })
  const tags = new Map<string, Tags>(), trade = new Grid<{ p: P; inn: boolean }>(), old: P[][] = []
  for (const raw of elements) {
    const e = raw as Raw, t = e?.tags
    if (!t) continue
    if (e.type !== 'node') tags.set(`${e.type === 'relation' ? 'r' : 'w'}${e.id}`, t)
    // The place of an old house, drawn round it.
    if (e.type === 'way' && !t['building'] && /^(archaeological_site|building|house|manor|heritage)$/.test(t['historic'] ?? '') && (e.geometry?.length ?? 0) > 3) old.push(e.geometry!.filter((p): p is LatLonPoint => !!p).map(m))
    const inn = INN.test(t['tourism'] ?? '')
    if (e.type === 'node' && Number.isFinite(e.lat) && (t['shop'] || inn || FOOD.test(t['amenity'] ?? ''))) { const p = m({ lat: e.lat!, lon: e.lon! }); trade.put(p.x - 2, p.y - 2, p.x + 2, p.y + 2, { p, inn }) }
  }
  const tagsOf = (f: OsmFeature): Tags => tags.get(f.id.replace(/~\d+$/, '').replace(/^(r\d+)-\d+$/, '$1')) ?? {}
  const ways = new Grid<Way>(), holy = new Grid<true>(), built = new Grid<{ f: OsmFeature; ring: P[] }>()
  for (const f of features) {
    if (!f.ring || f.ring.length < 2) continue
    if (f.kind === 'building') {
      const ring = f.ring.map(m), xs = ring.map((p) => p.x), ys = ring.map((p) => p.y)
      built.put(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), { f, ring })
      if (f.style.sacred) holy.put(Math.min(...xs) - 90, Math.min(...ys) - 90, Math.max(...xs) + 90, Math.max(...ys) + 90, true)
    } else if (f.kind === 'road' && f.widthM !== undefined && f.vertical?.structure !== 'tunnel' && f.vertical?.structure !== 'bridge') {
      const t = tagsOf(f), pts = f.ring.map(m), hw = t['highway'] ?? ''
      if (/^(steps|corridor|elevator|construction)$/.test(hw) || t['footway'] === 'crossing') continue
      const w = { half: f.widthM / 2, stone: STONE.test(t['surface'] ?? ''), busy: /^(trunk|primary|secondary)/.test(hw), roofed: /^(yes|arcade)$/.test(t['covered'] ?? '') }
      for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i]; ways.put(Math.min(a.x, b.x) - 14, Math.min(a.y, b.y) - 14, Math.max(a.x, b.x) + 14, Math.max(a.y, b.y) + 14, { a, b, ...w }) }
    }
  }
  for (const f of features) {
    if (f.kind !== 'building' || !f.ring || f.isBuildingPart || f.style.sacred || f.style.monument || f.style.decks || f.style.openCanopy || f.style.stationHall || f.style.raisedStation || (f.height.minHeightM ?? 0) > 0.5) continue
    const guess = f.height.basis === 'guess' || f.height.basis === undefined
    const t = tagsOf(f), b = t['building'] ?? '', levels = Number.parseFloat(t['building:levels'] ?? '')
    const lived = LIVED.test(b) && !(levels > 2) && !t['height'] && !t['roof:shape'] && !f.holes?.length
    const ring = f.ring.map(m), c = { x: ring.reduce((s, p) => s + p.x, 0) / ring.length, y: ring.reduce((s, p) => s + p.y, 0) / ring.length }
    let twice = 0
    ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length]; twice += (p.x - c.x) * (q.y - c.y) - (q.x - c.x) * (p.y - c.y) })
    const m2 = Math.abs(twice / 2)
    if (lived && m2 >= 70 && m2 < 900 && !(levels > 2) && old.some((r) => inside(c, r))) {
      f.style = { ...f.style, machiya: { frontDeg: facing(ring, c, ways, built, f)?.deg ?? 180, kind: 'warrior', seed: hashId(f.id), estimated: true } }
      f.height = { ...f.height, heightM: 7, estimated: true }
      continue
    }
    const at = lived && m2 >= LEAST_M2 && m2 <= MOST_M2 ? facing(ring, c, ways, built, f) : null
    if (at && at.fill > 0.78 && at.w >= FRONT_M[0] && at.w <= FRONT_M[1]) {
      const near = holy.at(c.x, c.y).length > 0, share = (at.way.busy ? 0.1 : at.way.roofed ? 0.12 : 0.46) + (at.way.stone && !at.way.roofed ? 0.32 : 0) + (near && !at.way.busy ? 0.2 : 0) + (at.d > at.w * 1.5 ? 0.08 : 0) - (at.w > 9 ? 0.15 : 0)
      if (variate(f.id, 71) < share) {
        const here = trade.at(c.x, c.y).filter((q) => inside(q.p, ring) || Math.hypot(q.p.x - c.x, q.p.y - c.y) < Math.sqrt(m2) * 0.5)
        const kind: MachiyaKind = here.some((q) => q.inn) || INN.test(t['tourism'] ?? '') || INN.test(b) ? 'inn' : here.length || /^(retail|shop|commercial|restaurant)$/.test(b) ? 'shop' : at.way.stone && variate(f.id, 72) < 0.3 ? 'shop' : near && variate(f.id, 72) > 0.9 ? 'inn' : 'home'
        f.style = { ...f.style, machiya: { frontDeg: at.deg, kind, seed: hashId(f.id), estimated: true } }
        f.height = { ...f.height, heightM: 7.4, estimated: true }
        continue
      }
    }
    if (guess && f.height.heightM > GUESS_TOP_M) f.height = { ...f.height, heightM: GUESS_TOP_M - 3 * variate(f.id, 73) }
  }
}

/** The side of the plot with the nearest street and nothing before it. */
function facing(ring: P[], c: P, ways: Grid<Way>, built: Grid<{ f: OsmFeature; ring: P[] }>, self: OsmFeature): { deg: number; w: number; d: number; fill: number; way: Way } | null {
  let best: { deg: number; w: number; d: number; fill: number; way: Way } | null = null, least = 13
  const one = sacredBox(ring, { x: 0, y: 1 })
  for (let k = 0; k < 4; k++) {
    const n = k === 0 ? one.front : k === 1 ? { x: -one.front.y, y: one.front.x } : k === 2 ? { x: -one.front.x, y: -one.front.y } : { x: one.front.y, y: -one.front.x }
    const w = k % 2 ? one.d : one.w, d = k % 2 ? one.w : one.d, e = { x: one.c.x + (n.x * d) / 2, y: one.c.y + (n.y * d) / 2 }, q = { x: e.x + n.x * 1.1, y: e.y + n.y * 1.1 }
    if (built.at(q.x, q.y).some((b) => b.f !== self && inside(q, b.ring))) continue
    for (const way of ways.at(e.x, e.y)) {
      // The street must be before it, not beside it.
      const mid = { x: (way.a.x + way.b.x) / 2 - e.x, y: (way.a.y + way.b.y) / 2 - e.y }, dir = { x: way.b.x - way.a.x, y: way.b.y - way.a.y }, l = Math.hypot(dir.x, dir.y) || 1
      const cross = Math.abs((dir.x * n.x + dir.y * n.y) / l), before = Math.abs((mid.x * -dir.y + mid.y * dir.x) / l) < 0.2 || (n.x * -dir.y + n.y * dir.x) * (mid.x * -dir.y + mid.y * dir.x) > 0
      const gap = toLine(e, way.a, way.b) - way.half + cross * 5 + (before ? 0 : 9) + (w > d * 1.3 ? 0.8 : 0)
      if (gap < least) { least = gap; best = { deg: ((Math.atan2(n.x, n.y) * 180) / Math.PI + 360) % 360, w, d, fill: one.fill, way } }
    }
  }
  return best
}
