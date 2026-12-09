import { describe, it, expect, vi } from 'vitest'
import { requestProbe } from './probe-client'

class FakeWorker {
  onmessage: ((e: MessageEvent) => void) | null = null
  onerror: ((e: ErrorEvent) => void) | null = null
  terminate = vi.fn()
  posted: unknown[] = []
  constructor(private reply: (msg: { id: string; kind: string }) => unknown) {}
  postMessage(msg: { id: string; kind: string; buffer: ArrayBuffer }) {
    this.posted.push(msg)
    queueMicrotask(() => this.onmessage?.({ data: this.reply(msg) } as MessageEvent))
  }
}

describe('requestProbe', () => {
  it('resolves with the probe result and terminates the worker', async () => {
    const w = new FakeWorker((m) => ({ type: 'probe-done', id: m.id, kind: m.kind, result: { kind: m.kind } }))
    const buffer = new ArrayBuffer(8)
    const result = await requestProbe({ kind: 'geo', buffer, mode: 'lean', ids: [1, 2] }, () => w as unknown as Worker)
    expect(result).toEqual({ kind: 'geo' })
    expect(w.terminate).toHaveBeenCalled()
    expect(buffer.byteLength).toBe(8) // the model's buffer is copied, not transferred
    expect(w.posted[0]).toMatchObject({ type: 'probe', kind: 'geo', mode: 'lean', ids: [1, 2] })
  })

  it('rejects on a worker error message', async () => {
    const w = new FakeWorker((m) => ({ type: 'error', id: m.id, message: 'Probe failed: x' }))
    await expect(requestProbe({ kind: 'qto', buffer: new ArrayBuffer(1), mode: 'full' }, () => w as unknown as Worker)).rejects.toThrow('Probe failed: x')
    expect(w.terminate).toHaveBeenCalled()
  })

  it('never starts a worker when the gate says blocked', async () => {
    const make = vi.fn()
    await expect(requestProbe({ kind: 'geo', buffer: new ArrayBuffer(1), mode: 'blocked' }, make)).rejects.toThrow()
    expect(make).not.toHaveBeenCalled()
  })
})
