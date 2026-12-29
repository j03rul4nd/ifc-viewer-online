// ─── japanese-court ───────────────────────────────────────────────────────────
// THE GROUND OF A SHRINE OR A TEMPLE: a court of raked gravel up to the edge of
// the grounds, and the old trees along it where nobody mapped any. What was
// mapped wins: lawns and woods, paved squares and trees keep their place, and a
// precinct that is mostly those gets nothing.
//
// The outline is mapped. That it is gravel and that trees stand in it is
// TYPICAL, and both are marked as the viewer's own (`#est`).
//
// PURE: metres in, features out.

import { hashId } from './feature-variation'
import type { FeatureStyle, LatLonPoint, OsmFeature } from './osm-features'

interface P { x: number; y: number }
export interface CourtStyles { gravel: FeatureStyle; tree: FeatureStyle }
export interface CourtInput {
  grounds: ReadonlyArray<{ id: string; ring: ReadonlyArray<P>; faith: 'shinto' | 'buddhist' }>
  features: ReadonlyArray<OsmFeature>
  paths: ReadonlyArray<{ pts: ReadonlyArray<P> }>
  toM(p: LatLonPoint): P
  back(p: P): LatLonPoint
}

const MIN_M2 = 120, MAX_M2 = 32_000, MAX_TREES = 26, MAX_ALL = 170
/** Pale crushed stone, a shade lighter than a gravel path. */
const COURT_TONE: [number, number, number] = [0.43, 0.405, 0.35]

function within(p: P, r: ReadonlyArray<P>): boolean {
  let hit = false
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const a = r[i], b = r[j]
    if ((a.y > p.y) !== (b.y > p.y) && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) hit = !hit
  }
  return hit
}
function toEdge(p: P, r: ReadonlyArray<P>, closed: boolean): number {
  let d = Infinity
  for (let i = closed ? 0 : 1; i < r.length; i++) {
    const a = r[(i + r.length - 1) % r.length], b = r[i], l2 = (b.x - a.x) ** 2 + (b.y - a.y) ** 2, k = l2 ? Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / l2)) : 0
    d = Math.min(d, Math.hypot(a.x + (b.x - a.x) * k - p.x, a.y + (b.y - a.y) * k - p.y))
  }
  return d
}

export function courts(q: CourtInput, styles: CourtStyles): OsmFeature[] {
  const out: OsmFeature[] = []
  if (!q.grounds.length) return out
  const boxOf = (r: ReadonlyArray<P>): number[] => [Math.min(...r.map((p) => p.x)), Math.min(...r.map((p) => p.y)), Math.max(...r.map((p) => p.x)), Math.max(...r.map((p) => p.y))]
  const reach = boxOf(q.grounds.flatMap((g) => g.ring as P[]))
  const areas = q.features.filter((f) => f.ring && f.ring.length > 2 && (f.kind === 'building' || f.kind === 'green' || f.kind === 'water' || (f.kind === 'road' && f.widthM === undefined))).map((f) => { const ring = f.ring!.map(q.toM); return { f, ring, box: boxOf(ring) } }).filter((a) => a.box[0] < reach[2] && a.box[2] > reach[0] && a.box[1] < reach[3] && a.box[3] > reach[1])
  const trees = q.features.filter((f) => f.kind === 'tree' && f.point).map((f) => q.toM(f.point!))
  let planted = 0
  for (const g of q.grounds) {
    const b = boxOf(g.ring)
    let twice = 0
    g.ring.forEach((p, i) => { const n = g.ring[(i + 1) % g.ring.length]; twice += p.x * n.y - n.x * p.y })
    const m2 = Math.abs(twice / 2)
    if (m2 < MIN_M2 || m2 > MAX_M2) continue
    // Grounds inside grounds: the outer one has the gravel already.
    if (q.grounds.some((o) => o !== g && o.ring.length > 2 && g.ring.every((p) => within(p, o.ring)))) continue
    const near = areas.filter((a) => a.box[0] < b[2] && a.box[2] > b[0] && a.box[1] < b[3] && a.box[3] > b[1])
    let open = 0, taken = 0
    for (let i = 0; i < 12; i++) for (let j = 0; j < 12; j++) {
      const p = { x: b[0] + ((i + 0.5) / 12) * (b[2] - b[0]), y: b[1] + ((j + 0.5) / 12) * (b[3] - b[1]) }
      if (!within(p, g.ring)) continue
      const on = near.filter((a) => within(p, a.ring))
      if (on.some((a) => a.f.kind === 'building')) continue
      open++; if (on.length) taken++
    }
    if (!open || taken > open * 0.45) continue
    out.push({
      id: `${g.id}#est-court`, kind: 'road', ring: g.ring.map(q.back), height: { heightM: 0, minHeightM: 0, estimated: true },
      style: { ...styles.gravel, tone: COURT_TONE }, label: g.faith === 'shinto' ? 'Shrine' : 'Temple',
    })
    // Trees along the edge, inside it, clear of roofs and of the way in.
    const mine = trees.filter((p) => p.x > b[0] && p.x < b[2] && p.y > b[1] && p.y < b[3] && within(p, g.ring)).length, want = Math.min(MAX_TREES, Math.round(m2 / 170)) - mine
    if (want < 2) continue
    const close = trees.filter((p) => p.x > b[0] - 5 && p.x < b[2] + 5 && p.y > b[1] - 5 && p.y < b[3] + 5)
    const walls = near.filter((a) => a.f.kind !== 'green'), ways = q.paths.filter((w) => w.pts.some((p) => p.x > b[0] - 5 && p.x < b[2] + 5 && p.y > b[1] - 5 && p.y < b[3] + 5))
    const got: P[] = [], step = 5.5
    for (let i = 0; i < g.ring.length && got.length < want; i++) {
      const a = g.ring[i], e = g.ring[(i + 1) % g.ring.length], l = Math.hypot(e.x - a.x, e.y - a.y), way = twice > 0 ? 1 : -1
      for (let t = step * 0.6; t < l && got.length < want && planted < MAX_ALL; t += step) {
        const h = hashId(`${g.id}#${i}.${Math.round(t)}`) % 1000, off = 2.0 + (h % 10) * 0.12
        const p = { x: a.x + ((e.x - a.x) * t) / l - (way * (e.y - a.y) * off) / l, y: a.y + ((e.y - a.y) * t) / l + (way * (e.x - a.x) * off) / l }
        if (h % 10 < 2 || !within(p, g.ring) || [...got, ...close].some((o) => Math.hypot(o.x - p.x, o.y - p.y) < 4.5)) continue
        if (walls.some((w) => (w.f.kind === 'building' && toEdge(p, w.ring, true) < 1.8) || within(p, w.ring)) || ways.some((w) => toEdge(p, w.pts, false) < 2.6)) continue
        got.push(p); planted++
        const crown = 2.0 + (h % 7) * 0.28
        out.push({ id: `${g.id}#est-tree-${i}-${Math.round(t)}`, kind: 'tree', point: q.back(p), height: { heightM: crown * 2.6 + 1.5, minHeightM: 0, estimated: true }, style: { ...styles.tree, crownRadiusM: crown } })
      }
    }
  }
  return out
}
