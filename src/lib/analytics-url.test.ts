// @vitest-environment node
import { describe, it, expect } from 'vitest'
import { cleanRequestData, dropShareIds, sanitizeAnalyticsUrl, URL_PROPERTIES } from './analytics-url'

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

  it('drops the id of a share from any text, encoded or not, and from keys', () => {
    const id = 'AbCdEfGhIjKlMnOpQrSt_-'
    const enc = encodeURIComponent
    for (const path of [`/s/${id}`, `/?frag=${id}`, `/?ref=rr-${id}`, `/i/rr-${id}`]) {
      const url = `https://www.ifcvieweronline.eu${path}`
      for (const text of [url, enc(url), enc(enc(url)), `https://a.test/?u=${enc(url)}&x=1`, enc(url).replace(/-/g, '%2D').replace(/_/g, '%5F')]) {
        expect(dropShareIds(text), text).not.toMatch(/AbCdEfGh/)
        expect(JSON.stringify(dropShareIds({ [text]: [{ x: 1 }] })), text).not.toMatch(/AbCdEfGh/)
      }
    }
    expect(dropShareIds({ [`/s/${id}`]: [1], '/s/': [2] })).toEqual({ '/s/': [1, 2] })
    // What is not an id of a share stays.
    for (const text of ['rr-0123456789abcdef', `err-${id}`, `/models/${id}`, 'https://x.test/s/short']) expect(dropShareIds(text)).toBe(text)
  })

  it('cleans the addresses of a request at any depth and nothing else', () => {
    const at = new Date(0)
    expect(cleanRequestData({ token: 't', at, n: null, person_properties: { $initial_current_url: 'https://a.test/?model=x.ifc#scene=abc', $initial_referrer: '$direct', plan: 'a=b' } }))
      .toEqual({ token: 't', at, n: null, person_properties: { $initial_current_url: 'https://a.test/?model#scene', $initial_referrer: '$direct', plan: 'a=b' } })
  })

  it('covers the page a session started on, which goes with every event', () => {
    expect(URL_PROPERTIES).toEqual(expect.arrayContaining(['$session_entry_url', '$session_entry_referrer']))
  })

  it('leaves a plain page alone and refuses what is not a URL', () => {
    expect(sanitizeAnalyticsUrl('https://www.ifcvieweronline.eu/blog/ifc-validation')).toBe('https://www.ifcvieweronline.eu/blog/ifc-validation')
    expect(sanitizeAnalyticsUrl('not a url')).toBe('')
    expect(sanitizeAnalyticsUrl('$direct')).toBe('$direct')
  })
  it('a fragment that is only content leaves nothing', () => {
    const packed = 'H4sIAAAAAAAAA62Y3XLiNhTHX0WjyUV2xmwlSza2'.repeat(3)
    expect(sanitizeAnalyticsUrl(`https://x.eu/round/?round=1#${packed}`)).toBe('https://x.eu/round/?round')
    expect(sanitizeAnalyticsUrl(`https://x.eu/round/#l=${packed}`)).toBe('https://x.eu/round/#l')
  })
})
