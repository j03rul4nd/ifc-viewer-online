// ─── Main-thread launcher for clash-scan.worker (QG-5) ────────────────────────
import type { ClashEvidence } from './clash-scan'
import type { ClashScanIn, ClashScanOut } from '../../workers/clash-scan.worker'

const WATCHDOG_MS = 180_000

export function scanClashes(sha256: string, bytes: Uint8Array, onProgress?: (pct: number) => void, signal?: AbortSignal): Promise<ClashEvidence> {
  // Copy: the transfer detaches, and the caller still needs its bytes.
  const buffer = bytes.slice().buffer
  const id = crypto.randomUUID()
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('../../workers/clash-scan.worker.ts', import.meta.url), { type: 'module', name: 'clash-scan' })
    let watchdog: ReturnType<typeof setTimeout> | null = null
    let done = false
    const settle = (fn: () => void): void => {
      if (done) return
      done = true
      if (watchdog) clearTimeout(watchdog)
      worker.terminate()
      fn()
    }
    const arm = (): void => {
      if (watchdog) clearTimeout(watchdog)
      watchdog = setTimeout(() => settle(() => reject(new Error('timeout scanning for clashes'))), WATCHDOG_MS)
    }
    signal?.addEventListener('abort', () => settle(() => reject(new DOMException('aborted', 'AbortError'))), { once: true })
    worker.onmessage = (e: MessageEvent<ClashScanOut>): void => {
      const m = e.data
      if (!m || m.id !== id) return
      arm()
      if (m.type === 'progress') onProgress?.(m.pct)
      else if (m.type === 'result') settle(() => resolve(m.evidence))
      else settle(() => reject(new Error(m.message)))
    }
    worker.onerror = (e): void => settle(() => reject(new Error(e.message || 'clash scan worker failed to start')))
    arm()
    const msg: ClashScanIn = { type: 'scan', id, sha256, buffer }
    worker.postMessage(msg, [buffer])
  })
}
