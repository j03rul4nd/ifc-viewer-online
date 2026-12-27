// ─── toll-plaza ───────────────────────────────────────────────────────────────
// A TOLL ON THE ROAD: islands, booths, barriers and the roof over them.
//
// The map has the booths as nodes on the road (`barrier=toll_booth`), one for each lane or
// one for all of them, now and then a gantry (`highway=toll_gantry`), and the roof as a
// building. Drawn as what those tags say, a toll was a house standing across a motorway.
//
// MAPPED: where the booths are, the line and the direction of each way, how many lanes it
// has, the outline of the roof, the clearance. ESTIMATED (`estimated`): how the lanes of one
// way spread out, the islands, on which side a booth stands, the height of the roof and its
// columns, whether a barrier is up. Nobody's sign or name is drawn.
//
// PURE: features and raw OSM elements in, one feature per toll out. The mesh is in
// toll-plaza-mesh.

import { drivesOnLeft } from './driving-side'
import type { LatLonPoint, OsmFeature } from './osm-features'

interface P2 { x: number; y: number }
interface RawElement { type: string; id: number; tags?: Record<string, string>; lat?: number; lon?: number; geometry?: ReadonlyArray<LatLonPoint | null> }

/** One lane at the line of the booths, metres along the plaza and to its left. `dir`: 1 with the plaza's axis, -1 against it. */
export interface TollLane { x: number; y: number; dir: 1 | -1; booth: boolean }
export interface TollIsland { x: number; y: number; w: number; half: number; /** Which ends meet the traffic. */ noses: ReadonlyArray<1 | -1> }
export interface TollBooth { x: number; y: number; /** The lane it looks at lies to its left (1) or to its right (-1). */ side: 1 | -1; dir: 1 | -1 }
export interface TollBarrier { x: number; y: number; side: 1 | -1; dir: 1 | -1; armM: number; up: boolean }
export interface TollPlan {
  /** Radians from east, counter-clockwise: the way the road runs. */
  yaw: number
  lanes: TollLane[]
  islands: TollIsland[]
  booths: TollBooth[]
  barriers: TollBarrier[]
  /** Mapped, or the usual one over the islands; null for a booth by itself and for a gantry. */
  roof: { ring: P2[]; clearM: number; mapped: boolean; columns: P2[] } | null
  /** A frame over the road and nothing else: from its right leg to its left one. */
  gantry?: { y0: number; y1: number }
  estimated: true
}

const DRIVE = /^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|service)(_link)?$/
/** A toll of one road is one plaza: its booths stand on a line. */
const ACROSS_M = 70, ALONG_M = 28
/** A lane between two islands, a hand's breadth on each side of a lorry. */
const LANE_M = 3.1
const good = (p: LatLonPoint | null | undefined): p is LatLonPoint => !!p && Number.isFinite(p.lat) && Number.isFinite(p.lon)

/** What the one query asks for: a handful at the most in any box. */
export function tollParts(b: string): string {
  return `node["barrier"="toll_booth"](${b});node["highway"="toll_gantry"](${b});way["highway"="toll_gantry"](${b});`
}

interface Way { id: number; pts: P2[]; tags: Record<string, string>; oneway: 0 | 1 | -1; lanes: number }
interface Hit { way: Way; at: P2; d: number; dir: P2 }

const lanesOf = (t: Record<string, string>, oneway: boolean): number => {
  const n = parseInt(t['lanes'] ?? '', 10)
  return Number.isFinite(n) && n > 0 ? Math.min(12, n) : /_link$/.test(t['highway'] ?? '') || oneway ? 1 : 2
}

function nearest(w: Way, p: P2): Hit {
  let best: Hit = { way: w, at: w.pts[0], d: Infinity, dir: { x: 1, y: 0 } }
  for (let i = 0; i + 1 < w.pts.length; i++) {
    const a = w.pts[i], b = w.pts[i + 1], dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy
    if (l2 < 1e-6) continue
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2)), at = { x: a.x + dx * t, y: a.y + dy * t }, d = Math.hypot(at.x - p.x, at.y - p.y)
    if (d < best.d) best = { way: w, at, d, dir: { x: dx / Math.sqrt(l2), y: dy / Math.sqrt(l2) } }
  }
  return best
}

export function insideRing(p: P2, r: ReadonlyArray<P2>): boolean {
  let hit = false
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const a = r[i], b = r[j]
    if ((a.y > p.y) !== (b.y > p.y) && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) hit = !hit
  }
  return hit
}

/** Islands, booths and barriers from the lanes at the line of the booths, `leftHand` where they drive on the left. */
export function layPlaza(lanes: ReadonlyArray<TollLane>, leftHand: boolean, halfM = 11): Pick<TollPlan, 'islands' | 'booths' | 'barriers'> {
  const L = [...lanes].sort((a, b) => a.y - b.y), islands: TollIsland[] = [], booths: TollBooth[] = [], barriers: TollBarrier[] = []
  // The driver sits on the side of the middle of the road: a booth serves the lane beside it on that side.
  const seat = (l: TollLane): 1 | -1 => ((l.dir === 1) !== leftHand ? 1 : -1)
  const stand = (y: number, w: number, x: number, below: TollLane | null, above: TollLane | null): void => {
    const near = [below, above].filter((l): l is TollLane => l !== null)
    islands.push({ x, y, w, half: halfM, noses: [...new Set(near.map((l): 1 | -1 => (l.dir === 1 ? -1 : 1)))] })
    // Who pays here: the lane under it whose driver looks up at it, the one over it whose driver looks down.
    const served = [...(below && seat(below) === 1 ? [below] : []), ...(above && seat(above) === -1 ? [above] : [])]
    served.forEach((l) => {
      const side: 1 | -1 = l === below ? -1 : 1, pair = served.length === 2, own = pair && w >= 2.7 ? side * (w / 2 - 0.8) : 0
      const bx = pair && w < 2.7 ? x + l.dir * -2 : x
      if (l.booth) booths.push({ x: bx, y: y + own, side, dir: l.dir })
      barriers.push({ x: bx + l.dir * 3.6, y: y + side * (w / 2 - 0.3), side, dir: l.dir, armM: Math.min(3.4, Math.abs(l.y - y) - w / 2 + 1.35), up: (Math.round(Math.abs(l.y) * 7) + (l.dir === 1 ? 0 : 1)) % 3 === 0 })
    })
  }
  L.forEach((l, i) => {
    const next = L[i + 1]
    if (i === 0) stand(l.y - LANE_M / 2 - 0.65, 1.2, l.x, null, l)
    if (!next) { stand(l.y + LANE_M / 2 + 0.65, 1.2, l.x, l, null); return }
    const gap = next.y - l.y
    if (gap <= 9) { const w = Math.max(0.9, Math.min(4.2, gap - LANE_M)); stand((l.y + next.y) / 2, w, (l.x + next.x) / 2, l, next) } else { stand(l.y + LANE_M / 2 + 0.85, 1.6, l.x, l, null); stand(next.y - LANE_M / 2 - 0.85, 1.6, next.x, null, next) }
  })
  return { islands, booths, barriers }
}

/**
 * The tolls of a district. The buildings that are their roofs leave `standing`, and with
 * them the doors somebody would have cut through them for the lanes.
 */
export function tollPlazas(standing: OsmFeature[], elements: ReadonlyArray<unknown>, floor?: OsmFeature['style']): OsmFeature[] {
  const nodes: Array<{ id: number; ll: LatLonPoint; tags: Record<string, string>; gantry: boolean }> = [], raws: RawElement[] = [], roofTags = new Map<string, Record<string, string>>(), seen = new Set<string>()
  for (const raw of elements) {
    const el = raw as RawElement, t = el?.tags
    if (!t || seen.has(`${el.type}${el.id}`)) continue
    seen.add(`${el.type}${el.id}`)
    if (el.type === 'node' && good(el as LatLonPoint) && (t['barrier'] === 'toll_booth' || t['highway'] === 'toll_gantry')) nodes.push({ id: el.id, ll: { lat: el.lat!, lon: el.lon! }, tags: t, gantry: t['highway'] === 'toll_gantry' })
    else if (el.type === 'way' && DRIVE.test(t['highway'] ?? '') && t['area'] !== 'yes') raws.push(el)
    else if (el.type === 'way' && t['building']) roofTags.set(`w${el.id}`, t)
  }
  if (nodes.length === 0) return []
  const o = nodes[0].ll, kx = 111_320 * Math.cos((o.lat * Math.PI) / 180), ky = 111_132
  const m = (p: LatLonPoint): P2 => ({ x: (p.lon - o.lon) * kx, y: (p.lat - o.lat) * ky }), back = (p: P2): LatLonPoint => ({ lat: o.lat + p.y / ky, lon: o.lon + p.x / kx })
  const spots = nodes.map((n) => ({ ...n, p: m(n.ll) })), ways: Way[] = []
  for (const el of raws) {
    const t = el.tags!, pts = (el.geometry ?? []).filter(good).map(m)
    if (pts.length < 2 || parseInt(t['layer'] ?? '0', 10) < 0) continue
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
    for (const p of pts) { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y) }
    if (!spots.some(({ p }) => p.x > x0 - ACROSS_M && p.x < x1 + ACROSS_M && p.y > y0 - ACROSS_M && p.y < y1 + ACROSS_M)) continue
    const one = t['oneway'] === '-1' ? -1 : t['oneway'] === 'yes' || t['oneway'] === '1' || /^motorway/.test(t['highway']) && t['oneway'] !== 'no' ? 1 : 0
    ways.push({ id: el.id, pts, tags: t, oneway: one, lanes: lanesOf(t, one !== 0) })
  }
  const on = spots.flatMap((s) => { const h = ways.map((w) => nearest(w, s.p)).sort((a, b) => a.d - b.d)[0]; return h && h.d < 2.5 ? [{ ...s, hit: h }] : [] })
  const out: OsmFeature[] = [], gone = new Set<OsmFeature>(), used = new Set<(typeof on)[number]>()
  for (const first of on) {
    if (used.has(first)) continue
    // Along the road of the first: whatever stands on the same line across it is one toll with it.
    const u = first.hit.dir, group = on.filter((s) => {
      const dx = s.p.x - first.p.x, dy = s.p.y - first.p.y
      return !used.has(s) && s.gantry === first.gantry && Math.abs(dx * u.x + dy * u.y) < ALONG_M && Math.abs(-dx * u.y + dy * u.x) < ACROSS_M && Math.abs(s.hit.dir.x * u.x + s.hit.dir.y * u.y) > 0.85
    })
    for (const s of group) used.add(s)
    // The mean way, doubled so that a road and its other half do not cancel out.
    let c2 = 0, s2 = 0
    for (const s of group) { const a = 2 * Math.atan2(s.hit.dir.y, s.hit.dir.x); c2 += Math.cos(a); s2 += Math.sin(a) }
    const yaw = Math.atan2(s2, c2) / 2, ax = { x: Math.cos(yaw), y: Math.sin(yaw) }
    const c = { x: group.reduce((a, s) => a + s.p.x, 0) / group.length, y: group.reduce((a, s) => a + s.p.y, 0) / group.length }
    const to = (p: P2): P2 => ({ x: (p.x - c.x) * ax.x + (p.y - c.y) * ax.y, y: -(p.x - c.x) * ax.y + (p.y - c.y) * ax.x })
    const from = (p: P2): P2 => ({ x: c.x + p.x * ax.x - p.y * ax.y, y: c.y + p.x * ax.y + p.y * ax.x })
    const heads = (h: Hit): 1 | -1 => ((h.dir.x * ax.x + h.dir.y * ax.y >= 0 ? 1 : -1) * (h.way.oneway || 1) as 1 | -1)

    const over = first.gantry ? [] : standing.filter((f) => {
      if (f.kind !== 'building' || !f.ring || f.ring.length < 3 || gone.has(f)) return false
      const ring = f.ring.map(m), t = roofTags.get(f.id) ?? {}
      if (!group.some((s) => insideRing(s.p, ring))) return false
      return t['barrier'] === 'toll_booth' || t['building'] === 'roof' || t['building'] === 'toll_booth' || f.style.openCanopy || (f.height.estimated && !(parseInt(t['building:levels'] ?? '0', 10) > 2))
    })
    const roof = over.sort((a, b) => b.ring!.length - a.ring!.length)[0], ring = roof?.ring!.map(m).map(to)
    if (ring && ring.length > 3 && Math.hypot(ring[0].x - ring[ring.length - 1].x, ring[0].y - ring[ring.length - 1].y) < 0.05) ring.pop()

    // ── The lanes at the line of the booths ──
    const lanes: TollLane[] = []
    const spread = (h: Hit, booth: boolean): void => {
      const at = to(h.at), n = h.way.lanes, dir = heads(h), wide = ring && group.length === 1 ? (Math.max(...ring.map((p) => p.y)) - Math.min(...ring.map((p) => p.y)) - 4) / n : 4.9
      const pitch = n > 1 ? Math.max(4.4, Math.min(5.8, wide)) : 0, left = drivesOnLeft(o.lat, o.lon) ? -1 : 1
      for (let i = 0; i < n; i++) {
        const y = at.y + (i - (n - 1) / 2) * pitch
        // A road of both ways: who goes with the axis keeps to its right, seen along the axis.
        lanes.push({ x: at.x, y, dir: h.way.oneway ? dir : (i < n / 2 ? left : -left) as 1 | -1, booth })
      }
    }
    for (const s of group) spread(s.hit, true)
    // Lanes with no booth of their own that go under the same roof: whoever pays without stopping.
    if (ring) for (const w of ways) {
      if (group.some((s) => s.hit.way === w || nearest(w, s.p).d < 2.6)) continue
      const ys = [-6, 0, 6].map((x) => nearest(w, from({ x, y: ring.reduce((a, p) => a + p.y, 0) / ring.length }))).filter((h) => { const q = to(h.at); return Math.abs(q.x) < 14 && insideRing(q, ring) && Math.abs(h.dir.x * ax.x + h.dir.y * ax.y) > 0.9 })
      if (ys.length > 0) spread(ys[0], false)
    }
    lanes.sort((a, b) => a.y - b.y)
    for (let i = lanes.length - 1; i > 0; i--) if (lanes[i].y - lanes[i - 1].y < 2.8) lanes.splice(lanes[i].booth ? i - 1 : i, 1)
    if (lanes.length === 0) continue
    const y0 = lanes[0].y - 2.9, y1 = lanes[lanes.length - 1].y + 2.9
    const clear = Math.max(0, ...group.map((s) => parseFloat(s.hit.way.tags['maxheight'] ?? '') || 0))
    const laid = first.gantry ? { islands: [], booths: [], barriers: [] } : layPlaza(lanes, drivesOnLeft(o.lat, o.lon))
    const plate = ring ?? [{ x: -6.5, y: y0 - 0.6 }, { x: 6.5, y: y0 - 0.6 }, { x: 6.5, y: y1 + 0.6 }, { x: -6.5, y: y1 + 0.6 }]
    const stands = laid.islands.flatMap((s) => [-4.6, 4.6].map((x) => ({ x: s.x + x, y: s.y }))).filter((p) => insideRing(p, plate))
    const ends = [plate.reduce((a, p) => Math.min(a, p.y), Infinity), plate.reduce((a, p) => Math.max(a, p.y), -Infinity)]
    // A roof that goes on past its lanes stands on something there too.
    for (const [e, k] of [[ends[0] + 1, -1], [ends[1] - 1, 1]] as const) if (!stands.some((p) => Math.abs(p.y - e) < 9)) for (let y = e; k * (y - (k < 0 ? y0 : y1)) > 3; y -= k * 9) for (const x of [-4.6, 4.6]) if (insideRing({ x, y }, plate)) stands.push({ x, y })
    const plan: TollPlan = {
      yaw, lanes, ...laid,
      roof: first.gantry || (!ring && lanes.length < 2) ? null : { ring: plate, clearM: Math.max(5.2, Math.min(7, clear + 0.8)), mapped: !!ring, columns: stands },
      ...(first.gantry ? { gantry: { y0: y0 - 0.6, y1: y1 + 0.6 } } : {}), estimated: true,
    }
    out.push({
      id: `${roof?.id ?? `n${first.id}`}#toll`, kind: 'furniture', point: back(c), name: roof?.name ?? first.tags['name'], label: first.gantry ? 'Toll gantry' : 'Toll plaza',
      height: { heightM: (plan.roof?.clearM ?? 2.6) + 1, minHeightM: 0, estimated: true }, style: { roofShape: 'flat', roofHeightM: 0, infra: { kind: 'toll', toll: plan } },
    })
    for (const f of over) gone.add(f)
    if (ring) for (const f of standing) if (f.style.garageDoor?.passageM && f.point) {
      const p = to(m(f.point))
      if (p.x > Math.min(...ring.map((q) => q.x)) - 2 && p.x < Math.max(...ring.map((q) => q.x)) + 2 && p.y > Math.min(...ring.map((q) => q.y)) - 2 && p.y < Math.max(...ring.map((q) => q.y)) + 2) gone.add(f)
    }
    // Under its own roof the road is in no tunnel, whatever its `tunnel=yes` meant to say.
    if (ring) for (const s of group) {
      const p = s.hit.way.pts
      if (Math.hypot(p[p.length - 1].x - p[0].x, p[p.length - 1].y - p[0].y) > 80) continue
      for (const f of standing) if (f.id === `w${s.hit.way.id}` && f.vertical?.structure === 'tunnel') f.vertical = { ...f.vertical, structure: 'covered', layer: 0 }
    }
    // The ground between lanes set apart is paved: from the road as it comes, out to the islands, and back.
    const kept = group.length === 1 && lanes.length > 1 || lanes.some((l, i) => i > 0 && l.y - lanes[i - 1].y > 6)
    if (floor && kept && !first.gantry) {
      const one = group.length === 1 ? first.hit : null, h = one ? one.way.lanes * 1.75 + 0.6 : 0
      const end = (x: number): [number, number] => {
        if (!one) return [y0 - 0.3, y1 + 0.3]
        const far = nearest(one.way, from({ x, y: lanes.reduce((a, l) => a + l.y, 0) / lanes.length })), q = to(far.at)
        return [q.y - h, q.y + h]
      }
      const far = one ? 42 : 15, a = end(-far), b = end(far)
      const pad = [{ x: -far, y: a[0] }, { x: -14, y: y0 - 0.3 }, { x: 14, y: y0 - 0.3 }, { x: far, y: b[0] }, { x: far, y: b[1] }, { x: 14, y: y1 + 0.3 }, { x: -14, y: y1 + 0.3 }, { x: -far, y: a[1] }].map((p) => back(from(p)))
      out.push({ id: `${roof?.id ?? `n${first.id}`}#toll-floor`, kind: 'road', ring: [...pad, pad[0]], height: { heightM: 0, minHeightM: 0, estimated: true }, style: { ...floor } })
    }
  }
  if (gone.size > 0) for (let i = standing.length - 1; i >= 0; i--) if (gone.has(standing[i])) standing.splice(i, 1)
  return out
}
