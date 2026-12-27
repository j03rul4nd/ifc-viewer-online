// ─── graves ───────────────────────────────────────────────────────────────────
// WHAT STANDS IN A CEMETERY. The map gives its outline, sometimes the faith; hardly ever a
// grave. So: rows as such a place has them, by country and faith. Japan's family stones stand
// close on little plots of granite, terraced up the hill; round the Mediterranean the dead lie
// in walls of niches and under slabs; elsewhere there are headstones in the grass. All TYPICAL
// and said to be; no name, no date, and no cross where the map says another faith.
//
// PURE: metres in a local plane.

import { hashId } from './feature-variation'
import { inJapan } from './japanese-precincts'
import type { LatLonPoint, OsmFeature } from './osm-features'

type Tags = Record<string, string>
interface Raw { type: string; id: number; tags?: Tags }
export interface P { x: number; y: number }
export type GraveForm = 'japanese' | 'lawn' | 'mediterranean'
export interface GraveStyle { form: GraveForm; faith?: string; cross: boolean; seed: number; estimated: true }

/** Spain, Portugal, Italy, the south of France, Greece: roughly, and only for which kind is usual. */
const mediterranean = (lat: number, lon: number): boolean => (lat > 27 && lat < 43.9 && lon > -18.5 && lon < 4.5) || (lat > 36 && lat < 46.6 && lon > 6.6 && lon < 18.6) || (lat > 34.7 && lat < 41.8 && lon > 19.3 && lon < 28.3)
/** Where an untagged cemetery is as good as surely one of crosses. */
const christian = (lat: number, lon: number): boolean => (lat > 36 && lat < 71 && lon > -25 && lon < 26.5) || (lon > -170 && lon < -34) || (lat < -10 && lon > 112)

export function markGraves(features: ReadonlyArray<OsmFeature>, elements: ReadonlyArray<unknown>): void {
  const tags = new Map<string, Tags>()
  for (const raw of elements) { const e = raw as Raw, t = e?.tags; if (t && e.type !== 'node' && (t['landuse'] === 'cemetery' || t['amenity'] === 'grave_yard')) tags.set(`${e.type === 'relation' ? 'r' : 'w'}${e.id}`, t) }
  if (!tags.size) return
  for (const f of features) {
    const t = f.kind === 'green' && f.ring && f.ring.length > 2 ? tags.get(f.id.replace(/~\d+$/, '').replace(/^(r\d+)-\d+$/, '$1')) : undefined
    if (!t || /^(pet|animal)$/.test(t['cemetery'] ?? '') || t['animal']) continue
    const { lat, lon } = f.ring![0], faith = t['religion'], form: GraveForm = inJapan(lat, lon) && faith !== 'christian' ? 'japanese' : mediterranean(lat, lon) && (!faith || faith === 'christian') ? 'mediterranean' : 'lawn'
    f.style = { ...f.style, graves: { form, ...(faith ? { faith } : {}), cross: form !== 'japanese' && (faith === 'christian' || (!faith && christian(lat, lon))), seed: hashId(f.id), estimated: true } }
  }
}

export type StoneKind = 'family' | 'family-slats' | 'pagodita' | 'headstone' | 'cross' | 'slab' | 'slab-cross' | 'niches'
export interface Grave { x: number; y: number; /** Which way it looks, radians from +x. */ yaw: number; kind: StoneKind; /** Height as a share of the usual. */ k: number; tone: number }

const inRing = (p: P, r: ReadonlyArray<P>): boolean => { let hit = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i].y > p.y !== r[j].y > p.y && p.x < ((r[j].x - r[i].x) * (p.y - r[i].y)) / (r[j].y - r[i].y) + r[i].x) hit = !hit; return hit }
const toEdge = (p: P, r: ReadonlyArray<P>): number => { let d = Infinity; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[j], dx = r[i].x - a.x, dy = r[i].y - a.y, t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1))); d = Math.min(d, Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t)) } return d }

/** Row pitch, place along the row, and after how many rows and places a path is left. */
const GRID: Record<GraveForm, { row: number; along: number; edge: number; aisle: number; every: number }> = {
  japanese: { row: 1.75, along: 1.35, edge: 0.9, aisle: 1.0, every: 9 },
  lawn: { row: 3.0, along: 1.55, edge: 2.2, aisle: 1.8, every: 14 },
  mediterranean: { row: 3.1, along: 1.45, edge: 1.6, aisle: 1.6, every: 10 },
}

/**
 * The graves of one cemetery, nearest to `eye` first and `most` of them. `free` says where one can stand:
 * no path, no house, no water. On a hill the rows follow it: `slope` is the way up, if there is one.
 */
export function planGraves(ring: ReadonlyArray<P>, holes: ReadonlyArray<ReadonlyArray<P>>, s: GraveStyle, most: number, eye: P, free: (p: P) => boolean, slope: P | null): Grave[] {
  const g = GRID[s.form]
  let u: P = { x: 1, y: 0 }, long = 0
  if (slope) u = { x: -slope.y, y: slope.x }
  else for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const l = Math.hypot(ring[i].x - ring[j].x, ring[i].y - ring[j].y); if (l > long) { long = l; u = { x: (ring[i].x - ring[j].x) / l, y: (ring[i].y - ring[j].y) / l } } }
  const v = { x: -u.y, y: u.x }, c = { x: ring.reduce((q, p) => q + p.x, 0) / ring.length, y: ring.reduce((q, p) => q + p.y, 0) / ring.length }
  const S = ring.map((p) => (p.x - c.x) * u.x + (p.y - c.y) * u.y), T = ring.map((p) => (p.x - c.x) * v.x + (p.y - c.y) * v.y)
  const s0 = Math.min(...S), s1 = Math.max(...S), t0 = Math.min(...T), t1 = Math.max(...T), block = g.every * g.along + g.aisle, pair = 2 * g.row + g.aisle
  const near = Math.sqrt((most * block * pair) / (2 * g.every)) * 1.3, at = (a: number, b: number): P => ({ x: c.x + u.x * a + v.x * b, y: c.y + u.y * a + v.y * b })
  const eS = Math.max(s0, Math.min(s1, (eye.x - c.x) * u.x + (eye.y - c.y) * u.y)), eT = Math.max(t0, Math.min(t1, (eye.x - c.x) * v.x + (eye.y - c.y) * v.y))
  const out: Array<Grave & { d: number }> = [], face = Math.atan2(v.y, v.x), roll = (i: number, j: number, k: number): number => ((hashId(`${s.seed}:${i}:${j}`) >>> k) % 101) / 101
  // Rows stand back to back, and people walk between the pairs.
  for (let i = Math.floor(Math.max(t0, eT - near) / pair); i <= Math.ceil(Math.min(t1, eT + near) / pair); i++) for (const half of [0, 1]) {
    // On a hill they all look down it.
    const back = slope ? 1 : half, b = i * pair + half * g.row + g.row / 2
    for (let j = Math.floor(Math.max(s0, eS - near) / block); j <= Math.ceil(Math.min(s1, eS + near) / block); j++) {
      // Along the edge of a southern cemetery, and here and there inside, a wall of niches takes the whole row.
      const mid = at(j * block + (g.every * g.along) / 2, b)
      if (s.form === 'mediterranean' && half === 0 && (toEdge(mid, ring) < 7 || roll(i, j, 4) < 0.16)) {
        let whole = true
        for (let q = 0; q <= 4; q++) for (const w of [0, g.row]) { const p = at(j * block + (q / 4) * g.every * g.along, b + w - g.row / 2); if (!inRing(p, ring) || holes.some((h) => inRing(p, h)) || !free(p)) whole = false }
        if (whole) { out.push({ ...at(j * block + (g.every * g.along) / 2, b + g.row / 2), yaw: face, kind: 'niches', k: 1, tone: roll(i, j, 8), d: Math.hypot(mid.x - eye.x, mid.y - eye.y) }); continue }
      }
      const taken = s.form === 'mediterranean' && half === 1 && out.some((o) => o.kind === 'niches' && Math.hypot(o.x - mid.x, o.y - mid.y) < g.row)
      if (taken) continue
      for (let k = 0; k < g.every; k++) {
        const p = at(j * block + (k + 0.5) * g.along, b), r = roll(i * 2 + half, j * 64 + k, 0)
        if (r < (s.form === 'japanese' ? 0.05 : 0.14) || !inRing(p, ring) || toEdge(p, ring) < g.edge || holes.some((h) => inRing(p, h)) || !free(p)) continue
        const x = roll(i * 2 + half, j * 64 + k, 7), y = roll(i * 2 + half, j * 64 + k, 14)
        const kind: StoneKind = s.form === 'japanese' ? (x < 0.36 ? 'family-slats' : x < 0.42 ? 'pagodita' : 'family') : s.form === 'lawn' ? (s.cross && x < 0.22 ? 'cross' : 'headstone') : s.cross && x < 0.55 ? 'slab-cross' : 'slab'
        out.push({ ...p, yaw: face + (back ? Math.PI : 0) + (y - 0.5) * 0.03, kind, k: 0.82 + 0.36 * y, tone: x, d: Math.hypot(p.x - eye.x, p.y - eye.y) })
      }
    }
  }
  return out.sort((a, b) => a.d - b.d).slice(0, most).map(({ d: _, ...q }) => q)
}
