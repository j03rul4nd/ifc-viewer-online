// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { GUEST_PURCHASE_KEY, GUEST_PURCHASE_TTL_MS, forgetGuestPurchase, noteGuestPurchase, readGuestPurchase } from './guest-purchase'
import { resetCheckoutLock, startGuestCheckout } from './billing-actions'

beforeEach(() => { resetCheckoutLock(); localStorage.clear() })

describe('what the device remembers', () => {
  it('only the state and the date, for 30 days', () => {
    noteGuestPurchase('started', 1000)
    expect(readGuestPurchase(1000)).toBe('started')
    noteGuestPurchase('paid', 2000)
    noteGuestPurchase('started', 3000)
    expect(JSON.parse(localStorage.getItem(GUEST_PURCHASE_KEY)!)).toEqual({ state: 'paid', at: 2000 })
    expect(readGuestPurchase(2000 + GUEST_PURCHASE_TTL_MS - 1)).toBe('paid')
    expect(readGuestPurchase(2000 + GUEST_PURCHASE_TTL_MS)).toBeNull()
  })
  it('a canceled payment forgets what was started, never what was paid', () => {
    noteGuestPurchase('started'); forgetGuestPurchase('started')
    expect(readGuestPurchase()).toBeNull()
    noteGuestPurchase('paid'); forgetGuestPurchase('started')
    expect(readGuestPurchase()).toBe('paid')
    forgetGuestPurchase()
    expect(readGuestPurchase()).toBeNull()
  })
})

describe('one payment being opened in the whole browser', () => {
  const ok = { ok: true, value: { url: 'https://checkout.stripe.com/c/pay/cs_1' } }
  const nav = () => ({ redirect: vi.fn(), toReturn: vi.fn() })
  /** Another tab: its own copy of the module, the same storage. */
  const otherTab = async () => { vi.resetModules(); return import('./billing-actions') }

  async function check(): Promise<void> {
    let answer!: (v: unknown) => void
    const create = vi.fn(() => new Promise((r) => { answer = r }))
    const first = startGuestCheckout('year', { create: create as never, nav: nav() })
    await vi.waitFor(() => expect(create).toHaveBeenCalled())
    const b = await otherTab()
    const second = vi.fn()
    expect(await b.startGuestCheckout('year', { create: second, nav: nav() })).toEqual({ kind: 'other_tab' })
    expect(second).not.toHaveBeenCalled()
    answer({ ok: false, error: { code: 'internal' } })
    await first
    await vi.waitFor(async () => expect((await b.startGuestCheckout('year', { create: vi.fn().mockResolvedValue(ok), nav: nav() })).kind).toBe('redirected'))
    b.resetCheckoutLock()
  }

  it('without the Web Locks API', check)

  it('with it', async () => {
    const held = new Set<string>()
    const request = async (name: string, _o: unknown, cb: (l: object | null) => unknown) => {
      if (held.has(name)) return cb(null)
      held.add(name)
      try { return await cb({ name }) } finally { held.delete(name) }
    }
    vi.stubGlobal('navigator', Object.create(window.navigator, { locks: { value: { request } } }))
    await check()
    expect(localStorage.length).toBe(0)
    vi.unstubAllGlobals()
  })
})
