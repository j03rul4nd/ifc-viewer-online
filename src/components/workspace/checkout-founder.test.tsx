// @vitest-environment jsdom
// The founder price in the workspace checkout, with the live provider and the
// API answering: it is said only when the server has it, its lines add up, and
// if the server then does not apply it nothing opens at a price nobody read.
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import i18n from 'i18next'
import '../../i18n'

const api = vi.hoisted(() => ({ getFounderStatus: vi.fn() }))
vi.mock('../../lib/cloud/account-client', async (orig) => ({ ...(await orig<object>()), ...api }))

import { resetCheckoutLock } from '../../lib/billing/billing-actions'
import { liveCheckoutProvider } from '../../lib/pricing/checkout-provider'
import type { CheckoutItem } from '../../lib/pricing/checkout'
import CheckoutDialog from './CheckoutDialog'

const OPEN = { open: true, remaining: 9, closesOn: '2027-01-31' }
const project = (period: 'monthly' | 'yearly'): CheckoutItem => ({ kind: 'plan', plan: 'team', period })
let host: HTMLDivElement
let root: Root
const redirect = vi.fn(), createCheckout = vi.fn()
const tick = () => act(async () => { for (let i = 0; i < 30; i++) await Promise.resolve(); await new Promise((r) => setTimeout(r, 5)) })
const show = async (item: CheckoutItem) => {
  const provider = liveCheckoutProvider({ getToken: async () => 'tok', createCheckout, lang: () => 'en', redirect })
  act(() => root.render(<CheckoutDialog item={item} provider={provider} onClose={() => {}} />))
  await tick()
}
const payButton = () => [...document.querySelectorAll('button')].find((b) => /^Pay /.test(b.textContent ?? ''))!
const eur = (sel: string) => { const s = document.querySelector(sel)?.textContent; return s == null ? null : Math.round(Number(s.replace(/[^\d.]/g, '')) * 100) }
const ready = () => {
  const name = document.querySelector<HTMLInputElement>('input[autocomplete="organization"]')
  act(() => {
    if (name) { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(name, 'Acme'); name.dispatchEvent(new Event('input', { bubbles: true })) }
    const boxes = document.querySelectorAll<HTMLInputElement>('input[type="checkbox"]'); boxes[boxes.length - 1].click()
  })
}
const pay = async () => { act(() => payButton().click()); await tick() }

beforeEach(async () => {
  await i18n.loadNamespaces(['billing', 'workspace'])
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-25T12:00:00Z') })
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubEnv('VITE_BILLING_ENABLED', 'true')
  resetCheckoutLock(); redirect.mockReset(); createCheckout.mockReset()
  api.getFounderStatus.mockResolvedValue(OPEN)
  host = document.body.appendChild(document.createElement('div'))
  root = createRoot(host)
})
afterEach(() => { act(() => root.unmount()); host.remove(); vi.useRealTimers(); vi.unstubAllGlobals(); vi.unstubAllEnvs() })

it('the API does not apply it: stays, says the full price, and pays with another click', async () => {
  createCheckout.mockResolvedValue({ ok: true, value: { url: 'https://checkout.stripe.com/c/pay/x', founderApplied: false } })
  await show(project('yearly'))
  expect(payButton().textContent).toBe('Pay €999.60')
  ready(); await pay()
  expect(redirect).not.toHaveBeenCalled()
  expect(document.querySelector('[data-founder-gone]')!.textContent).toContain('€1,428')
  expect(document.querySelector('[data-founder-offer]')).toBeNull()
  expect(document.body.textContent).not.toContain('999.60')
  expect(payButton().textContent).toBe('Pay €1,428 / year')
  await pay()
  expect(redirect).toHaveBeenCalledTimes(1)
  expect(createCheckout).toHaveBeenLastCalledWith('tok', { plan: 'project', interval: 'year', company: 'Acme' })
})

it('applied: one click', async () => {
  createCheckout.mockResolvedValue({ ok: true, value: { url: 'https://checkout.stripe.com/c/pay/x', founderApplied: true } })
  await show(project('yearly')); ready(); await pay()
  expect(redirect).toHaveBeenCalledTimes(1)
  expect(createCheckout).toHaveBeenCalledTimes(1)
})

it('monthly, never announced: one click', async () => {
  createCheckout.mockResolvedValue({ ok: true, value: { url: 'https://checkout.stripe.com/c/pay/x', founderApplied: false } })
  await show(project('monthly')); ready(); await pay()
  expect(redirect).toHaveBeenCalledTimes(1)
})

it.each([['not known', null], ['its places taken', { ...OPEN, open: false, remaining: 0 }]])('%s: no discount is announced', async (_, status) => {
  api.getFounderStatus.mockResolvedValue(status)
  await show(project('yearly'))
  expect(payButton().textContent).toBe('Pay €1,428 / year')
  expect(document.querySelector('[data-line="discount"]')).toBeNull()
  expect(!!document.querySelector('[data-founder-gone]')).toBe(!!status)
})

it.each([['yearly', true], ['yearly', false], ['monthly', true]] as const)('%s, offer open %s: the lines on screen add up to the button', async (period, open) => {
  api.getFounderStatus.mockResolvedValue(open ? OPEN : null)
  await show(project(period))
  const total = Math.round(Number(payButton().textContent!.replace(/[^\d.]/g, '')) * 100)
  const discount = eur('[data-line="discount"]')
  expect(discount !== null).toBe(open && period === 'yearly')
  expect(eur('[data-line="total"]')).toBe(total)
  if (discount !== null) expect(eur('[data-line="price"]')! - discount).toBe(total)
})

it('the tax ID: asked on the payment page, with no promise about VAT, and no field that goes nowhere', async () => {
  await show(project('yearly'))
  expect(document.querySelector('[data-tax-id]')!.textContent).toBe('You can add your tax ID on the payment page. It appears on the invoice.')
  expect(document.querySelector('select')).toBeNull()
  expect(document.querySelectorAll('input:not([type="checkbox"])')).toHaveLength(1) // the name of the company
  expect(document.body.textContent).toContain('Total, VAT included')
})
