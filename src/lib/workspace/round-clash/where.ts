// ─── On which level a clash is ───────────────────────────────────────────────
// A pipe that starts on level 4 and goes up through the slab of level 6 is put
// right at that slab. What stays in its place says the level: a slab, a wall, a
// beam. What runs through the building says it only when nothing else does.
// `cause.storeys` is part of the name that a decision was kept with: it does not
// change, and this is what is told.

import type { ClashCause, ClashElement, ClashRun, RoundClash } from './types'

const RUNS = /^IFC(PIPE|DUCT|CABLE|FLOW|CONDUIT|DISTRIBUTIONFLOW)/i
const runs = (e: ClashElement): boolean => RUNS.test(e.c)
export const levelOf = (c: Pick<RoundClash, 'a' | 'b'>): string => (runs(c.a) && !runs(c.b) ? c.b.s || c.a.s : c.a.s || c.b.s) || ''

/** One inside its own model is an element drawn twice, and it is told apart: it is not a clash between two disciplines. */
export const copiesIn = (run: Pick<ClashRun, 'clashes'>): number => run.clashes.reduce((n, c) => n + Number(c.a.d === c.b.d), 0)

/** The levels to tell. The same detail on many levels, and a model out of its place, are told as they are. */
export function placesOf(cause: Pick<ClashCause, 'kind' | 'clashes' | 'main' | 'storeys'>, run: Pick<ClashRun, 'clashes'>): string[] {
  if (cause.kind === 'repeated' || cause.kind === 'moved-model' || cause.kind === 'duplicates') return cause.storeys
  if (cause.main?.s && !runs(cause.main)) return [cause.main.s]
  const at = [...new Set(cause.clashes.flatMap((k) => (run.clashes[k] ? levelOf(run.clashes[k]) || [] : [])))]
  return at.length ? at : cause.storeys
}
