// ─── mall-kinds ───────────────────────────────────────────────────────────────
// WHAT KIND OF SHOP BUILDING EACH IS, by levels, footprint, tags and neighbours,
// never by the name of a city:
//
//   block  a department store or a mall as high as a street is wide: shop windows
//          and a canopy, then floors nobody looks out of (mall-block).
//   slim   a narrow building of a crowded Asian centre with a business on every
//          floor and its signs in a column at the corner (shop-signs).
//   hall   a low mall: shop windows along the walls a street or a walk passes,
//          and blank walls round the back (mall-form).
//
// In those same cities it also says what each ordinary building is (street-forms): a narrow one
// of businesses, an office, or flats.
//
// All need to know which of their walls look at a street. That is measured
// here, where the streets still are: `faces`, one figure per wall.
//
// PURE: features in, `style.store` out.

import { hashId, variate } from './feature-variation'
import { houseCountry } from './house-families'
import { isOldTown } from './japanese-town'
import type { LatLonPoint, OsmFeature } from './osm-features'
import type { StreetForm } from './street-forms'

export interface StoreStyle {
  kind: 'block' | 'slim' | 'hall'
  seed: number
  /** Middle of each wall and how much of a street it looks at: 0 none, 1 a lane, up to 3 an avenue or a square. */
  faces: ReadonlyArray<{ lat: number; lon: number; street: number; /** A neighbour stands a step away. */ gap?: boolean }>
  /** Its signs are few and dull: an old centre with rules for them. */
  quiet?: boolean
}

/** A mall from this height up is a block in a street, not a hall. Its floors are 4 to 5 m. */
const BLOCK_MIN_M = 21
const BLOCK_MIN_LEVELS = 5
const BLOCK_MIN_M2 = 300
/** A pavilion of a centre is a small hall (retail-park). */
const HALL_MIN_M2 = 45
const SLIM = { minM: 11, maxM: 46, minM2: 25, maxM2: 520 }
/** Shops counted round a building before its untagged neighbours pass for commerce, and how far, metres. */
const BUSY = 5, BUSY_M = 85
const CELL = 32
/** Two halls of a centre this far apart have a walk between them with shops on both sides, metres. */
const WALK_M: [number, number] = [4.5, 22]

/** Where signs climb the corners of ordinary commercial buildings: Japan and Korea, Taiwan, Hong Kong. */
const signCity = (lat: number, lon: number): boolean => (lon > 124.5 && lon < 146 && lat > 24 && lat < 46)
  || (lon > 119.9 && lon < 122.1 && lat > 21.8 && lat < 25.4) || (lon > 113.8 && lon < 114.5 && lat > 22.15 && lat < 22.55)

type P = { x: number; y: number }
type Seg = { a: P; b: P; w: number }

/** How much a street it is, for a shop front: a lane counts, a car park aisle does not. */
function weight(f: OsmFeature): number {
  const c = f.style.roadClass, w = f.widthM ?? 5
  if (c === 'pedestrian') return w >= 3.5 ? 1.7 : (f.style as { sidewalkWay?: boolean }).sidewalkWay ? 0.9 : 0.6
  return w >= 14 ? 3 : w >= 9 ? 2.4 : w >= 5 ? 1.5 : 1
}

/** Points of the map where somebody trades: with the shop buildings they say what a street lives on. */
interface Raw { type?: string; lat?: number; lon?: number; tags?: Record<string, string> }
const TRADES = /^(restaurant|cafe|bar|pub|fast_food|ice_cream|pharmacy|bank|clinic|dentist|doctors|nightclub|karaoke_box|cinema)$/

/**
 * What an ordinary building of a crowded Asian city is, by its use, its floor and its height, and by
 * whether its street trades. Null for what is a house, or tells nothing: that keeps its plain front.
 */
export function streetForm(use: string | undefined, m2: number, heightM: number, trades: boolean): StreetForm | null {
  if (heightM < 9.6 || m2 < 24) return null
  if (use === 'apartments') return m2 < 1600 && heightM < 48 ? 'flats' : null
  if (use === 'tower') return m2 < 200 && heightM < 40 ? 'zakkyo' : 'office'
  if (use !== undefined && use !== 'generic' && use !== 'retail') return null
  if (heightM >= 46 || m2 > 1500) return heightM >= 14 ? 'office' : null
  if (use === 'retail' || trades) return m2 <= SLIM.maxM2 && heightM >= SLIM.minM ? 'zakkyo' : m2 > SLIM.maxM2 && heightM >= 14 ? 'office' : null
  return 'flats'
}

export function markStores(features: ReadonlyArray<OsmFeature>, elements: ReadonlyArray<unknown> = []): void {
  const homes = features.filter((f) => f.kind === 'building' && f.ring && f.ring.length >= 3)
  const old = (f: OsmFeature): boolean => !!(f.style.chinese || f.style.masonry || f.style.lane || f.style.machiya)
  const at0 = homes[0]?.ring?.[0]
  if (!at0) return
  const asia = signCity(at0.lat, at0.lon), japan = houseCountry(at0.lat, at0.lon) === 'jp'
  const tall = homes.filter((f) => f.style.mall && !old(f) && f.height.minHeightM < 60 && f.style.roofShape === 'flat')
  if (!asia && !tall.length) return
  const kx = 111_320 * Math.cos((at0.lat * Math.PI) / 180), ky = 111_132
  const m = (p: LatLonPoint): P => ({ x: (p.lon - at0.lon) * kx, y: (p.lat - at0.lat) * ky })
  const area = (r: ReadonlyArray<P>): number => { let s = 0; for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length]; s += a.x * b.y - b.x * a.y } return s / 2 }

  const picked: Array<{ f: OsmFeature; kind: 'block' | 'slim' | 'hall' | 'plain'; ring: P[]; form?: StreetForm }> = []
  for (const f of tall) {
    const ring = f.ring!.map(m)
    if (f.height.heightM - f.height.minHeightM < 3 || Math.abs(area(ring)) < (f.height.heightM < BLOCK_MIN_M ? HALL_MIN_M2 : BLOCK_MIN_M2)) continue
    if (f.height.heightM >= BLOCK_MIN_M || (f.height.basis === 'levels' && f.height.heightM >= BLOCK_MIN_LEVELS * 3.2)) picked.push({ f, kind: 'block', ring })
    else if (f.height.minHeightM < 0.5 && !f.style.decks && !f.style.openCanopy) picked.push({ f, kind: 'hall', ring })
  }
  if (asia) {
    const shops = homes.filter((f) => f.style.mall || f.style.use === 'retail').map((f) => m(f.ring![0]))
    const near = new Map<string, number>()
    const count = (p: P, n: number): void => { const k = `${Math.floor(p.x / BUSY_M)},${Math.floor(p.y / BUSY_M)}`; near.set(k, (near.get(k) ?? 0) + n) }
    for (const p of shops) count(p, 1)
    // A mapped shop counts half: one building holds several.
    for (const raw of elements) { const e = raw as Raw, t = e.tags; if (e.type === 'node' && t && e.lat !== undefined && e.lon !== undefined && (t['shop'] || t['office'] || TRADES.test(t['amenity'] ?? ''))) count(m({ lat: e.lat, lon: e.lon }), 0.5) }
    const busy = (p: P): number => { let n = 0; const i = Math.floor(p.x / BUSY_M), j = Math.floor(p.y / BUSY_M); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) n += near.get(`${i + a},${j + b}`) ?? 0; return n }
    for (const f of homes) {
      const h = f.height.heightM, use = f.style.use
      if (old(f) || f.style.mall || f.style.decks || f.style.openCanopy || f.isBuildingPart || f.style.monument || f.style.stationHall || f.style.sacred || h < 9.6 || f.height.minHeightM > 0.5 || f.style.roofShape !== 'flat' || f.style.stone || f.style.housing || f.style.chinese) continue
      const ring = f.ring!.map(m), m2 = Math.abs(area(ring)), form = streetForm(use, m2, h, use !== 'retail' && busy(ring[0]) >= BUSY), guess = f.height.basis === 'guess'
      // A small plot nobody counted, away from the shops, is a house (house-families, lowHouses).
      if (!form || (form === 'flats' && (!japan || (guess && m2 <= 150) || f.style.housing))) continue
      // Where the district is low, half of the small plots among its shops are houses all the same.
      if (guess && form === 'zakkyo' && h < 15 && m2 <= 150 && variate(f.id, 541) < 0.55) continue
      // One guess for a whole quarter is a table top. No street was built at once: still a guess, and said to be.
      if (guess && form !== 'flats' && h < 46) f.height = { ...f.height, heightM: 4.5 + 3.35 * Math.max(2, Math.round(((h - 4.5) / 3.35) * (h < 15 ? 0.8 + variate(f.id, 540) : 0.55 + 0.62 * variate(f.id, 540)))), source: 'rule' }
      picked.push({ f, kind: form === 'zakkyo' && h <= SLIM.maxM ? 'slim' : 'plain', ring, form })
    }
  }
  if (!picked.length) return

  const quiet = isOldTown(picked[0].f.ring![0].lat, picked[0].f.ring![0].lon)
  const streets = new Map<string, Seg[]>(), walls = new Map<string, P[][]>(), rise = new Map<P[], number>()
  const put = <T>(g: Map<string, T[]>, k: string, v: T): void => { const l = g.get(k); if (l) l.push(v); else g.set(k, [v]) }
  for (const f of features) {
    if (f.kind !== 'road' || !f.ring || f.vertical?.structure === 'tunnel' || (f.vertical?.layer ?? 0) < 0) continue
    const w = weight(f), pts = f.ring.map(m)
    for (let i = 1; i < pts.length; i++) {
      const s = { a: pts[i - 1], b: pts[i], w }, n = Math.ceil(Math.hypot(s.b.x - s.a.x, s.b.y - s.a.y) / CELL) || 1, seen = new Set<string>()
      for (let k = 0; k <= n; k++) { const q = `${Math.floor((s.a.x + ((s.b.x - s.a.x) * k) / n) / CELL)},${Math.floor((s.a.y + ((s.b.y - s.a.y) * k) / n) / CELL)}`; if (!seen.has(q)) { seen.add(q); put(streets, q, s) } }
    }
  }
  for (const f of homes) {
    if (f.isBuildingPart || f.style.openCanopy) continue
    const r = f.ring!.map(m), x = r.map((p) => p.x), y = r.map((p) => p.y)
    rise.set(r, f.height.heightM)
    const [i0, i1, j0, j1] = [Math.min(...x), Math.max(...x), Math.min(...y), Math.max(...y)].map((v) => Math.floor(v / CELL))
    if ((i1 - i0) * (j1 - j0) < 200) for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) put(walls, `${i},${j}`, r)
  }
  const cell = (p: P): string => `${Math.floor(p.x / CELL)},${Math.floor(p.y / CELL)}`

  const halls = picked.filter((p) => p.kind === 'hall').map(({ ring }) => ({ ring, x0: Math.min(...ring.map((p) => p.x)), x1: Math.max(...ring.map((p) => p.x)), y0: Math.min(...ring.map((p) => p.y)), y1: Math.max(...ring.map((p) => p.y)) }))
  for (const { f, kind, ring, form } of picked) {
    const way = area(ring) > 0 ? 1 : -1
    const faces = ring.map((a, i) => {
      const b = ring[(i + 1) % ring.length], l = Math.hypot(b.x - a.x, b.y - a.y) || 1, n = { x: (way * (b.y - a.y)) / l, y: (-way * (b.x - a.x)) / l }
      const c = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, g = f.ring![i], h = f.ring![(i + 1) % ring.length]
      let street = 0, gap = false
      // Over a much lower neighbour flats and offices have windows; a narrow building never counts on it.
      const shuts = f.height.heightM * (form === 'zakkyo' ? 0.3 : 0.6)
      // A neighbour a step away: nothing is shown there.
      const step = { x: c.x + n.x * 2.2, y: c.y + n.y * 2.2 }
      const beside = l > 0.8 ? (walls.get(cell(step)) ?? []).filter((r) => r !== ring && inRing(step, r) && !inRing(c, r)) : []
      if (beside.length) gap = !form || beside.some((r) => (rise.get(r) ?? 0) >= shuts)
      else if (l > 0.8) {
        for (const reach of [0, CELL * 0.8]) for (const s of streets.get(cell({ x: c.x + n.x * reach, y: c.y + n.y * reach })) ?? []) {
          const d = hit(c, n, s), limit = 6 + s.w * 6
          if (d > 0 && d < limit) street = Math.max(street, s.w * (1 - 0.35 * (d / limit)))
        }
      }
      // An open-air centre: its walks are seldom mapped, the halls along them are.
      if (kind === 'hall' && street < 1 && l > 6) {
        let gap = Infinity
        for (const o of halls) {
          if (o.ring === ring || c.x < o.x0 - WALK_M[1] || c.x > o.x1 + WALK_M[1] || c.y < o.y0 - WALK_M[1] || c.y > o.y1 + WALK_M[1]) continue
          o.ring.forEach((p, k) => { const d = hit(c, n, { a: p, b: o.ring[(k + 1) % o.ring.length], w: 1 }); if (d > 0) gap = Math.min(gap, d) })
        }
        if (gap > WALK_M[0] && gap < WALK_M[1]) street = 1
      }
      return { lat: (g.lat + h.lat) / 2, lon: (g.lon + h.lon) / 2, street: Math.round(street * 100) / 100, ...(gap && form ? { gap } : {}) }
    })
    if (kind !== 'plain') f.style.store = { kind, seed: hashId(`${f.id}#store`) % 9973, faces, ...(quiet ? { quiet } : {}) }
    if (!form) continue
    f.style.street = { form, faces }
    if (form !== 'flats') continue
    // Flats show their balconies to the best street they have, and are entered there.
    let best = -1, front = 0
    ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length], l = Math.hypot(b.x - a.x, b.y - a.y), v = faces[i].gap || l < 3 ? 0 : (faces[i].street + 0.15) * Math.min(l, 24); if (v > best) { best = v; front = i } })
    const a = ring[front], b = ring[(front + 1) % ring.length], l = Math.hypot(b.x - a.x, b.y - a.y) || 1
    f.style.housing = { family: 'mansion', face: { x: (way * (b.y - a.y)) / l, y: (-way * (b.x - a.x)) / l }, doors: [{ lat: faces[front].lat, lon: faces[front].lon }], slab: f.id }
  }
}

/** For a wall of the drawn outline, which may join several of the mapped ones: the best of those along it. */
export function streetSide(faces: ReadonlyArray<P & { street: number }>, none = 0): (a: P, b: P) => number {
  return (a, b) => {
    const l = Math.hypot(b.x - a.x, b.y - a.y) || 1, u = { x: (b.x - a.x) / l, y: (b.y - a.y) / l }
    let best = none
    for (const f of faces) { const x = f.x - a.x, y = f.y - a.y, t = x * u.x + y * u.y; if (f.street > best && t > -0.1 && t < l + 0.1 && Math.abs(x * u.y - y * u.x) < 0.5) best = f.street }
    return best
  }
}

/** Metres from `c` along `n` to where a segment is met, taking it 6 m longer at both ends; 0 when it is not. */
function hit(c: P, n: P, s: Seg): number {
  const l = Math.hypot(s.b.x - s.a.x, s.b.y - s.a.y)
  if (l < 0.1) return 0
  const u = { x: (s.b.x - s.a.x) / l, y: (s.b.y - s.a.y) / l }, den = n.x * u.y - n.y * u.x
  // Within some 50 degrees of alongside: a street that runs into the wall is not in front of it.
  if (Math.abs(den) < 0.64) return 0
  const dx = s.a.x - c.x, dy = s.a.y - c.y, d = (dx * u.y - dy * u.x) / den, t = (dx * n.y - dy * n.x) / den
  return t > -6 && t < l + 6 ? d : 0
}

function inRing(p: P, r: ReadonlyArray<P>): boolean {
  let hit = false
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const a = r[i], b = r[j]
    if ((a.y > p.y) !== (b.y > p.y) && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) hit = !hit
  }
  return hit
}
