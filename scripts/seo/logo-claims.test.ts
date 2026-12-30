// Which outputs carry the customer's logo, and with which plan: the texts say what the code does.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { expect, it } from 'vitest'
import { canUseBrandLogo } from '../../src/lib/brand/brand-logo'
import { COMPANY_BRAND_FEATURE, effectiveBrand } from '../../src/lib/brand/company-brand'
import { featureAccess } from '../../src/lib/plans/entitlements'
import type { PlanKey } from '../../src/lib/plans/types'
import { PRICING_LANGS, pricingPath } from '../../src/lib/pricing/pricing-paths'
import { COPY } from './pricing/pricing-i18n'

const ROOT = resolve(__dirname, '../..')
const src = (f: string) => readFileSync(resolve(ROOT, 'src', f), 'utf8')
const MEASURING: Record<string, RegExp> = {
  en: /measurement reports/, es: /informes de medición/, de: /Messberichten/, fr: /rapports de mesure/, pt: /relatórios de medição/,
  it: /report di misura/, ca: /informes de mesura/, zh: /测量报告/, ja: /計測レポート/, th: /รายงานการวัด/,
}

it('in the code: free on delivery reports, certificates and comparisons; measurement reports need Project', () => {
  expect(canUseBrandLogo()).toBe(true)
  expect(src('components/ValidationExportModal.tsx')).toContain('loadBrandLogo()')
  expect(src('components/compare/RevisionExports.tsx')).toContain('brandLogo: loadBrandLogo()')
  expect(src('components/measure/ExportBar.tsx')).toContain('brand = useCompanyBrand()')
  const brand = { name: 'ACME' }
  const cheapest = (['free', 'pro', 'reception'] as PlanKey[]).find((p) => effectiveBrand(p, brand))
  expect(cheapest).toBe('reception')
  expect(featureAccess('pro', COMPANY_BRAND_FEATURE)).toMatchObject({ state: 'upgrade', required: 'reception' })
})

it('on the Pro page: measurement reports are named, with the plan that has them', () => {
  for (const l of PRICING_LANGS) {
    const html = readFileSync(resolve(ROOT, `public${pricingPath(l)}pro/index.html`), 'utf8')
    const at = html.search(MEASURING[l])
    expect(at, l).toBeGreaterThan(0)
    expect(html.slice(at, at + 90), l).toContain(COPY[l].names.project)
  }
})

it('the notice after a measurement report names that plan as the pricing page does', () => {
  for (const l of PRICING_LANGS) {
    const { offer } = JSON.parse(src(`locales/${l}/measurement.json`)) as { offer: Record<string, string> }
    for (const k of ['cta', 'price', 'soon']) expect(offer[k], `${l} ${k}`).toContain(COPY[l].names.project)
  }
  expect(src('components/measure/ReportOffer.tsx')).toContain('#plan-project')
})
