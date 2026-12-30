// @vitest-environment jsdom
// Where the dashboard and the account modal send someone who wants a plan.
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import '../../../i18n'

vi.mock('../../../theme', async (orig) => ({ ...(await orig<object>()), useTheme: () => ({ theme: 'dark', resolvedTheme: 'dark' }) }))
vi.mock('@clerk/react', () => ({ SignIn: () => null, useClerk: () => ({ openUserProfile: () => {} }) }))

import { useCloudAccountStore } from '../../../stores/cloudAccountStore'
import DashboardView from '../DashboardView'
import AccountModal from '../../account/AccountModal'

let host: HTMLDivElement
let root: Root
const onNavigate = vi.fn()

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('fetch', () => Promise.resolve(new Response('{}', { status: 500 })))
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }))
  vi.stubEnv('VITE_API_URL', 'https://api.test')
  onNavigate.mockClear()
  window.history.replaceState(null, '', '/dashboard')
  useCloudAccountStore.setState({ status: 'signed-in', userId: 'u1', email: 'a@b.c', getToken: () => Promise.resolve('jwt'), signOut: null, planCache: { plan: 'free', planStatus: 'active' } })
  host = document.body.appendChild(document.createElement('div'))
  root = createRoot(host)
})
afterEach(() => { act(() => root.unmount()); host.remove(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); useCloudAccountStore.setState({ status: 'disabled', userId: null, email: null, getToken: null, planCache: null }) })

const dash = () => act(async () => root.render(<DashboardView onNavigateHome={() => {}} onOpenViewer={() => {}} onNavigate={onNavigate} />))
const click = (id: string) => act(async () => { host.querySelector<HTMLElement>(`[data-testid="${id}"]`)!.click() })

it('no call label promises a length: the booking page sets it', () => {
  const all = import.meta.glob('../../../locales/*/pro.json', { eager: true, import: 'default' }) as Record<string, { welcomeNew: { call: string }; requests: { call: string; callBook: string }; dash: { plan: { call: string } } }>
  expect(Object.keys(all)).toHaveLength(10)
  for (const [f, d] of Object.entries(all)) {
    for (const label of [d.welcomeNew.call, d.requests.call, d.requests.callBook, d.dash.plan.call]) expect(label, f).not.toMatch(/\d/)
  }
})

describe('dashboard', () => {
  it('billing off: no way to buy, and Project is a call', async () => {
    await dash()
    expect(host.querySelector('[data-testid="dash-buy-pro"]')).toBeNull()
    await click('dash-project-call')
    expect(onNavigate.mock.calls).toEqual([['/call']])
  })

  it('billing on: Pro opens payment, monthly or yearly; Project is still a call', async () => {
    vi.stubEnv('VITE_BILLING_ENABLED', 'true')
    await dash()
    await click('dash-buy-pro'); await click('dash-buy-pro-year'); await click('dash-project-call')
    expect(onNavigate.mock.calls.flat()).toEqual(['/billing/buy?plan=pro&interval=month&go=1', '/billing/buy?plan=pro&interval=year&go=1', '/call'])
  })

  it('on Pro, the way to Project is a call', async () => {
    useCloudAccountStore.setState({ planCache: { plan: 'pro', planStatus: 'active' } })
    await dash()
    await click('dash-team-call')
    expect(onNavigate.mock.calls).toEqual([['/call']])
  })
})

describe('account modal', () => {
  const price = () => document.querySelector('[data-testid="account-pro-price"]')
  it('billing off: no price button', async () => {
    await act(async () => root.render(<AccountModal onClose={() => {}} />))
    expect(price()).toBeNull()
  })
  it('billing on: the button opens payment', async () => {
    vi.stubEnv('VITE_BILLING_ENABLED', 'true')
    await act(async () => root.render(<AccountModal onClose={() => {}} />))
    await act(async () => { price()!.parentElement!.querySelector('button')!.click() })
    expect(window.location.pathname + window.location.search).toBe('/billing/buy?plan=pro&interval=month&go=1')
  })
})
