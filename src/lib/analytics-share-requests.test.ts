// @vitest-environment-options {"url": "https://www.ifcvieweronline.eu/"}
// The real SDK on a clean start, with a network that keeps every request it makes: flags,
// configuration and events, packed or not. None may name a share.
import { gunzipSync } from 'fflate'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const ID = 'AbCdEfGhIjKlMnOpQrSt_-'
const HOST = 'https://www.ifcvieweronline.eu'
let visits = 0
let requests: { url: string; body: string }[] = []

// The SDK keeps the network functions it finds when it loads, so these are set before.
const net = vi.hoisted(() => {
  const net: { fetch: typeof fetch } = { fetch: async () => new Response('{}') }
  globalThis.fetch = (url, init) => net.fetch(url, init)
  Object.assign(globalThis, { XMLHttpRequest: undefined })
  return net
})

let packed = 0
/** The text of a body, whatever the SDK packed it in. */
async function read(body: unknown): Promise<string> {
  if (body == null) return ''
  const bytes = new Uint8Array(await new Response(body as BodyInit).arrayBuffer())
  const zipped = bytes[0] === 0x1f && bytes[1] === 0x8b
  if (zipped) packed++
  const text = new TextDecoder().decode(zipped ? gunzipSync(bytes) : bytes)
  const data = new URLSearchParams(text).get('data') ?? text
  return /^[\w+/]+=*$/.test(data) ? `${text}\n${atob(data)}` : `${text}\n${data}`
}

beforeEach(() => {
  vi.resetModules()
  packed = 0
  // A new instance for each visit; the class is the real one.
  vi.doMock('posthog-js', async (original) => {
    const { PostHog } = await original<typeof import('posthog-js')>()
    return { default: new PostHog() }
  })
  const mine: typeof requests = requests = []
  const key = `phc_visit${++visits}_`
  // The SDK of an earlier visit may still be sending: its requests are not this one's.
  const keep = (url: string, body: string) => { if (!/phc_visit\d+_/.test(url + body) || (url + body).includes(key)) mine.push({ url, body }) }
  vi.stubEnv('VITE_POSTHOG_KEY', key)
  net.fetch = async (url, init) => {
    keep(String(url), await read(init?.body))
    // The configuration of the project: bodies are gzipped from here on.
    return Response.json({ supportedCompression: ['gzip', 'gzip-js'], flags: { 'revision-compare': { key: 'revision-compare', enabled: false } }, hasFeatureFlags: true })
  }
  Object.defineProperty(navigator, 'sendBeacon', { configurable: true, value: (url: string, body: unknown) => {
    void read(body).then((text) => keep(url, text))
    return true
  } })
  vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36')
  sessionStorage.clear()
})
afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); history.replaceState(null, '', '/') })

async function firstLoad(path: string, referrer = '') {
  history.replaceState(null, '', path)
  vi.spyOn(document, 'referrer', 'get').mockReturnValue(referrer)
  const a = await import('./analytics')
  a.initAnalytics()
  const flags = () => requests.filter((r) => r.url.includes('/flags'))
  await vi.waitFor(() => expect(flags().length).toBeGreaterThan(0), { timeout: 8000 })
  a.trackLandingCtaClicked({ variant: 'open_file' })
  await vi.waitFor(() => expect(requests.some((r) => r.body.includes('landing_cta_clicked'))).toBe(true), { timeout: 8000 })
  return { a, flags: flags() }
}

describe('every request of the first load', () => {
  it.each([
    ['the model itself', `/?frag=${ID}`, ''],
    ['an old link', `/?ref=rr-${ID}`, ''],
    ['an old link, as a path', `/i/rr-${ID}`, ''],
    ['the page of a share', `/s/${ID}`, ''],
    ['coming from that page', '/', `${HOST}/s/${ID}`],
    ['coming from the model', '/', `${HOST}/?frag=${ID}`],
    ['an address inside another', `/?next=${encodeURIComponent(`${HOST}/?frag=${ID}`)}`, `https://a.test/?u=${encodeURIComponent(`${HOST}/s/${ID}`)}`],
  ])('%s: no address and no body names the share', async (_name, path, referrer) => {
    const { flags } = await firstLoad(path, referrer)
    expect(packed).toBeGreaterThan(0)
    // Not empty by accident: the visit's first address is in there, cleaned.
    expect(flags[0].body).toContain('$initial_current_url')
    expect(requests.some((r) => r.body.includes('$pageview'))).toBe(true)
    for (const r of requests) expect(`${r.url}\n${r.body}`, r.url).not.toContain(ID)
  }, 20_000)

  it('nor does it carry a linked file, and flags still work', async () => {
    const { a, flags } = await firstLoad('/?model=https%3A%2F%2Fclient.example%2Ftower.ifc&map=terrain')
    expect(flags[0].body).toContain('/?model&map=terrain')
    for (const r of requests) expect(`${r.url}\n${r.body}`, r.url).not.toMatch(/client\.example/)
    await vi.waitFor(() => expect(a.isRevisionCompareEnabled()).toBe(false))
  }, 20_000)
})
