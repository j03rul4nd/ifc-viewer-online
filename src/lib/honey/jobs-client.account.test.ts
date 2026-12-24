import { describe, it, expect, vi } from 'vitest'

vi.mock('./events', () => ({ trackHoney: () => {} }))

import { getQuota, listJobs, revokeJob, sendsLeft, jobResultKey, type JobQuota } from './jobs-client'

const BASE = 'https://jobs.test'
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
const tok = async () => 'tok'
const init = (f: ReturnType<typeof vi.fn>, i = 0) => (f.mock.calls[i] as unknown[])[1] as RequestInit
const url = (f: ReturnType<typeof vi.fn>, i = 0) => (f.mock.calls[i] as unknown[])[0]

const quotaBody = {
  plan: 'free', trial: { until: null, active: false, used: 0, limit: 3, days: 14 },
  taste: { compare: { used: 0, limit: 1, remaining: 1 }, fix: { used: 1, limit: 1, remaining: 0 }, frag: { used: 0, limit: 1, remaining: 1 } },
  retentionDays: 7, killed: { all: false, compare: false, fix: false, frag: false },
}

describe('jobs-client account calls (T-412)', () => {
  it('getQuota sends the bearer and parses the server shape', async () => {
    const f = vi.fn(async () => json(quotaBody))
    const r = await getQuota({ baseUrl: BASE, getToken: tok, fetchImpl: f as never })
    expect(url(f)).toBe(`${BASE}/v1/quota`)
    expect(init(f).headers).toEqual({ Authorization: 'Bearer tok' })
    expect(r).toEqual({ ok: true, value: quotaBody })
  })

  it('getQuota reads the limits of the newer server, and works without them', async () => {
    const month = { used: 3, limit: 20, remaining: 17, resetsAt: 1_800_000_000_000 }
    const r = await getQuota({ baseUrl: BASE, getToken: tok, fetchImpl: (async () => json({ ...quotaBody, plan: 'pro', maxBytes: { frag: 629_145_600 }, monthly: { frag: month } })) as never })
    if (!r.ok) throw new Error('expected ok')
    expect(r.value).toMatchObject({ maxBytes: { frag: 629_145_600 }, monthly: { frag: month } })
    expect(sendsLeft(r.value, 'large_frag')).toEqual({ left: 17, limit: 20 })
    expect(sendsLeft(r.value, 'honey_compare')).toBeNull()
    const old = await getQuota({ baseUrl: BASE, getToken: tok, fetchImpl: (async () => json(quotaBody)) as never })
    expect(old.ok && old.value.maxBytes).toBeUndefined()
  })

  it('getQuota without a token asks to sign in, without calling the server', async () => {
    const f = vi.fn()
    expect(await getQuota({ baseUrl: BASE, getToken: async () => null, fetchImpl: f as never })).toEqual({ ok: false, reason: 'sign_in', action: 'sign_in' })
    expect(f).not.toHaveBeenCalled()
  })

  it('disabled when no base URL', async () => {
    expect(await listJobs({ baseUrl: null, getToken: tok })).toEqual({ ok: false, reason: 'disabled', action: 'none' })
  })

  it('listJobs maps rows and builds share URLs', async () => {
    const f = vi.fn(async () => json({ jobs: [
      { id: 'j1', kind: 'honey_compare', status: 'done', tier: 'free', createdAt: 10, expiresAt: 20, shareId: 's1', opens: 3, errorKind: null, files: [{ role: 'pdf', name: 'r.pdf', bytes: 5 }] },
      { id: 'j2', kind: 'honey_fix_report', status: 'revoked', tier: 'free', createdAt: 5, expiresAt: null, shareId: null, opens: null, errorKind: null, files: [] },
    ] }))
    const r = await listJobs({ baseUrl: BASE, getToken: tok, fetchImpl: f as never })
    expect(url(f)).toBe(`${BASE}/v1/jobs`)
    if (!r.ok) throw new Error('expected ok')
    expect(r.value[0]).toMatchObject({ id: 'j1', shareUrl: `${BASE}/s/s1`, opens: 3, expiresAt: 20, files: [{ role: 'pdf', name: 'r.pdf', bytes: 5 }] })
    expect(r.value[1]).toMatchObject({ id: 'j2', status: 'revoked', shareUrl: null, opens: null })
  })

  it('listJobs maps 401 to sign_in, 5xx and throws to retry', async () => {
    expect(await listJobs({ baseUrl: BASE, getToken: tok, fetchImpl: (async () => json({ error: 'unauthorized' }, 401)) as never })).toMatchObject({ ok: false, reason: 'sign_in' })
    expect(await listJobs({ baseUrl: BASE, getToken: tok, fetchImpl: (async () => json({}, 500)) as never })).toMatchObject({ ok: false, action: 'retry' })
    expect(await listJobs({ baseUrl: BASE, getToken: tok, fetchImpl: (async () => { throw new Error('x') }) as never })).toMatchObject({ ok: false, reason: 'network' })
  })

  it('revokeJob calls DELETE /v1/jobs/:id', async () => {
    const f = vi.fn(async () => json({ ok: true }))
    expect(await revokeJob('a/b', { baseUrl: BASE, getToken: tok, fetchImpl: f as never })).toEqual({ ok: true, value: true })
    expect(url(f)).toBe(`${BASE}/v1/jobs/a%2Fb`)
    expect(init(f).method).toBe('DELETE')
    expect(await revokeJob('x', { baseUrl: BASE, getToken: tok, fetchImpl: (async () => json({ error: 'not_found' }, 404)) as never })).toMatchObject({ ok: false, reason: 'bad_request' })
  })

  it('sendsLeft: free taste per kind, trial counter, killed, paid unlimited', () => {
    const q = quotaBody as unknown as JobQuota
    expect(sendsLeft(q, 'honey_compare')).toEqual({ left: 1, limit: 1 })
    expect(sendsLeft(q, 'honey_fix_report')).toEqual({ left: 0, limit: 1 })
    expect(sendsLeft({ ...q, plan: 'trial', trial: { ...q.trial, active: true, used: 1 } }, 'honey_compare')).toEqual({ left: 2, limit: 3 })
    expect(sendsLeft({ ...q, killed: { ...q.killed, all: true } }, 'honey_compare')).toEqual({ left: 0, limit: 0 })
    expect(sendsLeft({ ...q, plan: 'pro' }, 'honey_compare')).toBeNull()
  })

  it('jobResultKey covers every outcome', () => {
    expect(jobResultKey({ ok: true, jobId: 'j', shareId: null, shareUrl: null, expiresAt: null, status: 'done' })).toBe('result.sent')
    expect(jobResultKey({ ok: false, reason: 'upload_mismatch', action: 'retry' })).toBe('result.upload')
    expect(jobResultKey({ ok: false, reason: 'bad_request', action: 'none' })).toBe('result.failed')
  })
})
