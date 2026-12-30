// @vitest-environment jsdom
// Every way to the withdrawal page: legal pages always; account, dashboard and
// purchase pages when there is something to buy. Without signing in to use it.
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import i18n from 'i18next'
import '../../i18n'

const api = vi.hoisted(() => ({ getEntitlement: vi.fn(), getSubscription: vi.fn(), getGuestSession: vi.fn(), getFounderStatus: vi.fn(), getCredits: vi.fn() }))
vi.mock('../../lib/cloud/account-client', async (orig) => ({ ...(await orig<object>()), ...api }))
vi.mock('../../theme', async (orig) => ({ ...(await orig<object>()), useTheme: () => ({ theme: 'dark', resolvedTheme: 'dark' }) }))
vi.mock('@clerk/react', () => ({ SignIn: () => null, useClerk: () => ({ openUserProfile: () => {} }) }))
vi.mock('../reactbits/SideRays', () => ({ default: () => null }))

import { useCloudAccountStore, type CloudAccountStatus } from '../../stores/cloudAccountStore'
import { PRICING_LANGS } from '../../lib/pricing/pricing-paths'
import { LEGAL_CONTACT, withdrawalLabel, withdrawalPath } from '../../lib/withdrawal/withdrawal-paths'
import { SITE_URL } from '../../seo/config'
import AccountModal from '../account/AccountModal'
import DashboardView from '../dashboard/DashboardView'
import PrivacyPolicy from '../legal/PrivacyPolicy'
import TermsOfUse from '../legal/TermsOfUse'
import BillingPage from './BillingReturnPage'

let host: HTMLDivElement
let root: Root
const nop = () => {}
const link = () => [...host.querySelectorAll<HTMLAnchorElement>('a')].filter((a) => a.getAttribute('href') === withdrawalPath(i18n.language)).map((a) => a.textContent)
const session = (status: CloudAccountStatus, plan = 'pro') => useCloudAccountStore.setState({
  status, userId: status === 'signed-in' ? 'u1' : null, email: status === 'signed-in' ? 'a@b.c' : null,
  getToken: status === 'signed-in' ? () => Promise.resolve('jwt') : null, planCache: status === 'signed-in' ? { plan: plan as 'pro', planStatus: 'active' } : null,
})
const show = (el: React.ReactElement, url = '/') => act(async () => { window.history.replaceState(null, '', url); root.render(el); for (let i = 0; i < 20; i++) await Promise.resolve() })
const billing = <BillingPage onNavigateHome={nop} onOpenViewer={nop} onNavigate={nop} />

beforeEach(async () => {
  await i18n.loadNamespaces('billing')
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('fetch', () => Promise.resolve(new Response('{}', { status: 500 })))
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }))
  vi.stubEnv('VITE_API_URL', 'https://api.test')
  api.getEntitlement.mockResolvedValue({ ok: true, value: { plan: 'pro', planStatus: 'active', graceUntil: null, orgId: null, orgRole: null } })
  api.getSubscription.mockResolvedValue({ ok: true, value: { subscription: null } })
  api.getGuestSession.mockResolvedValue({ ok: true, value: { status: 'ready', emailHint: 'j***@example.com' } })
  api.getFounderStatus.mockResolvedValue(null)
  localStorage.clear(); sessionStorage.clear()
  host = document.body.appendChild(document.createElement('div'))
  root = createRoot(host)
})
afterEach(async () => { act(() => root.unmount()); host.remove(); session('disabled'); await i18n.changeLanguage('en'); vi.unstubAllGlobals(); vi.unstubAllEnvs() })

describe('legal pages, with billing off', () => {
  it.each(PRICING_LANGS)('%s: the footer', async (l) => {
    await act(async () => { await i18n.changeLanguage(l) })
    await show(<PrivacyPolicy onNavigateToLanding={nop} />)
    expect(link()).toEqual([withdrawalLabel(l)])
  })
  it('the terms: the right, the model form, and the seller as the page already names it', async () => {
    await show(<TermsOfUse onNavigateToLanding={nop} />)
    expect(link()).toEqual([withdrawalLabel('en'), withdrawalLabel('en')])
    expect(host.textContent).toContain('Model withdrawal form')
    expect(host.textContent).toContain(`To IFC Viewer Online, ${SITE_URL}, ${LEGAL_CONTACT}`)
    expect([...host.querySelectorAll('h2')].map((h) => /^(\d+)\./.exec(h.textContent ?? '')?.[1]).filter(Boolean)).toEqual(['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11'])
  })
})

describe('account and dashboard', () => {
  const dash = <DashboardView onNavigateHome={nop} onOpenViewer={nop} onNavigate={nop} />
  it.each(['pro', 'free'])('%s: there with billing on, not with it off', async (plan) => {
    session('signed-in', plan)
    api.getEntitlement.mockResolvedValue({ ok: true, value: { plan, planStatus: 'active', graceUntil: null, orgId: null, orgRole: null } })
    for (const on of [false, true]) {
      vi.stubEnv('VITE_BILLING_ENABLED', on ? 'true' : '')
      for (const [el, url] of [[dash, '/dashboard?tab=settings'], [<AccountModal key="a" onClose={nop} />, '/']] as const) {
        act(() => root.unmount()); root = createRoot(host)
        await show(el, url)
        expect(document.querySelectorAll('[data-withdrawal]').length, `${plan} ${url} ${on}`).toBe(on ? 1 : 0)
      }
    }
  })
})

describe('buying', () => {
  beforeEach(() => { vi.stubEnv('VITE_BILLING_ENABLED', 'true') })

  it.each(PRICING_LANGS)('%s: before the button, the total, the renewal, how to cancel and the 14 days', async (l) => {
    await act(async () => { await i18n.changeLanguage(l) })
    session('anonymous')
    await show(billing, '/billing/buy?plan=pro&interval=year')
    const t = i18n.getFixedT(l, 'billing') as unknown as (k: string, o?: object) => string
    const box = host.querySelector('[data-buy-conditions]')!, pay = host.querySelector('[data-buy-pay]')!
    expect(box.compareDocumentPosition(pay) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(box.textContent).toMatch(/288/)
    for (const k of ['buy.secure', 'buy.withdraw']) expect(box.textContent).toContain(t(k))
    expect(box.querySelector('a')!.getAttribute('href')).toBe(withdrawalPath(l))
    expect(pay.textContent).toBe(t('buy.pay'))
    expect(host.querySelector('[data-buy-price]')!.textContent).toMatch(/288/)
    expect(host.querySelector('input[type="checkbox"]')).toBeNull()
  })
  it('the button says that ordering is paying, in every language', async () => {
    // Only the languages an earlier test had shown were loaded: ask for all of them here.
    await i18n.loadLanguages([...PRICING_LANGS])
    const says = { en: 'Buy and pay', es: 'Comprar y pagar', de: 'Zahlungspflichtig bestellen', fr: 'Acheter et payer', pt: 'Comprar e pagar', it: 'Acquista e paga', ca: 'Comprar i pagar', zh: '购买并付款', ja: '購入して支払う', th: 'ซื้อและชำระเงิน' }
    for (const l of PRICING_LANGS) expect((i18n.getFixedT(l, 'billing') as unknown as (k: string) => string)('buy.pay')).toBe(says[l])
  })
  it('billing off, page opened directly: no link to withdraw', async () => {
    vi.stubEnv('VITE_BILLING_ENABLED', '')
    session('signed-in')
    await show(billing, '/billing/buy?plan=pro')
    expect(host.querySelector('[data-buy-conditions]')).not.toBeNull()
    expect(host.querySelector('[data-withdrawal]')).toBeNull()
  })
  it('paid once: no renewal', async () => {
    session('signed-in')
    await show(billing, '/billing/buy?plan=report')
    expect(host.querySelector('[data-buy-conditions]')!.textContent).not.toMatch(/renews/)
    expect(host.querySelector('[data-buy-conditions]')!.textContent).toContain('14 days')
  })
  it('payment that opens by itself says them while it opens', async () => {
    session('loading')
    await show(billing, '/billing/buy?plan=pro&interval=month&go=1')
    expect(host.querySelector('[data-billing-state="buy-opening"] [data-buy-conditions]')!.textContent).toMatch(/every month for €29/)
  })
  it.each([['anonymous', '&guest=1&session_id=cs_test_abc'], ['signed-in', '&kind=pro']] as const)('the confirmation of the purchase, %s', async (who, q) => {
    session(who)
    await show(billing, `/billing/return?status=success${q}`)
    expect(link()).toEqual([withdrawalLabel('en')])
  })
})
