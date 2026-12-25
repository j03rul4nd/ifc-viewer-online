// What a connected account reads about its plan: what the server says, or that it could not be read.
import { describe, expect, it, vi } from 'vitest'
import { planOf, readPlan } from './BillingLive'

const plan = { plan: 'reception', planStatus: 'active', graceUntil: null, orgId: 'o', orgRole: 'org:admin' } as const
const sub = { status: 'active', interval: 'month', cancelAtPeriodEnd: false, cancelAt: null, currentPeriodEnd: '2027-02-01T00:00:00Z', priceId: 'p', amount: 14900, currency: 'eur' } as const
const ok = <T,>(value: T) => ({ ok: true as const, value }), no = { ok: false as const, error: { code: 'network' } }
type Api = NonNullable<Parameters<typeof readPlan>[1]>
const api = (o: Partial<Record<keyof Api, unknown>> = {}): Api => ({
  getEntitlement: vi.fn(async () => ok(plan)), getSubscription: vi.fn(async () => ok({ subscription: sub })),
  credits: vi.fn(async () => ok({ plan: 'reception', balances: { cloud: 12, ai: 0, api: 0 }, monthly: { cloud: 0, ai: 0, api: 0 } })), ...o,
} as unknown as Api)

describe('the plan of a connected account', () => {
  it('is the one of the company when it has one, by any of its older names', () => {
    expect(planOf(plan)).toEqual({ name: 'Project', late: false })
    expect(planOf({ ...plan, plan: 'free', org: { id: 'o', plan: 'team', status: 'past_due', seats: 5 } })).toEqual({ name: 'Project', late: true })
    expect(planOf({ ...plan, plan: 'pro', org: { id: 'o', plan: 'free', status: 'active', seats: 1 } })).toEqual({ name: 'Pro', late: false })
    expect(planOf({ ...plan, plan: 'free' })).toBeNull()
    expect(planOf({ ...plan, plan: 'free', org: { id: 'o', plan: 'reception', status: 'canceled', seats: 5 } })).toBeNull()
  })
  it('is what the server says', async () => {
    expect(await readPlan('t', api())).toEqual({ plan, sub, credits: { cloud: 12, ai: 0, api: 0 } })
  })
  it('says nothing when not even the plan could be read', async () => {
    expect(await readPlan('t', api({ getEntitlement: async () => no }))).toBeNull()
  })
  it('a payment that could not be read is unknown, not "no subscription"', async () => {
    expect((await readPlan('t', api({ getSubscription: async () => no })))?.sub).toBe('unknown')
    expect((await readPlan('t', api({ getSubscription: async () => { throw new Error('x') } })))?.sub).toBe('unknown')
    expect((await readPlan('t', api({ getSubscription: async () => ok({ subscription: null }) })))?.sub).toBeNull()
  })
  it('credits that could not be read are left out, never zero', async () => {
    expect((await readPlan('t', api({ credits: async () => no })))?.credits).toBeNull()
  })
})
