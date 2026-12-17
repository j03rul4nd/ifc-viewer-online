// ─── Try a source once ───────────────────────────────────────────────────────
// Asks an address what it has, before saving it or to see if it still answers.
// The same reading as the viewer's loop (device-runner), without its store, its
// retries or its history. A stream is listened to for a few seconds.

import { fetchDeviceSource, isStreamUrl } from './device-runner'
import { guessMapping, parseReadings, type DeviceMapping, type DeviceSource, type Reading } from './devices'
import { connectMqtt, messageBody } from './mqtt-ws'

export type TryResult =
  | { ok: true; readings: Reading[]; mapping: DeviceMapping; guessed: boolean }
  /** A key of the viewer's `devices` texts. */
  | { ok: false; errorKey: string }

const TIMEOUT_MS = 15_000
const LISTEN_MS = 8_000
const ENOUGH = 50

/** Messages of a stream until there are enough or the time is up. Null = it never opened. */
function listen(src: DeviceSource, signal: AbortSignal): Promise<unknown[] | null> {
  return new Promise((res) => {
    const got: unknown[] = []
    let opened = false, over = false
    let close = (): void => undefined
    const end = (): void => {
      if (over) return
      over = true
      clearTimeout(timer); signal.removeEventListener('abort', end); close()
      res(opened || got.length ? got : null)
    }
    const push = (body: unknown): void => { if (!over) { got.push(body); if (got.length >= ENOUGH) end() } }
    const timer = setTimeout(end, LISTEN_MS)
    signal.addEventListener('abort', end)
    try {
      if (src.topics?.length) {
        const c = connectMqtt(src.url, { topics: src.topics, onOpen: () => { opened = true }, onMessage: (topic, payload) => push(messageBody(topic, payload)), onClose: end })
        close = () => c.close()
      } else {
        const ws = new WebSocket(src.url)
        ws.onopen = () => { opened = true }
        ws.onmessage = (e) => { if (typeof e.data === 'string') { try { push(JSON.parse(e.data)) } catch { /* not JSON: not a reading */ } } }
        ws.onclose = ws.onerror = end
        close = () => ws.close()
      }
    } catch { end() }
  })
}

/** An untouched mapping takes the shape of the answer; a filled one is the person's. */
export function readBody(src: DeviceSource, body: unknown, now = Date.now()): Extract<TryResult, { ok: true }> {
  const m = src.mapping
  const guess = !m.listPath && !m.idField && !m.timeField ? guessMapping(body) : null
  const mapping = guess ? { listPath: guess.listPath, idField: guess.idField, timeField: guess.timeField } : m
  return { ok: true, readings: parseReadings(body, { id: src.id, mapping }, now), mapping, guessed: !!guess }
}

export async function trySource(src: DeviceSource, headers: Record<string, string>, signal?: AbortSignal): Promise<TryResult> {
  const c = new AbortController()
  const stop = (): void => c.abort()
  signal?.addEventListener('abort', stop)
  const timer = setTimeout(stop, TIMEOUT_MS)
  try {
    if (isStreamUrl(src.url)) {
      const got = await listen(src, c.signal)
      if (!got) return { ok: false, errorKey: 'error.network' }
      const newest = new Map<string, Reading>()
      for (const body of got) for (const r of parseReadings(body, src, Date.now(), { requireId: !!src.topics?.length })) newest.set(r.deviceId, r)
      return { ok: true, readings: [...newest.values()], mapping: src.mapping, guessed: false }
    }
    const r = await fetchDeviceSource(src, c.signal, headers)
    if (!r.ok) return { ok: false, errorKey: r.errorKey === 'error.aborted' ? 'error.network' : r.errorKey }
    return readBody(src, r.body)
  } finally { clearTimeout(timer); signal?.removeEventListener('abort', stop) }
}
