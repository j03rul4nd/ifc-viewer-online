// @vitest-environment node
import { describe, it, expect, vi } from 'vitest'
import {
  LARGE_IDLE, fetchSharedFrag, fragDownloadUrl, fragFileName, fragOpenHref, fragParam, isPolling, largeConvertEnabled, largeOfferDecision,
  nextLargeState, pollLarge, shouldPoll, type LargeState,
} from './large-frag'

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
  it('over 150 MB goes to the waitlist', () => {
    expect(largeOfferDecision({ sizeBytes: 150 * MB, source: 'precheck', jobsEnabled: true })).toBe('offer')
    expect(largeOfferDecision({ sizeBytes: 151 * MB, source: 'failure', jobsEnabled: true })).toBe('waitlist')
  })
  it('a paid plan goes as far as its own limit', () => {
    expect(largeOfferDecision({ sizeBytes: 500 * MB, source: 'precheck', jobsEnabled: true, maxMb: 500 })).toBe('offer')
    expect(largeOfferDecision({ sizeBytes: 501 * MB, source: 'precheck', jobsEnabled: true, maxMb: 500 })).toBe('waitlist')
  })
  it('nothing for non-IFC or empty', () => {
    expect(largeOfferDecision({ sizeBytes: 80 * MB, source: 'precheck', jobsEnabled: true, isIfc: false })).toBe('none')
    expect(largeOfferDecision({ sizeBytes: 0, source: 'failure', jobsEnabled: true })).toBe('none')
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
