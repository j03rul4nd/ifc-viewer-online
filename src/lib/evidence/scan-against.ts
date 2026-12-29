// ─── What is built, against the plan ─────────────────────────────────────────
// Each face of a wall or a column on the plan looks for what stands beside it in
// the scan, all along it. A cupboard against a wall stands too: of what covers
// enough of the face, the nearest is taken. What nobody scanned is not said.

import type { Plan } from './plan'

/** Nearer than this it is where the plan says: a scan laid by its walls is not surer. */
export const SAME_M = 0.055
const REACH = 0.3, STEP = 0.05, BIN = 0.02, ENOUGH = 0.4, FACE_M = 0.4
const STANDS = /WALL|COLUMN|CURTAIN|PIER/i

export interface Face { /** Metres from the line of the plan to what is built, and which way. */ off: number; dx: number; dy: number; /** How much of the face was seen, 0 to 1. */ seen: number; metres: number; at: { x: number; y: number } }
export interface Against { g: string; faces: Face[]; /** The face of which most was seen. The farthest one is often the back of the wall, that nobody could scan. */ main: Face }

export class Points {
  private readonly at = new Map<number, number[]>()
  constructor(readonly p: ArrayLike<number>, readonly step = 0.1) { for (let i = 0; i < p.length; i += 2) { const k = this.key(p[i], p[i + 1]); const l = this.at.get(k); if (l) l.push(i); else this.at.set(k, [i]) } }
  private key(x: number, y: number): number { return Math.floor(x / this.step) * 1e7 + Math.floor(y / this.step) }
  /** The cells are counted and not measured: 5 + 0.1 falls in the one before, and it was read twice and the next one never. */
  near(x: number, y: number, r: number, f: (x: number, y: number, i: number) => void): void { const n = Math.ceil(r / this.step), k = this.key(x, y); for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) for (const i of this.at.get(k + a * 1e7 + b) ?? []) f(this.p[i], this.p[i + 1], i) }
}

/** The walls and columns of the plan, that a scan may see or not. */
export const wallsOf = (plan: Pick<Plan, 'of' | 'elements'>): Set<string> => new Set(Array.from(plan.of, (k) => plan.elements[k]).flatMap((e) => (e?.g && STANDS.test(e.c) ? [e.g] : [])))
/** `standing`: x, y in metres of the plan, less its origin. Only what was seen comes out. */
export function against(plan: Pick<Plan, 'lines' | 'of' | 'elements'>, standing: ArrayLike<number>): Against[] {
  const pts = new Points(standing), out = new Map<string, Face[]>(), faces: Array<{ g: string; x1: number; y1: number; ux: number; uy: number; l: number }> = []
  for (let i = 0; i < plan.of.length; i++) {
    const e = plan.elements[plan.of[i]]; if (!e?.g || !STANDS.test(e.c)) continue
    const [x1, y1, x2, y2] = [0, 1, 2, 3].map((k) => plan.lines[i * 4 + k]), l = Math.hypot(x2 - x1, y2 - y1); if (l >= FACE_M) faces.push({ g: e.g, x1, y1, ux: (x2 - x1) / l, uy: (y2 - y1) / l, l })
  }
  // Each point is of the face that it has nearest: if not, what is on one side of a partition would also be what the other side is short of.
  const mine = new Int32Array(standing.length / 2).fill(-1), how = new Float32Array(standing.length / 2).fill(Infinity)
  faces.forEach((f, n) => { for (let s = 0; s <= f.l; s += STEP * 2) pts.near(f.x1 + f.ux * s, f.y1 + f.uy * s, REACH, (px, py, i) => { const along = (px - f.x1) * f.ux + (py - f.y1) * f.uy, off = Math.abs((py - f.y1) * f.ux - (px - f.x1) * f.uy); if (along < 0 || along > f.l || off > REACH || off >= how[i / 2]) return; how[i / 2] = off; mine[i / 2] = n }) })
  const own = faces.map((): Array<[number, number]> => []); for (let i = 0; i < mine.length; i++) { const f = faces[mine[i]]; if (f) { const x = standing[i * 2] - f.x1, y = standing[i * 2 + 1] - f.y1; own[mine[i]].push([x * f.ux + y * f.uy, y * f.ux - x * f.uy]) } }
  const partsOf = (f: (typeof faces)[number]): number => Math.max(1, Math.floor(f.l / STEP)), laid = faces.map((f, n) => { const parts = partsOf(f), rows = new Map<number, Set<number>>(); for (const [a, o] of own[n]) { const b = Math.round(o / BIN), s = rows.get(b), k = Math.min(parts - 1, Math.floor(a / STEP)); if (s) s.add(k); else rows.set(b, new Set([k])) } return rows })
  /** The parts of a face that something stands beside, that many bins from its line. */
  const partsAt = (n: number, b: number): Set<number> => { const all = new Set<number>(); for (const q of [b - 1, b, b + 1]) for (const k of laid[n].get(q) ?? []) all.add(k); return all }
  /**
   * A wall built about one thickness to the side has its other face on this line, and it looked as if it were in its
   * place. What tells it: both faces are seen one thickness apart, all along, and nothing where the plan has the other.
   */
  const aside = (n: number, b: number): number => {
    const f = faces[n], mx = f.x1 + (f.ux * f.l) / 2, my = f.y1 + (f.uy * f.l) / 2
    for (let m = 0; m < faces.length; m++) {
      const o = faces[m]; if (m === n || o.g !== f.g || Math.abs(o.ux * f.uy - o.uy * f.ux) > 0.03) continue
      const x = mx - o.x1, y = my - o.y1, along = x * o.ux + y * o.uy, thick = (o.x1 - f.x1) * -f.uy + (o.y1 - f.y1) * f.ux
      if (along < -0.05 || along > o.l + 0.05 || Math.abs(thick) <= SAME_M || Math.abs(thick - b * BIN) >= REACH) continue
      const parts = partsOf(f), here = partsAt(n, b), there = partsAt(n, b + Math.round(-thick / BIN)), both = [...here].filter((k) => there.has(k)).length
      if (both / parts >= ENOUGH && [-1, 0, 1].every((k) => partsAt(m, (o.ux * f.ux + o.uy * f.uy > 0 ? b : -b) + k).size / partsOf(o) < ENOUGH / 2)) return b * BIN - thick
    }
    return 0
  }
  faces.forEach((f, n) => {
    const parts = partsOf(f), rows = laid[n], seenAt = (b: number): number => partsAt(n, b).size / parts
    // The nearest that covers enough, and there the fullest.
    let b = [...rows.keys()].sort((p, q) => Math.abs(p) - Math.abs(q)).find((x) => seenAt(x) >= ENOUGH); if (b === undefined) return
    const by = Math.abs(b * BIN) <= SAME_M ? aside(n, b) : 0; if (by) b = Math.round(by / BIN)
    for (const x of [b - 1, b + 1]) if (seenAt(x) > seenAt(b)) b = x
    const at = own[n].filter(([, o]) => Math.abs(o - b! * BIN) <= BIN * 1.5).map(([, o]) => o).sort((p, q) => p - q), side = at[at.length >> 1], mx = f.x1 + (f.ux * f.l) / 2 - f.uy * side, my = f.y1 + (f.uy * f.l) / 2 + f.ux * side
    // Nobody sees the back of a wall through its front: where the front is shorter on the plan, by a wall that meets it, its rest was measured from the back, one thickness too much.
    let off = side; if (!by) for (const o of faces) { if (o.g !== f.g || Math.abs(o.ux * f.uy - o.uy * f.ux) > 0.03) continue; const x = mx - o.x1, y = my - o.y1, along = x * o.ux + y * o.uy, sign = o.ux * f.ux + o.uy * f.uy > 0 ? 1 : -1, d = (y * o.ux - x * o.uy) * sign; if (along > -f.l / 2 && along < o.l + f.l / 2 && Math.abs(d) < Math.abs(off)) off = d }
    const face: Face = { off: Math.abs(off), dx: -f.uy * Math.sign(off), dy: f.ux * Math.sign(off), seen: seenAt(b), metres: f.l, at: { x: f.x1 + (f.ux * f.l) / 2, y: f.y1 + (f.uy * f.l) / 2 } }, had = out.get(f.g)
    if (had) had.push(face); else out.set(f.g, [face])
  })
  for (const x of lengthways(plan, standing, pts)) {
    const l = out.get(x.g); if (!l) continue
    // To the side and along: it is one move, and each of the two alone is less than it.
    const m = best(l), side = m.off > SAME_M ? m.off : 0, vx = x.face.dx * x.face.off + m.dx * side, vy = x.face.dy * x.face.off + m.dy * side, off = Math.hypot(vx, vy)
    out.set(x.g, [{ ...x.face, off, dx: vx / off, dy: vy / off }])
  }
  return [...out].map(([g, l]) => ({ g, faces: l, main: best(l) })).sort((a, b) => b.main.off - a.main.off)
}
/**
 * A wall moved along itself has both its faces on their lines, and only its ends give it away: it stands out at one of
 * them just as much as it is short at the other. One of the two alone may be a wall that meets it, or what nobody saw.
 */
function lengthways(plan: Pick<Plan, 'lines' | 'of' | 'elements'>, standing: ArrayLike<number>, pts: Points): Array<{ g: string; face: Face }> {
  const FAR = 0.5, THIN = 0.7, GAP = 0.12, own = new Map<string, number[]>(), lines = plan.lines, out: Array<{ g: string; face: Face }> = []
  for (let i = 0; i < plan.of.length; i++) { const e = plan.elements[plan.of[i]]; if (e?.g && STANDS.test(e.c)) { const l = own.get(e.g); if (l) l.push(i * 4); else own.set(e.g, [i * 4]) } }
  const long = (i: number): number => Math.hypot(lines[i + 2] - lines[i], lines[i + 3] - lines[i + 1])
  for (const [g, l] of own) {
    const i0 = l.reduce((p, q) => (long(q) > long(p) ? q : p)), L = long(i0); if (L < FACE_M * 2) continue
    const x0 = lines[i0], y0 = lines[i0 + 1], ux = (lines[i0 + 2] - x0) / L, uy = (lines[i0 + 3] - y0) / L
    let a0 = Infinity, a1 = -Infinity, o0 = Infinity, o1 = -Infinity
    for (const i of l) for (const k of [0, 2]) { const x = lines[i + k] - x0, y = lines[i + k + 1] - y0, a = x * ux + y * uy, o = y * ux - x * uy; a0 = Math.min(a0, a); a1 = Math.max(a1, a); o0 = Math.min(o0, o); o1 = Math.max(o1, o) }
    if (o1 - o0 > THIN || a1 - a0 < (o1 - o0) * 2) continue
    /** Of another one of the plan: what stands there is that one. */
    const others = (x: number, y: number): boolean => { for (let i = 0; i + 3 < lines.length; i += 4) { if (l.includes(i)) continue; const n = long(i); if (!n) continue; const vx = (lines[i + 2] - lines[i]) / n, vy = (lines[i + 3] - lines[i + 1]) / n, dx = x - lines[i], dy = y - lines[i + 1], a = dx * vx + dy * vy; if (a > -SAME_M && a < n + SAME_M && Math.abs(dy * vx - dx * vy) < SAME_M) return true } return false }
    /** How far it stands out at an end, or how far inside it the first thing is. `way`: outwards. */
    const at = (end: number, way: 1 | -1): { over: number; short: number } => {
      const past: number[] = [], mid = (o0 + o1) / 2; let short = Infinity
      for (const i of around(pts, x0 + ux * end - uy * mid, y0 + uy * end + ux * mid, FAR + (o1 - o0))) {
        const x = standing[i] - x0, y = standing[i + 1] - y0, a = (x * ux + y * uy - end) * way, o = y * ux - x * uy
        if (o < o0 - SAME_M || o > o1 + SAME_M || Math.abs(a) > FAR) continue
        short = Math.min(short, Math.max(0, -a)); if (a > 0 && !others(standing[i], standing[i + 1])) past.push(a)
      }
      // Without a break from the end: what stands farther out is another thing.
      let over = 0; for (const a of past.sort((p, q) => p - q)) { if (a - over > GAP) break; over = a }
      return { over: past.length > 2 ? over : 0, short }
    }
    const first = at(a0, -1), last = at(a1, 1), by = (over: number, short: number): number => (over > SAME_M && Number.isFinite(short) && short > SAME_M && Math.abs(over - short) <= SAME_M ? short : 0), back = by(first.over, last.short), on = by(last.over, first.short), off = back || on
    if (!off || (back && on)) continue
    const way = back ? -1 : 1, c = (a0 + a1) / 2, o = (o0 + o1) / 2
    out.push({ g, face: { off, dx: ux * way, dy: uy * way, seen: 1, metres: a1 - a0, at: { x: x0 + ux * c - uy * o, y: y0 + uy * c + ux * o } } })
  }
  return out
}
const around = (pts: Points, x: number, y: number, r: number): number[] => { const l: number[] = []; pts.near(x, y, r, (_, __, i) => { l.push(i) }); return l }

const best = (l: readonly Face[]): Face => l.reduce((a, b) => (b.seen * b.metres > a.seen * a.metres ? b : a))
/** Nearly all of them as much and to the same side: it is not each wall that is wrong, one of the two is somewhere else whole. A wall seen on one side only says how much it moved to its side, so the move is the one that explains the most. */
export function allMoved(list: readonly Against[]): Face | null {
  if (list.length < 5) return null
  const fits = (m: Face, f: Face): boolean => Math.hypot(m.dx * m.off - f.dx * f.off, m.dy * m.off - f.dy * f.off) <= SAME_M
  const all = list.map((x) => x.main).filter((f) => f.off > SAME_M).map((m) => ({ m, n: list.filter((x) => fits(m, x.main)).length })).sort((a, b) => b.n - a.n)[0]
  return all && all.n / list.length >= 0.8 ? all.m : null
}

/** Of what stands, what has no line of the plan near: a partition nobody drew, a cupboard. As long pieces only. */
export function extra(plan: Pick<Plan, 'lines'>, standing: ArrayLike<number>, least = 0.6): Array<{ x: number; y: number; long: number }> {
  const on: number[] = []; for (let i = 0; i + 3 < plan.lines.length; i += 4) { const dx = plan.lines[i + 2] - plan.lines[i], dy = plan.lines[i + 3] - plan.lines[i + 1], n = Math.max(1, Math.round(Math.hypot(dx, dy) / 0.1)); for (let k = 0; k <= n; k++) on.push(plan.lines[i] + (dx * k) / n, plan.lines[i + 1] + (dy * k) / n) }
  const lines = new Points(on), left: number[] = []
  for (let i = 0; i < standing.length; i += 2) { let ok = false; lines.near(standing[i], standing[i + 1], REACH, (x, y) => { if (!ok && Math.hypot(x - standing[i], y - standing[i + 1]) < REACH) ok = true }); if (!ok) left.push(standing[i], standing[i + 1]) }
  const all = new Points(left), seen = new Set<string>(), out: Array<{ x: number; y: number; long: number }> = []
  for (let i = 0; i < left.length; i += 2) {
    const k0 = `${left[i]}|${left[i + 1]}`; if (seen.has(k0)) continue; seen.add(k0)
    const q = [[left[i], left[i + 1]]]; let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
    while (q.length) { const [x, y] = q.pop()!; x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); all.near(x, y, 0.15, (a, b) => { const k = `${a}|${b}`; if (!seen.has(k) && Math.hypot(a - x, b - y) < 0.15) { seen.add(k); q.push([a, b]) } }) }
    const long = Math.hypot(x1 - x0, y1 - y0); if (long >= least) out.push({ x: (x0 + x1) / 2, y: (y0 + y1) / 2, long })
  }
  return out.sort((a, b) => b.long - a.long)
}
