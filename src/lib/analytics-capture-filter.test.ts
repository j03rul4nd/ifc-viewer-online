// Bot/host filtering at capture, the internal flag, and lead_submitted on every lead surface.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('posthog-js', () => ({
  default: { capture: vi.fn(), init: vi.fn(), register: vi.fn(), opt_out_capturing: vi.fn(), opt_in_capturing: vi.fn() },
}))

import posthog from 'posthog-js'

const LINUX_CHROME = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'

describe('isBotTraffic', () => {
  it('flags headless and crawler user agents and webdriver', async () => {
    const { isBotTraffic } = await import('./analytics')
    for (const ua of [
      'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/120.0.0.0 Safari/537.36',
      'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
      'Mozilla/5.0 (compatible; bingbot/2.0)', 'AhrefsBot spider', 'Chrome-Lighthouse', 'PhantomJS/2.1', 'some crawler',
    ]) expect(isBotTraffic(ua, false), ua).toBe(true)
    expect(isBotTraffic(LINUX_CHROME, true)).toBe(true)
    expect(isBotTraffic('', false)).toBe(true)
  })
  it('keeps real desktop browsers, including Linux Chrome', async () => {
    const { isBotTraffic } = await import('./analytics')
    expect(isBotTraffic(LINUX_CHROME, false)).toBe(false)
    expect(isBotTraffic('Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15', false)).toBe(false)
  })
})

describe('isProductionHost', () => {
  it('accepts only the production domain', async () => {
    const { isProductionHost } = await import('./analytics')
    expect(isProductionHost('www.ifcvieweronline.eu')).toBe(true)
    expect(isProductionHost('ifc-viewer-online.pages.dev')).toBe(false)
    expect(isProductionHost('abc.ifc-viewer-online.pages.dev')).toBe(false)
    expect(isProductionHost('www-ifcvieweronline-eu.translate.goog')).toBe(false)
  })
})

describe('readInternalFlag', () => {
  beforeEach(() => localStorage.clear())
  it('persists ?internal=1 and clears with ?internal=0', async () => {
    const { readInternalFlag } = await import('./analytics')
    expect(readInternalFlag('')).toBe(false)
    expect(readInternalFlag('?internal=1')).toBe(true)
    expect(readInternalFlag('')).toBe(true)
    expect(readInternalFlag('?internal=0')).toBe(false)
  })
  it('survives a storage that throws', async () => {
    const { readInternalFlag } = await import('./analytics')
    const spy = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('denied') })
    expect(readInternalFlag('')).toBe(false)
    spy.mockRestore()
  })
})

describe('initAnalytics gate', () => {
  beforeEach(() => {
    vi.resetModules()
    vi.mocked(posthog.init).mockClear(); vi.mocked(posthog.register).mockClear(); vi.mocked(posthog.capture).mockClear()
    vi.stubEnv('VITE_POSTHOG_KEY', 'phc_test')
    localStorage.clear()
  })
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals() })

  it('does not init on a pages.dev host', async () => {
    vi.stubGlobal('location', { hostname: 'ifc-viewer-online.pages.dev', search: '' })
    const a = await import('./analytics')
    a.initAnalytics()
    expect(posthog.init).not.toHaveBeenCalled()
  })
  it('does not init under webdriver', async () => {
    vi.stubGlobal('location', { hostname: 'www.ifcvieweronline.eu', search: '' })
    vi.stubGlobal('navigator', { userAgent: LINUX_CHROME, webdriver: true })
    const a = await import('./analytics')
    a.initAnalytics()
    expect(posthog.init).not.toHaveBeenCalled()
  })
  it('inits in production and registers is_internal when flagged', async () => {
    vi.stubGlobal('location', { hostname: 'www.ifcvieweronline.eu', search: '?internal=1' })
    const a = await import('./analytics')
    a.initAnalytics()
    expect(posthog.init).toHaveBeenCalledTimes(1)
    expect(posthog.register).toHaveBeenCalledWith({ is_internal: true })
  })
  it('email capture also fires lead_submitted; lead_submitted carries surface and source', async () => {
    vi.stubGlobal('location', { hostname: 'www.ifcvieweronline.eu', search: '' })
    const a = await import('./analytics')
    a.initAnalytics()
    a.trackEmailCaptured({ source: 'pricing_notify', already_subscribed: false, locale: 'en' })
    a.trackLeadSubmitted({ surface: 'blog', source: 'blog_steel', topic: 'steel' })
    const calls = vi.mocked(posthog.capture).mock.calls
    expect(calls[0]).toEqual(['email_captured', { source: 'pricing_notify', already_subscribed: false, locale: 'en' }])
    expect(calls[1]).toEqual(['lead_submitted', { surface: 'email_capture', source: 'pricing_notify' }])
    expect(calls[2]).toEqual(['lead_submitted', { surface: 'blog', source: 'blog_steel', topic: 'steel' }])
    expect(posthog.register).not.toHaveBeenCalled()
  })
})
