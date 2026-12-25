import { describe, it, expect, vi, beforeEach } from 'vitest'

const track = vi.fn()
vi.mock('./events', () => ({ trackHoney: (...a: unknown[]) => track(...a) }))

import { cancelUpload, sendJob, type JobFile } from './jobs-client'

const BASE = 'https://jobs.test'
const files: JobFile[] = [
  { role: 'pdf', name: 'r.pdf', type: 'application/pdf', data: new Blob([new Uint8Array(10)]) },
  { role: 'diff_json', name: 'd.json', type: 'application/json', data: new Blob(['{}']) },
]
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
const tok = async () => 'tok'

function happyFetch() {
  return vi.fn(async (url: string, init?: RequestInit) => {
    if (url === `${BASE}/v1/jobs`) return json({ jobId: 'j1', tier: 'free', uploads: [{ role: 'pdf', url: 'https://r2/pdf' }, { role: 'diff_json', url: 'https://r2/diff' }] }, 201)
    if (url.startsWith('https://r2/')) return new Response(null, { status: 200 })
    if (url === `${BASE}/v1/jobs/j1/complete` && init?.method === 'POST') return json({ jobId: 'j1', status: 'done', shareId: 's1', expiresAt: 99 })
    return new Response('x', { status: 404 })
  })
}

beforeEach(() => track.mockReset())

describe('sendJob', () => {
  it('happy path: create → PUT each file with exact bytes → complete', async () => {
    const f = happyFetch()
    const r = await sendJob('honey_compare', files, { locale: 'en' }, { baseUrl: BASE, getToken: tok, fetchImpl: f as never, deliverable: 'revision_report' })
    expect(r).toEqual({ ok: true, jobId: 'j1', shareId: 's1', shareUrl: `${BASE}/s/s1`, expiresAt: 99, status: 'done' })
    const create = JSON.parse(f.mock.calls[0]![1]!.body as string)
    expect(create.kind).toBe('honey_compare')
    expect(create.files).toEqual([
      { role: 'pdf', name: 'r.pdf', type: 'application/pdf', bytes: 10 },
      { role: 'diff_json', name: 'd.json', type: 'application/json', bytes: 2 },
    ])
    expect((f.mock.calls[0]![1]!.headers as Record<string, string>).Authorization).toBe('Bearer tok')
    expect(f.mock.calls[1]![0]).toBe('https://r2/pdf')
    expect(f.mock.calls[1]![1]!.method).toBe('PUT')
    expect((f.mock.calls[1]![1]!.body as Blob).size).toBe(10)
    expect(f.mock.calls[3]![0]).toBe(`${BASE}/v1/jobs/j1/complete`)
    expect(track).toHaveBeenCalledWith('honey_claimed', { deliverable: 'revision_report' })
    expect(track).toHaveBeenCalledWith('honey_delivered', expect.objectContaining({ bytes: 12 }))
  })

  it('disabled without base url, no fetch', async () => {
    const f = vi.fn()
    const r = await sendJob('honey_compare', files, {}, { baseUrl: null, getToken: tok, fetchImpl: f as never })
    expect(r).toMatchObject({ ok: false, reason: 'disabled' })
    expect(f).not.toHaveBeenCalled()
  })

  it('no token → sign_in', async () => {
    const r = await sendJob('honey_compare', files, {}, { baseUrl: BASE, getToken: null, fetchImpl: vi.fn() as never })
    expect(r).toMatchObject({ ok: false, reason: 'sign_in', action: 'sign_in' })
  })

  const cases: [string, number, unknown, string, string][] = [
    ['401', 401, { error: 'unauthorized' }, 'sign_in', 'sign_in'],
    ['paused', 503, { reason: 'paused' }, 'paused', 'waitlist'],
    ['capacity', 503, { reason: 'capacity', message: 'full' }, 'capacity', 'waitlist'],
    ['quota', 402, { reason: 'upgrade' }, 'upgrade', 'waitlist'],
    ['rate', 429, { reason: 'rate' }, 'rate', 'retry'],
    ['bad', 400, { error: 'bad_size' }, 'bad_request', 'none'],
    ['daily cap', 429, { reason: 'daily_cap', limit: 10, resetsAt: 5 }, 'daily_cap', 'none'],
    ['uploads open', 429, { reason: 'uploads_open', limit: 2, resetsAt: 5 }, 'uploads_open', 'none'],
    ['storage full', 409, { reason: 'storage_full', usedBytes: 7, limitBytes: 7, company: true }, 'storage_full', 'none'],
    ['500', 500, 'oops', 'network', 'retry'],
  ]
  it.each(cases)('create error %s', async (_n, status, body, reason, action) => {
    const f = vi.fn(async () => json(body, status))
    const r = await sendJob('honey_compare', files, {}, { baseUrl: BASE, getToken: tok, fetchImpl: f as never, deliverable: 'revision_report' })
    expect(r).toMatchObject({ ok: false, reason, action })
    if (reason === 'capacity') expect(r).toMatchObject({ message: 'full' })
    expect(track).toHaveBeenCalledWith('honey_failed', { error_kind: reason })
  })

  it('PUT failure → upload_failed, and the job is closed', async () => {
    const f = vi.fn(async (url: string) => url.startsWith('https://r2/') ? new Response(null, { status: 403 }) : url.endsWith('/complete') ? json({ error: 'upload_mismatch', role: 'pdf' }, 400) : happyFetch()(url))
    const r = await sendJob('honey_compare', files, {}, { baseUrl: BASE, getToken: tok, fetchImpl: f as never })
    expect(r).toMatchObject({ ok: false, reason: 'upload_failed' })
    expect(f.mock.calls.filter((c) => String(c[0]).endsWith('/complete'))).toHaveLength(1)
  })

  it('connection lost while uploading → network, and the job is closed', async () => {
    const f = vi.fn(async (url: string) => {
      if (url.startsWith('https://r2/')) throw new TypeError('offline')
      return url.endsWith('/complete') ? json({ error: 'upload_mismatch', role: 'pdf' }, 400) : happyFetch()(url)
    })
    const r = await sendJob('honey_compare', files, {}, { baseUrl: BASE, getToken: tok, fetchImpl: f as never })
    expect(r).toMatchObject({ ok: false, reason: 'network' })
    expect(f.mock.calls.filter((c) => String(c[0]).endsWith('/complete'))).toHaveLength(1)
  })

  it('cancelUpload: closes a job without its file, deletes one that has it', async () => {
    const calls: string[] = []
    const server = (completed: boolean) => vi.fn(async (url: string, init?: RequestInit) => {
      calls.push(`${init?.method} ${url.replace(BASE, '')}`)
      return url.endsWith('/complete') && !completed ? json({ error: 'upload_mismatch' }, 400) : json({ ok: true })
    })
    expect((await cancelUpload('j1', { baseUrl: BASE, getToken: tok, fetchImpl: server(false) as never })).ok).toBe(true)
    expect((await cancelUpload('j2', { baseUrl: BASE, getToken: tok, fetchImpl: server(true) as never })).ok).toBe(true)
    expect(calls).toEqual(['POST /v1/jobs/j1/complete', 'POST /v1/jobs/j2/complete', 'DELETE /v1/jobs/j2'])
  })

  it('complete mismatch → upload_mismatch', async () => {
    const h = happyFetch()
    const f = vi.fn(async (url: string, init?: RequestInit) => url.endsWith('/complete') ? json({ error: 'upload_mismatch', role: 'pdf' }, 400) : h(url, init))
    const r = await sendJob('honey_compare', files, {}, { baseUrl: BASE, getToken: tok, fetchImpl: f as never })
    expect(r).toMatchObject({ ok: false, reason: 'upload_mismatch' })
  })

  it('fetch throws → network, never throws', async () => {
    const f = vi.fn(async () => { throw new TypeError('offline') })
    const r = await sendJob('honey_compare', files, {}, { baseUrl: BASE, getToken: tok, fetchImpl: f as never })
    expect(r).toMatchObject({ ok: false, reason: 'network' })
  })
})
