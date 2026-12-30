// @vitest-environment jsdom
// What /billing/buy reports at each step of a purchase.
import React, { act, StrictMode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import i18n from 'i18next'
import '../../i18n'

const a = vi.hoisted(() => ({
  noteCheckoutSource: vi.fn(), trackCheckoutPageViewed: vi.fn(), trackCheckoutSigninRequired: vi.fn(), trackCheckoutStarted: vi.fn(), trackCheckoutBlocked: vi.fn(),
  trackGuestClaimed: vi.fn(), trackCheckoutCompleted: vi.fn(),
}))
const startCheckout = vi.hoisted(() => vi.fn())
const startGuestCheckout = vi.hoisted(() => vi.fn())
const getFounderStatus = vi.hoisted(() => vi.fn((): Promise<object | null> => Promise.resolve(null)))
const finishPayment = vi.hoisted(() => vi.fn((): 'opened' | 'blocked' => 'opened'))
const claimPurchase = vi.hoisted(() => vi.fn())
const getEntitlement = vi.hoisted(() => vi.fn())
vi.mock('../../lib/analytics', async (orig) => ({ ...(await orig<object>()), ...a }))
vi.mock('../../lib/billing/billing-actions', () => ({ startCheckout, startGuestCheckout, inPlaceNav: {}, openPortal: vi.fn(), finishPayment }))
vi.mock('../../lib/cloud/account-client', async (orig) => ({ ...(await orig<object>()), getFounderStatus, claimPurchase, getEntitlement }))

import { useCloudAccountStore, type CloudAccountStatus } from '../../stores/cloudAccountStore'
import { BILLING_LANG_KEY, readBillingLang } from '../../lib/billing/billing-lang'
import { GUEST_STARTED_RECENT_MS, noteGuestPurchase, readGuestPurchase } from '../../lib/billing/guest-purchase'
import BillingBuyPage, { AUTO_WAIT_MS, SESSION_WAIT_MS } from './BillingBuyPage'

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
  localStorage.clear()
  // A person's browser: jsdom's own user agent would do, but say so.
  vi.stubGlobal('navigator', Object.create(window.navigator, { userAgent: { value: CHROME }, webdriver: { value: false } }))
  host = document.body.appendChild(document.createElement('div'))
  root = createRoot(host)
})
afterEach(() => { act(() => root.unmount()); host.remove(); session('disabled'); vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.useRealTimers() })

it.each([['anonymous', startGuestCheckout], ['signed-in', startCheckout]] as const)('%s: the language on screen is noted before the payment is asked for, over an older one', async (who, start) => {
  vi.stubEnv('VITE_BILLING_ENABLED', 'true')
  await i18n.loadNamespaces('billing')
  let noted: string | null = null
  start.mockImplementation(() => { noted = readBillingLang(); return Promise.resolve({ kind: 'busy' }) })
  sessionStorage.setItem(BILLING_LANG_KEY, 'de')
  session(who)
  await show('?plan=pro&interval=month')
  await pay()
  expect(noted).toBe('en')
})

describe('the limits of server conversion, before paying', () => {
  beforeAll(() => i18n.loadNamespaces('billing'))
  const limits = () => host.querySelector('[data-buy-limits]')?.textContent ?? null
  it('Pro, marked as coming while billing is off', async () => {
    session('anonymous')
    await show('?plan=pro')
    expect(limits()).toContain('IFC files up to 600 MB converted on our servers (coming): 20 a month.')
    expect(limits()).toMatch(/10 times a day.* 2 at a time.* 90 days.* 1 GB/)
  })
  it('Project, for the whole company, without the mark once on sale', async () => {
    vi.stubEnv('VITE_BILLING_ENABLED', 'true')
    session('anonymous')
    await show('?plan=project')
    expect(limits()).toContain('converted on our servers: 150 a month for the whole company.')
    expect(limits()).toMatch(/10 times a day.* 2 at a time.* 90 days.* 2 GB/)
  })
  it('not on a plan without conversion', async () => {
    session('anonymous')
    await show('?plan=report')
    expect(limits()).toBeNull()
  })
})

const isMain = (el: Element) => el.className.includes('bg-[var(--accent)]')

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

  it('says which notice it was opened from, so the notice can be followed to the payment', async () => {
    session('anonymous')
    await show('?plan=pro&interval=month&from=large_file')
    expect(a.noteCheckoutSource).toHaveBeenCalledWith('large_file')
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
  it('go=1 opens nothing for someone signed in either', async () => {
    session('signed-in')
    await show(GO)
    expect(startCheckout).not.toHaveBeenCalled()
    expect(state()).toBe('buy-pro')
  })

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
    expect(startGuestCheckout.mock.calls).toEqual([['month', { signal: expect.any(AbortSignal) as AbortSignal, gone: expect.any(Function) as () => boolean, expectFounder: false }]])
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

  it('a session that never loads: the card, where a guest can pay', async () => {
    vi.useFakeTimers()
    startGuestCheckout.mockImplementation(never)
    session('loading')
    await show(GO)
    await act(async () => { vi.advanceTimersByTime(SESSION_WAIT_MS) })
    expect(state()).toBe('buy-pro')
    expect(startGuestCheckout).not.toHaveBeenCalled()
    await pay()
    expect(startGuestCheckout).toHaveBeenCalledTimes(1)
    expect(startCheckout).not.toHaveBeenCalled()
  })

  it.each([['Googlebot', 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)', false], ['an automated browser', CHROME, true]])('%s never starts it', async (_n, ua, webdriver) => {
    vi.stubGlobal('navigator', Object.create(window.navigator, { userAgent: { value: ua }, webdriver: { value: webdriver } }))
    session('anonymous')
    await show(GO)
    expect(state()).toBe('buy-pro')
    expect(startGuestCheckout).not.toHaveBeenCalled()
  })
})

describe('an earlier payment decides', () => {
  const PAY_URL = 'https://invoice.stripe.com/i/acct_1/secret_x'
  const ask = async () => { session('signed-in'); await show('?plan=pro'); await pay() }
  const press = (sel: string) => act(async () => { host.querySelector<HTMLElement>(sel)!.click() })

  const free = { ok: true, value: { plan: 'free', planStatus: 'active' } }
  const pro = { ok: true, value: { plan: 'pro', planStatus: 'active' } }

  it('half done: one button that opens that payment in a new tab, and its address goes nowhere else', async () => {
    startCheckout.mockResolvedValue({ kind: 'payment_pending', payUrl: PAY_URL })
    await ask()
    expect(host.querySelector('[data-buy-pay]')).toBeNull()
    expect(host.querySelector('[data-buy-paid]')).toBeNull()
    expect(host.innerHTML).not.toContain('secret_x')
    await press('[data-buy-finish]')
    expect(finishPayment.mock.calls).toEqual([[PAY_URL]])
    expect(host.querySelector('[data-buy-paid]')).not.toBeNull()
    expect(host.querySelector('[data-buy-finish-link]')).toBeNull()
    expect(a.trackCheckoutBlocked.mock.calls).toEqual([[{ plan: 'pro', reason: 'payment_pending' }]])
    expect(JSON.stringify(Object.values(a).map((f) => f.mock.calls))).not.toContain('stripe.com')
  })

  it('the browser blocked the tab: shows the link', async () => {
    startCheckout.mockResolvedValue({ kind: 'payment_pending', payUrl: PAY_URL })
    finishPayment.mockReturnValueOnce('blocked')
    await ask()
    await press('[data-buy-finish]')
    const link = host.querySelector<HTMLAnchorElement>('[data-buy-finish-link]')!
    expect([link.href, link.target, link.rel]).toEqual([PAY_URL, '_blank', 'noopener noreferrer'])
    expect(host.querySelector('[data-buy-paid]')).not.toBeNull()
  })

  it('«I have paid»: not in yet, then in; it claims and never opens a payment', async () => {
    startCheckout.mockResolvedValue({ kind: 'payment_pending', payUrl: PAY_URL })
    await ask()
    await press('[data-buy-finish]')
    claimPurchase.mockResolvedValue({ ok: true, value: { claimed: false } })
    getEntitlement.mockResolvedValue(free)
    await press('[data-buy-paid]')
    expect(host.querySelector('[data-buy-not-yet]')).not.toBeNull()
    expect(onNavigate).not.toHaveBeenCalled()
    claimPurchase.mockResolvedValue({ ok: true, value: { claimed: true, plan: 'pro' } })
    getEntitlement.mockResolvedValue(pro)
    await press('[data-buy-paid]')
    expect(onNavigate.mock.calls).toEqual([['/billing/return?status=success&guest=1']])
    expect(a.trackGuestClaimed).toHaveBeenCalledTimes(1)
    expect(a.trackCheckoutCompleted.mock.calls).toEqual([[{ plan: 'pro' }]])
    expect(startCheckout).toHaveBeenCalledTimes(1)
  })

  it('«I have paid» sends the session this tab came back from Stripe with', async () => {
    sessionStorage.setItem('ifc.billing.session', JSON.stringify({ token: 'cs_test_abc', at: Date.now() }))
    startCheckout.mockResolvedValue({ kind: 'payment_pending', payUrl: PAY_URL })
    await ask()
    await press('[data-buy-finish]')
    claimPurchase.mockResolvedValue({ ok: true, value: { claimed: true, plan: 'pro' } })
    getEntitlement.mockResolvedValue(pro)
    await press('[data-buy-paid]')
    sessionStorage.removeItem('ifc.billing.session')
    expect(claimPurchase).toHaveBeenLastCalledWith(expect.anything(), null, 'cs_test_abc')
  })

  it('half done with no usable address: write to us', async () => {
    startCheckout.mockResolvedValue({ kind: 'payment_pending', payUrl: null })
    await ask()
    expect(host.querySelector('[data-buy-finish]')).toBeNull()
    expect(host.querySelector('[data-buy-notice] a[href="mailto:hola@ifcvieweronline.eu"]')).not.toBeNull()
  })

  it('being confirmed: trying again claims, and never asks for a payment', async () => {
    startCheckout.mockResolvedValue({ kind: 'payment_processing' })
    claimPurchase.mockResolvedValue({ ok: true, value: { claimed: false } })
    getEntitlement.mockResolvedValue(free)
    await ask()
    expect(host.querySelector('[data-buy-pay]')).toBeNull()
    await press('[data-buy-recheck]')
    expect(host.querySelector('[data-buy-notice="payment_processing"] [data-buy-not-yet]')).not.toBeNull()
    expect(startCheckout).toHaveBeenCalledTimes(1)
    expect(a.trackCheckoutBlocked.mock.calls).toEqual([[{ plan: 'pro', reason: 'payment_processing' }]])
  })

  it('contact_support: the address of the site, and no way to pay again', async () => {
    startCheckout.mockResolvedValue({ kind: 'contact_support' })
    await ask()
    expect(host.querySelector('[data-buy-notice="contact_support"] a[href="mailto:hola@ifcvieweronline.eu"]')).not.toBeNull()
    expect(host.querySelector('[data-buy-pay]')).toBeNull()
    expect(a.trackCheckoutBlocked.mock.calls).toEqual([[{ plan: 'pro', reason: 'contact_support' }]])
  })

  it('opened by itself (go=1): the same, on the card', async () => {
    vi.stubEnv('VITE_BILLING_ENABLED', 'true')
    startCheckout.mockResolvedValue({ kind: 'payment_pending', payUrl: PAY_URL })
    session('signed-in')
    await show(GO)
    expect(state()).toBe('buy-pro')
    expect(host.querySelector('[data-buy-finish]')).not.toBeNull()
    expect(finishPayment).not.toHaveBeenCalled()
    expect(startCheckout).toHaveBeenCalledTimes(1)
  })
})

describe('the amount while payment opens', () => {
  const opening = async (search: string, founder: object | null) => {
    vi.stubEnv('VITE_BILLING_ENABLED', 'true')
    getFounderStatus.mockResolvedValueOnce(founder).mockResolvedValueOnce(founder)
    startGuestCheckout.mockImplementation(never)
    session('anonymous')
    await show(search)
    expect(state()).toBe('buy-opening')
    return host.querySelector('[data-billing-state]')!.textContent!
  }
  // Open for as long as the test may run.
  const OPEN = { open: true, remaining: 37, total: 50, closesOn: '2099-01-31', discountPct: 30 }

  it('is the founder price when it applies', async () => {
    expect(await opening(GO, OPEN)).toContain('€201.60')
  })
  it('is the full year when the offer is closed', async () => {
    const text = await opening(GO, { ...OPEN, open: false, remaining: 0 })
    expect(text).toContain('€288')
    expect(text).not.toContain('201')
  })
  it('is not said while it is not known', async () => {
    expect(await opening(GO, null)).not.toContain('€')
  })
  it('monthly has no offer: said at once', async () => {
    expect(await opening('?plan=pro&interval=month&go=1', null)).toContain('€29')
  })
})

describe('the founder places run out', () => {
  const OPEN = { open: true, remaining: 1, closesOn: '2099-01-31' }
  const FULL = { open: false, remaining: 0, closesOn: '2027-01-31' }
  beforeEach(() => { vi.stubEnv('VITE_BILLING_ENABLED', 'true'); vi.useFakeTimers({ now: Date.parse('2027-01-20T12:00:00Z'), toFake: ['Date'] }); session('anonymous') })

  it('payment that opens by itself stops on the card with the full price', async () => {
    getFounderStatus.mockResolvedValueOnce(FULL).mockResolvedValueOnce(FULL)
    startGuestCheckout.mockResolvedValueOnce({ kind: 'offer_ended' })
    await show(GO)
    expect(startGuestCheckout.mock.calls[0][1]).toMatchObject({ expectFounder: true })
    expect(state()).toBe('buy-pro')
    expect(host.querySelector('[data-buy-notice="offer_ended"]')!.textContent).toContain('€288')
    expect(host.querySelector('[data-first-year]')).toBeNull()
  })

  it('announced on the card and gone at the click: the full price, and only a second click pays it', async () => {
    getFounderStatus.mockResolvedValueOnce(OPEN).mockResolvedValueOnce(OPEN)
    startGuestCheckout.mockResolvedValueOnce({ kind: 'offer_ended' }).mockResolvedValueOnce({ kind: 'redirected', founderApplied: false })
    await show('?plan=pro&interval=year')
    expect(host.querySelector('[data-first-year]')!.textContent).toBe('€201.60')
    expect(host.querySelector('[data-founder-line]')!.textContent).toContain('first 50 purchases or until 31 January 2099')
    await pay()
    expect(host.querySelector('[data-first-year]')).toBeNull()
    expect(host.querySelector('[data-buy-price]')!.textContent).toContain('€288')
    await pay()
    expect(startGuestCheckout.mock.calls[1][1]).toMatchObject({ expectFounder: false })
  })

  it('full before arriving: said beside the price, and the click pays it', async () => {
    getFounderStatus.mockResolvedValueOnce(FULL).mockResolvedValueOnce(FULL)
    startGuestCheckout.mockResolvedValueOnce({ kind: 'redirected', founderApplied: false })
    await show('?plan=pro&interval=year')
    expect(host.querySelector('[data-founder-gone]')!.textContent).toContain('€288')
    await pay()
    expect(startGuestCheckout.mock.calls[0][1]).toMatchObject({ expectFounder: false })
  })
})

describe('the session is slow or never comes', () => {
  beforeEach(() => { vi.stubEnv('VITE_BILLING_ENABLED', 'true'); vi.useFakeTimers() })
  const wait = () => act(async () => { vi.advanceTimersByTime(SESSION_WAIT_MS) })

  it('Pro: pay opens after a short wait; signed in later, the account is used', async () => {
    startCheckout.mockImplementation(never)
    session('loading')
    await show('?plan=pro')
    expect(host.querySelector('[data-buy-pay]')).toBeNull()
    await wait()
    expect(host.querySelector<HTMLButtonElement>('[data-buy-pay]')!.disabled).toBe(false)
    await act(async () => session('signed-in'))
    await pay()
    expect(startCheckout).toHaveBeenCalledTimes(1)
    expect(startGuestCheckout).not.toHaveBeenCalled()
  })
  it('the other plans offer to sign in', async () => {
    session('loading')
    await show('?plan=report')
    await wait()
    expect(host.querySelector('a[href^="/sign-in"]')).not.toBeNull()
  })
})

describe('leaving while payment is being opened', () => {
  beforeEach(() => { vi.stubEnv('VITE_BILLING_ENABLED', 'true') })
  const signalOf = () => (startGuestCheckout.mock.calls[0][1] as { signal: AbortSignal }).signal

  it.each([['by itself', GO], ['with the button', '?plan=pro']])('cancels it: %s', async (_n, search) => {
    startGuestCheckout.mockImplementation(never)
    session('anonymous')
    await show(search)
    if (search !== GO) await pay()
    expect(signalOf().aborted).toBe(false)
    await act(async () => { root.unmount() })
    root = createRoot(host)
    expect(signalOf().aborted).toBe(true)
  })
  it('counts as gone as soon as the address changes, while the page is still fading out', async () => {
    startGuestCheckout.mockImplementation(never)
    session('anonymous')
    await show('?plan=pro')
    await pay()
    const { gone } = startGuestCheckout.mock.calls[0][1] as { gone: () => boolean }
    expect(gone()).toBe(false)
    window.history.pushState(null, '', '/')
    expect(gone()).toBe(true)
  })
  it('choosing another period cancels it too', async () => {
    startGuestCheckout.mockImplementation(never)
    session('anonymous')
    await show('?plan=pro')
    await pay()
    await act(async () => { host.querySelectorAll<HTMLButtonElement>('[role="radio"]')[1].click() })
    expect(signalOf().aborted).toBe(true)
    expect(host.querySelector<HTMLButtonElement>('[data-buy-pay]')!.disabled).toBe(false)
  })
})

describe('already paid on this device', () => {
  beforeEach(() => { vi.stubEnv('VITE_BILLING_ENABLED', 'true') })
  const activate = () => host.querySelector<HTMLButtonElement>('[data-buy-activate]')

  it.each(['anonymous', 'signed-in'] as const)('%s: activating comes first, even with go=1; paying again is the other choice', async (who) => {
    noteGuestPurchase('paid')
    startGuestCheckout.mockImplementation(never); startCheckout.mockImplementation(never)
    session(who)
    await show(GO)
    expect(startGuestCheckout).not.toHaveBeenCalled()
    expect(startCheckout).not.toHaveBeenCalled()
    const buttons = [...host.querySelectorAll('[data-buy-activate],[data-buy-pay]')]
    expect(buttons[0]).toBe(activate())
    expect(buttons[1].textContent).toBe('Buy and pay')
    await act(async () => activate()!.click())
    expect(onNavigate.mock.calls).toEqual([['/billing/return?status=success&guest=1']])
    await pay()
    expect(startGuestCheckout.mock.calls.length + startCheckout.mock.calls.length).toBe(1)
  })
  it('paid in another tab: this one learns it', async () => {
    session('anonymous')
    await show('?plan=pro')
    expect(activate()).toBeNull()
    noteGuestPurchase('paid')
    await act(async () => { window.dispatchEvent(new StorageEvent('storage')) })
    expect(host.querySelector('[data-buy-bought]')).not.toBeNull()
  })
  it.each(['anonymous', 'signed-in'] as const)('%s: opened a short while ago, even with go=1, nothing opens by itself; both choices, one click each', async (who) => {
    noteGuestPurchase('started')
    startGuestCheckout.mockImplementation(never); startCheckout.mockImplementation(never)
    session(who)
    await show(GO)
    expect(startGuestCheckout.mock.calls.length + startCheckout.mock.calls.length).toBe(0)
    const buttons = [...host.querySelectorAll('[data-buy-activate],[data-buy-pay]')]
    expect(buttons.map((b) => b.textContent)).toEqual(['Buy and pay', 'Have you already paid? Activate my purchase'])
    expect(buttons.map(isMain)).toEqual([true, false])
    // Two buttons; the rest are text links.
    expect(host.querySelectorAll('[data-buy-links] a')).toHaveLength(who === 'anonymous' ? 2 : 1)
    expect(host.querySelectorAll('[data-buy-links] button, [data-buy-links] .h-\\[40px\\]')).toHaveLength(0)
    expect(host.querySelector('[data-buy-bought]')).toBeNull()
    await act(async () => activate()!.click())
    expect(onNavigate.mock.calls).toEqual([['/billing/return?status=success&guest=1']])
    await pay()
    expect(startGuestCheckout.mock.calls.length + startCheckout.mock.calls.length).toBe(1)
  })
  it('opened longer ago than Stripe’s page lasts: go=1 opens payment as always', async () => {
    noteGuestPurchase('started', Date.now() - GUEST_STARTED_RECENT_MS)
    startGuestCheckout.mockImplementation(never)
    session('anonymous')
    await show(GO)
    expect(startGuestCheckout).toHaveBeenCalledTimes(1)
  })
  it('only opened, not known to be paid: paying is there, and so is activating', async () => {
    startGuestCheckout.mockResolvedValue({ kind: 'redirected', founderApplied: false })
    session('anonymous')
    await show('?plan=pro')
    await pay()
    expect(readGuestPurchase()).toBe('started')
    await act(async () => { window.dispatchEvent(new Event('focus')) })
    expect(host.querySelector('[data-buy-bought]')).toBeNull()
    expect(activate()).not.toBeNull()
  })
  it('another tab is opening a payment: it says so', async () => {
    startGuestCheckout.mockResolvedValue({ kind: 'other_tab' })
    session('anonymous')
    await show(GO)
    expect(host.querySelector('[data-buy-notice="other_tab"]')).not.toBeNull()
    expect(a.trackCheckoutBlocked).not.toHaveBeenCalled()
  })
  it.each([['paid', 0, false], ['started', 0, true], ['started', 2 * GUEST_STARTED_RECENT_MS, true]] as const)('%s, %d ms ago: which button is the main one', async (state, ago, payFirst) => {
    noteGuestPurchase(state, Date.now() - ago)
    session('anonymous')
    await show('?plan=pro')
    expect([isMain(host.querySelector('[data-buy-pay]')!), isMain(activate()!)]).toEqual([payFirst, !payFirst])
    expect(startGuestCheckout).not.toHaveBeenCalled()
  })
  it('means nothing for other plans, or with billing off', async () => {
    noteGuestPurchase('paid')
    session('signed-in')
    await show('?plan=report')
    expect(activate()).toBeNull()
    act(() => root.unmount()); root = createRoot(host)
    vi.stubEnv('VITE_BILLING_ENABLED', '')
    await show('?plan=pro')
    expect(activate()).toBeNull()
  })
})
