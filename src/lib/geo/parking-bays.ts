// ─── parking-bays ─────────────────────────────────────────────────────────────
// THE BAYS OF A CAR PARK ON THE GROUND.
//
// OSM has the outline, often the aisles, now and then how many cars fit. It never
// has the bays. But an aisle with cars on both sides leaves no choice: a bay is
// 2.5 by 5 m because a car is 1.8 by 4.5, and it stands square to the aisle where
// there is depth for that, along it where there is not. So the bays are laid out
// from the aisles, each one tested against everything else on the ground, and the
// mapped capacity is the check: where more fit than there are, the ends of the
// rows become islands, which is where a real car park loses them.
//
// The layout is an ESTIMATE and whoever draws it has to say so.
//
// PURE: metres in, metres out.

import { rectOfRing } from './court-lines'
import { runToEnd, type Steps } from './steps'

export interface P2 { x: number; y: number }

export interface Lane {
  points: ReadonlyArray<P2>
  /** Half of what has to stay clear, metres. */
  halfM: number
  /** Cars are parked along it. A footpath or a road passing through only keeps clear. */
  serves: boolean
  oneway: boolean
  /** A street beside or through the lot. Its width is often a guess, and a strip mapped along it is not. */
  street?: boolean
}

export interface BayLot {
  ring: ReadonlyArray<P2>
  /** Courtyards of the outline, buildings standing in it. */
  holes: ReadonlyArray<ReadonlyArray<P2>>
  lanes: ReadonlyArray<Lane>
  capacity?: number
  disabled?: number
  orientation?: 'perpendicular' | 'diagonal' | 'parallel'
  /** A park for coaches. */
  coaches?: boolean
  /** Ploughed all winter: rows run through, with no planted islands at their ends. */
  cleared?: boolean
}

export interface Bay {
  /** Middle of the bay. */
  x: number; y: number
  /** Unit vector from the aisle into the bay: the way a car's nose points. */
  dx: number; dy: number
  widthM: number
  depthM: number
  disabled?: boolean
  /** The four corners: the two at the aisle first. */
  corners: [P2, P2, P2, P2]
}

export interface BayPlan {
  bays: Bay[]
  /** Painted lines and arrows, as rings. */
  paint: P2[][]
  /** Blue ground of the bays kept for disabled people. */
  blue: P2[][]
  /** Kerbed islands at the ends of rows. */
  islands: P2[][]
  /** Cars that fit over cars that are said to, when that is known. */
  ratio?: number
}

const LINE_M = 0.1
const BAY = { wide: 2.5, deep: [5, 4.6, 4.3] as const, along: 5.4, side: 2.25 }
const COACH = { wide: 3.6, deep: [13, 12] as const }
/** A lot this narrow is a strip along a street, metres. */
const STRIP_M = 8
/** Bay, aisle, bay: one module of a car park, metres. */
const MODULE_M = 15.8
/** A row this long gives up its two ends to islands when nobody says how many fit. */
const LONG_ROW = 9
/** More bays than this in one lot is a mistake in the data. */
const MAX_BAYS = 1500
const ARROW_EVERY_M = 24

const SKEW = Math.PI / 6

export function planBays(lot: BayLot): BayPlan { return runToEnd(planBaySteps(lot)) }

/** `planBays` with a pause between rows: a lot of six hundred cars is not one frame's work. */
export function* planBaySteps(lot: BayLot): Steps<BayPlan> {
  const out: BayPlan = { bays: [], paint: [], blue: [], islands: [] }
  if (lot.ring.length < 3) return out
  const rect = rectOfRing(lot.ring.length === 3 ? [...lot.ring, lot.ring[0]] : lot.ring)
  if (!rect || rect.long < 4 || rect.wide < 1.8) return out
  const made = lot.lanes.some((l) => l.serves) ? [] : rowsOf(lot, rect)
  const strip = made.length > 0 && rect.wide < STRIP_M
  const lanes = [...lot.lanes.filter((l) => !strip || !l.street), ...made]
  // Everything that has to stay clear, by the squares it reaches: a bay asks a
  // dozen times, and a large lot has hundreds of pieces of aisle.
  const segs = new Map<string, Array<{ a: P2; b: P2; h: number; k: number }>>()
  const cellOf = (v: number): number => Math.floor(v / 6)
  lanes.forEach((l, k) => l.points.slice(1).forEach((b, i) => {
    const a = l.points[i], s = { a, b, h: l.halfM, k }, n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 5)), seen = new Set<string>()
    for (let j = 0; j <= n; j++) {
      const x = a.x + ((b.x - a.x) * j) / n, y = a.y + ((b.y - a.y) * j) / n, r = l.halfM + 3
      for (let u = cellOf(x - r); u <= cellOf(x + r); u++) for (let v = cellOf(y - r); v <= cellOf(y + r); v++) seen.add(`${u}:${v}`)
    }
    for (const c of seen) { const q = segs.get(c); if (q) q.push(s); else segs.set(c, [s]) }
  }))
  const clear = (p: P2, own: number, slack: number): boolean =>
    (segs.get(`${cellOf(p.x)}:${cellOf(p.y)}`) ?? []).every((s) => distTo(p, s.a, s.b) > s.h - (s.k === own ? 0.2 : slack))
  const grid = new Map<string, Bay[]>()
  const cell = (v: number): number => Math.floor(v / 8)

  const fits = (c: Bay['corners'], own: number): boolean => {
    const [a, b, d, e] = c, mid = { x: (a.x + d.x) / 2, y: (a.y + d.y) / 2 }
    // Pulled in a hand: a bay may touch the edge of its lot.
    const probe: P2[] = []
    for (let i = 0; i < 4; i++) {
      const p = c[i], q = c[(i + 1) % 4]
      for (const t of [0, 1 / 3, 2 / 3]) probe.push({ x: mid.x + (p.x + (q.x - p.x) * t - mid.x) * 0.94, y: mid.y + (p.y + (q.y - p.y) * t - mid.y) * 0.94 })
    }
    probe.push(mid)
    for (const p of probe) {
      if (!within(p, lot.ring) || lot.holes.some((h) => within(p, h)) || !clear(p, own, 0.15)) return false
    }
    for (let x = cell(mid.x) - 1; x <= cell(mid.x) + 1; x++) for (let y = cell(mid.y) - 1; y <= cell(mid.y) + 1; y++) {
      for (const o of grid.get(`${x}:${y}`) ?? []) if (overlap(c, o.corners)) return false
    }
    void b; void e
    return true
  }
  const keep = (b: Bay): void => {
    const k = `${cell(b.x)}:${cell(b.y)}`, l = grid.get(k)
    if (l) l.push(b); else grid.set(k, [b])
  }

  const rows: Bay[][] = []
  const kinds = lot.orientation === 'parallel' ? (['along'] as const) : (['square', 'along'] as const)
  const deeps = lot.coaches ? COACH.deep : BAY.deep, wide = lot.coaches ? COACH.wide
    // A strip of six places is six places long.
    : strip && lot.capacity ? Math.max(2.1, Math.min(2.9, rect.long / lot.capacity)) : BAY.wide
  let count = 0
  // Longest straight first, or a short spur takes the end of a long row.
  const runs = lanes.flatMap((l, k) => (l.serves ? straights(l.points).map((s) => ({ ...s, half: l.halfM, k })) : []))
    .sort((p, q) => q.len - p.len)
  for (const kind of kinds) for (const s of runs) for (const side of [1, -1] as const) {
    yield
    if (count > MAX_BAYS || (kind === 'along' && lot.coaches)) break
    const n = { x: -s.u.y * side, y: s.u.x * side }
    const skew = kind === 'square' && lot.orientation === 'diagonal' ? SKEW : 0
    const w = kind === 'square' ? wide / Math.cos(skew) : BAY.along
    // What is left over is shared between both ends.
    let row: Bay[] = [], at = Math.max(0, (s.len - Math.floor((s.len + 0.05) / w) * w) / 2)
    const close = (): void => { if (row.length) rows.push(row); row = [] }
    // Row by row at one depth, so that its far line is straight.
    const deep = kind === 'along' ? [BAY.side] : deeps
    const at0 = (z: number, d: number): Bay => {
      const base = (t: number): P2 => ({ x: s.a.x + s.u.x * t + n.x * s.half, y: s.a.y + s.u.y * t + n.y * s.half })
      const p = base(z), q = base(z + w), dir = { x: n.x * Math.cos(skew) + s.u.x * Math.sin(skew), y: n.y * Math.cos(skew) + s.u.y * Math.sin(skew) }
      const corners: Bay['corners'] = [p, q, { x: q.x + dir.x * d, y: q.y + dir.y * d }, { x: p.x + dir.x * d, y: p.y + dir.y * d }]
      const face = kind === 'along' ? s.u : dir
      return { x: (p.x + corners[2].x) / 2, y: (p.y + corners[2].y) / 2, dx: face.x, dy: face.y, widthM: kind === 'along' ? d : wide, depthM: kind === 'along' ? w : d, corners }
    }
    while (at + w <= s.len + 0.05) {
      let hit: Bay | null = null
      for (const d of row.length ? [kind === 'along' ? BAY.side : row[0].depthM] : deep) {
        const b = at0(at, d)
        if (fits(b.corners, s.k)) { hit = b; break }
      }
      if (hit) { row.push(hit); keep(hit); count++; at += w } else { close(); at += 0.5 }
    }
    close()
  }

  // ── Bays against what the survey says fits ─────────────────────────────────
  const total = rows.reduce((n, r) => n + r.length, 0), cap = lot.capacity
  if (cap && cap > 0) {
    out.ratio = total / cap
    let extra = total - Math.round(cap)
    for (const least of [6, 3]) for (let again = true; again && extra > 0;) {
      again = false
      for (const r of rows) if (r.length > least && extra > 0) {
        out.islands.push(island(r.shift()!)); extra--; again = true
        if (r.length > least && extra > 0) { out.islands.push(island(r.pop()!)); extra-- }
      }
    }
  } else for (const r of rows) if (r.length >= LONG_ROW && !lot.coaches && !lot.cleared) out.islands.push(island(r.shift()!), island(r.pop()!))

  if (lot.cleared) out.islands.length = 0

  // Places for disabled people: as many as mapped, on the row nearest to the way in.
  let want = Math.min(lot.disabled ?? 0, Math.ceil(total * 0.1))
  if (want > 0) for (const r of [...rows].sort((p, q) => p[0].x + p[0].y - q[0].x - q[0].y)) for (const b of r) if (want-- > 0) b.disabled = true

  for (const r of rows) {
    r.forEach((b, i) => {
      const [p, q, c, d] = b.corners
      out.paint.push(line(p, d))
      const next = r[i + 1]
      if (!next || Math.hypot(next.corners[0].x - q.x, next.corners[0].y - q.y) > 0.05) out.paint.push(line(q, c))
      if (b.disabled) { out.blue.push(shrink(b.corners, 0.12)); out.paint.push(...wheelchair(b)) }
    })
    out.bays.push(...r)
  }
  for (const s of runs) {
    const l = lanes[s.k]
    if (!l.oneway || s.len < 12) continue
    for (let t = 5; t < s.len - 5; t += ARROW_EVERY_M) {
      const p = { x: s.a.x + s.u.x * t, y: s.a.y + s.u.y * t }
      if (within(p, lot.ring)) out.paint.push(...arrow(p, s.u))
    }
  }
  return out
}

/** Straight stretches of a line, bends under 12° taken as straight. */
function straights(line: ReadonlyArray<P2>): Array<{ a: P2; u: P2; len: number }> {
  const out: Array<{ a: P2; u: P2; len: number }> = []
  let from = 0
  for (let i = 1; i < line.length; i++) {
    const dir = (p: P2, q: P2): number => Math.atan2(q.y - p.y, q.x - p.x)
    const last = i === line.length - 1
    const turn = last ? Infinity : Math.abs(((dir(line[i], line[i + 1]) - dir(line[from], line[i]) + 3 * Math.PI) % (2 * Math.PI)) - Math.PI)
    if (turn < 0.12) continue
    const a = line[from], b = line[i], len = Math.hypot(b.x - a.x, b.y - a.y)
    if (len > 2.4) out.push({ a, u: { x: (b.x - a.x) / len, y: (b.y - a.y) / len }, len })
    from = i
  }
  return out
}

/**
 * A lot with no aisle mapped: the aisles its size asks for, along its longer side.
 * A strip no deeper than a car is one row, open to the street beside it.
 */
function rowsOf(lot: BayLot, r: NonNullable<ReturnType<typeof rectOfRing>>): Lane[] {
  const v = { x: -r.u.y, y: r.u.x }
  const at = (s: number, t: number): P2 => ({ x: r.c.x + r.u.x * s + v.x * t, y: r.c.y + r.u.y * s + v.y * t })
  const lane = (t: number, halfM: number, oneway = false): Lane => ({ points: [at(-r.long / 2, t), at(r.long / 2, t)], halfM, serves: true, oneway })
  const deep = lot.coaches ? COACH.deep[0] : 5
  if (r.wide < STRIP_M || r.wide < deep + 3) {
    const d = lot.orientation === 'parallel' || r.wide < 3.6 ? BAY.side : Math.min(deep, r.wide - 0.05)
    // The bays go from this line inwards, and the line itself is the kerb.
    return [{ ...lane(-Math.min(r.wide, Math.max(d, r.wide)) / 2 + (r.wide - d) / 2, 0.001) }]
  }
  const module = lot.coaches ? 2 * deep + 9 : MODULE_M
  if (r.wide < module - 1.4) return [lane(-r.wide / 2 + deep + Math.min(3, (r.wide - deep) / 2), Math.min(2.95, (r.wide - deep) / 2))]
  const k = Math.max(1, Math.floor((r.wide + 1.4) / module)), step = r.wide / k
  const out = Array.from({ length: k }, (_, i) => lane(-r.wide / 2 + step * (i + 0.5), Math.max(2.75, Math.min(3.2, step / 2 - deep)), false))
  // Rows side by side are joined at both ends.
  if (k > 1 && r.long > 34) for (const s of [-1, 1]) out.push({ points: [at(s * (r.long / 2 - 3), -r.wide / 2), at(s * (r.long / 2 - 3), r.wide / 2)], halfM: 2.9, serves: false, oneway: false })
  return out
}

/** A painted line from one corner to another, as a ring. */
function line(a: P2, b: P2, w = LINE_M): P2[] {
  const l = Math.hypot(b.x - a.x, b.y - a.y) || 1, n = { x: (-(b.y - a.y) / l) * w / 2, y: ((b.x - a.x) / l) * w / 2 }
  return [{ x: a.x - n.x, y: a.y - n.y }, { x: b.x - n.x, y: b.y - n.y }, { x: b.x + n.x, y: b.y + n.y }, { x: a.x + n.x, y: a.y + n.y }]
}

const shrink = (c: ReadonlyArray<P2>, d: number): P2[] => {
  const m = { x: c.reduce((s, p) => s + p.x, 0) / c.length, y: c.reduce((s, p) => s + p.y, 0) / c.length }
  return c.map((p) => { const l = Math.hypot(p.x - m.x, p.y - m.y); return { x: m.x + (p.x - m.x) * (1 - d / l), y: m.y + (p.y - m.y) * (1 - d / l) } })
}

/** What an island takes of the bay it stands on: clear of the lines beside it. */
const island = (b: Bay): P2[] => shrink(b.corners, 0.35)

/** An arrow on the ground, 3.6 m long. */
export function arrow(p: P2, u: P2, length = 3.6): P2[][] {
  const n = { x: -u.y, y: u.x }, at = (s: number, t: number): P2 => ({ x: p.x + u.x * s + n.x * t, y: p.y + u.y * s + n.y * t })
  const h = length / 2
  return [[at(-h, -0.08), at(h - 1.1, -0.08), at(h - 1.1, 0.08), at(-h, 0.08)], [at(h - 1.1, -0.36), at(h, 0), at(h - 1.1, 0.36)]]
}

/** The sign of a disabled bay, drawn with a few strokes: head, back, seat, leg and wheel. */
function wheelchair(b: Bay): P2[][] {
  const u = { x: b.dx, y: b.dy }, n = { x: u.y, y: -u.x }
  const at = (s: number, t: number): P2 => ({ x: b.x + u.x * s + n.x * t, y: b.y + u.y * s + n.y * t })
  const out = [line(at(0.55, -0.12), at(0, -0.12), 0.12), line(at(0.02, -0.14), at(0.02, 0.28), 0.12), line(at(0.02, 0.26), at(-0.42, 0.4), 0.12)]
  const head = Array.from({ length: 8 }, (_, i) => at(0.74 + 0.11 * Math.cos((i * Math.PI) / 4), -0.12 + 0.11 * Math.sin((i * Math.PI) / 4)))
  const wheel = Array.from({ length: 9 }, (_, i) => { const t = Math.PI * (0.55 + (i / 8) * 1.35); return at(-0.12 + 0.36 * Math.sin(t + Math.PI / 2), 0.0 + 0.36 * Math.cos(t + Math.PI / 2)) })
  return [head, ...out, ...wheel.slice(1).map((q, i) => line(wheel[i], q, 0.08))]
}

function distTo(p: P2, a: P2, b: P2): number {
  const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy
  const t = l2 > 0 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2)) : 0
  return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t)
}

export function within(p: P2, ring: ReadonlyArray<P2>): boolean {
  let hit = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i], b = ring[j]
    if ((a.y > p.y) !== (b.y > p.y) && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) hit = !hit
  }
  return hit
}

/** Do two convex quads share more than their edges? */
function overlap(a: ReadonlyArray<P2>, b: ReadonlyArray<P2>): boolean {
  for (const [p, q] of [[a, b], [b, a]] as const) for (let i = 0; i < p.length; i++) {
    const c = p[i], d = p[(i + 1) % p.length], l = Math.hypot(d.x - c.x, d.y - c.y) || 1, n = { x: -(d.y - c.y) / l, y: (d.x - c.x) / l }
    let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity
    for (const v of p) { const t = v.x * n.x + v.y * n.y; a0 = Math.min(a0, t); a1 = Math.max(a1, t) }
    for (const v of q) { const t = v.x * n.x + v.y * n.y; b0 = Math.min(b0, t); b1 = Math.max(b1, t) }
    if (Math.min(a1, b1) - Math.max(a0, b0) < 0.12) return false
  }
  return true
}
