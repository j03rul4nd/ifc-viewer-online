import { describe, it, expect, vi } from 'vitest'
import type { ValidationIssue } from '../../types'

vi.mock('../../lib/model-registry', () => ({
  modelRegistry: { getBuffer: () => null, size: () => 2 },
}))

import { topDiagnosisForModel } from './ProbableCauseCard'

const dup = (modelId?: string) =>
  ({ id: Math.random().toString(), ruleId: 'RULE_DUPLICATE_GUID', severity: 'error', message: '', modelId } as unknown as ValidationIssue)

describe('topDiagnosisForModel (federation)', () => {
  const unattributed = [dup(), dup(), dup(), dup()]

  it('does not attribute issues without modelId to every model when several are loaded', () => {
    expect(topDiagnosisForModel('m1', unattributed).top).toBeUndefined()
    expect(topDiagnosisForModel('m2', unattributed, 2).top).toBeUndefined()
  })

  it('uses only the issues of its own model', () => {
    const issues = [dup('m1'), dup('m1'), dup('m1'), dup('m2')]
    expect(topDiagnosisForModel('m1', issues).top?.id).toBe('guid-copy-cluster')
    expect(topDiagnosisForModel('m2', issues).top).toBeUndefined()
  })

  it('keeps unattributed issues when only one model is loaded', () => {
    expect(topDiagnosisForModel('m1', unattributed, 1).top?.id).toBe('guid-copy-cluster')
  })
})
