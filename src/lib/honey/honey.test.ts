import { afterEach, describe, expect, it, vi } from 'vitest'

const sent = vi.hoisted(() => [] as Array<[string, unknown]>)
vi.mock('../analytics', () => ({
  trackHoneyEvent: (e: string, p?: unknown) => { sent.push([e, p]) },
}))

import { PAID_INTENT_FEATURES, honeySource, isPaidIntentFeature, trackHoney, trackPaidIntent } from './events'
import { BILLING_OPENS, FOUNDER_DISCOUNT_TERM, canShowOffer, noteOfferDismissed, type OfferSurface } from './offer-gate'

const viewer: OfferSurface = {
  route: 'viewer', embedded: false, embedParam: false, clientMode: false, tourPlaying: false, studioOpen: false, quiet: false,
}

afterEach(() => { sessionStorage.clear(); sent.length = 0 })

describe('paid_intent taxonomy', () => {
  it('matches the planning doc exactly', () => {
    expect([...PAID_INTENT_FEATURES]).toEqual([
      'revision_report', 'fixed_model_pack', 'large_file', 'federation_save', 'measure_export', 'clash', 'steel_takeoff_export',
    ])
  })
  it('guards unknown values', () => {
    expect(isPaidIntentFeature('clash')).toBe(true)
    expect(isPaidIntentFeature('lifetime')).toBe(false)
    expect(isPaidIntentFeature(3)).toBe(false)
  })
  it('builds the subscribe source', () => {
    expect(honeySource('revision_report')).toBe('honey:revision_report')
  })
})

describe('event helpers', () => {
  it('sends paid_intent with the feature', () => {
    trackPaidIntent('large_file')
    expect(sent).toEqual([['paid_intent', { feature: 'large_file' }]])
  })
  it('sends typed props and prop-less events', () => {
    trackHoney('honey_offer_shown', { deliverable: 'clash', signed_in: false })
    trackHoney('waitlist_confirmed')
    expect(sent).toEqual([
      ['honey_offer_shown', { deliverable: 'clash', signed_in: false }],
      ['waitlist_confirmed', undefined],
    ])
  })
})

describe('canShowOffer', () => {
  it('shows in the top-level viewer without requiring sign-in', () => {
    expect(canShowOffer(viewer, 'revision_report')).toBe(true)
  })
  it.each([
    ['iframe embed', { embedded: true }],
    ['?embed=1', { embedParam: true }],
    ['client mode', { clientMode: true }],
    ['tour', { tourPlaying: true }],
    ['studio', { studioOpen: true }],
    ['quiet chrome', { quiet: true }],
    ['outside the viewer', { route: 'landing' }],
    ['over another modal', { modalOpen: true }],
  ])('suppressed in %s', (_, over) => {
    expect(canShowOffer({ ...viewer, ...over }, 'clash')).toBe(false)
  })
  it('respects a dismissal for that feature only', () => {
    noteOfferDismissed('clash')
    expect(canShowOffer(viewer, 'clash')).toBe(false)
    expect(canShowOffer(viewer, 'large_file')).toBe(true)
  })
  it('copy constants: first year, billing January 2027', () => {
    expect(FOUNDER_DISCOUNT_TERM).toBe('first year')
    expect(FOUNDER_DISCOUNT_TERM).not.toMatch(/lifetime/i)
    expect(BILLING_OPENS).toBe('2027-01')
  })
})
