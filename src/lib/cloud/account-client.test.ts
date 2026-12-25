// ─── cloud/account-client.test.ts ─────────────────────────────────────────────
// Same invariants as api-client: zero network without VITE_API_URL (I-1),
// Result everywhere (D-12), bearer token attached, envelope codes mapped.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SUPPORTED_LOCALES } from '../../i18n/registry'
import { rememberBillingLang } from '../billing/billing-lang'
import { liveCheckoutProvider } from '../pricing/checkout-provider'
import { claimPurchase, createApiKey, createCheckout, createGuestCheckout, getEntitlement, getFounderStatus, listApiKeys, parseFounderStatus, revokeApiKey } from './account-client'

const API_URL = 'https://api.example.test'
let fetchSpy: ReturnType<typeof vi.fn>

function jsonResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

beforeEach(() => {
  fetchSpy = vi.fn()
  vi.stubGlobal('fetch', fetchSpy)
  vi.stubEnv('VITE_API_URL', API_URL)
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe('account-client', () => {
  it('makes ZERO fetch calls without VITE_API_URL (I-1)', async () => {
    vi.stubEnv('VITE_API_URL', '')
    for (const r of [
      await getEntitlement('tok'),
      await listApiKeys('tok'),
      await createApiKey('tok'),
      await revokeApiKey('tok', 'id'),
      await createCheckout('tok', { plan: 'pro', interval: 'month' }),
    ]) {
      expect(r.ok).toBe(false)
      if (!r.ok) expect(r.error.code).toBe('cloud_disabled')
    }
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('attaches the bearer token and returns the entitlement body', async () => {
    fetchSpy.mockResolvedValue(jsonResponse(200, {
      plan: 'pro', planStatus: 'active', graceUntil: null, orgId: null, orgRole: null,
    }))
    const r = await getEntitlement('session-token')
    expect(r.ok).toBe(true)
    if (r.ok) expect(r.value.plan).toBe('pro')
    const [url, init] = fetchSpy.mock.calls[0]
    expect(url).toBe(`${API_URL}/entitlement`)
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer session-token')
  })

  it('maps the fail-closed quota envelope', async () => {
    fetchSpy.mockResolvedValue(jsonResponse(429, { error: { code: 'quota_exceeded', message: 'limit' } }))
    const r = await createApiKey('tok')
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.error.code).toBe('quota_exceeded')
  })

  it('never throws on network failure', async () => {
    fetchSpy.mockRejectedValue(new TypeError('down'))
    const r = await createCheckout('tok', { plan: 'pro', interval: 'year' })
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.error.code).toBe('network')
  })
})

describe('account-client billing (T-492)', () => {
  it('maps a bare 409 / 403 / 429 to conflict / forbidden / rate_limited, with Retry-After', async () => {
    fetchSpy.mockResolvedValueOnce(new Response('nope', { status: 409 }))
    const a = await createCheckout('tok', { plan: 'pro', interval: 'year' })
    expect(!a.ok && a.error.code).toBe('conflict')
    fetchSpy.mockResolvedValueOnce(new Response('{}', { status: 403 }))
    const b = await createCheckout('tok', { plan: 'project', interval: 'year' })
    expect(!b.ok && b.error.code).toBe('forbidden')
    fetchSpy.mockResolvedValueOnce(new Response('{}', { status: 429, headers: { 'retry-after': '20' } }))
    const c = await createCheckout('tok', { plan: 'report', pack: 'pack5' })
    expect(!c.ok && c.error).toMatchObject({ code: 'rate_limited', retryAfterSeconds: 20 })
    // A bare 503 is an outage, not "payments are off".
    fetchSpy.mockResolvedValueOnce(new Response('down', { status: 503 }))
    const d = await createCheckout('tok', { plan: 'api' })
    expect(!d.ok && d.error.code).toBe('internal')
    fetchSpy.mockResolvedValueOnce(jsonResponse(409, { error: { code: 'company_required', message: 'x' } }))
    const e = await createCheckout('tok', { plan: 'project', interval: 'month' })
    expect(!e.ok && e.error.code).toBe('company_required')
  })

  it('Project always goes out as one unit: the price does not grow with the projects', async () => {
    fetchSpy.mockResolvedValueOnce(jsonResponse(200, { url: 'https://checkout.stripe.com/x' }))
    await createCheckout('tok', { plan: 'project', interval: 'month', company: 'Acme' })
    const init = fetchSpy.mock.calls[fetchSpy.mock.calls.length - 1][1] as RequestInit
    expect(JSON.parse(String(init.body))).toEqual({ plan: 'project', interval: 'month', company: 'Acme', projects: 1 })
  })

  it('companies off in Clerk (503 orgs_unavailable) keep their code, so the buy page can say it', async () => {
    fetchSpy.mockResolvedValueOnce(jsonResponse(503, { error: { code: 'orgs_unavailable', message: 'x' } }))
    const r = await createCheckout('tok', { plan: 'project', interval: 'year', company: 'Acme' })
    expect(!r.ok && r.error.code).toBe('orgs_unavailable')
    const { startCheckout, resetCheckoutLock } = await import('../billing/billing-actions')
    resetCheckoutLock()
    fetchSpy.mockResolvedValueOnce(jsonResponse(503, { error: { code: 'orgs_unavailable', message: 'x' } }))
    const nav = { redirect: vi.fn(), toReturn: vi.fn() }
    expect(await startCheckout('tok', { plan: 'project', interval: 'year', company: 'Acme' }, { nav: nav as never })).toEqual({ kind: 'orgs_unavailable' })
    expect(nav.toReturn).not.toHaveBeenCalled()
  })

  it('sends the order exactly as the contract says (no prices, no price ids)', async () => {
    fetchSpy.mockResolvedValueOnce(jsonResponse(200, { url: 'https://checkout.stripe.com/x', founderApplied: true }))
    const r = await createCheckout('tok', { plan: 'report', pack: 'single' })
    expect(r.ok && r.value).toEqual({ url: 'https://checkout.stripe.com/x', founderApplied: true })
    const [url, init] = fetchSpy.mock.calls[0]
    expect(url).toBe(`${API_URL}/billing/checkout`)
    expect(JSON.parse(init.body)).toEqual({ plan: 'report', pack: 'single' })
  })

  it('both checkouts carry the language of the purchase; without one, no field', async () => {
    const m = new Map<string, string>()
    vi.stubGlobal('sessionStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => m.set(k, v) })
    fetchSpy.mockImplementation(async () => jsonResponse(200, { url: 'https://checkout.stripe.com/x' }))
    const sent = () => JSON.parse(String((fetchSpy.mock.lastCall![1] as RequestInit).body)) as unknown
    await createGuestCheckout('year'); expect(sent()).toEqual({ interval: 'year' })
    expect(SUPPORTED_LOCALES.slice().sort()).toEqual(['ca', 'de', 'en', 'es', 'fr', 'it', 'ja', 'pt', 'th', 'zh'])
    for (const lang of SUPPORTED_LOCALES) {
      rememberBillingLang(`${lang}-XX`)
      await createGuestCheckout('month'); expect(sent()).toEqual({ interval: 'month', lang })
      await createCheckout('tok', { plan: 'pro', interval: 'year' }); expect(sent()).toEqual({ plan: 'pro', interval: 'year', lang })
      await createCheckout('tok', { plan: 'project', interval: 'year' }); expect(sent()).toEqual({ plan: 'project', interval: 'year', projects: 1, lang })
    }
    // The workspace dialog: the language on screen, not the one of an earlier purchase.
    const redirect = vi.fn()
    void liveCheckoutProvider({ getToken: async () => 'tok', createCheckout, lang: () => 'ja', redirect }).start({ kind: 'plan', plan: 'pro', period: 'yearly' }, { country: 'ES', business: false }, {} as never)
    await vi.waitFor(() => expect(redirect).toHaveBeenCalled())
    expect(sent()).toMatchObject({ plan: 'pro', lang: 'ja' })
  })

  it('founder status: validated, cached 60 s, null on anything odd', async () => {
    expect(parseFounderStatus({ open: true, remaining: 12.7, closesOn: '2027-01-31T22:59:59Z' })).toEqual({ open: true, remaining: 12, closesOn: '2027-01-31' })
    expect(parseFounderStatus({ open: 'yes', remaining: 1, closesOn: '2027-01-31' })).toBeNull()
    expect(parseFounderStatus({ open: true, remaining: Number.NaN, closesOn: '2027-01-31' })).toBeNull()
    expect(parseFounderStatus({ open: true, remaining: 3, closesOn: 'soon' })).toBeNull()
    expect(parseFounderStatus(null)).toBeNull()

    const f = vi.fn(async () => jsonResponse(200, { open: true, remaining: 40, closesOn: '2027-01-31' }))
    const first = await getFounderStatus({ fetchImpl: f as unknown as typeof fetch, now: 1_000_000, fresh: true })
    expect(first).toEqual({ open: true, remaining: 40, closesOn: '2027-01-31' })
    expect((f.mock.calls[0] as unknown[])[0]).toBe(`${API_URL}/billing/founder`)
    // No Authorization header: the endpoint is public.
    expect((f.mock.calls[0] as unknown[])[1]).not.toHaveProperty('headers')
    await getFounderStatus({ fetchImpl: f as unknown as typeof fetch, now: 1_030_000 })
    expect(f).toHaveBeenCalledTimes(1)
    const down = vi.fn(async () => { throw new Error('offline') })
    expect(await getFounderStatus({ fetchImpl: down as unknown as typeof fetch, now: 2_000_000, fresh: true })).toBeNull()
  })
})

it('a claim says what is known of the purchase: the token, the session, both or neither', async () => {
  fetchSpy.mockImplementation(async () => jsonResponse(200, { claimed: false }))
  await claimPurchase('jwt', 'tok', 'cs_test_1')
  await claimPurchase('jwt', null, 'cs_test_1')
  await claimPurchase('jwt', 'tok')
  await claimPurchase('jwt')
  expect(fetchSpy.mock.calls.map(([, init]) => (init as RequestInit).body))
    .toEqual(['{"token":"tok","sessionId":"cs_test_1"}', '{"sessionId":"cs_test_1"}', '{"token":"tok"}', undefined])
  expect(fetchSpy.mock.calls.every(([url]) => url === `${API_URL}/billing/claim`)).toBe(true)
})
