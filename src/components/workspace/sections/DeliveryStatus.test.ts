import { describe, it, expect } from 'vitest'
import { deliverySummary } from './DeliveryStatus'
import type { RequirementRegister, RequirementRecord } from '../../../lib/tender/types'

const rec = (id: string, p: Partial<RequirementRecord>): RequirementRecord =>
  ({ id, text: id, category: 'other', method: { kind: 'manual' }, status: 'open', evidence: [], ...p }) as RequirementRecord
const reg = (records: RequirementRecord[]) => ({ title: 'T', records } as unknown as RequirementRegister)

describe('deliverySummary', () => {
  it('counts not met and overdue over accepted records only', () => {
    const s = deliverySummary(reg([
      rec('a', { evidence: [{ at: '2026-01-01', kind: 'signoff', passed: false, by: 'LM' }] }),
      rec('b', { due: '2026-01-01' }),
      rec('c', { due: '2026-01-01', origin: 'proposed' } as never),
      rec('d', { due: '2027-01-01' }),
    ]), '2026-06-01')
    expect(s.notMet.map((r) => r.id)).toEqual(['a'])
    expect(s.overdue.map((r) => r.id)).toEqual(['b'])
    expect(s.totals.proposed).toBe(1)
  })
})
