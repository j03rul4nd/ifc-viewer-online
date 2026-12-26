// ─── validation-diff.test.ts ────────────────────────────────────────────────
// Guards the run-to-run comparison that powers the "since your last run" banner.

import { describe, it, expect } from 'vitest'
import { diffResults } from './validation-diff'
import type { ValidationResult, ValidationIssue } from '../types'

function iss(ruleId: string, globalId: string | null, severity: ValidationIssue['severity'] = 'error'): ValidationIssue {
  return {
    id: `${ruleId}:${globalId ?? '?'}`,
    ruleId,
    severity,
    expressId: 1,
    globalId,
    ifcClass: 'IfcWall',
    elementName: 'x',
    message: 'm',
    path: [],
    autoFixable: false,
  }
}

function res(issues: ValidationIssue[], score: number): ValidationResult {
  const errors = issues.filter((i) => i.severity === 'error').length
  return {
    issues,
    stats: { total: issues.length, errors, warnings: 0, info: 0, byRule: {} },
    durationMs: 0,
    qualityScore: score,
  }
}

describe('diffResults', () => {
  it('counts resolved, added and persistent issues + score delta', () => {
    const prev = res([iss('R', 'A'), iss('R', 'B')], 80)
    const curr = res([iss('R', 'B'), iss('R', 'C')], 85)
    const d = diffResults(prev, curr)
    expect(d.resolved).toBe(1)   // A gone
    expect(d.added).toBe(1)      // C new
    expect(d.persistent).toBe(1) // B in both
    expect(d.scoreDelta).toBe(5)
    expect(d.unchanged).toBe(false)
  })

  it('reports unchanged when nothing moved', () => {
    const a = res([iss('R', 'A')], 90)
    const b = res([iss('R', 'A')], 90)
    expect(diffResults(a, b).unchanged).toBe(true)
  })

  it('treats a fully fixed model as all-resolved', () => {
    const d = diffResults(res([iss('R', 'A'), iss('R', 'B')], 70), res([], 100))
    expect(d.resolved).toBe(2)
    expect(d.added).toBe(0)
    expect(d.scoreDelta).toBe(30)
  })

  it('distinguishes issues by model so the same GlobalId in two models does not collide', () => {
    const prev = res([{ ...iss('R', 'A'), modelId: 'm1' }], 90)
    const curr = res([{ ...iss('R', 'A'), modelId: 'm2' }], 90)
    const d = diffResults(prev, curr)
    expect(d.resolved).toBe(1) // m1::A gone
    expect(d.added).toBe(1)    // m2::A new
  })
})

// The worker lists 50 empty fields and adds one line for the rest.
const EMPTY = 'RULE_EMPTY_PROPERTY_VALUE'
function emptyFields(from: number, to: number, cap = 50): ValidationIssue[] {
  const all = Array.from({ length: to - from }, (_, k): ValidationIssue => ({
    ...iss(EMPTY, `el${(from + k) % 7}`, 'warning'),
    message: `Property "P${from + k}" in Pset "S" has an empty or null value (3 elements).`,
  }))
  if (all.length <= cap) return all
  const n = all.length - cap
  return [...all.slice(0, cap), {
    ...iss(EMPTY, null, 'info'), expressId: 0,
    message: `${n} more distinct empty property field${n > 1 ? 's' : ''} found — showing first ${cap}.`,
  }]
}

describe('diffResults with capped lists', () => {
  it('80 empty properties, then 60: 20 gone, none new, and the true counts', () => {
    // The first 20 were filled in, so 20 unlisted ones move up into the list.
    const d = diffResults(res(emptyFields(0, 80), 70), res(emptyFields(20, 80), 70))
    expect(d).toMatchObject({ resolved: 20, added: 0, persistent: 30, unchanged: false })
    expect(d.partial).toEqual({ prevFound: 80, currFound: 60, prevAtLeast: false, currAtLeast: false })
  })

  it('60, then 80: 20 new, none fixed', () => {
    const d = diffResults(res(emptyFields(20, 80), 70), res(emptyFields(0, 80), 70))
    expect(d).toMatchObject({ resolved: 0, added: 20 })
  })

  it('80, then 80 others listed: nothing is claimed', () => {
    const d = diffResults(res(emptyFields(0, 80), 70), res(emptyFields(20, 100), 70))
    expect(d).toMatchObject({ resolved: 0, added: 0, unchanged: true })
  })

  it('80, then 40: the later list is whole, so a listed field missing from it is fixed', () => {
    const d = diffResults(res(emptyFields(0, 80), 70), res(emptyFields(40, 80), 80))
    expect(d).toMatchObject({ resolved: 40, added: 0 })
  })

  it('a rule under its cap is compared field by field, with no notice', () => {
    const d = diffResults(res(emptyFields(0, 30), 70), res(emptyFields(10, 35), 75))
    expect(d).toMatchObject({ resolved: 10, added: 5, persistent: 20 })
    expect(d.partial).toBeUndefined()
  })

  it('a cut rule leaves the others certain', () => {
    const d = diffResults(
      res([...emptyFields(0, 80), iss('R', 'A')], 70),
      res([...emptyFields(0, 80), iss('R', 'B')], 70),
    )
    expect(d).toMatchObject({ resolved: 1, added: 1 })
  })

  it('a clash rule that read only part of the elements claims nothing, even from zero', () => {
    const clash = (ids: number[], found: number): ValidationResult => ({
      ...res(ids.map((n) => iss('RULE_ELEMENT_CLASH', `c${n}`)), 70),
      metadata: { cutRules: { RULE_ELEMENT_CLASH: { found, sampled: true } } },
    })
    expect(diffResults(clash([1, 2], 2), clash([3], 1))).toMatchObject({
      resolved: 0, added: 0, partial: { prevFound: 2, currFound: 1, prevAtLeast: true, currAtLeast: true },
    })
    expect(diffResults(clash([], 0), clash([3], 1)).added).toBe(0)
  })

  it('a muted "more found" line still says the list was cut', () => {
    const d = diffResults(res(emptyFields(0, 80), 70), res(emptyFields(20, 80), 70), (i) => i.expressId === 0)
    expect(d).toMatchObject({ resolved: 20, added: 0 })
  })
})
