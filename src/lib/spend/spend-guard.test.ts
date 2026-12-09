import { describe, it, expect } from 'vitest'
import { clampCap, takeDaily, mailBudgetOk, recordMail, gateWrite, killed, MAIL_DAILY_MAX, MAIL_MONTHLY_MAX, WRITE_DAILY_MAX, isOwnOrigin, originBlocked, nextBenchWrite, BENCH_DAILY_MAX, type CounterKV } from './spend-guard'
import { createEventBudget } from './event-budget'
import { recordLead } from '../leads/lead-mail'
// @ts-expect-error plain JS Worker module
import worker from '../../../cf-worker/worker.js'

function memKV(): CounterKV & { map: Map<string, string> } {
  const map = new Map<string, string>()
  return { map, async get(k) { return map.get(k) ?? null }, async put(k, v) { map.set(k, v) } }
}
const brokenKV: CounterKV = { async get() { throw new Error('quota') }, async put() { throw new Error('quota') } }
const NOW = new Date('2026-12-05T10:00:00Z')

describe('clampCap', () => {
  it('defaults, clamps to max and floors at 0', () => {
    expect(clampCap(undefined, 50, 50)).toBe(50)
    expect(clampCap('9999', 50, 50)).toBe(50)
    expect(clampCap('10', 50, 50)).toBe(10)
    expect(clampCap('-3', 50, 50)).toBe(0)
    expect(clampCap('abc', 7, 50)).toBe(7)
  })
  it('hard maxima stay below the free tiers', () => {
    expect(MAIL_DAILY_MAX).toBeLessThanOrEqual(50)
    expect(MAIL_MONTHLY_MAX).toBeLessThanOrEqual(2500)
    expect(WRITE_DAILY_MAX * 3).toBeLessThan(1000)
  })
})

describe('takeDaily', () => {
  it('allows up to the cap then denies', async () => {
    const kv = memKV()
    for (let i = 0; i < 3; i++) expect(await takeDaily(kv, 'x', 3, NOW)).toBe(true)
    expect(await takeDaily(kv, 'x', 3, NOW)).toBe(false)
    expect(await takeDaily(kv, 'x', 3, new Date('2026-12-06T00:00:01Z'))).toBe(true)
  })
  it('fails closed on missing or broken KV and cap 0', async () => {
    expect(await takeDaily(undefined, 'x', 3, NOW)).toBe(false)
    expect(await takeDaily(brokenKV, 'x', 3, NOW)).toBe(false)
    expect(await takeDaily(memKV(), 'x', 0, NOW)).toBe(false)
  })
})

describe('mail budget', () => {
  it('daily cap clamped to 50 even if env asks more', async () => {
    const kv = memKV()
    await recordMail(kv, 50, NOW)
    expect(await mailBudgetOk(kv, { LEAD_MAIL_DAILY_CAP: '500' }, NOW)).toBe(false)
    expect(await mailBudgetOk(kv, {}, new Date('2026-12-06T10:00:00Z'))).toBe(true)
  })
  it('monthly cap clamped to 2,500', async () => {
    const kv = memKV()
    kv.map.set('spend:mail:2026-12', '2500')
    expect(await mailBudgetOk(kv, { MAIL_MONTHLY_CAP: '100000' }, NOW)).toBe(false)
  })
  it('kill switch and broken KV deny', async () => {
    expect(await mailBudgetOk(memKV(), { KILL_MAIL: 'true' }, NOW)).toBe(false)
    expect(await mailBudgetOk(brokenKV, {}, NOW)).toBe(false)
  })
  it('recordLead stops mailing at the cap', async () => {
    const kv = memKV()
    kv.map.set('spend:mail:2026-12-05', '50')
    const env = { LEADS: kv, LEAD_MAIL_LIVE: 'true', RESEND_API_KEY: 'k', LEAD_MAIL_FROM: 'a@b.c', LEAD_UNSUB_SECRET: 's', LEAD_MAIL_DAILY_CAP: '999' }
    const fetchSpy = async () => new Response('{}', { status: 200 })
    const out = await recordLead(env, { email: 'x@y.z', interest: 'general', source: 's', surface: '', plan: '', locale: 'en', consent: true } as never, { fetch: fetchSpy as never, now: NOW })
    expect(out.skipped).toBe('cap')
  })
})

describe('gateWrite', () => {
  it('kill switch pauses a feature; GET and unsubscribe pass', async () => {
    expect(killed({ KILL_ALL: 'true' }, 'lead')).toBe(true)
    expect(await gateWrite({ KILL_SUBSCRIBE: 'true' }, memKV(), '/subscribe', 'POST', NOW)).toEqual({ ok: false, reason: 'paused' })
    expect(await gateWrite({ KILL_SUBSCRIBE: 'true' }, memKV(), '/subscribe', 'GET', NOW)).toEqual({ ok: true })
    expect(await gateWrite({ KILL_ALL: 'true' }, memKV(), '/unsubscribe', 'POST', NOW)).toEqual({ ok: true })
  })
  it('global daily write cap (clamped to 300) answers busy', async () => {
    const kv = memKV()
    kv.map.set('spend:writes:2026-12-05', '300')
    expect(await gateWrite({ WORKER_WRITE_DAILY_CAP: '5000' }, kv, '/lead', 'POST', NOW)).toEqual({ ok: false, reason: 'busy' })
  })
  it('worker answers a friendly 503 with Retry-After when paused', async () => {
    const res = await worker.fetch(new Request('https://w.example/subscribe', { method: 'POST', headers: { Origin: 'https://www.ifcvieweronline.eu' }, body: '{}' }), { KILL_SUBSCRIBE: 'true', LEADS: memKV() })
    expect(res.status).toBe(503)
    expect(res.headers.get('Retry-After')).toBe('3600')
    const body = await res.json() as { error: string; message: string }
    expect(body.error).toBe('paused')
    expect(body.message).toMatch(/try again/)
  })
})

describe('event budget', () => {
  it('caps per event and per session, and samples', () => {
    const b = createEventBudget({ perEvent: 2, total: 3, sample: { noisy: 0.5 }, random: () => 0.9 })
    expect(b.allow('a')).toBe(true)
    expect(b.allow('a')).toBe(true)
    expect(b.allow('a')).toBe(false)
    expect(b.allow('noisy')).toBe(false)
    expect(b.allow('b')).toBe(true)
    expect(b.allow('c')).toBe(false)
  })
})

describe('bench never takes the shared write budget', () => {
  it('POST /bench passes without consuming spend:writes', async () => {
    const store = new Map<string, string>()
    const kv = { get: async (k: string) => store.get(k) ?? null, put: async (k: string, v: string) => { store.set(k, v) } }
    const { gateWrite } = await import('./spend-guard')
    expect(await gateWrite({}, kv, '/bench', 'POST')).toEqual({ ok: true })
    expect([...store.keys()].some((k) => k.startsWith('spend:writes'))).toBe(false)
  })
})

describe('abuse guard (T-442)', () => {
  it('isOwnOrigin accepts our domain, Pages previews and localhost only', () => {
    for (const o of ['https://www.ifcvieweronline.eu', 'https://ifcvieweronline.eu', 'https://ifc-viewer-online.pages.dev', 'https://abc.ifc-viewer-online.pages.dev', 'http://localhost:5173', 'http://127.0.0.1:8787'])
      expect(isOwnOrigin(o)).toBe(true)
    for (const o of [null, undefined, '', 'null', 'https://evil.com', 'https://ifcvieweronline.eu.evil.com', 'https://evil.pages.dev', 'http://www.ifcvieweronline.eu', 'https://localhost:5173'])
      expect(isOwnOrigin(o)).toBe(false)
  })
  it('originBlocked only gates POSTs to the public write routes, never /unsubscribe', () => {
    for (const p of ['/subscribe', '/bench', '/lead', '/requests', '/booking']) {
      expect(originBlocked(p, 'POST', null)).toBe(true)
      expect(originBlocked(p, 'POST', 'https://www.ifcvieweronline.eu')).toBe(false)
    }
    expect(originBlocked('/unsubscribe', 'POST', null)).toBe(false)
    expect(originBlocked('/bench', 'GET', null)).toBe(false)
  })
  it('nextBenchWrite counts per UTC day and stops at the cap', () => {
    expect(nextBenchWrite(null, NOW)).toEqual({ day: '2026-12-05', writes: 1 })
    expect(nextBenchWrite({ day: '2026-12-05', writes: 59 }, NOW)).toEqual({ day: '2026-12-05', writes: 60 })
    expect(nextBenchWrite({ day: '2026-12-05', writes: BENCH_DAILY_MAX }, NOW)).toBeNull()
    expect(nextBenchWrite({ day: '2026-12-04', writes: 999 }, NOW)).toEqual({ day: '2026-12-05', writes: 1 })
  })
  it('worker: POST without Origin → 403 and no KV touched; honeypot → fake 200', async () => {
    const kv = memKV()
    let touched = 0
    const spy = { async get(k: string) { touched++; return kv.get(k) }, async put(k: string, v: string) { touched++; return kv.put(k, v) } }
    for (const p of ['/bench', '/subscribe', '/lead', '/requests', '/booking']) {
      const res = await worker.fetch(new Request('https://w' + p, { method: 'POST', body: '{"score":80}' }), { LEADS: spy, BENCH: spy })
      expect(res.status).toBe(403)
    }
    expect(touched).toBe(0)
    const hp = await worker.fetch(new Request('https://w/subscribe', { method: 'POST', headers: { Origin: 'http://localhost:5173' }, body: JSON.stringify({ email: 'a@b.co', website: 'spam' }) }), { LEADS: kv })
    expect(await hp.json()).toEqual({ ok: true })
    expect([...kv.map.keys()].filter((k) => !k.startsWith('spend:'))).toEqual([])
  })
  it('worker: bench stops writing once the daily cap is in the object', async () => {
    const kv = memKV()
    const day = new Date().toISOString().slice(0, 10)
    const before = JSON.stringify({ n: 1, sum: 1, sumSq: 1, hist: new Array(10).fill(0), day, writes: BENCH_DAILY_MAX })
    kv.map.set('bench:v1:global', before)
    const rnd = Math.random
    Math.random = () => 0
    try {
      const res = await worker.fetch(new Request('https://w/bench', { method: 'POST', headers: { Origin: 'http://localhost:5173' }, body: '{"score":80}' }), { BENCH: kv })
      expect(await res.json()).toEqual({ ok: true, stored: false })
      expect(kv.map.get('bench:v1:global')).toBe(before)
    } finally { Math.random = rnd }
  })
})
