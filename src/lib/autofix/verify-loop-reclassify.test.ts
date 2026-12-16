// F4b: reclassifying a proxy exposes facts (no type, no material...) that the
// rules never checked on proxies. Those must not roll the fix back; a real
// regression on the same element still must.
import { describe, it, expect } from 'vitest'
import type { EditDiff, ValidationIssue, ValidationResult } from '../../types'
import { applyAndRevalidate, nothingKept, type FixerBatch } from './verify-loop'

const issue = (ruleId: string, expressId: number, severity: ValidationIssue['severity'] = 'warning'): ValidationIssue =>
  ({ ruleId, expressId, severity, message: ruleId, ifcClass: 'IfcWall' }) as unknown as ValidationIssue

const result = (issues: ValidationIssue[]): ValidationResult =>
  ({ issues, stats: { total: issues.length, errors: 0, warnings: issues.length, info: 0 } }) as unknown as ValidationResult

const reclassify = (expressId: number): EditDiff =>
  ({ type: 'RECLASSIFY', expressId, fromClass: 'IFCBUILDINGELEMENTPROXY', toClass: 'IFCWALL' })

const proxyBatch: FixerBatch = { ruleId: 'RULE_PROXY_OVERUSE', diffs: [reclassify(10), reclassify(11)] }

async function runWith(before: ValidationIssue[], after: ValidationIssue[], batches: FixerBatch[] = [proxyBatch]) {
  return applyAndRevalidate(new ArrayBuffer(8), batches, { before: result(before), audit: false, mode: 'full' }, {
    exportFn: async () => ({ bytes: new Uint8Array(8), skippedDiffs: 0 }),
    validateFn: async () => result(after),
  })
}

describe('verified loop and proxy reclassification', () => {
  it('keeps a reclassification whose only new issues are newly checked facts (missing type/material)', async () => {
    const before = [issue('RULE_PROXY_OVERUSE', 10)]
    const after = [
      issue('RULE_MISSING_TYPE', 10), issue('RULE_MISSING_TYPE', 11),
      issue('RULE_MISSING_MATERIAL', 10), issue('RULE_MISSING_MATERIAL', 11),
    ]
    const r = await runWith(before, after)
    expect(r.rejected).toEqual([])
    expect(r.perFixer[0]).toMatchObject({ status: 'accepted', introduced: 0, exposed: 4, resolved: 1 })
    expect(r.patchedBuffer).not.toBeNull()
    expect(nothingKept(r)).toBe(false)
  })

  it('still rolls back a reclassification that breaks a rule which already checked proxies', async () => {
    const before = [issue('RULE_PROXY_OVERUSE', 10)]
    const after = [issue('RULE_MISSING_TYPE', 10), issue('RULE_ORPHAN_ELEMENT', 11, 'error')]
    const r = await runWith(before, after)
    expect(r.rejected).toEqual(['RULE_PROXY_OVERUSE'])
    expect(r.perFixer[0]).toMatchObject({ status: 'rejected', introduced: 1 })
    expect(nothingKept(r)).toBe(true)
  })

  it('does not excuse new issues on elements the batch did not reclassify', async () => {
    const before = [issue('RULE_PROXY_OVERUSE', 10)]
    const after = [issue('RULE_MISSING_TYPE', 99, 'error')]
    const r = await runWith(before, after)
    expect(r.rejected).toEqual(['RULE_PROXY_OVERUSE'])
  })

  it('does not excuse issues on elements other fixers only edited', async () => {
    const setProp: FixerBatch = { ruleId: 'RULE_EMPTY_NAME', diffs: [{ type: 'SET_PROPERTY', expressId: 20, propExpressId: 21 } as unknown as EditDiff] }
    const r = await runWith([issue('RULE_EMPTY_NAME', 20)], [issue('RULE_MISSING_TYPE', 20)], [setProp])
    expect(r.rejected).toEqual(['RULE_EMPTY_NAME'])
  })
})

describe('nothingKept', () => {
  it('is false with no fixers and with any kept fixer', () => {
    expect(nothingKept({ perFixer: [] })).toBe(false)
    expect(nothingKept({ perFixer: [
      { ruleId: 'a', resolved: 0, introduced: 1, status: 'rejected' },
      { ruleId: 'b', resolved: 1, introduced: 0, status: 'accepted' },
    ] })).toBe(false)
  })
})
