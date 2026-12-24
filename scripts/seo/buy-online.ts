// ── Is Pro on sale? One switch for every static page ─────────────────────────
// Off (the committed pages): paid plans ask for an email. On: they link to the
// app's buy page. The same variable turns the app on, so on the day billing
// opens both change together:
//
//   VITE_BILLING_ENABLED=true npx tsx scripts/seo/generate-pricing-pages.ts
//   … generate-plan-pages.ts, generate-founder-pages.ts
//
// PRICING_BUY_ONLINE does it for the static pages alone. Read from the shell
// only, never from a .env file: a local one cannot change the committed pages.
// `--out <dir>` writes the pages there and leaves public/ and the sitemap alone.

import path from 'path'
import { readFileSync } from 'fs'
import type { PricingLang } from '../../src/lib/pricing/pricing-paths'

export function buyOnline(env: Record<string, string | undefined> = process.env): boolean {
  return [env.VITE_BILLING_ENABLED, env.PRICING_BUY_ONLINE].some((v) => /^(1|true)$/i.test(String(v ?? '').trim()))
}

export const BUY_ONLINE = buyOnline()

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
export function sharedCopy(lang: PricingLang): { talk: string; yearly: string; secure: string; secureOnce: string; noAccount: string } {
  const pro = locale<{ plan: { yearly: string }; dash: { plan: { call: string } } }>(lang, 'pro')
  const { buy } = locale<{ buy: { secure: string; secureOnce: string; guestHint: string } }>(lang, 'billing')
  return { talk: pro.dash.plan.call, yearly: pro.plan.yearly, secure: buy.secure, secureOnce: buy.secureOnce, noAccount: buy.guestHint }
}
