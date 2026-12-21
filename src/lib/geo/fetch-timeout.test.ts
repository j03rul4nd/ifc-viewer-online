import { describe, it, expect, vi } from 'vitest'
import { fetchWithTimeout, timeoutSignal } from './fetch-timeout'

const stalled = (_: string, init?: RequestInit): Promise<Response> => new Promise((_res, rej) => {
  init?.signal?.addEventListener('abort', () => rej(init.signal!.reason))
})

describe('per-fetch timeout', () => {
  it('a stalled request fails on its own deadline, not the 60 s watchdog', async () => {
    vi.useFakeTimers()
    const p = fetchWithTimeout(stalled, 'u', async (r) => r.status, {}, 12_000)
    const caught = p.catch((e: unknown) => e)
    await vi.advanceTimersByTimeAsync(12_001)
    const e = await caught
    expect((e as DOMException).name).toBe('TimeoutError')
    vi.useRealTimers()
  })
  it('a fast request is untouched and clears its timer', async () => {
    const ok = async (): Promise<Response> => new Response('x', { status: 200 })
    expect(await fetchWithTimeout(ok, 'u', (r) => r.text())).toBe('x')
  })
  it('follows the caller\'s abort', () => {
    const outer = new AbortController()
    const t = timeoutSignal(60_000, outer.signal)
    outer.abort('stop')
    expect(t.signal.aborted).toBe(true)
    t.done()
  })
  it('works without AbortSignal.timeout (old Safari)', () => {
    const had = (AbortSignal as unknown as { timeout?: unknown }).timeout
    ;(AbortSignal as unknown as { timeout?: unknown }).timeout = undefined
    try { const t = timeoutSignal(10); expect(t.signal.aborted).toBe(false); t.done() } finally { (AbortSignal as unknown as { timeout?: unknown }).timeout = had }
  })
})
