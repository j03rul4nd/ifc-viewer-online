import { afterEach, describe, expect, it, vi } from 'vitest'
import { STALL_MS, pause, uploadWithRetry, urlLifeMs, warnBeforeLeaving, xhrPut, type PutFn, type PutOutcome } from './upload'

const URL_2H = 'https://r2/in/x?X-Amz-Expires=7200&X-Amz-Signature=a'
const blob = new Blob(['ifc'])
const type = 'application/octet-stream'

/** A put that answers the given outcomes in order. */
const answers = (...list: PutOutcome[]) => vi.fn<PutFn>(async () => list.shift() ?? 200)
const clock = () => {
  let t = 0
  return { now: () => t, wait: vi.fn(async (ms: number, max: number) => { t += Math.min(ms, max) }) }
}

afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks() })

describe('uploadWithRetry', () => {
  it('a dropped connection tries again and finishes', async () => {
    const put = answers(0, 503, 200), onRetry = vi.fn()
    expect(await uploadWithRetry(URL_2H, blob, { type, put, onRetry, ...clock() })).toBe('ok')
    expect(put).toHaveBeenCalledTimes(3)
    expect(onRetry).toHaveBeenCalledTimes(2)
  })
  it('a refusal is not tried again', async () => {
    for (const status of [400, 403, 404]) {
      const put = answers(status)
      expect(await uploadWithRetry(URL_2H, blob, { type, put, ...clock() })).toBe('failed')
      expect(put).toHaveBeenCalledTimes(1)
    }
  })
  it('never tries after the URL has ended', async () => {
    const c = clock()
    const put = vi.fn<PutFn>(async () => { await c.wait(7_199_500, 9e9); return 0 })
    expect(await uploadWithRetry(URL_2H, blob, { type, put, ...c })).toBe('failed')
    expect(put).toHaveBeenCalledTimes(1)
  })
  it('gives up after a few drops', async () => {
    const put = vi.fn<PutFn>(async () => 0)
    expect(await uploadWithRetry(URL_2H, blob, { type, put, ...clock() })).toBe('failed')
    expect(put).toHaveBeenCalledTimes(6)
  })
  it('cancelled while waiting: no new try', async () => {
    const ctl = new AbortController(), put = answers(0, 200)
    const wait = async (): Promise<void> => { ctl.abort() }
    expect(await uploadWithRetry(URL_2H, blob, { type, put, wait, signal: ctl.signal })).toBe('canceled')
    expect(put).toHaveBeenCalledTimes(1)
  })
  it('reads the life of the URL from the URL', () => {
    expect(urlLifeMs(URL_2H)).toBe(7_200_000)
    expect(urlLifeMs('https://r2/x')).toBe(900_000)
    expect(urlLifeMs('nonsense')).toBe(900_000)
  })
})

describe('pause', () => {
  it('ends at once when cancelled', async () => {
    const ctl = new AbortController()
    const p = pause(60_000, 60_000, ctl.signal)
    ctl.abort()
    await p
  })
  it('offline: waits for the connection, not for the clock', async () => {
    vi.useFakeTimers()
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    let done = false
    void pause(1_000, 600_000).then(() => { done = true })
    await vi.advanceTimersByTimeAsync(30_000)
    expect(done).toBe(false)
    window.dispatchEvent(new Event('online'))
    await vi.advanceTimersByTimeAsync(0)
    expect(done).toBe(true)
  })
})

class FakeXhr {
  static last: FakeXhr
  upload: { onprogress?: (e: unknown) => void } = {}
  status = 0
  onload?: () => void; onerror?: () => void; onabort?: () => void
  headers: Record<string, string> = {}
  aborted = false
  sent: unknown
  constructor() { FakeXhr.last = this }
  open(): void {}
  setRequestHeader(k: string, v: string): void { this.headers[k] = v }
  send(b: unknown): void { this.sent = b }
  abort(): void { this.aborted = true; this.onabort?.() }
}

describe('xhrPut', () => {
  it('sends the file with its type and reports real progress', async () => {
    vi.stubGlobal('XMLHttpRequest', FakeXhr)
    const seen: number[] = []
    const p = xhrPut(URL_2H, blob, { type, onProgress: (x) => seen.push(x) })
    const x = FakeXhr.last
    x.upload.onprogress?.({ lengthComputable: true, loaded: 1, total: 4 })
    x.upload.onprogress?.({ lengthComputable: true, loaded: 4, total: 4 })
    x.status = 200; x.onload?.()
    expect(await p).toBe(200)
    expect(seen).toEqual([0.25, 1])
    expect(x.sent).toBe(blob)
    expect(x.headers['Content-Type']).toBe(type)
  })
  it('cancel stops the request; a drop answers 0', async () => {
    vi.stubGlobal('XMLHttpRequest', FakeXhr)
    const ctl = new AbortController()
    const p = xhrPut(URL_2H, blob, { type, signal: ctl.signal })
    ctl.abort()
    expect(await p).toBe('canceled')
    expect(FakeXhr.last.aborted).toBe(true)
    const q = xhrPut(URL_2H, blob, { type })
    FakeXhr.last.onerror?.()
    expect(await q).toBe(0)
  })
  it('a connection that stops moving counts as dropped', async () => {
    vi.useFakeTimers()
    vi.stubGlobal('XMLHttpRequest', FakeXhr)
    const p = xhrPut(URL_2H, blob, { type })
    await vi.advanceTimersByTimeAsync(STALL_MS)
    expect(await p).toBe(0)
    expect(FakeXhr.last.aborted).toBe(true)
  })
})

describe('warnBeforeLeaving', () => {
  const asks = (): boolean => { const e = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented }
  it('asks while any upload is on, and not after', () => {
    expect(asks()).toBe(false)
    const a = warnBeforeLeaving(), b = warnBeforeLeaving()
    a(); a()
    expect(asks()).toBe(true)
    b()
    expect(asks()).toBe(false)
  })
})
