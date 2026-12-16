import { beforeEach, describe, expect, it } from 'vitest'
import {
  CERTIFIED_SEND_FEATURE, CERTIFIED_SEND_SOURCE, canShowCertifiedSend,
  noteCertifiedSendDismissed, noteCertifiedSendShown,
} from './certified-send'
import { PAID_INTENT_FEATURES } from './events'
import type { OfferSurface } from './offer-gate'

const viewer: OfferSurface = {
  route: 'viewer', embedded: false, embedParam: false, clientMode: false,
  tourPlaying: false, studioOpen: false, quiet: false,
}

describe('certified send offer (Momento 3)', () => {
  beforeEach(() => sessionStorage.clear())

  it('maps to an existing paid-intent feature and the certified_send source', () => {
    expect(PAID_INTENT_FEATURES).toContain(CERTIFIED_SEND_FEATURE)
    expect(CERTIFIED_SEND_SOURCE).toBe('honey:certified_send')
  })

  it('shows in the full viewer, even with the hosting export dialog open', () => {
    expect(canShowCertifiedSend('share', viewer)).toBe(true)
    expect(canShowCertifiedSend('ifc_export', { ...viewer, modalOpen: true })).toBe(true)
  })

  it('never shows without a surface, in embeds, client mode, tours or quiet chrome', () => {
    expect(canShowCertifiedSend('share', null)).toBe(false)
    expect(canShowCertifiedSend('share', { ...viewer, embedded: true })).toBe(false)
    expect(canShowCertifiedSend('share', { ...viewer, clientMode: true })).toBe(false)
    expect(canShowCertifiedSend('share', { ...viewer, tourPlaying: true })).toBe(false)
    expect(canShowCertifiedSend('share', { ...viewer, quiet: true })).toBe(false)
  })

  it('shows at most once per session per surface', () => {
    noteCertifiedSendShown('share')
    expect(canShowCertifiedSend('share', viewer)).toBe(false)
    expect(canShowCertifiedSend('report_export', viewer)).toBe(true)
  })

  it('a dismiss hides it on every surface for the session', () => {
    noteCertifiedSendDismissed()
    expect(canShowCertifiedSend('share', viewer)).toBe(false)
    expect(canShowCertifiedSend('ifc_export', viewer)).toBe(false)
  })
})
