// The two elements of a crossing in the order its sentence names them: "The
// ground crosses 15 elements" has the ground first and in the first colour, in
// the review, in the list and in the picture.

import type { PairEnd } from '../../../../../lib/workspace/round-clash/pairs'
import type { ClashElement, ClashRun } from '../../../../../lib/workspace/round-clash/types'

export function endsInOrder(run: Pick<ClashRun, 'causes' | 'clashes'>, at: number): [ClashElement, ClashElement] {
  const c = run.clashes[at], main = run.causes.find((x) => x.clashes.includes(at))?.main
  return main && c.b.d === main.d && c.b.g === main.g && !(c.a.d === main.d && c.a.g === main.g) ? [c.b, c.a] : [c.a, c.b]
}

/**
 * The same order for a pair that was written down: it is kept sorted by its letters, which says nothing of who goes
 * first. The last search knows it; without this pair in it, the elements of the issue, that were written as its sentence.
 */
export function inOrder([a, b]: [PairEnd, PairEnd], run: Pick<ClashRun, 'causes' | 'clashes'> | null | undefined, elements: ReadonlyArray<{ g: string }>): [PairEnd, PairEnd] {
  const k = run ? run.clashes.findIndex((c) => (c.a.g === a.g && c.b.g === b.g) || (c.a.g === b.g && c.b.g === a.g)) : -1
  if (run && k >= 0) return endsInOrder(run, k)[0].g === a.g ? [a, b] : [b, a]
  const at = (e: PairEnd): number => { const n = elements.findIndex((x) => x.g === e.g); return n < 0 ? Infinity : n }
  return at(b) < at(a) ? [b, a] : [a, b]
}

/** More painted than this says nothing more. */
const MOST = 60
/** The other elements of the same cause, by side, the nearest to this crossing first: they are one decision, so they are in the picture too. */
export function restOf(run: Pick<ClashRun, 'causes' | 'clashes'>, at: number): [string[], string[]] {
  const pair = endsInOrder(run, at), p = run.clashes[at].at, seen = new Set(pair.map((e) => `${e.d}|${e.g}`)), out: [string[], string[]] = [[], []]
  const far = (k: number): number => Math.hypot(...run.clashes[k].at.map((x, i) => x - p[i]))
  for (const k of (run.causes.find((x) => x.clashes.includes(at))?.clashes ?? []).filter((x) => run.clashes[x]).sort((a, b) => far(a) - far(b)).slice(0, MOST)) {
    // Always the side of its colour, whatever the order each crossing was written in.
    for (const e of endsInOrder(run, k)) { const i = pair.findIndex((x) => x.d === e.d && (pair[0].d !== pair[1].d || x.c === e.c)), id = `${e.d}|${e.g}`; if (i >= 0 && e.g && !seen.has(id)) { seen.add(id); out[i].push(e.g) } }
  }
  return out
}
