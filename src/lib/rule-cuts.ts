// ─── Capped rule lists ────────────────────────────────────────────────────────
// Some rules list only their first issues (50 empty properties, 100 clashes,
// 500 per optional rule). An issue missing from a cut list may still be in the
// file, so a comparison must know which lists were cut and what the rule found.

import type { ValidationIssue, ValidationResult } from '../types'

export interface RuleCut {
  /** Issues the rule found, listed or not. */
  found: number
  /** The rule read only part of the elements: `found` is a minimum. */
  sampled: boolean
}

// The line a capped rule adds at the end of its list; the worker writes it.
const MORE = /^(\d+) more (?:distinct empty property fields? )?found — showing first \d+\.$/

/** Issues left out, when `i` is the "N more found" line of a capped rule; else 0. */
export function leftOut(i: Pick<ValidationIssue, 'message' | 'expressId' | 'globalId'>): number {
  if (i.expressId !== 0 || i.globalId) return 0
  return leftOutOf(i.message)
}

/** The same, from the text alone: a stored issue keeps no STEP number. */
export const leftOutOf = (message: string): number => Number(MORE.exec(message)?.[1] ?? 0)

/** The issues that stand for a real finding, without the "N more found" lines. */
export function withoutMoreLines(issues: readonly ValidationIssue[]): ValidationIssue[] {
  return issues.filter((i) => leftOut(i) === 0)
}

/** The rules of one model's result whose list is not whole. */
export function ruleCuts(r: Pick<ValidationResult, 'issues' | 'metadata'>): Map<string, RuleCut> {
  const cuts = new Map<string, RuleCut>()
  for (const [ruleId, c] of Object.entries(r.metadata?.cutRules ?? {})) {
    cuts.set(ruleId, { found: c.found, sampled: c.sampled === true })
  }
  const more = new Map<string, number>()
  for (const i of r.issues) {
    const n = leftOut(i)
    if (n > 0) more.set(i.ruleId, (more.get(i.ruleId) ?? 0) + n)
  }
  for (const [ruleId, n] of more) {
    const listed = r.issues.reduce((sum, i) => sum + (i.ruleId === ruleId && leftOut(i) === 0 ? 1 : 0), 0)
    cuts.set(ruleId, { found: listed + n, sampled: false })
  }
  return cuts
}

/** What a rule found: its true count when the list was cut, else the list's length. */
export function foundBy(ruleId: string, issues: readonly ValidationIssue[], cuts: ReadonlyMap<string, RuleCut>): RuleCut {
  return cuts.get(ruleId) ?? {
    found: issues.reduce((n, i) => n + (i.ruleId === ruleId ? 1 : 0), 0),
    sampled: false,
  }
}

/** Issues of the rules with a cut list, before and after. */
export interface PartialCounts {
  prevFound: number
  currFound: number
  /** A count is a minimum: the rule read only part of the elements. */
  prevAtLeast: boolean
  currAtLeast: boolean
}

export function addPartial(a: PartialCounts | undefined, b: PartialCounts | undefined): PartialCounts | undefined {
  if (!a || !b) return a ?? b
  return {
    prevFound: a.prevFound + b.prevFound,
    currFound: a.currFound + b.currFound,
    prevAtLeast: a.prevAtLeast || b.prevAtLeast,
    currAtLeast: a.currAtLeast || b.currAtLeast,
  }
}

/** Values for the `runDiff.partial` text. */
export function partialText(p: PartialCounts): { prev: string; curr: string } {
  return {
    prev: `${p.prevAtLeast ? '≥ ' : ''}${p.prevFound}`,
    curr: `${p.currAtLeast ? '≥ ' : ''}${p.currFound}`,
  }
}
