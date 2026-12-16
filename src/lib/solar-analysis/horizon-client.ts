// ─── horizon-client ───────────────────────────────────────────────────────────
// Main-thread side of workers/horizon.worker.ts: one short-lived worker per
// request, terminated on reply or abort, so nothing of the DEM lingers.

import type { HorizonMask } from './horizon'
import type { HorizonJob, HorizonReply } from '../../workers/horizon.worker'

export type HorizonRequest = Omit<HorizonJob, 'type' | 'id'>

let nextId = 1

export function computeHorizonInWorker(req: HorizonRequest, signal?: AbortSignal): Promise<HorizonMask> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) { reject(new DOMException('Aborted', 'AbortError')); return }
    const worker = new Worker(new URL('../../workers/horizon.worker.ts', import.meta.url), { type: 'module' })
    const id = nextId++
    const done = (): void => { worker.terminate(); signal?.removeEventListener('abort', onAbort) }
    const onAbort = (): void => { done(); reject(new DOMException('Aborted', 'AbortError')) }
    signal?.addEventListener('abort', onAbort)
    worker.onmessage = (ev: MessageEvent<HorizonReply>) => {
      if (ev.data?.id !== id) return
      done()
      if (ev.data.ok) resolve(ev.data.mask)
      else reject(new Error(ev.data.error))
    }
    worker.onerror = (ev) => { done(); reject(new Error(ev.message || 'horizon worker failed')) }
    const job: HorizonJob = { ...req, type: 'horizon', id }
    worker.postMessage(job)
  })
}
