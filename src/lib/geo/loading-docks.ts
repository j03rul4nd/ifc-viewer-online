// ─── loading-docks ────────────────────────────────────────────────────────────
// WHERE THE LORRIES GO: the loading bays of shopping centres and big shops.
//
// Few are mapped as such (`amenity=loading_dock`, `door=loadingdock`). Of the rest
// the map has the drive: a service way that is no aisle of a car park and ends at
// the wall of a big shop, where no entrance of any kind was mapped, serves its back.
// That there is a bay at its end, how many doors it has and how high it stands are
// ESTIMATES (`userData.approximate`).
//
// PURE: features and raw OSM elements in, features out.

import type { OsmFeature } from './osm-features'

interface LL { lat: number; lon: number }
interface P2 { x: number; y: number }
interface RawElement { type: string; id: number; tags?: Record<string, string>; lat?: number; lon?: number; geometry?: ReadonlyArray<LL | null> }

/** Smaller than this a shop is served through its front door, square metres. */
const SHOP_M2 = 900
/** The drive ends this near the wall, metres. */
const AT_WALL_M = 7
const DOOR_M = 3.4
/** An entrance this near is what the drive leads to, metres. */
const ENTRANCE_M = 9

const good = (p: LL | null | undefined): p is LL => !!p && Number.isFinite(p.lat) && Number.isFinite(p.lon)
const isDock = (t: Record<string, string>): boolean => t['amenity'] === 'loading_dock' || t['door'] === 'loadingdock' || (t['loading_dock'] ?? 'no') !== 'no'

export function loadingDocks(features: ReadonlyArray<OsmFeature>, elements: ReadonlyArray<unknown>): OsmFeature[] {
  const shops = features.filter((f) => f.kind === 'building' && !f.isBuildingPart && f.ring && f.ring.length > 3 && f.height.minHeightM < 1 && !f.style.openCanopy && (f.style.mall || f.style.use === 'retail'))
  if (!shops.length) return []
  const o = shops[0].ring![0], kx = 111_320 * Math.cos((o.lat * Math.PI) / 180), ky = 111_132
  const m = (p: LL): P2 => ({ x: (p.lon - o.lon) * kx, y: (p.lat - o.lat) * ky })
  const all = features.filter((f) => f.kind === 'building' && !f.isBuildingPart && f.ring && f.ring.length > 2)
  const big: Array<{ ring: P2[]; ccw: boolean }> = []
  for (const s of shops) {
    const ring = s.ring!.map(m)
    let a = 0
    for (let i = 0; i < ring.length; i++) { const p = ring[i], q = ring[(i + 1) % ring.length]; a += (p.x * q.y - q.x * p.y) / 2 }
    if (Math.abs(a) >= SHOP_M2) big.push({ ring, ccw: a > 0 })
  }
  if (!big.length) return []

  // The ends of drives that nothing else goes on from, the docks somebody mapped, and every other way in.
  const ends = new Map<string, { at: LL; from: LL; n: number; ok: boolean }>(), docks: Array<{ id: string; at: LL }> = [], doors: P2[] = [], seen = new Set<string>()
  const key = (p: LL): string => `${p.lat.toFixed(7)},${p.lon.toFixed(7)}`
  for (const raw of elements) {
    const el = raw as RawElement, t = el?.tags
    if (!t || seen.has(`${el.type}${el.id}`)) continue
    seen.add(`${el.type}${el.id}`)
    if (el.type === 'node' && good(el as LL)) {
      const at = { lat: el.lat!, lon: el.lon! }
      if (isDock(t)) docks.push({ id: `n${el.id}`, at })
      else if (t['entrance'] || t['amenity'] === 'parking_entrance' || t['barrier'] === 'gate') doors.push(m(at))
      continue
    }
    if (el.type !== 'way' || !t['highway']) continue
    const pts = (el.geometry ?? []).filter(good)
    if (pts.length < 2) continue
    const drive = t['highway'] === 'service' && !/^(parking_aisle|drive-through|emergency_access|alley)$/.test(t['service'] ?? '') && (t['tunnel'] ?? 'no') === 'no' && !(t['layer'] ?? '').startsWith('-') && t['access'] !== 'no'
    pts.forEach((p, i) => {
      const end = i === 0 || i === pts.length - 1, k = key(p), had = ends.get(k)
      if (had) { had.n++; return }
      if (end) ends.set(k, { at: p, from: pts[i === 0 ? 1 : i - 1], n: 1, ok: drive })
      else ends.set(k, { at: p, from: p, n: 2, ok: false })
    })
  }
  for (const f of features) if (f.point && f.style.garageDoor) doors.push(m(f.point))

  const out: OsmFeature[] = [], taken: P2[] = []
  const place = (id: string, p: P2, dir: P2 | null, reach: number): void => {
    let best: { q: P2; n: P2; u: P2; t: number; len: number; d: number } | null = null
    for (const b of big) for (let i = 0; i < b.ring.length; i++) {
      const a = b.ring[i], c = b.ring[(i + 1) % b.ring.length], len = Math.hypot(c.x - a.x, c.y - a.y)
      if (len < DOOR_M + 1.6) continue
      const u = { x: (c.x - a.x) / len, y: (c.y - a.y) / len }, n = b.ccw ? { x: u.y, y: -u.x } : { x: -u.y, y: u.x }
      const t = Math.max(0, Math.min(len, (p.x - a.x) * u.x + (p.y - a.y) * u.y)), q = { x: a.x + u.x * t, y: a.y + u.y * t }, d = Math.hypot(q.x - p.x, q.y - p.y)
      // The drive points at the wall, more or less.
      if (d > reach || (best && d >= best.d) || (dir && dir.x * -n.x + dir.y * -n.y < 0.5)) continue
      best = { q, n, u, t, len, d }
    }
    if (!best) return
    const count = best.len > 3 * DOOR_M + 5 ? 3 : best.len > 2 * DOOR_M + 3 ? 2 : 1, half = (count * DOOR_M + (count - 1) * 0.5) / 2 + 0.5
    if (best.len < 2 * half + 0.4) return
    const t = Math.max(half + 0.2, Math.min(best.len - half - 0.2, best.t)), at = { x: best.q.x + best.u.x * (t - best.t), y: best.q.y + best.u.y * (t - best.t) }
    if (taken.some((v) => Math.hypot(v.x - at.x, v.y - at.y) < 14)) return
    // Room before it for the lorry's tail, along all of it.
    for (const s of [-half, 0, half]) for (const d of [0.8, 5]) {
      const v = { x: at.x + best.n.x * d + best.u.x * s, y: at.y + best.n.y * d + best.u.y * s }
      if (rings().some((r) => inside(v, r))) return
    }
    taken.push(at)
    out.push({
      id: `${id}#dock`, kind: 'furniture', point: { lat: o.lat + at.y / ky, lon: o.lon + at.x / kx }, height: { heightM: 0, minHeightM: 0, estimated: true },
      style: { roofShape: 'flat', roofHeightM: 0, furniture: 'garage_door', garageDoor: { outDeg: ((Math.atan2(best.n.x, best.n.y) * 180) / Math.PI + 360) % 360, widthM: 2 * half - 1, heightM: 3.2, open: false, form: 'dock', bays: count } },
    })
  }
  let houses: P2[][] | null = null
  const rings = (): P2[][] => houses ??= all.map((f) => f.ring!.map(m))
  for (const d of docks) place(d.id, m(d.at), null, 9)
  for (const [k, e] of ends) {
    if (!e.ok || e.n > 1) continue
    const p = m(e.at), f = m(e.from), l = Math.hypot(p.x - f.x, p.y - f.y) || 1
    if (doors.some((d) => Math.hypot(d.x - p.x, d.y - p.y) < ENTRANCE_M)) continue
    place(`d${k}`, p, { x: (p.x - f.x) / l, y: (p.y - f.y) / l }, AT_WALL_M)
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
