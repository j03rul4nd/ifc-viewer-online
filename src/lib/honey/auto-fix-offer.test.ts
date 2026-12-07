import { describe, it, expect, beforeEach } from 'vitest'
import { selectBlockingTop, autoFixOfferVisible, looksLikeEmail, autoFixTone } from './auto-fix-offer'

describe('autoFixTone', () => {
  it('is calm for good scores (≥85) and alarm below or unknown', () => {
    expect(autoFixTone(88)).toBe('calm')
    expect(autoFixTone(85)).toBe('calm')
    expect(autoFixTone(100)).toBe('calm')
    expect(autoFixTone(84.9)).toBe('alarm')
    expect(autoFixTone(40)).toBe('alarm')
    expect(autoFixTone(null)).toBe('alarm')
    expect(autoFixTone(undefined)).toBe('alarm')
    expect(autoFixTone(Number.NaN)).toBe('alarm')
  })
})
import { noteOfferDismissed } from './offer-gate'

const iss = (ruleId: string, severity: string, n = 1) => Array.from({ length: n }, () => ({ ruleId, severity }))

describe('selectBlockingTop', () => {
  it('counts only errors and returns top 3 by score impact', () => {
    const issues = [...iss('A', 'error', 5), ...iss('B', 'error', 1), ...iss('C', 'error', 2), ...iss('D', 'error', 9), ...iss('W', 'warning', 50)]
    const contribs = [
      { ruleId: 'W', category: 'unknown' as const, count: 50, penalty: 99 },
      { ruleId: 'B', category: 'unknown' as const, count: 1, penalty: 20 },
      { ruleId: 'A', category: 'unknown' as const, count: 5, penalty: 10 },
    ]
    const r = selectBlockingTop(issues, contribs)
    expect(r.total).toBe(17)
    expect(r.top.map((t) => t.ruleId)).toEqual(['B', 'A', 'D'])
    expect(r.top[1].count).toBe(5)
  })
  it('falls back to count order and handles no errors', () => {
    expect(selectBlockingTop([...iss('X', 'error', 1), ...iss('Y', 'error', 3)]).top[0].ruleId).toBe('Y')
    expect(selectBlockingTop(iss('W', 'warning', 3))).toEqual({ total: 0, top: [] })
  })
})

describe('autoFixOfferVisible', () => {
  beforeEach(() => sessionStorage.clear())
  it('requires surface and blocking issues; respects dismissal', () => {
    expect(autoFixOfferVisible(false, 3)).toBe(false)
    expect(autoFixOfferVisible(true, 0)).toBe(false)
    expect(autoFixOfferVisible(true, 3)).toBe(true)
    noteOfferDismissed('fixed_model_pack')
    expect(autoFixOfferVisible(true, 3)).toBe(false)
  })
  it('validates email', () => {
    expect(looksLikeEmail('a@b.co')).toBe(true)
    expect(looksLikeEmail('nope')).toBe(false)
  })
})
