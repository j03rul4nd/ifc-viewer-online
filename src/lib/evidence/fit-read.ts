// ─── What is needed of a file to know if it fits with the others ─────────────
// Pure. Where its walls, columns and slabs are and how they are turned, what it
// declares, and what is lost far away. Small enough to be kept: two files are
// compared without opening them again. In metres of the project, IFC axes.

import type { ScanFacts } from '../federation-scan'
import { twinFamily } from '../workspace/round-clash/design'
import type { ReadFile } from '../workspace/round-clash/read'

/** A piece of the building that more than one discipline may draw. `l` ≥ `w`: sides of its footprint; `a`: where `l` runs, degrees 0–180. */
export interface Mark { k: string; x: number; y: number; z: number; l: number; w: number; h: number; a: number; /** Only of what its file calls a column, and not of the mullions of a façade: its GlobalId and its name. The ones kept before do not have them. */ g?: string; n?: string }
export type Declared = Pick<ScanFacts, 'unitName' | 'toMetres' | 'mapConversion' | 'site' | 'trueNorthDeg' | 'grid'>
export interface FitFacts {
  v: 1
  marks: Mark[]
  /** x0 y0 z0 x1 y1 z1 of what is built, without what is lost. Null: nothing has a shape. */
  box: [number, number, number, number, number, number] | null
  /** What is so far from the rest that it is not where it should be. */
  lost: Array<{ g: string; n: string; c: string; /** Metres to the rest. */ far: number }>
  elements: number
  /** Metres of straight pieces by how they are turned, whole degrees 0–89: also a model of pipes says how it is turned. */
  turned: number[]
  said: Declared
}

/** So many of each family, the biggest first: enough to compare, small to keep. */
export const MOST: Record<string, number> = { column: 1200, wall: 1500, frame: 500, slab: 300, base: 200, stair: 60 }
const mm = (v: number): number => Math.round(v * 1000) / 1000 + 0

/** Sides and turn of the smallest rectangle around some points of a plan. */
export function footprint(p: ArrayLike<number>): { x: number; y: number; l: number; w: number; a: number } {
  const seen = new Set<string>(), pts: Array<[number, number]> = []
  for (let i = 0; i < p.length; i += 2) { const k = `${Math.round(p[i] * 1000)},${Math.round(p[i + 1] * 1000)}`; if (!seen.has(k)) { seen.add(k); pts.push([p[i], p[i + 1]]) } }
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const turn = (o: number[], a: number[], b: number[]): number => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
  const half = (l: Array<[number, number]>): Array<[number, number]> => { const h: Array<[number, number]> = []; for (const q of l) { while (h.length > 1 && turn(h[h.length - 2], h[h.length - 1], q) <= 1e-9) h.pop(); h.push(q) } h.pop(); return h }
  const hull = pts.length < 3 ? pts : [...half(pts), ...half([...pts].reverse())]
  let best = { x: 0, y: 0, l: 0, w: 0, a: 0 }, least = Infinity
  for (let i = 0; i < hull.length; i++) {
    const [p0, p1] = [hull[i], hull[(i + 1) % hull.length]], len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1])
    if (len < 1e-4) continue
    const c = (p1[0] - p0[0]) / len, s = (p1[1] - p0[1]) / len; let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity
    for (const [x, y] of hull) { const u = x * c + y * s, v = y * c - x * s; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v) }
    const area = (u1 - u0) * (v1 - v0)
    if (area >= least - 1e-7) continue
    least = area
    const u = (u0 + u1) / 2, v = (v0 + v1) / 2, long = u1 - u0 >= v1 - v0, a = Math.atan2(s, c) * 180 / Math.PI + (long ? 0 : 90)
    best = { x: u * c - v * s, y: u * s + v * c, l: long ? u1 - u0 : v1 - v0, w: long ? v1 - v0 : u1 - u0, a: ((a % 180) + 180) % 180 }
  }
  return hull.length === 1 ? { ...best, x: hull[0][0], y: hull[0][1] } : best
}

/** Lost: a few, with an empty space around them bigger than all the rest. */
export function lostOf(boxes: Float64Array): Set<number> {
  const n = boxes.length / 6, left = new Set(Array.from({ length: n }, (_, i) => i)), out = new Set<number>(), few = Math.max(1, Math.floor(n * 0.005))
  if (n < 20) return out
  for (let again = true; again;) {
    again = false
    for (const k of [0, 1, 2]) {
      const l = [...left].sort((a, b) => boxes[a * 6 + k] - boxes[b * 6 + k]); let end = -Infinity
      for (let i = 0; i < l.length; i++) {
        const from = boxes[l[i] * 6 + k], gap = from - end
        if (i && gap > 50) {
          const low = i <= few, high = l.length - i <= few, rest = low ? l.slice(i) : l.slice(0, i), span = rest.reduce((m, e) => Math.max(m, boxes[e * 6 + k + 3]), -Infinity) - boxes[rest[0] * 6 + k]
          if ((low || high) && gap > span) { for (const e of low ? l.slice(0, i) : l.slice(i)) { left.delete(e); out.add(e) } again = true; break }
        }
        end = Math.max(end, boxes[l[i] * 6 + k + 3])
      }
      if (again) break
    }
    if (out.size > few) return new Set()
  }
  return out
}

export function fitFactsOf(file: ReadFile, said: Declared): FitFacts {
  const n = file.elements.length, boxes = new Float64Array(n * 6), { positions: p, offsets: o, origins: g } = file
  for (let i = 0; i < n; i++) {
    const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]
    // Scene axes to IFC ones: x, −z, y.
    for (let q = o[i]; q < o[i + 1]; q += 3) { const v = [p[q], -p[q + 2], p[q + 1]]; for (let k = 0; k < 3; k++) { if (v[k] < b[k]) b[k] = v[k]; if (v[k] > b[k + 3]) b[k + 3] = v[k] } }
    const at = [g[i * 3], -g[i * 3 + 2], g[i * 3 + 1]]; for (let k = 0; k < 6; k++) boxes[i * 6 + k] = b[k] + at[k % 3]
  }
  const lost = lostOf(boxes), box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity], by = new Map<string, Mark[]>(), turned = new Array<number>(90).fill(0)
  for (let i = 0; i < n; i++) {
    if (lost.has(i) || !Number.isFinite(boxes[i * 6])) continue
    for (let k = 0; k < 3; k++) { box[k] = Math.min(box[k], boxes[i * 6 + k]); box[k + 3] = Math.max(box[k + 3], boxes[i * 6 + k + 3]) }
    const family = twinFamily(file.elements[i].c); if (!family && o[i + 1] - o[i] > 9000) continue
    const flat = new Float64Array(((o[i + 1] - o[i]) / 3) * 2); for (let q = o[i], w = 0; q < o[i + 1]; q += 3) { flat[w++] = p[q]; flat[w++] = -p[q + 2] }
    const f = footprint(flat), high = boxes[i * 6 + 5] - boxes[i * 6 + 2]; if (f.l >= 1 && f.l > 3 * f.w) turned[Math.round(f.a) % 90] += Math.min(f.l, 20)
    if (!family) continue
    const k = family === 'frame' && high > 1.5 && high > 1.5 * f.l ? 'column' : family; by.set(k, [...(by.get(k) ?? []), { k, x: mm(f.x + g[i * 3]), y: mm(f.y - g[i * 3 + 2]), z: mm((boxes[i * 6 + 2] + boxes[i * 6 + 5]) / 2), l: mm(f.l), w: mm(f.w), h: mm(high), a: Math.round(f.a * 100) / 100, ...(k === 'column' && /^IFCCOLUMN/.test(file.elements[i].c) ? { g: file.elements[i].g, n: file.elements[i].n } : {}) }])
  }
  const size = (m: Mark): number => m.l * Math.max(m.w, 0.001) * Math.max(m.h, 0.001), marks = [...by].flatMap(([k, l]) => (l.length <= MOST[k] ? l : [...l].sort((a, b) => size(b) - size(a) || a.x - b.x || a.y - b.y || a.z - b.z).slice(0, MOST[k])))
  const away = (i: number): number => Math.hypot(...[0, 1, 2].map((k) => Math.max(0, boxes[i * 6 + k] - box[k + 3], box[k] - boxes[i * 6 + k + 3])))
  return { v: 1, marks, box: Number.isFinite(box[0]) ? (box.map(mm) as FitFacts['box']) : null, lost: [...lost].map((i) => ({ g: file.elements[i].g, n: file.elements[i].n, c: file.elements[i].c, far: Math.round(away(i)) })).sort((a, b) => b.far - a.far), elements: n, turned: turned.map((v) => Math.round(v * 10) / 10), said }
}
