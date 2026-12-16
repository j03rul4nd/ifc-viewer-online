// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { getTurnstileToken, resetTurnstileForTests, TURNSTILE_SCRIPT } from './turnstile'

beforeEach(() => { resetTurnstileForTests(); document.head.innerHTML = ''; document.body.innerHTML = '' })

describe('getTurnstileToken', () => {
  it('uses an already loaded API, returns the token and cleans up', async () => {
    const api = {
      render: vi.fn((_el: HTMLElement, o: Record<string, unknown>) => { setTimeout(() => (o.callback as (t: string) => void)('tok')); return 'w1' }),
      execute: vi.fn(), remove: vi.fn(),
    }
    const token = await getTurnstileToken({ doc: document, win: { turnstile: api }, siteKey: 'k' })
    expect(token).toBe('tok')
    expect(api.render.mock.calls[0][1]).toMatchObject({ sitekey: 'k', execution: 'execute' })
    expect(api.execute).toHaveBeenCalledWith('w1')
    expect(api.remove).toHaveBeenCalledWith('w1')
    expect(document.querySelector('[data-turnstile]')).toBeNull()
  })
  it('injects the script only when called, and returns null if it fails to load', async () => {
    expect(document.querySelector('script')).toBeNull()
    const p = getTurnstileToken({ doc: document, win: {} })
    const s = document.querySelector('script') as HTMLScriptElement
    expect(s.src).toBe(TURNSTILE_SCRIPT)
    s.onerror?.(new Event('error'))
    expect(await p).toBeNull()
  })
  it('returns null on widget error or timeout', async () => {
    const errApi = { render: vi.fn((_e: HTMLElement, o: Record<string, unknown>) => { (o['error-callback'] as () => void)(); return 'w' }), execute: vi.fn(), remove: vi.fn() }
    expect(await getTurnstileToken({ doc: document, win: { turnstile: errApi } })).toBeNull()
    const silent = { render: vi.fn(() => 'w'), execute: vi.fn(), remove: vi.fn() }
    expect(await getTurnstileToken({ doc: document, win: { turnstile: silent }, timeoutMs: 10 })).toBeNull()
  })
})

it("skips Turnstile on cross-origin isolated pages without loading the script", async () => {
  const token = await getTurnstileToken({ win: { crossOriginIsolated: true } as never })
  expect(token).toBeNull()
  expect(document.head.querySelector(`script[src="${TURNSTILE_SCRIPT}"]`)).toBeNull()
})
