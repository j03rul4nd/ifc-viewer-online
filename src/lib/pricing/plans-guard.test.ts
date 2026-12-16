// Guard: plans and prices are written in ONE place (src/lib/pricing/plans.ts).
// Content carries {{price.…}} placeholders; this fails on a literal plan price,
// a retired plan, or a placeholder that does not resolve.
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { relative } from 'node:path'
import {
  PRICES, RETIRED_PLAN_TERMS, formatEur, literalPlanPrices, resolvePriceTokens,
  resolvePriceTokensDeep, tokenizePlanPrices, unknownPriceTokens,
} from './plans'
import { CONTENT_SOURCES, PLAIN_SOURCES, ROOT, stringLiterals } from '../../../scripts/seo/pricing/content-sources'
import { PLANS, ONE_OFF_REPORT, ORGANIZATION_FROM_EUR, ENTERPRISE_FROM_EUR_YEAR } from './catalog'
import { planDef, RECEPTION_UNLIMITED_EUR } from '../plans/plans'
import { PRICES as PAGE_PRICES } from '../../../scripts/seo/pricing/pricing-data'

const rel = (f: string) => relative(ROOT, f).replace(/\\/g, '/')

function scan(files: string[], check: (body: string) => string[]): string[] {
  const out: string[] = []
  for (const f of files) {
    const src = readFileSync(f, 'utf8')
    for (const l of stringLiterals(src, f)) for (const hit of check(l.body)) out.push(`${rel(f)}: ${hit}`)
  }
  return out
}

describe('placeholders', () => {
  it('format per language', () => {
    expect(resolvePriceTokens('{{price.pro.monthly}}', 'en')).toBe('€29'.replace('29', String(PRICES.pro.monthly)))
    expect(resolvePriceTokens('{{price.project.monthly}}/mes', 'es')).toBe(`${PRICES.project.monthly} €/mes`)
    expect(resolvePriceTokens('{{price.enterprise.fromYearly}}', 'de')).toBe(formatEur(PRICES.enterprise.fromYearly, 'de'))
    expect(formatEur(12000, 'en')).toBe('€12,000')
    expect(formatEur(12000, 'es')).toBe('12.000 €')
    expect(formatEur(0.05, 'en')).toBe('€0.05')
    expect(formatEur(0.05, 'fr')).toBe('0,05 €')
    expect(resolvePriceTokens('{{n.project.seats}} · {{plan.project}}', 'es')).toBe(`${PRICES.project.seats} · Proyecto`)
  })
  it('flags unknown placeholders and leaves them visible', () => {
    expect(unknownPriceTokens('{{price.pro.monthly}} {{price.team.monthly}} {{plan.business}}')).toEqual(['{{price.team.monthly}}', '{{plan.business}}'])
    expect(resolvePriceTokens('{{price.team.monthly}}')).toBe('{{price.team.monthly}}')
  })
  it('resolves deep structures without touching what has no placeholder', () => {
    const plain = { a: ['x'], b: { c: 1 } }
    expect(resolvePriceTokensDeep(plain, 'en')).toBe(plain)
    expect(resolvePriceTokensDeep({ a: [{ t: 'Pro {{price.pro.monthly}}' }] }, 'en')).toEqual({ a: [{ t: `Pro €${PRICES.pro.monthly}` }] })
  })
  it('tokenizes our figures but not competitors', () => {
    expect(tokenizePlanPrices('Project from €149 a month')).toBe('Project from {{price.project.monthly}} a month')
    expect(tokenizePlanPrices('Solibri Starter €99 a year')).toBe('Solibri Starter €99 a year')
  })
})

describe('content uses the single source', { timeout: 60_000 }, () => {
  it('no literal plan price in content sources (write {{price.…}} instead)', () => {
    expect(scan(CONTENT_SOURCES(), literalPlanPrices)).toEqual([])
  })
  it('no literal plan price in copy without a placeholder pass (link to /pricing/ instead)', () => {
    // Only strings that name one of our plans: other euro figures (savings estimates) are fine here.
    const PLAN_WORD = /\b(Pro|Project|Proyecto|Projekt|Projet|Projecte|Progetto|Projeto|Report|Organi[sz]ation|API|Enterprise|plan|Plan|Tarif)\b/
    expect(scan(PLAIN_SOURCES(), (b) => (PLAN_WORD.test(b) ? literalPlanPrices(b) : []))).toEqual([])
  })
  it('every placeholder resolves', () => {
    expect(scan(CONTENT_SOURCES(), unknownPriceTokens)).toEqual([])
  })
  it('no retired plan or price is presented', () => {
    const hits = scan([...CONTENT_SOURCES(), ...PLAIN_SOURCES()], (body) =>
      RETIRED_PLAN_TERMS.filter((r) => r.re.test(body)).map((r) => `${r.term} — "${body.slice(0, 80)}"`))
    expect(hits).toEqual([])
  })
  it('content sources were found', () => {
    expect(CONTENT_SOURCES().length).toBeGreaterThan(50)
  })
})

describe('app catalogues derive from plans.ts', () => {
  it('pricing pages, catalog and plan defs agree', () => {
    expect(PAGE_PRICES).toBe(PRICES)
    expect(PLANS.find((p) => p.id === 'pro')!.monthlyEur).toBe(PRICES.pro.monthly)
    expect(PLANS.find((p) => p.id === 'team')!.yearlyEur).toBe(PRICES.project.yearly)
    expect(ONE_OFF_REPORT.priceEur).toBe(PRICES.report.single)
    expect(ORGANIZATION_FROM_EUR).toBe(PRICES.organization.fromMonthly)
    expect(ENTERPRISE_FROM_EUR_YEAR).toBe(PRICES.enterprise.fromYearly)
    expect(planDef('reception').monthlyEur).toBe(PRICES.project.monthly)
    expect(planDef('developer').monthlyEur).toBe(PRICES.api.monthly)
    expect(RECEPTION_UNLIMITED_EUR).toBe(PRICES.organization.fromMonthly)
  })
})
