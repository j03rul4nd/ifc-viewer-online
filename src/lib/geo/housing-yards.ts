// ─── housing-yards ────────────────────────────────────────────────────────────
// What lies between blocks of flats. The bicycle stands and the containers somebody mapped
// stand where they were mapped. Round a block whose way of building is known (housing-
// estates) the rest is what such a place has: a path from each door to the way that passes,
// clipped hedges under the windows, a screen with the bins, bicycles by the door, a roofed
// rack beside a danchi, posts for the washing on the lawn of a Zeile, a tree in a rear
// court, and swings in a mapped playground nobody drew the inside of.
//
// Those are the VIEWER'S: they come back in a list of their own and are stamped so. None is
// put on a building, a way, a car park or a court, and none where the map has its own.
//
// PURE: features and raw elements in, features out; metres in, boxes out.

import type { P2, RGB } from './building-soup'
import { hashId, variate } from './feature-variation'
import type { ReliefKit } from './house-relief'
import { streetFinder } from './house-streets'
import { housingCulture, planBox, type HousingCulture } from './housing-estates'
import type { FeatureStyle, LatLonPoint, OsmFeature } from './osm-features'

export type YardThing = 'bikes' | 'shed' | 'bins' | 'containers' | 'line'
export interface YardStyle { what: YardThing; lengthM: number; culture?: HousingCulture | null
  /** What goes into a container, where the map says: an index of STREAMS. */
  streams?: number[] }

type P = P2
/** Rest, food, paper, packaging, glass: what is thrown into it, and the lid it has for it. */
const STREAMS: ReadonlyArray<readonly [RegExp, RGB]> = [
  [/^(waste|refuse)$/, [0.17, 0.18, 0.18]], [/^(organic|green_waste|food_waste)$/, [0.17, 0.095, 0.05]], [/^(paper|cardboard|magazines|newspaper|cartons|paper_packaging)$/, [0.045, 0.14, 0.38]],
  [/^(plastic|plastic_packaging|plastic_bottles|cans|PET|beverage_cartons)$/, [0.62, 0.46, 0.05]], [/^(glass|glass_bottles)$/, [0.07, 0.24, 0.11]],
]
type Tags = Record<string, string>
interface Raw { type?: string; id?: number; tags?: Tags; lat?: number; lon?: number; geometry?: ReadonlyArray<LatLonPoint | null> }
export interface YardStyles { path: FeatureStyle; hedge: FeatureStyle; tree: FeatureStyle; play(kind: string): FeatureStyle }

/** What a playground of this size has in it, by the value of `playground=*`. */
const LARGE = [['structure', 'swing', 'seesaw', 'springy'], ['structure', 'basketswing', 'springy', 'roundabout', 'playhouse'], ['climbing_net', 'swing', 'slide', 'sandpit'], ['structure', 'horizontal_bar', 'balancebeam', 'springy', 'basketswing']]
const MIDDLE = [['structure', 'springy'], ['slide', 'seesaw', 'springy'], ['climbingframe', 'springy', 'springy'], ['playhouse', 'swing']], SMALL = [['springy'], ['playhouse'], ['sandpit'], ['seesaw']]

const inRing = (p: P, r: ReadonlyArray<P>): boolean => { let hit = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i].y > p.y !== r[j].y > p.y && p.x < ((r[j].x - r[i].x) * (p.y - r[i].y)) / (r[j].y - r[i].y) + r[i].x) hit = !hit; return hit }
const CELL = 40

export function markYards(features: ReadonlyArray<OsmFeature>, elements: ReadonlyArray<unknown>, styles: YardStyles): { mapped: OsmFeature[]; typical: OsmFeature[] } {
  const mapped: OsmFeature[] = [], typical: OsmFeature[] = []
  const first = features.find((f) => f.kind === 'building' && f.ring?.length)?.ring?.[0]
  if (!first) return { mapped, typical }
  const o = first, ky = 111_320, kx = ky * Math.cos((o.lat * Math.PI) / 180), culture = housingCulture(o.lat, o.lon)
  const m = (p: LatLonPoint): P => ({ x: (p.lon - o.lon) * kx, y: (p.lat - o.lat) * ky })
  const back = (p: P): LatLonPoint => ({ lat: o.lat + p.y / ky, lon: o.lon + p.x / kx })
  const flat = { roofShape: 'flat' as const, roofHeightM: 0 }, none = { heightM: 0, minHeightM: 0, estimated: true }
  const bearing = (u: P): number => ((Math.atan2(u.x, u.y) * 180) / Math.PI + 360) % 360
  const thing = (id: string, at: P, u: P, what: YardThing, lengthM: number): OsmFeature => ({ id, kind: 'furniture', point: back(at), height: none, style: { ...flat, directionDeg: bearing(u), yard: { what, lengthM, culture } } })

  // ── What is in the way ──────────────────────────────────────────────────────
  const cells = new Map<string, P[][]>(), cars: P[][] = [], people: P[][] = []
  const lay = (ring: P[]): void => {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
    for (const p of ring) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y) }
    if (x1 - x0 > 900 || y1 - y0 > 900) return
    for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) for (let j = Math.floor(y0 / CELL); j <= Math.floor(y1 / CELL); j++) { const k = `${i},${j}`, at = cells.get(k); if (at) at.push(ring); else cells.set(k, [ring]) }
  }
  const plays: Array<{ id: string; ring: P[] }> = [], blocks = new Map<string, OsmFeature[]>()
  for (const f of features) {
    if (!f.ring || f.ring.length < 2) continue
    const s = f.style
    if (f.kind === 'building') { if (!s.openCanopy) lay(f.ring.map(m)); if (s.housing && s.housing.family !== 'mansion') { const at = blocks.get(s.housing.slab); if (at) at.push(f); else blocks.set(s.housing.slab, [f]) } }
    else if (f.kind === 'road' && f.vertical?.structure !== 'tunnel') {
      if (s.parking || s.court) { lay(f.ring.map(m)); continue }
      ;(s.roadClass === 'vehicular' ? cars : people).push(f.ring.map(m))
    } else if (f.kind === 'water' || f.kind === 'rail' || f.kind === 'green' && s.court) lay(f.ring.map(m))
  }
  const car = streetFinder(cars), walk = streetFinder(people)
  const taken: P[] = [], grown = features.flatMap((f) => (f.kind === 'tree' && f.point ? [m(f.point)] : []))
  /** Room for something this big: nothing built, driven or walked on, nor put there before. */
  const free = (c: P, u: P, a: number, b: number, apart = 1): boolean => {
    if (taken.some((t) => Math.abs(t.x - c.x) < a + apart && Math.hypot(t.x - c.x, t.y - c.y) < a + apart)) return false
    for (const [i, j] of [[0, 0], [-1, -1], [1, -1], [1, 1], [-1, 1], [0, -1], [0, 1]]) {
      const p = { x: c.x + u.x * a * i - u.y * b * j, y: c.y + u.y * a * i + u.x * b * j }
      if ((cells.get(`${Math.floor(p.x / CELL)},${Math.floor(p.y / CELL)}`) ?? []).some((r) => inRing(p, r))) return false
      if ((car(p.x, p.y)?.d ?? 99) < 4.2 || (walk(p.x, p.y)?.d ?? 99) < 1.5) return false
    }
    return true
  }

  // ── Mapped ──────────────────────────────────────────────────────────────────
  const seen = new Set<string>(), toys: P[] = [], racks: P[] = []
  for (const raw of elements) {
    const e = raw as Raw, t = e?.tags
    if (!t) continue
    if (t['playground'] && e.type === 'node' && e.lat !== undefined) toys.push(m({ lat: e.lat, lon: e.lon! }))
    const id = `${e.type === 'node' ? 'n' : 'w'}${e.id}`
    if (t['leisure'] === 'playground' && e.type === 'way') { const ring = (e.geometry ?? []).filter((p): p is LatLonPoint => !!p).map(m); if (ring.length > 3 && !seen.has(id)) { seen.add(id); plays.push({ id, ring: ring.slice(0, -1) }) } continue }
    const bikes = t['amenity'] === 'bicycle_parking', bins = t['amenity'] === 'recycling' && t['recycling_type'] !== 'centre' || t['amenity'] === 'waste_disposal'
    if (!(bikes || bins) || seen.has(id) || /^(underground|building|multi-storey|garage_boxes)$/.test(t['bicycle_parking'] ?? '') || t['building'] || t['indoor'] === 'yes' || Number(t['layer'] ?? t['level'] ?? 0) < 0) continue
    seen.add(id)
    const pts = e.type === 'node' ? (e.lat === undefined ? [] : [m({ lat: e.lat, lon: e.lon! })]) : (e.geometry ?? []).filter((p): p is LatLonPoint => !!p).map(m)
    if (!pts.length) continue
    const box = pts.length > 2 ? planBox(pts, pts.slice(1).map((p, i) => { const l = Math.hypot(p.x - pts[i].x, p.y - pts[i].y) || 1; return { x: (p.x - pts[i].x) / l, y: (p.y - pts[i].y) / l } }), 0) : null
    const c = box?.c ?? pts[0], near = [car(c.x, c.y), walk(c.x, c.y)].filter((w) => !!w).sort((a, b) => a!.d - b!.d)[0]
    // It lies along the way it is reached from, clear of it.
    const u = box ? box.u : near && near.d > 0.05 ? { x: -near.dy / near.d, y: near.dx / near.d } : { x: 1, y: 0 }
    const count = Math.min(40, Math.max(2, Number.parseFloat(t['capacity'] ?? '') || 6))
    const streams = bikes ? [] : STREAMS.flatMap(([re], i) => (Object.keys(t).some((k) => k.startsWith('recycling:') && t[k] !== 'no' && re.test(k.slice(10))) || (i === 0 && t['amenity'] === 'waste_disposal') ? [i] : []))
    const length = bikes ? Math.min(box ? box.long : 14, Math.max(1.5, (count / 2) * 0.8)) : Math.max(1, streams.length || 3) * 1.62 + 0.35
    const put = thing(id, c, u, bikes ? (t['covered'] === 'yes' || t['bicycle_parking'] === 'shed' ? 'shed' : 'bikes') : 'containers', length)
    if (streams.length) put.style.yard!.streams = streams
    mapped.push(put)
    taken.push(c); racks.push(c)
  }
  if (!culture) return { mapped, typical }

  // ── Round the blocks ────────────────────────────────────────────────────────
  for (const [slab, pieces] of blocks) {
    const doors = pieces.flatMap((f) => f.style.housing!.doors.map((d, i) => ({ id: `${f.id}-${i}`, at: m(d), face: f.style.housing!.face, mapped: f.style.housing!.mapped })))
    for (const f of pieces) if (f.style.housing!.piece === 'hall') { const r = f.ring!.map(m), n = f.style.housing!.face, c = { x: r.reduce((s, p) => s + p.x, 0) / r.length, y: r.reduce((s, p) => s + p.y, 0) / r.length }, d = Math.max(...r.map((p) => (p.x - c.x) * n.x + (p.y - c.y) * n.y)); doors.push({ id: f.id, at: { x: c.x + n.x * d, y: c.y + n.y * d }, face: n, mapped: true }) }
    const h = pieces[0].style.housing!, kind = h.family, seed = hashId(`${slab}#yard`), rows = kind === 'reihe' ? [] : doors
    if (kind === 'blockrand') {
      // The rear court: bicycles, bins, now and then a tree.
      for (const f of pieces) {
        const s = f.style.housing!, r = f.ring!.map(m), n = s.face, u = { x: -n.y, y: n.x }
        const c = { x: r.reduce((q, p) => q + p.x, 0) / r.length, y: r.reduce((q, p) => q + p.y, 0) / r.length }, d = Math.min(...r.map((p) => (p.x - c.x) * n.x + (p.y - c.y) * n.y)), k = variate(f.id, 501)
        const at = (along: number, off: number): P => ({ x: c.x + u.x * along + n.x * (d - off), y: c.y + u.y * along + n.y * (d - off) })
        if (k < 0.6) { const p = at(-2.4, 1.3); if (free(p, u, 1.9, 0.9)) { typical.push(thing(`yard-${f.id}-bikes`, p, u, 'bikes', 3.2)); taken.push(p) } }
        if (k > 0.3) { const p = at(2.6, 1.2); if (free(p, u, 2.2, 0.8)) { typical.push(thing(`yard-${f.id}-bins`, p, u, 'bins', 3.6)); taken.push(p) } }
        const p = at(0, 6.5)
        if (k > 0.35 && free(p, u, 2.6, 2.6, 2) && !grown.some((t) => Math.hypot(t.x - p.x, t.y - p.y) < 14)) { typical.push({ id: `yard-${f.id}-tree`, kind: 'tree', point: back(p), height: { heightM: 9 + 4 * k, minHeightM: 0, estimated: true }, style: { ...styles.tree } }); taken.push(p); grown.push(p) }
      }
      continue
    }
    rows.sort((a, b) => a.at.x * -a.face.y + a.at.y * a.face.x - (b.at.x * -b.face.y + b.at.y * b.face.x))
    for (const [i, d] of rows.entries()) {
      const n = d.face, u = { x: -n.y, y: n.x }, out = { x: d.at.x + n.x * 1.4, y: d.at.y + n.y * 1.4 }
      // The path from the door to whatever passes by.
      const w = walk(out.x, out.y), v = car(out.x, out.y), to = w && (!v || w.d < v.d + 4) ? w : v, far = to ? to.d - (to === v ? 3.4 : 0) : 99
      if (to && far > 1.2 && far < 24 && (to.dx * n.x + to.dy * n.y) / to.d > 0.35) {
        const k = far / to.d, b = { x: out.x + to.dx * k, y: out.y + to.dy * k }
        const clear = [0.25, 0.5, 0.75, 0.95].every((q) => { const p = { x: out.x + (b.x - out.x) * q, y: out.y + (b.y - out.y) * q }; return !(cells.get(`${Math.floor(p.x / CELL)},${Math.floor(p.y / CELL)}`) ?? []).some((r) => inRing(p, r)) })
        if (clear) typical.push({ id: `yard-${d.id}-path`, kind: 'road', ring: [back({ x: d.at.x + n.x * 0.5, y: d.at.y + n.y * 0.5 }), back(b)], height: none, style: { ...styles.path }, vertical: undefined })
      }
      // Hedges under the windows, from this door to the next.
      const next = rows[i + 1]
      if (next && next.face === d.face || next && next.face.x * n.x + next.face.y * n.y > 0.97) {
        const l = Math.hypot(next.at.x - d.at.x, next.at.y - d.at.y), e = { x: (next.at.x - d.at.x) / (l || 1), y: (next.at.y - d.at.y) / (l || 1) }
        if (l > 7 && l < 60 && Math.abs(e.x * n.x + e.y * n.y) < 0.2) {
          const p = (q: number): P => ({ x: d.at.x + e.x * q + n.x * 2.3, y: d.at.y + e.y * q + n.y * 2.3 })
          let from = -1
          // Broken where a way comes through or something stands.
          for (let q = 2.4; q <= l - 2.4 + 0.01; q += 1.2) {
            const ok = free(p(q), e, 0.6, 0.4, 1.4)
            if (ok && from < 0) from = q
            if (from >= 0 && (!ok || q + 1.2 > l - 2.4)) { const end = ok ? q : q - 1.2; if (end - from > 2) typical.push({ id: `yard-${d.id}-hedge-${Math.round(from * 10)}`, kind: 'barrier', ring: [back(p(from)), back(p(end))], height: none, style: { ...styles.hedge, barrierHeightM: culture === 'south' ? 0.75 : 0.9 } }); from = -1 }
          }
        }
      }
      if (culture === 'central' && (i + (seed % 2)) % 2 === 0 && !racks.some((r) => Math.hypot(r.x - d.at.x, r.y - d.at.y) < 16)) {
        for (const s of [3.4, -3.4]) { const p = { x: d.at.x + u.x * s + n.x * 4.4, y: d.at.y + u.y * s + n.y * 4.4 }; if (free(p, u, 1.6, 1)) { typical.push(thing(`yard-${d.id}-bikes`, p, u, 'bikes', 2.6)); taken.push(p); break } }
      }
    }
    // Once a block: its bins, and what stands on the lawn at its back.
    const pts = pieces.flatMap((f) => f.ring!.map(m)), n = h.face, u = { x: -n.y, y: n.x }
    let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity
    for (const p of pts) { const a = p.x * u.x + p.y * u.y, b = p.x * n.x + p.y * n.y; a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, b); b1 = Math.max(b1, b) }
    if (a1 - a0 < 22 || b1 - b0 > 40) continue
    const at = (a: number, b: number): P => ({ x: u.x * a + n.x * b, y: u.y * a + n.y * b })
    const put = (what: YardThing, spots: ReadonlyArray<P>, long: number, deep: number): void => {
      const p = spots.find((q) => free(q, u, long / 2 + 0.3, deep / 2 + 0.2, 2))
      if (p) { typical.push(thing(`yard-${slab}-${what}-${typical.length}`, p, u, what, long)); taken.push(p) }
    }
    const ends = [at(a1 - 5, b1 + 4), at(a0 + 5, b1 + 4), at(a1 - 5, b1 + 7), at(a0 + 5, b1 + 7), at(a1 - 9, b1 + 5), at(a0 + 9, b1 + 5), at(a1 + 4, (b0 + b1) / 2), at(a0 - 4, (b0 + b1) / 2)]
    if (culture !== 'south' && kind !== 'reihe') put('bins', ends, culture === 'japan' ? 3.6 : 4.6, 1.6)
    if (culture === 'japan') { put('shed', [at((a0 + a1) / 2 + 9, b1 + 5), at((a0 + a1) / 2 - 9, b1 + 5), ...ends], 8, 2.2); if (a1 - a0 > 70) put('shed', [at(a0 + 14, b1 + 5), at(a1 - 14, b1 + 5), at(a0 + 14, b1 + 8), at(a1 - 14, b1 + 8)], 8, 2.2) }
    // The lawn between two blocks has its trees. Where somebody mapped trees round it, those are the ones it has.
    const mid = at((a0 + a1) / 2, (b0 + b1) / 2), reach = (a1 - a0) / 2 + 22
    if (grown.filter((t) => Math.hypot(t.x - mid.x, t.y - mid.y) < reach).length < 3) for (const [q, b] of [[0, b0 - 8.5], ...(culture === 'japan' ? [[1, b1 + 11]] : [])] as Array<[number, number]>) {
      for (let a = a0 + 7, i = 0; a < a1 - 4; a += 12, i++) {
        const k = variate(`${slab}#${q}`, 520 + i), p = at(a + (k - 0.5) * 5, b - (q ? -1 : 1) * ((k * 7) % 1) * 2.4)
        if (k < 0.16 || !free(p, u, 2.2, 2.2, 3)) continue
        typical.push({ id: `yard-${slab}-tree-${q}-${i}`, kind: 'tree', point: back(p), height: { heightM: 6 + 5 * ((k * 13) % 1), minHeightM: 0, estimated: true }, style: { ...styles.tree } }); taken.push(p)
      }
    }
    if (kind === 'zeile' || kind === 'siedlung') for (let a = a0 + 10; a < a1 - 6; a += 32) put('line', [at(a, b0 - 9), at(a + 6, b0 - 11), at(a, b0 - 7)], 7, 3.4)
  }

  // ── A playground with nothing in it on the map ──────────────────────────────
  for (const g of plays) {
    if (toys.some((t) => inRing(t, g.ring))) continue
    const c = { x: g.ring.reduce((s, p) => s + p.x, 0) / g.ring.length, y: g.ring.reduce((s, p) => s + p.y, 0) / g.ring.length }
    let r = Infinity
    for (let i = 0; i < g.ring.length; i++) { const a = g.ring[i], b = g.ring[(i + 1) % g.ring.length], ex = b.x - a.x, ey = b.y - a.y, t = Math.max(0, Math.min(1, ((c.x - a.x) * ex + (c.y - a.y) * ey) / (ex * ex + ey * ey || 1))); r = Math.min(r, Math.hypot(a.x + ex * t - c.x, a.y + ey * t - c.y)) }
    if (!inRing(c, g.ring) || r < 2.5) continue
    const turn = variate(g.id, 511) * Math.PI * 2, sets = r > 7 ? LARGE : r > 4.2 ? MIDDLE : SMALL, kinds = sets[Math.floor(variate(g.id, 512) * sets.length)]
    kinds.forEach((k, i) => { const w = turn + (i * Math.PI * 2) / kinds.length, d = kinds.length > 1 ? Math.min(r * 0.6, r > 7 ? 7.5 : 4.2) : 0; typical.push({ id: `yard-${g.id}-play-${i}`, kind: 'furniture', point: back({ x: c.x + Math.cos(w) * d, y: c.y + Math.sin(w) * d }), height: none, style: styles.play(k) }) })
  }
  return { mapped, typical }
}

// ── The bodies ────────────────────────────────────────────────────────────────

const METAL: RGB = [0.40, 0.41, 0.42], DARK: RGB = [0.05, 0.052, 0.056], WOOD: RGB = [0.24, 0.145, 0.085], CONCRETE: RGB = [0.44, 0.43, 0.41], RUBBER: RGB = [0.055, 0.055, 0.058]
const FRAMES: RGB[] = [[0.08, 0.16, 0.30], [0.42, 0.06, 0.05], [0.10, 0.10, 0.10], [0.55, 0.55, 0.53], [0.09, 0.22, 0.13], [0.55, 0.36, 0.06]]
const CLOTHS: RGB[] = [[0.74, 0.74, 0.72], [0.12, 0.2, 0.36], [0.55, 0.14, 0.12], [0.62, 0.58, 0.46], [0.42, 0.55, 0.62], [0.70, 0.56, 0.30]]
/** Rubbish, paper, packaging, garden waste; glass in the south. */
const LIDS: Record<HousingCulture, RGB[]> = { central: [[0.09, 0.09, 0.095], [0.05, 0.15, 0.36], [0.62, 0.44, 0.04], [0.17, 0.095, 0.05]], south: [[0.10, 0.22, 0.12], [0.06, 0.18, 0.42], [0.62, 0.46, 0.05], [0.20, 0.11, 0.06]], japan: [[0.30, 0.42, 0.46], [0.36, 0.37, 0.37], [0.30, 0.42, 0.46], [0.36, 0.37, 0.37]] }

/** One thing of a yard, its middle at the kit's own origin and its long side along `u`. `near`: worth a bicycle's spokes. */
export function yardThing(kit: ReliefKit, id: string, y: YardStyle, u: P2, near: boolean): void {
  const n: P2 = { x: -u.y, y: u.x }, L = y.lengthM, at = (a: number, b: number): P2 => ({ x: u.x * a + n.x * b, y: u.y * a + n.y * b }), dice = (c: number): number => variate(id, c)
  if (y.what === 'bikes') { kit.box('fine', at(0, 0), u, L + 0.6, 1.9, -0.25, 0.3, mix(CONCRETE, 0.85)); racks(L, 0.05) }
  else if (y.what === 'shed') {
    // A lean-to of corrugated sheet on slim posts, and the bicycles under it.
    kit.box('fine', at(0, 0), u, L + 0.4, 2.2, -0.25, 0.3, mix(CONCRETE, 0.9))
    for (let k = 0, c = Math.max(1, Math.round(L / 2.6)); k <= c; k++) { kit.box('bold', at(-L / 2 + (k * L) / c, 0.85), u, 0.08, 0.08, 0, 2.15, METAL); kit.box('fine', at(-L / 2 + (k * L) / c, 0.1), u, 0.06, 1.9, 2.1, 0.07, METAL) }
    kit.box('bold', at(0, 0.05), u, L + 0.5, 2.3, 2.18, 0.07, [0.50, 0.53, 0.53]); for (let k = 0; k < L * 2; k++) if (near) kit.box('fine', at(-L / 2 + k * 0.5, 0.05), u, 0.1, 2.3, 2.25, 0.03, [0.44, 0.47, 0.47])
    racks(L, 0.05)
  } else if (y.what === 'bins' || y.what === 'containers') {
    const lids = y.streams?.length ? y.streams.map((i) => STREAMS[i][1]) : LIDS[y.culture ?? 'central'], big = y.what === 'containers', japan = y.culture === 'japan' && !big, w = big ? 1.5 : 1.15, count = Math.max(1, Math.floor((L - 0.3) / (w + 0.12)))
    if (!big) {
      kit.box('bold', at(0, 0), u, L, 1.7, -0.3, 0.36, CONCRETE)
      for (const [a, b, l, d] of [[0, 0.8, L, 0.09], [-L / 2, 0, 0.09, 1.7], [L / 2, 0, 0.09, 1.7]]) kit.box('bold', at(a, b), u, l, d, 0, japan ? 1.05 : 1.45, japan ? CONCRETE : WOOD)
    }
    // In Japan it is a pen with a net; the bags come out on the day.
    if (japan) { kit.box('bold', at(0, 0), u, L - 0.2, 1.5, 1.02, 0.03, [0.06, 0.20, 0.24]); return }
    for (let k = 0; k < count; k++) {
      const c = (k - (count - 1) / 2) * (w + 0.12), t = lids[k % lids.length], high = big ? 1.35 : 0.95, body: RGB = big ? (y.streams?.length ? [0.33, 0.345, 0.35] : mix(t, 1.1)) : [0.10, 0.105, 0.11]
      kit.box('bold', at(c, -0.05), u, w, big ? 1.15 : 0.95, 0.16, high, body); kit.box('bold', at(c, -0.05), u, w + 0.07, big ? 1.2 : 1.05, 0.16 + high, big ? 0.2 : 0.1, t); kit.box('fine', at(c, big ? -0.68 : -0.6), u, w * 0.8, 0.04, 0.16 + high - 0.12, 0.05, METAL)
      for (const q of [-1, 1]) kit.box('fine', at(c + q * w * 0.4, -0.45), u, 0.08, 0.18, 0.02, 0.17, RUBBER)
    }
  } else {
    // Two posts like a T with lines between them; somebody has washed.
    for (const q of [-1, 1]) { kit.box('bold', at((q * L) / 2, 0), u, 0.09, 0.09, -0.3, 2.35, METAL); kit.box('bold', at((q * L) / 2, 0), u, 0.08, 1.7, 1.98, 0.08, METAL) }
    for (const b of [-0.78, -0.26, 0.26, 0.78]) {
      kit.box('fine', at(0, b), u, L, 0.014, 2.02, 0.014, [0.6, 0.6, 0.58])
      if (dice(520 + Math.round(b * 10)) < 0.45) continue
      for (let k = 0; k < 9; k++) { const t = (hashId(`${id}#${b}`) >>> k) % 89, l = 0.4 + (t % 5) * 0.16; if (t % 4) kit.box('fine', at(-L / 2 + 0.7 + k * ((L - 1.4) / 8), b), u, 0.32 + (t % 3) * 0.14, 0.02, 2.02 - l, l, CLOTHS[t % CLOTHS.length]) }
    }
  }
  /** Hoops across, and to some of them a bicycle. */
  function racks(long: number, z: number): void {
    const c = Math.max(2, Math.round(long / 0.8))
    for (let k = 0; k < c; k++) {
      const x = (k - (c - 1) / 2) * (long / c)
      for (const q of [-0.35, 0.35]) kit.box('fine', at(x, q), u, 0.05, 0.05, z, 0.8, METAL)
      kit.box('fine', at(x, 0), u, 0.05, 0.75, z + 0.78, 0.05, METAL)
      if (near) for (const s of [0.17, -0.2]) if (dice(530 + k * 2 + (s > 0 ? 1 : 0)) < 0.5) bicycle(x + s, z, FRAMES[(hashId(id) + k * 3 + (s > 0 ? 1 : 0)) % FRAMES.length], (k + (s > 0 ? 1 : 0)) % 2 ? 1 : -1)
    }
  }
  function bicycle(x: number, z: number, t: RGB, d: number): void {
    const part = (b: number, l: number, z0: number, h: number, c: RGB, w = 0.035): void => { kit.box('fine', at(x, b * d), u, w, l, z + z0, h, c) }
    // Wheels of eight sides, as far as upright boxes go.
    for (const w of [-0.52, 0.52]) { part(w, 0.28, 0, 0.04, RUBBER); part(w, 0.28, 0.63, 0.04, RUBBER); for (const s of [-1, 1]) { part(w + s * 0.32, 0.04, 0.2, 0.28, RUBBER); part(w + s * 0.24, 0.13, 0.07, 0.1, RUBBER); part(w + s * 0.24, 0.13, 0.5, 0.1, RUBBER) } part(w, 0.08, 0.3, 0.08, METAL) }
    part(0, 0.62, 0.66, 0.045, t); part(-0.08, 0.05, 0.28, 0.62, t); part(0.4, 0.05, 0.36, 0.6, t); part(-0.26, 0.5, 0.31, 0.045, t); part(0.16, 0.42, 0.42, 0.045, t)
    part(-0.1, 0.24, 0.9, 0.07, DARK, 0.13); part(0.4, 0.05, 0.96, 0.05, DARK, 0.52); part(0, 0.18, 0.24, 0.1, DARK, 0.05)
  }
}
const mix = (t: RGB, k: number): RGB => [t[0] * k, t[1] * k, t[2] * k]
