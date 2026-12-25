// ─── Japan: the buildings OpenStreetMap has not mapped yet ───────────────────
// OpenStreetMap maps Japan in patches: one block of Setagaya has every house
// and the next has its streets and nothing on the plots. The Geospatial
// Information Authority of Japan publishes the outline of every building in its
// optimised vector tiles, open to use with its name on it. This reads the ones
// round the site and hands over ONLY those standing where OSM has nothing.
//
// What the file says: an outline and one of five classes. No height: these stay
// guesses, kept inside what the class allows (`gsiClassHeight`, buildings.ts), and say so.
//
// Terms (read 25 Dec 2026): PDL 1.0, credit「国土地理院最適化ベクトルタイル」.
// The archive is a trial publication: any failure here is an empty answer.

import type { LatLonPoint } from './osm-features'
import { DATA_SOURCE_TAG, GSI_CLASS_TAG } from './buildings'
import { inJapan } from './japanese-precincts'
import { readTiles, type PmTile } from './pmtiles-lite'

export const GSI_BUILDINGS_URL = 'https://cyberjapandata.gsi.go.jp/xyz/optimal_bvmap-v1/optimal_bvmap-v1.pmtiles'
const Z = 16
/** Smaller than this is a shed: many of them, and nobody misses one. */
const MIN_AREA_M2 = 15

export type GsiClass = 'ordinary' | 'solid' | 'tall'
/** 3101 普通建物, 3102 堅ろう建物, 3103 高層建物. The two without walls (3111, 3112) are canopies: drawn by the station and forecourt code. */
const CLASS: Readonly<Record<number, GsiClass>> = { 3101: 'ordinary', 3102: 'solid', 3103: 'tall' }

export interface GsiBuilding { id: string; ring: LatLonPoint[]; holes: LatLonPoint[][]; cls: GsiClass; areaM2: number }

const tx = (lon: number): number => ((lon + 180) / 360) * 2 ** Z
const ty = (lat: number): number => ((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * 2 ** Z
const lonOf = (x: number): number => (x / 2 ** Z) * 360 - 180
const latOf = (y: number): number => (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / 2 ** Z))) * 180) / Math.PI

export function gsiTiles(lat: number, lon: number, halfM: number): PmTile[] {
  const dLat = halfM / 111_132, dLon = halfM / (111_320 * Math.cos((lat * Math.PI) / 180)), out: PmTile[] = []
  for (let y = Math.floor(ty(lat + dLat)); y <= Math.floor(ty(lat - dLat)); y++)
    for (let x = Math.floor(tx(lon - dLon)); x <= Math.floor(tx(lon + dLon)); x++) out.push({ z: Z, x, y })
  return out
}

interface TileLayer { length: number; extent: number; feature(i: number): { properties: Record<string, unknown>; loadGeometry(): Array<Array<{ x: number; y: number }>> } }

/** Outlines of one tile. A building cut by the edge is told by the tile that holds its middle. */
export function parseGsiTile(tile: PmTile, layer: TileLayer | undefined): GsiBuilding[] {
  const out: GsiBuilding[] = []
  if (!layer) return out
  const E = layer.extent, mPerUnit = (40_075_016.7 * Math.cos((latOf(tile.y + 0.5) * Math.PI) / 180)) / 2 ** Z / E
  const at = (p: { x: number; y: number }): LatLonPoint => ({ lat: latOf(tile.y + p.y / E), lon: lonOf(tile.x + p.x / E) })
  for (let i = 0; i < layer.length; i++) {
    const f = layer.feature(i), cls = CLASS[Number(f.properties.vt_code)]
    if (!cls) continue
    let last: GsiBuilding | null = null
    f.loadGeometry().forEach((ring, k) => {
      if (ring.length < 4) return
      let a = 0, cx = 0, cy = 0
      for (let j = 0; j + 1 < ring.length; j++) { a += ring[j].x * ring[j + 1].y - ring[j + 1].x * ring[j].y; cx += ring[j].x; cy += ring[j].y }
      cx /= ring.length - 1; cy /= ring.length - 1
      const area = Math.abs(a / 2) * mPerUnit * mPerUnit
      // Outer rings turn one way and holes the other; a hole follows its outer ring.
      if (a < 0) { if (last && area > MIN_AREA_M2) { last.holes.push(ring.map(at)); last.areaM2 -= area } return }
      last = null
      if (area < MIN_AREA_M2 || cx < 0 || cy < 0 || cx >= E || cy >= E) return
      last = { id: `gsi-${tile.x}-${tile.y}-${i}${k ? `-${k}` : ''}`, ring: ring.map(at), holes: [], cls, areaM2: area }
      out.push(last)
    })
  }
  return out
}

interface Flat { p: Array<{ x: number; y: number }>; w: number; e: number; s: number; n: number; cx: number; cy: number }

function inside(x: number, y: number, r: Flat): boolean {
  if (x < r.w || x > r.e || y < r.s || y > r.n) return false
  let c = false
  for (let i = 0, j = r.p.length - 1; i < r.p.length; j = i++) {
    const a = r.p[i], b = r.p[j]
    if ((a.y > y) !== (b.y > y) && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) c = !c
  }
  return c
}

/** Its middle, or a corner or an edge a little way in, stands in the other. A shared party wall is no overlap. */
const stands = (a: Flat, b: Flat): boolean => {
  if (inside(a.cx, a.cy, b)) return true
  const n = a.p.length
  for (let i = 0; i < n; i++) {
    const p = a.p[i], q = a.p[(i + 1) % n]
    if (inside(p.x + (a.cx - p.x) * 0.25, p.y + (a.cy - p.y) * 0.25, b)) return true
    const mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2
    if (inside(mx + (a.cx - mx) * 0.25, my + (a.cy - my) * 0.25, b)) return true
  }
  return false
}

/**
 * The buildings standing where OpenStreetMap has none, nearest first, at most
 * `max`. OSM always wins: any real overlap refuses the other outline whole.
 */
export function newGsiBuildings(list: ReadonlyArray<GsiBuilding>, osm: ReadonlyArray<ReadonlyArray<LatLonPoint>>, site: LatLonPoint, halfM: number, max: number): GsiBuilding[] {
  const kx = 111_320 * Math.cos((site.lat * Math.PI) / 180), CELL = 60
  const flat = (r: ReadonlyArray<LatLonPoint>): Flat => {
    const p = r.map((q) => ({ x: (q.lon - site.lon) * kx, y: (q.lat - site.lat) * 111_132 }))
    if (p.length > 1 && p[0].x === p[p.length - 1].x && p[0].y === p[p.length - 1].y) p.pop()
    let w = Infinity, e = -Infinity, s = Infinity, n = -Infinity, cx = 0, cy = 0
    for (const q of p) { w = Math.min(w, q.x); e = Math.max(e, q.x); s = Math.min(s, q.y); n = Math.max(n, q.y); cx += q.x / p.length; cy += q.y / p.length }
    return { p, w, e, s, n, cx, cy }
  }
  const grid = new Map<string, Flat[]>()
  const cells = (f: Flat, each: (k: string) => void): void => {
    for (let i = Math.floor(f.w / CELL); i <= Math.floor(f.e / CELL); i++) for (let j = Math.floor(f.s / CELL); j <= Math.floor(f.n / CELL); j++) each(`${i},${j}`)
  }
  const put = (f: Flat): void => cells(f, (k) => { const c = grid.get(k); if (c) c.push(f); else grid.set(k, [f]) })
  for (const r of osm) {
    const f = flat(r)
    if (r.length >= 3 && f.e > -halfM - 400 && f.w < halfM + 400 && f.n > -halfM - 400 && f.s < halfM + 400) put(f)
  }
  const near = list.map((b) => ({ b, f: flat(b.ring) })).filter(({ f }) => Math.abs(f.cx) <= halfM && Math.abs(f.cy) <= halfM)
    .sort((a, b) => Math.hypot(a.f.cx, a.f.cy) - Math.hypot(b.f.cx, b.f.cy))
  const out: GsiBuilding[] = []
  for (const { b, f } of near) {
    if (out.length >= max) break
    let taken = false
    const seen = new Set<Flat>()
    cells(f, (k) => {
      for (const o of taken ? [] : grid.get(k) ?? []) {
        if (seen.has(o) || o.e < f.w || o.w > f.e || o.n < f.s || o.s > f.n) continue
        seen.add(o)
        if (stands(f, o) || stands(o, f)) { taken = true; break }
      }
    })
    if (taken) continue
    put(f)
    out.push(b)
  }
  return out
}

/** As Overpass elements, so that everything after treats them like any other building. */
export function gsiElements(list: ReadonlyArray<GsiBuilding>): unknown[] {
  return list.map((b) => {
    const tags: Record<string, string> = { building: b.cls === 'ordinary' && b.areaM2 < 180 ? 'house' : 'yes', [DATA_SOURCE_TAG]: 'gsi', [GSI_CLASS_TAG]: b.cls }
    return b.holes.length === 0
      ? { type: 'way', id: b.id, tags, geometry: b.ring }
      : { type: 'relation', id: b.id, tags: { ...tags, type: 'multipolygon' },
          members: [{ type: 'way', role: 'outer', geometry: b.ring }, ...b.holes.map((geometry) => ({ type: 'way', role: 'inner', geometry }))] }
  })
}

/** Outer rings of the buildings an Overpass answer holds. */
export function buildingRings(elements: ReadonlyArray<unknown>): LatLonPoint[][] {
  type G = Array<LatLonPoint | null>
  const out: LatLonPoint[][] = []
  const add = (g: G | undefined): void => { const r = (g ?? []).filter((p): p is LatLonPoint => !!p && Number.isFinite(p.lat)); if (r.length >= 3) out.push(r) }
  for (const raw of elements) {
    const el = raw as { tags?: Record<string, string>; geometry?: G; members?: Array<{ role?: string; geometry?: G }> }
    if (!el?.tags || !('building' in el.tags || 'building:part' in el.tags)) continue
    if (el.members) for (const m of el.members) { if (m.role === 'outer') add(m.geometry) } else add(el.geometry)
  }
  return out
}

const CACHE = 'ifc-gsi-buildings-1', KEEP_MS = 60 * 24 * 60 * 60 * 1000
const cacheKey = (t: PmTile): string => `https://tiles.invalid/gsi/${t.z}/${t.x}/${t.y}`

/** Every outline round the site. Never throws: what fails is an empty answer. */
export async function fetchGsiBuildings(site: LatLonPoint, halfM: number, opts: { signal?: AbortSignal; cacheOnly?: boolean } = {}): Promise<GsiBuilding[]> {
  if (halfM <= 0 || !inJapan(site.lat, site.lon)) return []
  try {
    const store = typeof caches === 'undefined' ? null : await caches.open(CACHE).catch(() => null)
    const wanted = gsiTiles(site.lat, site.lon, halfM), got: Array<{ tile: PmTile; data: Uint8Array }> = [], missing: PmTile[] = []
    for (const tile of wanted) {
      const hit = await store?.match(cacheKey(tile)).catch(() => undefined)
      if (hit && (opts.cacheOnly || Date.now() - Number(hit.headers.get('x-at')) < KEEP_MS)) got.push({ tile, data: new Uint8Array(await hit.arrayBuffer()) })
      else missing.push(tile)
    }
    if (missing.length && !opts.cacheOnly) {
      const fresh = await readTiles(GSI_BUILDINGS_URL, missing, { signal: opts.signal })
      got.push(...fresh)
      // A full disk or a private window: the next visit downloads again.
      if (store) void Promise.all(fresh.map(({ tile, data }) => store.put(cacheKey(tile), new Response(data as BodyInit, { headers: { 'x-at': String(Date.now()) } })))).catch(() => undefined)
    }
    const [{ VectorTile }, { default: Pbf }] = await Promise.all([import('@mapbox/vector-tile'), import('pbf')])
    return got.flatMap(({ tile, data }) => parseGsiTile(tile, new VectorTile(new Pbf(data)).layers.BldA as unknown as TileLayer | undefined))
  } catch {
    return []
  }
}
