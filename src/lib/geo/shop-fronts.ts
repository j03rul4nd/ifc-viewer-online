// ─── shop-fronts ──────────────────────────────────────────────────────────────
// THE MAPPED SHOPS OF A STREET: which wall each one opens in, and what it sells.
//
// OSM has a shop as a point somewhere in its building. The wall it opens in is
// the nearest one with a street, a square or a footway before it. That wall, and
// the trade (`shop`, `amenity`), are read off the map. How wide the front is, how
// it is fitted out and what lies behind the glass are ESTIMATES. No name is
// drawn and no mark of a firm.
//
// The walls of the district are cut for it by building-mesh (wall-openings); what
// stands in the hole is shop-front-mesh.
//
// PURE: raw OSM elements in, features in lat/lon out.

import type { OsmFeature } from './osm-features'

interface LL { lat: number; lon: number }
interface P2 { x: number; y: number }
interface RawElement {
  type: string; id: number; tags?: Record<string, string>; lat?: number; lon?: number
  geometry?: ReadonlyArray<LL | null>; members?: ReadonlyArray<{ role: string; geometry?: ReadonlyArray<LL | null> }>
}

/** What a front is fitted out for. */
export type ShopTrade = 'table' | 'fresh' | 'wear' | 'care' | 'desk' | 'goods'
export const TRADES: ReadonlyArray<ShopTrade> = ['table', 'fresh', 'wear', 'care', 'desk', 'goods']

/** A shop further than this from every wall is a kiosk, or deep inside a centre, metres. */
const INSIDE_M = 13
const OUTSIDE_M = 4
/** How near the wall a way for people or cars has to pass, metres. */
const STREET_M = 24
const MOST = 700

const AT_TABLES = /^(restaurant|cafe|bar|pub|fast_food|ice_cream|biergarten|food_court)$/
const AT_A_DESK = /^(bank|bureau_de_change|post_office|money_transfer|driving_school|language_school|car_rental)$/
const FRESH = /^(bakery|pastry|greengrocer|butcher|seafood|deli|cheese|farm|florist|supermarket|convenience|confectionery|chocolate|tea|coffee|wine|alcohol|beverages|food|grocery|frozen_food|garden_centre)$/
const WEAR = /^(clothes|shoes|boutique|bag|fashion|fashion_accessories|jewelry|watches|leather|fabric|sports|outdoor|baby_goods|second_hand|charity|tailor)$/
const CARE = /^(hairdresser|beauty|cosmetics|perfumery|massage|nails|tattoo|optician|chemist|medical_supply|hearing_aids|pet_grooming|laundry|dry_cleaning)$/
const DESK = /^(travel_agency|estate_agent|copyshop|mobile_phone|insurance|bookmaker|lottery|money_lender|pawnbroker|ticket|funeral_directors|photo)$/

/** What a shop is fitted out for, or null for what has no front of its own. */
export function shopTrade(t: Record<string, string>): { trade: ShopTrade; shut: boolean } | null {
  const shop = t['shop'], amenity = t['amenity'] ?? ''
  const shut = shop === 'vacant' || t['disused:shop'] !== undefined || t['abandoned:shop'] !== undefined
  if (shut) return { trade: 'goods', shut }
  if (AT_TABLES.test(amenity)) return { trade: 'table', shut }
  if (amenity === 'pharmacy') return { trade: 'care', shut }
  if (AT_A_DESK.test(amenity)) return { trade: 'desk', shut }
  // A centre or a store is a building of its own kind (mall-kinds).
  if (!shop || /^(no|mall|department_store|kiosk|car|car_repair|car_parts|motorcycle|gas|fuel|storage_rental|wholesale)$/.test(shop)) return null
  return { trade: FRESH.test(shop) ? 'fresh' : WEAR.test(shop) ? 'wear' : CARE.test(shop) ? 'care' : DESK.test(shop) ? 'desk' : 'goods', shut }
}

const good = (p: LL | null | undefined): p is LL => !!p && Number.isFinite(p.lat) && Number.isFinite(p.lon)
/** On the ground floor, as far as the map says. */
function atStreet(t: Record<string, string>): boolean {
  const l = t['level']
  return l === undefined ? t['indoor'] !== 'yes' : l.split(/[;,]/).some((v) => Number.parseFloat(v) === 0)
}

export function shopFronts(elements: ReadonlyArray<unknown>): OsmFeature[] {
  const shops: Array<{ id: string; at: LL; trade: ShopTrade; shut: boolean }> = [], seen = new Set<string>()
  const walls: LL[][] = [], ways: LL[][] = []
  for (const raw of elements) {
    const el = raw as RawElement, t = el?.tags
    if (!t || seen.has(`${el.type}${el.id}`)) continue
    seen.add(`${el.type}${el.id}`)
    const pts = el.type === 'way' ? (el.geometry ?? []).filter(good) : []
    if (t['building'] && t['building'] !== 'no' && t['building'] !== 'roof' && t['location'] !== 'underground') {
      const outers = el.type === 'way' ? [pts] : (el.members ?? []).filter((m) => m.role === 'outer').map((m) => (m.geometry ?? []).filter(good))
      for (const r of outers) if (r.length >= 2) walls.push(r)
    }
    if (el.type === 'way' && t['highway'] && !/^(motorway|trunk|construction|proposed|steps|corridor|elevator)/.test(t['highway']) && (t['tunnel'] ?? 'no') === 'no' && !(t['layer'] ?? '').startsWith('-') && pts.length >= 2) ways.push(pts)
    const kind = shops.length < MOST && atStreet(t) ? shopTrade(t) : null
    if (!kind) continue
    if (el.type === 'node' && good(el as LL)) shops.push({ id: `n${el.id}`, at: { lat: el.lat!, lon: el.lon! }, ...kind })
    else if (pts.length > 3) shops.push({ id: `w${el.id}`, at: { lat: pts.slice(1).reduce((s, p) => s + p.lat, 0) / (pts.length - 1), lon: pts.slice(1).reduce((s, p) => s + p.lon, 0) / (pts.length - 1) }, ...kind })
  }
  if (!shops.length || !walls.length) return []
  const o = shops[0].at, kx = 111_320 * Math.cos((o.lat * Math.PI) / 180), ky = 111_132
  const m = (p: LL): P2 => ({ x: (p.lon - o.lon) * kx, y: (p.lat - o.lat) * ky })

  // Streets as points every few metres, walls by the squares they cross.
  const CELL = 26, at = (p: P2): string => `${Math.floor(p.x / CELL)}:${Math.floor(p.y / CELL)}`
  const paths = new Map<string, P2[]>()
  for (const w of ways) for (let i = 1; i < w.length; i++) {
    const a = m(w[i - 1]), b = m(w[i]), n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 6))
    if (n > 400) continue
    for (let k = 0; k < n; k++) { const p = { x: a.x + (b.x - a.x) * k / n, y: a.y + (b.y - a.y) * k / n }, c = at(p), had = paths.get(c); if (had) had.push(p); else paths.set(c, [p]) }
  }
  interface Wall { a: P2; b: P2; len: number; u: P2; n: P2; ring: P2[] }
  const near = new Map<string, Wall[]>(), rings = new Map<string, P2[][]>()
  const put = <T>(map: Map<string, T[]>, k: string, v: T): void => { const had = map.get(k); if (!had) map.set(k, [v]); else if (had[had.length - 1] !== v) had.push(v) }
  for (const raw of walls) {
    const ring = raw.map(m)
    let area = 0
    for (let i = 0; i < ring.length; i++) { const p = ring[i], q = ring[(i + 1) % ring.length]; area += p.x * q.y - q.x * p.y }
    const xs = ring.map((p) => p.x), ys = ring.map((p) => p.y)
    const x0 = Math.floor(Math.min(...xs) / CELL), x1 = Math.floor(Math.max(...xs) / CELL), y0 = Math.floor(Math.min(...ys) / CELL), y1 = Math.floor(Math.max(...ys) / CELL)
    if ((x1 - x0) * (y1 - y0) > 900) continue
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) put(rings, `${x}:${y}`, ring)
    for (let i = 1; i < ring.length; i++) {
      const a = ring[i - 1], b = ring[i], len = Math.hypot(b.x - a.x, b.y - a.y)
      if (len < 2.8) continue
      const u = { x: (b.x - a.x) / len, y: (b.y - a.y) / len }, w: Wall = { a, b, len, u, n: area > 0 ? { x: u.y, y: -u.x } : { x: -u.y, y: u.x }, ring }
      for (let s = 0; s <= len + 5; s += 10) { const t = Math.min(s, len); put(near, at({ x: a.x + u.x * t, y: a.y + u.y * t }), w) }
    }
  }
  const round = <T>(map: Map<string, T[]>, p: P2): T[] => {
    const cx = Math.floor(p.x / CELL), cy = Math.floor(p.y / CELL), out: T[] = []
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const v of map.get(`${cx + i}:${cy + j}`) ?? []) out.push(v)
    return out
  }
  const indoors = (p: P2): boolean => (rings.get(at(p)) ?? []).some((r) => inside(p, r))

  const out: OsmFeature[] = []
  for (const s of shops) {
    const p = m(s.at), held = indoors(p)
    let best: { q: P2; w: Wall; d: number } | null = null
    for (const w of new Set(round(near, p))) {
      const t = Math.max(1.2, Math.min(w.len - 1.2, (p.x - w.a.x) * w.u.x + (p.y - w.a.y) * w.u.y)), q = { x: w.a.x + w.u.x * t, y: w.a.y + w.u.y * t }
      const d = Math.hypot(q.x - p.x, q.y - p.y)
      if (d > (held ? INSIDE_M : OUTSIDE_M) || (best && d >= best.d)) continue
      // Its own wall seen from inside, or the one it stands before.
      if (held !== ((p.x - q.x) * w.n.x + (p.y - q.y) * w.n.y < 0.05)) continue
      const front = { x: q.x + w.n.x * 1.6, y: q.y + w.n.y * 1.6 }
      if (indoors(front)) continue
      if (!round(paths, front).some((v) => { const x = v.x - q.x, y = v.y - q.y, ahead = x * w.n.x + y * w.n.y; return ahead > 0.5 && Math.hypot(x, y) < STREET_M })) continue
      best = { q, w, d }
    }
    if (!best) continue
    out.push({
      id: `${s.id}#front`, kind: 'furniture', point: { lat: o.lat + best.q.y / ky, lon: o.lon + best.q.x / kx }, height: { heightM: 0, minHeightM: 0, estimated: true },
      style: { roofShape: 'flat', roofHeightM: 0, furniture: 'shop_front', shopFront: {
        outDeg: ((Math.atan2(best.w.n.x, best.w.n.y) * 180) / Math.PI + 360) % 360, widthM: 3.2, heightM: 2.8, trade: s.trade, ...(s.shut ? { shut: true } : {}),
      } },
    })
  }
  return out
}

function inside(p: P2, ring: ReadonlyArray<P2>): boolean {
  let hit = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i], b = ring[j]
    if ((a.y > p.y) !== (b.y > p.y) && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) hit = !hit
  }
  return hit
}
