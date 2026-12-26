// ─── over-tracks ──────────────────────────────────────────────────────────────
// A CONCOURSE THAT CROSSES ITS TRACKS, and not a block that swallows them.
//
// The map says which is over which: a building on layer 1 or higher, and tracks
// on the ground that run on through its outline. Drawn from the ground up, trains
// went through its walls and its platforms were shut in. Here it stands over them:
// what is over the lines starts above their wires, and beside them it keeps its
// ground floor. The headroom is the usual one, an ESTIMATE; the outline, the
// order of the layers and a mapped height are the map's.
//
// PURE.

import { outlineRemainder } from '../building-parts'
import type { LatLonPoint, OsmFeature } from '../osm-features'
import { planOf } from '../station-platforms'
import type { P3, RGB } from '../street-solids'
import { KIND, type PlatformSoup } from './platform-material'

type V = { x: number; y: number }

/** Over the ground: bed, rail, train, wire and what holds it. */
export const OVER_WIRE_M = 6.8
/** A floor and its ceiling, at the least. */
const STOREY_M = 3.6
/** A line inside for less than this only brushes past. */
const INSIDE_M = 12
/** From a track to the wall beside it. */
const CLEAR_M = 2.9
/** What is left of the ground floor between lines, when it is not worth a wall. */
const PIECE_M2 = 90, PIECE_WIDE_M = 7

const inRing = (p: V, r: ReadonlyArray<V>): boolean => {
  let hit = false
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i].y > p.y) !== (r[j].y > p.y) && p.x < ((r[j].x - r[i].x) * (p.y - r[i].y)) / (r[j].y - r[i].y) + r[i].x) hit = !hit
  return hit
}
const boxOf = (r: ReadonlyArray<V>): [number, number, number, number] => [Math.min(...r.map((p) => p.x)), Math.min(...r.map((p) => p.y)), Math.max(...r.map((p) => p.x)), Math.max(...r.map((p) => p.y))]
const lineUnder = (f: OsmFeature): boolean => f.kind === 'rail' && !!f.ring && f.ring.length > 1 && f.style.railKind !== 'platform' && f.style.railSystem !== 'tram'
  && (!f.vertical || ((f.vertical.structure === 'ground' || f.vertical.structure === 'covered') && (f.vertical.layer ?? 0) === 0))

/** How far a line runs inside an outline, and where. */
export function insideOf(line: ReadonlyArray<V>, ring: ReadonlyArray<V>, step = 2): V[] {
  const b = boxOf(ring), out: V[] = []
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], c = line[i]
    if (Math.max(a.x, c.x) < b[0] || Math.min(a.x, c.x) > b[2] || Math.max(a.y, c.y) < b[1] || Math.min(a.y, c.y) > b[3]) continue
    const n = Math.max(1, Math.ceil(Math.hypot(c.x - a.x, c.y - a.y) / step))
    for (let k = 0; k < n; k++) { const p = { x: a.x + ((c.x - a.x) * (k + 0.5)) / n, y: a.y + ((c.y - a.y) * (k + 0.5)) / n }; if (inRing(p, ring)) out.push(p) }
  }
  return out
}

/** Raise, in place, the buildings mapped over the tracks that run through them; their ground floor beside the tracks is added. */
export function raiseOverTracks(features: OsmFeature[], elements: ReadonlyArray<unknown>): void {
  const lines = features.filter(lineUnder)
  if (!lines.length) return
  const layers = new Map<string, number>()
  for (const raw of elements) {
    const el = raw as { type?: string; id?: number; tags?: Record<string, string> }
    const n = Number.parseFloat(el.tags?.['layer'] ?? '')
    if (n >= 1 && el.type !== 'node' && (el.tags!['building'] || el.tags!['building:part'])) layers.set(`${el.type === 'relation' ? 'r' : 'w'}${el.id}`, n)
  }
  if (!layers.size) return
  const plan = planOf(features), o = features.find((f) => f.ring?.length)!.ring![0], tracks = lines.map((f) => f.ring!.map(plan))
  const e = plan({ lat: o.lat + 0.001, lon: o.lon + 0.001 }), z = plan(o), back = (p: V): LatLonPoint => ({ lat: o.lat + ((p.y - z.y) / (e.y - z.y)) * 0.001, lon: o.lon + ((p.x - z.x) / (e.x - z.x)) * 0.001 })
  const quays = features.filter((f) => f.kind === 'rail' && f.style.railKind === 'platform' && f.ring && f.ring.length > 2 && (f.vertical?.layer ?? 0) === 0).map((f) => f.ring!.map(plan))
  const added: OsmFeature[] = []
  for (const f of features) {
    if (f.kind !== 'building' || !f.ring || f.ring.length < 3 || f.style.openCanopy || f.style.raisedStation || f.height.minHeightM > 0.5) continue
    if (!layers.has(f.id.replace(/~\d+$/, '').replace(/^(r\d+)-\d+$/, '$1'))) continue
    const ring = f.ring.map(plan), hits = tracks.map((t) => insideOf(t, ring)).filter((h) => h.length * 2 >= INSIDE_M)
    if (!hits.length) continue
    // A mapped height too low for a floor over the wires: it is not this kind of building.
    if (!f.height.estimated && f.height.heightM < OVER_WIRE_M + STOREY_M) continue
    const top = f.height.estimated ? Math.max(f.height.heightM, OVER_WIRE_M + STOREY_M) : f.height.heightM
    f.height = { ...f.height, minHeightM: OVER_WIRE_M, heightM: top }
    f.style.overTracks = true
    // Beside the lines and their platforms it goes down to the street.
    const gone: V[][] = []
    for (const h of hits) for (let i = 1; i < h.length; i++) {
      const a = h[i - 1], b = h[i], l = Math.hypot(b.x - a.x, b.y - a.y)
      if (l > 6 || l < 0.05) continue
      const ux = (b.x - a.x) / l, uy = (b.y - a.y) / l, r = CLEAR_M, m = 2.2
      gone.push([[-m, -r], [l + m, -r], [l + m, r], [-m, r]].map(([s, d]) => ({ x: a.x + ux * s - uy * d, y: a.y + uy * s + ux * d })))
    }
    const bx = boxOf(ring)
    for (const q of quays) { const b = boxOf(q); if (b[0] < bx[2] && b[2] > bx[0] && b[1] < bx[3] && b[3] > bx[1]) gone.push(q) }
    let k = 0
    for (const rest of outlineRemainder(ring, (f.holes ?? []).map((h) => h.map(plan)), gone)) {
      const area = Math.abs(rest.ring.reduce((s, p, i) => { const q = rest.ring[(i + 1) % rest.ring.length]; return s + p.x * q.y - q.x * p.y }, 0)) / 2, b = boxOf(rest.ring)
      const around = rest.ring.reduce((s, p, i) => { const q = rest.ring[(i + 1) % rest.ring.length]; return s + Math.hypot(q.x - p.x, q.y - p.y) }, 0)
      if (area < PIECE_M2 || (2 * area) / around < PIECE_WIDE_M / 2 || Math.min(b[2] - b[0], b[3] - b[1]) < PIECE_WIDE_M) continue
      added.push({
        ...f, id: `${f.id}~${90 + k++}`, ring: rest.ring.map(back), holes: rest.holes.length ? rest.holes.map((h) => h.map(back)) : undefined,
        height: { ...f.height, minHeightM: 0, heightM: OVER_WIRE_M }, style: { ...f.style, overTracks: undefined, roofShape: 'flat', roofTagged: true, roofHeightM: 0 },
      })
    }
  }
  features.push(...added)
}

/** A column between two lines, under a building over them. */
export interface Pier { x: number; y: number; yaw: number; /** Outline of what it carries. */ under: V[] }
const PIER_EVERY_M = 9, PIER_R_M = 0.45

/** Columns where there is room between two tracks and no platform: an estimate, like every column of the city. */
export function piersUnder(features: ReadonlyArray<OsmFeature>, toLocal: (p: LatLonPoint) => V): Pier[] {
  const halls = features.filter((f) => f.style.overTracks && f.ring).map((f) => f.ring!.map(toLocal))
  if (!halls.length) return []
  const lines = features.filter(lineUnder).map((f) => f.ring!.map(toLocal)), quays = features.filter((f) => f.kind === 'rail' && f.style.railKind === 'platform' && f.ring && f.ring.length > 2).map((f) => f.ring!.map(toLocal))
  const out: Pier[] = []
  for (const ring of halls) {
    const inside = lines.map((l) => insideOf(l, ring, 1)), all = inside.flat()
    for (const h of inside) for (let i = 4; i + 1 < h.length; i += PIER_EVERY_M) {
      const a = h[i], b = h[i + 1], l = Math.hypot(b.x - a.x, b.y - a.y)
      if (l < 0.2 || l > 3) continue
      const nx = -(b.y - a.y) / l, ny = (b.x - a.x) / l
      let gap = Infinity
      for (const p of all) { const d = (p.x - a.x) * nx + (p.y - a.y) * ny, s = (p.x - a.x) * ny - (p.y - a.y) * nx; if (Math.abs(s) < 1.5 && d > 1 && d < gap) gap = d }
      if (gap > 16 || gap < 2 * (PIER_R_M + 1.75)) continue
      const p = { x: a.x + (nx * gap) / 2, y: a.y + (ny * gap) / 2 }
      if (quays.some((q) => inRing(p, q)) || out.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 5) || !inRing(p, ring)) continue
      out.push({ ...p, yaw: Math.atan2(-nx, ny), under: ring })
    }
  }
  return out.slice(0, 400)
}

/** An outline without the points that lie along a side: a wall is one wall however often it was clicked on. */
function sides(outline: ReadonlyArray<V>): V[] {
  let r = outline.filter((p, i) => { const q = outline[(i + 1) % outline.length]; return Math.hypot(p.x - q.x, p.y - q.y) > 0.05 })
  for (let k = 0; k < r.length && r.length > 3;) {
    const a = r[(k + r.length - 1) % r.length], b = r[k], c = r[(k + 1) % r.length], dx = c.x - a.x, dy = c.y - a.y, l = Math.hypot(dx, dy)
    // Only a hand's breadth off the line between its neighbours, and between them.
    if (l > 0.1 && Math.abs((b.x - a.x) * dy - (b.y - a.y) * dx) / l < 0.12 && (b.x - a.x) * dx + (b.y - a.y) * dy > 0 && (b.x - c.x) * dx + (b.y - c.y) * dy < 0) { r = r.filter((_, i) => i !== k); k = Math.max(0, k - 1) } else k++
  }
  return r
}
const SPANDREL: RGB = [0.30, 0.305, 0.305], MULLION: RGB = [0.16, 0.17, 0.18], PANE: RGB = [0.055, 0.07, 0.078]
/** The floor people cross on: a band of glass along every long side, `z` its foot. As much an estimate as the windows it stands before. */
export function drawBand(outline: ReadonlyArray<V>, z: number, wallM: number, out: PlatformSoup, fine: PlatformSoup): void {
  if (wallM < 5.6) return
  const ring = sides(outline)
  const turn = ring.reduce((s, p, i) => { const q = ring[(i + 1) % ring.length]; return s + p.x * q.y - q.x * p.y }, 0) > 0 ? 1 : -1, SILL = 1.15, TOP = 4.35, HEAD = 5
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length], l = Math.hypot(q.x - p.x, q.y - p.y)
    if (l < 12) return
    const ux = (q.x - p.x) / l, uy = (q.y - p.y) / l, nx = uy * turn, ny = -ux * turn
    const P = (s: number, d: number, h: number): P3 => [p.x + ux * s + nx * d, p.y + uy * s + ny * d, z + h]
    const face = (to: PlatformSoup, s0: number, s1: number, d0: number, d1: number, h0: number, h1: number, tone: RGB, kind: typeof KIND[keyof typeof KIND]): void => {
      const c = [P(s0, d0, h0), P(s1, d0, h0), P(s1, d1, h1), P(s0, d1, h1)] as const, uv = [[s0, h0], [s1, h0], [s1, h1], [s0, h1]] as const
      if (turn > 0) to.quad(c[0], c[1], c[2], c[3], tone, kind, uv); else to.quad(c[1], c[0], c[3], c[2], tone, kind, [uv[1], uv[0], uv[3], uv[2]])
    }
    const box = (to: PlatformSoup, s0: number, s1: number, d: number, h0: number, h1: number, tone: RGB, kind: typeof KIND[keyof typeof KIND], ends = false): void => {
      face(to, s0, s1, d, d, h0, h1, tone, kind); face(to, s0, s1, d, 0, h1, h1, tone, kind); face(to, s0, s1, 0, d, h0, h0, tone, kind)
      if (!ends) return
      for (const [s, k] of [[s0, -1], [s1, 1]] as const) { const a = P(s, 0, h0), b = P(s, d, h0), c = P(s, d, h1), e = P(s, 0, h1); if ((k > 0) === (turn > 0)) to.quad(b, a, e, c, tone, kind); else to.quad(a, b, c, e, tone, kind) }
    }
    const a = 0.5, b = l - 0.5, n = Math.max(1, Math.round((b - a) / 1.8))
    box(out, a, b, 0.16, 0, SILL, SPANDREL, KIND.wall, true); box(out, a, b, 0.16, TOP, HEAD, SPANDREL, KIND.wall, true)
    face(out, a, b, 0.07, 0.07, SILL, TOP, PANE, KIND.glass)
    for (let k = 0; k <= n; k++) { const s = a + ((b - a) * k) / n; box(k % 4 ? fine : out, s - 0.035, s + 0.035, 0.15, SILL, TOP, MULLION, KIND.steel, true) }
    box(fine, a, b, 0.13, 3.35, 3.42, MULLION, KIND.steel)
  })
}
