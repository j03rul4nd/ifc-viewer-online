import { beforeEach, describe, expect, it, vi } from 'vitest'
import { resetCheckoutLock } from '../billing/billing-actions'
import { BILLING_OFF, COMPANY_REQUIRED, NOT_OPENED, NOT_SOLD_ONLINE, SIGN_IN_REQUIRED, liveCheckoutProvider, workspaceCheckoutProvider, type LiveCheckoutDeps } from './checkout-provider'
import { quote, type CheckoutItem } from './checkout'

const buyer = { country: 'ES', business: false }
const pro: CheckoutItem = { kind: 'plan', plan: 'pro', period: 'yearly' }
const team: CheckoutItem = { kind: 'plan', plan: 'team', period: 'monthly' }
const firm = { country: 'ES', business: true, companyName: ' Estudio Norte ' }
const pack: CheckoutItem = { kind: 'pack', pack: 'pack_5' }

function deps(over: Partial<Record<keyof LiveCheckoutDeps, unknown>> = {}): LiveCheckoutDeps & { redirect: ReturnType<typeof vi.fn>; createCheckout: ReturnType<typeof vi.fn> } {
  return {
    getToken: async () => 'tok',
    createCheckout: vi.fn(async () => ({ ok: true as const, value: { url: 'https://checkout.stripe.com/x' } })),
    lang: () => 'en',
    redirect: vi.fn(),
    ...over,
  } as never
}

beforeEach(() => resetCheckoutLock())

describe('workspaceCheckoutProvider — billing switch', () => {
  it('billing OFF (flag unset): preview stub, never calls the API', async () => {
    const d = deps()
    for (const env of [{}, { VITE_BILLING_ENABLED: '' }, { VITE_BILLING_ENABLED: 'false' }, { VITE_BILLING_ENABLED: 'yes' }]) {
      const p = workspaceCheckoutProvider('paid', d, env)
      const out = await p.start(pro, buyer, quote(pro, buyer))
      expect(out).toEqual({ status: 'paid', reference: 'PREVIEW-0001' })
    }
    expect(d.createCheckout).not.toHaveBeenCalled()
    expect(d.redirect).not.toHaveBeenCalled()
  }, 10_000)

  it('billing ON: asks the API for a session and redirects to it', async () => {
    const d = deps()
    const p = workspaceCheckoutProvider('paid', d, { VITE_BILLING_ENABLED: 'true' })
    void p.start(pro, buyer, quote(pro, buyer))
    await vi.waitFor(() => expect(d.redirect).toHaveBeenCalledWith('https://checkout.stripe.com/x'))
    expect(d.createCheckout).toHaveBeenCalledWith('tok', { plan: 'pro', interval: 'year' })
  })
})

describe('liveCheckoutProvider', () => {
  const answers = (founderApplied?: boolean) => deps({ createCheckout: vi.fn(async () => ({ ok: true as const, value: { url: 'https://checkout.stripe.com/x', founderApplied } })) })
  it.each([false, undefined])('discount announced and not applied (%s): nothing opens', async (applied) => {
    const d = answers(applied)
    expect(await liveCheckoutProvider(d).start(pro, buyer, quote(pro, buyer, 30))).toEqual({ status: 'offer_ended' })
    expect(d.redirect).not.toHaveBeenCalled()
  })
  it.each([[30, true], [0, false], [0, true]])('announced %s %%, applied %s: opens at once', async (pct, applied) => {
    const d = answers(applied)
    void liveCheckoutProvider(d).start(pro, buyer, quote(pro, buyer, pct))
    await vi.waitFor(() => expect(d.redirect).toHaveBeenCalledTimes(1))
    expect(d.createCheckout).toHaveBeenCalledTimes(1)
  })
  it('an address that is not of Stripe is never opened', async () => {
    const d = deps({ createCheckout: vi.fn(async () => ({ ok: true as const, value: { url: 'https://example.com/pay' } })) })
    expect(await liveCheckoutProvider(d).start(pro, buyer, quote(pro, buyer))).toEqual({ status: 'failed', reason: NOT_OPENED })
    expect(d.redirect).not.toHaveBeenCalled()
  })
  it('Project goes out with the company, at one price for all its projects', async () => {
    const d = deps()
    void liveCheckoutProvider(d).start(team, firm, quote(team, firm))
    await vi.waitFor(() => expect(d.redirect).toHaveBeenCalled())
    expect(d.createCheckout).toHaveBeenCalledWith('tok', { plan: 'project', interval: 'month', company: 'Estudio Norte' })
    expect(quote(team, firm).totalEur).toBe(149)
  })
  it('an answer the buyer can act on keeps its code', async () => {
    const d = deps({ createCheckout: vi.fn(async () => ({ ok: false as const, error: { code: 'company_required', message: 'a company name is needed' } })) })
    expect(await liveCheckoutProvider(d).start(team, buyer, quote(team, buyer))).toEqual({ status: 'failed', reason: COMPANY_REQUIRED })
  })
  it('credit packs are not sold online', async () => {
    const d = deps()
    expect(await liveCheckoutProvider(d).start(pack, buyer, quote(pack, buyer))).toEqual({ status: 'failed', reason: NOT_SOLD_ONLINE })
    expect(d.createCheckout).not.toHaveBeenCalled()
  })
  it('needs a session', async () => {
    const d = deps({ getToken: async () => null })
    expect(await liveCheckoutProvider(d).start(pro, buyer, quote(pro, buyer))).toEqual({ status: 'failed', reason: SIGN_IN_REQUIRED })
  })
  it('server billing off → billing_off, no redirect', async () => {
    const d = deps({ createCheckout: vi.fn(async () => ({ ok: false as const, error: { code: 'service_disabled' } })) })
    expect(await liveCheckoutProvider(d).start(pro, buyer, quote(pro, buyer))).toEqual({ status: 'failed', reason: BILLING_OFF })
    expect(d.redirect).not.toHaveBeenCalled()
  })
})
