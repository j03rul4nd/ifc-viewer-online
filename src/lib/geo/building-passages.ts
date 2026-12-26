// ─── building-passages ────────────────────────────────────────────────────────
// Where a street or a path goes THROUGH a building (`tunnel=building_passage`):
// an opening in each facade it meets. The way is mapped to the wall and out on
// the other side, and it ran into a shop window.
//
// The place is data. Width and height are `estimated` unless tagged.
//
// PURE: raw OSM elements in, openings in lat/lon out.

import type { LatLonPoint, OsmFeature } from './osm-features'

interface P2 { x: number; y: number }
interface RawElement {
  type: string; id: number; tags?: Record<string, string>; geometry?: ReadonlyArray<LatLonPoint | null>
  members?: ReadonlyArray<{ role: string; geometry?: ReadonlyArray<LatLonPoint | null> }>
}

/** This near the end of the way its facade has to be, metres. */
const REACH_M = 2.2
const WIDE_M: Record<string, number> = { footway: 2.4, path: 2.2, cycleway: 2.6, pedestrian: 3.6, service: 3.4 }

const num = (v: string | undefined): number | null => { const n = Number.parseFloat((v ?? '').replace(',', '.')); return Number.isFinite(n) && n > 0 ? n : null }
const good = (p: LatLonPoint | null | undefined): p is LatLonPoint => !!p && Number.isFinite(p.lat) && Number.isFinite(p.lon)

export function passageOpenings(elements: ReadonlyArray<unknown>): OsmFeature[] {
  const ways: Array<{ id: number; t: Record<string, string>; pts: LatLonPoint[] }> = [], walls: LatLonPoint[][] = [], seen = new Set<number>()
  for (const raw of elements) {
    const el = raw as RawElement, t = el?.tags
    if (!t || el.type === 'node') continue
    if (t['building'] && t['building'] !== 'no' && t['building'] !== 'roof') {
      const outers = el.type === 'way' ? [el.geometry] : (el.members ?? []).filter((m) => m.role !== 'part').map((m) => m.geometry)
      for (const g of outers) { const r = (g ?? []).filter(good); if (r.length >= 2) walls.push(r) }
    }
    // Steps climb in there: a level opening would show the wrong floor.
    if (el.type === 'way' && t['tunnel'] === 'building_passage' && t['highway'] && t['highway'] !== 'steps' && t['highway'] !== 'construction' && !seen.has(el.id)) {
      const pts = (el.geometry ?? []).filter(good)
      seen.add(el.id)
      if (pts.length >= 2) ways.push({ id: el.id, t, pts })
    }
  }
  if (!ways.length) return []
  const o = ways[0].pts[0], kx = 111_320 * Math.cos((o.lat * Math.PI) / 180), ky = 111_132
  const m = (p: LatLonPoint): P2 => ({ x: (p.lon - o.lon) * kx, y: (p.lat - o.lat) * ky })
  const key = (p: LatLonPoint): string => `${p.lat.toFixed(7)},${p.lon.toFixed(7)}`
  // A passage cut in pieces has a facade only where the row of them ends.
  const ends = new Map<string, number>()
  for (const w of ways) for (const p of [w.pts[0], w.pts[w.pts.length - 1]]) ends.set(key(p), (ends.get(key(p)) ?? 0) + 1)
  const rings = walls.map((r) => r.map(m)), out: OsmFeature[] = []
  for (const w of ways) {
    const line = w.pts.map(m), length = line.reduce((s, p, i) => s + (i ? Math.hypot(p.x - line[i - 1].x, p.y - line[i - 1].y) : 0), 0)
    if (length < 2) continue
    const wide = Math.min(9, num(w.t['width']) ?? (num(w.t['lanes']) ? num(w.t['lanes'])! * 3 : null) ?? WIDE_M[w.t['highway']] ?? 5)
    for (const e of [0, 1] as const) {
      if ((ends.get(key(w.pts[e ? w.pts.length - 1 : 0])) ?? 0) > 1) continue
      const p = line[e ? line.length - 1 : 0], q = line[e ? line.length - 2 : 1], l = Math.hypot(p.x - q.x, p.y - q.y) || 1
      const d = { x: (p.x - q.x) / l, y: (p.y - q.y) / l }
      let best: { at: P2; n: P2; len: number } | null = null, near = REACH_M
      const x0 = p.x - REACH_M, x1 = p.x + REACH_M, y0 = p.y - REACH_M, y1 = p.y + REACH_M
      for (const r of rings) for (let i = 1; i < r.length; i++) {
        const a = r[i - 1], b = r[i]
        if (a.x > x1 && b.x > x1 || a.x < x0 && b.x < x0 || a.y > y1 && b.y > y1 || a.y < y0 && b.y < y0) continue
        const len = Math.hypot(b.x - a.x, b.y - a.y)
        if (len < 1.5) continue
        const u = { x: (b.x - a.x) / len, y: (b.y - a.y) / len }, half = Math.min(wide, len - 0.3) / 2
        const s = Math.max(half, Math.min(len - half, (p.x - a.x) * u.x + (p.y - a.y) * u.y)), at = { x: a.x + u.x * s, y: a.y + u.y * s }
        const off = Math.hypot(at.x - p.x, at.y - p.y), n = d.x * -u.y + d.y * u.x > 0 ? { x: -u.y, y: u.x } : { x: u.y, y: -u.x }
        // The wall it comes out of, not the one it runs along.
        if (off < near && d.x * n.x + d.y * n.y > 0.5) { near = off; best = { at, n, len } }
      }
      if (!best) continue
      const widthM = Math.min(wide, best.len - 0.3)
      if (widthM < 1.2) continue
      out.push({
        id: `w${w.id}#passage${e}`, kind: 'furniture', point: { lat: o.lat + best.at.y / ky, lon: o.lon + best.at.x / kx },
        height: { heightM: 0, minHeightM: 0, estimated: true },
        style: { roofShape: 'flat', roofHeightM: 0, furniture: 'garage_door', garageDoor: {
          outDeg: ((Math.atan2(best.n.x, best.n.y) * 180) / Math.PI + 360) % 360, widthM,
          heightM: Math.min(6, Math.max(2.2, num(w.t['maxheight']) ?? (widthM > 3 ? 3.7 : 2.9))), open: true, passageM: length,
        } },
      })
    }
  }
  return out
}
