// ─── Probe client (F4, D-444) ─────────────────────────────────────────────────
// Asks the validation worker for one probe (src/workers/probes). A dedicated
// worker per probe, terminated when it answers: the probe opens its own copy of
// the model, and on a phone that WASM heap must go as soon as the JSON is back.
// Nothing here walks the model on the main thread.
//
// Phones: the first worker started right after the viewer parsed the model can
// die before it answers (no message on the ErrorEvent) or run out of WASM
// memory. That is retried once on a fresh worker after a short pause, so the
// user does not have to tap Fix twice.

import type { ConfirmKind } from './types'
import type { VerifyLoopMode } from './verify-loop'
import type { ProbeMessage, ProbeOutMessage, ProbeResults } from '../../workers/probes'
import { FixNoModelError, FixWorkerStartError, isRetryableFixFailure, isUsableBuffer } from './worker-failure'

export interface ProbeRequest<K extends ConfirmKind> {
  kind: K
  buffer: ArrayBuffer
  /** verifyLoopGate(buffer.byteLength).mode — 'blocked' is refused here. */
  mode: VerifyLoopMode
  ids?: number[]
  signal?: AbortSignal
  /** Retries after a startup/memory failure. Default 1. */
  retries?: number
  /** Pause before a retry, ms. Default 400. */
  retryDelayMs?: number
}

/** Injected in tests. */
export type WorkerFactory = () => Worker

const defaultWorker: WorkerFactory = () =>
  new Worker(new URL('../../workers/validator.worker.ts', import.meta.url), { type: 'module' })

function abortError(): Error {
  return new DOMException('aborted', 'AbortError')
}

function probeOnce<K extends ConfirmKind>(req: ProbeRequest<K>, makeWorker: WorkerFactory): Promise<ProbeResults[K]> {
  return new Promise<ProbeResults[K]>((resolve, reject) => {
    if (req.signal?.aborted) { reject(abortError()); return }
    // Checked per attempt: the viewer may have released the buffer meanwhile.
    if (!isUsableBuffer(req.buffer)) { reject(new FixNoModelError()); return }
    let copy: ArrayBuffer
    try {
      // A copy: the model's own buffer stays with the viewer.
      copy = req.buffer.slice(0)
    } catch (err) {
      reject(err instanceof TypeError ? new FixNoModelError() : err)
      return
    }
    let worker: Worker
    try {
      worker = makeWorker()
    } catch (err) {
      reject(new FixWorkerStartError(err instanceof Error ? err.message : String(err)))
      return
    }
    const id = `probe-${req.kind}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
    let answered = false
    const finish = (fn: () => void): void => {
      worker.terminate()
      req.signal?.removeEventListener('abort', onAbort)
      fn()
    }
    const onAbort = (): void => finish(() => reject(abortError()))
    worker.onmessage = (e: MessageEvent<ProbeOutMessage>): void => {
      const msg = e.data
      if (!msg || msg.id !== id) return
      answered = true
      if (msg.type === 'probe-done' && msg.kind === req.kind) finish(() => resolve(msg.result as ProbeResults[K]))
      else if (msg.type === 'error') finish(() => reject(new Error(msg.message)))
    }
    worker.onerror = (e: ErrorEvent): void => {
      e.preventDefault?.()
      finish(() => reject(answered || e.message
        ? new Error(e.message || 'probe worker crashed')
        : new FixWorkerStartError()))
    }
    req.signal?.addEventListener('abort', onAbort)
    const message: ProbeMessage = { type: 'probe', id, kind: req.kind, buffer: copy, mode: req.mode, ...(req.ids ? { ids: req.ids } : {}) }
    worker.postMessage(message, [copy])
  })
}

export async function requestProbe<K extends ConfirmKind>(
  req: ProbeRequest<K>, makeWorker: WorkerFactory = defaultWorker,
): Promise<ProbeResults[K]> {
  if (req.mode === 'blocked') throw new Error('blocked')
  let left = req.retries ?? 1
  for (;;) {
    try {
      return await probeOnce(req, makeWorker)
    } catch (err) {
      if (left <= 0 || req.signal?.aborted || !isRetryableFixFailure(err)) throw err
      left--
      await new Promise((r) => setTimeout(r, req.retryDelayMs ?? 400))
      if (req.signal?.aborted) throw abortError()
    }
  }
}
