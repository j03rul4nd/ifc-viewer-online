// @vitest-environment jsdom
// What /billing/buy reports at each step of a purchase.
import React, { act, StrictMode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import '../../i18n'

const a = vi.hoisted(() => ({
  trackCheckoutPageViewed: vi.fn(), trackCheckoutSigninRequired: vi.fn(), trackCheckoutStarted: vi.fn(), trackCheckoutBlocked: vi.fn(),
}))
const startCheckout = vi.hoisted(() => vi.fn())
const startGuestCheckout = vi.hoisted(() => vi.fn())
vi.mock('../../lib/analytics', async (orig) => ({ ...(await orig<object>()), ...a }))
vi.mock('../../lib/billing/billing-actions', () => ({ startCheckout, startGuestCheckout, inPlaceNav: {}, openPortal: vi.fn() }))
vi.mock('../../lib/cloud/account-client', async (orig) => ({ ...(await orig<object>()), getFounderStatus: () => Promise.resolve(null) }))

import { useCloudAccountStore, type CloudAccountStatus } from '../../stores/cloudAccountStore'
import BillingBuyPage, { AUTO_WAIT_MS } from './BillingBuyPage'

const CHROME = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0.0.0 Safari/537.36'
let host: HTMLDivElement
let root: Root
const onNavigate = vi.fn()

const session = (status: CloudAccountStatus, token: string | null = 'jwt') =>
  useCloudAccountStore.setState({ status, getToken: status === 'signed-in' ? () => Promise.resolve(token) : null })

async function show(search: string): Promise<void> {
  window.history.replaceState(null, '', `/billing/buy${search}`)
  await act(async () => root.render(
    <StrictMode><BillingBuyPage onNavigateHome={() => {}} onOpenViewer={() => {}} onNavigate={onNavigate} /></StrictMode>,
  ))
}
const pay = () => act(async () => { host.querySelector<HTMLButtonElement>('[data-buy-pay]')!.click() })

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.clearAllMocks()
  // A person's browser: jsdom's own user agent would do, but say so.
  vi.stubGlobal('navigator', Object.create(window.navigator, { userAgent: { value: CHROME }, webdriver: { value: false } }))
  host = document.body.appendChild(document.createElement('div'))
  root = createRoot(host)
})
afterEach(() => { act(() => root.unmount()); host.remove(); session('disabled'); vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.useRealTimers() })

describe('buy page events', () => {
  it('counts the view once, when the session is known', async () => {
    session('loading')
    await show('?plan=pro&interval=month')
    expect(a.trackCheckoutPageViewed).not.toHaveBeenCalled()
    act(() => session('signed-in'))
    expect(a.trackCheckoutPageViewed.mock.calls).toEqual([[{ plan: 'pro', interval: 'month', signed_in: true }]])
    // Another billing period is the same view.
    act(() => host.querySelectorAll<HTMLButtonElement>('[role="radio"]')[0].click())
    expect(a.trackCheckoutPageViewed).toHaveBeenCalledTimes(1)
  })

  it('says when signing in is required', async () => {
    session('anonymous')
    await show('?plan=project')
    expect(a.trackCheckoutPageViewed).toHaveBeenCalledWith({ plan: 'project', interval: 'year', signed_in: false })
    expect(a.trackCheckoutSigninRequired).not.toHaveBeenCalled()
    act(() => host.querySelector<HTMLAnchorElement>('a[href^="/sign-in"]')!.click())
    expect(a.trackCheckoutSigninRequired.mock.calls).toEqual([[{ plan: 'project' }]])
    expect(onNavigate).toHaveBeenCalledWith(expect.stringMatching(/^\/sign-in/))
  })

  it('an expired session also asks to sign in, and starts nothing', async () => {
    session('signed-in', null)
    await show('?plan=pro')
    await pay()
    expect(a.trackCheckoutSigninRequired).toHaveBeenCalledWith({ plan: 'pro' })
    expect(a.trackCheckoutStarted).not.toHaveBeenCalled()
  })

  it.each([
    ['?plan=pro', 'pro', 'year'], ['?plan=project&interval=month', 'project', 'month'],
    ['?plan=report', 'report', 'once'], ['?plan=api', 'api', 'month'],
  ])('%s starts a checkout with its plan and period', async (search, plan, interval) => {
    startCheckout.mockResolvedValue({ kind: 'redirected', founderApplied: false })
    session('signed-in')
    await show(search)
    await pay()
    expect(a.trackCheckoutStarted.mock.calls).toEqual([[{ plan, interval, guest: false }]])
    expect(a.trackCheckoutBlocked).not.toHaveBeenCalled()
  })

  it.each([
    ['company_required', 'company_required'], ['conflict', 'conflict'], ['forbidden', 'forbidden'],
    ['orgs_unavailable', 'orgs_unavailable'], ['rate_limited', 'rate_limited'], ['error', 'error'], ['disabled', 'error'],
  ])('%s is reported as blocked: %s', async (kind, reason) => {
    startCheckout.mockResolvedValue({ kind, retryAfterSeconds: null })
    session('signed-in')
    await show('?plan=project')
    await pay()
    expect(a.trackCheckoutBlocked.mock.calls).toEqual([[{ plan: 'project', reason }]])
  })

  it('a double click is not a block', async () => {
    startCheckout.mockResolvedValue({ kind: 'busy' })
    session('signed-in')
    await show('?plan=pro')
    await pay()
    expect(a.trackCheckoutBlocked).not.toHaveBeenCalled()
  })
})

const state = () => host.querySelector('[data-billing-state]')!.getAttribute('data-billing-state')
const never = () => new Promise<never>(() => {})
const GO = '?plan=pro&interval=year&go=1'

describe('billing off: the page is as it was', () => {
  it('go=1 opens nothing and a signed-out buyer signs in', async () => {
    session('anonymous')
    await show(GO)
    expect(startGuestCheckout).not.toHaveBeenCalled()
    expect(state()).toBe('buy-pro')
    expect(host.querySelector('[data-buy-pay]')).toBeNull()
    expect(host.querySelector('a[href^="/sign-in"]')).not.toBeNull()
  })
})

describe('billing on, without go', () => {
  beforeEach(() => { vi.stubEnv('VITE_BILLING_ENABLED', 'true') })

  it('signed out: pay is the main button, signing in the second one', async () => {
    startGuestCheckout.mockResolvedValue({ kind: 'redirected', founderApplied: false })
    session('anonymous')
    await show('?plan=pro&interval=month')
    expect(startGuestCheckout).not.toHaveBeenCalled()
    expect(host.querySelector('a[href^="/sign-in"]')).not.toBeNull()
    await pay()
    expect(startGuestCheckout.mock.calls).toEqual([['month', {}]])
    expect(a.trackCheckoutStarted.mock.calls).toEqual([[{ plan: 'pro', interval: 'month', guest: true }]])
    expect(onNavigate).not.toHaveBeenCalled()
  })

  it('the day’s limit without an account: says to sign in, on the page', async () => {
    startGuestCheckout.mockResolvedValue({ kind: 'guest_limit' })
    session('anonymous')
    await show('?plan=pro')
    await pay()
    expect(host.querySelector('[data-buy-notice="guest_limit"]')).not.toBeNull()
    expect(host.querySelector('a[href^="/sign-in"]')).not.toBeNull()
    expect(a.trackCheckoutBlocked.mock.calls).toEqual([[{ plan: 'pro', reason: 'rate_limited' }]])
  })

  it.each(['project', 'report', 'api'])('%s still needs an account, even with go=1', async (plan) => {
    session('anonymous')
    await show(`?plan=${plan}&go=1`)
    expect(host.querySelector('[data-buy-pay]')).toBeNull()
    expect(host.querySelector('a[href^="/sign-in"]')).not.toBeNull()
    expect(startGuestCheckout).not.toHaveBeenCalled()
  })

  it('already paid as a guest: goes to claim it, and never pays again', async () => {
    startCheckout.mockResolvedValue({ kind: 'claim_available' })
    session('signed-in')
    await show('?plan=pro')
    await pay()
    expect(a.trackCheckoutBlocked.mock.calls).toEqual([[{ plan: 'pro', reason: 'claim_available' }]])
    expect(onNavigate.mock.calls).toEqual([['/billing/return?status=success&guest=1']])
    expect(startCheckout).toHaveBeenCalledTimes(1)
  })
})

describe('billing on, go=1', () => {
  beforeEach(() => { vi.stubEnv('VITE_BILLING_ENABLED', 'true') })

  it('waits for the session, then a signed-out buyer goes to the guest checkout, once', async () => {
    startGuestCheckout.mockImplementation(never)
    session('loading')
    await show(GO)
    expect(state()).toBe('buy-opening')
    expect(startGuestCheckout).not.toHaveBeenCalled()
    await act(async () => session('anonymous'))
    expect(startGuestCheckout).toHaveBeenCalledTimes(1)
    expect(startGuestCheckout.mock.calls[0][0]).toBe('year')
    expect(startCheckout).not.toHaveBeenCalled()
    expect(state()).toBe('buy-opening')
  })

  it('signed in: the normal checkout', async () => {
    startCheckout.mockImplementation(never)
    session('signed-in')
    await show(GO)
    expect(startCheckout).toHaveBeenCalledTimes(1)
    expect(startCheckout.mock.calls[0].slice(0, 2)).toEqual(['jwt', { plan: 'pro', interval: 'year' }])
    expect(startGuestCheckout).not.toHaveBeenCalled()
  })

  it('back from Stripe does not loop: the address has no go any more', async () => {
    startGuestCheckout.mockResolvedValue({ kind: 'redirected', founderApplied: false })
    session('anonymous')
    await show(GO)
    expect(window.location.search).toBe('?plan=pro&interval=year')
    // Back: the browser loads that same address again.
    act(() => root.unmount())
    root = createRoot(host)
    await show(window.location.search)
    expect(state()).toBe('buy-pro')
    expect(startGuestCheckout).toHaveBeenCalledTimes(1)
  })

  it('back from Stripe to the page kept in memory shows the card', async () => {
    startGuestCheckout.mockResolvedValue({ kind: 'redirected', founderApplied: false })
    session('anonymous')
    await show(GO)
    await act(async () => { window.dispatchEvent(Object.assign(new Event('pageshow'), { persisted: true })) })
    expect(state()).toBe('buy-pro')
    expect(host.querySelector<HTMLButtonElement>('[data-buy-pay]')!.disabled).toBe(false)
    expect(startGuestCheckout).toHaveBeenCalledTimes(1)
  })

  it.each(['error', 'disabled'])('%s shows the card with a line, in place', async (kind) => {
    startGuestCheckout.mockResolvedValue({ kind })
    session('anonymous')
    await show(GO)
    expect(state()).toBe('buy-pro')
    expect(host.querySelector('[data-buy-notice="not_opened"]')).not.toBeNull()
    expect(startGuestCheckout).toHaveBeenCalledTimes(1)
  })

  it('a slow answer shows the card, and the late one is told to go nowhere', async () => {
    vi.useFakeTimers()
    startGuestCheckout.mockImplementation(never)
    session('anonymous')
    await show(GO)
    await act(async () => { vi.advanceTimersByTime(AUTO_WAIT_MS) })
    expect(state()).toBe('buy-pro')
    expect(host.querySelector('[data-buy-notice="not_opened"]')).not.toBeNull()
    expect((startGuestCheckout.mock.calls[0][1] as { signal: AbortSignal }).signal.aborted).toBe(true)
    expect(host.querySelector<HTMLButtonElement>('[data-buy-pay]')!.disabled).toBe(false)
  })

  it('a session that never loads shows the card, and starts nothing later', async () => {
    vi.useFakeTimers()
    session('loading')
    await show(GO)
    await act(async () => { vi.advanceTimersByTime(AUTO_WAIT_MS) })
    expect(state()).toBe('buy-pro')
    await act(async () => session('anonymous'))
    expect(startGuestCheckout).not.toHaveBeenCalled()
  })

  it.each([['Googlebot', 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)', false], ['an automated browser', CHROME, true]])('%s never starts it', async (_n, ua, webdriver) => {
    vi.stubGlobal('navigator', Object.create(window.navigator, { userAgent: { value: ua }, webdriver: { value: webdriver } }))
    session('anonymous')
    await show(GO)
    expect(state()).toBe('buy-pro')
    expect(startGuestCheckout).not.toHaveBeenCalled()
  })
})
