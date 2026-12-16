import { describe, it, expect } from 'vitest'
import type { ValidationIssue } from '../../types'
import { statsForShownIssues, verifyIssueKey, withoutVerifiedResolved } from './verify-loop'

const issue = (ruleId: string, expressId: number, modelId?: string): ValidationIssue =>
  ({ id: `${ruleId}${expressId}${modelId ?? ''}`, ruleId, expressId, severity: 'error', message: '', modelId } as unknown as ValidationIssue)

describe('withoutVerifiedResolved', () => {
  const list = [issue('RULE_DUPLICATE_GUID', 11, 'fzk'), issue('RULE_DUPLICATE_GUID', 12, 'fzk'), issue('RULE_DUPLICATE_GUID', 11, 'duplex'), issue('RULE_EMPTY_NAME', 5, 'fzk')]
  const resolvedKeys = [verifyIssueKey(list[0]), verifyIssueKey(list[1])]

  it('drops issues the loop resolved on that model only', () => {
    const out = withoutVerifiedResolved(list, { modelId: 'fzk', resolvedKeys })
    expect(out.map((i) => i.id)).toEqual(['RULE_DUPLICATE_GUID11duplex', 'RULE_EMPTY_NAME5fzk'])
  })
  it('header counts follow the filtered list', () => {
    const run = { total: 4, errors: 3, warnings: 0, info: 1 }
    const shown = withoutVerifiedResolved(list, { modelId: 'fzk', resolvedKeys })
    expect(statsForShownIssues(run, list.length, shown)).toEqual({ total: 2, errors: 2, warnings: 0, info: 0 })
    expect(statsForShownIssues(run, list.length, list)).toBe(run)
  })
  it('is a no-op without a finished loop', () => {
    expect(withoutVerifiedResolved(list, null)).toBe(list)
  })
})
