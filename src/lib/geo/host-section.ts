// ─── host-section ─────────────────────────────────────────────────────────────
// A SHOP IN A SHOPPING CENTRE IS SMALL IN A LARGE BUILDING.
//
// A block of flats is opened over a flat by taking its upper storeys off whole
// (host-building). Do that to a shopping centre for one shop and a hectare of
// roof goes, with everything that says which centre it is. So a hall stays, and
// is cut only over the shop: a well that steps back a little at every storey, as
// a section drawn by hand does, with the floors showing in its faces and the roof
// untouched beyond it. A stretch of floor is left clear before the shop window,
// or it would look at a wall.
//
// PURE: metres in, metres out.

import ClipperLib from 'clipper-lib'
import { outlineRemainder } from './building-parts'
import type { RGB } from './building-soup'
import { SkinSoup } from './skin-soup'

type P = { x: number; y: number }
type Ringed = { ring: P[]; holes: P[][] }

/** What is left clear before a shop window that looks into the centre, metres. */
export const WALK_M = 4.5
/** A storey of a shop or a centre, for the floors a cut shows. */
const STOREY = [3.2, 6] as const
/** Beyond this many metres of steps the well would be larger than what it is for. */
const STEPS_M = 8
const STEP_M = 1.8
/** With more than this over a shop on the street, a well to the sky would split the building: it is opened two floors up. */
const TALL_M = 12
const PORCH_M = 7.5

const areaOf = (r: ReadonlyArray<P>): number => {
  let a = 0
  for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; a += (p.x - r[0].x) * (q.y - r[0].y) - (q.x - r[0].x) * (p.y - r[0].y) }
  return a / 2
}
export const netArea = (r: Ringed): number => Math.abs(areaOf(r.ring)) - r.holes.reduce((a, h) => a + Math.abs(areaOf(h)), 0)

/** The least rectangle round a plan, counter-clockwise. A canopy or a sign sticking out makes no corner of its own. */
export function planBox(plan: ReadonlyArray<ReadonlyArray<P>>): P[] {
  const pts = plan.flat()
  let best: { area: number; box: P[] } | null = null
  for (const r of plan) for (let i = 0; i < r.length; i++) {
    const a = r[i], b = r[(i + 1) % r.length], l = Math.hypot(b.x - a.x, b.y - a.y)
    if (l < 0.5) continue
    const u = { x: (b.x - a.x) / l, y: (b.y - a.y) / l }
    let s0 = Infinity, s1 = -Infinity, t0 = Infinity, t1 = -Infinity
    for (const p of pts) { const s = p.x * u.x + p.y * u.y, t = p.y * u.x - p.x * u.y; s0 = Math.min(s0, s); s1 = Math.max(s1, s); t0 = Math.min(t0, t); t1 = Math.max(t1, t) }
    const area = (s1 - s0) * (t1 - t0)
    if (!best || area < best.area - 1e-6) best = { area, box: [[s0, t0], [s1, t0], [s1, t1], [s0, t1]].map(([s, t]) => ({ x: s * u.x - t * u.y, y: s * u.y + t * u.x })) }
  }
  return best?.box ?? []
}

/** Sides of a box, each with the way it looks: out. */
const sidesOf = (box: ReadonlyArray<P>): Array<{ a: P; b: P; n: P; l: number }> => box.map((a, i) => {
  const b = box[(i + 1) % box.length], l = Math.hypot(b.x - a.x, b.y - a.y) || 1
  return { a, b, l, n: { x: (b.y - a.y) / l, y: -(b.x - a.x) / l } }
})

/** Classes a shop window is made of. */
const OPEN = /^IFC(DOOR|WINDOW|CURTAINWALL|PLATE)/

/**
 * Which way a shop looks: the side of its plan with the most glass and doors.
 * Null when no side has clearly more, as in a flat with windows all round.
 */
export function shopFront(parts: ReadonlyArray<{ ifcClass: string; tris: ArrayLike<number> }>, box: ReadonlyArray<P>, toPlan: (x: number, z: number) => P): P | null {
  if (box.length !== 4) return null
  const sides = sidesOf(box), sum = sides.map(() => 0)
  for (const { ifcClass, tris: t } of parts) {
    if (!OPEN.test(ifcClass.toUpperCase())) continue
    for (let i = 0; i + 8 < t.length; i += 9) {
      const a = toPlan(t[i], t[i + 2]), b = toPlan(t[i + 3], t[i + 5]), c = toPlan(t[i + 6], t[i + 8])
      const mid = { x: (a.x + b.x + c.x) / 3, y: (a.y + b.y + c.y) / 3 }
      const long = Math.max(Math.hypot(b.x - a.x, b.y - a.y), Math.hypot(c.x - b.x, c.y - b.y), Math.hypot(a.x - c.x, a.y - c.y)), tall = Math.max(t[i + 1], t[i + 4], t[i + 7]) - Math.min(t[i + 1], t[i + 4], t[i + 7])
      sides.forEach((s, k) => { if (Math.abs((mid.x - s.a.x) * s.n.x + (mid.y - s.a.y) * s.n.y) < 0.9) sum[k] += (long * tall) / 2 })
    }
  }
  const order = [...sum.keys()].sort((p, q) => sum[q] - sum[p])
  return sum[order[0]] > 3 && sum[order[0]] > sum[order[1]] * 1.25 ? sides[order[0]].n : null
}

const C = ClipperLib, K = 1000
const path = (r: ReadonlyArray<P>): Array<{ X: number; Y: number }> => { const p = r.map((q) => ({ X: Math.round(q.x * K), Y: Math.round(q.y * K) })); return C.Clipper.Orientation(p) ? p : p.reverse() }
/** A box made larger all round, corners kept. */
export function widen(box: ReadonlyArray<P>, d: number): P[] {
  const s = sidesOf(areaOf(box) < 0 ? [...box].reverse() : box)
  return s.map((q, i) => { const p = s[(i + s.length - 1) % s.length]; return { x: q.a.x + (p.n.x + q.n.x) * d, y: q.a.y + (p.n.y + q.n.y) * d } })
}
/** The part of an outline inside `within`. */
function inside(ring: ReadonlyArray<P>, holes: ReadonlyArray<ReadonlyArray<P>>, within: ReadonlyArray<P>): Ringed[] {
  const cut = new C.Clipper(), got: Array<Array<{ X: number; Y: number }>> = [], fill = C.PolyFillType.pftNonZero
  cut.AddPath(path(ring), C.PolyType.ptSubject, true)
  cut.AddPath(path(within), C.PolyType.ptClip, true)
  cut.Execute(C.ClipType.ctIntersection, got, fill, fill)
  // The courtyards out of it, and slivers with them.
  return got.flatMap((r) => outlineRemainder(r.map((q) => ({ x: q.X / K, y: q.Y / K })), holes, []))
}

export interface SectionPiece extends Ringed {
  /** `rest`: the building as it was, with a hole in it. The others are floors laid bare. */
  piece: 'rest' | 'under' | 'beside' | 'over'
  from: number
  to: number
  /** Outlines of the cut this piece stands round: its walls along them are sections, not fronts. */
  openings: P[][]
  /** Edges of a walk over a drop, where somebody would put a rail. */
  rails?: Array<[P, P]>
}

export interface SectionAsk {
  ring: P[]
  holes: P[][]
  /** Round the shop, `planBox`. */
  box: P[]
  /** Which way the shop looks, when it is known. */
  front?: P | null
  minM: number
  topM: number
  footM: number
  headM: number
  /** All that is over the shop stays. */
  whole?: boolean
  /** Opened to the sky however high it is: to look down into the shop. */
  sky?: boolean
}

/** Take a well out of a hall, over one shop of it. */
export function openHall(q: SectionAsk): SectionPiece[] {
  const storey = Math.min(STOREY[1], Math.max(STOREY[0], q.headM - q.footM)), all = q.topM - q.headM
  // A shop on the street is seen from the street: what stands two floors over it hides nothing.
  const strip = q.front ? stretch(q.box, q.front, WALK_M) : null, size = Math.abs(areaOf(q.box))
  const onStreet = strip !== null && inside(q.ring, q.holes, strip).reduce((a, r) => a + netArea(r), 0) - inside(q.ring, q.holes, q.box).reduce((a, r) => a + netArea(r), 0) < (Math.abs(areaOf(strip)) - size) * 0.4
  const porch = onStreet && all > TALL_M && !q.sky && !q.whole, over = porch ? PORCH_M : all
  // Less than a floor of it is the thickness of the roof.
  const floors = q.whole || over < 1.2 ? 0 : Math.min(6, Math.max(1, Math.ceil(over / storey - 0.35)))
  const step = floors === 0 ? 0 : Math.min(STEP_M, STEPS_M / floors)
  const at = (k: number): P[] => widen(shop, 0.03 + step * k)
  const shop = q.front ? stretch(q.box, q.front, WALK_M) : q.box
  const base = at(0), last = at(floors), out: SectionPiece[] = []
  const lay = (piece: SectionPiece['piece'], from: number, to: number, list: Ringed[], openings: P[][]): void => { if (to - from > 0.03) for (const r of list) out.push({ piece, from, to, ...r, openings }) }
  lay('rest', q.minM, q.topM, outlineRemainder(q.ring, q.holes, [last]), [last])
  // Under it, or the floor of the walk before it: never the street's own ground.
  const under = inside(q.ring, q.holes, last), n = q.front
  // Never over the shop's own floor, which a file draws better than the map does.
  lay('under', Math.min(q.minM, q.footM - 0.3), q.footM, under, [])
  if (n && q.footM - q.minM > 1.2 && !onStreet) {
    // Before the shop window, where the floor ends in the air.
    const ahead = Math.max(...q.box.map((p) => p.x * n.x + p.y * n.y)) + 0.5
    for (const p of out) if (p.piece === 'under') p.rails = p.ring.map((a, i): [P, P] => [a, p.ring[(i + 1) % p.ring.length]]).filter(([a, b]) => ((a.x + b.x) * n.x + (a.y + b.y) * n.y) / 2 > ahead && Math.hypot(a.x - b.x, a.y - b.y) > 0.6 && !within({ x: (a.x + b.x) / 2 + n.x * 0.4, y: (a.y + b.y) / 2 + n.y * 0.4 }, q.ring))
  }
  if (q.whole) lay('over', q.headM, q.topM, inside(q.ring, q.holes, base), [last])
  if (porch) lay('over', q.headM + over, q.topM, inside(q.ring, q.holes, last), [last])
  for (let k = 1; k <= floors; k++) {
    const to = q.headM + (k - 1) * (over / floors)
    for (const r of inside(q.ring, q.holes, at(k))) lay('beside', q.footM, to, outlineRemainder(r.ring, r.holes, [at(k - 1)]), [at(k - 1), at(k)])
  }
  return out
}

function within(p: P, ring: ReadonlyArray<P>): boolean {
  let odd = false
  ring.forEach((q, i) => { const r = ring[(i + 1) % ring.length]; if ((q.y > p.y) !== (r.y > p.y) && p.x < ((r.x - q.x) * (p.y - q.y)) / (r.y - q.y) + q.x) odd = !odd })
  return odd
}

/** A box drawn out towards `n`. */
function stretch(box: ReadonlyArray<P>, n: P, d: number): P[] {
  const c = { x: box.reduce((a, p) => a + p.x, 0) / box.length, y: box.reduce((a, p) => a + p.y, 0) / box.length }
  return box.map((p) => ((p.x - c.x) * n.x + (p.y - c.y) * n.y > 0 ? { x: p.x + n.x * d, y: p.y + n.y * d } : { ...p }))
}

/** Does a stretch of wall lie on one of these outlines? */
export function onCut(a: P, b: P, cuts: ReadonlyArray<ReadonlyArray<P>>): boolean {
  const l = Math.hypot(b.x - a.x, b.y - a.y)
  if (l < 0.05) return false
  const u = { x: (b.x - a.x) / l, y: (b.y - a.y) / l }, m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
  return cuts.some((r) => r.some((p, i) => {
    const q = r[(i + 1) % r.length], len = Math.hypot(q.x - p.x, q.y - p.y) || 1, v = { x: (q.x - p.x) / len, y: (q.y - p.y) / len }
    const s = (m.x - p.x) * v.x + (m.y - p.y) * v.y
    return Math.abs(u.x * v.y - u.y * v.x) < 0.02 && Math.abs((m.x - p.x) * v.y - (m.y - p.y) * v.x) < 0.12 && s > -0.1 && s < len + 0.1
  }))
}

const FLOOR: RGB = [0.60, 0.585, 0.55], POCHE: RGB = [0.30, 0.285, 0.265], DEEP: RGB = [0.155, 0.15, 0.145], COLUMN: RGB = [0.50, 0.49, 0.465], COPING: RGB = [0.66, 0.65, 0.62]

/**
 * The face of a cut: the floors that were cut through, light and as thick as they
 * are, the hall between them in shade with its columns, and a kerb along the top.
 */
export function sectionFace(ring: ReadonlyArray<P>, cuts: ReadonlyArray<ReadonlyArray<P>>, z: { from: number; to: number; footM: number; headM: number }): SkinSoup {
  const out = new SkinSoup(), storey = Math.min(STOREY[1], Math.max(STOREY[0], z.headM - z.footM)), levels: number[] = []
  // Floors go up and down from the shop's own.
  for (let h = z.footM; h > z.from + 0.4; h -= storey) levels.push(h)
  for (let h = z.headM; h < z.to - 1.2; h += storey) if (h > z.from + 0.4) levels.push(h)
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length], l = Math.hypot(b.x - a.x, b.y - a.y)
    if (l < 0.4 || z.to - z.from < 0.25 || !onCut(a, b, cuts)) return
    const u = { x: (b.x - a.x) / l, y: (b.y - a.y) / l }, n = { x: u.y, y: -u.x }, on = (t: number, d: number): P => ({ x: a.x + u.x * t + n.x * d, y: a.y + u.y * t + n.y * d })
    out.wall(on(0, 0.02), on(l, 0.02), z.from, z.to, DEEP, POCHE)
    const bays = Math.max(1, Math.round(l / 8))
    if (z.to - z.from > 1.5) for (let k = 0; k <= bays; k++) { const t = Math.min(l - 0.2, Math.max(0.2, (l * k) / bays)); out.box(on(t, 0.05), u, 0.2, 0.05, z.from, z.to, COLUMN) }
    for (const h of levels) out.box(on(l / 2, 0.07), u, l / 2, 0.07, h - 0.36, h, FLOOR)
    out.box(on(l / 2, 0.07), u, l / 2, 0.09, Math.max(z.from, z.to - 0.42), z.to + 0.05, COPING)
  })
  out.pad()
  return out
}

const STEEL: RGB = [0.20, 0.205, 0.21], WOOD: RGB = [0.30, 0.19, 0.11], LAMP: RGB = [0.92, 0.88, 0.78]

/** A rail of thin bars along the edge of a walk, `z` its floor. */
export function walkRail(lines: ReadonlyArray<readonly [P, P]>, z: number): SkinSoup {
  const out = new SkinSoup()
  for (const [a, b] of lines) {
    const l = Math.hypot(b.x - a.x, b.y - a.y), u = { x: (b.x - a.x) / l, y: (b.y - a.y) / l }
    const on = (t: number): P => ({ x: a.x + u.x * t - u.y * 0.12, y: a.y + u.y * t + u.x * 0.12 })
    out.box(on(l / 2), u, l / 2, 0.035, z + 1.04, z + 1.09, WOOD)
    out.box(on(l / 2), u, l / 2, 0.02, z + 0.08, z + 0.11, STEEL)
    const posts = Math.max(1, Math.round(l / 1.6)), bars = Math.max(1, Math.round(l / 0.12))
    for (let k = 0; k <= posts; k++) out.box(on(Math.min(l - 0.03, Math.max(0.03, (l * k) / posts))), u, 0.025, 0.03, z, z + 1.05, STEEL)
    for (let k = 1; k < bars; k++) out.box(on((l * k) / bars), u, 0.007, 0.007, z + 0.1, z + 1.05, STEEL)
  }
  out.pad()
  return out
}

/** The underside of what was left standing over an opening: beams, and lamps between them that light the way in. */
export function porchCeiling(ring: ReadonlyArray<P>, cuts: ReadonlyArray<ReadonlyArray<P>>, z: number): SkinSoup {
  const out = new SkinSoup(), box = cuts[cuts.length - 1]
  if (!box || box.length !== 4) return out
  const [a, b, , d] = box, w = Math.hypot(b.x - a.x, b.y - a.y), h = Math.hypot(d.x - a.x, d.y - a.y), u = { x: (b.x - a.x) / w, y: (b.y - a.y) / w }, v = { x: (d.x - a.x) / h, y: (d.y - a.y) / h }
  const nx = Math.max(2, Math.round(w / 3.4)), ny = Math.max(2, Math.round(h / 3.4)), on = (s: number, t: number): P => ({ x: a.x + u.x * s + v.x * t, y: a.y + u.y * s + v.y * t })
  const has = (p: P): boolean => within(p, ring)
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const s = (w * (i + 0.5)) / nx, t = (h * (j + 0.5)) / ny
    if (!has(on(s, t)) || !has(on(s - 1.2, t)) || !has(on(s + 1.2, t))) continue
    out.box(on(s, t), u, 1.05, 0.11, z - 0.16, z - 0.06, STEEL)
    // A lamp shows as a strip along its sides: what lies flat has no light of its own in the walls' material.
    const lit = { kind: 'band' as const, tone: LAMP, ink: LAMP }
    out.face(on(s - 1.05, t - 0.115), on(s + 1.05, t - 0.115), z - 0.24, z - 0.1, lit); out.face(on(s + 1.05, t + 0.115), on(s - 1.05, t + 0.115), z - 0.24, z - 0.1, lit)
    if (i > 0 && has(on(s - w / nx / 2, t - h / ny / 2 + 0.1)) && has(on(s - w / nx / 2, t + h / ny / 2 - 0.1))) out.box(on(s - w / nx / 2, t), v, h / ny / 2, 0.14, z - 0.42, z, FLOOR)
  }
  out.pad()
  return out
}
