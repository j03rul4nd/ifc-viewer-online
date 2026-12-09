import { describe, expect, it } from 'vitest'
import { parseValidationResultMsg } from '../worker-schemas'
import { pickContextSummary } from '../validator'
import { createSummaryAccumulator } from './summary'

const base = { issues: [], stats: { total: 0, errors: 0, warnings: 0, info: 0, byRule: {} }, durationMs: 1 }

describe('contextSummary transport (C-1)', () => {
  it('survives the Zod parse of the worker result', () => {
    const acc = createSummaryAccumulator()
    acc.addClassCount('IFCWALL', 3)
    const s = acc.finish()
    const r = parseValidationResultMsg({ ...base, contextSummary: s })
    expect(r.ok && r.data.contextSummary).toEqual(s)
  })
  it('rejects an unknown summary version', () => {
    expect(parseValidationResultMsg({ ...base, contextSummary: { v: 2 } }).ok).toBe(false)
  })
  it('federation keeps the largest model summary', () => {
    const a = { ...createSummaryAccumulator().finish(), totalElements: 10 }
    const b = { ...createSummaryAccumulator().finish(), totalElements: 99 }
    expect(pickContextSummary([a, undefined, b]).contextSummary).toBe(b)
    expect(pickContextSummary([undefined])).toEqual({})
  })
})
