// ── The static sale pages and the build agree on whether billing is on ───────
// Pricing, plan and founder pages are committed files, written by their own
// generators for "off" (an email form) or "on" (buy links). A build made for the
// other state would sell on one half and not on the other, so it stops here.
//
//   npx tsx scripts/seo/sale-pages.ts on     writes all of them for sale
//   npx tsx scripts/seo/sale-pages.ts off    and back
//   npx tsx scripts/seo/sale-pages.ts on --workspace
//
// The last one also writes the texts of an open workspace (workspace-ready.ts).
// The build may open more than the pages say, never less.

import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { PRICING_LANGS, pricingPath } from '../../src/lib/pricing/pricing-paths'
import { founderPath } from '../../src/lib/founder/founder-list'
import { opensAt, opensLater } from '../../src/lib/cloud/opens-at'
import { buyOnline } from './buy-online'
import { WORKSPACE_FLAGS, workspaceReady } from './workspace-ready'
import { DETAIL_PLANS } from './pricing/plan-detail-copy'

const HERE = dirname(fileURLToPath(import.meta.url))
const GENERATORS = ['generate-pricing-pages.ts', 'generate-plan-pages.ts', 'generate-founder-pages.ts']

/** Site-relative folder of every page that changes with the switch. */
export const SALE_PAGES: readonly string[] = PRICING_LANGS.flatMap((l) => [pricingPath(l), ...DETAIL_PLANS.map((p) => `${pricingPath(l)}${p}/`), founderPath(l)])

/** What a page was generated for; null when it is missing or does not say. */
function stateOf(file: string, stamp: 'x-billing' | 'x-workspace' = 'x-billing'): 'on' | 'off' | null {
  if (!existsSync(file)) return null
  return (new RegExp(`<meta name="${stamp}" content="(on|off)"`).exec(readFileSync(file, 'utf8'))?.[1] as 'on' | 'off' | undefined) ?? null
}

/** Stops the build when any page was generated for the other state. `env`: the build's own. */
export function requireSalePages(env: Record<string, unknown>, publicDir: string): void {
  const want = buyOnline({ VITE_BILLING_ENABLED: String(env.VITE_BILLING_ENABLED ?? '') }) ? 'on' : 'off'
  const wrong = SALE_PAGES.filter((p) => stateOf(join(publicDir, p, 'index.html')) !== want)
  const open = workspaceReady(env), opened = SALE_PAGES.filter((p) => stateOf(join(publicDir, p, 'index.html'), 'x-workspace') === 'on')
  const command = `  npx tsx scripts/seo/sale-pages.ts ${want}${open ? ' --workspace' : ''}`
  if (!wrong.length && opened.length && !open) {
    throw new Error([
      `${opened.length} of the pricing, plan and founder pages in public/ describe an open workspace, and this build does not open it: it needs ${WORKSPACE_FLAGS.join(', ')}, all of them true.`,
      'Set them, or write the pages for the preview:',
      command,
      '  npm run build',
    ].join('\n'))
  }
  if (!wrong.length) return
  throw new Error([
    `This build has billing ${want} (VITE_BILLING_ENABLED), but ${wrong.length} of the ${SALE_PAGES.length} pricing, plan and founder pages in public/ were not generated for that: ${wrong.slice(0, 3).join(', ')}${wrong.length > 3 ? '…' : ''}`,
    'Write them again and build:',
    command,
    '  npm run build',
    `Or build with billing ${want === 'on' ? 'off' : 'on'}.`,
  ].join('\n'))
}

/**
 * Billing that opens by itself: the pages for sale go to dist/_open/, beside today's,
 * with the moment in opens-at.json. cf-pages/prepare.mjs turns that into the functions
 * that change one for the other. Returns how many pages, 0 when nothing opens later.
 */
export function stageOpening(dist: string, env: Record<string, unknown>): number {
  const out = join(dist, '_open'), at = env.VITE_BILLING_ENABLED
  rmSync(out, { recursive: true, force: true })
  if (!opensLater(at)) return 0
  // In a process of its own: the generators read the switch when they load. One line for the shell (npx is a .cmd on Windows).
  const r = spawnSync(`npx --yes tsx scripts/seo/sale-pages.ts on${workspaceReady(env) ? ' --workspace' : ''} --out "${out}"`, { cwd: join(HERE, '../..'), stdio: 'inherit', shell: true })
  const missing = SALE_PAGES.filter((p) => stateOf(join(out, p, 'index.html')) !== 'on')
  if (r.status !== 0 || missing.length) throw new Error(`The pages for the day billing opens were not written: ${missing.length} of ${SALE_PAGES.length} missing`)
  writeFileSync(join(out, 'opens-at.json'), JSON.stringify({ at: new Date(opensAt(at)!).toISOString(), pages: SALE_PAGES }) + '\n')
  return SALE_PAGES.length
}

function main(): void {
  const to = process.argv[2]
  if (to !== 'on' && to !== 'off') { console.error('Usage: npx tsx scripts/seo/sale-pages.ts on|off [--workspace] [--out dir]'); process.exit(1) }
  const workspace = process.argv.includes('--workspace'), rest = process.argv.slice(3).filter((a) => a !== '--workspace')
  const env = { ...process.env, VITE_BILLING_ENABLED: String(to === 'on'), PRICING_BUY_ONLINE: '', ...Object.fromEntries(WORKSPACE_FLAGS.map((f) => [f, String(workspace)])) }
  for (const g of GENERATORS) {
    // execArgv: the loader that lets node read TypeScript.
    const r = spawnSync(process.execPath, [...process.execArgv, join(HERE, g), ...rest], { env, stdio: 'inherit' })
    if (r.status !== 0) process.exit(r.status ?? 1)
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main()
