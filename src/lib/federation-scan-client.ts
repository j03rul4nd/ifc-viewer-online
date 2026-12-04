// ─── Scan a loaded model in a worker, once ──────────────────────────────────
// The bytes are copied (the registry keeps its own) and transferred to a
// short-lived worker. Results are cached per model id + byte length.

import type { ScanFacts } from './federation-scan'
import type { ScanWorkerOut } from './federation-scan.worker'

/** Above this a copy for the worker would double a heavy tab's memory: skip. */
export const SCAN_MAX_BYTES = 700 * 1024 * 1024

const cache = new Map<string, { size: number; facts: ScanFacts; ms: number }>()

export function cachedScan(id: string): { facts: ScanFacts; ms: number } | null {
  return cache.get(id) ?? null
}

export function scanInWorker(id: string, bytes: Uint8Array | null, signal?: AbortSignal): Promise<{ facts: ScanFacts; ms: number } | null> {
  if (!bytes || bytes.length === 0 || bytes.length > SCAN_MAX_BYTES) return Promise.resolve(null)
  const hit = cache.get(id)
  if (hit && hit.size === bytes.length) return Promise.resolve(hit)
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./federation-scan.worker.ts', import.meta.url), { type: 'module', name: 'federation-scan' })
    const stop = () => { worker.terminate(); reject(new DOMException('aborted', 'AbortError')) }
    signal?.addEventListener('abort', stop, { once: true })
    worker.onmessage = (e: MessageEvent<ScanWorkerOut>) => {
      signal?.removeEventListener('abort', stop)
      worker.terminate()
      if (e.data.type === 'done') {
        const out = { size: bytes.length, facts: e.data.facts, ms: e.data.ms }
        cache.set(id, out)
        resolve(out)
      } else reject(new Error(e.data.message))
    }
    worker.onerror = (e) => { signal?.removeEventListener('abort', stop); worker.terminate(); reject(new Error(e.message || 'scan worker failed')) }
    const copy = bytes.slice().buffer
    worker.postMessage(copy, [copy])
  })
}
