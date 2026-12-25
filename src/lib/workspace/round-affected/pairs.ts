// ─── Which element of the version before is which of this one ────────────────
// By identifier first. A wall deleted and drawn again has another one and is the
// same wall for whoever rests on it: then its kind, its size and its place say it.

import { twinFamily } from '../round-clash/design'
import type { ReadFile } from '../round-clash/read'

/** Indexes in each file; -1 when there is none. `same`: not one corner has moved a millimetre. */
export interface Pair { old: number; now: number; same: boolean }

const SAME_SIZE = 0.025, NEAR = 1, MOST = 0.5
const kind = (c: string): string => twinFamily(c) ?? c

/** Its box, in the metres of the file and without losing any: x0 y0 z0 x1 y1 z1. */
export function boxOf(f: ReadFile, i: number): number[] {
  const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]
  for (let q = f.offsets[i]; q < f.offsets[i + 1]; q += 3) for (let k = 0; k < 3; k++) { const v = f.positions[q + k] + f.origins[i * 3 + k]; if (v < b[k]) b[k] = v; if (v > b[k + 3]) b[k + 3] = v }
  return b
}

function still(a: ReadFile, i: number, b: ReadFile, j: number, by: readonly number[]): boolean {
  const p = a.offsets[i], q = b.offsets[j], n = a.offsets[i + 1] - p
  if (n !== b.offsets[j + 1] - q) return false
  for (let k = 0; k < n; k++) if (Math.abs(a.positions[p + k] + a.origins[i * 3 + (k % 3)] + by[k % 3] - b.positions[q + k] - b.origins[j * 3 + (k % 3)]) > 0.001) return false
  return true
}

const volume = (b: readonly number[]): number => [0, 1, 2].reduce((v, k) => v * Math.max(1e-3, b[k + 3] - b[k]), 1)
const share = (a: readonly number[], b: readonly number[]): number => {
  let v = 1
  for (let k = 0; k < 3; k++) { const s = Math.min(a[k + 3], b[k + 3]) - Math.max(a[k], b[k]); if (s <= 0) return 0; v *= Math.max(1e-3, s) }
  return v / Math.max(volume(a), volume(b))
}

const LEAST_MOVE = 0.01, ENOUGH = 8, NEARLY_ALL = 0.8, ALIKE = 0.005

export function pairUp(old: ReadFile, now: ReadFile): { pairs: Pair[]; /** Scene axes. */ whole: { by: [number, number, number]; n: number } | null; /** The step that nearly all of them have, also when it is too short to say that the model moved: one put in its place by hand is some millimetres off, and nothing of it changed. */ slip: [number, number, number]; oldBox: number[][]; nowBox: number[][] } {
  const oldBox = old.elements.map((_, i) => boxOf(old, i)), nowBox = now.elements.map((_, i) => boxOf(now, i))
  const by = new Map<string, number>(), used = new Set<number>(), twin = new Array<number>(old.elements.length).fill(-1)
  now.elements.forEach((e, j) => { if (e.g && !by.has(e.g)) by.set(e.g, j) })
  old.elements.forEach((e, i) => { const j = e.g ? by.get(e.g) : undefined; if (j !== undefined && !used.has(j)) { twin[i] = j; used.add(j) } })

  const mid = (b: readonly number[], k: number): number => (b[k] + b[k + 3]) / 2
  const sized = (a: readonly number[], b: readonly number[]): boolean => [0, 1, 2].every((k) => Math.abs(a[k + 3] - a[k] - b[k + 3] + b[k]) <= SAME_SIZE)
  const steps = twin.flatMap((j, i) => (j >= 0 && sized(oldBox[i], nowBox[j]) ? [[0, 1, 2].map((k) => mid(nowBox[j], k) - mid(oldBox[i], k))] : []))
  const middle = [0, 1, 2].map((k) => steps.map((v) => v[k]).sort((p, q) => p - q)[steps.length >> 1] ?? 0) as [number, number, number]
  const agree = steps.filter((v) => v.every((x, k) => Math.abs(x - middle[k]) <= ALIKE)).length
  const one = agree >= ENOUGH && agree >= twin.filter((j) => j >= 0).length * NEARLY_ALL, whole = one && Math.hypot(...middle) >= LEAST_MOVE ? { by: middle, n: agree } : null
  const shift: [number, number, number] = one ? middle : [0, 0, 0], seen = (b: readonly number[]): number[] => b.map((v, k) => v + shift[k % 3])

  // The ones left without a pair, the nearest first: the same size close by, or most of the same place.
  const left = new Map<string, number[]>()
  now.elements.forEach((e, j) => { if (!used.has(j)) left.set(kind(e.c), [...(left.get(kind(e.c)) ?? []), j]) })
  const maybe: Array<{ i: number; j: number; far: number }> = []
  old.elements.forEach((e, i) => {
    if (twin[i] >= 0) return
    const b = seen(oldBox[i])
    for (const j of left.get(kind(e.c)) ?? []) {
      const far = Math.hypot(...[0, 1, 2].map((k) => mid(b, k) - mid(nowBox[j], k)))
      if ((far <= NEAR && sized(b, nowBox[j])) || share(b, nowBox[j]) >= MOST) maybe.push({ i, j, far })
    }
  })
  for (const { i, j } of maybe.sort((p, q) => p.far - q.far)) if (twin[i] < 0 && !used.has(j)) { twin[i] = j; used.add(j) }

  const pairs = twin.map((j, i): Pair => ({ old: i, now: j, same: j >= 0 && still(old, i, now, j, shift) }))
  now.elements.forEach((_, j) => { if (!used.has(j)) pairs.push({ old: -1, now: j, same: false }) })
  return { pairs, whole, slip: shift, oldBox, nowBox }
}
