// @vitest-environment node
import { describe, it, expect, vi } from 'vitest'
import {
  LARGE_IDLE, fetchSharedFrag, fragDownloadUrl, fragFileName, fragOpenHref, fragParam, isPolling, largeConvertEnabled, largeOfferDecision,
  conversionOffer, monthUsedUp, nextLargeState, paidByEntitlement, pollLarge, shouldPoll, sizeBand, type ConversionOffer, type LargeState,
} from './large-frag'
import type { JobQuota, JobResult } from './jobs-client'
import type { EntitlementResponse } from '../cloud/account-client'

const MB = 1_048_576
const SID = 'AbCdEfGhIjKlMnOpQrStUv' // 22 chars

describe('largeOfferDecision', () => {
  it('keeps the legacy door when VITE_JOBS_URL is unset', () => {
    expect(largeOfferDecision({ sizeBytes: 500 * MB, source: 'failure', jobsEnabled: false })).toBe('legacy')
    expect(largeOfferDecision({ sizeBytes: 80 * MB, source: 'precheck', jobsEnabled: false })).toBe('legacy')
  })
  it('precheck offers from 50 MB, not below', () => {
    expect(largeOfferDecision({ sizeBytes: 49 * MB, source: 'precheck', jobsEnabled: true })).toBe('none')
    expect(largeOfferDecision({ sizeBytes: 50 * MB, source: 'precheck', jobsEnabled: true })).toBe('offer')
  })
  it('an unclear failure offers from 20 MB, not below', () => {
    for (const errorCode of ['parse', 'worker-crash', 'timeout', 'unknown', undefined] as const) {
      expect(largeOfferDecision({ sizeBytes: 19 * MB, source: 'failure', jobsEnabled: true, errorCode })).toBe('none')
      expect(largeOfferDecision({ sizeBytes: 20 * MB, source: 'failure', jobsEnabled: true, errorCode })).toBe('offer')
    }
  })
  it('a device that ran out offers at any size', () => {
    for (const errorCode of ['out-of-memory', 'device-memory', 'gpu'] as const) {
      expect(largeOfferDecision({ sizeBytes: 5 * MB, source: 'failure', jobsEnabled: true, errorCode })).toBe('offer')
    }
  })
  it('a file that is not a readable IFC is never offered, whatever its size', () => {
    for (const errorCode of ['invalid-file', 'read-failed'] as const) {
      for (const mb of [1, 80, 200]) {
        expect(largeOfferDecision({ sizeBytes: mb * MB, source: 'failure', jobsEnabled: true, errorCode })).toBe('none')
      }
    }
  })
  it('every size over the minimum shows the block; what it says is conversionOffer', () => {
    for (const mb of [150, 151, 600, 900]) expect(largeOfferDecision({ sizeBytes: mb * MB, source: 'failure', jobsEnabled: true })).toBe('offer')
  })
  it('nothing for non-IFC or empty', () => {
    expect(largeOfferDecision({ sizeBytes: 80 * MB, source: 'precheck', jobsEnabled: true, isIfc: false })).toBe('none')
    expect(largeOfferDecision({ sizeBytes: 0, source: 'failure', jobsEnabled: true })).toBe('none')
  })
})

describe('conversionOffer', () => {
  const q = (plan: string, maxMb?: number, frag = false): JobQuota => ({
    plan, trial: { until: null, active: false, used: 0, limit: 3, days: 14 },
    taste: { compare: { used: 0, limit: 1, remaining: 1 }, fix: { used: 0, limit: 1, remaining: 1 }, frag: { used: 0, limit: 1, remaining: 1 } },
    ...(maxMb ? { maxBytes: { frag: maxMb * MB } } : {}),
    retentionDays: 7, killed: { all: false, compare: false, fix: false, frag },
  })
  // [size, paid, server] → [billing off, billing on]
  const TABLE: [number, boolean, 'new' | 'old', ConversionOffer, ConversionOffer][] = [
    [100, false, 'new', 'convert', 'convert'],
    [100, false, 'old', 'convert', 'convert'],
    [100, true, 'new', 'convert', 'convert'],
    [100, true, 'old', 'convert', 'convert'],
    [300, false, 'new', 'soon', 'buy'],
    [300, false, 'old', 'soon', 'not_yet'],
    [300, true, 'new', 'convert', 'convert'],
    [300, true, 'old', 'not_yet', 'not_yet'],
    [700, false, 'new', 'too_big', 'too_big'],
    [700, false, 'old', 'too_big', 'too_big'],
    [700, true, 'new', 'too_big', 'too_big'],
    [700, true, 'old', 'too_big', 'too_big'],
  ]
  it.each(TABLE)('%i MB, paid %s, %s server', (mb, paid, server, off, on) => {
    const quota = q(paid ? 'pro' : 'free', server === 'old' ? undefined : paid ? 600 : 150)
    expect(conversionOffer({ sizeBytes: mb * MB, billing: false, paid, quota })).toBe(off)
    expect(conversionOffer({ sizeBytes: mb * MB, billing: true, paid, quota })).toBe(on)
  })
  it('nobody signed in: Pro is offered only when it can be bought', () => {
    expect(conversionOffer({ sizeBytes: 300 * MB, billing: true, paid: false, quota: null })).toBe('buy')
    expect(conversionOffer({ sizeBytes: 300 * MB, billing: false, paid: false, quota: null })).toBe('soon')
  })
  it('just paid, and the jobs server has not noticed: convert, do not sell again', () => {
    expect(conversionOffer({ sizeBytes: 300 * MB, billing: true, paid: true, quota: q('free', 150) })).toBe('convert')
  })
  it('the exact limits belong to the smaller band', () => {
    expect([150 * MB, 150 * MB + 1, 600 * MB, 600 * MB + 1].map(sizeBand)).toEqual(['<=150', '150-600', '150-600', '>600'])
  })
  it('150 MB or less: Pro is sold only when no free conversion is left, on a server that would honour it', () => {
    const at = (quota: JobQuota | null, more: object = {}) => conversionOffer({ sizeBytes: 100 * MB, billing: true, paid: false, quota, ...more })
    const spent = (x: JobQuota): JobQuota => ({ ...x, taste: { ...x.taste, frag: { used: 1, limit: 1, remaining: 0 } } })
    const trial = (x: JobQuota, used: number): JobQuota => ({ ...x, plan: 'trial', trial: { ...x.trial, active: true, used, limit: 3 } })
    expect(at(q('free', 150))).toBe('convert')
    expect(at(spent(q('free', 150)))).toBe('buy')
    expect(at(trial(spent(q('free', 150)), 1))).toBe('convert')
    expect(at(trial(spent(q('free', 150)), 3))).toBe('buy')
    expect(at(trial(q('free', 150), 3)), 'the credit is still there').toBe('convert')
    expect(at(null, { refused: true })).toBe('buy')
    expect(at(spent(q('free', 150)), { billing: false })).toBe('convert')
    expect(at(spent(q('free', 150)), { paid: true })).toBe('convert')
    expect(at(spent(q('free', undefined)))).toBe('convert')
    expect(at(spent(q('free', 150, true)))).toBe('convert')
  })
  it('the used-up month: the refusal goes before the quota, and it ends at the reset date', () => {
    const now = Date.UTC(2026, 11, 7), resetsAt = Date.UTC(2027, 0, 1)
    const left = (remaining: number): JobQuota => ({ ...q('pro', 600), monthly: { frag: { used: 20 - remaining, limit: 20, remaining, resetsAt } } })
    const no: JobResult = { ok: false, reason: 'monthly_cap', action: 'none', limit: 150, resetsAt, company: true }
    expect(monthUsedUp(left(17), null, now)).toBeNull()
    expect(monthUsedUp(left(0), null, now)).toMatchObject({ limit: 20, resetsAt })
    expect(monthUsedUp(left(17), no, now)).toEqual({ limit: 150, resetsAt, company: true })
    expect(monthUsedUp(null, { ok: false, reason: 'monthly_cap', action: 'none' }, now)?.resetsAt).toBe(resetsAt)
    expect(monthUsedUp(left(17), no, resetsAt)).toBeNull()
  })
  it('a larger server limit is taken from the quota', () => {
    expect(conversionOffer({ sizeBytes: 700 * MB, billing: true, paid: true, quota: q('pro', 800) })).toBe('convert')
  })
  it('never sells while conversion is switched off', () => {
    expect(conversionOffer({ sizeBytes: 300 * MB, billing: true, paid: false, quota: q('free', 150, true) })).toBe('not_yet')
  })
})

describe('who has paid: the rule of cf-jobs', () => {
  const now = Date.UTC(2027, 0, 10)
  const e = (p: Partial<EntitlementResponse>): EntitlementResponse => ({ plan: 'free', planStatus: 'active', graceUntil: null, orgId: null, orgRole: null, ...p })
  const CASES = [
    e({}), e({ plan: 'pro' }), e({ plan: 'developer' }), e({ plan: 'enterprise' }), e({ plan: 'pro', planStatus: 'canceled' }),
    e({ plan: 'pro', planStatus: 'past_due', graceUntil: '2027-01-12T00:00:00Z' }), e({ plan: 'pro', planStatus: 'past_due', graceUntil: '2027-01-08T00:00:00Z' }),
    e({ org: { id: 'o', plan: 'reception', status: 'past_due', seats: 5 } }), e({ org: { id: 'o', plan: 'reception', status: 'canceled', seats: 5 } }),
    e({ org: { id: 'o', plan: 'developer', status: 'active', seats: 1 } }),
  ]
  it('answers the same as the server for every case', async () => {
    const { readEntitlement } = (await import(/* @vite-ignore */ '../../../cf-jobs/entitlement.js' as string)) as { readEntitlement: (b: unknown, now: number) => { paid: boolean } }
    const web = CASES.map((c) => paidByEntitlement(c, now))
    expect(web).toEqual(CASES.map((c) => readEntitlement(c, now).paid))
    expect(web).toEqual([false, true, false, true, false, true, false, true, false, false])
  })
})

describe('polling state machine', () => {
  const q: LargeState = { ...LARGE_IDLE, phase: 'queued', jobId: 'j1' }
  it('queued → running → done with share id', () => {
    const r = nextLargeState(q, { status: 'running' })
    expect(r.phase).toBe('running')
    const d = nextLargeState(r, { status: 'done', shareId: SID })
    expect(d).toMatchObject({ phase: 'done', shareId: SID })
    expect(isPolling(d)).toBe(false)
  })
  it('done without share id keeps waiting', () => {
    expect(nextLargeState(q, { status: 'done', shareId: null }).phase).toBe('running')
  })
  it('failed is terminal', () => {
    const f = nextLargeState(q, { status: 'failed', errorKind: 'oom' })
    expect(f).toMatchObject({ phase: 'failed', errorKind: 'oom' })
    expect(nextLargeState(f, { status: 'running' })).toBe(f)
  })
  it('polls only while waiting and visible', () => {
    expect(shouldPoll(q, true)).toBe(true)
    expect(shouldPoll(q, false)).toBe(false)
    expect(shouldPoll(LARGE_IDLE, true)).toBe(false)
  })
  it('pollLarge reads GET /v1/jobs/:id', async () => {
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify({ id: 'j1', status: 'done', shareId: SID }), { status: 200 }))
    const next = await pollLarge(q, { baseUrl: 'https://jobs.x', getToken: async () => 't', fetchImpl: fetchImpl as unknown as typeof fetch })
    expect(fetchImpl).toHaveBeenCalledWith('https://jobs.x/v1/jobs/j1', expect.objectContaining({ method: 'GET' }))
    expect(next).toMatchObject({ phase: 'done', shareId: SID })
  })
  it('pollLarge keeps state on network errors', async () => {
    const fetchImpl = vi.fn(async () => { throw new Error('down') })
    const next = await pollLarge(q, { baseUrl: 'https://jobs.x', getToken: async () => 't', fetchImpl: fetchImpl as unknown as typeof fetch })
    expect(next).toBe(q)
  })
})

describe('frag URL handling', () => {
  it('parses a valid share id only', () => {
    expect(fragParam(`?frag=${SID}`)).toBe(SID)
    expect(fragParam('?frag=short')).toBeNull()
    expect(fragParam('?frag=../../etc/passwd_xxxxxxxx')).toBeNull()
    expect(fragParam('')).toBeNull()
  })
  it('builds download and open URLs', () => {
    expect(fragDownloadUrl(SID, 'https://jobs.x/')).toBe(`https://jobs.x/s/${SID}/frag`)
    expect(fragDownloadUrl(SID, null)).toBeNull()
    expect(fragOpenHref(SID)).toBe(`/?frag=${SID}`)
  })
  it('fetches the frag and its file name', async () => {
    const fetchImpl = vi.fn(async () => new Response(new Uint8Array([1, 2, 3]), { status: 200, headers: { 'Content-Disposition': 'attachment; filename="model.frag"' } }))
    const r = await fetchSharedFrag(SID, { baseUrl: 'https://jobs.x', fetchImpl: fetchImpl as unknown as typeof fetch })
    expect(r.ok && r.buffer.byteLength).toBe(3)
    expect(r.ok && r.fileName).toBe('model.frag')
  })
  it('maps 404 and disabled', async () => {
    const fetchImpl = vi.fn(async () => new Response('x', { status: 404 }))
    expect(await fetchSharedFrag(SID, { baseUrl: 'https://jobs.x', fetchImpl: fetchImpl as unknown as typeof fetch })).toEqual({ ok: false, reason: 'not_found' })
    expect(await fetchSharedFrag(SID, { baseUrl: null })).toEqual({ ok: false, reason: 'disabled' })
  })
})

describe('fragFileName', () => {
  it('reads the UTF-8 name first, then the ASCII one', () => {
    expect(fragFileName("attachment; filename=\"Edificio_N_1.frag\"; filename*=UTF-8''Edificio%20N%C3%BA1.frag")).toBe('Edificio Nú1.frag')
    expect(fragFileName('attachment; filename="Hospital.frag"')).toBe('Hospital.frag')
  })
  it('survives a malformed or missing header', () => {
    expect(fragFileName("attachment; filename=\"a.frag\"; filename*=UTF-8''%E0%A4")).toBe('a.frag')
    expect(fragFileName(null)).toBe('model.frag')
  })
})

describe('largeConvertEnabled (on by default)', () => {
  it('is on with the jobs service configured and no flag', () => {
    expect(largeConvertEnabled({ jobs: true, flag: '' })).toBe(true)
  })
  it('stays off without the jobs service, whatever the flag', () => {
    expect(largeConvertEnabled({ jobs: false, flag: '1' })).toBe(false)
  })
  it('a build can switch it off', () => {
    expect(largeConvertEnabled({ jobs: true, flag: '0' })).toBe(false)
    expect(largeConvertEnabled({ jobs: true, flag: 'false' })).toBe(false)
  })
})
