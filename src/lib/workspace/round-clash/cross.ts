// ─── The files of a project against each other ───────────────────────────────
// One fixed test set, so two runs can be compared: every side against every
// other, and copies inside each side. Same engine as the viewer's own clash
// panel (lib/clash/engine). What is drawn over something else BY DESIGN is not a
// clash (./design); it is left out and counted.

import { runClashTests, elementBoxes, type EngineTest } from '../../clash/engine'
import { DUPLICATE_TEST } from '../../clash/quality'
import { pairKey, TOLERANCE } from './basics'
import { depthOf, shapeOf, sharedDepth, solidOf, type Solid } from './depth'
import { byDesign, type DesignReason, type Tested } from './design'
import { shiftBetween, type MovedModel } from './moved'
import type { ReadFile } from './read'
import type { ClashElement, RoundClash } from './types'

export interface CrossSide { /** Index in `ClashRun.sides`. */ d: number; stream: string; file: ReadFile }
export interface Crossed {
  clashes: RoundClash[]
  byDesign: Partial<Record<DesignReason, number>>
  /** The ones left out by design, as [side, GlobalId, side, GlobalId]. */
  normal: Array<[number, string, number, string]>
  /** Pairs of sides whose models do not even meet: no clashes between them says nothing. */
  apart: Array<[number, number]>
  moved: MovedModel[]
}

const mid = (v: number[]): number => v.sort((a, b) => a - b)[v.length >> 1] ?? 0

/** The files around one origin, in whole metres, near the middle of the first one. */
export function together(sides: readonly CrossSide[]): { origin: [number, number, number]; positions: Float32Array; offsets: Uint32Array; from: Uint32Array } {
  const first = sides.find((s) => s.file.elements.length)?.file
  const axis = (k: number): number => (first ? Math.round(mid(first.elements.map((_, i) => first.origins[i * 3 + k]))) : 0)
  const origin: [number, number, number] = [axis(0), axis(1), axis(2)]
  const n = sides.reduce((s, x) => s + x.file.elements.length, 0), positions = new Float32Array(sides.reduce((s, x) => s + x.file.positions.length, 0))
  const offsets = new Uint32Array(n + 1), from = new Uint32Array(sides.length + 1)
  let at = 0, e = 0
  sides.forEach((s, k) => {
    from[k] = e
    const { positions: p, offsets: o, origins: g } = s.file
    for (let i = 0; i < s.file.elements.length; i++, e++) {
      offsets[e] = at
      const dx = g[i * 3] - origin[0], dy = g[i * 3 + 1] - origin[1], dz = g[i * 3 + 2] - origin[2]
      for (let q = o[i]; q < o[i + 1]; q += 3) { positions[at++] = p[q] + dx; positions[at++] = p[q + 1] + dy; positions[at++] = p[q + 2] + dz }
    }
  })
  from[sides.length] = e; offsets[n] = at
  return { origin, positions, offsets, from }
}

const round = (v: number): number => Math.round(v * 1000) / 1000 + 0

/**
 * Where two that cross are looked at. The engine gives the middle of two triangles that touch, and
 * those of a slab are as big as the slab: metres away from the pipe. What the two boxes share says
 * where; that point, only along the sides where they share much (a wall and a column, from floor to ceiling).
 */
export function spotOf(a: ArrayLike<number>, b: ArrayLike<number>, point: readonly number[]): { low: number[]; high: number[]; at: number[] } {
  const low = [0, 1, 2].map((k) => Math.max(a[k], b[k])), high = [0, 1, 2].map((k) => Math.min(a[k + 3], b[k + 3]))
  return { low, high, at: point.map((v, k) => (high[k] - low[k] <= 1 ? (low[k] + high[k]) / 2 : Math.min(high[k], Math.max(low[k], v)))) }
}

/** Most of the crossings between two models have to go before anybody says that one is out of place. */
const MOST_GONE = 0.6, LEAST_GONE = 5

export function cross(sides: readonly CrossSide[], o: { onProgress?: (f: number) => void; /** The second look, with a shift undone. */ again?: boolean } = {}): Crossed {
  const { origin, positions, offsets, from } = together(sides)
  const n = offsets.length - 1, all: Tested[] = [], side = new Uint16Array(n), group = new Int32Array(n), classIndex = new Int32Array(n)
  const classes = new Map<string, number>(), boxes = elementBoxes(positions, offsets)
  let groups = 0
  sides.forEach((s, k) => {
    let top = -1
    s.file.elements.forEach((x, i) => {
      const e = from[k] + i, key = `${k}:${x.c}`
      if (!classes.has(key)) classes.set(key, classes.size)
      // The side is in the class: a copy is looked for inside its own model.
      classIndex[e] = classes.get(key)!; side[e] = k; group[e] = x.group < 0 ? -1 : groups + x.group; top = Math.max(top, x.group)
      all.push({ ...x, d: s.d, stream: s.stream, box: boxes.subarray(e * 6, e * 6 + 6) })
    })
    groups += top + 1
  })
  const members = sides.map((_, k) => Uint32Array.from({ length: from[k + 1] - from[k] }, (_x, i) => from[k] + i))
  const tests: EngineTest[] = [], apart: Array<[number, number]> = []
  for (let a = 0; a < sides.length; a++) for (let b = a + 1; b < sides.length; b++) {
    tests.push({ id: `${a}:${b}`, kind: 'hard', tolerance: TOLERANCE, a: members[a], b: members[b] })
    if (members[a].length && members[b].length && !meet(boxes, from, a, b)) apart.push([sides[a].d, sides[b].d])
  }
  const found = runClashTests({ positions, offsets, modelIndex: side, group, classIndex, duplicates: Uint32Array.from({ length: n }, (_x, i) => i), tests },
    (p) => o.onProgress?.(p.test === DUPLICATE_TEST ? 0.02 : (tests.findIndex((t) => t.id === p.test) + (p.total ? p.done / p.total : 1)) / Math.max(1, tests.length)))

  // A column both have is joined to its beams in the model of the structure: that the
  // architect's one meets those same beams is that joint again, not a clash.
  const twins = new Map<number, number[]>(), TOUCH = 0.05
  for (const c of found) if (c.test !== DUPLICATE_TEST && byDesign(all[c.a], all[c.b]) === 'twice') for (const [x, y] of [[c.a, c.b], [c.b, c.a]]) twins.set(x, [...(twins.get(x) ?? []), y])
  const near = (a: ArrayLike<number>, b: ArrayLike<number>): boolean => [0, 1, 2].every((k) => a[k] <= b[k + 3] + TOUCH && b[k] <= a[k + 3] + TOUCH)
  const joint = (x: number, y: number): boolean => (twins.get(x) ?? []).some((t) => side[t] === side[y] && near(all[t].box, all[y].box))

  const solids = new Map<number, Solid | null>()
  const solid = (e: number): Solid | null => { let s = solids.get(e); if (s === undefined) { s = solidOf(positions.subarray(offsets[e], offsets[e + 1])); solids.set(e, s) } return s }

  const shapes = new Map<number, ReturnType<typeof shapeOf>>(), raw = (e: number): Float32Array => positions.subarray(offsets[e], offsets[e + 1])
  const shape = (e: number, s: Solid): ReturnType<typeof shapeOf> => { let x = shapes.get(e); if (!x) { x = shapeOf(raw(e), s); shapes.set(e, x) } return x }
  /** With an opening in one of the two, what they share is looked at: the pipe may go through it. */
  const deep = (i: number, j: number, a: Solid, b: Solid): number => { const most = depthOf(a, b), p = shape(i, a), q = shape(j, b); return (p.hollow || q.hollow) && p.closed && q.closed ? sharedDepth({ t: raw(i), solid: a }, { t: raw(j), solid: b }, most) : most }

  const left: Partial<Record<DesignReason, number>> = {}, seen = new Set<string>(), clashes: RoundClash[] = [], normal: Crossed['normal'] = []
  for (const c of found) {
    const copy = c.test === DUPLICATE_TEST, [i, j] = all[c.a].d <= all[c.b].d ? [c.a, c.b] : [c.b, c.a], a = all[i], b = all[j]
    // Same assembly, or the same element twice in the list.
    if (copy && group[i] >= 0 && group[i] === group[j]) continue
    const key = `${Math.min(i, j)}:${Math.max(i, j)}`
    if (seen.has(key)) continue
    seen.add(key)
    const one = copy ? null : solid(i), other = copy ? null : solid(j), depth = one && other ? Math.min(c.depth, deep(i, j, one, other)) : c.depth
    // On its boxes it crossed; on its own sides it only touches.
    if (!copy && depth < TOLERANCE) continue
    const why = copy ? null : byDesign(a, b) ?? (joint(i, j) || joint(j, i) ? 'twice' : null)
    if (why) { left[why] = (left[why] ?? 0) + 1; normal.push([a.d, a.g, b.d, b.g]); continue }
    const { low, high, at: [x, y, z] } = spotOf(a.box, b.box, c.point)
    const far = [0, 1, 2].map((k) => (b.box[k] + b.box[k + 3] - a.box[k] - a.box[k + 3]) / 2)
    clashes.push({ a: shown(a), b: shown(b), kind: copy ? 'duplicate' : 'hard', ...(copy ? {} : { depth: round(depth), mid: round((low[1] + high[1]) / 2 + origin[1]) }), at: [round(x + origin[0]), round(-(z + origin[2])), round(y + origin[1])], rel: [round(far[0]), round(-far[2]), round(far[1])], ...(copy ? {} : { size: [0, 1, 2].map((k) => round(high[k] - low[k])).sort((p, q) => q - p) as [number, number, number] }) })
  }
  // Always in the same order, whatever the engine did: the deepest first.
  clashes.sort((p, q) => (q.depth ?? 0) - (p.depth ?? 0) || (pairKey(p) < pairKey(q) ? -1 : 1))
  const moved: MovedModel[] = []
  if (!o.again) for (let a = 0; a < sides.length; a++) for (let b = a + 1; b < sides.length; b++) {
    const mine = clashes.map((_, i) => i).filter((i) => clashes[i].kind === 'hard' && clashes[i].a.d === sides[a].d && clashes[i].b.d === sides[b].d)
    if (mine.length < LEAST_GONE) continue
    const shift = shiftBetween(all.slice(from[a], from[a + 1]), all.slice(from[b], from[b + 1]))
    if (!shift) continue
    const file = sides[b].file, back = { ...sides[b], file: { ...file, origins: file.origins.map((v, i) => v - shift.by[i % 3]) } }
    const still = new Set(cross([sides[a], back], { again: true }).clashes.map(pairKey)), gone = mine.filter((i) => !still.has(pairKey(clashes[i])))
    const [x, y, z] = shift.by
    if (gone.length >= LEAST_GONE && gone.length >= mine.length * MOST_GONE) moved.push({ a: sides[a].d, b: sides[b].d, by: [round(x), round(-z), round(y)], twins: shift.twins, clashes: gone })
  }
  return { clashes, byDesign: left, normal, apart, moved }
}

/** Whether the boxes around two whole sides touch. */
function meet(boxes: Float32Array, from: Uint32Array, a: number, b: number): boolean {
  const all = [a, b].map((k) => {
    const o = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]
    for (let e = from[k]; e < from[k + 1]; e++) for (let q = 0; q < 3; q++) { o[q] = Math.min(o[q], boxes[e * 6 + q]); o[q + 3] = Math.max(o[q + 3], boxes[e * 6 + q + 3]) }
    return o
  })
  return [0, 1, 2].every((q) => all[0][q] <= all[1][q + 3] && all[1][q] <= all[0][q + 3])
}

const shown = (e: Tested): ClashElement => ({ d: e.d, g: e.g, n: e.n, c: e.c, ...(e.s ? { s: e.s } : {}), ...(e.t ? { t: e.t } : {}), ...(e.z === null ? {} : { z: round(e.z) }) })
