// ─── community-garden ─────────────────────────────────────────────────────────
// THE GARDEN A COMMUNITY SHARES. In a newer Spanish block the flats stand round a pool
// and a paddle court, and the map has only those: what is between them comes out as bare
// ground. This lays the rest of it: lawn, a path from each door to the pool and round to
// the court, the fence a pool there must have with its gate and its shower, shrubs along
// the lawn and a few trees.
//
// All of it is the VIEWER'S (the caller stamps it so). It stays off everything mapped and
// off the walls, and it is not made at all where somebody drew the garden themselves.
//
// PURE: features in, features out; metres round the first building inside.

import ClipperLib, { type Path, type Paths } from 'clipper-lib'
import { variate } from './feature-variation'
import { boxOf, outwards } from './pool-plan'
import type { FeatureStyle, LatLonPoint, OsmFeature } from './osm-features'

type P = { x: number; y: number }
export interface GardenStyles { lawn: FeatureStyle; path: FeatureStyle; tree: FeatureStyle; hedge: FeatureStyle; fence: FeatureStyle; shower: FeatureStyle }

const S = 1000
/** How far a garden reaches from its pool and its courts, metres. */
const ROUND_POOL_M = 25, ROUND_COURT_M = 13
/** Lawn stops this far from a wall: that strip is paved and walked. */
const OFF_WALL_M = 2.6
/** Water to its fence, and to the walk outside it. */
const FENCE_OUT_M = 4.4, WALK_OUT_M = 5.7

const toC = (r: ReadonlyArray<P>): Path => r.map((p) => ({ X: Math.round(p.x * S), Y: Math.round(p.y * S) }))
const fromC = (r: Path): P[] => r.map((p) => ({ x: p.X / S, y: p.Y / S }))
const grow = (r: Paths, d: number, line = false, round = false): Paths => { const o = new ClipperLib.ClipperOffset(2, 0.12 * S), out: Paths = []; o.AddPaths(r, round ? ClipperLib.JoinType.jtRound : line ? ClipperLib.JoinType.jtSquare : ClipperLib.JoinType.jtMiter, line ? ClipperLib.EndType.etOpenSquare : ClipperLib.EndType.etClosedPolygon); o.Execute(out, d * S); return out }
const mix = (a: Paths, b: Paths, how: number): Paths => { const c = new ClipperLib.Clipper(), out: Paths = []; c.AddPaths(a, ClipperLib.PolyType.ptSubject, true); if (b.length) c.AddPaths(b, ClipperLib.PolyType.ptClip, true); c.Execute(how, out, ClipperLib.PolyFillType.pftNonZero, ClipperLib.PolyFillType.pftNonZero); return out }
const inside = (p: P, r: ReadonlyArray<P>): boolean => { let hit = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i].y > p.y !== r[j].y > p.y && p.x < ((r[j].x - r[i].x) * (p.y - r[i].y)) / (r[j].y - r[i].y) + r[i].x) hit = !hit; return hit }
const midOf = (r: ReadonlyArray<P>): P => ({ x: r.reduce((s, p) => s + p.x, 0) / r.length, y: r.reduce((s, p) => s + p.y, 0) / r.length })
const ccw = (r: P[]): P[] => { let s = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) s += r[j].x * r[i].y - r[i].x * r[j].y; return s < 0 ? r.reverse() : r }
const nearestOn = (p: P, r: ReadonlyArray<P>): { at: P; d: number } => {
  let best = { at: r[0], d: Infinity }
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const dx = r[i].x - r[j].x, dy = r[i].y - r[j].y, t = Math.max(0, Math.min(1, ((p.x - r[j].x) * dx + (p.y - r[j].y) * dy) / (dx * dx + dy * dy || 1))), at = { x: r[j].x + dx * t, y: r[j].y + dy * t }, d = Math.hypot(at.x - p.x, at.y - p.y); if (d < best.d) best = { at, d } }
  return best
}

export function communityGardens(features: ReadonlyArray<OsmFeature>, styles: GardenStyles): OsmFeature[] {
  const homes = features.filter((f) => f.kind === 'building' && f.style.housing?.family === 'comunidad' && f.ring)
  if (!homes.length) return []
  const o = homes[0].ring![0], ky = 111_320, kx = ky * Math.cos((o.lat * Math.PI) / 180), out: OsmFeature[] = []
  const m = (p: LatLonPoint): P => ({ x: (p.lon - o.lon) * kx, y: (p.lat - o.lat) * ky }), back = (p: P): LatLonPoint => ({ lat: o.lat + p.y / ky, lon: o.lon + p.x / kx })
  interface Shape { f: OsmFeature; r: P[]; x0: number; x1: number; y0: number; y1: number }
  const shape = (f: OsmFeature): Shape => { const r = f.ring!.map(m), xs = r.map((p) => p.x), ys = r.map((p) => p.y); return { f, r, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) } }
  const walls: Shape[] = [], pools: Shape[] = [], courts: Shape[] = [], greens: Shape[] = [], ways: Shape[] = [], trees: P[] = []
  for (const f of features) {
    if (f.kind === 'tree' && f.point) { trees.push(m(f.point)); continue }
    if (!f.ring || f.ring.length < 2) continue
    if (f.kind === 'building') { if (!f.style.openCanopy) walls.push(shape(f)) }
    else if (f.style.infra?.kind === 'pool') pools.push(shape(f))
    else if (f.kind === 'green') greens.push(shape(f))
    else if (f.kind === 'road' && f.vertical?.structure !== 'tunnel') { if (f.style.court) courts.push(shape(f)); else ways.push(shape(f)) }
  }
  const homeRings = homes.map((f) => ({ f, r: f.ring!.map(m) })), used = new Set<string>()
  const near = (s: Shape, c: P, d: number): boolean => s.x1 > c.x - d && s.x0 < c.x + d && s.y1 > c.y - d && s.y0 < c.y + d

  for (const pool of pools) {
    const id = pool.f.id
    const tags = pool.f.style.infra?.kind === 'pool' ? pool.f.style.infra.pool : undefined
    if (used.has(id) || pool.r.length < 4 || pool.f.name || !tags || tags.open || tags.roof || tags.use === 'basin') continue
    const c = midOf(pool.r), mine = homeRings.filter((h) => nearestOn(c, h.r).d < 48 || inside(c, h.r))
    if (!mine.length || walls.some((w) => near(w, c, 1) && inside(c, w.r) && !w.f.holes?.length)) continue
    // Somebody drew the garden: it is theirs.
    if (greens.some((g) => near(g, c, 1) && inside(c, g.r) && !g.f.style.sport)) continue
    // A second pool of the same garden is in the same lawn.
    const kin = pools.filter((q) => q !== pool && !q.f.name && !used.has(q.f.id) && Math.hypot(midOf(q.r).x - c.x, midOf(q.r).y - c.y) < 26)
    for (const q of [pool, ...kin]) used.add(q.f.id)
    const basins = [pool, ...kin].map((q) => ccw(q.r.slice())), own = courts.filter((q) => near(q, c, 60) && nearestOn(c, q.r).d < 46 && q.f.style.sport)

    // ── What the lawn may cover ──
    const reach = ROUND_POOL_M + 45
    let area = mix([...grow(basins.map(toC), ROUND_POOL_M), ...grow(own.map((q) => toC(ccw(q.r.slice()))), ROUND_COURT_M)], [], ClipperLib.ClipType.ctUnion)
    const solid = grow(walls.filter((w) => near(w, c, reach)).map((w) => toC(ccw(w.r.slice()))), OFF_WALL_M)
    // The hole of a closed block is where its garden is: the wall goes round it.
    const yards = grow(walls.filter((w) => near(w, c, reach)).flatMap((w) => (w.f.holes ?? []).map((h) => toC(ccw(h.map(m))))), -OFF_WALL_M)
    const blocked = yards.length ? mix(solid, yards, ClipperLib.ClipType.ctDifference) : solid
    const lanes = ways.filter((w) => near(w, c, reach)), closed = (r: ReadonlyArray<P>): boolean => r.length > 3 && Math.hypot(r[0].x - r[r.length - 1].x, r[0].y - r[r.length - 1].y) < 0.05
    const roads = mix([...grow(lanes.filter((w) => !w.f.style.parking && !(w.f.style.roadClass === 'pedestrian' && closed(w.r))).map((w) => toC(w.r)), 5.5, true), ...grow(lanes.filter((w) => w.f.style.parking).map((w) => toC(ccw(w.r.slice()))), 0.6)], [], ClipperLib.ClipType.ctUnion)
    area = mix(area, [...blocked, ...roads], ClipperLib.ClipType.ctDifference)
    // Streets cut it in pieces: the garden is the piece the pool is in.
    const pieces = area.filter((r) => ClipperLib.Clipper.Orientation(r)).map(fromC), home = pieces.find((r) => inside(c, r))
    if (!home) continue
    const plot = toC(home), courtsC = own.map((q) => toC(ccw(q.r.slice())))
    // Paving round the water and round the courts; the lawn is what is left.
    const paved = [...grow(basins.map(toC), 3.6), ...grow(courtsC, 1.1)]

    // ── Paths: from each door that is near, to the gate of the pool; and to the court ──
    const deck = fromC(grow([toC(basins[0])], FENCE_OUT_M)[0] ?? toC(basins[0])), lines: P[][] = []
    const doors: P[] = []
    for (const h of mine) {
      // The side of the building that looks at the garden has a way out to it.
      const q = nearestOn(c, h.r)
      if (q.d < 40 && !doors.some((d) => Math.hypot(d.x - q.at.x, d.y - q.at.y) < 9)) doors.push(q.at)
    }
    doors.sort((a, b) => Math.hypot(a.x - c.x, a.y - c.y) - Math.hypot(b.x - c.x, b.y - c.y))
    const gate = doors.length ? nearestOn(doors[0], deck).at : deck[0]
    const free = (a: P, b: P): boolean => { for (let i = 1; i < 12; i++) { const p = { x: a.x + ((b.x - a.x) * i) / 12, y: a.y + ((b.y - a.y) * i) / 12 }; if (own.some((q) => inside(p, q.r)) || basins.some((r) => inside(p, r) || nearestOn(p, r).d < FENCE_OUT_M - 0.4) || walls.some((w) => near(w, p, 1) && inside(p, w.r) && !(w.f.holes ?? []).some((q) => inside(p, q.map(m))))) return false } return true }
    const out1 = (p: P, from: P, d: number): P => { const l = Math.hypot(p.x - from.x, p.y - from.y) || 1; return { x: p.x + ((p.x - from.x) / l) * d, y: p.y + ((p.y - from.y) / l) * d } }
    // A walk round the outside of the fence, as far as there is garden; the ways from the doors come to it.
    const walk = fromC(grow([toC(basins[0])], WALK_OUT_M)[0] ?? []), loop: P[] = []
    for (let i = 0; i < walk.length; i++) { const p = walk[i], q = walk[(i + 1) % walk.length], n = Math.max(1, Math.round(Math.hypot(q.x - p.x, q.y - p.y) / 1.5)); for (let k = 0; k < n; k++) loop.push({ x: p.x + ((q.x - p.x) * k) / n, y: p.y + ((q.y - p.y) * k) / n }) }
    const good = loop.map((p) => inside(p, home) && !own.some((q) => inside(p, q.r) || nearestOn(p, q.r).d < 1.2) && !basins.slice(1).some((r) => inside(p, r) || nearestOn(p, r).d < 4)), gap = good.indexOf(false)
    if (loop.length > 6) {
      let run: P[] = []
      const close = (): void => { if (run.length > 3) lines.push(run); run = [] }
      // Whole, in two halves: a way that ends where it begins is an area to the map.
      if (gap < 0) { const h = loop.length >> 1; lines.push(loop.slice(0, h + 1), [...loop.slice(h), loop[0]]) }
      else { for (let i = 1; i <= loop.length; i++) { const k = (gap + i) % loop.length; if (good[k]) run.push(loop[k]); else close() } close() }
    }
    const onWalk = (p: P): P => loop.reduce((s, q, i) => (good[i] && Math.hypot(q.x - p.x, q.y - p.y) < Math.hypot(s.x - p.x, s.y - p.y) ? q : s), { x: 1e9, y: 1e9 })
    if (loop.length) {
      lines.push([out1(gate, c, -0.6), onWalk(gate)])
      for (const d of doors.slice(0, 6)) { const w = onWalk(d); if (w.x < 1e8 && Math.hypot(w.x - d.x, w.y - d.y) < 38 && free(d, w)) lines.push([d, w]) }
      for (const q of own) { const w = onWalk(midOf(q.r)); if (w.x > 1e8) continue; const e = nearestOn(w, q.r).at; if (free(w, e)) lines.push([w, e]) }
    }
    lines.forEach((l, i) => out.push({ id: `garden-${id}-path-${i}`, kind: 'road', ring: l.map(back), height: { heightM: 0, minHeightM: 0, estimated: true }, style: { ...styles.path } }))

    // ── The lawn ──
    const cut = mix([plot], [...paved, ...grow(lines.map(toC), 0.95, true)], ClipperLib.ClipType.ctDifference)
    // Rounded corners, and no slivers: in and out again.
    const soft = grow(grow(cut, -1.1, false, true), 1.1, false, true), holes = soft.filter((r) => !ClipperLib.Clipper.Orientation(r)).map(fromC), lawns = soft.filter((r) => ClipperLib.Clipper.Orientation(r)).map(fromC)
    lawns.forEach((r, i) => {
      if (Math.abs(ClipperLib.Clipper.Area(toC(r))) / S / S < 9) return
      const within = holes.filter((h) => inside(h[0], r))
      out.push({ id: `garden-${id}-lawn-${i}`, kind: 'green', ring: r.map(back), ...(within.length ? { holes: within.map((h) => h.map(back)) } : {}), height: { heightM: 0, minHeightM: 0, estimated: true }, style: { ...styles.lawn } })
    })
    const onLawn = (p: P): boolean => lawns.some((r) => inside(p, r)) && !holes.some((h) => inside(p, h))

    // ── The fence of the pool, its gate, and the shower inside it ──
    basins.forEach((ring, b) => {
      const line = b === 0 ? deck : fromC(grow([toC(ring)], FENCE_OUT_M)[0] ?? []), pts: P[] = []
      if (line.length < 3) return
      for (let i = 0; i < line.length; i++) { const p = line[i], q = line[(i + 1) % line.length], n = Math.max(1, Math.round(Math.hypot(q.x - p.x, q.y - p.y) / 1.2)); for (let k = 0; k < n; k++) pts.push({ x: p.x + ((q.x - p.x) * k) / n, y: p.y + ((q.y - p.y) * k) / n }) }
      const ok = pts.map((p) => inside(p, home) && !own.some((q) => inside(p, q.r) || nearestOn(p, q.r).d < 0.7) && (b > 0 || Math.hypot(p.x - gate.x, p.y - gate.y) > 1.0) && !basins.some((r, k) => k !== b && (inside(p, r) || nearestOn(p, r).d < FENCE_OUT_M - 0.3)))
      let run: P[] = [], first = ok.indexOf(false), n = 0
      if (first < 0) { out.push(fence([...pts, pts[0]], n++)); return }
      for (let i = 1; i <= pts.length; i++) { const k = (first + i) % pts.length; if (ok[k]) run.push(pts[k]); else { if (run.length > 2) out.push(fence(run, n++)); run = [] } }
      function fence(r: P[], k: number): OsmFeature { return { id: `garden-${id}-fence-${b}-${k}`, kind: 'barrier', ring: r.map(back), height: { heightM: 0, minHeightM: 0, estimated: true }, style: { ...styles.fence, barrierHeightM: 1.25 } } }
      first = 0
    })
    const beside = { x: gate.x + (c.x - gate.x) * 0.14 + (gate.y - c.y) * 0.16, y: gate.y + (c.y - gate.y) * 0.14 + (c.x - gate.x) * 0.16 }
    if (!basins.some((r) => inside(beside, r) || nearestOn(beside, r).d < 1.2)) out.push({ id: `garden-${id}-shower`, kind: 'furniture', point: back(beside), height: { heightM: 0, minHeightM: 0, estimated: true }, style: { ...styles.shower } })

    // ── Trees on the lawn, a hedge here and there along it ──
    const e = boxOf(home), room: P[] = []
    for (let a = 2.5, i = 0; a < e.lengthM; a += 5.2, i++) for (let b = 2.5; b < e.widthM; b += 5.2, i++) {
      const ja = (variate(`${id}#${i}`, 831) - 0.5) * 3.4, jb = (variate(`${id}#${i}`, 832) - 0.5) * 3.4, p = { x: e.o.x + e.ux * (a + ja) - e.uy * (b + jb), y: e.o.y + e.uy * (a + ja) + e.ux * (b + jb) }
      if (variate(`${id}#${i}`, 833) > 0.5 || !onLawn(p) || [0, 1.57, 3.14, 4.71].some((w) => !onLawn({ x: p.x + Math.cos(w) * 1.3, y: p.y + Math.sin(w) * 1.3 })) || walls.some((w) => near(w, p, 5) && nearestOn(p, w.r).d < 4.6) || [...trees, ...room].some((t) => Math.hypot(t.x - p.x, t.y - p.y) < 5)) continue
      room.push(p)
      out.push({ id: `garden-${id}-tree-${i}`, kind: 'tree', point: back(p), height: { heightM: 4.5 + 4 * variate(`${id}#${i}`, 834), minHeightM: 0, estimated: true }, style: { ...styles.tree } })
    }
    lawns.forEach((r, i) => {
      const n = outwards(ccw(r.slice()))
      for (let k = 0; k < r.length; k++) {
        const p = r[k], q = r[(k + 1) % r.length], l = Math.hypot(q.x - p.x, q.y - p.y)
        if (l < 5 || variate(`${id}#${i}:${k}`, 835) > 0.42) continue
        const a = { x: p.x + ((q.x - p.x) * 0.8) / l - n[k].x * 0.05 - ((q.y - p.y) / l) * 0.55, y: p.y + ((q.y - p.y) * 0.8) / l - n[k].y * 0.05 + ((q.x - p.x) / l) * 0.55 }, z = { x: a.x + ((q.x - p.x) / l) * (l - 1.6), y: a.y + ((q.y - p.y) / l) * (l - 1.6) }
        if (!onLawn(a) || !onLawn(z) || !onLawn({ x: (a.x + z.x) / 2, y: (a.y + z.y) / 2 })) continue
        out.push({ id: `garden-${id}-hedge-${i}-${k}`, kind: 'barrier', ring: [back(a), back(z)], height: { heightM: 0, minHeightM: 0, estimated: true }, style: { ...styles.hedge, barrierHeightM: 0.8 + 0.4 * variate(`${id}#${k}`, 836) } })
      }
    })
  }
  return out
}
