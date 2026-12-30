// ─── The corners that photos are taken from ──────────────────────────────────
// Whoever goes round a site stops every week at the same corner. Those photos
// are one place, and not a hundred dots (docs/PHOTOS_SAME_PLACE.md, "How it is
// counted"). Pure: where a photo is does not change, only how it is drawn.

import type { PlanPoint } from '../types'

/** Middles nearer than this, in metres, are one place; and no photo of it ends farther than this from its middle. */
export const JOIN_M = 1.5
/** Photos nearer than this are one point to begin with: a hundred that were put with one press are not five thousand pairs. */
const SAME_M = 0.02

export interface Stood {
  id: string
  /** Its level. */
  level: string
  at: PlanPoint
  /** Metres its place may be off. Null: nobody knows. */
  margin: number | null
  /** On the clock of its camera. Null: nobody knows. */
  when: string | null
  /** Degrees clockwise from the y of the project. Null: nobody knows. */
  look: number | null
  /** It sees all around. */
  around?: true
}
export interface Viewpoint {
  level: string
  centre: PlanPoint
  /** From the oldest to the newest; the ones without a date at the end. */
  list: Stood[]
  /** The one on its face: the newest. */
  last: string
  /** Metres between the two that are farthest. */
  wide: number
  /** The ones whose place may be off by more than what joins them. `m`: by how much, the worst. Null: of some nobody knows. */
  loose: { n: number; m: number | null }
}

interface Knot { x: number; y: number; list: Stood[]; turn: number }
interface Pair { d: number; a: number; b: number; ta: number; tb: number }

/** The nearest pair first; equal ones in the order that they were put. */
class Heap {
  private l: Pair[] = []
  get size(): number { return this.l.length }
  private less(i: number, j: number): boolean { const p = this.l[i], q = this.l[j]; return p.d !== q.d ? p.d < q.d : p.a !== q.a ? p.a < q.a : p.b < q.b }
  private swap(i: number, j: number): void { const p = this.l[i]; this.l[i] = this.l[j]; this.l[j] = p }
  put(p: Pair): void { this.l.push(p); for (let i = this.l.length - 1; i > 0;) { const up = (i - 1) >> 1; if (!this.less(i, up)) break; this.swap(i, up); i = up } }
  take(): Pair {
    const top = this.l[0], end = this.l.pop()!
    if (this.l.length) { this.l[0] = end; for (let i = 0; ;) { let k = i; for (const c of [2 * i + 1, 2 * i + 2]) if (c < this.l.length && this.less(c, k)) k = c; if (k === i) break; this.swap(i, k); i = k } }
    return top
  }
}

const older = (a: Stood, b: Stood): number => { const x = a.when ?? '9', y = b.when ?? '9'; return x < y ? -1 : x > y ? 1 : a.id < b.id ? -1 : 1 }

function onLevel(all: readonly Stood[]): Knot[] {
  const first = new Map<string, Knot>(), knots: Knot[] = []
  // The same photos give the same places, whatever the order they came in.
  for (const s of [...all].sort((a, b) => (a.id < b.id ? -1 : 1))) {
    const k = `${Math.round(s.at.x / SAME_M)}|${Math.round(s.at.y / SAME_M)}`, had = first.get(k)
    if (had) had.list.push(s); else { const n = { x: s.at.x, y: s.at.y, list: [s], turn: 0 }; first.set(k, n); knots.push(n) }
  }
  for (const n of knots) if (n.list.length > 1) { n.x = n.list.reduce((v, s) => v + s.at.x, 0) / n.list.length; n.y = n.list.reduce((v, s) => v + s.at.y, 0) / n.list.length }
  const cells = new Map<string, Set<number>>(), cell = (x: number, y: number): string => `${Math.floor(x / JOIN_M)}|${Math.floor(y / JOIN_M)}`
  const lay = (i: number): void => { const k = cell(knots[i].x, knots[i].y), s = cells.get(k); if (s) s.add(i); else cells.set(k, new Set([i])) }
  const heap = new Heap()
  /** Its pairs with the ones around; `from`: only with those before it, so that each pair comes once. */
  const pairs = (i: number, from = false): void => {
    const n = knots[i], cx = Math.floor(n.x / JOIN_M), cy = Math.floor(n.y / JOIN_M)
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (const j of cells.get(`${cx + dx}|${cy + dy}`) ?? []) {
      if (j === i || (from && j > i)) continue
      const m = knots[j], d = Math.hypot(n.x - m.x, n.y - m.y)
      if (d <= JOIN_M) heap.put({ d, a: Math.min(i, j), b: Math.max(i, j), ta: knots[Math.min(i, j)].turn, tb: knots[Math.max(i, j)].turn })
    }
  }
  knots.forEach((_, i) => lay(i)); knots.forEach((_, i) => pairs(i, true))
  while (heap.size) {
    const { a, b, ta, tb } = heap.take(), p = knots[a], q = knots[b]
    if (p.turn !== ta || q.turn !== tb) continue
    const n = p.list.length + q.list.length, x = (p.x * p.list.length + q.x * q.list.length) / n, y = (p.y * p.list.length + q.y * q.list.length) / n
    if ([p, q].some((k) => k.list.some((s) => Math.hypot(s.at.x - x, s.at.y - y) > JOIN_M))) continue
    cells.get(cell(p.x, p.y))?.delete(a); cells.get(cell(q.x, q.y))?.delete(b)
    knots[a] = { x, y, list: [...p.list, ...q.list], turn: ta + 1 }; knots[b] = { ...q, list: [], turn: -1 }
    lay(a); pairs(a)
  }
  return knots.filter((k) => k.list.length)
}

function widest(l: readonly Stood[], c: PlanPoint): number {
  // Past this, twice the farthest from the middle: it is a word on a line, and not a measure.
  if (l.length > 1500) return 2 * l.reduce((m, s) => Math.max(m, Math.hypot(s.at.x - c.x, s.at.y - c.y)), 0)
  let w = 0
  for (let i = 0; i < l.length; i++) for (let j = 0; j < i; j++) w = Math.max(w, Math.hypot(l[i].at.x - l[j].at.x, l[i].at.y - l[j].at.y))
  return w
}

/** All of them, also the ones with a single photo. */
export function viewpointsOf(all: readonly Stood[]): Viewpoint[] {
  const levels = new Map<string, Stood[]>()
  for (const s of all) { if (!Number.isFinite(s.at.x) || !Number.isFinite(s.at.y)) continue; const l = levels.get(s.level); if (l) l.push(s); else levels.set(s.level, [s]) }
  return [...levels].flatMap(([level, l]) => onLevel(l).map((k): Viewpoint => {
    const list = [...k.list].sort(older), dated = list.filter((s) => s.when), off = list.filter((s) => s.margin === null || s.margin > JOIN_M), centre = { x: k.x, y: k.y }
    return { level, centre, list, last: (dated[dated.length - 1] ?? list[list.length - 1]).id, wide: widest(list, centre), loose: { n: off.length, m: off.some((s) => s.margin === null) ? null : off.reduce((m, s) => Math.max(m, s.margin!), 0) } }
  }))
}
