import { describe, it, expect, vi } from 'vitest'
import { verifyTurnstile, tokenFromRequest, SITEVERIFY_URL } from './turnstile'

const ok = (success: boolean) => vi.fn(async () => new Response(JSON.stringify({ success }), { status: 200 }))

describe('verifyTurnstile', () => {
  it('passes without a secret (dev)', async () => {
    const f = ok(false)
    expect(await verifyTurnstile(undefined, undefined, null, f)).toBe(true)
    expect(f).not.toHaveBeenCalled()
  })
  it('rejects a missing token without calling Cloudflare', async () => {
    const f = ok(true)
    expect(await verifyTurnstile('s', undefined, '1.2.3.4', f)).toBe(false)
    expect(await verifyTurnstile('s', '', '1.2.3.4', f)).toBe(false)
    expect(f).not.toHaveBeenCalled()
  })
  it('posts secret, token and remoteip to siteverify', async () => {
    const f = ok(true)
    expect(await verifyTurnstile('s', 'tok', '1.2.3.4', f)).toBe(true)
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe(SITEVERIFY_URL)
    const body = init.body as URLSearchParams
    expect(body.get('secret')).toBe('s')
    expect(body.get('response')).toBe('tok')
    expect(body.get('remoteip')).toBe('1.2.3.4')
  })
  it('rejects a failed check, HTTP error or network error', async () => {
    expect(await verifyTurnstile('s', 'tok', null, ok(false))).toBe(false)
    expect(await verifyTurnstile('s', 'tok', null, vi.fn(async () => new Response('x', { status: 500 })))).toBe(false)
    expect(await verifyTurnstile('s', 'tok', null, vi.fn(async () => { throw new Error('net') }))).toBe(false)
  })
})

describe('tokenFromRequest', () => {
  it('reads the token and leaves the body readable', async () => {
    const r = new Request('https://x/subscribe', { method: 'POST', body: JSON.stringify({ email: 'a@b.c', turnstileToken: 't' }) })
    expect(await tokenFromRequest(r)).toBe('t')
    expect((await r.json()).email).toBe('a@b.c')
  })
  it('returns undefined for a non-JSON body', async () => {
    expect(await tokenFromRequest(new Request('https://x', { method: 'POST', body: 'nope' }))).toBeUndefined()
  })
})
