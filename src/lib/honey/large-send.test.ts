// Sending a big file: what the jobs server sees when the token ages, the
// connection drops or the user stops it.
import { beforeEach, describe, expect, it, vi } from 'vitest'

const track = vi.fn()
vi.mock('./events', () => ({ trackHoney: (...a: unknown[]) => track(...a) }))

import { sendLargeFrag, type LargeSendHooks } from './large-frag'
import type { PutFn } from './upload'

const BASE = 'https://jobs.test'
const PUT_URL = 'https://r2/in/j1?X-Amz-Expires=7200'
const file = new File(['ifcdata'], 'Secret Tower.ifc')
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

/** The jobs server: `completes` are the answers to POST /complete, in order. */
function server(completes: (() => Response)[] = [() => json({ status: 'queued' })], create = (): Response => json({ jobId: 'j1', uploads: [{ role: 'ifc_in', url: PUT_URL }] }, 201)) {
  const calls: { method: string; path: string; token: string }[] = []
  const fetchImpl = vi.fn(async (url: string, init: RequestInit) => {
    const path = url.replace(BASE, '')
    calls.push({ method: init.method!, path, token: (init.headers as Record<string, string>).Authorization })
    if (path === '/v1/jobs') return create()
    if (path.endsWith('/complete')) return (completes.length > 1 ? completes.shift()! : completes[0])()
    return json({ ok: true })
  })
  return { calls, fetchImpl: fetchImpl as unknown as typeof fetch }
}
const sent: PutFn = async (_u, _d, o) => { o.onProgress?.(0.5); o.onProgress?.(1); return 200 }
const wait = async (): Promise<void> => {}

function send(s: ReturnType<typeof server>, put: PutFn, hooks: LargeSendHooks = {}, getToken?: () => Promise<string | null>) {
  let n = 0
  return sendLargeFrag(file, { baseUrl: BASE, getToken: getToken ?? (async () => `t${++n}`), fetchImpl: s.fetchImpl, upload: { put, wait } }, 'en', hooks)
}
const uploadFailures = () => track.mock.calls.filter(([e]) => e === 'large_file_upload_failed').map(([, p]) => p)
const completed = (s: ReturnType<typeof server>) => s.calls.filter((c) => c.path.endsWith('/complete'))

beforeEach(() => track.mockReset())

describe('sendLargeFrag', () => {
  it('asks for a new token to complete, and reports whole percents', async () => {
    const s = server(), percents: number[] = []
    expect(await send(s, sent, { onPercent: (p) => percents.push(p) })).toMatchObject({ ok: true, jobId: 'j1', status: 'queued' })
    expect(s.calls.map((c) => c.token)).toEqual(['Bearer t1', 'Bearer t2'])
    expect(percents).toEqual([50, 100])
    expect(uploadFailures()).toEqual([])
  })
  it('a token refused at the end is asked for again; the upload is not lost', async () => {
    const s = server([() => json({ error: 'unauthorized' }, 401), () => json({ status: 'queued' })])
    expect(await send(s, sent)).toMatchObject({ ok: true })
    expect(completed(s).map((c) => c.token)).toEqual(['Bearer t2', 'Bearer t3'])
  })
  it('complete whose answer was lost: the second call finds the job queued', async () => {
    const s = server([() => { throw new TypeError('drop') }, () => json({ error: 'bad_state', status: 'queued' }, 409)])
    expect(await send(s, sent)).toMatchObject({ ok: true, status: 'queued' })
  })
  it('a dropped upload tries again on the same URL', async () => {
    const s = server(), urls: string[] = [], onRetry = vi.fn()
    const put: PutFn = async (u, d, o) => { urls.push(u); return urls.length === 1 ? 0 : sent(u, d, o) }
    expect(await send(s, put, { onRetry })).toMatchObject({ ok: true })
    expect(urls).toEqual([PUT_URL, PUT_URL])
    expect(onRetry).toHaveBeenCalledTimes(1)
    expect(s.calls.filter((c) => c.path === '/v1/jobs')).toHaveLength(1)
  })
  it('an upload that fails for good gives the allowance back and says how far it got', async () => {
    const s = server([() => json({ error: 'upload_mismatch', role: 'ifc_in' }, 400)])
    const put: PutFn = async (_u, _d, o) => { o.onProgress?.(0.421); return 403 }
    expect(await send(s, put)).toMatchObject({ ok: false, reason: 'upload_failed', action: 'retry' })
    expect(completed(s)).toHaveLength(1)
    expect(uploadFailures()).toEqual([{ reason: 'upload_failed', percent: 42 }])
  })
  it('the file arrived but the last answer was lost: it goes on', async () => {
    expect(await send(server(), async () => 403)).toMatchObject({ ok: true, jobId: 'j1' })
  })
  it('cancel stops the upload and gives the allowance back', async () => {
    const s = server([() => json({ error: 'upload_mismatch', role: 'ifc_in' }, 400)]), ctl = new AbortController()
    const put: PutFn = async (_u, _d, o) => { o.onProgress?.(0.1); ctl.abort(); return 'canceled' }
    expect(await send(s, put, { signal: ctl.signal })).toMatchObject({ ok: false, reason: 'canceled', action: 'none' })
    expect(completed(s)).toHaveLength(1)
    expect(s.calls.some((c) => c.method === 'DELETE')).toBe(false)
    expect(uploadFailures()).toEqual([{ reason: 'canceled', percent: 10 }])
  })
  it('cancel when the file was already there: the job is deleted', async () => {
    const s = server(), ctl = new AbortController()
    const put: PutFn = async () => { ctl.abort(); return 'canceled' }
    expect(await send(s, put, { signal: ctl.signal })).toMatchObject({ reason: 'canceled' })
    expect(s.calls[s.calls.length - 1]).toMatchObject({ method: 'DELETE', path: '/v1/jobs/j1' })
  })
  it('refusals arrive before anything is uploaded, with their details', async () => {
    const put = vi.fn(sent)
    const cap = server([], () => json({ reason: 'monthly_cap', limit: 20, resetsAt: 1_800_000_000_000 }, 429))
    expect(await send(cap, put)).toEqual({ ok: false, reason: 'monthly_cap', action: 'none', limit: 20, resetsAt: 1_800_000_000_000 })
    const size = server([], () => json({ reason: 'upgrade', maxBytes: 157_286_400 }, 402))
    expect(await send(size, put)).toMatchObject({ reason: 'upgrade', maxBytes: 157_286_400 })
    expect(put).not.toHaveBeenCalled()
    expect(uploadFailures()).toEqual([])
  })
  it('the page asks before closing only while it sends', async () => {
    const asks = (): boolean => { const e = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented }
    let during = false
    await send(server(), async () => { during = asks(); return 200 })
    expect(during).toBe(true)
    expect(asks()).toBe(false)
  })
  it('the events carry neither the file name nor its exact size', async () => {
    await send(server([() => json({ error: 'upload_mismatch' }, 400)]), async () => 403)
    expect(JSON.stringify(uploadFailures())).not.toMatch(/Secret|bytes|size/)
  })
})
