// @vitest-environment jsdom
// The app's own ways to the buy page. The static pages are walked in
// scripts/seo/buy-online.test.ts. A new file that opens a purchase fails here
// until it is listed, with the test that compares its price with what opens.
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { readFileSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { afterEach, expect, it, vi } from 'vitest'
import '../../i18n'
import { PRICES, formatEur } from '../pricing/plans'

const ROOT = resolve(__dirname, '../..')
const OPENS = /billingBuyUrl\(|goToBillingBuy\(|proGoUrl\(|buyUrlAgain\(|\/billing\/buy\?|actions\.buy\(|setCheckout\(|onUpgrade\(/
const BLOG_LANGS = ['es', 'de', 'fr', 'pt', 'it', 'ca', 'zh', 'ja', 'th']
const KNOWN: Record<string, string> = {
  'components/account/AccountModal.tsx': 'month and year, each with its price: dashboard/__tests__/plan-links.test.tsx',
  'components/dashboard/DashboardView.tsx': 'the same test',
  'components/billing/BillingBuyPage.tsx': 'the page itself',
  'components/billing/BillingReturnPage.tsx': 'the choice made before: buy.test.ts',
  'components/clash/ClashGate.tsx': 'monthly, with the monthly price: ClashGate.test.tsx',
  'components/honey/LargeFragOffer.tsx': 'monthly, with the monthly price: LargeFragOffer.flow.test.tsx',
  'components/landing/HomeStory.tsx': 'yearly founder offer: founder-block.test.tsx',
  'components/plans/PlansSite.tsx': 'monthly, beside the monthly price: PlansSite.test.tsx',
  'components/workspace/LockedSection.tsx': 'below',
  'components/workspace/WorkspacePreview.tsx': 'passes on what the sections ask for',
  'components/workspace/sections/Billing.tsx': 'below',
  'components/workspace/sections/BillingNone.tsx': 'the plan table, monthly: PlanComparison passes the plan and the page asks for the month',
  'lib/billing/buy.ts': 'the functions', 'lib/billing/billing-paths.ts': 'the functions',
  'lib/pricing/checkout-provider.ts': 'remembers the order',
  'lib/blog-preview-features-en.ts': 'the clash post, below',
  ...Object.fromEntries(BLOG_LANGS.map((l) => [`lib/blog-i18n/${l}.ts`, 'the clash post, below'])),
}
afterEach(() => { document.body.innerHTML = ''; vi.unstubAllGlobals(); vi.unstubAllEnvs() })

it('every file that opens a purchase is known', () => {
  const files = readdirSync(ROOT, { recursive: true, encoding: 'utf8' }).map((f) => f.replace(/\\/g, '/'))
    .filter((f) => /\.tsx?$/.test(f) && !/\.test\.|__tests__/.test(f))
  const found = files.filter((f) => OPENS.test(readFileSync(join(ROOT, f), 'utf8').replace(/^\s*(\/\/|\*|\/\*).*$/gm, '')))
  expect(found.filter((f) => !KNOWN[f])).toEqual([])
})

it('the clash post names no price: it opens the page that does, in its language', () => {
  for (const l of ['en', ...BLOG_LANGS]) {
    const s = readFileSync(join(ROOT, l === 'en' ? 'lib/blog-preview-features-en.ts' : `lib/blog-i18n/${l}.ts`), 'utf8')
    expect(s.match(/\/billing\/buy\?[^"'`]*/g), l).toEqual(Array(2).fill(`/billing/buy?plan=pro&interval=month&lang=${l}&from=clash`))
  }
})

async function render(node: React.ReactNode): Promise<HTMLElement> {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const host = document.body.appendChild(document.createElement('div'))
  await act(async () => createRoot(host).render(node))
  return host
}

it.each([['monthly', PRICES.project.monthly], ['yearly', PRICES.project.yearly]] as const)('a locked section, %s: the price shown is the plan that opens', async (period, amount) => {
  const { default: LockedSection } = await import('../../components/workspace/LockedSection')
  const { SECTIONS } = await import('../../components/workspace/registry')
  const onUpgrade = vi.fn()
  const host = await render(<LockedSection section={SECTIONS.find((s) => s.requires === 'team')!} period={period} onUpgrade={onUpgrade} />)
  expect(host.textContent).toContain(formatEur(amount, 'en'))
  act(() => [...host.querySelectorAll('button')].pop()!.click())
  expect(onUpgrade).toHaveBeenCalledWith({ kind: 'plan', plan: 'team', period })
}, 40_000)

it('the workspace comparison leads with the yearly price, and opens yearly', () => {
  const src = readFileSync(join(ROOT, 'components/workspace/sections/Billing.tsx'), 'utf8')
  expect(src).toMatch(/onPick=\{\(p\) => actions\.buy\(\{ kind: 'plan', plan: p, period: 'yearly' \}\)\}/)
})

it('the workspace checkout says the founder price that the payment page will ask for', async () => {
  vi.stubEnv('VITE_BILLING_ENABLED', 'true')
  vi.setSystemTime(new Date('2026-12-25T12:00:00Z'))
  vi.doMock('../cloud/account-client', async (orig) => ({ ...(await orig<object>()), getFounderStatus: () => Promise.resolve({ open: true, remaining: 9, closesOn: '2027-01-31' }) }))
  vi.resetModules()
  const { default: CheckoutDialog } = await import('../../components/workspace/CheckoutDialog')
  await render(<CheckoutDialog item={{ kind: 'plan', plan: 'pro', period: 'yearly' }} onClose={() => {}} />)
  const first = formatEur(Math.round(PRICES.pro.yearly * 70) / 100, 'en')
  expect(document.body.textContent).toContain(`Pay ${first}`)
  expect(document.querySelector('[data-founder-offer]')).not.toBeNull()
  vi.useRealTimers()
}, 40_000)
