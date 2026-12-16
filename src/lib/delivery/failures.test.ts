import { describe, expect, it } from 'vitest'
import { failureLines, tallyDecisions } from './failures'
import type { SubmissionReport } from './submission'

const base = {
  kind: 'ifc-delivery-report', version: 1, package: { id: 'p', title: 'T' },
  file: { name: 'a.ifc', sha256: 'x', size: 1 }, checkedAt: '', app: '', verdict: 'fail', fixes: [], fingerprint: '',
} as unknown as SubmissionReport

describe('failureLines', () => {
  it('is empty for a passing report', () => {
    expect(failureLines({ ...base, verdict: 'pass', score: { state: 'pass', value: 90, min: 80 } })).toEqual([])
  })
  it('gives one line per failed requirement with value vs required', () => {
    const lines = failureLines({
      ...base,
      score: { state: 'fail', value: 62, min: 80 },
      fixes: [{ ruleId: 'w', severity: 'warning', count: 3 }, { ruleId: 'e', severity: 'error', count: 2 }] as SubmissionReport['fixes'],
      ids: { state: 'fail', passed: 0, failed: 2, na: 0, total: 2, failing: [{ name: 'Walls', failed: 0, applicable: 0 }, { name: 'Doors', failed: 3, applicable: 4 }] },
      naming: { state: 'fail', stem: 'x', status: null, revision: null, issues: [{ code: 'fields' } as never] },
    })
    expect(lines.map((l) => l.kind)).toEqual(['score', 'ids', 'ids', 'naming'])
    expect(lines[0]).toMatchObject({ value: 62, min: 80, topFix: { ruleId: 'e' } })
    expect(lines[2]).toMatchObject({ spec: 'Doors', failed: 3, applicable: 4 })
  })
  it('reports an IDS that could not run as a single line', () => {
    expect(failureLines({ ...base, ids: { state: 'fail', passed: 0, failed: 0, na: 0, total: 1, failing: [], error: true } })).toEqual([{ kind: 'idsError' }])
  })
})

describe('tallyDecisions', () => {
  it('counts accepted of total', () => {
    expect(tallyDecisions(['accepted', 'rejected', 'open', 'open'])).toEqual({ accepted: 1, rejected: 1, open: 2, total: 4 })
  })
})
