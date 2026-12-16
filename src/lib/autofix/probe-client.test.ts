import { describe, it, expect, vi } from 'vitest'
import { requestProbe } from './probe-client'
import { FixNoModelError, FixWorkerStartError } from './worker-failure'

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

class CrashingWorker {
  onmessage: ((e: MessageEvent) => void) | null = null
  onerror: ((e: ErrorEvent) => void) | null = null
  terminate = vi.fn()
  constructor(private message = '') {}
  postMessage() { queueMicrotask(() => this.onerror?.({ message: this.message, preventDefault() {} } as unknown as ErrorEvent)) }
}

describe('requestProbe on a phone (startup / memory failures)', () => {
  it('retries once on a fresh worker when the first dies before answering', async () => {
    const ok = new FakeWorker((m) => ({ type: 'probe-done', id: m.id, kind: m.kind, result: { kind: m.kind } }))
    const workers: unknown[] = [new CrashingWorker(), ok]
    const make = vi.fn(() => workers.shift() as Worker)
    const result = await requestProbe({ kind: 'proxy', buffer: new ArrayBuffer(4), mode: 'lean', retryDelayMs: 0 }, make)
    expect(result).toEqual({ kind: 'proxy' })
    expect(make).toHaveBeenCalledTimes(2)
  })

  it('retries an out-of-memory probe error once', async () => {
    const oom = new FakeWorker((m) => ({ type: 'error', id: m.id, message: 'Probe failed: RangeError: Array buffer allocation failed' }))
    const ok = new FakeWorker((m) => ({ type: 'probe-done', id: m.id, kind: m.kind, result: { kind: m.kind } }))
    const workers: unknown[] = [oom, ok]
    await expect(requestProbe({ kind: 'geo', buffer: new ArrayBuffer(4), mode: 'lean', retryDelayMs: 0 }, () => workers.shift() as Worker))
      .resolves.toEqual({ kind: 'geo' })
  })

  it('gives up after one retry with a startup error', async () => {
    const make = vi.fn(() => new CrashingWorker() as unknown as Worker)
    await expect(requestProbe({ kind: 'geo', buffer: new ArrayBuffer(4), mode: 'lean', retryDelayMs: 0 }, make))
      .rejects.toBeInstanceOf(FixWorkerStartError)
    expect(make).toHaveBeenCalledTimes(2)
  })

  it('does not retry an ordinary probe error', async () => {
    const make = vi.fn(() => new FakeWorker((m) => ({ type: 'error', id: m.id, message: 'Probe failed: x' })) as unknown as Worker)
    await expect(requestProbe({ kind: 'qto', buffer: new ArrayBuffer(4), mode: 'full', retryDelayMs: 0 }, make)).rejects.toThrow('Probe failed: x')
    expect(make).toHaveBeenCalledTimes(1)
  })

  it('refuses a detached buffer without starting a worker', async () => {
    const buffer = new ArrayBuffer(8)
    structuredClone(buffer, { transfer: [buffer] }) // detaches it
    const make = vi.fn()
    await expect(requestProbe({ kind: 'geo', buffer, mode: 'lean', retryDelayMs: 0 }, make)).rejects.toBeInstanceOf(FixNoModelError)
    expect(make).not.toHaveBeenCalled()
  })
})
