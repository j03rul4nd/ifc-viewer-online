import { describe, expect, it } from 'vitest'
import { CHECKOUT_COUNTRIES, quote, looksLikeVatId, itemPrice, type CheckoutItem } from './checkout'

const pro = { kind: 'plan', plan: 'pro', period: 'monthly' } as const

describe('checkout quote', () => {
  it('a Spanish consumer pays the list price to the cent', () => {
    const q = quote(pro, { country: 'ES', business: false })
    expect(q.totalEur).toBe(29)
    expect(q.vatRate).toBe(21)
    expect(q.netEur + q.vatEur).toBeCloseTo(29, 2)
  })

  it('another EU consumer pays the same total, with their own VAT inside', () => {
    const q = quote(pro, { country: 'DE', business: false })
    expect(q.vatRate).toBe(19)
    expect(q.totalEur).toBe(29)
    expect(q.netEur).toBe(24.37)
  })

  it('an EU business abroad with a VAT ID is reverse-charged', () => {
    const q = quote(pro, { country: 'FR', business: true, vatId: 'FR 12 345678901' })
    expect(q.reverseCharge).toBe(true)
    expect(q.vatEur).toBe(0)
    expect(q.totalEur).toBe(q.netEur)
  })

  it('a Spanish business still pays Spanish VAT', () => {
    const q = quote(pro, { country: 'ES', business: true, vatId: 'ESB12345678' })
    expect(q.reverseCharge).toBe(false)
    expect(q.totalEur).toBe(29)
  })

  it('outside the EU there is no EU VAT', () => {
    const q = quote(pro, { country: 'US', business: false })
    expect(q.vatEur).toBe(0)
    expect(q.totalEur).toBe(q.netEur)
  })

  it('the founder discount is a line of its own', () => {
    const q = quote({ kind: 'plan', plan: 'team', period: 'yearly' }, { country: 'ES', business: true }, 30)
    expect(q).toMatchObject({ listEur: 1428, subtotalEur: 1180.17, discountEur: 354.05, netEur: 826.12, vatEur: 173.48, totalEur: 999.6 })
  })

  it('the lines add up to what Stripe charges, to the cent: every plan, period and country, with the offer and without it', () => {
    const items: CheckoutItem[] = (['pro', 'team'] as const).flatMap((plan) => (['monthly', 'yearly'] as const).map((period) => ({ kind: 'plan' as const, plan, period })))
    const cents = (n: number) => Math.round(n * 100)
    for (const item of [...items, { kind: 'pack', pack: 'pack_19' } as const]) for (const { code } of CHECKOUT_COUNTRIES) for (const vatId of [undefined, `${code}123456789`]) for (const pct of [0, 30, 33]) {
      const q = quote(item, { country: code, business: !!vatId, vatId }, pct), at = `${JSON.stringify(item)} ${code} ${vatId} ${pct}`
      expect(cents(q.totalEur), at).toBe(Math.round(cents(q.listEur) * (100 - pct) / 100))
      expect(cents(q.subtotalEur) - cents(q.discountEur) + cents(q.vatEur), at).toBe(cents(q.totalEur))
      for (const n of [q.subtotalEur, q.discountEur, q.netEur, q.vatEur, q.totalEur]) expect(Math.abs(n * 100 - cents(n)), at).toBeLessThan(1e-6)
      if (!pct) expect(q.discountEur).toBe(0)
    }
  })

  it('yearly plans show what they save over twelve months', () => {
    const p = itemPrice({ kind: 'plan', plan: 'pro', period: 'yearly' })
    expect(p.recurring).toBe('yearly')
    expect(p.savingEur).toBe(29 * 12 - 288)
  })

  it('packs are one-off', () => {
    expect(quote({ kind: 'pack', pack: 'pack_19' }, { country: 'ES', business: false }).recurring).toBeNull()
  })

  it('VAT ID shape check uses EL for Greece', () => {
    expect(looksLikeVatId('EL123456789', 'GR')).toBe(true)
    expect(looksLikeVatId('GR123456789', 'GR')).toBe(false)
    expect(looksLikeVatId('', 'FR')).toBe(false)
  })
})
