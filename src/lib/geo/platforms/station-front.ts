// ─── station-front ────────────────────────────────────────────────────────────
// THE WAY INTO A STATION BUILDING, where the map has one on its wall.
//
// `entrance` and `railway=train_station_entrance` nodes on the outline of a
// station say where one walks in. There the wall gets doors under a canopy with
// lamps, and over the main one the name of the station, in its own language and
// in Latin letters where the map has them. Where nobody mapped a way in, there is
// none here. How wide the doors and how deep the canopy: an ESTIMATE.
//
// The exits of an underground are of another module (metro-entrance).
//
// PURE but for the soup it writes to.

import type { LatLonPoint, OsmFeature } from '../osm-features'
import type { P3, RGB } from '../street-solids'
import { bar } from './platform-body'
import { KIND, type PlatformSoup } from './platform-material'
import type { StripAt } from './platform-strip'

type V = { x: number; y: number }
export interface StationFront { name?: string; latin?: string; doors: Array<LatLonPoint & { main: boolean }> }
/** A way in, on its wall: its middle, the way out of it, and how much wall there is about it. */
export interface FrontAt { x: number; y: number; out: number; widthM: number; deepM: number; main: boolean; name?: string; latin?: string }

interface Raw { type?: string; id?: number; lat?: number; lon?: number; tags?: Record<string, string> }
const NOT_LATIN = /[^\u0000-\u024f\u1e00-\u1eff\u2000-\u206f]/
const isDoor = (t: Record<string, string>): boolean => t['railway'] === 'train_station_entrance'
  || (/^(yes|main)$/.test(t['entrance'] ?? '') && t['railway'] !== 'subway_entrance' && !/^(private|no)$/.test(t['access'] ?? ''))

const onLine = (p: V, a: V, b: V): { d: number; s: number; l: number } => {
  const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1e-6, s = Math.max(0, Math.min(l, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l))
  return { d: Math.hypot(p.x - a.x - (dx * s) / l, p.y - a.y - (dy * s) / l), s, l }
}
const inRing = (p: V, r: ReadonlyArray<V>): boolean => {
  let hit = false
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i].y > p.y) !== (r[j].y > p.y) && p.x < ((r[j].x - r[i].x) * (p.y - r[i].y)) / (r[j].y - r[i].y) + r[i].x) hit = !hit
  return hit
}

/** Say on every station building, in place, where one walks in and what it is called. */
export function markStationFronts(features: ReadonlyArray<OsmFeature>, elements: ReadonlyArray<unknown>): void {
  const tags = new Map<string, Record<string, string>>(), doors: Array<LatLonPoint & { main: boolean }> = [], stations: Array<LatLonPoint & { name: string; latin?: string }> = []
  for (const raw of elements) {
    const e = raw as Raw, t = e?.tags
    if (!t) continue
    if (e.type !== 'node') { if (t['building'] === 'train_station') tags.set(`${e.type === 'relation' ? 'r' : 'w'}${e.id}`, t); continue }
    if (e.lat === undefined || e.lon === undefined) continue
    if (isDoor(t)) doors.push({ lat: e.lat, lon: e.lon, main: t['entrance'] === 'main' })
    if (/^(station|halt)$/.test(t['railway'] ?? '') && t['name'] && t['station'] !== 'subway') stations.push({ lat: e.lat, lon: e.lon, name: t['name'], latin: t['name:en'] })
  }
  if (!tags.size) return
  for (const f of features) {
    if (f.kind === 'building' && f.style.stationHall) { const t = tags.get(f.id.replace(/~\d+$/, '').replace(/^(r\d+)-\d+$/, '$1')); if (t && (t['heritage'] || t['historic'])) f.style.listed = true }
    if (!doors.length) continue
    if (f.kind !== 'building' || !f.ring || f.ring.length < 3 || f.style.openCanopy || f.height.minHeightM > 0.5 || f.height.heightM < 3.4) continue
    const t = tags.get(f.id.replace(/~\d+$/, '').replace(/^(r\d+)-\d+$/, '$1'))
    if (!t) continue
    const o = f.ring[0], kx = 111_320 * Math.cos((o.lat * Math.PI) / 180), to = (p: LatLonPoint): V => ({ x: (p.lon - o.lon) * kx, y: (p.lat - o.lat) * 111_132 }), ring = f.ring.map(to)
    const mine = doors.filter((d) => { const p = to(d); return Math.abs(p.x) < 700 && Math.abs(p.y) < 700 && ring.some((a, i) => onLine(p, a, ring[(i + 1) % ring.length]).d < 1) })
    if (!mine.length) continue
    // A station node in it or before it: seldom is the building itself named.
    const near = stations.map((s) => { const p = to(s); return { s, d: inRing(p, ring) ? 0 : Math.min(...ring.map((a, i) => onLine(p, a, ring[(i + 1) % ring.length]).d)) } }).filter((x) => x.d < 80).sort((a, b) => a.d - b.d)[0]?.s
    // `東京駅丸の内駅舎` is what the building is called, and the sign has the station.
    const name = near?.name ?? t['name'], latin = (near ? near.latin : t['name:en'])?.replace(/\s+station$/i, '')
    f.style.stationFront = { doors: mine, ...(name ? { name } : {}), ...(name && latin && NOT_LATIN.test(name) ? { latin } : {}) }
  }
}

/** Their places on the walls, metres; doors closer together than they are wide are one. */
export function frontsOf(features: ReadonlyArray<OsmFeature>, toLocal: (p: LatLonPoint) => V): FrontAt[] {
  const out: FrontAt[] = []
  for (const f of features) {
    const front = f.style.stationFront
    if (!front || !f.ring) continue
    const ring = f.ring.map(toLocal), area = ring.reduce((s, p, i) => { const q = ring[(i + 1) % ring.length]; return s + p.x * q.y - q.x * p.y }, 0), mine: FrontAt[] = []
    const others = features.filter((g) => g !== f && g.kind === 'building' && g.ring && g.ring.length > 2 && !g.style.openCanopy && g.height.minHeightM < 4 && Math.abs(g.ring[0].lat - f.ring![0].lat) < 0.006 && Math.abs(g.ring[0].lon - f.ring![0].lon) < 0.008).map((g) => g.ring!.map(toLocal))
    // The main ones first, so that they keep their width.
    for (const d of [...front.doors].sort((a, b) => Number(b.main) - Number(a.main))) {
      const p = toLocal(d)
      let best = { d: 2, s: 0, l: 0 }, i = -1
      ring.forEach((a, k) => { const h = onLine(p, a, ring[(k + 1) % ring.length]); if (h.d < best.d && h.l > 2) { best = h; i = k } })
      if (i < 0) continue
      const a = ring[i], b = ring[(i + 1) % ring.length], ux = (b.x - a.x) / best.l, uy = (b.y - a.y) / best.l, sign = area > 0 ? 1 : -1
      const widthM = Math.min(d.main ? Math.min(9, 2.4 + Math.sqrt(Math.abs(area) / 2) / 6) : 4.2, best.l - 0.6)
      if (widthM < 1.8) continue
      // On a corner: as far along the wall as it needs.
      const s = Math.max(widthM / 2 + 0.3, Math.min(best.l - widthM / 2 - 0.3, best.s)), at = { x: a.x + ux * s, y: a.y + uy * s }, nx = uy * sign, ny = -ux * sign
      const ahead = (m: number): V => ({ x: at.x + nx * m, y: at.y + ny * m })
      // Open air before it, or it leads from one building into the next.
      if (others.some((r) => inRing(ahead(1.2), r))) continue
      if (mine.some((q) => Math.hypot(q.x - at.x, q.y - at.y) < (q.widthM + widthM) / 2 + 0.6)) continue
      const deepM = others.some((r) => inRing(ahead(3.6), r)) || !d.main ? 1.5 : Math.min(3.4, widthM * 0.55)
      mine.push({ ...at, out: Math.atan2(ny, nx), widthM, deepM, main: d.main })
    }
    // One name to a side: over its widest doors.
    const named = [...mine].sort((a, b) => b.widthM - a.widthM).filter((q, k, l) => l.findIndex((o) => Math.cos(o.out - q.out) > 0.7) === k)
    for (const q of named) { q.name = front.name; q.latin = front.latin }
    out.push(...mine)
  }
  return out
}

const FRAME: RGB = [0.13, 0.14, 0.15], GLASS: RGB = [0.055, 0.068, 0.074], FASCIA: RGB = [0.34, 0.355, 0.36], SOFFIT: RGB = [0.52, 0.51, 0.49], LAMP: RGB = [1, 0.955, 0.86], PLATE: RGB = [0.055, 0.062, 0.075], STONE: RGB = [0.34, 0.33, 0.31]
const HEAD_M = 3.35
/** Doors, canopy and lamps at `z`, the ground before it. Gives the middle of the foot of its sign, if it has one. */
export function drawFront(f: FrontAt, z: number, out: PlatformSoup): { foot: P3; widthM: number; heightM: number } | null {
  // Along the wall is x, out of it is −d: `right` of a strip that runs along the wall.
  const ux = -Math.sin(f.out), uy = Math.cos(f.out), W = f.widthM / 2
  const at = (s: number): StripAt => ({ s, x: f.x + ux * s, y: f.y + uy * s, ux, uy, z, foot: z, right: 0, left: 0, onRight: false, onLeft: false })
  const box = (s0: number, s1: number, d0: number, d1: number, z0: number, z1: number, tone: RGB, cover: number, kind: number = KIND.steel, faces = 'tbrlse'): void => bar(out, at(s0), at(s1), -d1, -d0, -d1, -d0, z0, z1, z0, z1, tone, cover, kind as never, faces)
  // The step before it, the glass, its posts and rails.
  box(-W - 0.3, W + 0.3, 0, 0.5, -0.4, 0.05, STONE, 0.6, KIND.concrete, 'trse')
  box(-W, W, 0.02, 0.05, 0.05, HEAD_M, GLASS, 0.5, KIND.glass, 'r')
  const n = Math.max(2, Math.round(f.widthM / 1.05))
  for (let i = 0; i <= n; i++) { const s = -W + (f.widthM * i) / n, wide = i === 0 || i === n ? 0.06 : 0.03; box(s - wide, s + wide, 0, 0.13, 0.05, HEAD_M, FRAME, 0.5, KIND.steel, 'rse') }
  for (const [a, b] of [[0.05, 0.14], [2.2, 2.3], [HEAD_M - 0.1, HEAD_M]]) box(-W, W, 0, 0.11, a, b, FRAME, 0.5, KIND.steel, 'tbr')
  // Pulls on every leaf.
  for (let i = 0; i < n; i++) { const s = -W + (f.widthM * (i + (i % 2 ? 0.14 : 0.86))) / n; box(s - 0.014, s + 0.014, 0.13, 0.17, 0.85, 1.35, FASCIA, 0.6, KIND.steel, 'tbrse') }
  // The canopy, and posts where it reaches far.
  const c0 = -W - 0.7, c1 = W + 0.7, D = f.deepM, h0 = HEAD_M + 0.06, h1 = h0 + 0.34
  box(c0, c1, 0, D, h0, h1, FASCIA, 0.1, KIND.steel, 'trse')
  box(c0, c1, 0, D, h0, h1, SOFFIT, 0.85, KIND.plain, 'b')
  box(c0 - 0.03, c1 + 0.03, 0, D + 0.03, h1 - 0.02, h1 + 0.04, FRAME, 0, KIND.steel, 'trse')
  if (D > 2.4) for (const s of [c0 + 0.35, c1 - 0.35]) { box(s - 0.08, s + 0.08, D - 0.5, D - 0.34, -0.2, h0, FASCIA, 0.6, KIND.steel, 'rlse'); box(s - 0.17, s + 0.17, D - 0.59, D - 0.25, -0.2, 0.06, STONE, 0.6, KIND.concrete, 'trlse') }
  for (let k = 0, m = Math.max(2, Math.round((c1 - c0) / 1.8)); k < m; k++) { const s = c0 + ((c1 - c0) * (k + 0.5)) / m; box(s - 0.3, s + 0.3, D * 0.5 - 0.07, D * 0.5 + 0.07, h0 - 0.012, h0, LAMP, 1, KIND.lamp, 'b') }
  if (!f.name) return null
  // Its name stands on the edge of the canopy.
  const widthM = Math.min(f.main ? 5 : 3.3, f.widthM + 1.2), heightM = widthM / 6
  box(-widthM / 2 - 0.08, widthM / 2 + 0.08, D - 0.16, D - 0.04, h1 + 0.02, h1 + heightM + 0.14, PLATE, 0, KIND.steel, 'tbrlse')
  const d = D - 0.03, mid = at(-widthM / 2), nx = Math.cos(f.out), ny = Math.sin(f.out)
  return { foot: [mid.x + nx * d, mid.y + ny * d, z + h1 + 0.08], widthM, heightM }
}
