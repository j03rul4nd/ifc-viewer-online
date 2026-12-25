// ─── billing/billing-lang.ts ──────────────────────────────────────────────────
// The language a purchase is made in: the one of the page the buyer came from.
// Links to /billing/buy carry it (`&lang=ja`); this tab remembers it for the way
// back from Stripe, whose address our server writes, and for signing in halfway.
// It is not the person's saved language: that one (`ifc-locale`) is never touched.
// Read before the texts load (i18n/init.ts), so it imports nothing but the list.

import { SUPPORTED_LOCALES } from '../../i18n/registry'

export const BILLING_LANG_KEY = 'ifc.billing.lang'

const known = (v: unknown): string | null => {
  const code = typeof v === 'string' ? v.slice(0, 2).toLowerCase() : ''
  return SUPPORTED_LOCALES.includes(code) ? code : null
}

export function rememberBillingLang(lang: string): void {
  const code = known(lang)
  try { if (code) sessionStorage.setItem(BILLING_LANG_KEY, code) } catch { /* private mode */ }
}

export function readBillingLang(): string | null {
  try { return known(sessionStorage.getItem(BILLING_LANG_KEY)) } catch { return null }
}

/** The person picked another language in this tab: that one counts from now on. */
export function forgetBillingLang(): void {
  try { sessionStorage.removeItem(BILLING_LANG_KEY) } catch { /* private mode */ }
}

/** The mail with the claim link opens a new tab: the device's note of the purchase has the language too. */
function langOfGuestPurchase(): string | null {
  try { return known((JSON.parse(localStorage.getItem('ifc.billing.guest') ?? 'null') as { lang?: unknown } | null)?.lang) } catch { return null }
}

/** The language this page must open in because of a purchase, or null: the normal order applies. */
export function billingLanguage(loc: { pathname: string; search: string }): string | null {
  const billing = /\/billing\/(buy|return)\/?$/.test(loc.pathname)
  const signIn = /\/sign-(in|up)(\/|$)/.test(loc.pathname) && /billing/.test(loc.search)
  if (!billing && !signIn) return null
  const asked = billing ? known(new URLSearchParams(loc.search).get('lang')) : null
  if (asked) rememberBillingLang(asked)
  return asked ?? readBillingLang() ?? (billing ? langOfGuestPurchase() : null)
}
