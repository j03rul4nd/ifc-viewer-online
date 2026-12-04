import { describe, expect, it } from 'vitest'
import { existsSync, readFileSync } from 'fs'
import path from 'path'
import { PRICING_LANGS, pricingPath } from '../../src/lib/pricing/pricing-paths'
import { GROUPS, PLAN_FOR_ROLE, PRICES, ROLES, waitlistRoleFor } from './pricing/pricing-data'
import { COPY, type PricingCopy } from './pricing/pricing-i18n'
import { CSS, esc, eur, eurCents, renderPricingPage } from './generate-pricing-pages'
import { ENTERPRISE_FROM_EUR_YEAR, ONE_OFF_REPORT, ORGANIZATION_FROM_EUR, PLANS } from '../../src/lib/pricing/catalog'

const ROOT = path.resolve(__dirname, '..', '..')

describe('pricing data', () => {
  it('keeps the prices of D-370 (docs/business-growth/06 §3)', () => {
    expect(PRICES.report).toEqual({ single: 19, pack5: 69, keptMonths: 12 })
    expect(PRICES.pro).toEqual({ monthly: 29, perMonthYearly: 24, yearly: 288 })
    expect(PRICES.project).toEqual({ monthly: 149, perMonthYearly: 119, yearly: 1428, seats: 5 })
    expect(PRICES.organization.fromMonthly).toBe(490)
    expect(PRICES.api).toEqual({ monthly: 99, includedChecks: 1000, perCheck: 0.05 })
    expect(PRICES.enterprise.fromYearly).toBe(12000)
    expect(PRICES.founder).toEqual({ discountPct: 30, customers: 10, months: 12 })
  })

  it('yearly is twelve times the yearly headline, and month to month costs more', () => {
    for (const p of [PRICES.pro, PRICES.project]) {
      expect(p.yearly).toBe(p.perMonthYearly * 12)
      expect(p.monthly).toBeGreaterThan(p.perMonthYearly)
    }
  })

  it('matches the app catalogue (one price list)', () => {
    const pro = PLANS.find((p) => p.id === 'pro')!
    const project = PLANS.find((p) => p.id === 'team')!
    expect([pro.monthlyEur, pro.yearlyEur]).toEqual([PRICES.pro.monthly, PRICES.pro.yearly])
    expect([project.name, project.monthlyEur, project.yearlyEur]).toEqual(['Project', PRICES.project.monthly, PRICES.project.yearly])
    expect(ONE_OFF_REPORT).toMatchObject({ priceEur: PRICES.report.single, pack5Eur: PRICES.report.pack5 })
    expect(ORGANIZATION_FROM_EUR).toBe(PRICES.organization.fromMonthly)
    expect(ENTERPRISE_FROM_EUR_YEAR).toBe(PRICES.enterprise.fromYearly)
  })

  it('the free plan gets nothing that needs a server', () => {
    for (const g of GROUPS) for (const r of g.rows) {
      if (r.id !== 'browser') expect(r.cells.free, r.id).toBe(false)
    }
  })

  it('every role leads to a plan, and the waitlist role follows the plan', () => {
    expect(PLAN_FOR_ROLE).toEqual({ open: 'free', once: 'report', solo: 'pro', receive: 'project', build: 'api' })
    expect(waitlistRoleFor('project')).toBe('receive')
    expect(waitlistRoleFor('organization')).toBe('receive')
    expect(waitlistRoleFor('enterprise')).toBe('receive')
    expect(waitlistRoleFor('api')).toBe('build')
    expect(waitlistRoleFor('report')).toBe('deliver')
  })
})

describe('pricing copy ×10', () => {
  // Every string path of the English copy must exist, non-empty, in every language.
  const paths = (o: unknown, pre = ''): string[] =>
    typeof o === 'string' ? [pre] : Array.isArray(o) ? o.flatMap((v, i) => paths(v, `${pre}[${i}]`))
      : Object.entries(o as object).flatMap(([k, v]) => paths(v, pre ? `${pre}.${k}` : k))
  const get = (o: unknown, p: string): unknown => p.split(/\.|\[|\]/).filter(Boolean).reduce<unknown>((a, k) => (a as Record<string, unknown>)?.[k], o)
  const enPaths = paths(COPY.en)

  it.each(PRICING_LANGS)('%s has every string', (lang) => {
    for (const p of enPaths) expect(get(COPY[lang], p), `${lang}: ${p}`).toSatisfy((v: unknown) => typeof v === 'string' && v.trim().length > 0)
    expect(paths(COPY[lang]).length).toBe(enPaths.length)
  })

  it.each(PRICING_LANGS)('%s keeps every placeholder of the English string', (lang) => {
    for (const p of enPaths) {
      const ph = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join()
      expect(ph(get(COPY[lang], p) as string), `${lang}: ${p}`).toBe(ph(get(COPY.en, p) as string))
    }
  })

  it('each role and each answer is written for every language', () => {
    for (const lang of PRICING_LANGS) {
      const c: PricingCopy = COPY[lang]
      for (const r of ROLES) expect(c.pick.roles[r]).toBeTruthy()
    }
  })

  it('never asks how much someone would pay', () => {
    const all = JSON.stringify(COPY).toLowerCase()
    for (const bad of ['would you pay', 'pagarías', 'cuánto pagar', 'willing to pay']) expect(all).not.toContain(bad)
  })
})

describe('pricing page HTML', () => {
  it.each(PRICING_LANGS)('%s: canonical, the full hreflang set and its language', (lang) => {
    const html = renderPricingPage(lang)
    expect(html).toContain(`<html lang="${COPY[lang].htmlLang}">`)
    expect(html).toContain(`<link rel="canonical" href="https://www.ifcvieweronline.eu${pricingPath(lang)}" />`)
    for (const l of PRICING_LANGS) expect(html).toContain(`hreflang="${l}" href="https://www.ifcvieweronline.eu${pricingPath(l)}"`)
    expect(html).toContain('hreflang="x-default"')
    expect(html.match(/<h1[ >]/g)).toHaveLength(1)
  })

  it.each(PRICING_LANGS)('%s: prices on the page are the data, formatted for the language', (lang) => {
    const html = renderPricingPage(lang)
    for (const n of [19, 69, 29, 24, 288, 149, 119, 1428, 490, 99, 12000]) expect(html, `${lang} ${n}`).toContain(eur(lang, n).replace(/&/g, '&amp;'))
    expect(html).toContain(eurCents(lang, 0.05))
  })

  it.each(PRICING_LANGS)('%s: no retired plan or price is left (D-370)', (lang) => {
    const html = renderPricingPage(lang)
    for (const n of [39, 47, 59, 71, 290, 790, 179, 15000]) expect(html, `${lang} ${n}`).not.toContain(eur(lang, n).replace(/&/g, '&amp;'))
    for (const p of ['team', 'reception', 'developer']) expect(html).not.toContain(`data-plan="${p}"`)
  })

  it.each(PRICING_LANGS)('%s: every paid plan says it is early access, and unbuilt features say coming', (lang) => {
    const html = renderPricingPage(lang)
    const c = COPY[lang]
    // Pro, Project, Organization, one-off report and API.
    expect(html.split(esc(c.price.soon)).length - 1).toBe(5)
    for (const r of ['storage', 'checks', 'link', 'ids', 'history'] as const) expect(c.rows[r].label).toMatch(/[(（].+[)）]$/)
  })

  it('works without JavaScript: every plan and every row is in the HTML', () => {
    const html = renderPricingPage('en')
    for (const p of ['free', 'pro', 'project']) expect(html).toContain(`id="h-${p}"`)
    for (const g of GROUPS) for (const r of g.rows) expect(html).toContain(COPY.en.rows[r.id].label)
    expect(html).toContain('id="reception"')
    for (const p of ['report', 'api', 'organization', 'enterprise']) expect(html).toContain(`data-plan="${p}"`)
  })

  it('plan cells say included / not included to screen readers, not only with a symbol', () => {
    const html = renderPricingPage('en')
    expect(html).toContain('<span class="sr">Included</span>')
    expect(html).toContain('<span class="sr">Not included</span>')
  })

  it('choices are real radio buttons (keyboard and screen readers for free)', () => {
    const html = renderPricingPage('en')
    expect(html.match(/type="radio" name="role"/g)).toHaveLength(ROLES.length)
    expect(html.match(/type="radio" name="show"/g)).toHaveLength(3)
  })
})

describe('pricing styles', () => {
  it('colours live only in the theme token blocks', () => {
    const outside = CSS.replace(/:root\{[^}]*\}/, '').replace(/@media \(prefers-color-scheme: light\)\{:root:not\(\[data-theme="dark"\]\)\{[^}]*\}\}/, '').replace(/:root\[data-theme="light"\]\{[^}]*\}/, '')
    expect(outside.match(/#[0-9a-f]{3,8}\b|rgba?\(/gi) ?? []).toEqual([])
  })

  it('no text below 13 px', () => {
    const sizes = [...CSS.matchAll(/font-size:(\d+(?:\.\d+)?)px/g)].map((m) => Number(m[1]))
    const tokens = [...CSS.matchAll(/--t-\w+:(\d+)px/g)].map((m) => Number(m[1]))
    expect(Math.min(...sizes, ...tokens)).toBeGreaterThanOrEqual(13)
  })

  // WCAG 2.2 AA: 4.5:1 for every text token on the canvas and the panel, both themes.
  const lum = (hex: string) => {
    const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
  }
  const ratio = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05) }
  const block = (re: RegExp) => Object.fromEntries([...(CSS.match(re)?.[0] ?? '').matchAll(/--([\w-]+):(#[0-9a-f]{6})/gi)].map((m) => [m[1], m[2]]))
  it.each([
    ['dark', /:root\{[^}]*\}/],
    ['light', /:root\[data-theme="light"\]\{[^}]*\}/],
  ])('%s theme text contrast', (_, re) => {
    const t = block(re)
    for (const bg of ['canvas', 'panel']) for (const fg of ['text', 'text-2', 'text-3', 'accent-text']) {
      expect(ratio(t[fg], t[bg]), `${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5)
    }
    expect(ratio(t['on-accent'], t.accent), 'button text').toBeGreaterThanOrEqual(4.5)
  })
})

describe('generated files', () => {
  it.each(PRICING_LANGS)('public%s is up to date with the generator', (lang) => {
    const file = path.join(ROOT, 'public', pricingPath(lang), 'index.html')
    expect(existsSync(file), 'run: npx tsx scripts/seo/generate-pricing-pages.ts').toBe(true)
    expect(readFileSync(file, 'utf-8').replace(/\r\n/g, '\n')).toBe(renderPricingPage(lang))
  })
})
