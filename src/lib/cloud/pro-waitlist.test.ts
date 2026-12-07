import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('../analytics', () => ({
  trackProReserveClicked: vi.fn(),
  trackEmailCaptured: vi.fn(),
  trackWaitlistJoined: vi.fn(),
}))

import { trackWaitlistJoined } from '../analytics'
import { joinProWaitlist, handleBillingOffCheckout, isProReserved, PRO_WAITLIST_SOURCE } from './pro-reserve'
import { blogLeadSource } from '../../components/blog/BlogLeadForm'

const mem = () => {
  const m = new Map<string, string>()
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v) } }
}

beforeEach(() => vi.clearAllMocks())

describe('joinProWaitlist (service_disabled branch)', () => {
  it('subscribes the email once with source pro_waitlist and emits waitlist_joined', async () => {
    const subscribe = vi.fn().mockResolvedValue({ ok: true })
    const storage = mem()
    expect(await joinProWaitlist('a@b.co', 'es', { subscribe, storage })).toBe('reserved')
    expect(subscribe).toHaveBeenCalledTimes(1)
    expect(subscribe).toHaveBeenCalledWith('a@b.co', PRO_WAITLIST_SOURCE, 'es')
    expect(PRO_WAITLIST_SOURCE).toBe('pro_waitlist')
    expect(trackWaitlistJoined).toHaveBeenCalledWith({ source: 'pro_checkout' })
    expect(isProReserved(storage)).toBe(true)
  })
  it('counts an already-listed email as joined', async () => {
    const subscribe = vi.fn().mockResolvedValue({ ok: false, already: true })
    expect(await joinProWaitlist('a@b.co', 'en', { subscribe, storage: null })).toBe('reserved')
  })
  it('fails honestly on error, throw, disabled or no email', async () => {
    for (const impl of [
      vi.fn().mockResolvedValue({ ok: false, error: 'x' }),
      vi.fn().mockResolvedValue({ ok: false, disabled: true }),
      vi.fn().mockRejectedValue(new Error('net')),
    ]) {
      const storage = mem()
      expect(await joinProWaitlist('a@b.co', 'en', { subscribe: impl, storage })).toBe('failed')
      expect(isProReserved(storage)).toBe(false)
    }
    const subscribe = vi.fn()
    expect(await joinProWaitlist(null, 'en', { subscribe })).toBe('failed')
    expect(subscribe).not.toHaveBeenCalled()
    expect(trackWaitlistJoined).not.toHaveBeenCalled()
  })
})

describe('handleBillingOffCheckout', () => {
  const t = (k: string) => k
  it('toasts the confirmation on success', async () => {
    const toast = vi.fn()
    const join = vi.fn().mockResolvedValue('reserved')
    expect(await handleBillingOffCheckout('a@b.co', 'fr', { toast, t, join })).toBe('reserved')
    expect(join).toHaveBeenCalledTimes(1)
    expect(join).toHaveBeenCalledWith('a@b.co', 'fr')
    expect(toast).toHaveBeenCalledWith('billing.waitlistJoined', 'success')
  })
  it('toasts an error (never the saved message) on failure', async () => {
    const toast = vi.fn()
    const join = vi.fn().mockResolvedValue('failed')
    await handleBillingOffCheckout('a@b.co', 'en', { toast, t, join })
    expect(toast).toHaveBeenCalledWith('billing.waitlistFailed', 'error')
    expect(toast).not.toHaveBeenCalledWith('billing.waitlistJoined', expect.anything())
  })
  it('does nothing without a signed-in email', async () => {
    const toast = vi.fn(); const join = vi.fn()
    expect(await handleBillingOffCheckout(null, 'en', { toast, t, join })).toBe('skipped')
    expect(join).not.toHaveBeenCalled(); expect(toast).not.toHaveBeenCalled()
  })
})

describe('blogLeadSource', () => {
  it('stays within the Worker source charset and length', () => {
    const s = blogLeadSource('steel_takeoff', 'engineer', 'a-very-long-slug/with spaces'.repeat(5))
    expect(s.startsWith('blog_lead:steel_takeoff:engineer:')).toBe(true)
    expect(s.length).toBeLessThanOrEqual(80)
    expect(s).toMatch(/^[\w:.-]+$/)
  })
})
