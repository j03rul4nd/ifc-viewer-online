// @vitest-environment jsdom
// Opening payment: one at a time, and an abandoned attempt goes nowhere.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { finishPayment, isStripeUrl, resetCheckoutLock, startCheckout, startGuestCheckout } from './billing-actions'

const STRIPE = 'https://checkout.stripe.com/c/pay/cs_test_1'
const nav = () => ({ redirect: vi.fn(), toReturn: vi.fn() })
beforeEach(() => resetCheckoutLock())

describe('the founder price was announced', () => {
  it('leaves for Stripe only when the server applied it', async () => {
    for (const founderApplied of [false, undefined]) {
      const n = nav(), create = vi.fn().mockResolvedValue({ ok: true, value: { url: STRIPE, founderApplied } })
      expect(await startGuestCheckout('year', { create, nav: n, expectFounder: true })).toEqual({ kind: 'offer_ended' })
      expect(n.redirect).not.toHaveBeenCalled()
      // The next click may start at once.
      expect(await startGuestCheckout('year', { create, nav: n })).toMatchObject({ kind: 'redirected' })
      expect(n.redirect).toHaveBeenCalledTimes(1)
      resetCheckoutLock()
    }
    const n = nav(), create = vi.fn().mockResolvedValue({ ok: true, value: { url: STRIPE, founderApplied: true } })
    expect(await startCheckout('tok', { plan: 'project', interval: 'year' }, { create, nav: n, expectFounder: true })).toMatchObject({ kind: 'redirected' })
  })
})

describe('startGuestCheckout', () => {
  it('sends the period and leaves for Stripe', async () => {
    const n = nav(), create = vi.fn().mockResolvedValue({ ok: true, value: { url: STRIPE, founderApplied: true } })
    expect(await startGuestCheckout('year', { create, nav: n })).toEqual({ kind: 'redirected', founderApplied: true })
    expect(create).toHaveBeenCalledWith('year')
    expect(n.redirect).toHaveBeenCalledWith(STRIPE)
  })

  it('never leaves for another site', async () => {
    const n = nav()
    expect(await startGuestCheckout('year', { create: vi.fn().mockResolvedValue({ ok: true, value: { url: 'https://evil.test/' } }), nav: n })).toEqual({ kind: 'error' })
    expect(n.redirect).not.toHaveBeenCalled()
  })

  it('abandoned: the late answer does not redirect, and a new click may start at once', async () => {
    const n = nav(), ctl = new AbortController()
    let answer!: (v: unknown) => void
    const first = startGuestCheckout('year', { create: () => new Promise((r) => { answer = r as never }), nav: n, signal: ctl.signal })
    ctl.abort()
    const create = vi.fn().mockResolvedValue({ ok: true, value: { url: STRIPE } })
    expect((await startGuestCheckout('month', { create, nav: nav() })).kind).toBe('redirected')
    answer({ ok: true, value: { url: STRIPE } })
    expect(await first).toEqual({ kind: 'abandoned' })
    expect(n.redirect).not.toHaveBeenCalled()
    // Its end does not free the lock of the one that is leaving.
    expect(await startGuestCheckout('month', { create, nav: nav() })).toEqual({ kind: 'busy' })
  })
})

it('claim_available is told to the page, with no return page and no redirect', async () => {
  const n = nav()
  const create = vi.fn().mockResolvedValue({ ok: false, error: { code: 'claim_available' } })
  expect(await startCheckout('jwt', { plan: 'pro', interval: 'year' }, { create, nav: n })).toEqual({ kind: 'claim_available' })
  expect(n.redirect).not.toHaveBeenCalled()
  expect(n.toReturn).not.toHaveBeenCalled()
})

it('the day’s limit of payments without an account asks to sign in; a burst only waits', async () => {
  const limited = (retryAfterSeconds: number) => vi.fn().mockResolvedValue({ ok: false, error: { code: 'rate_limited', retryAfterSeconds } })
  expect(await startGuestCheckout('year', { create: limited(40_000), nav: nav() })).toEqual({ kind: 'guest_limit' })
  expect(await startGuestCheckout('year', { create: limited(60), nav: nav() })).toEqual({ kind: 'rate_limited', retryAfterSeconds: 60 })
  expect(await startGuestCheckout('year', { create: vi.fn().mockResolvedValue({ ok: false, error: { code: 'daily_cap' } }), nav: nav() })).toEqual({ kind: 'guest_limit' })
})

describe('an earlier payment', () => {
  const order = { plan: 'pro', interval: 'year' } as const
  const answer = (error: object) => vi.fn().mockResolvedValue({ ok: false, error })

  it.each(['payment_processing', 'contact_support'])('%s stays on the page and opens nothing', async (code) => {
    const n = nav()
    expect(await startCheckout('jwt', order, { create: answer({ code }), nav: n })).toEqual({ kind: code })
    expect(n.redirect).not.toHaveBeenCalled()
    expect(n.toReturn).not.toHaveBeenCalled()
  })

  it('payment_pending hands over its address, only when it is Stripe’s, and does not leave by itself', async () => {
    const n = nav(), payUrl = 'https://invoice.stripe.com/i/acct_1/test_x'
    expect(await startCheckout('jwt', order, { create: answer({ code: 'payment_pending', payUrl }), nav: n })).toEqual({ kind: 'payment_pending', payUrl })
    expect(await startCheckout('jwt', order, { create: answer({ code: 'payment_pending', payUrl: 'https://evil.test/' }), nav: n })).toEqual({ kind: 'payment_pending', payUrl: null })
    expect(await startCheckout('jwt', order, { create: answer({ code: 'payment_pending' }), nav: n })).toEqual({ kind: 'payment_pending', payUrl: null })
    expect(n.redirect).not.toHaveBeenCalled()
  })

  it('only https on stripe.com', () => {
    for (const u of ['https://stripe.com/x', 'https://invoice.stripe.com/i/1', 'https://checkout.stripe.com/c/pay/cs_1']) expect(isStripeUrl(u), u).toBe(true)
    for (const u of ['http://invoice.stripe.com/i/1', 'https://evilstripe.com/', 'https://stripe.com.evil.test/', 'https://stripe.com@evil.test/', 'https://x:y@stripe.com/', 'javascript:alert(1)', '/billing', '']) expect(isStripeUrl(u), u).toBe(false)
  })

  it('opens it in a new tab that cannot reach back, and says when the browser blocked it', () => {
    const url = 'https://invoice.stripe.com/i/1', tab = { opener: {} } as unknown as Window
    const open = vi.fn((): Window | null => tab)
    expect(finishPayment(url, open)).toBe('opened')
    expect(open.mock.calls).toEqual([[url]])
    expect(tab.opener).toBeNull()
    expect(finishPayment(url, () => null)).toBe('blocked')
    open.mockClear()
    expect(finishPayment('https://evil.test/', open)).toBe('blocked')
    expect(open).not.toHaveBeenCalled()
  })
})

describe('the answer as the server sends it', () => {
  const payUrl = 'https://invoice.stripe.com/i/1'
  it('payUrl comes inside error', async () => {
    const body = { error: { code: 'payment_pending', payUrl } }
    vi.stubEnv('VITE_API_URL', 'https://api.test')
    vi.stubEnv('VITE_CLERK_PUBLISHABLE_KEY', 'pk_test_x')
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status: 409 })))
    expect(await startCheckout('jwt', { plan: 'pro', interval: 'year' }, { nav: nav() })).toEqual({ kind: 'payment_pending', payUrl })
    vi.unstubAllGlobals(); vi.unstubAllEnvs()
  })
})

it('an answer for a page the buyer has left goes nowhere, failed or not', async () => {
  const n = nav(), gone = () => true
  expect(await startGuestCheckout('year', { create: vi.fn().mockResolvedValue({ ok: true, value: { url: STRIPE } }), nav: n, gone })).toEqual({ kind: 'abandoned' })
  expect(await startGuestCheckout('year', { create: vi.fn().mockRejectedValue(new Error('x')), nav: n, gone })).toEqual({ kind: 'abandoned' })
  expect(n.redirect).not.toHaveBeenCalled()
  expect(n.toReturn).not.toHaveBeenCalled()
})
