import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  billingReturnUrl, describePortalReturn, failureStatus, isBillingReturnPath, legacyBillingReturn,
  parseReturnParams, readPortalSnapshot, snapshotOf, waitForPaidPlan, PORTAL_SNAPSHOT_TTL_MS,
  waitForCredits, reportCreditsOf, apiChecksOf, isApiPlan, isProjectPlan,
} from './billing-return'
import { isStripeCheckoutUrl, openPortal, resetCheckoutLock, startCheckout } from './billing-actions'
import type { CreditBalances, EntitlementResponse, SubscriptionSummary } from '../cloud/account-client'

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
    expect(p).toEqual({ status: 'success', sessionId: 'cs_test_a1B2', org: 'org_abc', from: 'checkout', kind: null, guest: false })
    const bad = parseReturnParams('?status=success&session_id=%3Cx%3E&org=%3Cscript%3E&from=evil')
    expect(bad).toMatchObject({ sessionId: null, org: null, from: null })
  })

  it('a guest purchase, and the mailed link that has no status', () => {
    expect(parseReturnParams('?status=success&guest=1&session_id=cs_live_a1')).toMatchObject({ status: 'success', guest: true, sessionId: 'cs_live_a1' })
    expect(parseReturnParams('?guest=1&claim=x')).toMatchObject({ status: 'success', guest: true })
    expect(parseReturnParams('?status=canceled&kind=pro&guest=1').status).toBe('canceled')
    expect(parseReturnParams('?status=nope&guest=1').status).toBe('error')
  })

  it('reads what was bought (kind) and ignores anything else', () => {
    for (const k of ['pro', 'project', 'report', 'api'] as const) {
      expect(parseReturnParams(`?status=success&kind=${k}`).kind).toBe(k)
    }
    expect(parseReturnParams('?status=success&kind=enterprise').kind).toBeNull()
    expect(parseReturnParams('?status=canceled&kind=%3Cx%3E').kind).toBeNull()
    expect(billingReturnUrl('error', { from: 'checkout', kind: 'report' })).toBe('/billing/return?status=error&from=checkout&kind=report')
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

  it('Project: waits on the company\'s own plan while the person stays free', async () => {
    const c = clock()
    const answers = [
      ent({ orgId: 'org_x', org: { id: 'org_x', plan: 'free', status: 'active', seats: 5 } }),
      ent({ orgId: 'org_x', org: { id: 'org_y', plan: 'reception', status: 'active', seats: 5 } }), // another company
      ent({ orgId: 'org_x', org: { id: 'org_x', plan: 'reception', status: 'active', seats: 10 } }),
    ]
    const getEntitlement = vi.fn(async () => ({ ok: true as const, value: answers.shift()! }))
    const out = await waitForPaidPlan({ getToken: async () => 'tok', getEntitlement, ...c }, { org: 'org_x', project: true })
    expect(out).toMatchObject({ kind: 'active', entitlement: { plan: 'free', org: { id: 'org_x', plan: 'reception' } } })
    expect(getEntitlement).toHaveBeenCalledTimes(3)
    // The person's own Pro never counts as the company's Project; an older Worker without `org` times out.
    const pro = vi.fn(async () => ({ ok: true as const, value: ent({ plan: 'pro' }) }))
    expect((await waitForPaidPlan({ getToken: async () => 'tok', getEntitlement: pro, ...clock() }, { project: true })).kind).toBe('timeout')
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

  const PRO = { plan: 'pro', interval: 'month' } as const
  const ok = (url: string, founderApplied?: boolean) => async () => ({ ok: true as const, value: { url, founderApplied } })
  const fail = (code: string, retryAfterSeconds?: number) => async () => ({ ok: false as const, error: { code: code as 'internal', retryAfterSeconds } })

  beforeEach(() => resetCheckoutLock())

  it('checkout: redirects to Stripe on success and says whether the founder offer is on', async () => {
    const n1 = nav()
    expect(await startCheckout('tok', PRO, { nav: n1, create: ok('https://checkout.stripe.com/c/pay/x', true) })).toEqual({ kind: 'redirected', founderApplied: true })
    expect(n1.redirect).toHaveBeenCalledWith('https://checkout.stripe.com/c/pay/x')
    expect(n1.toReturn).not.toHaveBeenCalled()
  })

  it('checkout: never follows a url that is not Stripe (or this site)', async () => {
    const n = nav()
    expect(await startCheckout('tok', PRO, { nav: n, create: ok('https://evil.example/pay') })).toEqual({ kind: 'error' })
    expect(n.redirect).not.toHaveBeenCalled()
    expect(n.toReturn).toHaveBeenCalledWith('error', { from: 'checkout', kind: 'pro' })
    resetCheckoutLock()
    expect(await startCheckout('tok', PRO, { nav: n, create: ok('javascript:alert(1)') })).toEqual({ kind: 'error' })
  })

  it('checkout: 503 opens disabled, network and 500 open error, both with what was being bought', async () => {
    const n2 = nav()
    expect(await startCheckout('tok', { plan: 'report', pack: 'pack5' }, { nav: n2, create: fail('service_disabled') })).toEqual({ kind: 'disabled' })
    expect(n2.toReturn).toHaveBeenCalledWith('disabled', { from: 'checkout', kind: 'report' })
    const n3 = nav()
    expect(await startCheckout('tok', PRO, { nav: n3, create: fail('network') })).toEqual({ kind: 'error' })
    expect(n3.toReturn).toHaveBeenCalledWith('error', { from: 'checkout', kind: 'pro' })
    const n4 = nav()
    expect(await startCheckout('tok', PRO, { nav: n4, create: async () => { throw new Error('boom') } })).toEqual({ kind: 'error' })
    expect(n4.toReturn).toHaveBeenCalledWith('error', { from: 'checkout', kind: 'pro' })
    expect(n3.redirect).not.toHaveBeenCalled()
  })

  it('checkout: 409, 429, company and owner answers stay on the page', async () => {
    for (const code of ['conflict', 'company_required', 'orgs_unavailable', 'forbidden'] as const) {
      const n = nav()
      expect(await startCheckout('tok', { plan: 'project', interval: 'year', projects: 2 }, { nav: n, create: fail(code) })).toEqual({ kind: code })
      expect(n.toReturn).not.toHaveBeenCalled()
      expect(n.redirect).not.toHaveBeenCalled()
    }
    const n = nav()
    expect(await startCheckout('tok', PRO, { nav: n, create: fail('rate_limited', 30) })).toEqual({ kind: 'rate_limited', retryAfterSeconds: 30 })
    expect(await startCheckout('tok', PRO, { nav: n, create: fail('rate_limited') })).toEqual({ kind: 'rate_limited', retryAfterSeconds: null })
    expect(n.toReturn).not.toHaveBeenCalled()
  })

  it('checkout: a second click while the first is on its way opens no second session', async () => {
    let release: (v: { ok: true; value: { url: string } }) => void = () => {}
    const create = vi.fn(() => new Promise<{ ok: true; value: { url: string } }>((r) => { release = r }))
    const n = nav()
    const first = startCheckout('tok', PRO, { nav: n, create })
    expect(await startCheckout('tok', PRO, { nav: n, create })).toEqual({ kind: 'busy' })
    release({ ok: true, value: { url: 'https://checkout.stripe.com/x' } })
    expect(await first).toMatchObject({ kind: 'redirected' })
    // Still held while the page leaves for Stripe.
    expect(await startCheckout('tok', PRO, { nav: n, create })).toEqual({ kind: 'busy' })
    expect(create).toHaveBeenCalledTimes(1)
    expect(n.redirect).toHaveBeenCalledTimes(1)
  })

  it('checkout: the lock is released after a failure, so the buyer can try again', async () => {
    const n = nav()
    await startCheckout('tok', PRO, { nav: n, create: fail('conflict') })
    expect(await startCheckout('tok', PRO, { nav: n, create: ok('https://checkout.stripe.com/y') })).toMatchObject({ kind: 'redirected' })
  })

  it('only Stripe hosts and this site count as a checkout url', () => {
    expect(isStripeCheckoutUrl('https://checkout.stripe.com/c/pay/cs_test_1')).toBe(true)
    expect(isStripeCheckoutUrl('https://billing.stripe.com/p/session/x')).toBe(true)
    expect(isStripeCheckoutUrl('http://checkout.stripe.com/x')).toBe(false)
    expect(isStripeCheckoutUrl('https://stripe.com.evil.example/x')).toBe(false)
    expect(isStripeCheckoutUrl('https://evilstripe.com/x')).toBe(false)
  })

  it('no other stripe.com host, and this site only in development', () => {
    for (const host of ['dashboard', 'connect', 'buy', 'files', 'evil.checkout']) {
      expect(isStripeCheckoutUrl(`https://${host}.stripe.com/x`), host).toBe(false)
    }
    expect(isStripeCheckoutUrl('http://billing.stripe.com/p/x')).toBe(false)
    const here = `${location.origin}/billing/return?status=success`
    expect(isStripeCheckoutUrl(here, true)).toBe(true)
    expect(isStripeCheckoutUrl(here, false)).toBe(false)
    expect(isStripeCheckoutUrl('https://checkout.stripe.com/c/pay/x', false)).toBe(true)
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

    const n3 = nav()
    await openPortal('tok', {
      nav: n3, storage: null,
      create: async () => ({ ok: true, value: { url: 'https://evil.example/portal' } }),
      subscription: async () => ({ ok: true, value: { subscription: null } }),
    })
    expect(n3.redirect).not.toHaveBeenCalled()
    expect(n3.toReturn).toHaveBeenCalledWith('error', { from: 'portal' })
  })
})

describe('success for reports and the API', () => {
  const clock = () => { let t = 0; return { now: () => t, sleep: async (ms: number) => { t += ms } } }

  it('waits for the report credits the webhook adds', async () => {
    const c = clock()
    const answers: CreditBalances[] = [{ balances: {} }, { balances: { report: 0 } }, { balances: { report: 5 } }]
    const getCredits = vi.fn(async () => ({ ok: true as const, value: answers.shift() ?? { balances: { report: 5 } } }))
    const out = await waitForCredits({ getToken: async () => 'tok', getCredits, ...c }, reportCreditsOf)
    expect(out).toEqual({ kind: 'active', amount: 5 })
    expect(getCredits).toHaveBeenCalledTimes(3)
  })

  it('gives up honestly after 30 s, and stops when signed out', async () => {
    const c = clock()
    const out = await waitForCredits({ getToken: async () => 'tok', getCredits: async () => ({ ok: false as const, error: { code: 'network' as const } }), ...c }, reportCreditsOf)
    expect(out).toEqual({ kind: 'timeout' })
    expect(await waitForCredits({ getToken: async () => null, getCredits: vi.fn(), ...clock() }, reportCreditsOf)).toEqual({ kind: 'signed_out' })
  })

  it('reads report and API balances defensively', () => {
    expect(reportCreditsOf({ balances: { report: 5 } })).toBe(5)
    expect(reportCreditsOf({ balances: { reports: 1 } })).toBe(1)
    expect(reportCreditsOf({ balances: { report: -2 } })).toBe(0)
    expect(reportCreditsOf(null)).toBe(0)
    expect(apiChecksOf({ balances: { api: 1000 } })).toBe(1000)
    expect(apiChecksOf({ balances: { api: Number.NaN } })).toBe(0)
  })

  it('a Pro customer buying Project or the API waits for that plan, not the one they had', async () => {
    const c = clock()
    const seq = [ent({ plan: 'pro' }), ent({ plan: 'pro' }), ent({ plan: 'reception', orgId: 'org_1' })]
    const getEntitlement = vi.fn(async () => ({ ok: true as const, value: seq.shift() ?? ent({ plan: 'reception' }) }))
    const out = await waitForPaidPlan({ getToken: async () => 'tok', getEntitlement, ...c }, { accept: isProjectPlan })
    expect(out).toMatchObject({ kind: 'active', entitlement: { plan: 'reception' } })
    expect(getEntitlement).toHaveBeenCalledTimes(3)
    expect(isApiPlan(ent({ plan: 'developer' }))).toBe(true)
    expect(isApiPlan(ent({ plan: 'pro' }))).toBe(false)
  })
})
