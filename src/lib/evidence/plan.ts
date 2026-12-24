// ─── The plan of a storey, cut from the model ────────────────────────────────
// Pure. Every line knows the element it comes from: that is how a photo knows
// the wall it looks at. In metres of the project (x, y), around `origin` so that
// a model with map coordinates loses nothing.

import { sliceTriangles, SKIP_CATEGORIES } from '../drawing/plan-cut'
import type { ReadFile } from '../workspace/round-clash/read'
import type { Storey } from './types'

/** Height of the cut over the floor, and the others it tries when there is nothing there. */
export const CUT_M = [1.2, 0.6, 1.8] as const

export interface Plan {
  v: 1
  storey: Storey
  /** Metres over the storey where it was cut; null when there is nothing to cut and the lines are only the edges of what is on it. */
  cut: number | null
  origin: [number, number]
  /** x1, y1, x2, y2 of each line, around the origin. */
  lines: Float32Array
  /** Of each line, which element. */
  of: Uint16Array | Uint32Array
  elements: Array<{ g: string; n: string; c: string }>
}

/** The storeys of a file, from the lowest. Two with one name are told apart by their height. */
export function storeysOf(file: Pick<ReadFile, 'elements'>): Storey[] {
  const by = new Map<string, Storey & { n: number }>()
  for (const e of file.elements) {
    if (e.z === null) continue
    const k = `${e.s}|${e.z.toFixed(2)}`, s = by.get(k)
    if (s) s.n++; else by.set(k, { key: e.s, name: e.s, z: e.z, n: 1 })
  }
  const all = [...by.values()].sort((a, b) => a.z - b.z), times = new Map<string, number>()
  for (const s of all) times.set(s.name, (times.get(s.name) ?? 0) + 1)
  return all.map(({ n: _, ...s }) => (s.name && times.get(s.name) === 1 ? s : { ...s, key: `${s.name}|${s.z.toFixed(2)}` }))
}

/** `top`: height of the storey above, so that a low one is not cut through the next. */
export function planOf(file: ReadFile, storey: Storey, top: number | null = null): Plan {
  const { elements, positions, offsets, origins } = file, use = elements.map((e, i) => (offsets[i + 1] > offsets[i] && !SKIP_CATEGORIES.test(e.c) ? i : -1)).filter((i) => i >= 0)
  const first = use.find((i) => elements[i].z === storey.z) ?? use[0] ?? 0, O: [number, number] = [Math.round(origins[first * 3] ?? 0), Math.round(-(origins[first * 3 + 2] ?? 0))]
  const make = (draw: (i: number, out: number[]) => void, cut: number | null): Plan | null => {
    const lines: number[] = [], of: number[] = [], kept: Plan['elements'] = []
    for (const i of use) {
      const seg: number[] = []
      draw(i, seg)
      if (!seg.length) continue
      const e = elements[i], dx = origins[i * 3] - O[0], dy = -origins[i * 3 + 2] - O[1]
      for (let k = 0; k < seg.length; k += 4) { lines.push(seg[k] + dx, seg[k + 1] + dy, seg[k + 2] + dx, seg[k + 3] + dy); of.push(kept.length) }
      kept.push({ g: e.g, n: e.n, c: e.c })
    }
    return lines.length ? { v: 1, storey, cut, origin: O, lines: Float32Array.from(lines), of: kept.length > 65535 ? Uint32Array.from(of) : Uint16Array.from(of), elements: kept } : null
  }
  for (const h of CUT_M) {
    if (top !== null && storey.z + h >= top) continue
    const p = make((i, out) => sliceTriangles(positions.subarray(offsets[i], offsets[i + 1]), { kind: 'plan', y: storey.z + h - origins[i * 3 + 1] }, out), h)
    if (p) return p
  }
  // Nothing stands on it: the box of what it has, to know at least where it is.
  const box = make((i, out) => {
    if (elements[i].z !== storey.z) return
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
    for (let k = offsets[i]; k < offsets[i + 1]; k += 3) { const x = positions[k], y = -positions[k + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y }
    out.push(x0, y0, x1, y0, x1, y0, x1, y1, x1, y1, x0, y1, x0, y1, x0, y0)
  }, null)
  return box ?? { v: 1, storey, cut: null, origin: O, lines: new Float32Array(0), of: new Uint16Array(0), elements: [] }
}

/** Corners of what is drawn, in metres of the project. */
export function boundsOf(p: Plan): { x0: number; y0: number; x1: number; y1: number } | null {
  if (!p.lines.length) return null
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (let i = 0; i < p.lines.length; i += 2) { const x = p.lines[i], y = p.lines[i + 1]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y }
  return { x0: x0 + p.origin[0], y0: y0 + p.origin[1], x1: x1 + p.origin[0], y1: y1 + p.origin[1] }
}
