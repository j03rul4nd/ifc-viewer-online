// ─── street-bridges ───────────────────────────────────────────────────────────
// A BRIDGE THAT IS A STREET: the carriageways, tracks, pavements and cycle lanes
// that cross the water side by side on ONE deck, from one bank to the other.
//
// The map draws each of them as a way of its own, cut into pieces wherever a tag
// changes, and every piece used to be a deck: at its own height, with its own
// sides, and gaps in between. Here the pieces of one bridge are found, and given
// one plan and one level. Whoever draws streets can then treat the deck as part
// of the street, which is what makes the asphalt, the kerb and the paint run
// over the joint without one.
//
// Only bridges with nothing driven under them. A viaduct over streets is a level
// of its own, and stays with road-structures.
//
// The level: both ends lie on the ground where the street leaves it, and the
// deck rises between them as far as the slope of a street allows. How high a
// deck stands is in no tag, so all of this is an ESTIMATE.
//
// PURE: metres in a local frame.

import ClipperLib, { type Paths } from 'clipper-lib'
import { runToEnd, type Steps } from './steps'
import { bridgeForm, type BridgeEvidence, type BridgeForm } from './bridge-form'
import type { FunctionalType, StructureType } from './vertical'

export interface P2 { x: number; y: number }

export interface BridgeWay {
  id: string
  points: ReadonlyArray<P2>
  halfWidthM: number
  functional: FunctionalType
  structure: StructureType
  layer: number
  form?: BridgeEvidence
}

export interface BridgeOutline { id: string; ring: ReadonlyArray<P2>; layer: number; form?: BridgeEvidence }

/** A cut across the deck: from the right edge to the left one. */
export interface BridgeSlice { s: number; a: P2; b: P2 }

export interface StreetBridge {
  /** Its ways, the longest first. */
  ways: ReadonlyArray<string>
  /** Its mapped outline, if it has one: nobody else draws that. */
  outline?: string
  /** Plan of the deck, built on `slices`. */
  deck: P2[]
  slices: BridgeSlice[]
  lengthM: number
  widthM: number
  form: BridgeForm
  /** Tracks on it: they lie in the asphalt. */
  rails: boolean
  /** How far a point is across the bridge, 0 at one bank and 1 at the other. */
  along(p: P2): number
  /** Level of the carriageway: the ground between the banks, and what the deck rises over it. */
  levelM(p: P2): { groundM: number; riseM: number }
  /** Lowest ground or water under the deck, metres. */
  lowM: number
}

export interface StreetBridges {
  list: ReadonlyArray<StreetBridge>
  byWay: ReadonlyMap<string, StreetBridge>
  /** The bridge whose deck covers a point, or null. */
  at(x: number, y: number): StreetBridge | null
  /** Does a box come near a deck? */
  near(x0: number, y0: number, x1: number, y1: number): boolean
}

export const NO_BRIDGES: StreetBridges = { list: [], byWay: new Map(), at: () => null, near: () => false }

/** Decks nearer than this side by side are one, metres. */
const GAP_M = 2.4
/** Shorter than this it is a culvert, longer it is a crossing of its own kind, metres. */
const MIN_LENGTH_M = 8
const MAX_LENGTH_M = 700
/** What a deck wants over the water or the ground below it, metres. */
const WANTED_M = 5
/** Steepest a deck leaves its bank: a street's own slope. */
const END_GRADE = 0.065
const MIN_RISE_M = 0.25
/** Distance between two cuts across the deck, metres. */
const SLICE_M = 3
/** Kerb-side strip past the outermost carriageway, where nothing else is mapped, metres. */
const EDGE_M = 0.6
const UNIT = 1000

const hyp = Math.hypot
const inRing = (x: number, y: number, r: ReadonlyArray<P2>): boolean => {
  let c = false
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    if ((r[i].y > y) !== (r[j].y > y) && x < ((r[j].x - r[i].x) * (y - r[i].y)) / (r[j].y - r[i].y) + r[i].x) c = !c
  }
  return c
}

/** Points every few metres along a line. */
function samples(line: ReadonlyArray<P2>, step = 5): P2[] {
  const out: P2[] = []
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i], n = Math.max(1, Math.ceil(hyp(b.x - a.x, b.y - a.y) / step))
    for (let k = i === 1 ? 0 : 1; k <= n; k++) out.push({ x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n })
  }
  return out
}

/** Distance from a point to a line, and the direction of the line there. */
function toLine(p: P2, line: ReadonlyArray<P2>): { d: number; dir: P2 } {
  let best = { d: Infinity, dir: { x: 1, y: 0 } }
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i], dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy
    if (l2 === 0) continue
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2))
    const d = hyp(p.x - a.x - dx * t, p.y - a.y - dy * t)
    if (d < best.d) { const l = Math.sqrt(l2); best = { d, dir: { x: dx / l, y: dy / l } } }
  }
  return best
}

const cross = (a: P2, b: P2, c: P2, d: P2): P2 | null => {
  const rx = b.x - a.x, ry = b.y - a.y, sx = d.x - c.x, sy = d.y - c.y, den = rx * sy - ry * sx
  if (Math.abs(den) < 1e-9) return null
  const t = ((c.x - a.x) * sy - (c.y - a.y) * sx) / den, u = ((c.x - a.x) * ry - (c.y - a.y) * rx) / den
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? { x: a.x + rx * t, y: a.y + ry * t } : null
}

const boxOf = (r: ReadonlyArray<P2>, by = 0): [number, number, number, number] => {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (const p of r) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y) }
  return [x0 - by, y0 - by, x1 + by, y1 + by]
}
const meets = (a: readonly number[], b: readonly number[]): boolean => a[0] <= b[2] && b[0] <= a[2] && a[1] <= b[3] && b[1] <= a[3]

const nodeKey = (p: P2): string => `${Math.round(p.x * 2)}:${Math.round(p.y * 2)}`

/** The pieces of each bridge: by its mapped outline, or because they touch. */
function groups(ways: ReadonlyArray<BridgeWay>, outlines: ReadonlyArray<BridgeOutline>): Array<{ ways: BridgeWay[]; outline?: BridgeOutline }> {
  const decks = ways.filter((w) => w.structure === 'bridge')
  const box = new Map(decks.map((w) => [w, boxOf(w.points, w.halfWidthM + GAP_M)]))
  const out: Array<{ ways: BridgeWay[]; outline?: BridgeOutline }> = []
  const left = new Set(decks)
  for (const o of outlines) {
    const ob = boxOf(o.ring)
    const all = [...left].filter((w) => {
      if (!meets(ob, box.get(w)!)) return false
      const pts = samples(w.points)
      return pts.filter((p) => inRing(p.x, p.y, o.ring)).length > pts.length * 0.5
    })
    // Two decks over each other share a plan: the layer says whose outline it is.
    const own = o.form?.layer, on = own !== undefined && all.some((w) => w.layer === own) ? all.filter((w) => w.layer === own) : all
    if (on.length) { on.forEach((w) => left.delete(w)); out.push({ ways: on, outline: o }) }
  }
  const touch = (a: BridgeWay, b: BridgeWay): boolean => {
    if (Math.max(1, a.layer) !== Math.max(1, b.layer) || !meets(box.get(a)!, box.get(b)!)) return false
    const [few, many] = samples(a.points).length < samples(b.points).length ? [a, b] : [b, a]
    const pts = samples(few.points)
    const at = pts.map((p, i) => {
      const n = toLine(p, many.points), q = pts[Math.min(i + 1, pts.length - 1)], o = pts[Math.max(0, i - 1)], l = hyp(q.x - o.x, q.y - o.y) || 1
      return { d: n.d, dot: Math.abs((n.dir.x * (q.x - o.x) + n.dir.y * (q.y - o.y)) / l) }
    })
    const beside = at.filter((n) => n.d < a.halfWidthM + b.halfWidthM + GAP_M && n.dot > 0.94).length
    if (beside > pts.length * 0.5) return true
    // One after the other, in a line.
    const ends = [a.points[0], a.points[a.points.length - 1]].flatMap((p) => [b.points[0], b.points[b.points.length - 1]].filter((q) => hyp(p.x - q.x, p.y - q.y) < 0.6))
    return ends.length > 0 && at[at[0].d < at[at.length - 1].d ? 0 : at.length - 1].dot > 0.9
  }
  // A piece no outline takes may still lie beside one that has one.
  for (let more = true; more;) {
    more = false
    for (const w of [...left]) for (const g of out) {
      if (!left.has(w) || !g.ways.some((o) => touch(o, w))) continue
      g.ways.push(w); left.delete(w); more = true
    }
  }
  while (left.size) {
    const seed = left.values().next().value!
    left.delete(seed)
    const g = [seed]
    for (let i = 0; i < g.length; i++) for (const w of [...left]) if (touch(g[i], w)) { left.delete(w); g.push(w) }
    out.push({ ways: g })
  }
  return out
}

/** Straight line through points (v, u), its slope held to what an abutment can have. */
function endLine(at: ReadonlyArray<{ u: number; v: number }>): (v: number) => number {
  const mv = at.reduce((s, p) => s + p.v, 0) / at.length, mu = at.reduce((s, p) => s + p.u, 0) / at.length
  const spread = at.reduce((s, p) => s + (p.v - mv) ** 2, 0)
  const k = spread > 20 ? Math.max(-1, Math.min(1, at.reduce((s, p) => s + (p.v - mv) * (p.u - mu), 0) / spread)) : 0
  return (v) => mu + k * (v - mv)
}

/** What every bridge asks of the ways round it, looked up once. */
interface Net { at: ReadonlyMap<string, BridgeWay[]>; boxes: ReadonlyArray<readonly [BridgeWay, readonly number[]]> }

function plan(
  g: { ways: BridgeWay[]; outline?: BridgeOutline }, net: Net, groundM: (x: number, y: number) => number,
): StreetBridge | null {
  const lengthOf = (w: BridgeWay): number => w.points.reduce((s, p, i) => (i ? s + hyp(p.x - w.points[i - 1].x, p.y - w.points[i - 1].y) : 0), 0)
  const ways = [...g.ways].sort((a, b) => lengthOf(b) - lengthOf(a) || a.id.localeCompare(b.id))
  const driven = ways.filter((w) => w.functional === 'road')
  if (!driven.length) return null
  const ids = new Set(ways.map((w) => w.id))
  // ── The axis ────────────────────────────────────────────────────────────────
  const first = driven[0].points, seed = { x: first[first.length - 1].x - first[0].x, y: first[first.length - 1].y - first[0].y }
  let dx = 0, dy = 0
  for (const w of driven) for (let i = 1; i < w.points.length; i++) {
    const x = w.points[i].x - w.points[i - 1].x, y = w.points[i].y - w.points[i - 1].y, k = x * seed.x + y * seed.y < 0 ? -1 : 1
    dx += x * k; dy += y * k
  }
  const l = hyp(dx, dy)
  if (l < 1) return null
  const u = { x: dx / l, y: dy / l }, n = { x: -u.y, y: u.x }, o = first[0]
  const U = (p: P2): number => (p.x - o.x) * u.x + (p.y - o.y) * u.y, V = (p: P2): number => (p.x - o.x) * n.x + (p.y - o.y) * n.y
  const P = (uu: number, vv: number): P2 => ({ x: o.x + u.x * uu + n.x * vv, y: o.y + u.y * uu + n.y * vv })

  // ── Its two ends: where its ways are joined to a street that is no bridge ────
  const count = new Map<string, number>()
  for (const w of ways) for (const p of [w.points[0], w.points[w.points.length - 1]]) count.set(nodeKey(p), (count.get(nodeKey(p)) ?? 0) + 1)
  const ends: Array<{ u: number; v: number; joined: boolean }> = []
  for (const w of driven) for (const p of [w.points[0], w.points[w.points.length - 1]]) {
    const on = (net.at.get(nodeKey(p)) ?? []).filter((w) => !ids.has(w.id))
    // It goes on as another bridge, or down: not a deck between two banks.
    if (on.some((q) => q.functional === 'road' && q.structure !== 'ground' && q.structure !== 'covered')) return null
    let joined = on.some((q) => q.functional === 'road')
    if (!joined && count.get(nodeKey(p))! > 1) continue
    // The street it runs into may have no node of its own there.
    joined ||= net.boxes.some(([w, b]) => w.functional === 'road' && w.structure === 'ground' && p.x > b[0] && p.y > b[1] && p.x < b[2] && p.y < b[3]
      && toLine(p, w.points).d < w.halfWidthM)
    ends.push({ u: U(p), v: V(p), joined })
  }
  if (ends.length < 2) return null
  const lo = Math.min(...ends.map((e) => e.u)), hi = Math.max(...ends.map((e) => e.u)), half = (lo + hi) / 2
  const near = ends.filter((e) => e.u < half), far = ends.filter((e) => e.u >= half)
  // Joined to a street on both sides: one that stops in the air stopped at the
  // edge of what was downloaded.
  if (!near.some((e) => e.joined) || !far.some((e) => e.joined)) return null
  const e0 = endLine(near), e1 = endLine(far)
  const lengthM = e1(0) - e0(0)
  if (lengthM < MIN_LENGTH_M || lengthM > MAX_LENGTH_M) return null
  // An end in the middle of the deck is a fork on it.
  if (near.some((e) => Math.abs(e.u - e0(e.v)) > Math.max(6, lengthM * 0.12)) || far.some((e) => Math.abs(e.u - e1(e.v)) > Math.max(6, lengthM * 0.12))) return null
  const along = (p: P2): number => { const v = V(p), a = e0(v), b = e1(v); return (U(p) - a) / Math.max(1, b - a) }

  // ── The plan: the outline and the carriageways, cut across every few metres ──
  const C = ClipperLib, subject: Paths = []
  const path = (r: ReadonlyArray<P2>): Array<{ X: number; Y: number }> => r.map((p) => ({ X: Math.round(p.x * UNIT), Y: Math.round(p.y * UNIT) }))
  const ccw = (p: Array<{ X: number; Y: number }>): Array<{ X: number; Y: number }> => (C.Clipper.Area(p) < 0 ? p.reverse() : p)
  if (g.outline) subject.push(ccw(path(g.outline.ring)))
  for (const w of ways) {
    if (g.outline && w.functional === 'pedestrian') continue
    // Past its ends too, or the first cut finds a corner missing.
    const line = [...w.points], stretch = (p: P2, q: P2): P2 => { const d = hyp(p.x - q.x, p.y - q.y) || 1; return { x: p.x + ((p.x - q.x) / d) * 4, y: p.y + ((p.y - q.y) / d) * 4 } }
    line[0] = stretch(line[0], w.points[1]); line[line.length - 1] = stretch(w.points[w.points.length - 1], w.points[w.points.length - 2])
    const co = new C.ClipperOffset(2.5, 50), out: Paths = []
    co.AddPaths([path(line)], C.JoinType.jtMiter, C.EndType.etOpenButt)
    co.Execute(out, (w.halfWidthM + EDGE_M) * UNIT)
    subject.push(...out)
  }
  const joined: Paths = []
  { const c = new C.Clipper(); c.AddPaths(subject, C.PolyType.ptSubject, true); c.Execute(C.ClipType.ctUnion, joined, C.PolyFillType.pftNonZero, C.PolyFillType.pftNonZero) }
  const move = (p: Paths, d: number): Paths => { const co = new C.ClipperOffset(2.5, 50), out: Paths = []; co.AddPaths(p, C.JoinType.jtMiter, C.EndType.etClosedPolygon); co.Execute(out, d * UNIT); return out }
  const rings = move(move(joined, GAP_M / 2), -GAP_M / 2).map((p) => p.map((q) => ({ x: q.X / UNIT, y: q.Y / UNIT }))).map((r) => r.map((p) => ({ u: U(p), v: V(p) })))
  const vs = driven.flatMap((w) => w.points.map(V)), mid = (Math.min(...vs) + Math.max(...vs)) / 2
  const parts = Math.max(4, Math.ceil(lengthM / SLICE_M)), span: Array<[number, number]> = []
  for (let i = 0; i <= parts; i++) {
    const s = Math.min(0.999, Math.max(0.001, i / parts))
    // f(u, v) = 0 on the cut; both ends are straight in v, so it is a line.
    const line = (v: number): number => e0(v) + s * (e1(v) - e0(v))
    let a = Infinity, b = -Infinity
    for (const r of rings) for (let k = 0; k < r.length; k++) {
      const p = r[k], q = r[(k + 1) % r.length], fp = p.u - line(p.v), fq = q.u - line(q.v)
      if (fp > 0 === fq > 0) continue
      const v = p.v + (q.v - p.v) * (fp / (fp - fq))
      a = Math.min(a, v); b = Math.max(b, v)
    }
    if (a > b) { const w = span[span.length - 1]; if (!w) return null; span.push([...w]); continue }
    span.push([a, b])
  }
  // A lamp bracket or a missing corner in the outline is not the edge of a deck.
  const calm = (k: 0 | 1): number[] => {
    const at = (i: number): number => span[Math.max(0, Math.min(parts, i))][k]
    const mids = span.map((_, i) => [at(i - 3), at(i - 2), at(i - 1), at(i), at(i + 1), at(i + 2), at(i + 3)].sort((a, b) => a - b)[3])
    return mids.map((_, i) => (mids[Math.max(0, i - 1)] + 2 * mids[i] + mids[Math.min(parts, i + 1)]) / 4)
  }
  const right = calm(0), left = calm(1)
  if (left.some((v, i) => v - right[i] < 3 || v < mid - 60 || v - right[i] > 90)) return null
  const slices = span.map((_, i): BridgeSlice => {
    const s = i / parts, at = (v: number): P2 => P(e0(v) + s * (e1(v) - e0(v)), v)
    return { s, a: at(right[i]), b: at(left[i]) }
  })
  const deck = [...slices.map((c) => c.a), ...slices.map((c) => c.b).reverse()]

  // ── Nothing driven underneath ───────────────────────────────────────────────
  const box = boxOf(deck)
  for (const [w, wb] of net.boxes) {
    if (!meets(box, wb) || ids.has(w.id) || w.functional === 'pedestrian') continue
    // An underpass behind the abutment is in the ground. Under the span itself
    // even a way mapped as a tunnel is in the open.
    const inM = w.structure === 'tunnel' ? Math.max(3, lengthM * 0.12) : 3, from = Math.ceil((inM / lengthM) * parts)
    const pts = samples(w.points, 3)
    if (pts.some((p) => { const s = along(p); return s > inM / lengthM && s < 1 - inM / lengthM && inRing(p.x, p.y, deck) })) return null
    for (let i = 1; i < w.points.length; i++) for (let k = Math.max(3, from); k < slices.length - Math.max(3, from); k += 1) if (cross(w.points[i - 1], w.points[i], slices[k].a, slices[k].b)) return null
  }

  // ── The level ───────────────────────────────────────────────────────────────
  let lowM = Infinity
  for (const c of slices) if (c.s > 0.15 && c.s < 0.85) for (const t of [0.2, 0.5, 0.8]) lowM = Math.min(lowM, groundM(c.a.x + (c.b.x - c.a.x) * t, c.a.y + (c.b.y - c.a.y) * t))
  const bank = (v: number, line: (v: number) => number): number => { const p = P(line(v), v); return groundM(p.x, p.y) }
  const chord = (bank(mid, e0) + bank(mid, e1)) / 2
  const riseM = Math.max(MIN_RISE_M, Math.min(lowM + WANTED_M - chord, (END_GRADE * lengthM) / 4))
  const levelM = (p: P2): { groundM: number; riseM: number } => {
    const v = V(p), s = along(p)
    if (s <= 0 || s >= 1) return { groundM: groundM(p.x, p.y), riseM: 0 }
    const a = bank(v, e0), chordM = a + (bank(v, e1) - a) * s, rise = riseM * 4 * s * (1 - s)
    // Next to the bank the ground may still stand over that line: the street lies on it.
    const over = s < 0.2 || s > 0.8 ? groundM(p.x, p.y) - chordM : 0
    return { groundM: chordM, riseM: Math.max(rise, Math.min(over, 0.35)) }
  }
  const said = [g.outline?.form, ...ways.map((w) => w.form)].filter((e): e is BridgeEvidence => !!e)
  const widths = slices.map((c) => hyp(c.b.x - c.a.x, c.b.y - c.a.y)).sort((a, b) => a - b)
  return {
    ways: ways.map((w) => w.id), outline: g.outline?.id, deck, slices, lengthM, widthM: widths[widths.length >> 1], along, levelM, lowM,
    form: bridgeForm(said, lengthM, chord + riseM - lowM), rails: ways.some((w) => w.functional === 'railway'),
  }
}

export function* streetBridgeSteps(
  ways: ReadonlyArray<BridgeWay>, outlines: ReadonlyArray<BridgeOutline>, groundM: (x: number, y: number) => number,
): Steps<StreetBridges> {
  const decks = ways.filter((w) => w.structure === 'bridge')
  if (!decks.length) return NO_BRIDGES
  const found = groups(decks, outlines)
  yield
  const at = new Map<string, BridgeWay[]>()
  for (const w of decks) for (const p of [w.points[0], w.points[w.points.length - 1]]) at.set(nodeKey(p), [])
  const around = ways.map((w) => [w, boxOf(w.points, w.halfWidthM)] as const)
  for (const w of ways) for (const p of w.points) at.get(nodeKey(p))?.push(w)
  const list: StreetBridge[] = []
  for (const g of found) {
    yield
    const b = plan(g, { at, boxes: around }, groundM)
    if (b) list.push(b)
  }
  if (!list.length) return NO_BRIDGES
  const byWay = new Map<string, StreetBridge>()
  for (const b of list) for (const id of b.ways) byWay.set(id, b)
  // A hand wider than the decks: a point on the very edge of one is on it.
  const wide = list.map(({ slices }) => {
    const out = (c: BridgeSlice, k: 1 | -1): P2 => {
      const l = hyp(c.b.x - c.a.x, c.b.y - c.a.y) || 1, x = ((c.b.x - c.a.x) / l) * 0.45, y = ((c.b.y - c.a.y) / l) * 0.45
      return k > 0 ? { x: c.b.x + x, y: c.b.y + y } : { x: c.a.x - x, y: c.a.y - y }
    }
    return [...slices.map((c) => out(c, -1)), ...slices.map((c) => out(c, 1)).reverse()]
  })
  const boxes = wide.map((r) => boxOf(r))
  return {
    list, byWay,
    at(x, y) {
      for (let i = 0; i < list.length; i++) {
        const b = boxes[i]
        if (x >= b[0] && y >= b[1] && x <= b[2] && y <= b[3] && inRing(x, y, wide[i])) return list[i]
      }
      return null
    },
    near: (x0, y0, x1, y1) => boxes.some((b) => meets(b, [x0, y0, x1, y1])),
  }
}

/** By the solved heights, which whoever stands on a street has at hand. */
const bridgesFor = new WeakMap<object, (nx: number, ny: number) => number | null>()

export function planStreetBridges(...a: Parameters<typeof streetBridgeSteps>): StreetBridges { return runToEnd(streetBridgeSteps(...a)) }

export function setStreetBridgeZ(vertical: object, z: (nx: number, ny: number) => number | null): void { bridgesFor.set(vertical, z) }

/** Scene z of the street on a street bridge at a point, or null off every one. For what stands or walks on it. */
export function streetBridgeZ(vertical: object | null | undefined, nx: number, ny: number): number | null {
  return (vertical && bridgesFor.get(vertical)?.(nx, ny)) ?? null
}
