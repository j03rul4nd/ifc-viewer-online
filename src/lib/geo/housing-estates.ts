// ─── housing-estates ──────────────────────────────────────────────────────────
// Which way of living together a block of flats is: a slab of a Spanish polígono, the newer
// flats round a garden and a pool they share, a danchi,
// a German Zeile or Plattenbau, an estate of the twenties, a perimeter block with its
// yards, a terrace of houses. They are told apart by what the map holds: the use, the
// storeys, the shape and depth of the plan, the period where it is mapped, and what a
// building touches: a slab drawn stair by stair is still one slab, and a ring of plots
// is a block. Never by a name or a place on a list.
//
// It also answers where people go in: the mapped entrances, and where nobody mapped any,
// one door to each stair on the side a way comes to. Those are an ESTIMATE, like the
// windows (housing-front draws both).
//
// PURE: features and raw elements in, `style.housing` out.

import { buildingRegion } from './feature-variation'
import { houseCountry } from './house-families'
import { streetFinder, type StreetFinder } from './house-streets'
import type { LatLonPoint, OsmFeature } from './osm-features'

export type HousingFamily = 'bloc-es' | /** Flats of the last decades in Spain round a garden and a pool of their own. */ 'comunidad' | 'danchi' | /** The block of flats of a Japanese street (mall-kinds, streetForm). */ 'mansion' | 'platte' | 'zeile' | 'siedlung' | 'blockrand' | 'reihe'

export interface HousingStyle {
  family: HousingFamily
  /** Looks out of the side with the stairs (or the access galleries): a unit vector, x east, y north. */
  face: { x: number; y: number }
  doors: LatLonPoint[]
  /** Somebody mapped those doors. */
  mapped?: boolean
  /** Somebody mapped a shop, a bar or an office at a door of it. */
  shops?: boolean
  /** As wide as it is deep: it has no blank end. */
  tower?: boolean
  /** The number the block is known by, where its name says one. */
  number?: number
  /** A small mapped piece of a slab: the hall one goes in by, or the tower of its stairs. */
  piece?: 'hall' | 'stairs'
  /** Its parts agree on tones and balconies: the slab they are pieces of. */
  slab: string
}

/**
 * What the pieces of a mapped slab are of it. A piece says only its outline and its storeys:
 * a single low one of a few square metres is an entrance hall, a slim one as high as the slab
 * its stairs. Where the halls are mapped the slab itself has no doors.
 */
export function housingPieces(h: HousingStyle, pieces: ReadonlyArray<{ ring: ReadonlyArray<LatLonPoint>; heightM: number }>): HousingStyle[] {
  const m2 = (r: ReadonlyArray<LatLonPoint>): number => Math.abs(areaOf(r.map((p) => ({ x: (p.lon - r[0].lon) * 111_320 * Math.cos((r[0].lat * Math.PI) / 180), y: (p.lat - r[0].lat) * 111_320 }))))
  const top = Math.max(...pieces.map((p) => p.heightM))
  const kind = pieces.map((p): HousingStyle['piece'] => (m2(p.ring) > 48 || top < 11 ? undefined : p.heightM < 5 ? 'hall' : p.heightM > top * 0.8 ? 'stairs' : undefined))
  const halls = kind.includes('hall')
  return kind.map((piece) => (piece ? { ...h, piece, doors: [] } : halls ? { ...h, doors: [] } : h))
}

type P = { x: number; y: number }
type Tags = Record<string, string>
interface Raw { type?: string; id?: number; tags?: Tags; lat?: number; lon?: number }

/** Where the building trade is Germany's or its neighbours': south, west, north, east. */
const CENTRAL: ReadonlyArray<readonly [number, number, number, number]> = [[47.2, 7.6, 55.1, 24.2], [49.4, 6.1, 53.7, 7.6]]
const isCentral = (lat: number, lon: number): boolean => CENTRAL.some(([s, w, n, e]) => lat >= s && lat <= n && lon >= w && lon <= e)

export type HousingCulture = 'south' | 'japan' | 'central'
/** Whose way of building flats is known here; null elsewhere, and there nothing changes. */
export function housingCulture(lat: number, lon: number): HousingCulture | null {
  if (houseCountry(lat, lon) === 'jp') return 'japan'
  if (houseCountry(lat, lon) !== 'other') return null
  if (buildingRegion(lat, lon) === 'mediterranean') return 'south'
  return isCentral(lat, lon) ? 'central' : null
}

/** Metres between two stairs of one slab. */
export const STAIR_M: Record<HousingFamily, number> = { 'bloc-es': 16, comunidad: 22, danchi: 42, mansion: 60, platte: 14.4, zeile: 16.5, siedlung: 14, blockrand: 60, reihe: 6 }

/** From a building to the middle of the pool that is its own, metres: a garden's width. A tower stands further off, and counts twice that. */
const SHARED_M = 36

export interface PlanBox { u: P; long: number; deep: number; c: P; area: number }
/** The narrowest box round some points, along one of the given directions. */
export function planBox(pts: ReadonlyArray<P>, dirs: ReadonlyArray<P>, area: number): PlanBox | null {
  let best: PlanBox | null = null
  for (const u of dirs) {
    let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity
    for (const p of pts) { const a = p.x * u.x + p.y * u.y, b = p.y * u.x - p.x * u.y; a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, b); b1 = Math.max(b1, b) }
    const w = a1 - a0, d = b1 - b0
    if (best && w * d >= best.long * best.deep) continue
    const a = (a0 + a1) / 2, b = (b0 + b1) / 2, c = { x: a * u.x - b * u.y, y: a * u.y + b * u.x }
    best = w >= d ? { u, long: w, deep: d, c, area } : { u: { x: -u.y, y: u.x }, long: d, deep: w, c, area }
  }
  return best
}

export interface HousingShape {
  use: string | undefined
  /** `building=terrace`: one outline, many houses. */
  terrace: boolean
  /** Counted, or worked out of a measured height; undefined when it is a guess. */
  levels?: number
  /** The building's own box. */
  own: PlanBox
  /** The box round all it touches, and how many they are. */
  slab: PlanBox; pieces: number
  /** Something else as high stands against its long sides. */
  hemmed: boolean
  /** Its pieces are of one height, as what is built at once is. */
  even: boolean
  holes: boolean
  pitched: boolean
  /** A year, where one is mapped. */
  year?: number
  /** The modern movement by name (`building:architecture`). */
  modern: boolean
  /** A pool or a paddle court of its own is mapped beside it: nobody built those into a polígono. */
  shares?: boolean
}

/** The family, or null for what is none of them: that keeps its street's own front. */
export function housingFamily(c: HousingCulture, h: HousingShape): HousingFamily | null {
  const flats = h.use === 'apartments', vague = h.use === undefined || h.use === 'generic'
  const depth = h.slab.area / Math.max(1, h.slab.long), slab = h.even && h.slab.long >= 26 && depth <= 17 && h.slab.long >= h.slab.deep * 1.7, L = h.levels
  if (c === 'south') {
    if (!flats && !(vague && ((L ?? 0) >= 5 || (h.shares && h.own.area >= 260 && h.own.area < 2400 && (L ?? 4) >= 3)))) return null
    // The pool in its yard says when it was built better than its shape does.
    if ((h.shares || (h.year ?? 0) >= 1990) && h.own.area >= 130 && (L ?? 4) >= 3 && (h.year ?? 9999) >= 1975) return 'comunidad'
    if (h.holes || h.hemmed || h.own.area < 130) return null
    // On its own ground: a slab, or a tower as wide as it is deep.
    if (slab && depth >= 6.5 && (L === undefined ? h.slab.long >= 42 && flats : L >= 4)) return 'bloc-es'
    return flats && h.pieces === 1 && (L ?? 0) >= 9 && h.own.area < 900 ? 'bloc-es' : null
  }
  if (c === 'japan') {
    if (!flats || h.holes || h.hemmed) return null
    return h.slab.long >= 36 && depth <= 17 && depth >= 5.5 && (L === undefined || L >= 4) && h.slab.long >= h.slab.deep * 1.3 ? 'danchi' : null
  }
  if (h.terrace) return h.own.long >= 11 && h.own.area / h.own.long <= 14 && (L ?? 2) <= 3 ? 'reihe' : null
  // The same row with every house drawn: four or more in a line, each a house wide.
  if (h.use === 'house') return h.pieces >= 4 && h.own.area < 130 && (L ?? 2) <= 3 && depth <= 15 && h.slab.long >= h.slab.deep * 1.8 ? 'reihe' : null
  if (!flats && !(vague && h.pieces >= 6 && (L ?? 0) >= 4)) return null
  if (h.own.area < 70) return null
  const old = (h.year ?? 9999) < 1919, twenties = h.modern || (h.year !== undefined && h.year >= 1919 && h.year < 1940)
  if (twenties && (L ?? 3) <= 5) return 'siedlung'
  if (!old && slab && !h.hemmed && depth >= 6.5) {
    // Six storeys need a lift, and flats with lifts under a flat roof came in panels.
    if ((L ?? 0) >= 6 && !h.pitched) return 'platte'
    if (L === undefined || L <= 5) return h.pieces >= 3 && (L ?? 4) <= 3 && !h.pitched ? 'siedlung' : 'zeile'
  }
  if ((L ?? 0) >= 9 && !h.pitched && !h.hemmed && h.own.area < 1200) return 'platte'
  // A chain of stairs that bends: an estate if it is low, a perimeter block if it is not.
  if (h.pieces >= 3 && L !== undefined && L <= 3) return 'siedlung'
  if (old || ((h.pieces >= 2 || h.hemmed) && (L ?? 0) >= 4) || (h.holes && (L ?? 0) >= 4 && (L ?? 0) <= 7)) return 'blockrand'
  return slab && !h.hemmed ? 'zeile' : null
}

const DOOR = /^(yes|main|home|staircase|entrance)$/
const num = (v: string | undefined): number | undefined => { const n = Number.parseFloat(v ?? ''); return Number.isFinite(n) && n > 0 ? n : undefined }
/** The number in a block's own name: "8号棟". In full-width figures too. */
export function blockNumber(name: string | undefined): number | undefined {
  const m = (name ?? '').normalize('NFKC').match(/(\d{1,3})\s*号棟/)
  return m ? Number(m[1]) : undefined
}

const within = (p: P, r: ReadonlyArray<P>): boolean => { let hit = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i].y > p.y !== r[j].y > p.y && p.x < ((r[j].x - r[i].x) * (p.y - r[i].y)) / (r[j].y - r[i].y) + r[i].x) hit = !hit; return hit }
const areaOf = (r: ReadonlyArray<P>): number => { let s = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) s += r[j].x * r[i].y - r[i].x * r[j].y; return s / 2 }

/** Says of every block of flats which family it is of, its entrance side and its doors. Nothing happens where the culture is not known. */
export function markHousing(features: ReadonlyArray<OsmFeature>, elements: ReadonlyArray<unknown>): void {
  const o = features.find((f) => f.kind === 'building' && f.ring?.length)?.ring?.[0]
  if (!o) return
  const culture = housingCulture(o.lat, o.lon)
  if (!culture) return
  const ky = 111_320, kx = ky * Math.cos((o.lat * Math.PI) / 180)
  const m = (p: LatLonPoint): P => ({ x: (p.lon - o.lon) * kx, y: (p.lat - o.lat) * ky })
  const back = (p: P): LatLonPoint => ({ lat: o.lat + p.y / ky, lon: o.lon + p.x / kx })
  // Corners are shared to the last digit: neighbours are who has two of ours.
  const key = (p: LatLonPoint): number => Math.round((p.lat - o.lat) * 1e7) * 8_388_608 + Math.round((p.lon - o.lon) * 1e7)

  const tags = new Map<string, Tags>(), doors = new Map<number, LatLonPoint>()
  const trade = new Set<number>()
  for (const raw of elements) {
    const e = raw as Raw
    if (!e?.tags) continue
    if (e.type === 'node') {
      if (e.lat === undefined || e.lon === undefined) continue
      const t = e.tags, at = { lat: e.lat, lon: e.lon }
      if (t['shop'] || t['office'] || t['craft'] || t['entrance'] === 'shop' || /^(restaurant|cafe|bar|pub|fast_food|ice_cream|pharmacy|bank)$/.test(t['amenity'] ?? '')) trade.add(key(at))
      else if (DOOR.test(t['entrance'] ?? '')) doors.set(key(at), at)
    }
    else if (e.tags['building']) tags.set(`${e.type === 'relation' ? 'r' : 'w'}${e.id}`, e.tags)
  }
  interface Home { f: OsmFeature; t: Tags; ring: P[]; keys: number[]; area: number; root: number }
  const homes: Home[] = []
  for (const f of features) {
    if (f.kind !== 'building' || !f.ring || f.ring.length < 3 || f.isBuildingPart) continue
    const s = f.style, u = s.use
    if (s.openCanopy || s.stone || s.alpine || s.monument || !(u === undefined || u === 'generic' || u === 'apartments' || u === 'house')) continue
    const ring = f.ring.map(m)
    const area = areaOf(ring)
    if (area < 0) ring.reverse()
    homes.push({ f, t: tags.get(f.id.replace(/^(r\d+)-\d+$/, '$1')) ?? {}, ring, keys: f.ring.map(key), area: Math.abs(area), root: homes.length })
  }
  if (!homes.length) return
  const find = (i: number): number => { while (homes[i].root !== i) i = homes[i].root = homes[homes[i].root].root; return i }
  // Only what is lived in joins a slab: a garage against its gable is not a piece of it.
  const owner = new Map<number, number[]>()
  homes.forEach((h, i) => { if (h.area > 32) for (const k of h.keys) { const at = owner.get(k); if (at) at.push(i); else owner.set(k, [i]) } })
  const met = new Map<number, number>()
  for (const at of owner.values()) for (let a = 0; a < at.length; a++) for (let b = a + 1; b < at.length; b++) {
    if (at[a] === at[b]) continue
    const pair = at[a] * 100_000 + at[b], n = (met.get(pair) ?? 0) + 1
    met.set(pair, n)
    if (n === 2) homes[find(at[a])].root = find(at[b])
  }
  // Pools and paddle courts among the houses. A public one has a name, a fee or an open door, a hotel's is a hotel's.
  const leisure: P[] = []
  if (culture === 'south') for (const raw of elements) {
    const e = raw as Raw & { geometry?: ReadonlyArray<LatLonPoint | null> }, t = e?.tags
    if (!t || !e.geometry || e.geometry.length < 4) continue
    const pool = t['leisure'] === 'swimming_pool', padel = t['leisure'] === 'pitch' && /padel|paddel|paddle|tennis/.test(t['sport'] ?? '')
    if (!(pool || padel) || t['name'] || t['operator'] || t['fee'] === 'yes' || /^(yes|public|permissive)$/.test(t['access'] ?? '')) continue
    const r = e.geometry.filter((p): p is LatLonPoint => !!p).map(m), a = Math.abs(areaOf(r))
    if (a < (pool ? 28 : 120) || a > 620) continue
    leisure.push({ x: r.reduce((s, p) => s + p.x, 0) / r.length, y: r.reduce((s, p) => s + p.y, 0) / r.length })
  }
  const besidePool = (r: ReadonlyArray<P>, b: PlanBox, reach: number): boolean => leisure.some((c) => {
    if (Math.hypot(c.x - b.c.x, c.y - b.c.y) > b.long / 2 + reach + 4) return false
    if (within(c, r)) return true
    return r.some((p, i) => { const q = r[(i + 1) % r.length], dx = q.x - p.x, dy = q.y - p.y, k = Math.max(0, Math.min(1, ((c.x - p.x) * dx + (c.y - p.y) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(p.x + dx * k - c.x, p.y + dy * k - c.y) < reach })
  })
  const sets = new Map<number, number[]>()
  homes.forEach((_, i) => { const r = find(i), s = sets.get(r); if (s) s.push(i); else sets.set(r, [i]) })

  const dirsOf = (ring: ReadonlyArray<P>): P[] => {
    const out: Array<P & { l: number }> = []
    for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length], l = Math.hypot(b.x - a.x, b.y - a.y); if (l > 2) out.push({ x: (b.x - a.x) / l, y: (b.y - a.y) / l, l }) }
    return out.sort((a, b) => b.l - a.l).slice(0, 4)
  }
  let streets: StreetFinder | undefined, ways: StreetFinder | undefined
  const roads = (all: boolean): StreetFinder => streetFinder((function* () {
    for (const f of features) {
      if (f.kind !== 'road' || !f.ring || f.ring.length < 2 || f.vertical?.structure === 'tunnel') continue
      const h = f.style.highway
      if (all ? h === 'steps' : h === 'service' || h === 'track' || f.style.roadClass !== 'vehicular') continue
      yield f.ring.map(m)
    }
  })())

  // Party walls that share no corner: a point just outside a long side is in somebody else's house.
  const spans = homes.map((h) => { let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; for (const p of h.ring) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y) } return [x0, x1, y0, y1] })
  const hemmed = (set: ReadonlyArray<number>, b: PlanBox, heightM: number): boolean => {
    const near = homes.flatMap((h, i) => { const s = spans[i], r = b.long / 2 + 2; return set.includes(i) || h.area < 45 || h.f.height.heightM < heightM * 0.5 || s[0] > b.c.x + r || s[1] < b.c.x - r || s[2] > b.c.y + r || s[3] < b.c.y - r ? [] : [h.ring] })
    if (!near.length) return false
    let hits = 0
    for (const q of [-1, 1]) for (const k of [-0.4, -0.15, 0.15, 0.4]) { const d = (b.deep / 2 + 0.8) * q, p = { x: b.c.x + b.u.x * b.long * k - b.u.y * d, y: b.c.y + b.u.y * b.long * k + b.u.x * d }; if (near.some((r) => within(p, r))) hits++ }
    return hits >= 2
  }

  // Walls shared with a shop, an office or a school beside it, which no set of homes takes in.
  const inSet = new Set(homes.map((h) => h.f.id)), walls = new Set<string>(), edge = (a: number, b: number): string => (a < b ? `${a}|${b}` : `${b}|${a}`)
  for (const f of features) {
    if (f.kind !== 'building' || !f.ring || f.isBuildingPart || inSet.has(f.id)) continue
    const k = f.ring.map(key)
    k.forEach((a, i) => walls.add(edge(a, k[(i + 1) % k.length])))
  }
  /** How much of the outline of a set stands against somebody else's wall. */
  const taken = (all: ReadonlyArray<Home>): number => {
    let sum = 0, hit = 0
    const inside = new Map<string, number>()
    for (const h of all) h.keys.forEach((a, i) => { const e = edge(a, h.keys[(i + 1) % h.keys.length]); inside.set(e, (inside.get(e) ?? 0) + 1) })
    for (const h of all) h.keys.forEach((a, i) => {
      const r = h.f.ring!, e = edge(a, h.keys[(i + 1) % h.keys.length]), p = m(r[i]), q = m(r[(i + 1) % r.length]), l = Math.hypot(q.x - p.x, q.y - p.y)
      if (inside.get(e)! > 1) return
      sum += l; if (walls.has(e)) hit += l
    })
    return sum ? hit / sum : 0
  }

  for (const set of sets.values()) {
    const all = set.map((i) => homes[i]), pts = all.flatMap((h) => h.ring), big = all.reduce((a, b) => (b.area > a.area ? b : a))
    const box = planBox(pts, dirsOf(big.ring), all.reduce((s, h) => s + h.area, 0))
    if (!box) continue
    const known = all.filter((h) => h.area > 100 && h.f.height.basis !== 'guess').map((h) => h.f.height.heightM), even = !known.length || Math.max(...known) - Math.min(...known) < 7
    const slabId = big.f.id, tight = set.length < 40 && box.area >= 130 && (box.long >= box.deep * 1.3 || big.f.height.heightM > 24) && (taken(all) > 0.15 || all.some((h) => h.f.style.use === 'apartments') && hemmed(set, box, big.f.height.heightM))
    let side: P | undefined
    for (const h of all) {
      const own = set.length === 1 ? box : planBox(h.ring, dirsOf(h.ring), h.area)
      if (!own) continue
      const levels = h.f.height.basis === 'guess' ? undefined : num(h.t['building:levels']) ?? Math.max(1, Math.round((h.f.height.heightM - 1) / 3))
      const roof = h.t['roof:shape'], arch = `${h.t['building:architecture'] ?? ''} ${h.t['architect:style'] ?? ''}`
      const family = housingFamily(culture, {
        use: h.f.style.use, terrace: h.t['building'] === 'terrace', levels, own, slab: box, pieces: set.length, hemmed: tight, even, holes: !!h.f.holes?.length,
        shares: leisure.length > 0 && besidePool(h.ring, own, (levels ?? 0) >= 9 && h.area < 900 ? 2 * SHARED_M : SHARED_M),
        pitched: roof !== undefined && roof !== 'flat', year: num((h.t['start_date'] ?? h.t['construction_date'])?.match(/\d{4}/)?.[0]), modern: /new_objectivity|modern(ism|e)|bauhaus/.test(arch),
      })
      if (!family) continue
      const straight = family === 'bloc-es' || family === 'danchi' || family === 'platte' || family === 'zeile'
      const mine: P[] = []
      h.f.ring!.forEach((p, i) => { if (doors.has(h.keys[i])) mine.push(m(p)) })
      // The side people go in by.
      let face: P
      if (straight) {
        if (!side) {
          const n = { x: -box.u.y, y: box.u.x }, sign = (p: P): number => Math.sign((p.x - box.c.x) * n.x + (p.y - box.c.y) * n.y)
          let s = 0
          for (const q of all) q.f.ring!.forEach((p, i) => { if (doors.has(q.keys[i])) s += sign(m(p)) })
          // A gallery looks north, so that the rooms have the sun.
          if (!s && family === 'danchi' && Math.abs(n.y) > 0.35) s = Math.sign(n.y)
          if (!s) {
            ways ??= roads(true)
            const near = (q: number): number => { let d = 0; for (const k of [-0.36, -0.12, 0.12, 0.36]) { const p = { x: box.c.x + box.u.x * box.long * k + n.x * q * box.deep / 2, y: box.c.y + box.u.y * box.long * k + n.y * q * box.deep / 2 }, w = ways!(p.x + n.x * q * 2, p.y + n.y * q * 2); d += w && w.dx * n.x * q + w.dy * n.y * q > 0 ? w.d : 36 } return d }
            s = near(1) <= near(-1) ? 1 : -1
          }
          s = Math.sign(s)
          side = { x: n.x * s, y: n.y * s }
        }
        face = side
      } else {
        // The free wall that has a street before it; of two, the longer.
        streets ??= roads(false); ways ??= family === 'siedlung' ? roads(true) : ways
        let best = Infinity, at: P = { x: -own.u.y, y: own.u.x }
        for (let i = 0; i < h.ring.length; i++) {
          const a = h.ring[i], b = h.ring[(i + 1) % h.ring.length], l = Math.hypot(b.x - a.x, b.y - a.y)
          if (l < 3) continue
          const n = { x: (b.y - a.y) / l, y: -(b.x - a.x) / l }, c = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, ka = key(back(a)), kb = key(back(b))
          if (set.length > 1 && (owner.get(ka)?.length ?? 0) > 1 && (owner.get(kb)?.length ?? 0) > 1 && owner.get(ka)!.some((q) => homes[q] !== h && owner.get(kb)!.includes(q))) continue
          const w = streets(c.x + n.x * 1.5, c.y + n.y * 1.5) ?? (family === 'siedlung' ? ways?.(c.x + n.x * 1.5, c.y + n.y * 1.5) : null)
          const d = (w && (w.dx * n.x + w.dy * n.y) / Math.max(0.1, w.d) > 0.5 ? w.d : 40) - Math.min(l, 10) * 0.5 - mine.filter((q) => Math.abs((q.x - a.x) * n.x + (q.y - a.y) * n.y) < 0.6).length * 30
          if (d < best) { best = d; at = n }
        }
        face = at
      }
      // The doors: those somebody mapped on that side, or one to a stair.
      const along = { x: -face.y, y: face.x }, onFace = mine.filter((p) => { for (let i = 0; i < h.ring.length; i++) { const a = h.ring[i], b = h.ring[(i + 1) % h.ring.length], l = Math.hypot(b.x - a.x, b.y - a.y); if (l > 1 && ((b.y - a.y) * face.x - (b.x - a.x) * face.y) / l > 0.8 && Math.abs(((p.x - a.x) * (b.y - a.y) - (p.y - a.y) * (b.x - a.x)) / l) < 0.4 && ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / l > -0.4 && ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / l < l + 0.4) return true } return false })
      let at = onFace
      if (!at.length || (straight && at.length < 2 && own.long > 45)) {
        let a0 = Infinity, a1 = -Infinity, out = -Infinity
        for (const p of h.ring) { const a = p.x * along.x + p.y * along.y; a0 = Math.min(a0, a); a1 = Math.max(a1, a); out = Math.max(out, p.x * face.x + p.y * face.y) }
        const n = Math.max(1, Math.round((a1 - a0) / STAIR_M[family]))
        at = Array.from({ length: n }, (_, k) => { const a = a0 + ((a1 - a0) * (k + 0.5)) / n; return { x: along.x * a + face.x * out, y: along.y * a + face.y * out } })
      }
      const no = culture === 'japan' ? blockNumber(h.t['name']) : undefined
      h.f.style = { ...h.f.style, housing: { family, face, doors: at.map(back), slab: slabId, ...(straight && box.long < box.deep * 1.7 && box.long < 34 ? { tower: true } : {}), ...(at === onFace ? { mapped: true } : {}), ...(no ? { number: no } : {}), ...(family === 'blockrand' && h.keys.some((k) => trade.has(k)) ? { shops: true } : {}) } }
      // Nobody counted a danchi's floors: the short ones are climbed, the long ones stand under the old 31 m rule.
      if (family === 'danchi' && h.f.height.basis === 'guess') h.f.height = { ...h.f.height, heightM: box.long >= 58 ? 31 : 14.6, source: 'rule' }
    }
  }
}
