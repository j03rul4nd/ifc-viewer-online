// @vitest-environment jsdom
// A Japanese price page in an English browser: the purchase stays in Japanese to the end.
import { beforeEach, expect, it, vi } from 'vitest'
import i18next from 'i18next'
import { SUPPORTED_LOCALES } from '../../i18n/registry'
import { noteGuestPurchase } from './guest-purchase'

const LANG = 'ifc-locale'
/** The app starting at an address, as after a full page load. */
async function start(url: string): Promise<string> {
  history.replaceState(null, '', url)
  vi.resetModules()
  // Its own instance: the shared one would remember the language of the page before.
  const i18n = i18next.createInstance()
  vi.doMock('i18next', () => ({ default: i18n }))
  const { initI18n } = await import('../../i18n/init')
  initI18n({ common: { a: 'a' } }, async () => ({ a: 'a' }))
  await vi.waitFor(() => expect(i18n.language).toBeTruthy())
  return i18n.language.slice(0, 2)
}
beforeEach(() => { sessionStorage.clear(); localStorage.clear(); localStorage.setItem(LANG, 'fr') })

it('buy, back from Stripe, signing in halfway and claiming: ten languages, the saved one untouched', async () => {
  expect(SUPPORTED_LOCALES).toHaveLength(10)
  for (const l of SUPPORTED_LOCALES) {
    sessionStorage.clear()
    expect(await start(`/billing/buy?plan=pro&interval=month&go=1&lang=${l}`), l).toBe(l)
    // Our server writes these addresses: no language in them.
    expect(await start('/billing/return?status=canceled&kind=pro'), l).toBe(l)
    expect(await start(`/sign-in?redirect_url=${encodeURIComponent('/billing/return?status=success&guest=1')}`), l).toBe(l)
    expect(await start('/billing/return?status=success&guest=1'), l).toBe(l)
    expect(localStorage.getItem(LANG), l).toBe('fr')
  }
}, 60_000)

it('the claim link of the mail, in a new tab of the same browser', async () => {
  await start('/billing/buy?plan=pro&lang=ja')
  noteGuestPurchase('started')
  sessionStorage.clear()
  expect(await start('/billing/return?guest=1&claim=x')).toBe('ja')
})

it('elsewhere, and with a language we do not have, the person’s own', async () => {
  await start('/billing/buy?plan=pro&lang=ja')
  expect(await start('/dashboard')).toBe('fr')
  expect(await start('/sign-in')).toBe('fr')
  sessionStorage.clear()
  expect(await start('/billing/buy?plan=pro&lang=xx')).toBe('fr')
})
