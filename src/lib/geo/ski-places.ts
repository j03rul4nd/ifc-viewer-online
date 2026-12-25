// ─── ski-places ───────────────────────────────────────────────────────────────
// Where people stop on a ski area: mountain huts, restaurants and bars by the piste, the
// ski school and the shop, read from the district's own reply (ski-context asks for them).
//
// Only the ones ON THE MOUNTAIN are told apart here: a restaurant in a street of the village
// is a door in a building the district draws already. Pure: runs in the buildings worker.

import type { LonLat } from '../ski/ski-data'

export type SkiPlaceKind = 'hut' | 'shelter' | 'eat' | 'bar' | 'shop' | 'school'

export interface SkiPlace {
  id: string
  kind: SkiPlaceKind
  /** As mapped, or null: never invented. */
  name: string | null
  at: LonLat
  /** Its building's outline when one is mapped; null = one point, and the house is INVENTED. */
  footprint: LonLat[] | null
  /** That building's id, `w123`. */
  buildingId: string | null
  /** `outdoor_seating` as mapped; null when it does not say. */
  terrace: boolean | null
  /** Unit vector (east, south) from the place to the snow people come from. */
  toSnow: { x: number; z: number }
}

/** A place this close to a run or a lift is one skiers reach on their skis, metres. */
export const PLACE_REACH_M = 60
/** More mapped houses than this round a place make it a street of the village. */
const CROWD = 7
const CROWD_M = 70
const MAX_PLACES = 60

interface PlaceTags { id: string; tags: Record<string, string>; at: LonLat; ring: LonLat[] | null }

/** The kind of place, or null when it is nothing of a ski area. */
export function placeKind(t: Record<string, string>): SkiPlaceKind | null {
  if ([t.disused, t.abandoned, t.construction].some((v) => v !== undefined && v !== 'no')) return null
  if (t.tourism === 'alpine_hut') return 'hut'
  if (t.tourism === 'wilderness_hut') return 'shelter'
  if (t.amenity === 'ski_school' || t.club === 'ski' || t.office === 'ski_school') return 'school'
  if (t.amenity === 'restaurant' || t.amenity === 'cafe' || t.amenity === 'fast_food') return 'eat'
  if (t.amenity === 'bar' || t.amenity === 'pub') return 'bar'
  if (t.shop === 'ski' || t.amenity === 'ski_rental' || t.shop === 'ticket') return 'shop'
  return null
}

const RANK: Record<SkiPlaceKind, number> = { hut: 0, eat: 1, bar: 2, shelter: 3, school: 4, shop: 5 }

export function skiPlaces(
  found: readonly PlaceTags[],
  buildings: ReadonlyArray<{ id: string; ring: LonLat[] }>,
  snow: ReadonlyArray<ReadonlyArray<LonLat>>,
): SkiPlace[] {
  if (found.length === 0 || snow.length === 0) return []
  const lat0 = found[0].at[1], kx = 111_320 * Math.cos((lat0 * Math.PI) / 180), ky = 110_574
  const flat = (p: LonLat): [number, number] => [p[0] * kx, -p[1] * ky]
  const houses = buildings.map((b) => {
    const ring = b.ring.map(flat)
    let x = 0, z = 0
    for (const p of ring) { x += p[0] / ring.length; z += p[1] / ring.length }
    return { ...b, flat: ring, x, z }
  })
  const lines = snow.map((l) => l.map(flat))
  const out: Array<SkiPlace & { x: number; z: number }> = []
  // A point beside its own building's outline says more than either alone.
  for (const f of [...found].sort((a, b) => RANK[placeKind(a.tags)!] - RANK[placeKind(b.tags)!] || (b.tags.name ? 1 : 0) - (a.tags.name ? 1 : 0))) {
    const kind = placeKind(f.tags)
    if (!kind || out.length >= MAX_PLACES) continue
    const [px, pz] = flat(f.at)
    const home = f.ring ? null : houses.find((h) => within(h.flat, px, pz))
      ?? houses.filter((h) => Math.hypot(h.x - px, h.z - pz) < 60).map((h) => ({ h, d: toRing(h.flat, px, pz) })).filter((c) => c.d < 6).sort((a, b) => a.d - b.d)[0]?.h
    const own = f.ring ? houses.find((h) => h.id === f.id) : home
    const x = own?.x ?? px, z = own?.z ?? pz
    let best = Infinity, sx = 0, sz = 1
    for (const l of lines) for (let i = 1; i < l.length; i++) {
      const [ax, az] = l[i - 1], dx = l[i][0] - ax, dz = l[i][1] - az, l2 = dx * dx + dz * dz
      const t = l2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)) : 0
      const gx = ax + dx * t - x, gz = az + dz * t - z, d = Math.hypot(gx, gz)
      if (d < best) { best = d; if (d > 0.5) { sx = gx / d; sz = gz / d } }
    }
    if (best > PLACE_REACH_M) continue
    if (houses.reduce((n, h) => n + (h !== own && Math.hypot(h.x - x, h.z - z) < CROWD_M ? 1 : 0), 0) > CROWD) continue
    // Two names in one building, or two points a few steps apart, are one stop.
    if (out.some((o) => (own && o.buildingId === own.id) || Math.hypot(o.x - x, o.z - z) < 22)) continue
    out.push({
      id: f.id, kind, name: f.tags.name ?? null, at: f.at, footprint: own?.ring ?? f.ring, buildingId: own?.id ?? null,
      terrace: f.tags.outdoor_seating === undefined ? null : f.tags.outdoor_seating !== 'no', toSnow: { x: sx, z: sz }, x, z,
    })
  }
  return out.map(({ x: _x, z: _z, ...p }) => p)
}

function within(ring: ReadonlyArray<[number, number]>, x: number, z: number): boolean {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, az] = ring[j], [bx, bz] = ring[i]
    if ((az > z) !== (bz > z) && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside
  }
  return inside
}

function toRing(ring: ReadonlyArray<[number, number]>, x: number, z: number): number {
  let best = Infinity
  for (let i = 1; i < ring.length; i++) {
    const [ax, az] = ring[i - 1], dx = ring[i][0] - ax, dz = ring[i][1] - az, l2 = dx * dx + dz * dz
    const t = l2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)) : 0
    best = Math.min(best, Math.hypot(ax + dx * t - x, az + dz * t - z))
  }
  return best
}

/** The side of an outline a terrace goes on: the wall that best faces the snow, long ones first. */
export function terraceWall(ring: ReadonlyArray<{ x: number; z: number }>, toSnow: { x: number; z: number }): { x: number; z: number; nx: number; nz: number; len: number } | null {
  let area = 0
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) area += ring[j].x * ring[i].z - ring[i].x * ring[j].z
  let best: { x: number; z: number; nx: number; nz: number; len: number } | null = null, score = 0
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[j], b = ring[i], dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz)
    if (len < 4) continue
    const s = area > 0 ? 1 : -1, nx = (dz / len) * s, nz = (-dx / len) * s
    // South counts for a little: a terrace wants the sun (z is south).
    const v = (nx * toSnow.x + nz * toSnow.z + nz * 0.35 + 0.2) * Math.min(1, len / 12)
    if (v > score) { score = v; best = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, nx, nz, len } }
  }
  return best
}
