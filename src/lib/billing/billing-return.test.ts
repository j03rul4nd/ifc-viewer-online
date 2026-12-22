import { describe, expect, it, vi } from 'vitest'
import {
  billingReturnUrl, describePortalReturn, failureStatus, isBillingReturnPath, legacyBillingReturn,
  parseReturnParams, readPortalSnapshot, snapshotOf, waitForPaidPlan, PORTAL_SNAPSHOT_TTL_MS,
} from './billing-return'
import { openPortal, startCheckout } from './billing-actions'
import type { EntitlementResponse, SubscriptionSummary } from '../cloud/account-client'

const ent = (over: Partial<EntitlementResponse> = {}): EntitlementResponse => ({
  plan: 'free', planStatus: 'active', graceUntil: null, orgId: null, orgRole: null, ...over,
})
const sub = (over: Partial<SubscriptionSummary> = {}): SubscriptionSummary => ({
  status: 'active', interval: 'month', cancelAtPeriodEnd: false, cancelAt: null,
  currentPeriodEnd: '2027-01-22T00:00:00.000Z', priceId: 'price_m', amount: 1900, currency: 'eur', ...over,
})

describe('return params', () => {
  it('reads the five statuses and maps the unknown to error, never success', () => {
    for (const s of ['success', 'canceled', 'portal', 'error', 'disabled'] as const) {
      expect(parseReturnParams(`?status=${s}`).status).toBe(s)
    }
    expect(parseReturnParams('?status=cancel').status).toBe('canceled')
    expect(parseReturnParams('?status=paid').status).toBe('error')
    expect(parseReturnParams('').status).toBe('error')
  })

  it('keeps only well-formed session ids, orgs and origins', () => {
    const p = parseReturnParams('?status=success&session_id=cs_test_a1B2&org=org_abc&from=checkout')
    expect(p).toEqual({ status: 'success', sessionId: 'cs_test_a1B2', org: 'org_abc', from: 'checkout' })
    const bad = parseReturnParams('?status=success&session_id=%3Cx%3E&org=%3Cscript%3E&from=evil')
    expect(bad).toMatchObject({ sessionId: null, org: null, from: null })
  })

  it('recognises the path and builds the url', () => {
    expect(isBillingReturnPath('/billing/return')).toBe(true)
    expect(isBillingReturnPath('/billing/return/')).toBe(true)
    expect(isBillingReturnPath('/billing')).toBe(false)
    expect(billingReturnUrl('error', { from: 'portal' })).toBe('/billing/return?status=error&from=portal')
  })

  it('maps API failures to disabled or error', () => {
    expect(failureStatus('service_disabled')).toBe('disabled')
    expect(failureStatus('cloud_disabled')).toBe('disabled')
    expect(failureStatus('network')).toBe('error')
    expect(failureStatus('internal')).toBe('error')
    expect(failureStatus('not_found')).toBe('error')
  })

  it('forwards the legacy ?billing= returns', () => {
    expect(legacyBillingReturn('?billing=success')).toBe('/billing/return?status=success')
    expect(legacyBillingReturn('?billing=success&org=org_1')).toBe('/billing/return?status=success&org=org_1')
    expect(legacyBillingReturn('?billing=cancel')).toBe('/billing/return?status=canceled')
    expect(legacyBillingReturn('?billing=portal_return')).toBe('/billing/return?status=portal')
    expect(legacyBillingReturn('?billing=nope')).toBeNull()
    expect(legacyBillingReturn('?model=x')).toBeNull()
  })
})

describe('waitForPaidPlan', () => {
  const clock = () => {
    let t = 0
    return { now: () => t, sleep: async (ms: number) => { t += ms } }
  }

  it('resolves as soon as the webhook has landed', async () => {
    const c = clock()
    const answers = [ent(), ent(), ent({ plan: 'pro' })]
    const getEntitlement = vi.fn(async () => ({ ok: true as const, value: answers.shift() ?? ent({ plan: 'pro' }) }))
    const out = await waitForPaidPlan({ getToken: async () => 'tok', getEntitlement, ...c })
    expect(out.kind).toBe('active')
    expect(getEntitlement).toHaveBeenCalledTimes(3)
  })

  it('times out after 30 s, polling every 2 s', async () => {
    const c = clock()
    const getEntitlement = vi.fn(async () => ({ ok: true as const, value: ent() }))
    const out = await waitForPaidPlan({ getToken: async () => 'tok', getEntitlement, ...c })
    expect(out.kind).toBe('timeout')
    expect(getEntitlement).toHaveBeenCalledTimes(16) // t = 0, 2, …, 30
  })

  it('counts a webhook landing in the final sleep', async () => {
    const c = clock()
    const getEntitlement = vi.fn(async () => ({ ok: true as const, value: c.now() >= 30_000 ? ent({ plan: 'pro' }) : ent() }))
    expect((await waitForPaidPlan({ getToken: async () => 'tok', getEntitlement, ...c })).kind).toBe('active')
  })

  it('waits for the company bought for, not the buyer’s own Pro', async () => {
    const c = clock()
    const answers = [ent({ plan: 'pro' }), ent({ plan: 'org', orgId: 'org_x' })]
    const getEntitlement = vi.fn(async () => ({ ok: true as const, value: answers.shift()! }))
    const out = await waitForPaidPlan({ getToken: async () => 'tok', getEntitlement, ...c }, { org: 'org_x' })
    expect(out).toMatchObject({ kind: 'active', entitlement: { orgId: 'org_x' } })
  })

  it('survives API errors and stops when signed out or cancelled', async () => {
    const c = clock()
    let n = 0
    const getEntitlement = vi.fn(async () => (++n < 3 ? { ok: false as const, error: { code: 'network' as const } } : { ok: true as const, value: ent({ plan: 'pro' }) }))
    expect((await waitForPaidPlan({ getToken: async () => 'tok', getEntitlement, ...c })).kind).toBe('active')
    expect((await waitForPaidPlan({ getToken: async () => null, getEntitlement, ...clock() })).kind).toBe('signed_out')
    expect((await waitForPaidPlan({ getToken: async () => 'tok', getEntitlement, cancelled: () => true, ...clock() })).kind).toBe('cancelled')
  })

  it('never treats a canceled plan as paid', async () => {
    const getEntitlement = vi.fn(async () => ({ ok: true as const, value: ent({ plan: 'pro', planStatus: 'canceled' }) }))
    expect((await waitForPaidPlan({ getToken: async () => 'tok', getEntitlement, ...clock() })).kind).toBe('timeout')
  })
})

describe('portal return', () => {
  const pro = ent({ plan: 'pro' })

  it('reads the snapshot only while fresh', () => {
    const raw = JSON.stringify(snapshotOf(sub({ interval: 'year', cancelAtPeriodEnd: true }), 1000))
    expect(readPortalSnapshot(raw, 2000)).toMatchObject({ interval: 'year', cancelAtPeriodEnd: true })
    expect(readPortalSnapshot(raw, 1000 + PORTAL_SNAPSHOT_TTL_MS + 1)).toBeNull()
    expect(readPortalSnapshot('{not json', 2000)).toBeNull()
    expect(readPortalSnapshot(null)).toBeNull()
  })

  it('names what changed', () => {
    const before = snapshotOf(sub())
    expect(describePortalReturn(before, sub(), pro).kind).toBe('active')
    expect(describePortalReturn(before, sub({ interval: 'year' }), pro)).toMatchObject({ kind: 'changed', interval: 'year' })
    expect(describePortalReturn(before, sub({ cancelAtPeriodEnd: true }), pro)).toMatchObject({ kind: 'cancel_scheduled', date: '2027-01-22T00:00:00.000Z' })
    expect(describePortalReturn(before, sub({ cancelAt: '2027-02-01T00:00:00.000Z' }), pro)).toMatchObject({ kind: 'cancel_scheduled', date: '2027-02-01T00:00:00.000Z' })
    expect(describePortalReturn(snapshotOf(sub({ cancelAtPeriodEnd: true })), sub(), pro).kind).toBe('renewed')
    expect(describePortalReturn(null, sub({ interval: 'year' }), pro).kind).toBe('active')
  })

  it('reports dunning, an ended plan and no subscription', () => {
    expect(describePortalReturn(null, sub({ status: 'past_due' }), ent({ plan: 'pro', planStatus: 'past_due', graceUntil: '2027-01-05T00:00:00.000Z' })))
      .toMatchObject({ kind: 'past_due', date: '2027-01-05T00:00:00.000Z' })
    expect(describePortalReturn(null, sub({ status: 'canceled' }), ent({ planStatus: 'canceled' })).kind).toBe('ended')
    expect(describePortalReturn(null, null, ent()).kind).toBe('none')
  })

  it('never says "nothing changed" when the details could not be read', () => {
    expect(describePortalReturn(null, null, pro, false).kind).toBe('updated')
    expect(describePortalReturn(null, null, ent({ plan: 'pro', planStatus: 'past_due', graceUntil: '2027-01-05T00:00:00.000Z' }), false))
      .toMatchObject({ kind: 'past_due', date: '2027-01-05T00:00:00.000Z' })
    expect(describePortalReturn(null, null, ent({ planStatus: 'canceled' }), false).kind).toBe('ended')
  })
})

describe('billing actions', () => {
  const nav = () => ({ redirect: vi.fn(), toReturn: vi.fn() })

  it('checkout: redirects on success, opens the return page on failure', async () => {
    const n1 = nav()
    await startCheckout('tok', { plan: 'pro', interval: 'month' }, { nav: n1, create: async () => ({ ok: true, value: { url: 'https://checkout.stripe.com/x' } }) })
    expect(n1.redirect).toHaveBeenCalledWith('https://checkout.stripe.com/x')
    const n2 = nav()
    expect(await startCheckout('tok', { plan: 'pro', interval: 'month' }, { nav: n2, create: async () => ({ ok: false, error: { code: 'service_disabled' } }) })).toBe('disabled')
    expect(n2.toReturn).toHaveBeenCalledWith('disabled', { from: 'checkout' })
    const n3 = nav()
    expect(await startCheckout('tok', { plan: 'pro', interval: 'month' }, { nav: n3, create: async () => ({ ok: false, error: { code: 'network' } }) })).toBe('error')
    expect(n3.toReturn).toHaveBeenCalledWith('error', { from: 'checkout' })
    expect(n3.redirect).not.toHaveBeenCalled()
  })

  it('portal: snapshots the plan before leaving, and fails to the return page', async () => {
    const n1 = nav()
    const storage = { setItem: vi.fn() }
    await openPortal('tok', {
      nav: n1, storage,
      create: async () => ({ ok: true, value: { url: 'https://billing.stripe.com/p' } }),
      subscription: async () => ({ ok: true, value: { subscription: sub({ interval: 'year' }) } }),
    })
    expect(n1.redirect).toHaveBeenCalledWith('https://billing.stripe.com/p')
    expect(JSON.parse(storage.setItem.mock.calls[0][1])).toMatchObject({ interval: 'year', cancelAtPeriodEnd: false })

    const n2 = nav()
    await openPortal('tok', {
      nav: n2, storage: null,
      create: async () => ({ ok: false, error: { code: 'internal' } }),
      subscription: async () => { throw new Error('down') },
    })
    expect(n2.toReturn).toHaveBeenCalledWith('error', { from: 'portal' })
  })
})
