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
  near(x: number, y: number, r: number, f: (x: number, y: number, i: number) => void): void { const n = Math.ceil(r / this.step); for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) for (const i of this.at.get(this.key(x + a * this.step, y + b * this.step)) ?? []) f(this.p[i], this.p[i + 1], i) }
}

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
  faces.forEach((f, n) => {
    const parts = Math.max(1, Math.floor(f.l / STEP)), rows = new Map<number, Set<number>>(); for (const [a, o] of own[n]) { const b = Math.round(o / BIN), s = rows.get(b), k = Math.min(parts - 1, Math.floor(a / STEP)); if (s) s.add(k); else rows.set(b, new Set([k])) }
    const seenAt = (b: number): number => { const all = new Set<number>(); for (const q of [b - 1, b, b + 1]) for (const k of rows.get(q) ?? []) all.add(k); return all.size / parts }
    // The nearest that covers enough, and there the fullest.
    let b = [...rows.keys()].sort((p, q) => Math.abs(p) - Math.abs(q)).find((x) => seenAt(x) >= ENOUGH); if (b === undefined) return
    for (const x of [b - 1, b + 1]) if (seenAt(x) > seenAt(b)) b = x
    const at = own[n].filter(([, o]) => Math.abs(o - b! * BIN) <= BIN * 1.5).map(([, o]) => o).sort((p, q) => p - q), side = at[at.length >> 1], mx = f.x1 + (f.ux * f.l) / 2 - f.uy * side, my = f.y1 + (f.uy * f.l) / 2 + f.ux * side
    // Nobody sees the back of a wall through its front: where the front is shorter on the plan, by a wall that meets it, its rest was measured from the back, one thickness too much.
    let off = side; for (const o of faces) { if (o.g !== f.g || Math.abs(o.ux * f.uy - o.uy * f.ux) > 0.03) continue; const x = mx - o.x1, y = my - o.y1, along = x * o.ux + y * o.uy, sign = o.ux * f.ux + o.uy * f.uy > 0 ? 1 : -1, d = (y * o.ux - x * o.uy) * sign; if (along > -f.l / 2 && along < o.l + f.l / 2 && Math.abs(d) < Math.abs(off)) off = d }
    const face: Face = { off: Math.abs(off), dx: -f.uy * Math.sign(off), dy: f.ux * Math.sign(off), seen: seenAt(b), metres: f.l, at: { x: f.x1 + (f.ux * f.l) / 2, y: f.y1 + (f.uy * f.l) / 2 } }, had = out.get(f.g)
    if (had) had.push(face); else out.set(f.g, [face])
  })
  return [...out].map(([g, l]) => ({ g, faces: l, main: l.reduce((a, b) => (b.seen * b.metres > a.seen * a.metres ? b : a)) })).sort((a, b) => b.main.off - a.main.off)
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
