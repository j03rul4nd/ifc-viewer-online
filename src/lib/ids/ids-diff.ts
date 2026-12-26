// ─── IDS run diff ─────────────────────────────────────────────────────────────
// Compares two IDS runs of the same model so the user sees progress between
// re-runs: which failures they resolved, which newly appeared, and how the score
// and pass count moved. A list can be partial (ids-failures.ts): an element that
// is missing from it may still fail, so it is not counted as fixed or new. Powers the "since your last run" strip. Pure — mirrors
// validation-diff.ts.

import { isFullList } from './ids-failures'
import type { IdsResult } from './ids-types'

export interface IdsDiff {
  /** Failing elements present in the previous run but gone now (fixed). */
  resolved: number
  /** Failing elements present now but not before (regressions / newly surfaced). */
  added: number
  /** Failing elements present in both runs (still outstanding). */
  persistent: number
  scoreDelta: number       // currScore − prevScore (positive = improved)
  prevScore: number
  currScore: number
  specsPassedDelta: number // currPassedSpecs − prevPassedSpecs
  /** Set when a list is partial: the true failure counts. `resolved` and `added` then hold only the certain ones. */
  partial?: { prevFailed: number; currFailed: number }
  /** True when nothing changed between the two runs. */
  unchanged: boolean
}

interface Run { specs: Map<string, Set<number>>; partial: Set<string>; failed: number }

/** Failing elements of each spec, by express id. */
function failing(result: IdsResult): Run {
  const run: Run = { specs: new Map(), partial: new Set(), failed: 0 }
  for (const s of result.specs) {
    if (s.status !== 'fail') continue
    const ids = run.specs.get(s.name) ?? new Set<number>()
    for (const f of s.failures) ids.add(f.expressId)
    for (const id of s.more?.ids ?? []) ids.add(id)
    run.specs.set(s.name, ids)
    if (!isFullList(s)) run.partial.add(s.name)
    run.failed += s.failedCount
  }
  return run
}

/** Compare a previous IDS run against the current one (same model). */
export function diffIdsResults(prev: IdsResult, curr: IdsResult): IdsDiff {
  const p = failing(prev), c = failing(curr)

  let resolved = 0, persistent = 0, added = 0
  for (const [spec, ids] of p.specs) {
    const now = c.specs.get(spec)
    for (const id of ids) if (now?.has(id)) persistent++; else if (!c.partial.has(spec)) resolved++
  }
  for (const [spec, ids] of c.specs) {
    if (p.partial.has(spec)) continue
    const before = p.specs.get(spec)
    for (const id of ids) if (!before?.has(id)) added++
  }
  const partial = p.partial.size + c.partial.size > 0

  return {
    resolved,
    added,
    persistent,
    scoreDelta: curr.score - prev.score,
    prevScore: prev.score,
    currScore: curr.score,
    specsPassedDelta: curr.passedSpecs - prev.passedSpecs,
    ...(partial ? { partial: { prevFailed: p.failed, currFailed: c.failed } } : {}),
    unchanged: resolved === 0 && added === 0 && curr.score === prev.score && (!partial || p.failed === c.failed),
  }
}
