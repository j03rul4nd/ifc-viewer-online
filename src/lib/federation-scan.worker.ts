// ─── federation scan worker ───────────────────────────────────────────────────
// Reads a file's coordination facts off the main thread (federation-scan).

import { scanIfc, type ScanFacts } from './federation-scan'

export type ScanWorkerOut = { type: 'done'; facts: ScanFacts; ms: number } | { type: 'error'; message: string }

self.onmessage = (e: MessageEvent<ArrayBuffer>) => {
  const t0 = performance.now()
  try {
    const facts = scanIfc(new Uint8Array(e.data))
    ;(self as unknown as Worker).postMessage({ type: 'done', facts, ms: performance.now() - t0 } satisfies ScanWorkerOut)
  } catch (err) {
    ;(self as unknown as Worker).postMessage({ type: 'error', message: err instanceof Error ? err.message : String(err) } satisfies ScanWorkerOut)
  }
}
