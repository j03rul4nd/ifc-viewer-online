import { afterEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { founderOffer } from '../billing/buy'
import { founderOfferEnd, founderOfferOpen } from './founder-offer'

const END = Date.parse('2027-01-31T23:00:00Z')
afterEach(() => { vi.useRealTimers() })

describe('the founder offer closes at the end of 31 January 2027 in Madrid', () => {
  it('open one second before, closed one second after', () => {
    expect(founderOfferEnd()).toBe(END)
    expect(founderOfferOpen(END - 1000)).toBe(true)
    expect(founderOfferOpen(END)).toBe(false)
    expect(founderOfferOpen(new Date(END + 1000))).toBe(false)
  })

  it('reads the clock when no time is given', () => {
    vi.useFakeTimers({ now: END - 1000 })
    expect(founderOfferOpen()).toBe(true)
    vi.setSystemTime(END + 1000)
    expect(founderOfferOpen()).toBe(false)
  })

  it('a closing day in summer ends at midnight in Madrid too', () => {
    expect(founderOfferEnd('2027-07-31')).toBe(Date.parse('2027-07-31T22:00:00Z'))
  })

  it('the buy page uses the same instant, with the server\'s day', () => {
    const order = { plan: 'pro', interval: 'year' } as Parameters<typeof founderOffer>[0]
    const status = { open: true, remaining: 3, closesOn: '2027-01-31' }
    expect(founderOffer(order, status, new Date(END - 1000))).not.toBeNull()
    expect(founderOffer(order, status, new Date(END + 1000))).toBeNull()
  })

  it('the trial mails stop offering it in the same second', () => {
    const toml = readFileSync(join(__dirname, '../../../cf-jobs/wrangler.toml'), 'utf8')
    expect(Date.parse(/FOUNDER_OFFER_UNTIL = "([^"]+)"/.exec(toml)![1])).toBe(END - 1000)
  })
})
