// @vitest-environment jsdom
// @vitest-environment-options {"url":"https://www.ifcvieweronline.eu/billing/return?guest=1&claim=Ab_-Ab_-Ab_-Ab_-Ab_-Ab_-Ab_-Ab_-Ab_-Ab_-xyz&session_id=cs_live_SECRETsession&model=https%3A%2F%2Fexample.com%2FSECRETmodel.ifc#scene=SECRETscene"}
// Every request of the real PostHog SDK, not only events: /flags sends the first
// address of the visit by itself, and before_send never sees it.
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { afterEach, expect, it, vi } from 'vitest'

const TOKEN = 'Ab_-'.repeat(10) + 'xyz'
const sent: { url: string; body: string }[] = []

/** The body as text, whatever way the SDK packed it. */
async function text(body: unknown): Promise<string> {
  if (body == null) return ''
  if (typeof body === 'string') {
    const m = /(?:^|&)data=([^&]*)/.exec(body)
    return m ? Buffer.from(decodeURIComponent(m[1]), 'base64').toString() : body
  }
  const raw = body instanceof Blob
    ? await new Promise<ArrayBuffer>((ok) => { const r = new FileReader(); r.onload = () => ok(r.result as ArrayBuffer); r.readAsArrayBuffer(body) })
    : (body as ArrayBuffer)
  const buf = Buffer.from(new Uint8Array(raw))
  try { return gunzipSync(buf).toString() } catch { return buf.toString() }
}

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs() })

it('no request carries the claim token, the payment session or linked content', async () => {
  vi.stubEnv('VITE_POSTHOG_KEY', 'phc_test')
  // jsdom's own navigator, telling a person's browser: the SDK reads more of it than a stand-in has.
  const as = (name: string, value: unknown) => Object.defineProperty(window.navigator, name, { value, configurable: true })
  as('userAgent', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36')
  as('webdriver', false)
  as('sendBeacon', (url: string, b: unknown) => { void text(b).then((body) => sent.push({ url, body })); return true })
  const reply = '{"featureFlags":{},"sessionRecording":false}'
  const fetchMock = async (url: RequestInfo | URL, init?: RequestInit) => { sent.push({ url: String(url), body: await text(init?.body) }); return new Response(reply, { status: 200 }) }
  vi.stubGlobal('fetch', fetchMock)
  window.fetch = fetchMock as typeof window.fetch

  const { takeReturnSecrets, takeClaimToken, takeGuestSession } = await import('./billing/guest-claim')
  const { initAnalytics, trackGuestClaimed } = await import('./analytics')
  takeReturnSecrets()
  expect(window.location.search).not.toMatch(/claim|session_id/)
  initAnalytics()
  trackGuestClaimed()
  await vi.waitFor(() => {
    expect(sent.some((r) => r.url.includes('/flags'))).toBe(true)
    expect(sent.some((r) => r.body.includes('$pageview'))).toBe(true)
  }, { timeout: 10_000, interval: 100 })

  const flags = sent.find((r) => r.url.includes('/flags'))!
  expect(flags.body).toContain('$initial_current_url') // it is read, not only packed
  for (const r of sent) {
    const all = decodeURIComponent(r.url) + r.body
    expect(all, r.url).not.toContain(TOKEN)
    expect(all, r.url).not.toContain('SECRET')
  }
  // Kept for the claim.
  expect(takeClaimToken()).toBe(TOKEN)
  expect(takeGuestSession()).toBe('cs_live_SECRETsession')
}, 20_000)

it('the app takes them out before it starts analytics', () => {
  const main = readFileSync('src/main.tsx', 'utf8')
  const take = main.indexOf('\ntakeReturnSecrets()')
  expect(take).toBeGreaterThan(0)
  expect(take).toBeLessThan(main.indexOf('initAnalytics()', main.indexOf('// Initialize PostHog')))
})
