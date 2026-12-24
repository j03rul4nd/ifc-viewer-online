// @vitest-environment jsdom
// Opening payment: one at a time, and an abandoned attempt goes nowhere.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { resetCheckoutLock, startCheckout, startGuestCheckout } from './billing-actions'

const STRIPE = 'https://checkout.stripe.com/c/pay/cs_test_1'
const nav = () => ({ redirect: vi.fn(), toReturn: vi.fn() })
beforeEach(() => resetCheckoutLock())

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
