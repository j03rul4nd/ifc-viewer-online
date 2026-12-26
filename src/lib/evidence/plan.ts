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
  /** What has no storeys: of each thing, its outline from above. */
  each?: true
  origin: [number, number]
  /** x1, y1, x2, y2 of each line, around the origin. */
  lines: Float32Array
  /** Of each line, which element. */
  of: Uint16Array | Uint32Array
  /** `d`: the version it comes from, when the plan is of several disciplines. */
  elements: Array<{ g: string; n: string; c: string; d?: string; /** What it is, when the class says too little. */ k?: string; /** The support, span or stretch it belongs to, and what that is. */ part?: string; pk?: string }>
}

/** The storeys of a file, from the lowest. Two with one name are told apart by their height. */
export type CountedStorey = Storey & { /** Elements on it. */ n: number }
export function storeysOf(file: Pick<ReadFile, 'elements'>): CountedStorey[] {
  const by = new Map<string, CountedStorey>()
  for (const e of file.elements) {
    if (e.z === null) continue
    const k = `${e.s}|${e.z.toFixed(2)}`, s = by.get(k)
    if (s) s.n++; else by.set(k, { key: e.s, name: e.s, z: e.z, n: 1 })
  }
  const all = [...by.values()].sort((a, b) => a.z - b.z), times = new Map<string, number>()
  for (const s of all) times.set(s.name, (times.get(s.name) ?? 0) + 1)
  return all.map((s) => (s.name && times.get(s.name) === 1 ? s : { ...s, key: `${s.name}|${s.z.toFixed(2)}` }))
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

/**
 * Its outline seen from above: the edges that only one of the triangles that look
 * up has. A cut at one height leaves a splinter of a deck that slopes. Triangles
 * have y up and z to the south.
 */
export function fromAbove(p: Float32Array, out: number[]): void {
  const once = new Map<string, [number, number, number, number] | null>(), key = (i: number): string => `${Math.round(p[i] * 1000)},${Math.round(p[i + 1] * 1000)},${Math.round(p[i + 2] * 1000)}`
  for (let i = 0; i + 8 < p.length; i += 9) {
    const up = (p[i + 5] - p[i + 2]) * (p[i + 6] - p[i]) - (p[i + 3] - p[i]) * (p[i + 8] - p[i + 2]), size = Math.hypot((p[i + 4] - p[i + 1]) * (p[i + 8] - p[i + 2]) - (p[i + 5] - p[i + 2]) * (p[i + 7] - p[i + 1]), up, (p[i + 3] - p[i]) * (p[i + 7] - p[i + 1]) - (p[i + 4] - p[i + 1]) * (p[i + 6] - p[i]))
    if (!(up > size * 0.05)) continue
    const k = [key(i), key(i + 3), key(i + 6)]
    for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { if (k[a] === k[b]) continue; const id = k[a] < k[b] ? `${k[a]}|${k[b]}` : `${k[b]}|${k[a]}`; once.set(id, once.has(id) ? null : [p[i + a * 3], 0 - p[i + a * 3 + 2], p[i + b * 3], 0 - p[i + b * 3 + 2]]) }
  }
  for (const e of once.values()) if (e) out.push(...e)
}
/** Where people are on what has no storeys: on it. Nearly all of it is below, and a lamp post is not. */
const UPPER = 0.9
/**
 * A bridge, a road, a square: what has no storeys has one plan, of everything it
 * has, and of each thing its outline from above. Cut at one height there would be
 * the supports or the deck, and never both. Null: there is nothing to draw.
 */
export function wholeOf(file: ReadFile): { storey: CountedStorey; plan: Plan } | null {
  const { elements, positions, offsets, origins } = file, use = elements.flatMap((e, i) => (offsets[i + 1] > offsets[i] && !SKIP_CATEGORIES.test(e.c) ? [i] : [])); if (!use.length) return null
  const O: [number, number] = [Math.round(origins[use[0] * 3]), Math.round(-origins[use[0] * 3 + 2])], lines: number[] = [], of: number[] = [], kept: Plan['elements'] = [], tops: number[] = [], names = new Map<string, number>()
  for (const i of use) {
    let low = Infinity, high = -Infinity; for (let k = offsets[i] + 1; k < offsets[i + 1]; k += 3) { if (positions[k] < low) low = positions[k]; if (positions[k] > high) high = positions[k] }
    tops.push(high + origins[i * 3 + 1]); const e = elements[i], seg: number[] = [], dx = origins[i * 3] - O[0], dy = -origins[i * 3 + 2] - O[1]; if (e.of) names.set(e.of, (names.get(e.of) ?? 0) + 1)
    // What has nothing that looks up, a sheet standing, is cut by its middle.
    const own = positions.subarray(offsets[i], offsets[i + 1]); fromAbove(own, seg); if (!seg.length) sliceTriangles(own, { kind: 'plan', y: (low + high) / 2 }, seg); if (!seg.length) continue
    for (let k = 0; k < seg.length; k += 4) { lines.push(seg[k] + dx, seg[k + 1] + dy, seg[k + 2] + dx, seg[k + 3] + dy); of.push(kept.length) }
    kept.push({ g: e.g, n: e.n, c: e.c, ...(e.k ? { k: e.k } : {}), ...(e.part ? { part: e.part } : {}), ...(e.pk ? { pk: e.pk } : {}) })
  }
  if (!lines.length) return null
  const name = [...names].sort((a, b) => b[1] - a[1])[0]?.[0] ?? '', z = tops.sort((a, b) => a - b)[Math.floor((tops.length - 1) * UPPER)], storey: CountedStorey = { key: name || WHOLE, name, z, n: use.length }
  return { storey, plan: { v: 1, storey, cut: 0, each: true, origin: O, lines: Float32Array.from(lines), of: kept.length > 65535 ? Uint32Array.from(of) : Uint16Array.from(of), elements: kept } }
}
/** Its key when nobody gave it a name. */
export const WHOLE = 'whole'

/** Two disciplines write the height of one floor with a few centimetres of difference: the bare slab, or the finished one. */
const SAME_FLOOR_M = 0.4

/**
 * The storeys of the project: the ones of all its disciplines, each floor once.
 * It is called as most elements call it. `of`: the storey of each file, or null
 * when that discipline has no such floor.
 */
export type Floor = Storey & { of: Array<Storey | null> }
export function floorsOf(files: ReadonlyArray<readonly CountedStorey[]>): Floor[] {
  const all = files.flatMap((f, k) => f.map((s) => ({ s, k, n: s.n }))).sort((a, b) => a.s.z - b.s.z || a.k - b.k)
  const floors: Array<typeof all> = []
  for (const x of all) {
    const last = floors[floors.length - 1]
    // Never two of the same file in one: that file says that they are two floors.
    if (last && x.s.z - last[0].s.z <= SAME_FLOOR_M && !last.some((y) => y.k === x.k)) last.push(x); else floors.push([x])
  }
  const out = floors.map((l) => { const best = [...l].sort((a, b) => b.n - a.n || a.k - b.k)[0].s; return { key: best.key, name: best.name, z: best.z, of: files.map((_, k) => l.find((x) => x.k === k)?.s ?? null) } })
  const times = new Map<string, number>()
  for (const f of out) times.set(f.key, (times.get(f.key) ?? 0) + 1)
  return out.map((f) => (times.get(f.key) === 1 ? f : { ...f, key: `${f.name}|${f.z.toFixed(2)}` }))
}

/** The plans of one floor, one for each discipline, as one. */
export function joinPlans(storey: Storey, plans: ReadonlyArray<{ d: string; plan: Plan }>): Plan {
  // What is only a box is worth nothing next to one that was cut.
  const cut = plans.filter((x) => x.plan.cut !== null), use = cut.length ? cut : plans.filter((x) => x.plan.lines.length), first = use[0]?.plan
  if (!first) return { v: 1, storey, cut: null, origin: [0, 0], lines: new Float32Array(0), of: new Uint16Array(0), elements: [] }
  const lines = new Float32Array(use.reduce((n, x) => n + x.plan.lines.length, 0)), of = new Uint32Array(lines.length / 4), elements: Plan['elements'] = []
  let at = 0
  for (const { d, plan } of use) {
    const dx = plan.origin[0] - first.origin[0], dy = plan.origin[1] - first.origin[1], from = elements.length
    for (let i = 0; i < plan.lines.length; i += 2) { lines[at + i] = plan.lines[i] + dx; lines[at + i + 1] = plan.lines[i + 1] + dy }
    for (let i = 0; i < plan.of.length; i++) of[at / 4 + i] = plan.of[i] + from
    for (const e of plan.elements) elements.push({ ...e, d })
    at += plan.lines.length
  }
  return { v: 1, storey, cut: first.cut, ...(use.every((x) => x.plan.each) ? { each: true as const } : {}), origin: first.origin, lines, of, elements }
}

/** Corners of what is drawn, in metres of the project. */
export function boundsOf(p: Plan, /** Only these elements. */ only?: (e: Plan['elements'][number]) => boolean): { x0: number; y0: number; x1: number; y1: number } | null {
  if (!p.lines.length) return null
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (let i = 0; i < p.lines.length; i += 2) {
    if (only && !only(p.elements[p.of[i >> 2]])) continue
    const x = p.lines[i], y = p.lines[i + 1]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y
  }
  if (x0 > x1) return null
  return { x0: x0 + p.origin[0], y0: y0 + p.origin[1], x1: x1 + p.origin[0], y1: y1 + p.origin[1] }
}
const STANDS = /^IFC(WALL|COLUMN|CURTAINWALL|DOOR|WINDOW|STAIR)/
/** What the building itself takes, without the land around it; all of it when nothing stands. */
export const buildingOf = (p: Plan): ReturnType<typeof boundsOf> => (p.each ? null : boundsOf(p, (e) => STANDS.test(e.c))) ?? boundsOf(p)
/** Metres from a point to what is drawn: x1, y1, x2, y2 of each line. */
export function awayFrom(lines: ArrayLike<number>, { x, y }: { x: number; y: number }): number {
  let best = Infinity
  for (let i = 0; i + 3 < lines.length; i += 4) { const a = lines[i], b = lines[i + 1], u = lines[i + 2] - a, v = lines[i + 3] - b, l = u * u + v * v, s = l ? Math.max(0, Math.min(1, ((x - a) * u + (y - b) * v) / l)) : 0; best = Math.min(best, Math.hypot(x - a - u * s, y - b - v * s)) }
  return best
}
