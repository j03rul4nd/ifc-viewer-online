// ─── model-way-ends ───────────────────────────────────────────────────────────
// THE MAPPED ROAD ENDS WHERE THE MODEL'S BEGINS.
//
// A file of a road, a bridge or a tunnel holds a stretch of it; the way in the
// map runs on for kilometres. Taken whole or left whole, both are wrong: gone, the
// model stands alone in a field with nothing arriving at it; left, there are two
// roads one over the other, and the mapped one rides over the model's cutting on a
// bank of its own. So the way is cut at the model's outline and what is outside it
// stays, pushed a hand into the model so that no ground shows at the joint.
//
// Each way is compared with what the model has at its own level: a street with the
// model's floor and cutting, a bridge with its deck too, a tunnel with what lies under
// the ground. So a street goes on under a modelled viaduct.
//
// PURE: ways and outlines in, ways out.

import type { OsmFeature, LatLonPoint } from './osm-features'

export interface P2 { x: number; y: number }
/** Where one model is, in the plane the features are projected to. */
export interface ModelReach {
  /** Its floor and its cuttings: where it is the ground itself. */
  floor: ReadonlyArray<ReadonlyArray<P2>>
  /** What stands over the ground: decks and roofs, which a street may pass under. */
  above: ReadonlyArray<ReadonlyArray<P2>>
  /** What lies under the ground. */
  below: ReadonlyArray<ReadonlyArray<P2>>
}

/** The way goes this far into the model, metres. */
export const LAP_M = 0.4
/** A remnant shorter than this is the edge of the model, not a road. */
export const LEAST_M = 4
/** So long inside a model, and out at both ends: it crosses it. */
export const CROSSING_M = 25
/** What is kept of a tunnel at its other mouth, metres. */
export const FAR_MOUTH_M = 400

/** Lengths along a line at which it goes in or out of any of the outlines, and whether it is in at its start. */
function inside(line: ReadonlyArray<P2>, at: ReadonlyArray<number>, rings: ReadonlyArray<ReadonlyArray<P2>>): Array<[number, number]> {
  const runs: Array<[number, number]> = []
  const total = at[at.length - 1]
  for (const r of rings) {
    let bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity
    for (const p of r) { bx0 = Math.min(bx0, p.x); by0 = Math.min(by0, p.y); bx1 = Math.max(bx1, p.x); by1 = Math.max(by1, p.y) }
    const cuts: number[] = []
    let near = false
    for (let i = 0; i + 1 < line.length; i++) {
      const a = line[i], b = line[i + 1]
      if (Math.max(a.x, b.x) < bx0 || Math.min(a.x, b.x) > bx1 || Math.max(a.y, b.y) < by0 || Math.min(a.y, b.y) > by1) continue
      near = true
      const dx = b.x - a.x, dy = b.y - a.y
      for (let j = 0, k = r.length - 1; j < r.length; k = j++) {
        const c = r[k], ex = r[j].x - c.x, ey = r[j].y - c.y, den = dx * ey - dy * ex
        if (den === 0) continue
        const t = ((c.x - a.x) * ey - (c.y - a.y) * ex) / den, u = ((c.x - a.x) * dy - (c.y - a.y) * dx) / den
        if (t >= 0 && t < 1 && u >= 0 && u < 1) cuts.push(at[i] + (at[i + 1] - at[i]) * t)
      }
    }
    if (!near) continue
    cuts.sort((p, q) => p - q)
    const ends = [0, ...cuts, total]
    for (let i = 0; i + 1 < ends.length; i++) {
      if (ends[i + 1] - ends[i] <= 0) continue
      if (holds(r, pointAt(line, at, (ends[i] + ends[i + 1]) / 2))) runs.push([ends[i], ends[i + 1]])
    }
  }
  runs.sort((p, q) => p[0] - q[0])
  const out: Array<[number, number]> = []
  for (const r of runs) { const l = out[out.length - 1]; if (l && r[0] <= l[1] + total * 1e-9) l[1] = Math.max(l[1], r[1]); else out.push([...r]) }
  return out
}

function holds(r: ReadonlyArray<P2>, p: P2): boolean {
  let hit = false
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const a = r[i], b = r[j]
    if ((a.y > p.y) !== (b.y > p.y) && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) hit = !hit
  }
  return hit
}

function pointAt(line: ReadonlyArray<P2>, at: ReadonlyArray<number>, s: number): P2 {
  let i = 0
  while (i + 2 < at.length && at[i + 1] <= s) i++
  const t = (s - at[i]) / (at[i + 1] - at[i] || 1)
  return { x: line[i].x + (line[i + 1].x - line[i].x) * t, y: line[i].y + (line[i + 1].y - line[i].y) * t }
}

/** Is this a line of the network, and not an area of paving? */
function isLine(f: OsmFeature): boolean {
  if ((f.kind !== 'road' && f.kind !== 'rail') || !f.ring || f.ring.length < 2 || f.point) return false
  const a = f.ring[0], b = f.ring[f.ring.length - 1]
  return a.lat !== b.lat || a.lon !== b.lon
}

/**
 * Every way that runs into a model, cut at its outline. `mToN`: metres to the units of `project`.
 * A way wholly inside is left as it is, for the suppressor to take and to say so.
 */
export function endWaysAtModels(
  all: ReadonlyArray<OsmFeature>, models: ReadonlyArray<ModelReach>,
  project: (p: LatLonPoint) => P2, mToN: number, keep: ReadonlySet<string> = new Set(),
): OsmFeature[] {
  const rings = (k: keyof ModelReach): Array<ReadonlyArray<P2>> => models.flatMap((m) => m[k]).filter((r) => r.length > 2)
  const floor = rings('floor'), above = rings('above'), below = rings('below')
  if (floor.length + above.length + below.length === 0) return all as OsmFeature[]
  const out: OsmFeature[] = []
  for (const f of all) {
    if (!isLine(f) || keep.has(f.id)) { out.push(f); continue }
    const layer = f.vertical?.layer ?? 0, under = f.vertical?.structure === 'tunnel' || layer < 0, over = f.vertical?.structure === 'bridge' || layer > 0
    // Metres from its first point: seven digits of a longitude leave no room for a cross product.
    const o = project(f.ring![0]), line = f.ring!.map((p) => { const q = project(p); return { x: (q.x - o.x) / mToN, y: (q.y - o.y) / mToN } })
    const local = (r: ReadonlyArray<P2>): P2[] => r.map((q) => ({ x: (q.x - o.x) / mToN, y: (q.y - o.y) / mToN }))
    const at = [0]
    for (let i = 1; i < line.length; i++) at.push(at[i - 1] + Math.hypot(line[i].x - line[i - 1].x, line[i].y - line[i - 1].y))
    const total = at[at.length - 1]
    // Down there the model is its whole length, the open mouth of it included.
    const runs = inside(line, at, (under ? [...below, ...floor] : over ? [...above, ...floor] : floor).map(local))
    // A bore that only runs over or under a part of the model, the way out to it for one, is a bore of its own.
    if (under && runs.every(([a, b]) => a > LEAST_M && b < total - LEAST_M && b - a < CROSSING_M)) { out.push(f); continue }
    if (runs.length === 0) { out.push(f); continue }
    const left: Array<[number, number]> = []
    let s = 0
    for (const [a, b] of [...runs, [total, total] as [number, number]]) { if (a - s >= LEAST_M) left.push([s === 0 ? 0 : s - LAP_M, a === total ? total : a + LAP_M]); s = Math.max(s, b) }
    if (left.length === 0) { out.push(f); continue }
    // The rest of a tunnel that the model has the first stretch of. Its new end lies deep in the hill, and a loose
    // end there would be taken for the edge of the map, where the road comes up to the ground: so only the stretch
    // by its other mouth is kept, short enough that no road could climb from it to the top.
    if (under && f.kind === 'road') left.forEach((l) => {
      if (l[0] === 0 && l[1] < total) l[1] = Math.min(l[1], FAR_MOUTH_M)
      else if (l[1] === total && l[0] > 0) l[0] = Math.max(l[0], total - FAR_MOUTH_M)
    })
    left.forEach(([a, b], n) => {
      const ring: LatLonPoint[] = []
      const add = (q: number): void => {
        let i = 0
        while (i + 2 < at.length && at[i + 1] <= q) i++
        const t = (q - at[i]) / (at[i + 1] - at[i] || 1), p = f.ring![i], r = f.ring![i + 1]
        ring.push({ lat: p.lat + (r.lat - p.lat) * t, lon: p.lon + (r.lon - p.lon) * t })
      }
      if (a > 0) add(a); else ring.push(f.ring![0])
      for (let i = 1; i + 1 < at.length; i++) if (at[i] > a + 0.05 && at[i] < b - 0.05) ring.push(f.ring![i])
      if (b < total) add(b); else ring.push(f.ring![f.ring!.length - 1])
      out.push({ ...f, id: n === 0 ? f.id : `${f.id}~${n}`, ring })
    })
  }
  return out
}
