import { describe, expect, it } from 'vitest'
import { proGoUrl } from './billing-paths'
import { wantsAutoStart, billingBuyUrl, founderOffer, formatClosesOn, isBillingBuyPath, orderPrice, parseBuyParams } from './buy'
import { PRICES, formatEur } from '../pricing/plans'
import type { FounderStatus } from '../cloud/account-client'

const OPEN: FounderStatus = { open: true, remaining: 37, closesOn: '2027-01-31' }
const JAN = new Date('2027-01-10T10:00:00Z')

describe('buy params', () => {
  it('reads every plan, with safe defaults', () => {
    expect(parseBuyParams('')).toEqual({ plan: 'pro', interval: 'year' })
    expect(parseBuyParams('?plan=pro&interval=month')).toEqual({ plan: 'pro', interval: 'month' })
    expect(parseBuyParams('?plan=project&interval=month&projects=3')).toEqual({ plan: 'project', interval: 'month', projects: 3 })
    expect(parseBuyParams('?plan=project&projects=999')).toMatchObject({ projects: 20 })
    expect(parseBuyParams('?plan=project&projects=-4')).toMatchObject({ projects: 1 })
    expect(parseBuyParams('?plan=project&projects=abc')).toMatchObject({ projects: 1 })
    expect(parseBuyParams('?plan=report')).toEqual({ plan: 'report', pack: 'pack5' })
    expect(parseBuyParams('?plan=report&pack=single')).toEqual({ plan: 'report', pack: 'single' })
    expect(parseBuyParams('?plan=api&interval=year')).toEqual({ plan: 'api', interval: 'month' })
    expect(parseBuyParams('?plan=enterprise')).toEqual({ plan: 'pro', interval: 'year' })
  })

  it('round-trips through the url, never carrying a company name', () => {
    for (const q of ['?plan=pro&interval=month', '?plan=project&interval=year&projects=4', '?plan=report&pack=single', '?plan=api']) {
      const order = parseBuyParams(q)
      const url = billingBuyUrl(order)
      expect(url.startsWith('/billing/buy?')).toBe(true)
      expect(parseBuyParams(url.slice(url.indexOf('?')))).toEqual(order)
    }
    expect(billingBuyUrl({ plan: 'project', interval: 'year', projects: 1, company: 'ACME' })).not.toContain('ACME')
    expect(isBillingBuyPath('/billing/buy')).toBe(true)
    expect(isBillingBuyPath('/billing/buy/')).toBe(true)
    expect(isBillingBuyPath('/billing/buyer')).toBe(false)
  })
})

describe('prices come from PRICES', () => {
  it('prices every order, VAT included', () => {
    expect(orderPrice({ plan: 'pro', interval: 'month' })).toEqual({ amountEur: PRICES.pro.monthly, every: 'month', twelveMonthlyEur: null })
    expect(orderPrice({ plan: 'pro', interval: 'year' })).toEqual({ amountEur: PRICES.pro.yearly, every: 'year', twelveMonthlyEur: PRICES.pro.monthly * 12 })
    expect(orderPrice({ plan: 'project', interval: 'month', projects: 2 }).amountEur).toBe(PRICES.project.monthly * 2)
    expect(orderPrice({ plan: 'project', interval: 'year', projects: 3 }).amountEur).toBe(PRICES.project.yearly * 3)
    expect(orderPrice({ plan: 'report', pack: 'single' })).toMatchObject({ amountEur: PRICES.report.single, every: 'once' })
    expect(orderPrice({ plan: 'report', pack: 'pack5' })).toMatchObject({ amountEur: PRICES.report.pack5, every: 'once' })
    expect(orderPrice({ plan: 'api' })).toMatchObject({ amountEur: PRICES.api.monthly, every: 'month' })
  })
})

describe('founder offer', () => {
  it('takes 30 % off the first year of yearly Pro and Project', () => {
    const pro = founderOffer({ plan: 'pro', interval: 'year' }, OPEN, JAN)
    expect(pro).toMatchObject({ discountPct: 30, listEur: 288, firstYearEur: 201.6, remaining: 37, total: 50, closesOn: '2027-01-31' })
    const project = founderOffer({ plan: 'project', interval: 'year', projects: 1 }, OPEN, JAN)
    expect(project).toMatchObject({ listEur: 1428, firstYearEur: 999.6 })
    expect(founderOffer({ plan: 'project', interval: 'year', projects: 2 }, OPEN, JAN)).toMatchObject({ listEur: 2856, firstYearEur: 1999.2 })
  })

  it('writes the first-year price with cents, the way each language does', () => {
    expect(formatEur(201.6, 'es')).toBe('201,60 €')
    expect(formatEur(999.6, 'en')).toBe('€999.60')
    expect(formatEur(PRICES.pro.yearly, 'es')).toBe('288 €')
  })

  it('is never shown for monthly, Report or API, or on a guess', () => {
    expect(founderOffer({ plan: 'pro', interval: 'month' }, OPEN, JAN)).toBeNull()
    expect(founderOffer({ plan: 'project', interval: 'month', projects: 1 }, OPEN, JAN)).toBeNull()
    expect(founderOffer({ plan: 'report', pack: 'pack5' }, OPEN, JAN)).toBeNull()
    expect(founderOffer({ plan: 'api' }, OPEN, JAN)).toBeNull()
    expect(founderOffer({ plan: 'pro', interval: 'year' }, null, JAN)).toBeNull()
  })

  it('disappears when Stripe says closed or full, or once the closing day is over', () => {
    const pro = { plan: 'pro', interval: 'year' } as const
    expect(founderOffer(pro, { ...OPEN, open: false }, JAN)).toBeNull()
    expect(founderOffer(pro, { ...OPEN, remaining: 0 }, JAN)).toBeNull()
    expect(founderOffer(pro, OPEN, new Date('2027-01-31T21:00:00Z'))).not.toBeNull()
    expect(founderOffer(pro, OPEN, new Date('2027-02-01T00:00:00Z'))).toBeNull()
    // Never claims more places than the offer has.
    expect(founderOffer(pro, { ...OPEN, remaining: 500 }, JAN)?.remaining).toBe(50)
  })

  it('writes the closing day without shifting it', () => {
    expect(formatClosesOn('2027-01-31', 'en-GB')).toBe('31 Jan 2027')
    expect(formatClosesOn('2027-01-31', 'es')).toMatch(/31.*ene.*2027/)
  })
})

describe('go=1', () => {
  it('is for Pro only, and the short links are the same address', () => {
    for (const interval of ['month', 'year'] as const) expect(billingBuyUrl({ plan: 'pro', interval }, { go: true })).toBe(proGoUrl(interval))
    expect(billingBuyUrl({ plan: 'project', interval: 'year', projects: 1 }, { go: true })).not.toContain('go=')
    expect(wantsAutoStart('?plan=pro&interval=year&go=1')).toBe(true)
    expect(wantsAutoStart('?plan=pro&interval=year')).toBe(false)
    for (const plan of ['project', 'report', 'api']) expect(wantsAutoStart(`?plan=${plan}&go=1`)).toBe(false)
  })
})
