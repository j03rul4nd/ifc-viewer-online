// ── The static sale pages and the build agree on whether billing is on ───────
// Pricing, plan and founder pages are committed files, written by their own
// generators for "off" (an email form) or "on" (buy links). A build made for the
// other state would sell on one half and not on the other, so it stops here.
//
//   npx tsx scripts/seo/sale-pages.ts on     writes all of them for sale
//   npx tsx scripts/seo/sale-pages.ts off    and back

import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { PRICING_LANGS, pricingPath } from '../../src/lib/pricing/pricing-paths'
import { founderPath } from '../../src/lib/founder/founder-list'
import { buyOnline } from './buy-online'
import { DETAIL_PLANS } from './pricing/plan-detail-copy'

const HERE = dirname(fileURLToPath(import.meta.url))
const GENERATORS = ['generate-pricing-pages.ts', 'generate-plan-pages.ts', 'generate-founder-pages.ts']

/** Site-relative folder of every page that changes with the switch. */
export const SALE_PAGES: readonly string[] = PRICING_LANGS.flatMap((l) => [pricingPath(l), ...DETAIL_PLANS.map((p) => `${pricingPath(l)}${p}/`), founderPath(l)])

/** What a page was generated for; null when it is missing or does not say. */
function stateOf(file: string): 'on' | 'off' | null {
  if (!existsSync(file)) return null
  return (/<meta name="x-billing" content="(on|off)"/.exec(readFileSync(file, 'utf8'))?.[1] as 'on' | 'off' | undefined) ?? null
}

/** Stops the build when any page was generated for the other state. `env`: the build's own. */
export function requireSalePages(env: Record<string, unknown>, publicDir: string): void {
  const want = buyOnline({ VITE_BILLING_ENABLED: String(env.VITE_BILLING_ENABLED ?? '') }) ? 'on' : 'off'
  const wrong = SALE_PAGES.filter((p) => stateOf(join(publicDir, p, 'index.html')) !== want)
  if (!wrong.length) return
  throw new Error([
    `This build has billing ${want} (VITE_BILLING_ENABLED), but ${wrong.length} of the ${SALE_PAGES.length} pricing, plan and founder pages in public/ were not generated for that: ${wrong.slice(0, 3).join(', ')}${wrong.length > 3 ? '…' : ''}`,
    'Write them again and build:',
    `  npx tsx scripts/seo/sale-pages.ts ${want}`,
    '  npm run build',
    `Or build with billing ${want === 'on' ? 'off' : 'on'}.`,
  ].join('\n'))
}

function main(): void {
  const to = process.argv[2]
  if (to !== 'on' && to !== 'off') { console.error('Usage: npx tsx scripts/seo/sale-pages.ts on|off'); process.exit(1) }
  const env = { ...process.env, VITE_BILLING_ENABLED: String(to === 'on'), PRICING_BUY_ONLINE: '' }
  for (const g of GENERATORS) {
    // execArgv: the loader that lets node read TypeScript.
    const r = spawnSync(process.execPath, [...process.execArgv, join(HERE, g), ...process.argv.slice(3)], { env, stdio: 'inherit' })
    if (r.status !== 0) process.exit(r.status ?? 1)
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main()
