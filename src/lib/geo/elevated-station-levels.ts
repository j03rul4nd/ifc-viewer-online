// ─── elevated-station-levels ──────────────────────────────────────────────────
// A TRAIN STOPS ON THE LEVEL, AND A HALL FITS UNDER IT.
//
// The solver gives a raised track the height its crossings ask for, which rises
// and falls from one street to the next. A platform cannot: along a station the
// track is level. Where a hall hangs under the tracks (a station two or more
// `layer` steps up, or one with an outline over a street) it is also high enough
// for street, hall and deck. What is moved
// comes down on both sides at a grade trains climb, across every way joined on. Two
// tracks of one platform take the lower one's height: what clears the street for
// one clears it for the other.
//
// PURE over the solved profiles; changes them in place.

import type { OsmFeature } from './osm-features'
import type { SolvedProfile } from './vertical-network'
import { stationGroups, inRing, STREET_CLEAR_M, TRACK_DECK_M, RAIL_TOP_M, type V } from './station-form'
import type { LatLonPoint } from './osm-features'

/** Steepest a line leaves a station we levelled. */
const GRADE = 0.034
/** Street, slab, a hall with its ducts, and the deck of the track. */
const OVER_HALL_M = STREET_CLEAR_M + 0.5 + 3.9 + TRACK_DECK_M - RAIL_TOP_M
/** From one storey of tracks to the next: train, wire or rail, deck, platform. */
const STOREY_M = 6.4

export function levelRaisedStations(
  features: ReadonlyArray<OsmFeature>, profiles: Map<string, SolvedProfile>,
  /** Map to local metres, and a profile's own points to the same. */
  toLocal: (p: LatLonPoint) => V, fromMap: (p: V) => V,
): number {
  const groups = stationGroups(features, toLocal)
  if (!groups.length) return 0
  const rails = features.filter((f) => f.kind === 'rail' && f.style.railKind !== 'platform' && profiles.has(f.id) && f.vertical?.structure !== 'tunnel')
  const points = new Map<string, V[]>()
  const nodes = new Map<string, Array<[string, number]>>()
  const key = (p: V): string => `${Math.round(p.x * 20)}:${Math.round(p.y * 20)}`
  for (const f of rails) {
    const pts = profiles.get(f.id)!.points.map(fromMap)
    points.set(f.id, pts)
    pts.forEach((p, i) => { const k = key(p), had = nodes.get(k); if (had) had.push([f.id, i]); else nodes.set(k, [[f.id, i]]) })
  }
  let levelled = 0
  for (const g of groups) {
    const ring = g.building?.ring?.map(toLocal) ?? null, slabs = g.platforms.map((f) => f.ring!.map(toLocal))
    const reach = (p: V): boolean => (ring ? inRing(p, ring) : slabs.some((s) => {
      let d = Infinity
      for (let i = 0; i < s.length; i++) {
        const a = s[(i + s.length - 1) % s.length], b = s[i], dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy
        const t = l2 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2)) : 0
        d = Math.min(d, Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t))
      }
      return d < 7
    }))
    // By storey, as mapped: `layer` is an order, and it is all there is.
    const byLayer = new Map<number, Array<{ id: string; at: number[] }>>()
    let ground = -Infinity
    for (const f of g.tracks) {
      const pts = points.get(f.id), prof = profiles.get(f.id)
      if (!pts || !prof) continue
      // The ends stand a little outside, so the slab's last metres are level too.
      const at = pts.flatMap((p, i) => (reach(p) ? [i] : []))
      if (!at.length) {
        // A long straight has no point of its own inside: the two either side.
        const m = pts.findIndex((p, i) => i > 0 && [0.25, 0.5, 0.75].some((t) => reach({ x: pts[i - 1].x + (p.x - pts[i - 1].x) * t, y: pts[i - 1].y + (p.y - pts[i - 1].y) * t })))
        if (m > 0) at.push(m - 1, m)
      }
      if (!at.length) continue
      for (const i of at) ground = Math.max(ground, prof.groundM[i])
      const l = f.vertical?.layer ?? 0, had = byLayer.get(l)
      if (had) had.push({ id: f.id, at }); else byLayer.set(l, [{ id: f.id, at }])
    }
    const layers = [...byLayer.keys()].sort((a, b) => a - b)
    let under = -Infinity
    const hall = !!g.building || layers[0] >= 2
    for (const [k, l] of layers.entries()) {
      const runs = byLayer.get(l)!
      // The lowest of its tracks, each near its own top: where one of two side by side
      // passes over the street, there is room for both, and they serve one platform.
      let level = Math.min(...runs.filter((r) => r.at.length > 2 || runs.length === 1).concat(runs.every((r) => r.at.length <= 2) ? runs : []).map((r) => {
        const z = r.at.map((i) => profiles.get(r.id)!.elevationM[i]).sort((a, b) => a - b)
        return z[Math.floor(z.length * 0.7)]
      }))
      if (k === 0 && hall && level - ground > STREET_CLEAR_M) level = Math.max(level, ground + OVER_HALL_M)
      if (k > 0) level = Math.max(level, under + STOREY_M)
      under = level
      // Flat along the platform, then down on both sides through whatever is joined on.
      const best = new Map<string, number>(), queue: Array<[string, number, number]> = []
      const push = (id: string, i: number, away: number): void => {
        const kk = `${id}#${i}`
        if ((best.get(kk) ?? Infinity) <= away + 1e-6) return
        best.set(kk, away); queue.push([id, i, away])
      }
      for (const r of runs) for (const i of r.at) push(r.id, i, 0)
      while (queue.length) {
        let m = 0
        for (let q = 1; q < queue.length; q++) if (queue[q][2] < queue[m][2]) m = q
        const [[id, i, away]] = queue.splice(m, 1)
        if (best.get(`${id}#${i}`)! < away - 1e-6) continue
        const p = profiles.get(id)!, slope = GRADE * Math.max(0, away - 8), was = p.elevationM[i]
        // Back at its own height: nothing beyond needs to move.
        const z = Math.min(level + slope, Math.max(level - slope, was))
        if (away > 8 && Math.abs(z - was) < 0.02) continue
        p.elevationM[i] = z
        if (p.phase[i] === 'surface') p.phase[i] = 'ramp'
        for (const j of [i - 1, i + 1]) if (j >= 0 && j < p.points.length) push(id, j, away + Math.abs(p.stationM[j] - p.stationM[i]))
        for (const [o, j] of nodes.get(key(points.get(id)![i])) ?? []) if (o !== id) push(o, j, away)
      }
      levelled++
    }
  }
  return levelled
}
