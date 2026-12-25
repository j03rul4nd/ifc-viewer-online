// @vitest-environment node
import { describe, it, expect } from 'vitest'
import { URL_PROPERTIES, sanitizeAnalyticsUrl } from './analytics-url'

describe('sanitizeAnalyticsUrl', () => {
  it("keeps which features a link used, never another site's file or a packed scene", () => {
    expect(sanitizeAnalyticsUrl('https://www.ifcvieweronline.eu/?model=https%3A%2F%2Fclient.example%2Fprivate%2Ftower.ifc&map=terrain&ui=client'))
      .toBe('https://www.ifcvieweronline.eu/?model&map=terrain&ui=client')
    expect(sanitizeAnalyticsUrl('https://www.ifcvieweronline.eu/#scene=N4IgZg9hIBYgcgawJYDsCcBDAtgUwDYAuAlgPYB2A'))
      .toBe('https://www.ifcvieweronline.eu/#scene')
    expect(sanitizeAnalyticsUrl('https://www.ifcvieweronline.eu/r#report=abc&lang=es')).toBe('https://www.ifcvieweronline.eu/r#report&lang')
  })

  it('never sends the claim token or the payment session of a guest purchase', () => {
    const claim = 'k'.repeat(43)
    expect(sanitizeAnalyticsUrl(`https://www.ifcvieweronline.eu/billing/return?guest=1&claim=${claim}`)).toBe('https://www.ifcvieweronline.eu/billing/return?guest&claim')
    expect(sanitizeAnalyticsUrl('https://www.ifcvieweronline.eu/billing/return?status=success&guest=1&session_id=cs_live_abc')).toBe('https://www.ifcvieweronline.eu/billing/return?status&guest&session_id')
    expect(sanitizeAnalyticsUrl(`https://www.ifcvieweronline.eu/sign-in?redirect_url=${encodeURIComponent('/billing/return?session_id=cs_live_abc')}`)).toBe('https://www.ifcvieweronline.eu/sign-in?redirect_url')
    // The SDK repeats the entry address in properties of its own.
    expect(URL_PROPERTIES).toEqual(expect.arrayContaining(['$current_url', '$referrer', '$session_entry_url', '$session_entry_referrer']))
  })

  it('keeps the campaign of a link, never the id of a shared deliverable', () => {
    const id = 'AbCdEfGhIjKlMnOpQrSt_-'
    expect(sanitizeAnalyticsUrl(`https://www.ifcvieweronline.eu/?frag=${id}`)).toBe('https://www.ifcvieweronline.eu/?frag')
    expect(sanitizeAnalyticsUrl(`https://www.ifcvieweronline.eu/?ref=rr-${id}`)).toBe('https://www.ifcvieweronline.eu/?ref')
    expect(sanitizeAnalyticsUrl('https://www.ifcvieweronline.eu/?ref=rr-0123456789abcdef&tour=revision'))
      .toBe('https://www.ifcvieweronline.eu/?ref=rr-0123456789abcdef&tour=revision')
  })

  it('leaves a plain page alone and refuses what is not a URL', () => {
    expect(sanitizeAnalyticsUrl('https://www.ifcvieweronline.eu/blog/ifc-validation')).toBe('https://www.ifcvieweronline.eu/blog/ifc-validation')
    expect(sanitizeAnalyticsUrl('not a url')).toBe('')
    expect(sanitizeAnalyticsUrl('$direct')).toBe('$direct')
  })
})
