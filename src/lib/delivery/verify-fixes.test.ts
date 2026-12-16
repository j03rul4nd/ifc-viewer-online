import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('posthog-js', () => ({
  default: { capture: vi.fn(), init: vi.fn(), opt_out_capturing: vi.fn(), opt_in_capturing: vi.fn() },
}))

import posthog from 'posthog-js'
import { initAnalytics, trackEmailCaptured } from '../analytics'
import { submissionId, summaryToCsv, type SubmissionReport } from './submission'
import { withRetry } from './run-check'

const report = (name: string, checkedAt: string): SubmissionReport => ({
  kind: 'ifc-delivery-report', version: 1, package: { id: 'p', title: 'T' },
  file: { name, sha256: 'a'.repeat(64), size: 1 }, checkedAt, app: 'x', verdict: 'pass', fixes: [], fingerprint: 'f',
})

describe('decisions are per submission', () => {
  it('two checks of the same bytes are two submissions', () => {
    const a = submissionId({ key: 'k1', report: report('a.ifc', '2026-12-04T10:00:00Z') })
    const b = submissionId({ key: 'k2', report: report('b.ifc', '2026-12-04T10:00:00Z') })
    const c = submissionId({ key: 'k3', report: report('a.ifc', '2026-12-04T10:05:00Z') })
    expect(new Set([a, b, c]).size).toBe(3)
  })

  it('a dropped report is its own submission, apart from the IFC with the same hash', () => {
    const ifc = submissionId({ key: 'k1', report: report('a.ifc', '2026-12-04T10:00:00Z') })
    const rep = submissionId({ key: 'report:abc', fromReport: true, report: report('a.ifc', '2026-12-04T10:00:00Z') })
    const edited = submissionId({ key: 'report:def', fromReport: true, report: report('a.ifc', '2026-12-04T10:00:00Z') })
    expect(new Set([ifc, rep, edited]).size).toBe(3)
  })

  it('the CSV carries each row its own decision', () => {
    const csv = summaryToCsv([
      { report: report('a.ifc', '1'), decision: 'accepted' },
      { report: report('a.ifc', '2'), decision: 'open' },
    ]).trim().split('\r\n')
    expect(csv[1].split(',')[2]).toBe('accepted')
    expect(csv[2].split(',')[2]).toBe('open')
  })
})

describe('withRetry', () => {
  it('retries a failed worker once, then succeeds', async () => {
    let n = 0
    await expect(withRetry(undefined, async () => { if (n++ === 0) throw new Error('Failed to fetch'); return 7 }, 2, 0)).resolves.toBe(7)
    expect(n).toBe(2)
  })
  it('gives up after the last attempt with the error', async () => {
    await expect(withRetry(undefined, async () => { throw new Error('boom') }, 2, 0)).rejects.toThrow('boom')
  })
  it('never retries an abort', async () => {
    const c = new AbortController()
    let n = 0
    await expect(withRetry(c.signal, async () => { n++; c.abort(); throw new Error('aborted') }, 3, 0)).rejects.toThrow('aborted')
    expect(n).toBe(1)
  })
})

describe('early-access signup', () => {
  beforeAll(() => {
    vi.stubEnv('VITE_POSTHOG_KEY', 'phc_test')
    vi.stubGlobal('location', { hostname: 'www.ifcvieweronline.eu' })
    initAnalytics()
  })
  afterAll(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals() })
  beforeEach(() => vi.mocked(posthog.capture).mockClear())

  it('sends one lead_submitted, with the delivery_control surface', () => {
    trackEmailCaptured({ source: 'delivery_control:early_access:receiver', already_subscribed: false, locale: 'en' },
      { surface: 'delivery_control', topic: 'delivery_control', category: 'early_access', role: 'receiver' })
    const leads = vi.mocked(posthog.capture).mock.calls.filter((c) => c[0] === 'lead_submitted')
    expect(leads).toHaveLength(1)
    expect(leads[0][1]).toMatchObject({ surface: 'delivery_control', role: 'receiver' })
  })

  it('other email forms keep the generic lead', () => {
    trackEmailCaptured({ source: 'landing_footer', already_subscribed: false, locale: 'en' })
    const leads = vi.mocked(posthog.capture).mock.calls.filter((c) => c[0] === 'lead_submitted')
    expect(leads).toHaveLength(1)
    expect(leads[0][1]).toMatchObject({ surface: 'email_capture' })
  })
})
