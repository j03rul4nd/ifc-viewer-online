// ─── bridge-viaduct ───────────────────────────────────────────────────────────
// What a viaduct is built of, under the deck the road layer lays (deckBay):
// its beams, the piers with their heads and bearings, the abutments with their
// wings, the joints across the road.
//
// Drawn for a whole deck at a time (bridge-decks), so a beam runs through from
// pier to pier whatever the map did to the way over it. ESTIMATED, like the plan
// it follows; the mesh it goes into says so.

import * as THREE from 'three'
import type { P2 } from './earthworks'
import { SLAB_M, type RGB, type StructureSink } from './road-structures'
import { deckAt, type Deck, type DeckRun } from './bridge-decks'
import { chamfered, face, pointed, shaft, sweep, type P3, type TrackPoint } from './bridge-sweep'
import type { Steps } from './steps'

export const CONCRETE: RGB = [0.66, 0.65, 0.62]
export const PALE: RGB = [0.76, 0.75, 0.72]
export const PAINTED: RGB = [0.44, 0.49, 0.50]
const RUBBER: RGB = [0.16, 0.16, 0.17]
const JOINT: RGB = [0.11, 0.11, 0.115]

/** Over the ground a wall goes down into, metres. */
const FOOT_M = 0.6
const SHELF_M = 0.9

interface Way { at(s: number): TrackPoint & { half: number; ground: number } }

/** Stations where the line, its level or its width bends: the rest are on a straight. */
function bends(way: Way, stops: ReadonlyArray<number>): number[] {
  const out = [stops[0]]
  for (let i = 1, from = 0; i < stops.length; i++) {
    if (i === stops.length - 1) { out.push(stops[i]); break }
    const a = way.at(stops[from]), b = way.at(stops[i + 1])
    let off = 0
    for (let k = from + 1; k <= i; k++) {
      const p = way.at(stops[k]), t = (stops[k] - stops[from]) / (stops[i + 1] - stops[from])
      off = Math.max(off, Math.hypot(p.x - a.x - (b.x - a.x) * t, p.y - a.y - (b.y - a.y) * t), Math.abs(p.z - a.z - (b.z - a.z) * t), Math.abs(p.half - a.half - (b.half - a.half) * t))
    }
    if (off > 0.05 || stops[i + 1] - stops[from] > 30) { out.push(stops[i]); from = i }
  }
  return out
}

/** The beams of one stretch, as sections across it. Heights from the road down. */
function beams(sink: StructureSink, d: Deck, way: Way, from: number, to: number, depthM: number): void {
  if (to - from < 0.3) return
  const pts = bends(way, [from, ...d.points.map((p) => p.s).filter((s) => s > from + 0.4 && s < to - 0.4), to]).map(way.at)
  const c = d.metal ? PAINTED : CONCRETE, S = -SLAB_M + 0.02, D = -Math.max(depthM, SLAB_M + 0.12)
  if (d.kind === 'box' || d.kind === 'light') {
    // Wings, webs that lean in, and the bottom of the box between them.
    const deep = depthM - SLAB_M, top = (h: number): number => (d.kind === 'box' ? Math.max(1.2, h * 0.56) : h * 0.5), bottom = (h: number): number => Math.max(0.35, top(h) - Math.max(0.12, deep * 0.36))
    const root = S - (d.kind === 'box' ? Math.min(0.34, deep * 0.35) : 0.04)
    sweep(sink, pts, (i) => { const h = pts[i].half, t = top(h), b = bottom(h), e = Math.max(t, h - 0.3); return [[-e, S], [-t, root], [-b, D], [b, D], [t, root], [e, S]] }, c, { bare: [5], panels: d.kind === 'box' })
    return
  }
  if (d.kind === 'slab') {
    sweep(sink, pts, (i) => { const h = pts[i].half; return [[-h + 0.5, S], [-h + 0.95, D], [h - 0.95, D], [h - 0.5, S]] }, c, { bare: [3] })
    return
  }
  const half = d.half0 - (d.kind === 'plate' ? 0.55 : 0.75), n = d.kind === 'plate' ? Math.max(2, Math.round((2 * half) / 3.4) + 1) : Math.max(2, Math.round((2 * half) / 2.5) + 1)
  for (let k = 0; k < n; k++) {
    const u = (2 * k) / (n - 1) - 1
    // The outermost keep to the edge where the deck gets wider or narrower.
    const mid = (i: number): number => u * Math.max(0.4, pts[i].half - (d.half0 - half))
    if (d.kind === 'beams') sweep(sink, pts, (i) => { const v = mid(i); return [[v - 0.34, S], [v - 0.2, S - 0.25], [v - 0.2, D + 0.3], [v - 0.32, D + 0.16], [v - 0.32, D], [v + 0.32, D], [v + 0.32, D + 0.16], [v + 0.2, D + 0.3], [v + 0.2, S - 0.25], [v + 0.34, S]] }, c, { bare: k > 0 && k < n - 1 ? [0, 2, 3, 5, 6, 8, 9] : [0, 9] })
    else {
      sweep(sink, pts, (i) => { const v = mid(i); return [[v - 0.06, S], [v - 0.06, D], [v + 0.06, D], [v + 0.06, S]] }, c, { bare: [1, 3], panels: true })
      sweep(sink, pts, (i) => { const v = mid(i); return [[v - 0.26, D + 0.07], [v - 0.26, D], [v + 0.26, D], [v + 0.26, D + 0.07]] }, c)
    }
  }
}

const STONE: RGB = [0.63, 0.585, 0.50]
const STONE_PALE: RGB = [0.74, 0.70, 0.62]

/** Masonry: between two piers a barrel, over it the wall that fills up to the deck. */
function arches(sink: StructureSink, way: Way, r: DeckRun): void {
  const stops = [{ s: r.from, alongM: 0 }, ...r.supports, { s: r.to, alongM: 0 }]
  for (let i = 1; i < stops.length; i++) {
    const a = stops[i - 1].s + stops[i - 1].alongM / 2, b = stops[i].s - stops[i].alongM / 2, L = b - a
    if (L < 1) continue
    const parts = Math.max(8, Math.min(16, Math.round(L / 1.4))), mid = way.at((a + b) / 2), rise = Math.max(0.5, Math.min(L * 0.46, (mid.z - mid.ground) * 0.62 - r.depthM))
    const at = (k: number): { p: ReturnType<Way['at']>; z: number } => {
      const q = -Math.cos((Math.PI * k) / parts), p = way.at(a + (L * (q + 1)) / 2)
      return { p, z: p.z - r.depthM - rise * (1 - Math.sqrt(Math.max(0, 1 - q * q))) }
    }
    for (let k = 1; k <= parts; k++) {
      const c = at(k - 1), d = at(k), pt = (e: typeof c, v: number, z: number): P3 => ({ x: e.p.x + e.p.nx * v, y: e.p.y + e.p.ny * v, z })
      for (const j of [1, -1]) {
        const h = c.p.half - 0.1, g = d.p.half - 0.1
        face(sink, [pt(c, h * j, c.z), pt(d, g * j, d.z), pt(d, g * j, d.p.z - SLAB_M + 0.02), pt(c, h * j, c.p.z - SLAB_M + 0.02)], [c.p.nx * j, c.p.ny * j, 0], STONE, 0.95)
        // The ring of stones round the opening, a hand proud.
        const o = 0.07, up = Math.min(0.5, r.depthM * 0.6)
        face(sink, [pt(c, (h + o) * j, c.z), pt(d, (g + o) * j, d.z), pt(d, (g + o) * j, d.z + up), pt(c, (h + o) * j, c.z + up)], [c.p.nx * j, c.p.ny * j, 0], STONE_PALE)
      }
      const dz = d.z - c.z, l = Math.hypot(d.p.x - c.p.x, d.p.y - c.p.y) || 1e-6, w = Math.hypot(dz, l), f = { x: c.p.ny, y: -c.p.nx }
      const n = [(f.x * dz) / w, (f.y * dz) / w, -l / w] as const
      face(sink, [pt(c, c.p.half - 0.1, c.z), pt(d, d.p.half - 0.1, d.z), pt(d, 0.1 - d.p.half, d.z), pt(c, 0.1 - c.p.half, c.z)], n, STONE, 0.9)
    }
  }
  for (const s of r.supports) {
    const p = way.at(s.s), g = Math.min(p.ground, sink.frame.groundZ(p.x, p.y) / sink.frame.mToN) - FOOT_M, t = s.alongM, w = p.half * 2 - 0.2
    // Up to the deck between two barrels; below the springing a plinth, and pointed ends in water.
    shaft(sink, p, cross(p), chamfered(w, t, 0.02), g, p.z - SLAB_M + 0.02, STONE, { foot: 0.86 })
    shaft(sink, p, cross(p), s.form === 'river' ? pointed(w + t * 1.4, t + 0.5) : chamfered(w + 0.4, t + 0.4, 0.05), g, p.ground + 0.9, STONE_PALE, { top: true })
  }
}

const cross = (p: TrackPoint): P2 => ({ x: p.nx, y: p.ny })

/** A pier with its own plan on the map: that plan, from under the ground up to the deck. */
export function appendMappedPier(sink: StructureSink, ring: ReadonlyArray<P2>, topM: number): void {
  const m = sink.frame.mToN, closed = Math.hypot(ring[0].x - ring[ring.length - 1].x, ring[0].y - ring[ring.length - 1].y) < 0.02, r = closed ? ring.slice(0, -1) : ring
  if (r.length < 3) return
  const low = Math.min(...r.map((p) => sink.frame.groundZ(p.x, p.y) / m)) - 2.5, area = r.reduce((s, a, i) => { const b = r[(i + 1) % r.length]; return s + a.x * b.y - b.x * a.y }, 0), k = area > 0 ? 1 : -1
  if (!(topM - low > 0.5)) return
  r.forEach((a, i) => {
    const b = r[(i + 1) % r.length], l = Math.hypot(b.x - a.x, b.y - a.y)
    if (l > 0.02) sink.wall(a, b, low * m, low * m, topM * m, topM * m, { x: ((b.y - a.y) / l) * k, y: (-(b.x - a.x) / l) * k }, PALE, 0.8)
  })
  for (const [i, j, n] of THREE.ShapeUtils.triangulateShape(r.map((p) => new THREE.Vector2(p.x, p.y)), [])) sink.flat([r[i], r[j], r[n], r[n]], [topM * m, topM * m, topM * m, topM * m], PALE)
}

/** One pier: shafts, the beam on their heads, and the bearings the deck lies on. */
function pier(sink: StructureSink, d: Deck, way: Way, at: DeckRun['supports'][number], depthM: number): void {
  const p = way.at(at.s), lies = p.z - Math.max(depthM, SLAB_M + 0.12), across = cross(p), steel = d.metal && at.form !== 'river'
  const c = steel ? PAINTED : CONCRETE, put = (v: number): P2 => ({ x: p.x + p.nx * v, y: p.y + p.ny * v })
  const footAt = (q: P2): number => Math.min(p.ground, sink.frame.groundZ(q.x, q.y) / sink.frame.mToN) - FOOT_M
  const bearing = 0.16, box = d.kind === 'box' || d.kind === 'light' || d.kind === 'slab', head = lies - bearing
  const under = d.kind === 'box' ? Math.max(0.35, Math.max(1.2, p.half * 0.56) - Math.max(0.12, (depthM - SLAB_M) * 0.36)) : d.kind === 'slab' ? p.half - 1.1 : d.kind === 'light' ? Math.max(0.3, p.half * 0.3) : p.half - 0.75
  const pads = (vs: number[]): void => { for (const v of vs) shaft(sink, put(v), across, chamfered(0.62, 0.62, 0.02), head - 0.02, lies + 0.02, RUBBER) }
  if (at.form === 'river') {
    const foot = footAt(put(0)), low = p.ground + 0.7
    shaft(sink, put(0), across, pointed(at.acrossM + 1.6, at.alongM + 1.5), foot, Math.min(low, head - 1), CONCRETE, { top: true, foot: 0.7 })
    shaft(sink, put(0), across, pointed(at.acrossM + at.alongM * 0.9, at.alongM), foot, head, PALE, { top: true, foot: 0.86 })
    pads([-under * 0.7, under * 0.7])
    return
  }
  if (d.kind === 'light') {
    shaft(sink, put(0), across, chamfered(at.acrossM, at.alongM), footAt(put(0)), head - 0.25, c)
    shaft(sink, put(0), across, chamfered(at.acrossM, at.alongM), head - 0.25, head, c, { head: chamfered(Math.max(at.acrossM, under * 2), at.alongM), top: true })
    pads([0])
    return
  }
  const wide = at.legs.length > 1, reach = wide ? Math.max(...at.legs.map(Math.abs)) + at.acrossM * 0.6 : 0
  // A box lies on its shaft or shafts; everything else, and a frame, wants a beam across.
  if (box && at.form === 'column') {
    const plan = chamfered(at.acrossM, at.alongM), flare = Math.min(2.2, (head - p.ground) * 0.35), to = chamfered(Math.max(at.acrossM, under * 2 - 0.3), at.alongM + 0.25)
    shaft(sink, put(0), across, plan, footAt(put(0)), head - flare, c)
    shaft(sink, put(0), across, plan, head - flare, head, c, { head: to, top: true, foot: 1 })
    pads([-under * 0.62, under * 0.62])
    return
  }
  if (box && at.form === 'twin') {
    for (const v of at.legs) { shaft(sink, put(v), across, chamfered(at.acrossM, at.alongM), footAt(put(v)), head, c, { top: true }) }
    pads(at.legs)
    return
  }
  const span = Math.max(reach, at.form === 'frame' ? 0 : p.half - 0.35), deep = at.form === 'frame' ? Math.max(1.3, Math.min(2.6, span / 5)) : wide ? 1.1 : Math.max(1.1, Math.min(1.9, span / 3.4)), t = at.alongM + 0.35
  const low = head - deep
  for (const v of at.legs) shaft(sink, put(v), across, chamfered(at.acrossM, at.alongM), footAt(put(v)), low + 0.02, c)
  // The beam: thinner towards its tips where it stands on one shaft.
  const tip = at.form === 'frame' ? low : low + deep * 0.45, r = wide ? Math.min(...at.legs.map(Math.abs)) + at.acrossM / 2 : at.acrossM / 2 + 0.2
  const e: Array<[number, number]> = [[-span, head], [-span, tip], [-r, low], [r, low], [span, tip], [span, head]]
  const dir = { x: p.ny, y: -p.nx }, q = (v: number, z: number, k: number): P3 => ({ x: p.x + p.nx * v + dir.x * k, y: p.y + p.ny * v + dir.y * k, z })
  for (const k of [t / 2, -t / 2]) for (let i = 1; i + 1 < e.length; i++) face(sink, [q(...e[0], k), q(...e[i], k), q(...e[i + 1], k), q(...e[i + 1], k)], [dir.x * Math.sign(k), dir.y * Math.sign(k), 0], c)
  e.forEach((a, i) => {
    const b = e[(i + 1) % e.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nv = -(b[1] - a[1]) / l * -1, nz = (b[0] - a[0]) / l * -1
    face(sink, [q(...a, -t / 2), q(...a, t / 2), q(...b, t / 2), q(...b, -t / 2)], [p.nx * nv, p.ny * nv, nz], c)
  })
  const half = d.half0 - (d.kind === 'plate' ? 0.55 : 0.75), n = box ? 2 : d.kind === 'plate' ? Math.max(2, Math.round((2 * half) / 3.4) + 1) : Math.max(2, Math.round((2 * half) / 2.5) + 1), m = box ? under * 0.62 : Math.max(0.4, p.half - (d.half0 - half))
  pads(Array.from({ length: n }, (_, k) => ((2 * k) / (n - 1) - 1) * m))
}

/**
 * Where a deck in the air comes to the ground: `ahead` is +1 if the span lies
 * after `s`. Its wings are the walls of the bank behind it, or of the solid
 * stretch: both start at its corners, in line with the deck.
 */
function abutment(sink: StructureSink, d: Deck, way: Way, s: number, ahead: 1 | -1, depthM: number): void {
  const p = way.at(s), across = cross(p), dir = { x: p.ny * ahead, y: -p.nx * ahead }, half = p.half + 0.05, c = CONCRETE
  const lies = p.z - Math.max(depthM, SLAB_M + 0.12) - 0.16, rim = p.z - SLAB_M + 0.02
  const put = (v: number, k: number): P2 => ({ x: p.x + p.nx * v + dir.x * k, y: p.y + p.ny * v + dir.y * k })
  const g = (q: P2): number => Math.min(p.ground, sink.frame.groundZ(q.x, q.y) / sink.frame.mToN) - FOOT_M
  const foot = Math.min(g(put(half, 0)), g(put(-half, 0)), g(put(0, SHELF_M)))
  if (lies - foot < 0.2) return
  // The wall the beams lie on, its shelf, and the one behind that holds the road back.
  shaft(sink, put(0, SHELF_M / 2), across, chamfered(half * 2, SHELF_M, 0.05), foot, lies, c, { top: true, foot: 0.8 })
  shaft(sink, put(0, -0.35), across, chamfered(half * 2, 0.7, 0.05), foot, rim, c, { top: true, foot: 0.8 })
  const under = d.kind === 'box' ? Math.max(1.2, p.half * 0.56) * 0.6 : p.half * 0.6
  for (const v of [-under, under]) shaft(sink, put(v, SHELF_M * 0.55), across, chamfered(0.6, 0.6, 0.02), lies - 0.02, lies + 0.18, RUBBER)
}

/** The steel of an expansion joint, across the road and a finger over it. */
function joint(sink: StructureSink, way: Way, s: number): void {
  const p = way.at(s), dir = { x: p.ny, y: -p.nx }, h = p.half - 0.32
  for (const k of [-0.09, 0.09]) {
    const q = (v: number, e: number, z: number): P3 => ({ x: p.x + p.nx * v + dir.x * (k + e), y: p.y + p.ny * v + dir.y * (k + e), z: p.z + z })
    face(sink, [q(-h, -0.05, 0.035), q(h, -0.05, 0.035), q(h, 0.05, 0.035), q(-h, 0.05, 0.035)], [0, 0, 1], JOINT)
    for (const e of [-0.05, 0.05]) face(sink, [q(-h, e, -0.02), q(h, e, -0.02), q(h, e, 0.035), q(-h, e, 0.035)], [dir.x * Math.sign(e), dir.y * Math.sign(e), 0], JOINT)
  }
}

/** Road level of a deck at a station, metres of scene z, and what is across it. */
export function deckWay(sink: StructureSink, d: Deck, liftM: number): Way {
  const f = sink.frame, m = f.mToN, made = new Map<number, ReturnType<Way['at']>>()
  return {
    at(s) {
      let p = made.get(s)
      if (!p) {
        const q = deckAt(d.points, s)
        made.set(s, p = { x: q.x, y: q.y, nx: q.nx, ny: q.ny, half: q.half, z: f.roadZ(q.e, q.g, q.x, q.y) / m + liftM, ground: f.z(q.low, q.low) / m })
      }
      return p
    },
  }
}

export function* appendViaduct(sink: StructureSink, d: Deck, liftM: number): Steps<void> {
  const way = deckWay(sink, d, liftM), last = d.runs.length - 1
  for (const [i, r] of d.runs.entries()) {
    if (r.to - r.from < 0.5) continue
    if (r.solid) {
      // On the ground: its two sides go down into it, and an end nothing takes over is closed.
      const stops = [r.from, ...d.points.map((p) => p.s).filter((s) => s > r.from + 0.4 && s < r.to - 0.4), r.to].map(way.at)
      const deep = (p: ReturnType<Way['at']>, v: number): number => Math.min(p.z - SLAB_M - 0.02, p.ground, sink.frame.groundZ(p.x + p.nx * v, p.y + p.ny * v) / sink.frame.mToN) - FOOT_M * 0.6
      for (const k of [1, -1] as const) for (let j = 1; j < stops.length; j++) {
        const a = stops[j - 1], b = stops[j], va = (a.half - 0.12) * k, vb = (b.half - 0.12) * k
        const pa = { x: a.x + a.nx * va, y: a.y + a.ny * va }, pb = { x: b.x + b.nx * vb, y: b.y + b.ny * vb }
        face(sink, [{ ...pa, z: deep(a, va) }, { ...pb, z: deep(b, vb) }, { ...pb, z: b.z - SLAB_M + 0.02 }, { ...pa, z: a.z - SLAB_M + 0.02 }],
          [a.nx * k, a.ny * k, 0], CONCRETE, 0.94, Math.max(1, Math.round(Math.hypot(pb.x - pa.x, pb.y - pa.y) / 2.4)))
      }
      for (const [s, k, end] of [[r.from, -1, 0], [r.to, 1, 1]] as const) if (i === (end ? last : 0) && d.ends[end] === 'open') {
        const p = way.at(s), h = p.half - 0.12, q = (v: number, z: number): P3 => ({ x: p.x + p.nx * v, y: p.y + p.ny * v, z })
        face(sink, [q(-h, deep(p, -h)), q(h, deep(p, h)), q(h, p.z - SLAB_M + 0.02), q(-h, p.z - SLAB_M + 0.02)], [p.ny * k, -p.nx * k, 0], CONCRETE)
      }
      continue
    }
    if (d.kind === 'arches') arches(sink, way, r)
    else beams(sink, d, way, r.from, r.to, r.depthM)
    if (d.kind !== 'arches') for (const p of r.supports) pier(sink, d, way, p, r.depthM)
    const paved = d.functional === 'road'
    // Not every pier parts a continuous beam; one of precast beams does at each.
    r.supports.forEach((p, k) => { if (paved && d.kind !== 'arches' && (d.kind === 'beams' || d.kind === 'slab' ? k % 2 === 1 : k % 4 === 2)) joint(sink, way, p.s) })
    for (const [s, k, end, inner] of [[r.from, 1, 0, i > 0], [r.to, -1, 1, i < last]] as const) {
      if (!inner && d.ends[end] === 'deck') continue
      abutment(sink, d, way, s, k, r.depthM)
      if (paved) joint(sink, way, s + k * 0.35)
    }
    yield
  }
}
