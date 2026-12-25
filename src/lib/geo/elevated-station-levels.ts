// ─── elevated-station-levels ──────────────────────────────────────────────────
// A TRAIN STOPS ON THE LEVEL, AND A HALL FITS UNDER IT.
//
// The solver gives a raised track the height its crossings ask for, which rises
// and falls from one street to the next. A platform cannot: along a station the
// track is level. Where a hall hangs under the tracks (a station two or more
// `layer` steps up, or a mapped one well over the street) that level is what
// street, hall and deck add up to: the footbridges that made the solver climb
// over them are the ones that walk into that hall. Any road or track that passes
// under the line near the station still keeps its headroom, and the line comes
// back to its own height at a grade trains climb, across every way joined on.
//
// PURE over the solved profiles; changes them in place.

import type { OsmFeature } from './osm-features'
import { sampleProfile, type SolvedProfile } from './vertical-network'
import type { Steps } from './steps'
import { stationGroups, inRing, STREET_CLEAR_M, TRACK_DECK_M, RAIL_TOP_M, type V } from './station-form'
import { bankedStations } from './station-platforms'
import type { LatLonPoint } from './osm-features'

/** Steepest a line leaves a station we levelled. */
const GRADE = 0.034
/** Street, slab, a hall with its ducts, and the deck of the track. */
const OVER_HALL_M = STREET_CLEAR_M + 0.5 + 3.9 + TRACK_DECK_M - RAIL_TOP_M
/** Beyond this along the rails a line is back at its own height: twenty metres of difference. */
const REACH_M = 600
/** A road or a track under the line: its headroom and the deck over it. */
const PASS_M = 6.2
/** Rail over a street it crosses, as the solver leaves it. */
const STREET_PASS_M = 6.1
/** From one storey of tracks to the next: train, wire or rail, deck, platform. */
const STOREY_M = 6.4

export function* levelRaisedStations(
  features: ReadonlyArray<OsmFeature>, profiles: Map<string, SolvedProfile>,
  /** Map to local metres, and a profile's own points to the same. */
  toLocal: (p: LatLonPoint) => V, fromMap: (p: V) => V,
): Steps<number> {
  // The lower ones first: what passes over them has to know how high they are.
  const groups = [...bankedStations(features, toLocal), ...stationGroups(features, toLocal)]
  if (!groups.length) return 0
  yield
  const rails = features.filter((f) => f.kind === 'rail' && f.style.railKind !== 'platform' && profiles.has(f.id) && f.vertical?.structure !== 'tunnel')
  const rail = new Map(rails.map((f) => [f.id, f]))
  const points = new Map<string, V[]>()
  const nodes = new Map<string, Array<[string, number]>>()
  const key = (p: V): string => `${Math.round(p.x * 20)}:${Math.round(p.y * 20)}`
  for (const f of rails) {
    const pts = profiles.get(f.id)!.points.map(fromMap)
    points.set(f.id, pts)
    pts.forEach((p, i) => { const k = key(p), had = nodes.get(k); if (had) had.push([f.id, i]); else nodes.set(k, [[f.id, i]]) })
  }
  // What passes under a raised line on a bridge of its own: roads and tracks, not footbridges.
  const CELL = 14, cells = new Map<string, Array<{ id: string; i: number; layer: number; at: V }>>()
  for (const f of features) {
    const p = profiles.get(f.id)
    if (!p || (f.vertical?.structure !== 'bridge' && !f.vertical?.embanked) || p.functional === 'pedestrian') continue
    ;(points.get(f.id) ?? p.points.map(fromMap)).forEach((at, i) => { const c = `${Math.floor(at.x / CELL)}:${Math.floor(at.y / CELL)}`, had = cells.get(c), o = { id: f.id, i, layer: f.vertical!.layer, at }; if (had) had.push(o); else cells.set(c, [o]) })
  }
  const lower = { near: (q: V) => {
    const out: Array<{ id: string; i: number; layer: number; at: V }> = [], cx = Math.floor(q.x / CELL), cy = Math.floor(q.y / CELL)
    for (let x = cx - 1; x <= cx + 1; x++) for (let y = cy - 1; y <= cy + 1; y++) for (const o of cells.get(`${x}:${y}`) ?? []) if (Math.hypot(o.at.x - q.x, o.at.y - q.y) < 9) out.push(o)
    return out
  } }
  let levelled = 0
  for (const g of groups) {
    yield
    const ring = g.building?.ring?.map(toLocal) ?? null, slabs = g.platforms.map((f) => (f.style.clearRing ?? f.ring!).map(toLocal))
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
      const l = g.banked ? 0 : f.vertical?.layer ?? 0, had = byLayer.get(l)
      if (had) had.push({ id: f.id, at }); else byLayer.set(l, [{ id: f.id, at }])
    }
    const layers = [...byLayer.keys()].sort((a, b) => a - b)
    let under = -Infinity
    for (const [k, l] of layers.entries()) {
      const mine = new Set(g.tracks.map((f) => f.id))
      const runs = byLayer.get(l)!, many = runs.filter((r) => r.at.length > 2)
      // The lowest of its tracks, each near its own top: where one of two side by side
      // passes over the street, there is room for both, and they serve one platform.
      const now = Math.min(...(many.length ? many : runs).map((r) => {
        const z = r.at.map((i) => profiles.get(r.id)!.elevationM[i]).sort((a, b) => a - b)
        return z[Math.floor(z.length * 0.7)]
      }))
      const hall = !g.banked && (layers[0] >= 2 || (!!g.building && now - ground > 8))
      let level = k > 0 ? Math.max(under + STOREY_M, hall ? 0 : now) : hall ? ground + OVER_HALL_M : now

      // How far along the rails every point near the station is.
      const away = new Map<string, number>(), queue: Array<[string, number, number]> = []
      const push = (id: string, i: number, d: number): void => {
        const at = `${id}#${i}`
        if (d > REACH_M || (away.get(at) ?? Infinity) <= d + 1e-6) return
        away.set(at, d)
        let k = queue.push([id, i, d]) - 1
        for (let up = (k - 1) >> 1; k > 0 && queue[up][2] > d; k = up, up = (k - 1) >> 1) [queue[k], queue[up]] = [queue[up], queue[k]]
      }
      // The nearest first, off a heap: a station throat has thousands of points.
      const nearest = (): [string, number, number] => {
        const top = queue[0], last = queue.pop()!
        if (queue.length) {
          queue[0] = last
          for (let k = 0, c = 1; c < queue.length; k = c, c = 2 * k + 1) {
            if (c + 1 < queue.length && queue[c + 1][2] < queue[c][2]) c++
            if (queue[c][2] >= queue[k][2]) break
            ;[queue[k], queue[c]] = [queue[c], queue[k]]
          }
        }
        return top
      }
      for (const r of runs) for (const i of r.at) push(r.id, i, 0)
      while (queue.length) {
        const [id, i, d] = nearest(), p = profiles.get(id)!
        if (away.get(`${id}#${i}`)! < d - 1e-6) continue
        for (const j of [i - 1, i + 1]) if (j >= 0 && j < p.points.length) push(id, j, d + Math.abs(p.stationM[j] - p.stationM[i]))
        for (const [o, j] of nodes.get(key(points.get(id)![i])) ?? []) if (o !== id) push(o, j, d)
      }
      const slope = (d: number): number => GRADE * Math.max(0, d - 8)
      for (const [at, d] of away) {
        const cut = at.lastIndexOf('#'), id = at.slice(0, cut), q = points.get(id)![Number(at.slice(cut + 1))]
        // Its own bridge just past the platforms: the street under it keeps its headroom.
        const own = rail.get(id)!.vertical!, was = profiles.get(id)!, n = Number(at.slice(cut + 1))
        if (own.structure === 'bridge' && !own.embanked) level = Math.max(level, Math.min(was.elevationM[n], was.groundM[n] + STREET_PASS_M) - slope(d))
        for (const o of lower.near(q)) {
          // Where the line itself goes on under another `layer`, it is not in its own way.
          if (o.id !== id && !mine.has(o.id) && o.layer < l && Math.abs((away.get(`${o.id}#${o.i}`) ?? Infinity) - d) > 40) level = Math.max(level, profiles.get(o.id)!.elevationM[o.i] + PASS_M - slope(d))
        }
      }
      // On an embankment it need not be as high as the highest of its bridges: what passes
      // over the platforms was put there over the line as it was.
      if (g.banked) {
        let least = -Infinity, room = Infinity
        for (const [at, d] of away) {
          const cut = at.lastIndexOf('#'), id = at.slice(0, cut), n = Number(at.slice(cut + 1)), own = rail.get(id)!.vertical!, p = profiles.get(id)!
          if (own.structure === 'bridge' && !own.embanked) least = Math.max(least, Math.min(p.elevationM[n], p.groundM[n] + STREET_PASS_M) - slope(d))
          if (d > 0) continue
          for (const o of lower.near(points.get(id)![n])) if (!mine.has(o.id) && o.layer > (own.layer ?? 0) && !away.has(`${o.id}#${o.i}`)) room = Math.min(room, profiles.get(o.id)!.elevationM[o.i] - PASS_M)
        }
        level = Math.max(least, Math.min(level, room), 0)
      }
      under = level
      for (const [at, d] of away) {
        const cut = at.lastIndexOf('#'), p = profiles.get(at.slice(0, cut))!, i = Number(at.slice(cut + 1)), was = p.elevationM[i]
        p.elevationM[i] = Math.min(level + slope(d), Math.max(level - slope(d), was))
        if (p.phase[i] === 'surface' && p.elevationM[i] - p.groundM[i] > 0.05) p.phase[i] = 'ramp'
      }
      levelled++
    }
  }
  return levelled
}

/** How far over the ground a platform's own tracks run beside it; one that only passes over it does not count. */
export function platformRiseM(ids: ReadonlyArray<string> | undefined, ring: ReadonlyArray<V>, profiles: ReadonlyMap<string, SolvedProfile> | null | undefined): number | null {
  const rises: number[] = []
  for (const id of ids ?? []) {
    const p = profiles?.get(id)
    if (!p) continue
    const s = sampleProfile(p)
    for (const q of ring) { const at = s.sample(q.x, q.y); rises.push(at.elevationM - at.groundM) }
  }
  return rises.length ? Math.max(0, rises.sort((a, b) => a - b)[rises.length >> 1]) : null
}

/**
 * How much room a track has under the lowest deck over it, metres over its bed, or
 * true under the sky. The wires were drawn at one height through every bridge.
 */
export function roomUnderDecks(features: ReadonlyArray<OsmFeature>, profiles: ReadonlyMap<string, SolvedProfile>, mToN: number): (id: string, x: number, y: number) => number | true {
  const cell = 40 * mToN, cells = new Map<string, Array<{ id: string; h: number; i: number; p: SolvedProfile }>>()
  for (const f of features) {
    const p = f.vertical?.structure === 'bridge' ? profiles.get(f.id) : undefined
    if (!p || f.style.railKind === 'platform') continue
    const h = (f.kind === 'rail' ? 2.6 : (f.widthM ?? 4) / 2 + 0.6) * mToN
    for (let i = 1; i < p.points.length; i++) {
      const a = p.points[i - 1], b = p.points[i], seen = { id: f.id, h, i, p }
      for (let gx = Math.floor((Math.min(a.x, b.x) - h) / cell); gx <= Math.floor((Math.max(a.x, b.x) + h) / cell); gx++) {
        for (let gy = Math.floor((Math.min(a.y, b.y) - h) / cell); gy <= Math.floor((Math.max(a.y, b.y) + h) / cell); gy++) { const k = `${gx}:${gy}`, had = cells.get(k); if (had) had.push(seen); else cells.set(k, [seen]) }
      }
    }
  }
  const samplers = new Map<string, ReturnType<typeof sampleProfile>>()
  return (id, x, y) => {
    let low = Infinity, own: number | null = null
    for (const d of cells.get(`${Math.floor(x / cell)}:${Math.floor(y / cell)}`) ?? []) {
      if (d.id === id) continue
      const a = d.p.points[d.i - 1], b = d.p.points[d.i], dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy
      const t = l2 ? Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / l2)) : 0
      if (Math.hypot(x - a.x - dx * t, y - a.y - dy * t) > d.h) continue
      if (own === null) {
        const p = profiles.get(id)
        if (!p) return true
        let s = samplers.get(id)
        if (!s) samplers.set(id, s = sampleProfile(p))
        own = s.sample(x, y).elevationM
      }
      const z = d.p.elevationM[d.i - 1] + (d.p.elevationM[d.i] - d.p.elevationM[d.i - 1]) * t - own
      // Beside it or a step up is the next track of the same line, not a bridge over it.
      if (z > 3) low = Math.min(low, z - 1.3)
    }
    return low === Infinity ? true : low
  }
}
