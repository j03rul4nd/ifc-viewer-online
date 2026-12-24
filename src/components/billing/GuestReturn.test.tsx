// @vitest-environment jsdom
// Pro paid without an account: what /billing/return shows until it is on one.
import React, { act, StrictMode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import '../../i18n'

const api = vi.hoisted(() => ({ getGuestSession: vi.fn(), claimPurchase: vi.fn(), getEntitlement: vi.fn(), getSubscription: vi.fn() }))
const a = vi.hoisted(() => ({ trackGuestClaimed: vi.fn(), trackGuestClaimFailed: vi.fn(), trackCheckoutCompleted: vi.fn() }))
vi.mock('../../lib/cloud/account-client', async (orig) => ({ ...(await orig<object>()), ...api }))
vi.mock('../../lib/analytics', async (orig) => ({ ...(await orig<object>()), ...a }))

import { useCloudAccountStore, type CloudAccountStatus } from '../../stores/cloudAccountStore'
import { CLAIM_KEY, CLAIM_TTL_MS, SESSION_KEY, forgetClaimToken, takeClaimToken, takeReturnSecrets } from '../../lib/billing/guest-claim'
import { noteGuestPurchase, readGuestPurchase } from '../../lib/billing/guest-purchase'
import BillingPage from './BillingReturnPage'

const TOKEN = 'Ab_-'.repeat(10) + 'xyz'
const BACK = '/billing/return?status=success&guest=1&session_id=cs_test_abc'
const CLEAN = '/billing/return?status=success&guest=1'
const ok = <V,>(value: V) => ({ ok: true, value })
const fail = (code: string) => ({ ok: false, error: { code } })
const plan = (p: string) => ok({ plan: p, planStatus: 'active', graceUntil: null, orgId: null, orgRole: null })
const guest = (status: string, emailHint: string | null = 'j***@example.com') => ok({ status, emailHint })

let host: HTMLDivElement
let root: Root
const onNavigate = vi.fn()
const signOut = vi.fn(() => Promise.resolve())
const session = (status: CloudAccountStatus) => useCloudAccountStore.setState({
  status, userId: status === 'signed-in' ? 'user_1' : null, email: status === 'signed-in' ? 'me@work.com' : null,
  getToken: status === 'signed-in' ? () => Promise.resolve('jwt') : null, signOut: status === 'signed-in' ? signOut : null,
})
const settle = () => act(async () => { for (let i = 0; i < 20; i++) await Promise.resolve() })
async function show(url: string): Promise<void> {
  window.history.replaceState(null, '', url)
  await act(async () => root.render(<StrictMode><BillingPage onNavigateHome={() => {}} onOpenViewer={() => {}} onNavigate={onNavigate} /></StrictMode>))
  await settle()
}
const state = () => host.querySelector('[data-billing-state]')!.getAttribute('data-billing-state')
const click = async (sel: string) => { await act(async () => { host.querySelector<HTMLElement>(sel)!.click() }); await settle() }

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  for (const f of [...Object.values(api), ...Object.values(a), onNavigate, signOut]) f.mockClear()
  api.getSubscription.mockResolvedValue(ok({ subscription: null }))
  forgetClaimToken(); sessionStorage.clear(); localStorage.clear()
  host = document.body.appendChild(document.createElement('div'))
  root = createRoot(host)
})
afterEach(() => { act(() => root.unmount()); host.remove(); session('disabled'); vi.unstubAllGlobals(); vi.useRealTimers() })

describe('signed out', () => {
  it('says the payment is in, with the masked email and one button to the account', async () => {
    api.getGuestSession.mockResolvedValue(guest('ready'))
    session('anonymous')
    await show(BACK)
    expect(state()).toBe('guest-received')
    const links = host.querySelectorAll<HTMLAnchorElement>('[data-guest-signin]')
    expect(links).toHaveLength(1)
    expect(links[0].getAttribute('href')).toBe(`/sign-in?redirect_url=${encodeURIComponent(CLEAN)}`)
    expect(api.claimPurchase).not.toHaveBeenCalled()
  })

  it('waits while the webhook has not arrived, then says when it takes too long', async () => {
    vi.useFakeTimers()
    api.getGuestSession.mockResolvedValue(guest('pending', null))
    session('anonymous')
    await show(BACK)
    expect(state()).toBe('guest-checking')
    await act(async () => { await vi.advanceTimersByTimeAsync(34_000) })
    expect(state()).toBe('guest-slow')
    api.getGuestSession.mockResolvedValue(guest('ready'))
    await act(async () => { host.querySelector<HTMLElement>('[data-guest-retry]')!.click(); await vi.advanceTimersByTimeAsync(10) })
    expect(state()).toBe('guest-received')
  })

  it('already claimed: sign in', async () => {
    api.getGuestSession.mockResolvedValue(guest('claimed'))
    session('anonymous')
    await show(BACK)
    expect(state()).toBe('guest-already')
    expect(host.querySelector('[data-guest-signin]')).not.toBeNull()
  })
})

describe('signed in', () => {
  beforeEach(() => { api.getGuestSession.mockResolvedValue(guest('ready')); session('signed-in') })

  it('claims once and shows Pro active', async () => {
    api.claimPurchase.mockResolvedValue(ok({ claimed: true, plan: 'pro' }))
    api.getEntitlement.mockResolvedValue(plan('pro'))
    await show(BACK)
    expect(state()).toBe('success-done')
    expect(api.claimPurchase.mock.calls).toEqual([['jwt', null, 'cs_test_abc']])
    expect(a.trackGuestClaimed).toHaveBeenCalledTimes(1)
    expect(a.trackCheckoutCompleted).toHaveBeenCalledTimes(1)
    expect(useCloudAccountStore.getState().planCache?.plan).toBe('pro')
  })

  it('a second visit is Pro too, and is not counted again', async () => {
    api.getGuestSession.mockResolvedValue(guest('claimed'))
    api.claimPurchase.mockResolvedValue(ok({ claimed: false }))
    api.getEntitlement.mockResolvedValue(plan('pro'))
    await show(BACK)
    expect(state()).toBe('success-done')
    expect(a.trackGuestClaimed).not.toHaveBeenCalled()
    expect(a.trackCheckoutCompleted).not.toHaveBeenCalled()
  })

  it('another email: explains it, and can change account', async () => {
    api.claimPurchase.mockResolvedValue(ok({ claimed: false }))
    api.getEntitlement.mockResolvedValue(plan('free'))
    await show(BACK)
    expect(state()).toBe('guest-different')
    expect(a.trackGuestClaimFailed.mock.calls).toEqual([[{ reason: 'different_email' }]])
    await click('button')
    expect(signOut).toHaveBeenCalled()
    expect(onNavigate).toHaveBeenCalledWith(`/sign-in?redirect_url=${encodeURIComponent(CLEAN)}`)
  })

  it('claimed by somebody else', async () => {
    api.getGuestSession.mockResolvedValue(guest('claimed'))
    api.claimPurchase.mockResolvedValue(ok({ claimed: false }))
    api.getEntitlement.mockResolvedValue(plan('free'))
    await show(BACK)
    expect(state()).toBe('guest-already')
    expect(a.trackGuestClaimFailed).toHaveBeenCalledWith({ reason: 'already_claimed' })
  })

  it('409: there was a subscription already', async () => {
    api.claimPurchase.mockResolvedValue(fail('conflict'))
    await show(BACK)
    expect(state()).toBe('guest-conflict')
    expect(a.trackGuestClaimFailed).toHaveBeenCalledWith({ reason: 'conflict' })
  })

  it('502: nothing is lost, and trying again claims it', async () => {
    api.claimPurchase.mockResolvedValue(fail('internal'))
    await show(BACK)
    expect(state()).toBe('guest-failed')
    expect(a.trackGuestClaimFailed).toHaveBeenCalledWith({ reason: 'error' })
    api.claimPurchase.mockResolvedValue(ok({ claimed: true, plan: 'pro' }))
    api.getEntitlement.mockResolvedValue(plan('pro'))
    await click('[data-guest-retry]')
    expect(state()).toBe('success-done')
  })

  // Where the buy page sends someone who already paid as a guest (409 claim_available).
  it('without a session id it claims by the account, and a failure can be tried again', async () => {
    api.claimPurchase.mockResolvedValue(ok({ claimed: false }))
    api.getEntitlement.mockResolvedValue(plan('free'))
    await show('/billing/return?status=success&guest=1')
    expect(state()).toBe('guest-slow')
    api.claimPurchase.mockResolvedValue(ok({ claimed: true, plan: 'pro' }))
    api.getEntitlement.mockResolvedValue(plan('pro'))
    await click('[data-guest-retry]')
    expect(state()).toBe('success-done')
    expect(api.getGuestSession).not.toHaveBeenCalled()
  })
})

describe('the mailed link', () => {
  it('the token leaves the address at once, survives signing in, and is used then', async () => {
    session('anonymous')
    await show(`/billing/return?guest=1&claim=${TOKEN}`)
    expect(state()).toBe('guest-received')
    expect(window.location.search).toBe('?guest=1')
    expect(host.innerHTML).not.toContain(TOKEN)

    // Signing in leaves the page and comes back, in the same tab.
    api.claimPurchase.mockResolvedValue(ok({ claimed: true, plan: 'pro' }))
    api.getEntitlement.mockResolvedValue(plan('pro'))
    act(() => root.unmount())
    root = createRoot(host)
    session('signed-in')
    await show('/billing/return?guest=1')
    expect(api.claimPurchase.mock.calls).toEqual([['jwt', TOKEN, null]])
    expect(state()).toBe('success-done')
    expect(sessionStorage.getItem(CLAIM_KEY)).toBeNull()
  })

  it('is kept across a reload, for a while, and only when it looks like one', () => {
    const at = 1_000_000
    sessionStorage.setItem(CLAIM_KEY, JSON.stringify({ token: TOKEN, at }))
    window.history.replaceState(null, '', '/billing/return?guest=1')
    expect(takeClaimToken(sessionStorage, at + 1000)).toBe(TOKEN)
    expect(takeClaimToken(sessionStorage, at + CLAIM_TTL_MS)).toBeNull()
    sessionStorage.clear()
    window.history.replaceState(null, '', '/billing/return?guest=1&claim=short')
    expect(takeClaimToken()).toBeNull()
    expect(window.location.search).toBe('?guest=1')
  })
})

describe('what the device remembers', () => {
  it('back from paying: paid, until it is claimed; the session leaves the address and survives signing in', async () => {
    api.getGuestSession.mockResolvedValue(guest('ready'))
    session('anonymous')
    await show(BACK)
    expect(window.location.search).toBe('?status=success&guest=1')
    expect(readGuestPurchase()).toBe('paid')
    api.claimPurchase.mockResolvedValue(ok({ claimed: true, plan: 'pro' }))
    api.getEntitlement.mockResolvedValue(plan('pro'))
    act(() => root.unmount())
    root = createRoot(host)
    session('signed-in')
    await show(CLEAN)
    expect(api.getGuestSession).toHaveBeenLastCalledWith('cs_test_abc')
    expect(api.claimPurchase.mock.calls).toEqual([['jwt', null, 'cs_test_abc']])
    expect(state()).toBe('success-done')
    expect(readGuestPurchase()).toBeNull()
  })

  it('«Activate my purchase» signed out asks for the account, not to wait', async () => {
    noteGuestPurchase('paid')
    session('anonymous')
    await show(CLEAN)
    expect(state()).toBe('guest-received')
  })

  it('paid and never came back: signing in is one click away, and then it is claimed by email', async () => {
    noteGuestPurchase('started')
    session('anonymous')
    await show(CLEAN)
    expect(state()).toBe('guest-slow')
    await click('[data-guest-signin]')
    expect(onNavigate).toHaveBeenCalledWith(`/sign-in?redirect_url=${encodeURIComponent(CLEAN)}`)
    api.claimPurchase.mockResolvedValue(ok({ claimed: true, plan: 'pro' }))
    api.getEntitlement.mockResolvedValue(plan('pro'))
    await act(async () => session('signed-in'))
    await settle()
    expect(state()).toBe('success-done')
    expect(readGuestPurchase()).toBeNull()
  })

  it('canceled: nothing was paid', async () => {
    noteGuestPurchase('started')
    session('anonymous')
    await show('/billing/return?status=canceled&kind=pro&guest=1')
    expect(readGuestPurchase()).toBeNull()
  })
})

describe('a session that is not of a guest purchase', () => {
  it('buying a report signed in keeps none, so a Pro found later in the same tab is claimed at once', async () => {
    session('signed-in')
    window.history.replaceState(null, '', '/billing/return?status=success&kind=report&session_id=cs_test_report')
    takeReturnSecrets()
    expect(window.location.search).toBe('?status=success&kind=report')
    expect(sessionStorage.length).toBe(0)
    api.getGuestSession.mockResolvedValue(guest('pending', null))
    api.claimPurchase.mockResolvedValue(ok({ claimed: true, plan: 'pro' }))
    api.getEntitlement.mockResolvedValue(plan('pro'))
    await show(CLEAN)
    expect(api.getGuestSession).not.toHaveBeenCalled()
    expect(state()).toBe('success-done')
  })

  it.each([[true, 'success-done'], [false, 'guest-slow']] as const)('one already kept that never arrives: claims by email all the same (%s), and is dropped', async (claimed, card) => {
    vi.useFakeTimers()
    sessionStorage.setItem(SESSION_KEY, JSON.stringify({ token: 'cs_test_report', at: Date.now() }))
    api.getGuestSession.mockResolvedValue(guest('pending', null))
    api.claimPurchase.mockResolvedValue(ok({ claimed }))
    api.getEntitlement.mockResolvedValue(plan(claimed ? 'pro' : 'free'))
    session('signed-in')
    await show(CLEAN)
    await act(async () => { await vi.advanceTimersByTimeAsync(34_000) })
    expect(api.claimPurchase).toHaveBeenCalledTimes(1)
    expect(state()).toBe(card)
    expect(sessionStorage.getItem(SESSION_KEY)).toBeNull()
  })
})
