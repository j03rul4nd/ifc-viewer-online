// @vitest-environment jsdom
// Consumers keep the full 14 days to withdraw, whatever they have used. No
// checkout asks them to give that up, none says that the plan waits for it, and
// the way to withdraw is there before paying, in the language on screen.
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import i18n from 'i18next'
import '../../i18n'

vi.mock('../../lib/cloud/account-client', async (orig) => ({ ...(await orig<object>()), getFounderStatus: () => Promise.resolve(null) }))

import { PRICING_LANGS } from '../../lib/pricing/pricing-paths'
import { withdrawalLabel, withdrawalPath } from '../../lib/withdrawal/withdrawal-paths'
import type { CheckoutItem } from '../../lib/pricing/checkout'
import CheckoutDialog from './CheckoutDialog'

const ROOT = resolve(__dirname, '../../..')
const ITEMS: [string, CheckoutItem][] = [
  ['Pro, monthly', { kind: 'plan', plan: 'pro', period: 'monthly' }],
  ['Pro, yearly', { kind: 'plan', plan: 'pro', period: 'yearly' }],
  ['Project', { kind: 'plan', plan: 'team', period: 'monthly' }],
  ['a pack', { kind: 'pack', pack: 'pack_5' }],
]
// Losing the right by use, and a plan that waits for the 14 days to end.
const WAIVER: Record<string, RegExp> = {
  en: /lose the 14-day|give up .*withdraw|without the first box|withdrawal period ends/i,
  es: /pierdo el derecho|renuncio|primera casilla|al terminar el plazo de desistimiento/i,
  ca: /perdo el dret|renuncio|primera casella|en acabar el termini de desistiment/i,
  de: /Widerrufsrecht.*(verlier|erlischt)|verliere.*Widerruf|erste Häkchen|nach Ablauf der 14-tägigen Widerrufsfrist freigeschaltet/i,
  fr: /perds? .*rétractation|première case|à la fin du délai de rétractation/i,
  it: /perdo .*recesso|prima casella|alla fine del periodo di recesso/i,
}

let host: HTMLDivElement
let root: Root
const show = (item: CheckoutItem) => act(async () => { root.render(<CheckoutDialog item={item} onClose={() => {}} />); for (let i = 0; i < 20; i++) await Promise.resolve() })
const note = () => document.querySelector('[data-checkout-withdraw]')
const boxes = () => [...document.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')]
const payButton = () => [...document.querySelectorAll('button')].find((b) => /^Pay /.test(b.textContent ?? ''))!

beforeEach(async () => {
  await i18n.loadNamespaces(['billing', 'workspace'])
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubEnv('VITE_BILLING_ENABLED', 'true')
  host = document.body.appendChild(document.createElement('div'))
  root = createRoot(host)
})
afterEach(async () => { act(() => root.unmount()); host.remove(); await i18n.changeLanguage('en'); vi.unstubAllGlobals(); vi.unstubAllEnvs() })

describe('the workspace checkout', () => {
  it.each(ITEMS)('%s: only the company and the terms are asked, and the terms are enough to pay', async (_, item) => {
    await show(item)
    const labels = boxes().map((b) => b.closest('label')!.textContent)
    expect(labels).toEqual(['Buying for a company', 'I accept the Terms of Use and have read the Privacy Policy.'])
    expect(boxes()[1].checked).toBe(false)
    expect(document.body.textContent).not.toMatch(WAIVER.en)
    act(() => boxes()[1].click())
    expect(document.body.textContent).not.toMatch(WAIVER.en)
    if (item.kind === 'plan' && item.plan === 'team') return // also needs the name of the company
    expect(payButton().disabled).toBe(false)
  })

  it('paid: the plan is active now, it does not wait for the 14 days', async () => {
    await show(ITEMS[0][1])
    act(() => boxes()[1].click())
    await act(async () => { payButton().click(); await new Promise((r) => setTimeout(r, 2500)) })
    expect(document.body.textContent).toContain('Your plan and its credits are active now.')
    expect(document.body.textContent).not.toMatch(WAIVER.en)
  }, 20_000)

  it.each(PRICING_LANGS)('%s: the sentence of the buy page, before the button, with the withdrawal page of that language', async (l) => {
    await act(async () => { await i18n.changeLanguage(l) })
    await show(ITEMS[0][1])
    const says = (i18n.getFixedT(l, 'billing') as unknown as (k: string) => string)('buy.withdraw')
    expect(note()!.textContent).toBe(`${says} ${withdrawalLabel(l)}`)
    const href = note()!.querySelector('a')!.getAttribute('href')!
    expect(href).toBe(withdrawalPath(l))
    const file = resolve(ROOT, `public${href}index.html`)
    expect(existsSync(file), file).toBe(true)
    expect(readFileSync(file, 'utf8')).toMatch(new RegExp(`<html[^>]* lang="${l}`))
  })

  it('billing off: the sentence without the link, as the buy page', async () => {
    vi.stubEnv('VITE_BILLING_ENABLED', '')
    await show(ITEMS[0][1])
    expect(note()!.textContent).toContain('14 days')
    expect(note()!.querySelector('a')).toBeNull()
  })
})

it.each(PRICING_LANGS)('%s: no text of the workspace or of buying says that the right is lost', (l) => {
  const read = (ns: string) => readFileSync(resolve(ROOT, `src/locales/${l}/${ns}.json`), 'utf8')
  for (const ns of ['workspace', 'billing']) {
    // The keys of the workspace are the English text, so `en` covers every language.
    expect(read(ns)).not.toMatch(WAIVER.en)
    if (WAIVER[l]) expect(read(ns)).not.toMatch(WAIVER[l])
  }
})
