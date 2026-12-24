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
vi.mock('../../lib/analytics', async (orig) => ({ ...(await orig<object>()), ...a }))
vi.mock('../../lib/billing/billing-actions', () => ({ startCheckout, openPortal: vi.fn() }))
vi.mock('../../lib/cloud/account-client', async (orig) => ({ ...(await orig<object>()), getFounderStatus: () => Promise.resolve(null) }))

import { useCloudAccountStore, type CloudAccountStatus } from '../../stores/cloudAccountStore'
import BillingBuyPage from './BillingBuyPage'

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
  host = document.body.appendChild(document.createElement('div'))
  root = createRoot(host)
})
afterEach(() => { act(() => root.unmount()); host.remove(); session('disabled'); vi.unstubAllGlobals() })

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
    expect(a.trackCheckoutStarted.mock.calls).toEqual([[{ plan, interval }]])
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
