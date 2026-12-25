// The demand-measurement events (fake doors, requirements links) reach PostHog
// with their names once analytics runs, and never before or after an opt-out.

import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('posthog-js', () => ({
  default: { capture: vi.fn(), init: vi.fn(), opt_out_capturing: vi.fn(), opt_in_capturing: vi.fn() },
}))

import posthog from 'posthog-js'
import {
  disableAnalytics, initAnalytics,
  noteCheckoutSource, trackCheckoutStarted, trackPaidNotice, trackRequirementsLinkCreated, trackRequirementsLinkOpened, trackRequirementsVerdict,
  trackServerProcessingInterest, trackServerProcessingOffered,
  trackRequirementsPackageCreated, trackSubmissionLinkCreated, trackSubmissionChecked, trackSubmissionReportDownloaded,
} from './analytics'

function fireAll(): void {
  trackRequirementsLinkCreated({ has_score: true, has_ids: false, has_profile: false })
  trackRequirementsLinkOpened({ has_score: true, has_ids: false, valid: true })
  trackRequirementsVerdict({ pass: true, score_bucket: '80' })
  trackServerProcessingOffered({ file_size_mb: 250 })
  trackServerProcessingInterest({ file_size_mb: 250 })
  trackRequirementsPackageCreated({ has_score: true, has_ids: true, has_naming: false, has_profile: true, source: 'builder' })
  trackSubmissionLinkCreated({ has_score: true, has_ids: true, has_naming: false })
  trackSubmissionChecked({ pass: false, role: 'receiver', batch_size: 3, score_bucket: '60', ids_pass: true, demo: false })
  trackSubmissionReportDownloaded({ format: 'csv', scope: 'summary' })
  trackPaidNotice('clicked', { moment: 'large_file', billing: true, plan: 'free' })
}

beforeAll(() => {
  vi.stubEnv('VITE_POSTHOG_KEY', 'phc_test')
  vi.stubGlobal('location', { hostname: 'www.ifcvieweronline.eu' })
})
afterAll(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals() })
beforeEach(() => vi.mocked(posthog.capture).mockClear())

describe('measurement events', () => {
  it('are sent by name once analytics runs', () => {
    initAnalytics()
    fireAll()
    expect(vi.mocked(posthog.capture).mock.calls.map((c) => c[0])).toEqual([
      'requirements_link_created', 'requirements_link_opened', 'requirements_verdict',
      'server_processing_offered', 'server_processing_interest',
      'requirements_package_created', 'submission_link_created', 'submission_checked', 'submission_report_downloaded',
      'paid_notice_clicked',
    ])
    expect(posthog.capture).toHaveBeenLastCalledWith('paid_notice_clicked', { moment: 'large_file', billing: true, plan: 'free' })
  })

  it('a payment says which notice led to it; anything else in the URL is ignored', () => {
    const started = () => { trackCheckoutStarted({ plan: 'pro', interval: 'month', guest: true }); return vi.mocked(posthog.capture).mock.lastCall![1] }
    noteCheckoutSource('large_file')
    expect(started()).toEqual({ plan: 'pro', interval: 'month', guest: true, source: 'notice_large_file' })
    for (const x of [null, '', 'someone@example.com']) { noteCheckoutSource(x); expect(started()).toMatchObject({ source: 'notice_large_file' }) }
  })

  it('stop after an opt-out', () => {
    disableAnalytics()
    fireAll()
    expect(posthog.capture).not.toHaveBeenCalled()
  })
})
