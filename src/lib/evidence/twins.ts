// ─── The same column in two models ───────────────────────────────────────────
// The architect draws the columns and so does the engineer. Where each one has
// them is kept with every model (`FitFacts.marks`), so they are compared without
// a search. Which of the two is right is not known here: it is said that they
// differ and by how much. Pure.

import { MOST, type Mark } from './fit-read'
import { TWIN_SLACK } from '../workspace/round-clash/design'

export type Post = Mark
export interface Apart { a: Post; b: Post; /** Metres, and from `a` to `b` on the plan. */ by: number; dx: number; dy: number }
export interface Twins { same: number; apart: Apart[]; /** Pairs of another section, and neither is inside the other. If they agree cannot be said. */ unlike: number; /** With nothing near in the other one, and it has columns at that height and around. */ onlyA: Post[]; onlyB: Post[] }

/** Farther than this it is another column. */
const REACH_M = 0.5
/** With fewer columns, or less in common, the two do not draw the same thing. */
const LEAST = 4, COMMON = 0.5

const half = (p: Mark, deg: number): [number, number] => { const t = ((p.a - deg) * Math.PI) / 180, c = Math.abs(Math.cos(t)), s = Math.abs(Math.sin(t)); return [(p.l * c + p.w * s) / 2, (p.l * s + p.w * c) / 2] }
/** How far the smaller one sticks out of the bigger one: the lined column holds the bare one. */
function out(a: Mark, b: Mark): number {
  const [big, small] = a.l * a.w >= b.l * b.w ? [a, b] : [b, a], t = (-big.a * Math.PI) / 180, x = small.x - big.x, y = small.y - big.y
  const u = Math.abs(x * Math.cos(t) - y * Math.sin(t)), v = Math.abs(x * Math.sin(t) + y * Math.cos(t)), [p, q] = half(small, big.a)
  return Math.hypot(Math.max(0, u + p - big.l / 2), Math.max(0, v + q - big.w / 2))
}
/** The same section. A lining cut by its wall, half a round one, says nothing of where the column is: on a real hospital 81 of 282 were like that. */
const alike = (a: Mark, b: Mark): boolean => Math.abs(a.l - b.l) <= 0.03 && Math.abs(a.w - b.w) <= 0.03
/** Only the biggest were kept: one that is not there may be one that was left out. */
const cut = (l: readonly Mark[]): boolean => l.filter((m) => m.k === 'column').length >= MOST.column
const shared = (a: Mark, b: Mark): number => Math.min(a.z + a.h / 2, b.z + b.h / 2) - Math.max(a.z - a.h / 2, b.z - b.h / 2)

/** Null: they do not both draw the columns, and nothing is said. */
export function twinsOf(A: readonly Mark[], B: readonly Mark[]): Twins | null {
  const columns = (l: readonly Mark[]): Post[] => l.filter((m) => m.k === 'column' && !!m.g), a = columns(A), b = columns(B); if (Math.min(a.length, b.length) < LEAST) return null
  const cell = new Map<string, number[]>(), key = (x: number, y: number): string => `${Math.floor(x)}|${Math.floor(y)}`
  b.forEach((p, i) => { const k = key(p.x, p.y), l = cell.get(k); if (l) l.push(i); else cell.set(k, [i]) })
  const near: Array<{ i: number; j: number; d: number }> = []
  a.forEach((p, i) => { for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) for (const j of cell.get(key(p.x + u, p.y + v)) ?? []) { const q = b[j], d = Math.hypot(p.x - q.x, p.y - q.y); if (d <= REACH_M && shared(p, q) >= Math.min(p.h, q.h) / 2) near.push({ i, j, d }) } })
  near.sort((p, q) => p.d - q.d || p.i - q.i || p.j - q.j)
  // One cuts it by storeys and the other does not: the whole one is the pair of each piece, and never of two at one height.
  const ofA = new Map<number, number[]>(), ofB = new Map<number, number[]>(), pairs: typeof near = [], free = (had: readonly number[], l: readonly Post[], m: Post): boolean => had.every((k) => shared(l[k], m) < Math.min(l[k].h, m.h) / 2)
  for (const p of near) { const x = ofA.get(p.i) ?? [], y = ofB.get(p.j) ?? []; if (!free(x, b, b[p.j]) || !free(y, a, a[p.i])) continue; ofA.set(p.i, [...x, p.j]); ofB.set(p.j, [...y, p.i]); pairs.push(p) }
  if (Math.min(ofA.size / a.length, 1) < COMMON && ofB.size / b.length < COMMON) return null
  let unlike = 0
  const apart = pairs.flatMap(({ i, j, d }): Apart[] => { if (out(a[i], b[j]) <= TWIN_SLACK) return []; if (!alike(a[i], b[j])) { unlike++; return [] } return [{ a: a[i], b: b[j], by: d, dx: b[j].x - a[i].x, dy: b[j].y - a[i].y }] })
  /** A model of the basement says nothing of the columns of the attic. */
  const reach = (l: readonly Post[]) => { let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity; for (const m of l) { x0 = Math.min(x0, m.x); x1 = Math.max(x1, m.x); y0 = Math.min(y0, m.y); y1 = Math.max(y1, m.y); z0 = Math.min(z0, m.z - m.h / 2); z1 = Math.max(z1, m.z + m.h / 2) } return (m: Post): boolean => m.x >= x0 - 1 && m.x <= x1 + 1 && m.y >= y0 - 1 && m.y <= y1 + 1 && m.z >= z0 && m.z <= z1 }
  const inA = reach(a), inB = reach(b)
  return { same: pairs.length - apart.length - unlike, unlike, apart: apart.sort((p, q) => q.by - p.by), onlyA: cut(B) ? [] : a.filter((m, i) => !ofA.has(i) && inB(m)), onlyB: cut(A) ? [] : b.filter((m, j) => !ofB.has(j) && inA(m)) }
}
