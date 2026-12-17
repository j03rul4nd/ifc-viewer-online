import { afterEach, describe, expect, it, vi } from 'vitest'
import { trySource, readBody } from './try-source'
import { DEFAULT_MAPPING, type DeviceSource } from './devices'

const src = (patch: Partial<DeviceSource> = {}): DeviceSource => ({ id: 's', name: '', url: 'https://x.test/api', intervalS: 30, mapping: { ...DEFAULT_MAPPING }, enabled: true, ...patch })
const body = { data: { devices: [{ id: 'a', temp: 20 }, { id: 'b', temp: 21 }] } }
afterEach(() => vi.unstubAllGlobals())

describe('try a source once', () => {
  it('reads the shape of the answer, unless the person filled it in', () => {
    expect(readBody(src(), body)).toMatchObject({ guessed: true, mapping: { listPath: 'data.devices', idField: 'id' } })
    expect(readBody(src(), body).readings.map((r) => r.deviceId)).toEqual(['a', 'b'])
    expect(readBody(src({ mapping: { listPath: 'data.devices', idField: 'temp', timeField: '' } }), body)).toMatchObject({ guessed: false })
  })
  it('sends the header being tried and says why it failed', async () => {
    const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify(body)))
    vi.stubGlobal('fetch', fetch)
    expect(await trySource(src(), { 'X-Key': 'k' })).toMatchObject({ ok: true })
    expect(fetch.mock.calls[0][1].headers).toMatchObject({ 'X-Key': 'k' })
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('', { status: 401 })))
    expect(await trySource(src(), {})).toEqual({ ok: false, errorKey: 'error.http' })
    expect(await trySource(src({ url: 'nope' }), {})).toEqual({ ok: false, errorKey: 'error.url' })
  })
  it('listens to a stream, and tells one that never opened', async () => {
    class Ws { onopen?: () => void; onmessage?: (e: { data: string }) => void; onclose?: () => void; onerror?: () => void
      constructor(url: string) { setTimeout(() => { if (url.includes('down')) { this.onclose?.(); return } this.onopen?.(); this.onmessage?.({ data: 'x' }); this.onmessage?.({ data: '{"id":"a","t":1}' }); this.onclose?.() }) }
      close(): void { /* nothing to close */ } }
    vi.stubGlobal('WebSocket', Ws)
    const r = await trySource(src({ url: 'wss://up', mapping: { listPath: '', idField: 'id', timeField: '' } }), {})
    expect(r.ok && r.readings.map((x) => x.deviceId)).toEqual(['a'])
    expect(await trySource(src({ url: 'wss://down' }), {})).toEqual({ ok: false, errorKey: 'error.network' })
  })
})
