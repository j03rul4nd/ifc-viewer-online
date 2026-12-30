// ── Is Pro on sale? One switch for every static page ─────────────────────────
// Off (the committed pages): paid plans ask for an email. On: they link to the
// app's buy page. The same variable turns the app on, so on the day billing
// opens both change together:
//
//   npx tsx scripts/seo/sale-pages.ts on      (off: back)
//
// Or by itself, with the moment in the variable (src/lib/cloud/opens-at.ts): the pages
// stay off in the tree and the build adds the ones for sale (sale-pages.ts, stageOpening).
//
// `on` runs generate-pricing-pages.ts, generate-plan-pages.ts and generate-founder-pages.ts
// with it; the build stops when they were written for the other state.
//
// PRICING_BUY_ONLINE does it for the static pages alone. Read from the shell
// only, never from a .env file: a local one cannot change the committed pages.
// `--out <dir>` writes the pages there and leaves public/ and the sitemap alone.

import path from 'path'
import { readFileSync } from 'fs'
import type { PricingLang } from '../../src/lib/pricing/pricing-paths'
import { openNow } from '../../src/lib/cloud/opens-at'
import { conversionLimitValues } from '../../src/lib/plans/conversion-limits'
import { withdrawalLabel, withdrawalPath } from '../../src/lib/withdrawal/withdrawal-paths'

export function buyOnline(env: Record<string, string | undefined> = process.env): boolean {
  return [env.VITE_BILLING_ENABLED, env.PRICING_BUY_ONLINE].some((v) => openNow(v))
}

export const BUY_ONLINE = buyOnline()

/** Says in the page which state it was written for; the build reads it (sale-pages.ts). */
export const SALE_STAMP = `<meta name="x-billing" content="${BUY_ONLINE ? 'on' : 'off'}" />`

/** The `--out` folder of this run, or null to write public/. */
export function outDir(argv: string[] = process.argv): string | null {
  const i = argv.indexOf('--out')
  if (i < 0) return null
  if (!argv[i + 1]) throw new Error('--out needs a folder')
  return path.resolve(argv[i + 1])
}

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..', '..')
const locale = <T>(lang: string, ns: string): T => JSON.parse(readFileSync(path.join(ROOT, 'src', 'locales', lang, `${ns}.json`), 'utf8')) as T

/** Words these pages share with the app, read from its locales so both say the same. */
export function sharedCopy(lang: PricingLang): { talk: string; yearly: string; secure: string; secureOnce: string; noAccount: string; renews: string; withdraw: string } {
  const pro = locale<{ plan: { yearly: string }; dash: { plan: { call: string } } }>(lang, 'pro')
  const { buy } = locale<{ buy: { secure: string; secureOnce: string; guestHint: string; renews: { auto: string }; withdraw: string } }>(lang, 'billing')
  return { talk: pro.dash.plan.call, yearly: pro.plan.yearly, secure: buy.secure, secureOnce: buy.secureOnce, noAccount: buy.guestHint, renews: buy.renews.auto, withdraw: buy.withdraw }
}

/** Every limit of server conversion in a plan, in the words of the buy page. Marked as coming until Pro is on sale. */
export function conversionLimits(lang: PricingLang, plan: 'pro' | 'project', live = BUY_ONLINE): string {
  const { limits } = locale<{ buy: { limits: Record<'soon' | 'pro' | 'project', string> } }>(lang, 'billing').buy
  const v: Record<string, string | number> = { ...conversionLimitValues(plan), soon: live ? '' : limits.soon }
  return limits[plan].replace(/\{\{(\w+)\}\}/g, (_, k: string) => String(v[k]))
}

/** The way to withdraw from a purchase, for the footers of the pages that sell. Off: only the legal pages carry it. */
export const withdrawalLink = (lang: PricingLang): string =>
  BUY_ONLINE ? `<a href="${withdrawalPath(lang)}" data-withdrawal>${withdrawalLabel(lang)}</a>` : ''

/** Beside every button that pays: renewal, how to cancel and the 14 days. Pro's opens payment by itself. */
export function buyTerms(lang: PricingLang, once = false): string {
  if (!BUY_ONLINE) return ''
  const c = sharedCopy(lang)
  return `<p class="buy-terms" style="margin:12px 0 0;font-size:14px;line-height:1.5">${once ? c.secureOnce : `${c.renews} ${c.secure}`} ${c.withdraw} ${withdrawalLink(lang)}</p>`
}
