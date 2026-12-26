// @vitest-environment-options {"url": "https://www.ifcvieweronline.eu/"}
// A person arrives from the page of a shared deliverable. The real SDK runs here, and every event
// is read as it leaves, after before_send: none may name the share, whose id opens the files.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const ID = 'AbCdEfGhIjKlMnOpQrSt_-'
const TAG = '0123456789abcdef'

beforeEach(() => {
  vi.resetModules()
  vi.stubEnv('VITE_POSTHOG_KEY', 'phc_test')
  vi.stubGlobal('fetch', vi.fn(async () => new Response('{}')))
  vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36')
  sessionStorage.clear()
})
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.restoreAllMocks(); history.replaceState(null, '', '/') })

/** The start of main.tsx on `path`, then the events that carry a campaign, a source or an address. */
async function visit(path: string, before?: () => void) {
  history.replaceState(null, '', path)
  before?.()
  const posthog = (await import('posthog-js')).default
  const a = await import('./analytics')
  const at = await import('./attribution')
  const { parseAppUrlParams, parseInvitePath } = await import('./url-params')
  const sent: { event: string; properties: Record<string, unknown> }[] = []
  a.initAnalytics()
  posthog.on('eventCaptured', (e: unknown) => { sent.push(structuredClone(e) as (typeof sent)[number]) })
  at.captureAttribution({ ref: parseAppUrlParams().ref ?? parseInvitePath() })
  at.captureEntryReferrer()
  const ref = at.getStoredEntrySource()?.source
  a.trackRcOpened({ source: 'link', ref })
  a.trackEmailCaptured({ source: `notify:${ref ?? ''}`, already_subscribed: false, locale: 'en' })
  posthog.capture('$pageview')
  posthog.capture('other', { note: location.origin + path, deep: [{ url: `https://jobs.test/s/${ID}` }] })
  return { sent, stored: JSON.stringify({ ...sessionStorage }) }
}

describe('events after opening the link of a shared deliverable', () => {
  it.each([
    ['old link', `/?ref=rr-${ID}`, 'rr'],
    ['old link, as a path', `/i/rr-${ID}`, 'rr'],
    ['new link', `/?ref=rr-${TAG}`, `rr-${TAG}`],
    ['the model itself', `/?frag=${ID}`, null],
  ])('%s: no event and nothing stored names the share', async (_name, path, source) => {
    const { sent, stored } = await visit(path)
    const names = sent.map((e) => e.event)
    expect(names).toEqual(expect.arrayContaining(['rc_opened', 'email_captured', 'lead_submitted', '$pageview', 'other']))
    if (source) expect(names).toContain('invite_link_opened')
    for (const e of sent) expect(JSON.stringify(e), e.event).not.toContain(ID)
    expect(stored).not.toContain(ID)
    // The visit still counts as coming from a shared deliverable.
    if (source) for (const e of sent) if (e.event !== 'invite_link_opened') expect(e.properties.entry_source, e.event).toBe(source)
  })

  it('a tab that stored the old tag before it was cleaned', async () => {
    const { sent } = await visit('/', () => sessionStorage.setItem('ifc.entry_source', `rr-${ID}`))
    expect(sent.find((e) => e.event === 'rc_opened')?.properties.ref).toBe('rr')
    for (const e of sent) expect(JSON.stringify(e), e.event).not.toContain(ID)
  })
})
