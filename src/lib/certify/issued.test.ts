import { beforeEach, describe, expect, it, vi } from 'vitest'
import { addByLink, forgetIssued, hashFrom, loadIssued, recheck, recordIssued, signedDocument } from './issued'
import { computeCertHash, type CertifyPayloadV1 } from './canonical'
import type { CertifyResponse } from '../cloud/api-client'

const payload = (o: Partial<CertifyPayloadV1> = {}): CertifyPayloadV1 => ({ schema_version: 1, file_hash_sha256: 'a'.repeat(64), validator_version: '1+r1', ruleset_version: 'x', rules_result: [], health_score: 91, ids_spec_hash: null, validated_at: '2026-12-10T10:00:00Z', org_id: null, ...o })
const response = async (p = payload()): Promise<CertifyResponse> => { const h = await computeCertHash(p); return { payload: p, signature: 's', key_id: 'k', cert_hash: h, verify_url: `https://x.eu/verify/${h}`, deduplicated: false } }
const server = (p: CertifyPayloadV1, status = 'valid') => vi.fn(async () => ({ ok: true as const, value: { match: 'cert' as const, certificates: [{ payload: p, signature: 's', key_id: 'k', status, created_at: '' }] } }))
const fails = (code: 'network' | 'not_found') => vi.fn(async () => ({ ok: false as const, error: { code } }))

beforeEach(() => { localStorage.clear(); vi.restoreAllMocks() })

describe('issued certificates', () => {
  it('keeps each one once, newest first', async () => {
    const a = await response(), b = await response(payload({ health_score: 50, validated_at: '2026-12-12T10:00:00Z' }))
    recordIssued(a, 'a.ifc'); recordIssued(b, 'b.ifc'); recordIssued(a, 'a.ifc')
    expect(loadIssued().map((c) => c.file)).toEqual(['b.ifc', 'a.ifc'])
    forgetIssued(b.cert_hash)
    expect(loadIssued().map((c) => c.file)).toEqual(['a.ifc'])
  })
  it('reads the code from a link, and nothing from other text', () => {
    const h = 'b'.repeat(64)
    expect([hashFrom(`https://x.eu/verify/${h}/`), hashFrom(` ${h.toUpperCase()} `), hashFrom('hello'), hashFrom('c'.repeat(65))]).toEqual([h, h, null, null])
  })
  it('adds one by link without losing the name it already had', async () => {
    const r = await response(); recordIssued(r, 'a.ifc')
    expect(await addByLink(r.verify_url, 'https://x.eu', server(r.payload))).toBe('ok')
    expect(loadIssued()).toMatchObject([{ file: 'a.ifc', score: 91 }])
  })
  it('does not take a file’s code for a certificate’s', async () => {
    expect(await addByLink('a'.repeat(64), 'https://x.eu', server(payload()))).toBe('missing')
    expect(loadIssued()).toEqual([])
  })
  it('updates the status, and keeps the last one when there is no answer', async () => {
    const r = await response(); recordIssued(r, 'a.ifc')
    expect(await recheck(server(r.payload, 'revoked'))).toEqual({ checked: 1, offline: 0 })
    expect(loadIssued()[0].status).toBe('revoked')
    expect(await recheck(fails('network'))).toEqual({ checked: 0, offline: 1 })
    expect(loadIssued()[0].status).toBe('revoked')
    await recheck(fails('not_found'))
    expect(loadIssued()[0].status).toBe('missing')
  })
  it('gives the signed document, or nothing', async () => {
    const r = await response()
    expect(JSON.parse((await signedDocument(r.cert_hash, server(r.payload)))!)).toEqual({ payload: r.payload, signature: 's', key_id: 'k' })
    expect(await signedDocument(r.cert_hash, fails('network'))).toBeNull()
  })
  it('leaves out stored entries it cannot trust', async () => {
    const r = await response(); recordIssued(r, 'a.ifc')
    const v = JSON.parse(localStorage.getItem('ifc:issued-certificates:v1')!)
    v.certs.push({ ...v.certs[0], hash: 'd'.repeat(64), url: 'javascript:alert(1)' }, null, { hash: 1 })
    localStorage.setItem('ifc:issued-certificates:v1', JSON.stringify(v))
    expect(loadIssued().map((c) => c.file)).toEqual(['a.ifc'])
  })
})
