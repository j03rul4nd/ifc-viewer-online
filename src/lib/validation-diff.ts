// ─── Validation diff ──────────────────────────────────────────────────────────
// Compares two validation runs of the same model so the user can see progress:
// what they resolved, what newly appeared, and how the score moved. Powers the
// "since your last run" banner. Pure functions — no state, no side effects.
//
// Some rules list only their first issues (see rule-cuts.ts). An issue missing
// from a cut list is not known to be gone, and one missing from a cut previous
// list is not known to be new. For those rules `resolved` and `added` count
// only what is certain, and `partial` carries the true counts.

import type { ValidationResult, ValidationIssue } from '../types'
import { addPartial, foundBy, ruleCuts, withoutMoreLines, type PartialCounts } from './rule-cuts'

export interface ValidationDiff {
  /** Issues present in the previous run but gone now (fixed). A minimum when `partial` is set. */
  resolved: number
  /** Issues present now but not in the previous run (regressions / newly surfaced). A minimum when `partial` is set. */
  added: number
  /** Issues present in both runs (still outstanding). */
  persistent: number
  /** Set when a rule's list was cut in either run: what those rules found in each. */
  partial?: PartialCounts
  /** currScore − prevScore. Positive = improved. */
  scoreDelta: number
  prevScore: number
  currScore: number
  prevTotal: number
  currTotal: number
  /** True when nothing is known to have changed between the two runs (same issues, same score). */
  unchanged: boolean
}

const EMPTY_PROPERTY = /^(Property ".*" in Pset ".*") has an empty or null value/

/**
 * Identity of an issue for cross-run comparison. Includes modelId so the same
 * GlobalId in two different loaded models doesn't collide. Falls back to the
 * express id for file-level issues that carry no GlobalId.
 */
function diffKey(i: ValidationIssue): string {
  const base = `${i.modelId ?? ''}::${i.ruleId}::`
  // One issue per empty field, named after one example element: many fields
  // share that element, and fixing it alone moves the issue to the next one.
  const field = i.ruleId === 'RULE_EMPTY_PROPERTY_VALUE' ? EMPTY_PROPERTY.exec(i.message)?.[1] : undefined
  return base + (field ?? i.globalId ?? `e${i.expressId}`)
}

function byRule(issues: readonly ValidationIssue[]): Map<string, ValidationIssue[]> {
  const out = new Map<string, ValidationIssue[]>()
  for (const i of issues) {
    const list = out.get(i.ruleId)
    if (list) list.push(i)
    else out.set(i.ruleId, [i])
  }
  return out
}

/** Compare a previous run against the current one. `hidden` issues (muted) are left out of the counts. */
export function diffResults(
  prev: ValidationResult,
  curr: ValidationResult,
  hidden: (i: ValidationIssue) => boolean = () => false,
): ValidationDiff {
  // Read before hiding anything: a muted "N more found" line still says the list was cut.
  const prevCuts = ruleCuts(prev)
  const currCuts = ruleCuts(curr)
  const prevRules = byRule(withoutMoreLines(prev.issues))
  const currRules = byRule(withoutMoreLines(curr.issues))

  let resolved = 0, persistent = 0, added = 0
  let partial: PartialCounts | undefined

  for (const ruleId of new Set([...prevRules.keys(), ...currRules.keys(), ...prevCuts.keys(), ...currCuts.keys()])) {
    const prevAll = prevRules.get(ruleId) ?? []
    const currAll = currRules.get(ruleId) ?? []
    const prevKeys = new Set(prevAll.filter((i) => !hidden(i)).map(diffKey))
    const currKeys = new Set(currAll.filter((i) => !hidden(i)).map(diffKey))

    let gone = 0, fresh = 0
    for (const k of prevKeys) (currKeys.has(k) ? persistent++ : gone++)
    for (const k of currKeys) if (!prevKeys.has(k)) fresh++

    if (prevCuts.has(ruleId) || currCuts.has(ruleId)) {
      const before = foundBy(ruleId, prevAll, prevCuts)
      const after = foundBy(ruleId, currAll, currCuts)
      if (currCuts.has(ruleId)) gone = 0
      if (prevCuts.has(ruleId)) fresh = 0
      // 80 found, then 60: whichever they were, at least 20 are gone. Only with
      // exact counts, and only when no muted issue is part of them.
      if (!before.sampled && !after.sampled && !prevAll.some(hidden) && !currAll.some(hidden)) {
        gone = Math.max(gone, before.found - after.found)
        fresh = Math.max(fresh, after.found - before.found)
      }
      partial = addPartial(partial, {
        prevFound: before.found, currFound: after.found,
        prevAtLeast: before.sampled, currAtLeast: after.sampled,
      })
    }
    resolved += gone
    added += fresh
  }

  const prevScore = prev.qualityScore ?? 0
  const currScore = curr.qualityScore ?? 0

  return {
    resolved,
    added,
    persistent,
    ...(partial ? { partial } : {}),
    scoreDelta: currScore - prevScore,
    prevScore,
    currScore,
    prevTotal: prev.issues.length,
    currTotal: curr.issues.length,
    unchanged: resolved === 0 && added === 0 && prevScore === currScore
      && partial?.prevFound === partial?.currFound,
  }
}
