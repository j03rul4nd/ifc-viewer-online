// ─── Probe client (F4, D-444) ─────────────────────────────────────────────────
// Asks the validation worker for one probe (src/workers/probes). A dedicated
// worker per probe, terminated when it answers: the probe opens its own copy of
// the model, and on a phone that WASM heap must go as soon as the JSON is back.
// Nothing here walks the model on the main thread.

import type { ConfirmKind } from './types'
import type { VerifyLoopMode } from './verify-loop'
import type { ProbeMessage, ProbeOutMessage, ProbeResults } from '../../workers/probes'

export interface ProbeRequest<K extends ConfirmKind> {
  kind: K
  buffer: ArrayBuffer
  /** verifyLoopGate(buffer.byteLength).mode — 'blocked' is refused here. */
  mode: VerifyLoopMode
  ids?: number[]
  signal?: AbortSignal
}

/** Injected in tests. */
export type WorkerFactory = () => Worker

const defaultWorker: WorkerFactory = () =>
  new Worker(new URL('../../workers/validator.worker.ts', import.meta.url), { type: 'module' })

export function requestProbe<K extends ConfirmKind>(
  req: ProbeRequest<K>, makeWorker: WorkerFactory = defaultWorker,
): Promise<ProbeResults[K]> {
  if (req.mode === 'blocked') return Promise.reject(new Error('blocked'))
  return new Promise<ProbeResults[K]>((resolve, reject) => {
    const worker = makeWorker()
    const id = `probe-${req.kind}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
    const finish = (fn: () => void): void => {
      worker.terminate()
      req.signal?.removeEventListener('abort', onAbort)
      fn()
    }
    const onAbort = (): void => finish(() => reject(new DOMException('aborted', 'AbortError')))
    worker.onmessage = (e: MessageEvent<ProbeOutMessage>): void => {
      const msg = e.data
      if (!msg || msg.id !== id) return
      if (msg.type === 'probe-done' && msg.kind === req.kind) finish(() => resolve(msg.result as ProbeResults[K]))
      else if (msg.type === 'error') finish(() => reject(new Error(msg.message)))
    }
    worker.onerror = (e: ErrorEvent): void => finish(() => reject(new Error(e.message || 'probe worker crashed')))
    if (req.signal?.aborted) { onAbort(); return }
    req.signal?.addEventListener('abort', onAbort)
    // A copy: the model's own buffer stays with the viewer.
    const copy = req.buffer.slice(0)
    const message: ProbeMessage = { type: 'probe', id, kind: req.kind, buffer: copy, mode: req.mode, ...(req.ids ? { ids: req.ids } : {}) }
    worker.postMessage(message, [copy])
  })
}
