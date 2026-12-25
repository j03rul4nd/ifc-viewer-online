// @vitest-environment node
import { describe, it, expect } from 'vitest'
import { sanitizeAnalyticsUrl, URL_PROPERTIES } from './analytics-url'

describe('sanitizeAnalyticsUrl', () => {
  it("keeps which features a link used, never another site's file or a packed scene", () => {
    expect(sanitizeAnalyticsUrl('https://www.ifcvieweronline.eu/?model=https%3A%2F%2Fclient.example%2Fprivate%2Ftower.ifc&map=terrain&ui=client'))
      .toBe('https://www.ifcvieweronline.eu/?model&map=terrain&ui=client')
    expect(sanitizeAnalyticsUrl('https://www.ifcvieweronline.eu/#scene=N4IgZg9hIBYgcgawJYDsCcBDAtgUwDYAuAlgPYB2A'))
      .toBe('https://www.ifcvieweronline.eu/#scene')
    expect(sanitizeAnalyticsUrl('https://www.ifcvieweronline.eu/r#report=abc&lang=es')).toBe('https://www.ifcvieweronline.eu/r#report&lang')
  })

  it('keeps the campaign of a link, never the id of a shared deliverable', () => {
    const id = 'AbCdEfGhIjKlMnOpQrSt_-'
    expect(sanitizeAnalyticsUrl(`https://www.ifcvieweronline.eu/?frag=${id}`)).toBe('https://www.ifcvieweronline.eu/?frag')
    expect(sanitizeAnalyticsUrl(`https://www.ifcvieweronline.eu/?ref=rr-${id}`)).toBe('https://www.ifcvieweronline.eu/?ref')
    expect(sanitizeAnalyticsUrl('https://www.ifcvieweronline.eu/?ref=rr-0123456789abcdef&tour=revision'))
      .toBe('https://www.ifcvieweronline.eu/?ref=rr-0123456789abcdef&tour=revision')
  })

  it('covers the page a session started on, which goes with every event', () => {
    expect(URL_PROPERTIES).toEqual(expect.arrayContaining(['$session_entry_url', '$session_entry_referrer']))
  })

  it('leaves a plain page alone and refuses what is not a URL', () => {
    expect(sanitizeAnalyticsUrl('https://www.ifcvieweronline.eu/blog/ifc-validation')).toBe('https://www.ifcvieweronline.eu/blog/ifc-validation')
    expect(sanitizeAnalyticsUrl('not a url')).toBe('')
    expect(sanitizeAnalyticsUrl('$direct')).toBe('$direct')
  })
})
