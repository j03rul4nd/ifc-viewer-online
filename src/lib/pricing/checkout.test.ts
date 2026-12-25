import { describe, expect, it } from 'vitest'
import { quote, itemPrice, type CheckoutItem } from './checkout'

const ITEMS: CheckoutItem[] = [
  ...(['pro', 'team'] as const).flatMap((plan) => (['monthly', 'yearly'] as const).map((period) => ({ kind: 'plan' as const, plan, period }))),
  { kind: 'pack', pack: 'pack_19' },
]
const cents = (n: number) => Math.round(n * 100)

describe('checkout quote', () => {
  it('everybody pays the list price: VAT is in it and Stripe takes nothing off', () => {
    for (const item of ITEMS) expect(quote(item)).toMatchObject({ totalEur: itemPrice(item).listEur, discountEur: 0, discountPct: 0 })
  })

  it('the founder discount is a line of its own', () => {
    expect(quote({ kind: 'plan', plan: 'team', period: 'yearly' }, 30)).toMatchObject({ listEur: 1428, discountEur: 428.4, totalEur: 999.6 })
  })

  it('the lines add up to the cent', () => {
    for (const item of ITEMS) for (const pct of [0, 30, 33]) {
      const q = quote(item, pct), at = `${JSON.stringify(item)} ${pct}`
      expect(cents(q.listEur) - cents(q.discountEur), at).toBe(cents(q.totalEur))
      expect(cents(q.totalEur), at).toBe(Math.round(cents(q.listEur) * (100 - pct) / 100))
      for (const n of [q.discountEur, q.totalEur]) expect(Math.abs(n * 100 - cents(n)), at).toBeLessThan(1e-6)
    }
  })

  it('yearly plans show what they save over twelve months', () => {
    const p = itemPrice({ kind: 'plan', plan: 'pro', period: 'yearly' })
    expect(p.recurring).toBe('yearly')
    expect(p.savingEur).toBe(29 * 12 - 288)
  })

  it('packs are one-off', () => {
    expect(quote({ kind: 'pack', pack: 'pack_19' }).recurring).toBeNull()
  })
})
