import { describe, it, expect, vi } from 'vitest'
import { normalizeCode, mapRedeemError, redeemEbookCode, startEbookCheckout } from './ebook-redeem'

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

describe('ebook redeem', () => {
  it('normalises codes', () => {
    expect(normalizeCode('  ifcx-ab12 cd ')).toBe('IFCX-AB12CD')
  })

  it('maps API errors', () => {
    expect(mapRedeemError(400, 'code_malformed')).toBe('malformed')
    expect(mapRedeemError(400, 'invalid_payload')).toBe('malformed')
    expect(mapRedeemError(400, 'code_invalid_signature')).toBe('invalid')
    expect(mapRedeemError(400, 'code_expired')).toBe('expired')
    expect(mapRedeemError(429, undefined)).toBe('rate_limited')
    expect(mapRedeemError(404, 'not_found')).toBe('unavailable')
    expect(mapRedeemError(500, undefined)).toBe('unavailable')
  })

  it('returns the PDF on success and posts the normalised code', async () => {
    const fetchImpl = vi.fn(async () =>
      new Response(new Uint8Array([37, 80, 68, 70]), { status: 200, headers: { 'content-type': 'application/pdf' } }))
    const r = await redeemEbookCode(' ifcx-1 ', { base: 'https://api.x', fetchImpl: fetchImpl as unknown as typeof fetch })
    expect(r.ok).toBe(true)
    expect(fetchImpl).toHaveBeenCalledWith('https://api.x/ebook/redeem', expect.objectContaining({ body: '{"code":"IFCX-1"}' }))
  })

  it('reports expired, rate-limited, network and empty', async () => {
    const f = (r: Response) => (async () => r) as unknown as typeof fetch
    expect(await redeemEbookCode('X', { base: 'b', fetchImpl: f(json(400, { error: 'code_expired' })) })).toEqual({ ok: false, error: 'expired' })
    expect(await redeemEbookCode('X', { base: 'b', fetchImpl: f(json(429, { error: 'rate_limited' })) })).toEqual({ ok: false, error: 'rate_limited' })
    const boom = (async () => { throw new Error('down') }) as unknown as typeof fetch
    expect(await redeemEbookCode('X', { base: 'b', fetchImpl: boom })).toEqual({ ok: false, error: 'network' })
    expect(await redeemEbookCode('  ', { base: 'b' })).toEqual({ ok: false, error: 'empty' })
    expect(await redeemEbookCode('X', { base: '' })).toEqual({ ok: false, error: 'unavailable' })
  })

  it('checkout accepts only https URLs', async () => {
    const f = (body: unknown) => (async () => json(200, body)) as unknown as typeof fetch
    expect(await startEbookCheckout({ base: 'b', fetchImpl: f({ url: 'https://checkout.stripe.com/x' }) })).toBe('https://checkout.stripe.com/x')
    expect(await startEbookCheckout({ base: 'b', fetchImpl: f({ url: 'javascript:alert(1)' }) })).toBeNull()
  })
})
