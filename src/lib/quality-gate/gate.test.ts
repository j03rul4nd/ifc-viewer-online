import { describe, it, expect } from 'vitest'
import { defaultPolicy, evaluateGate, validatePolicy, verifyGateResult, type GatePolicy } from './gate'
import type { SubmissionReport } from '../delivery/submission'

const AT = '2026-12-09T10:00:00.000Z'

function report(over: Partial<SubmissionReport> = {}): SubmissionReport {
  return {
    kind: 'ifc-delivery-report', version: 1,
    package: { id: 'p', title: 'P' },
    file: { name: 'ARQ.ifc', sha256: 'a'.repeat(64), size: 10 },
    checkedAt: AT, app: 'test', verdict: 'pass',
    score: { state: 'pass', value: 90, min: 70 },
    ids: { state: 'pass', passed: 3, failed: 0, na: 0, total: 3, failing: [] },
    naming: { state: 'pass', stem: 'ARQ', status: null, revision: null, issues: [] },
    fixes: [], fingerprint: 'x',
    ...over,
  }
}

describe('quality gate', () => {
  it('approves when every check passes', async () => {
    const r = await evaluateGate(defaultPolicy(), { report: report() }, [], AT)
    expect(r.outcome).toBe('approved')
    expect(r.file?.sha256).toBe('a'.repeat(64))
    expect(r.policy.version).toBe(1)
  })

  it('rejects on a blocking failure', async () => {
    const r = await evaluateGate(defaultPolicy(), { report: report({ score: { state: 'fail', value: 50, min: 70 } }) }, [], AT)
    expect(r.outcome).toBe('rejected')
    expect(r.checks.find((c) => c.id === 'score')).toMatchObject({ outcome: 'fail', actual: 50, expected: 70 })
  })

  it('counts validator rule failures', async () => {
    const r = await evaluateGate(defaultPolicy(), { report: report({ fixes: [{ ruleId: 'RULE_DUPLICATE_GUID', severity: 'error', count: 4 }] }) }, [], AT)
    expect(r.outcome).toBe('rejected')
    expect(r.checks.find((c) => c.id === 'guids')?.actual).toBe(4)
  })

  it('an observation failure approves with observations', async () => {
    const naming = { state: 'fail' as const, stem: 'x', status: null, revision: null, issues: [] }
    const r = await evaluateGate(defaultPolicy(), { report: report({ naming }) }, [], AT)
    expect(r.outcome).toBe('approved_with_observations')
  })

  it('a justified, unexpired waiver turns a blocking failure into an observation', async () => {
    const ev = { report: report({ score: { state: 'fail' as const, value: 60, min: 70 } }) }
    const w = { checkId: 'score', reason: 'Client accepted legacy model', by: 'u1', at: AT }
    expect((await evaluateGate(defaultPolicy(), ev, [w], AT)).outcome).toBe('approved_with_observations')
    expect((await evaluateGate(defaultPolicy(), ev, [{ ...w, reason: ' ' }], AT)).outcome).toBe('rejected')
    expect((await evaluateGate(defaultPolicy(), ev, [{ ...w, expires: '2026-01-01' }], AT)).outcome).toBe('rejected')
  })

  it('missing evidence never approves: pending review', async () => {
    const r = await evaluateGate(defaultPolicy(), { report: report({ ids: undefined }) }, [], AT)
    expect(r.outcome).toBe('pending_review')
    expect(r.checks.find((c) => c.id === 'ids')?.outcome).toBe('missing')
  })

  it('an IDS run that errored is missing, not passed', async () => {
    const ids = { state: 'fail' as const, passed: 0, failed: 0, na: 0, total: 0, failing: [], error: true }
    expect((await evaluateGate(defaultPolicy(), { report: report({ ids }) }, [], AT)).outcome).toBe('pending_review')
  })

  it('review-severity failure needs a person', async () => {
    const p: GatePolicy = { ...defaultPolicy(), checks: [{ id: 'cl', kind: 'clash_max', max: 0, severity: 'review' }] }
    expect((await evaluateGate(p, { report: report(), clashes: { open: 3 } }, [], AT)).outcome).toBe('pending_review')
    expect((await evaluateGate(p, { report: report(), clashes: { open: 0 } }, [], AT)).outcome).toBe('approved')
  })

  it('processing errors and invalid policies are reported, not judged', async () => {
    expect((await evaluateGate(defaultPolicy(), { report: null }, [], AT)).outcome).toBe('processing_error')
    expect((await evaluateGate(defaultPolicy(), { report: report(), processingError: 'worker died' }, [], AT)).error).toBe('worker died')
    const bad = { ...defaultPolicy(), version: 0 }
    expect(validatePolicy(bad)).toContain('version')
    expect((await evaluateGate(bad, { report: report() }, [], AT)).outcome).toBe('processing_error')
  })

  it('rejects duplicate check ids', () => {
    const p = defaultPolicy()
    expect(validatePolicy({ ...p, checks: [...p.checks, p.checks[0]] })).toContain('check id score')
  })

  it('result fingerprint is deterministic and detects edits; policy edits change it', async () => {
    const a = await evaluateGate(defaultPolicy(), { report: report() }, [], AT)
    const b = await evaluateGate(defaultPolicy(), { report: report() }, [], AT)
    expect(a.fingerprint).toBe(b.fingerprint)
    expect(await verifyGateResult(a)).toBe(true)
    expect(await verifyGateResult({ ...a, outcome: 'rejected' })).toBe(false)
    const c = await evaluateGate({ ...defaultPolicy(), version: 2 }, { report: report() }, [], AT)
    expect(c.policy.fingerprint).not.toBe(a.policy.fingerprint)
  })
})
