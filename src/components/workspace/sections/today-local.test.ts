import { afterEach, describe, expect, it, vi } from 'vitest'
import { today } from './MyChecklist'
import { deliverySummary } from './DeliveryStatus'
import type { RequirementRegister } from '../../../lib/tender/types'

const tz = process.env.TZ
afterEach(() => { vi.useRealTimers(); process.env.TZ = tz })

describe('today is the local calendar day', () => {
  it('in the evening in New York, when it is already tomorrow in UTC', () => {
    process.env.TZ = 'America/New_York'
    vi.useFakeTimers(); vi.setSystemTime(new Date('2026-12-18T02:00:00Z'))
    expect(today()).toBe('2026-12-17')
    const reg = { title: 'T', records: [{ id: 'a', text: 'a', category: 'other', method: { kind: 'manual' }, status: 'open', evidence: [], due: '2026-12-17' }] } as unknown as RequirementRegister
    expect(deliverySummary(reg).overdue).toEqual([])
  })
  it('just after midnight in Madrid, when it is still yesterday in UTC', () => {
    process.env.TZ = 'Europe/Madrid'
    vi.useFakeTimers(); vi.setSystemTime(new Date('2026-12-17T23:30:00Z'))
    expect(today()).toBe('2026-12-18')
  })
})
