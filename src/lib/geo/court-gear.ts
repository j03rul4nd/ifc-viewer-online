// ─── court-gear ───────────────────────────────────────────────────────────────
// WHAT STANDS ON A SPORTS COURT. court-lines paints it; this puts up the net, the
// glass and the mesh of a paddle court, the hoops, the goals, the tables, the ramps.
//
// The outline and the sport are the map's. The equipment is the standard's of that
// sport (its sizes are in the rules), and it is an ESTIMATE that it is there: a mesh
// says so in `userData.estimated`. Nothing is put where the outline is not that court.
//
// PURE: metres in, a list of parts out. court-gear-mesh draws them.

import type { P2 } from './street-surface'
import { rectOfRing } from './court-lines'
import { hashId, variate } from './feature-variation'

export type CourtKind = 'padel' | 'tennis' | 'basketball' | 'multi' | 'futsal' | 'soccer' | 'volleyball' | 'table_tennis' | 'petanque' | 'skate'

export interface CourtPlan {
  id: string
  kind: CourtKind
  /** Middle, long axis, and the field between its lines, metres. */
  c: P2; u: P2; long: number; wide: number
  /** Whole outline along the same axes. */
  outerLong: number; outerWide: number
  lit: boolean
  /** 0..1, its own. */
  seed: number
}

/** Names mappers give to the same game. */
const SAME: Readonly<Record<string, string>> = {
  paddel: 'padel', paddle: 'padel', paddle_tennis: 'padel', 'padel_tennis': 'padel', five_a_side: 'futsal', futbol_sala: 'futsal', minisoccer: 'soccer', football: 'soccer',
  boules: 'petanque', bowls: 'petanque', roller_hockey: 'futsal', handball: 'futsal', streetball: 'basketball',
}

/**
 * The court an outline is, or null. The size decides over the name: an outline of
 * twenty by ten called tennis is a paddle court, no tennis court is that small.
 */
export function planCourt(id: string, sport: string | undefined, ring: ReadonlyArray<P2>, lit?: boolean): CourtPlan | null {
  if (!sport) return null
  const r = rectOfRing(ring)
  if (!r || r.share < 0.88) return null
  const { long, wide } = r, near = (l: number, w: number, a: number, b: number): boolean => Math.abs(long - l) <= a && Math.abs(wide - w) <= b
  const name = SAME[sport] ?? sport
  let kind: CourtKind | null = null, L = long, W = wide
  if ((name === 'padel' || name === 'tennis') && near(20, 10, 2.6, 1.3)) { kind = 'padel'; L = Math.min(long, 20); W = Math.min(wide, 10) }
  else if (name === 'tennis' && long > 21.4 && wide > 8 && long < 44 && wide < 24) { kind = 'tennis'; L = Math.min(23.77, long - 0.1); W = Math.min(10.97, wide - 0.1) }
  else if (name === 'basketball' && long > 12 && wide > 7 && long < 46 && wide < 28) { kind = 'basketball'; L = near(28, 15, 6, 5) ? Math.min(28, long - 0.1) : long - 1; W = Math.min(15, wide - 0.1) }
  else if (name === 'multi' && long > 14 && wide > 7.5 && long < 60 && wide < 34) { kind = 'multi'; L = long - 1.2; W = wide - 1.2 }
  else if (name === 'futsal' && long > 18 && wide > 9 && long < 56 && wide < 32) { kind = 'futsal'; L = near(40, 20, 6, 6) ? Math.min(40, long - 0.1) : long - 1.2; W = Math.min(20, wide - 0.1) }
  else if (name === 'soccer' && long > 22 && wide > 12 && long < 125 && wide < 92) { kind = long < 56 ? 'futsal' : 'soccer'; L = long - 2; W = wide - 2 }
  else if (name === 'volleyball' && near(20, 11, 5, 5)) { kind = 'volleyball'; L = Math.min(18, long); W = Math.min(9, wide) }
  else if (name === 'table_tennis' && long > 3 && wide > 2.4 && long < 40) kind = 'table_tennis'
  else if (name === 'petanque' && long > 8 && wide > 2.5 && long < 60 && wide < 40) kind = 'petanque'
  else if (name === 'skateboard' && long > 14 && wide > 8 && long < 70 && wide < 50) kind = 'skate'
  if (!kind) return null
  const plan = { id, kind, c: r.c, u: r.u, long: L, wide: W, outerLong: long, outerWide: wide, lit: lit ?? false, seed: variate(id, 71) }
  // A paddle court is lit unless somebody says it is not.
  if (kind === 'padel' && lit === undefined) plan.lit = true
  return plan
}

// ── Parts ─────────────────────────────────────────────────────────────────────

export type C = readonly [number, number, number]
/** A point of the court: along, across and over its floor. */
type V = readonly [number, number, number]

export interface CourtParts {
  /** Bars with a square section. */
  bar(a: V, b: V, w: number, tone: C): void
  /** An upright box, corner to corner. */
  box(a: V, b: V, tone: C): void
  /** A sheet of wire mesh or netting; `cell` its opening in metres. */
  net(a: V, b: V, c: V, d: V, cell: number, tone: C): void
  glass(a: V, b: V, c: V, d: V): void
  /** A flat face of any kind. */
  face(a: V, b: V, c: V, d: V, tone: C): void
}

const STEEL: C = [0.36, 0.37, 0.38], BLACK: C = [0.045, 0.047, 0.05], WHITE: C = [0.72, 0.72, 0.70], CONCRETE: C = [0.40, 0.39, 0.37]
const RED: C = [0.50, 0.05, 0.035], ORANGE: C = [0.62, 0.17, 0.03], TIMBER: C = [0.25, 0.15, 0.085], LAMP: C = [0.80, 0.80, 0.76], NET: C = [0.30, 0.30, 0.30], WIRE: C = [0.10, 0.11, 0.11]
const FRAMES: C[] = [BLACK, [0.035, 0.12, 0.075], [0.03, 0.075, 0.19], BLACK, [0.30, 0.31, 0.32]]

export function buildCourt(p: CourtPlan, out: CourtParts, near = true): void {
  const l2 = p.long / 2, w2 = p.wide / 2, ends = [-1, 1] as const
  if (p.kind === 'padel') padel()
  else if (p.kind === 'tennis') { net(w2 + 0.91, 1.07, 0.914); if (p.outerLong > 30.5 && p.outerWide > 14.5) fence(p.outerLong / 2, p.outerWide / 2, 3.2); if (p.lit) masts(8, p.outerWide / 2 + 0.3, [-0.28, 0.28]) }
  else if (p.kind === 'volleyball') { net(w2 + 0.6, 2.43, 2.43, 1); if (p.lit) masts(7, w2 + 1.4, [0]) }
  else if (p.kind === 'basketball') { for (const k of ends) hoop(k, k * (l2 - 1.575), 0); if (p.lit) masts(8, p.outerWide / 2 + 0.3, [-0.25, 0.25]) }
  else if (p.kind === 'multi') { for (const k of ends) { goal(k * l2, 3, 2, 1, RED); if (p.long > 20) hoop(k, k * (l2 - 1.2), 0) } if (p.lit) masts(8, p.outerWide / 2 + 0.3, [-0.25, 0.25]) }
  else if (p.kind === 'futsal') { for (const k of ends) goal(k * l2, 3, 2, 1, RED); if (p.lit) masts(9, p.outerWide / 2 + 0.4, [-0.28, 0.28]) }
  else if (p.kind === 'soccer') { const big = p.long > 85; for (const k of ends) goal(k * l2, big ? 7.32 : 6, big ? 2.44 : 2, big ? 2 : 1.4, null); flags(); if (p.lit) masts(big ? 18 : 14, p.outerWide / 2 + 3, [-0.33, 0.33]) }
  else if (p.kind === 'table_tennis') tables()
  else if (p.kind === 'petanque') lanes()
  else skate()

  /** A net across the middle: posts, the mesh, a white band on top that sags to its middle. */
  function net(half: number, atPost: number, atMid: number, deep = 0): void {
    for (const t of ends) { out.bar([0, t * half, -0.1], [0, t * half, atPost + 0.05], 0.09, FRAMES[1]); if (near) out.box([-0.06, t * half - 0.03, 0.72], [0.09, t * half + 0.03, 0.86], STEEL) }
    const n = 6, z = (t: number): number => atMid + (atPost - atMid) * t * t, foot = (t: number): number => (deep ? z(t) - deep : 0.02)
    for (let i = 0; i < n; i++) {
      const a = -1 + (2 * i) / n, b = -1 + (2 * (i + 1)) / n
      out.net([0, a * half, foot(a)], [0, b * half, foot(b)], [0, b * half, z(b)], [0, a * half, z(a)], 0.05, NET)
      out.bar([0, a * half, z(a) - 0.025], [0, b * half, z(b) - 0.025], 0.05, WHITE)
    }
    if (!deep && near) out.box([-0.025, -0.025, 0.02], [0.025, 0.025, atMid], WHITE)
  }

  /** A fence of posts and wire round a rectangle, with a gap for the way in on one long side. */
  function fence(hl: number, hw: number, h: number): void {
    const gate = hl * (p.seed < 0.5 ? 0.6 : -0.6), tone = FRAMES[Math.floor(p.seed * 3) + 1]
    const run = (a: P2, b: P2, door = false): void => {
      const len = Math.hypot(b.x - a.x, b.y - a.y), n = Math.max(1, Math.round(len / 3)), at = (i: number): P2 => ({ x: a.x + ((b.x - a.x) * i) / n, y: a.y + ((b.y - a.y) * i) / n })
      for (let i = 0; i < n; i++) {
        const q = at(i), w = at(i + 1), open = door && Math.min(q.x, w.x) <= gate && Math.max(q.x, w.x) > gate
        out.bar([q.x, q.y, -0.2], [q.x, q.y, h], 0.06, tone)
        out.bar([q.x, q.y, h], [w.x, w.y, h], 0.045, tone)
        if (!open) { out.net([q.x, q.y, 0.04], [w.x, w.y, 0.04], [w.x, w.y, h], [q.x, q.y, h], 0.05, tone); continue }
        // The door: a frame over it, and its leaf ajar.
        out.bar([q.x, q.y, 2.1], [w.x, w.y, 2.1], 0.05, tone); out.net([q.x, q.y, 2.1], [w.x, w.y, 2.1], [w.x, w.y, h], [q.x, q.y, h], 0.05, tone)
        const m = (q.x + w.x) / 2, s = Math.sign(q.y) || 1
        out.bar([m, q.y, 0], [m, q.y, 2.1], 0.05, tone)
        out.net([m, q.y, 0.05], [w.x, w.y, 0.05], [w.x, w.y, 2.1], [m, q.y, 2.1], 0.05, tone)
        const e: P2 = { x: q.x + 0.55, y: q.y + s * 1.2 }
        out.net([q.x, q.y, 0.08], [e.x, e.y, 0.08], [e.x, e.y, 2.05], [q.x, q.y, 2.05], 0.05, tone)
        out.bar([e.x, e.y, 0.05], [e.x, e.y, 2.05], 0.045, tone); out.bar([q.x, q.y, 2.05], [e.x, e.y, 2.05], 0.045, tone)
      }
      const q = at(n); out.bar([q.x, q.y, -0.2], [q.x, q.y, h], 0.06, tone)
    }
    run({ x: -hl, y: -hw }, { x: hl, y: -hw }, true); run({ x: hl, y: -hw }, { x: hl, y: hw }); run({ x: hl, y: hw }, { x: -hl, y: hw }); run({ x: -hl, y: hw }, { x: -hl, y: -hw })
  }

  /**
   * Glass 3 m high across each end with a metre of mesh over it, returning 4 m along the
   * sides (the second pane lower), mesh along the rest, and the two ways in beside the net.
   */
  function padel(): void {
    const tone = FRAMES[hashId(p.id) % FRAMES.length], post = (s: number, t: number, h: number): void => { out.box([s - 0.04, t - 0.04, -0.1], [s + 0.04, t + 0.04, h], tone); if (near) out.box([s - 0.11, t - 0.11, 0], [s + 0.11, t + 0.11, 0.015], tone) }
    const rail = (a: V, b: V): void => out.bar(a, b, 0.05, tone)
    for (const k of ends) {
      const s = k * l2, n = 5, pane = p.wide / n
      for (let i = 0; i <= n; i++) post(s, -w2 + i * pane, 4)
      for (let i = 0; i < n; i++) {
        const a = -w2 + i * pane + 0.045, b = a + pane - 0.09
        out.glass([s, a, 0.05], [s, b, 0.05], [s, b, 2.98], [s, a, 2.98])
        out.net([s, a, 3.02], [s, b, 3.02], [s, b, 4], [s, a, 4], 0.05, tone)
      }
      rail([s, -w2, 3], [s, w2, 3]); rail([s, -w2, 4], [s, w2, 4])
      for (const t of ends) {
        const y = t * w2, at = (d: number): number => s - k * d
        post(at(2), y, 4); post(at(4), y, 3)
        const x0 = at(0.045), x1 = at(1.955), x2 = at(2.045), x3 = at(3.955)
        out.glass([x0, y, 0.05], [x1, y, 0.05], [x1, y, 2.98], [x0, y, 2.98]); out.net([x0, y, 3.02], [x1, y, 3.02], [x1, y, 4], [x0, y, 4], 0.05, tone)
        out.glass([x2, y, 0.05], [x3, y, 0.05], [x3, y, 1.98], [x2, y, 1.98]); out.net([x2, y, 2.02], [x3, y, 2.02], [x3, y, 3], [x2, y, 3], 0.05, tone)
        rail([s, y, 3], [at(4), y, 3]); rail([s, y, 4], [at(2), y, 4]); rail([at(2), y, 2], [at(4), y, 2])
        // Mesh to the way in, which is beside the net.
        const from = l2 - 4, door = 1.05, m = Math.max(1, Math.round((from - door) / 2)), step = (from - door) / m
        for (let i = 0; i < m; i++) {
          const a = k * (from - i * step), b = k * (from - (i + 1) * step)
          post(b, y, 3); out.net([a, y, 0.05], [b, y, 0.05], [b, y, 3], [a, y, 3], 0.05, tone); if (near) rail([a, y, 1.5], [b, y, 1.5])
        }
        rail([k * from, y, 3], [0, y, 3]); rail([k * door, y, 2.1], [0, y, 2.1]); out.net([k * door, y, 2.1], [0, y, 2.1], [0, y, 3], [k * door, y, 3], 0.05, tone)
        if (p.lit) {
          // The mast stands outside, its arm over the glass.
          const mx = k * (l2 * 0.52), my = y + t * 0.22
          out.box([mx - 0.05, my - 0.05, -0.1], [mx + 0.05, my + 0.05, 6], tone); out.bar([mx, my, 5.95], [mx, my - t * 1.1, 6.1], 0.06, tone)
          for (const o of [-0.32, 0.32]) { out.box([mx + o - 0.24, my - t * 1.1 - 0.16, 6.02], [mx + o + 0.24, my - t * 1.1 + 0.16, 6.1], BLACK); out.face([mx + o - 0.21, my - t * 1.1 - 0.13, 6.015], [mx + o - 0.21, my - t * 1.1 + 0.13, 6.015], [mx + o + 0.21, my - t * 1.1 + 0.13, 6.015], [mx + o + 0.21, my - t * 1.1 - 0.13, 6.015], LAMP) }
        }
      }
    }
    for (const t of ends) post(0, t * w2, 3)
    net(w2 - 0.05, 0.92, 0.88)
  }

  /** A post behind the line, an arm, the board and a ring at 3.05 m. */
  function hoop(k: number, s: number, t: number): void {
    const back = s + k * 2.7, board = s + k * 0.375
    out.box([back - 0.09, t - 0.09, -0.2], [back + 0.09, t + 0.09, 2.9], STEEL); out.bar([back, t, 2.85], [board + k * 0.05, t, 3.35], 0.12, STEEL); if (near) out.bar([back, t, 2.3], [board + k * 0.7, t, 3.05], 0.07, STEEL)
    out.box([Math.min(board, board + k * 0.04), t - 0.9, 2.9], [Math.max(board, board + k * 0.04), t + 0.9, 3.95], WHITE)
    if (near) for (const [a, b, z0, z1] of [[-0.295, 0.295, 3.05, 3.10], [-0.295, 0.295, 3.45, 3.50], [-0.295, -0.245, 3.05, 3.5], [0.245, 0.295, 3.05, 3.5]]) out.face([board - k * 0.006, t + a, z0], [board - k * 0.006, t + b, z0], [board - k * 0.006, t + b, z1], [board - k * 0.006, t + a, z1], RED)
    const n = near ? 10 : 6, r = 0.225, at = (i: number, q: number, z: number): V => [s + Math.cos((i / n) * 2 * Math.PI) * q, t + Math.sin((i / n) * 2 * Math.PI) * q, z]
    for (let i = 0; i < n; i++) { out.bar(at(i, r, 3.05), at(i + 1, r, 3.05), 0.025, ORANGE); if (near) out.net(at(i, 0.13, 2.65), at(i + 1, 0.13, 2.65), at(i + 1, r, 3.04), at(i, r, 3.04), 0.06, WHITE) }
    out.bar([board, t, 3.05], [s + k * r, t, 3.05], 0.05, ORANGE)
  }

  /** Posts and bar, with stripes where the game has them, and the net behind. */
  function goal(s: number, w: number, h: number, deep: number, stripes: C | null): void {
    const k = Math.sign(s), y = w / 2, tube = stripes ? 0.08 : 0.12, bar = (a: V, b: V): void => {
      if (!stripes) { out.bar(a, b, tube, WHITE); return }
      const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(1, Math.round(len / 0.2)), at = (i: number): V => [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n, a[2] + ((b[2] - a[2]) * i) / n]
      if (!near) { out.bar(a, b, tube, WHITE); return }
      for (let i = 0; i < n; i++) out.bar(at(i), at(i + 1), tube, i % 2 ? stripes : WHITE)
    }
    for (const t of ends) { bar([s, t * y, 0], [s, t * y, h]); out.bar([s, t * y, h], [s + k * deep * 0.5, t * y, h - 0.05], 0.04, STEEL); out.bar([s + k * deep * 0.5, t * y, h - 0.05], [s + k * deep, t * y, 0.03], 0.04, STEEL); out.bar([s, t * y, 0.03], [s + k * deep, t * y, 0.03], 0.04, STEEL) }
    bar([s, -y - tube / 2, h], [s, y + tube / 2, h]); out.bar([s + k * deep, -y, 0.03], [s + k * deep, y, 0.03], 0.04, STEEL)
    const top = s + k * deep * 0.5, foot = s + k * deep
    out.net([top, -y, h - 0.05], [top, y, h - 0.05], [s, y, h], [s, -y, h], 0.1, WHITE); out.net([foot, -y, 0.03], [foot, y, 0.03], [top, y, h - 0.05], [top, -y, h - 0.05], 0.1, WHITE)
    for (const t of ends) { out.net([s, t * y, 0.03], [foot, t * y, 0.03], [top, t * y, h - 0.05], [s, t * y, h], 0.1, WHITE) }
  }

  function flags(): void { for (const k of ends) for (const t of ends) { const s = k * l2, y = t * w2; out.bar([s, y, 0], [s, y, 1.5], 0.035, WHITE); out.face([s, y, 1.2], [s + 0.4, y, 1.24], [s + 0.4, y, 1.46], [s, y, 1.5], RED) } }

  /** Lamp posts outside the long sides, at these shares of its length. */
  function masts(h: number, off: number, shares: ReadonlyArray<number>): void {
    for (const q of shares) for (const t of ends) {
      const s = q * p.outerLong, y = t * off, w = h > 12 ? 0.11 : 0.07
      out.box([s - w, y - w, -0.2], [s + w, y + w, h], STEEL); out.box([s - 0.75, y - 0.05, h - 0.12], [s + 0.75, y + 0.05, h], STEEL)
      for (const o of [-0.5, 0.5]) { out.box([s + o - 0.22, y - t * 0.3 - 0.2, h - 0.1], [s + o + 0.22, y - t * 0.3 + 0.2, h + 0.02], BLACK); out.face([s + o - 0.19, y - t * 0.3 - 0.17, h - 0.105], [s + o - 0.19, y - t * 0.3 + 0.17, h - 0.105], [s + o + 0.19, y - t * 0.3 + 0.17, h - 0.105], [s + o + 0.19, y - t * 0.3 - 0.17, h - 0.105], LAMP) }
    }
  }

  /** Concrete tables, as many as there is room for, four metres apart. */
  function tables(): void {
    const n = Math.max(1, Math.min(6, Math.floor(p.outerLong / 5.2))), rows = p.outerWide > 11 ? 2 : 1, across = p.outerWide / rows < 4.4
    const top: C = p.seed < 0.5 ? [0.05, 0.16, 0.13] : [0.05, 0.12, 0.24]
    for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) {
      const s = ((i + 0.5) / n - 0.5) * p.outerLong, t = ((r + 0.5) / rows - 0.5) * p.outerWide, a = across ? 1.37 : 0.7625, b = across ? 0.7625 : 1.37
      out.box([s - a, t - b, 0.70], [s + a, t + b, 0.76], CONCRETE); out.face([s - a + 0.02, t - b + 0.02, 0.763], [s + a - 0.02, t - b + 0.02, 0.763], [s + a - 0.02, t + b - 0.02, 0.763], [s - a + 0.02, t + b - 0.02, 0.763], top)
      if (across) { for (const k of ends) out.box([s + k * 0.8 - 0.12, t - 0.45, -0.1], [s + k * 0.8 + 0.12, t + 0.45, 0.7], CONCRETE); out.box([s - 0.01, t - b - 0.1, 0.76], [s + 0.01, t + b + 0.1, 0.91], STEEL) }
      else { for (const k of ends) out.box([s - 0.45, t + k * 0.8 - 0.12, -0.1], [s + 0.45, t + k * 0.8 + 0.12, 0.7], CONCRETE); out.box([s - a - 0.1, t - 0.01, 0.76], [s + a + 0.1, t + 0.01, 0.91], STEEL) }
    }
  }

  /** Boards on edge round the sand, and between lanes. */
  function lanes(): void {
    const hl = p.outerLong / 2, hw = p.outerWide / 2, n = Math.max(1, Math.min(8, Math.round(p.outerWide / 4)))
    for (let i = 0; i <= n; i++) { const y = -hw + (i * p.outerWide) / n; out.box([-hl, y - 0.04, -0.15], [hl, y + 0.04, 0.14], TIMBER) }
    for (const k of ends) out.box([k * hl - 0.04, -hw, -0.15], [k * hl + 0.04, hw, 0.14], TIMBER)
  }

  /** Two quarter pipes face to face, a box with a rail in the middle, a ledge. */
  function skate(): void {
    const hl = p.outerLong / 2 - 0.6, w = Math.min(6, p.outerWide / 2 - 1.2), n = near ? 8 : 4, R = 2.2, H = 1.25
    for (const k of ends) {
      const arc = (i: number): readonly [number, number] => { const a = (i / n) * Math.acos(1 - H / R); return [k * (hl - 1.2 - R * Math.sin(Math.acos(1 - H / R)) + R * Math.sin(a)), R - R * Math.cos(a)] }
      for (let i = 0; i < n; i++) { const [s0, z0] = arc(i), [s1, z1] = arc(i + 1); out.face([s0, -w, z0], [s0, w, z0], [s1, w, z1], [s1, -w, z1], CONCRETE); for (const t of ends) out.face([s0, t * w, 0], [s1, t * w, 0], [s1, t * w, z1], [s0, t * w, z0], [0.33, 0.32, 0.31]) }
      const lip = arc(n)[0]
      out.box([Math.min(lip, k * hl), -w, 0], [Math.max(lip, k * hl), w, H], CONCRETE); out.bar([lip, -w, H], [lip, w, H], 0.06, STEEL)
      for (const z of [0.55, 1.05]) out.bar([k * hl, -w, H + z], [k * hl, w, H + z], 0.045, STEEL)
      for (let i = 0; i <= 3; i++) out.bar([k * hl, -w + (i * 2 * w) / 3, H], [k * hl, -w + (i * 2 * w) / 3, H + 1.05], 0.045, STEEL)
    }
    const b = 1.6, z = 0.55
    out.box([-1.1, -b, 0], [1.1, b, z], CONCRETE)
    for (const k of ends) { out.face([k * 1.1, -b, z], [k * 1.1, b, z], [k * 3, b, 0.01], [k * 3, -b, 0.01], CONCRETE); for (const t of ends) out.face([k * 1.1, t * b, 0], [k * 3, t * b, 0.005], [k * 3, t * b, 0.01], [k * 1.1, t * b, z], [0.33, 0.32, 0.31]) }
    out.bar([-1.1, 0, z + 0.35], [1.1, 0, z + 0.35], 0.05, STEEL); for (const k of ends) out.bar([k * 0.9, 0, z], [k * 0.9, 0, z + 0.35], 0.04, STEEL)
    if (p.outerWide > 14) out.box([-2.4, p.outerWide / 2 - 2.2, 0], [2.4, p.outerWide / 2 - 1.75, 0.45], CONCRETE)
  }
}
