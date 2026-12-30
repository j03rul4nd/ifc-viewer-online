// The checkout events reach PostHog with their names and only the plan, the
// billing period and the outcome; never after an opt-out.

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('posthog-js', () => ({
  default: { capture: vi.fn(), init: vi.fn(), opt_out_capturing: vi.fn(), opt_in_capturing: vi.fn() },
}))

import posthog from 'posthog-js'
import {
  disableAnalytics, initAnalytics,
  trackCheckoutBlocked, trackCheckoutPageViewed, trackCheckoutSigninRequired, trackCheckoutStarted, trackGuestClaimed, trackGuestClaimFailed,
} from './analytics'

function fireAll(): void {
  trackCheckoutPageViewed({ plan: 'pro', interval: 'year', signed_in: false })
  trackCheckoutSigninRequired({ plan: 'pro' })
  trackCheckoutStarted({ plan: 'report', interval: 'once', guest: false })
  trackCheckoutBlocked({ plan: 'project', reason: 'company_required' })
  trackGuestClaimed()
  trackGuestClaimFailed({ reason: 'different_email' })
}

describe('checkout events', () => {
  beforeAll(() => {
    vi.stubEnv('VITE_POSTHOG_KEY', 'phc_test')
    vi.stubGlobal('location', { hostname: 'www.ifcvieweronline.eu', search: '' })
    vi.stubGlobal('navigator', { userAgent: 'Mozilla/5.0 Chrome/131.0.0.0 Safari/537.36', webdriver: false })
    initAnalytics()
    return () => { vi.unstubAllEnvs(); vi.unstubAllGlobals() }
  })
  beforeEach(() => { vi.mocked(posthog.capture).mockClear() })

  it('are sent with their properties', () => {
    fireAll()
    expect(vi.mocked(posthog.capture).mock.calls).toEqual([
      ['checkout_page_viewed', { plan: 'pro', interval: 'year', signed_in: false }],
      ['checkout_signin_required', { plan: 'pro' }],
      ['checkout_started', { plan: 'report', interval: 'once', guest: false, source: 'unknown' }],
      ['checkout_blocked', { plan: 'project', reason: 'company_required' }],
      ['guest_claimed', undefined],
      ['guest_claim_failed', { reason: 'different_email' }],
    ])
  })

  it('stop after an opt-out', () => {
    disableAnalytics()
    fireAll()
    expect(posthog.capture).not.toHaveBeenCalled()
  })
})
