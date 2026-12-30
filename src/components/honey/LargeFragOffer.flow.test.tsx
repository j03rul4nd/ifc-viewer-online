// The conversion block as a person meets it: every row of the table, paying in
// another tab and coming back with the same file, progress and cancel.
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const track = vi.hoisted(() => vi.fn())
const net = vi.hoisted(() => ({ quota: null as unknown, plan: 'free', send: vi.fn(), job: null as unknown }))
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (k: string, o?: Record<string, unknown>) => (o && 'price' in o ? `${k} ${o.price} ${o.perMonth} ${o.max} ${o.free}` : k), i18n: { language: 'en' } }) }))
vi.mock('../../lib/honey/events', async (orig) => ({ ...(await orig<object>()), trackHoney: (...a: unknown[]) => track(...a) }))
const notices = vi.hoisted(() => vi.fn())
vi.mock('../../lib/analytics', async (orig) => ({ ...(await orig<object>()), trackPaidNotice: notices }))
vi.mock('../../lib/honey/jobs-client', async (orig) => ({ ...(await orig<object>()), getJob: async () => ({ ok: true, value: net.job }), getQuota: async () => (net.quota ? { ok: true, value: net.quota } : { ok: false, reason: 'network', action: 'retry' }) }))
vi.mock('../../lib/cloud/account-client', () => ({ getEntitlement: async () => ({ ok: true, value: { plan: net.plan, planStatus: 'active', graceUntil: null, orgId: null, orgRole: null } }) }))
vi.mock('../../lib/honey/large-frag', async (orig) => ({ ...(await orig<object>()), sendLargeFrag: net.send }))
vi.mock('../pricing/NotifyMeForm', () => ({ default: ({ label }: { label: string }) => <form>{label}</form> }))
vi.mock('../account/ProReserve', () => ({ ProReserveBlock: () => null }))

import LargeFragOffer from './LargeFragOffer'
import { LARGE_POLL_MS } from '../../lib/honey/large-frag'
import { closeNotice, noticeTurn } from '../../lib/honey/offer-gate'
import { useCloudAccountStore } from '../../stores/cloudAccountStore'

const MB = 1_048_576
const viewer = { route: 'viewer', embedded: false, embedParam: false, clientMode: false, tourPlaying: false, studioOpen: false, quiet: false }
const quota = (plan: string, maxMb: number | null) => ({
  plan, trial: { until: null, active: false, used: 0, limit: 3, days: 14 },
  taste: { compare: { used: 0, limit: 1, remaining: 1 }, fix: { used: 0, limit: 1, remaining: 1 }, frag: { used: 0, limit: 1, remaining: 1 } },
  ...(maxMb ? { maxBytes: { frag: maxMb * MB } } : {}), retentionDays: 7, killed: { all: false, compare: false, fix: false, frag: false },
})
const session = (signedIn: boolean) => useCloudAccountStore.setState(signedIn
  ? { status: 'signed-in', userId: 'u1', email: 'a@b.co', getToken: async () => 'tok', findSession: null }
  : { status: 'anonymous', userId: null, email: null, getToken: null, findSession: null })

let root: Root, host: HTMLElement
const flush = () => act(async () => { for (let i = 0; i < 5; i++) await Promise.resolve() })
async function show(mb: number): Promise<File> {
  const file = new File(['x'], 'tower.ifc')
  Object.defineProperty(file, 'size', { value: mb * MB })
  act(() => root.render(<LargeFragOffer file={file} source="failure" />))
  await flush()
  return file
}
const state = () => host.querySelector('[data-testid="large-frag-offer"]')!.getAttribute('data-state')
const button = (text: string) => [...host.querySelectorAll('button')].find((b) => b.textContent === text)
const click = (el: Element) => act(async () => { el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })) })
const shownEvents = () => track.mock.calls.filter(([e]) => e === 'large_file_offer_shown').map(([, p]) => p)

beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  sessionStorage.clear(); localStorage.clear(); notices.mockReset(); track.mockReset(); net.send.mockReset(); net.plan = 'free'; net.quota = null
  host = document.body.appendChild(document.createElement('div'))
  root = createRoot(host)
})
afterEach(() => { act(() => root.unmount()); host.remove(); vi.unstubAllEnvs(); vi.useRealTimers() })

describe('what each person is offered', () => {
  const rows: [number, 'nobody' | 'free' | 'pro', 'new' | 'old', string, string][] = [
    [100, 'nobody', 'new', 'idle', 'idle'], [100, 'free', 'old', 'idle', 'idle'], [100, 'pro', 'new', 'idle', 'idle'],
    [300, 'nobody', 'new', 'soon', 'buy'], [300, 'free', 'new', 'soon', 'buy'], [300, 'free', 'old', 'soon', 'not_yet'],
    [300, 'pro', 'new', 'idle', 'idle'], [300, 'pro', 'old', 'not_yet', 'not_yet'],
    [700, 'nobody', 'new', 'too_big', 'too_big'], [700, 'free', 'new', 'too_big', 'too_big'], [700, 'pro', 'new', 'too_big', 'too_big'],
  ]
  it.each(rows.flatMap(([mb, who, server, off, on]) => [[mb, who, server, false, off], [mb, who, server, true, on]] as const))(
    '%i MB, %s, %s server, billing %s: %s', async (mb, who, server, billing, expected) => {
      vi.stubEnv('VITE_BILLING_ENABLED', billing ? 'true' : '')
      session(who !== 'nobody')
      if (who === 'pro') net.plan = 'pro'
      net.quota = quota(who === 'pro' ? 'pro' : 'free', server === 'old' ? null : who === 'pro' ? 600 : 150)
      await show(mb)
      expect(state()).toBe(expected)
      const sells = host.querySelector('a[href^="/billing/buy"]') !== null
      expect(sells).toBe(expected === 'buy')
      // Sold where it cannot be bought, or for a size it does not cover: never.
      if (!billing || mb > 600) expect(sells).toBe(false)
      expect(shownEvents()).toEqual([{ band: mb === 100 ? '<=150' : mb === 300 ? '150-600' : '>600', plan: who === 'nobody' ? 'anonymous' : who, billing }])
    })

  it('the offer states the price, the 20 a month and the limit, and opens payment in a new tab', async () => {
    vi.stubEnv('VITE_BILLING_ENABLED', 'true'); session(false)
    await show(300)
    expect(host.textContent).toContain('large.buy €29 20 600 150')
    const a = host.querySelector<HTMLAnchorElement>('[data-testid="large-buy"]')!
    expect([a.getAttribute('href'), a.target]).toEqual(['/billing/buy?plan=pro&interval=month&go=1&lang=en&from=large_file', '_blank'])
  })

  it('it shows whatever was closed before, is the notice of the session, and says who saw it and clicked', async () => {
    vi.stubEnv('VITE_BILLING_ENABLED', 'true'); session(false)
    closeNotice()
    await show(300)
    await click(host.querySelector('[data-testid="large-buy"]')!)
    const seen = { moment: 'large_file', billing: true, plan: 'anonymous' }
    expect(notices.mock.calls).toEqual([['shown', seen], ['clicked', seen]])
    localStorage.clear()
    expect(noticeTurn('score_low', { surface: viewer, free: true, billing: true })).toBeNull()
  })

  it('a free conversion is not a paid notice', async () => {
    session(true); net.quota = quota('free', 150)
    await show(100)
    expect(notices).not.toHaveBeenCalled()
  })

  it('a paying customer reads the limit of the plan at any size', async () => {
    session(true); net.quota = quota('pro', 600)
    await show(100)
    expect(host.textContent).toContain('large.offerPro')
  })

  it('while the plan is unknown it sells nothing', async () => {
    vi.stubEnv('VITE_BILLING_ENABLED', 'true')
    useCloudAccountStore.setState({ status: 'loading', userId: null, getToken: null })
    await show(300)
    expect(state()).toBe('checking')
    expect(shownEvents()).toEqual([])
  })
})

describe('a conversion that was stopped', () => {
  it.each([
    ['timeout', true, 'large.tooHeavy large.counted'], ['oom', false, 'large.tooHeavy'], ['convert_error', false, 'large.failed'],
  ])('%s, counted %s: %s', async (errorKind, counted, text) => {
    vi.useFakeTimers()
    session(true); net.quota = quota('free', 150)
    net.send.mockResolvedValue({ ok: true, jobId: 'j1', status: 'queued', shareId: null })
    net.job = { status: 'failed', shareId: null, errorKind, counted }
    await show(100)
    await click(button('large.convert')!)
    await flush()
    await act(async () => { await vi.advanceTimersByTimeAsync(LARGE_POLL_MS) })
    expect(host.querySelector('[role=alert]')?.textContent).toBe(text)
  })
})

describe('paying and coming back', () => {
  const comeBack = () => act(async () => { window.dispatchEvent(new Event('focus')); for (let i = 0; i < 5; i++) await Promise.resolve() })
  beforeEach(() => vi.stubEnv('VITE_BILLING_ENABLED', 'true'))

  it('signed in: the plan is asked again and the same file can be converted', async () => {
    session(true); net.quota = quota('free', 150)
    const file = await show(300)
    await click(host.querySelector('[data-testid="large-buy"]')!)
    expect(state()).toBe('buy') // the notice stays while paying
    net.plan = 'pro' // paid; the jobs server still has the free limit
    await comeBack()
    expect(state()).toBe('idle')
    expect(host.textContent).toContain('large.unlocked')
    expect(net.send).not.toHaveBeenCalled() // offered, not done without asking
    net.send.mockResolvedValue({ ok: false, reason: 'upgrade', action: 'waitlist', maxBytes: 150 * MB })
    await click(button('large.convert')!)
    await flush()
    expect(net.send.mock.calls[0]![0]).toBe(file)
    expect(host.querySelector('[data-testid="large-syncing"]')).not.toBeNull()
    expect(host.textContent).not.toContain('convertResult.upgrade')
  })

  it('a payment that takes a moment is found without another click', async () => {
    vi.useFakeTimers()
    session(true); net.quota = quota('free', 150)
    await show(300)
    await click(host.querySelector('[data-testid="large-buy"]')!)
    await comeBack()
    expect(state()).toBe('buy')
    net.plan = 'pro'
    await act(async () => { await vi.advanceTimersByTimeAsync(3_000) })
    expect(state()).toBe('idle')
  })

  it('"I have paid" with no payment yet says so', async () => {
    session(true); net.quota = quota('free', 150)
    await show(300)
    await click(host.querySelector('[data-testid="large-buy"]')!)
    await click(button('large.buyCheck')!)
    await flush()
    expect(host.textContent).toContain('large.buyPending')
  })

  it('paid without an account: looks for the session of the other tab, then goes on', async () => {
    session(false)
    const findSession = vi.fn(async () => { net.plan = 'pro'; net.quota = quota('pro', 600); session(true) })
    useCloudAccountStore.setState({ findSession })
    await show(300)
    await click(host.querySelector('[data-testid="large-buy"]')!)
    expect(host.textContent).toContain('large.buySignIn')
    await comeBack(); await flush()
    expect(findSession).toHaveBeenCalled()
    expect(state()).toBe('idle')
    expect(host.textContent).toContain('large.unlocked')
  })
})

describe('nothing left', () => {
  const spent = () => { const q = quota('free', 150); q.taste.frag = { used: 1, limit: 1, remaining: 0 }; return q }
  const refuse = (more: object) => net.send.mockResolvedValue({ ok: false, ...more })

  it('billing on, free conversion spent: sells Pro at once, and after paying the same file goes on', async () => {
    vi.stubEnv('VITE_BILLING_ENABLED', 'true')
    session(true); net.quota = spent()
    const file = await show(100)
    expect(state()).toBe('buy')
    expect(host.textContent).toContain('large.buyMore €29 20 600 150')
    await click(host.querySelector('[data-testid="large-buy"]')!)
    net.plan = 'pro'
    await act(async () => { window.dispatchEvent(new Event('focus')) }); await flush()
    expect(state()).toBe('idle')
    expect(host.textContent).toContain('large.unlocked')
    refuse({ reason: 'network', action: 'retry' })
    await click(button('large.convert')!)
    expect(net.send.mock.calls[0]![0]).toBe(file)
  })

  it('billing on, learnt from the refusal: Pro, not the waiting list; no notice left behind after paying', async () => {
    vi.stubEnv('VITE_BILLING_ENABLED', 'true')
    session(true); net.quota = quota('free', 150)
    await show(100)
    expect(state()).toBe('idle')
    refuse({ reason: 'upgrade', action: 'waitlist' })
    await click(button('large.convert')!); await flush()
    expect(state()).toBe('buy')
    expect(host.textContent).not.toContain('convertResult.upgrade')
    await click(host.querySelector('[data-testid="large-buy"]')!)
    expect(state()).toBe('buy')
    net.plan = 'pro'
    await click(button('large.buyCheck')!); await flush()
    expect(state()).toBe('idle')
    expect(host.querySelector('[data-testid="large-syncing"]')).toBeNull()
  })

  it('billing off: the waiting list, as before', async () => {
    session(true); net.quota = spent()
    await show(100)
    refuse({ reason: 'upgrade', action: 'waitlist' })
    await click(button('large.convert')!); await flush()
    expect(state()).toBe('idle')
    expect(host.textContent).toContain('convertResult.upgrade')
    expect(host.querySelector('[data-testid="large-buy"]')).toBeNull()
  })

  it.each([[false, 'convertResult.monthlyCap'], [true, 'convertResult.monthlyCapCompany']] as const)(
    'the month is used up (company: %s): only the date, no convert button, no count from before', async (company, key) => {
      session(true); net.quota = quota('pro', 600)
      await show(300)
      refuse({ reason: 'monthly_cap', action: 'none', limit: 20, resetsAt: Date.now() + 86_400_000, ...(company ? { company } : {}) })
      await click(button('large.convert')!); await flush()
      expect(state()).toBe('month_used')
      expect(host.textContent).toBe(key)
      expect(host.querySelector('button')).toBeNull()
    })

  it('the quota already says the month is used up: the same, without trying', async () => {
    session(true)
    net.quota = { ...quota('pro', 600), monthly: { frag: { used: 20, limit: 20, remaining: 0, resetsAt: Date.now() + 86_400_000 } } }
    await show(100)
    expect(state()).toBe('month_used')
  })
})

it('over the limit: before the load it may still open here; after a failed load that is not said', async () => {
  session(true); net.quota = quota('free', 150)
  await show(700)
  expect(host.textContent).toContain('large.tooBig €29')
  const file = new File(['x'], 'tower.ifc'); Object.defineProperty(file, 'size', { value: 700 * MB })
  act(() => root.render(<LargeFragOffer file={file} source="precheck" />)); await flush()
  expect(host.textContent).toContain('large.tooBigPrecheck')
})

describe('uploading', () => {
  it('shows the percent and a drop, and cancel goes back to the offer', async () => {
    session(true); net.quota = quota('free', 150)
    let hooks!: { signal: AbortSignal; onPercent: (p: number) => void; onRetry: () => void }
    net.send.mockImplementation((_f, _o, _l, h) => {
      hooks = h
      return new Promise((r) => h.signal.addEventListener('abort', () => r({ ok: false, reason: 'canceled', action: 'none' })))
    })
    await show(100)
    await click(button('large.convert')!)
    act(() => hooks.onPercent(37))
    expect(host.querySelector('[role="progressbar"]')!.getAttribute('aria-valuenow')).toBe('37')
    expect(host.textContent).toContain('37 %')
    act(() => hooks.onRetry())
    expect(host.textContent).toContain('large.retrying')
    act(() => hooks.onPercent(1))
    expect(host.textContent).not.toContain('large.retrying')
    await click(button('large.cancel')!)
    await flush()
    expect(state()).toBe('idle')
    expect(host.querySelector('[role="alert"]')).toBeNull()
  })
})
