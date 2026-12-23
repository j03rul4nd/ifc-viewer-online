// ─── The files of a project against each other ───────────────────────────────
// One fixed test set, so two runs can be compared: every side against every
// other, and copies inside each side. Same engine as the viewer's own clash
// panel (lib/clash/engine). What is drawn over something else BY DESIGN is not a
// clash (./design); it is left out and counted.

import { runClashTests, elementBoxes, type EngineTest } from '../../clash/engine'
import { DUPLICATE_TEST } from '../../clash/quality'
import { byDesign, type DesignReason, type Tested } from './design'
import type { ReadFile } from './read'
import type { ClashElement, RoundClash } from './types'

/**
 * Metres. Less than a centimetre is drawing, not building: the figure the
 * quality gate already uses (quality-gate/clash-scan). The engine measures it
 * on the boxes of the two elements, along the side where they overlap least.
 */
export const TOLERANCE = 0.01

export interface CrossSide { /** Index in `ClashRun.sides`. */ d: number; stream: string; file: ReadFile }
export interface Crossed {
  clashes: RoundClash[]
  byDesign: Partial<Record<DesignReason, number>>
  /** Pairs of sides whose models do not even meet: no clashes between them says nothing. */
  apart: Array<[number, number]>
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

export function cross(sides: readonly CrossSide[], o: { onProgress?: (f: number) => void } = {}): Crossed {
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

  const left: Partial<Record<DesignReason, number>> = {}, seen = new Set<string>(), clashes: RoundClash[] = []
  for (const c of found) {
    const copy = c.test === DUPLICATE_TEST, [i, j] = all[c.a].d <= all[c.b].d ? [c.a, c.b] : [c.b, c.a], a = all[i], b = all[j]
    // Same assembly, or the same element twice in the list.
    if (copy && group[i] >= 0 && group[i] === group[j]) continue
    const key = `${Math.min(i, j)}:${Math.max(i, j)}`
    if (seen.has(key)) continue
    seen.add(key)
    const why = copy ? null : byDesign(a, b)
    if (why) { left[why] = (left[why] ?? 0) + 1; continue }
    const [x, y, z] = c.point
    clashes.push({ a: shown(a), b: shown(b), kind: copy ? 'duplicate' : 'hard', ...(copy ? {} : { depth: round(c.depth) }), at: [round(x + origin[0]), round(-(z + origin[2])), round(y + origin[1])] })
  }
  return { clashes, byDesign: left, apart }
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
