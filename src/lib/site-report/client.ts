// ─── site-report/client ───────────────────────────────────────────────────────
// Main-thread side of workers/site-report.worker.ts: one short-lived worker
// per run, terminated on reply or abort.

import type { SiteTerrainJob, SiteTerrainReply } from '../../workers/site-report.worker'
import type { TerrainResult } from './model'

let nextId = 1

export function computeSiteTerrainInWorker(req: Omit<SiteTerrainJob, 'type' | 'id'>, signal?: AbortSignal): Promise<TerrainResult> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) { reject(new DOMException('Aborted', 'AbortError')); return }
    const worker = new Worker(new URL('../../workers/site-report.worker.ts', import.meta.url), { type: 'module' })
    const id = nextId++
    const done = (): void => { worker.terminate(); signal?.removeEventListener('abort', onAbort) }
    const onAbort = (): void => { done(); reject(new DOMException('Aborted', 'AbortError')) }
    signal?.addEventListener('abort', onAbort)
    worker.onmessage = (ev: MessageEvent<SiteTerrainReply>) => {
      if (ev.data?.id !== id) return
      done()
      if (ev.data.ok) resolve(ev.data.result)
      else reject(new Error(ev.data.error))
    }
    worker.onerror = (ev) => { done(); reject(new Error(ev.message || 'site report worker failed')) }
    worker.postMessage({ ...req, type: 'site-terrain', id } satisfies SiteTerrainJob)
  })
}
