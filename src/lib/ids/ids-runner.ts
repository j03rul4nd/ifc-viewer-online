// ─── ids-runner.ts ────────────────────────────────────────────────────────────
// Main-thread orchestration: parse the .ids XML (DOMParser) if needed, then run
// the check in a dedicated web-ifc worker against the model's IFC buffer.
//
// Protocol v2 (P1-2): progress callbacks + cooperative cancellation. Workers are
// spawned per job and always terminated. AbortControllers live in this module
// keyed by run id — never in the Zustand store (non-serialisable).

import { parseIds } from './ids-parser'
import type { ModelProfile } from './ids-author'
import type { IdsDocument, IdsElement, IdsErrorCode, IdsPhase, IdsResult } from './ids-types'
import { parseIdsWorkerMsg } from '../worker-schemas'
import { createLogger } from '../logger'

const log = createLogger('Ids')

/** Typed failure of an IDS check run (worker/cancel/init errors — not parse errors). */
export class IdsCheckError extends Error {
  constructor(public readonly code: IdsErrorCode, message: string) {
    super(message)
    this.name = 'IdsCheckError'
  }
}

export interface IdsRunOptions {
  /** Abort the run; the worker exits between chunks (2 s grace, then hard terminate). */
  signal?: AbortSignal
  /** Throttled progress (≤ ~10/s): pct 0–100 across open/gather/check phases. */
  onProgress?: (pct: number, phase: IdsPhase) => void
  /** Also return the elements the check gathered (classes, attributes, property sets). */
  returnElements?: boolean
  /** Skip the checks; the worker aggregates the gathered elements and returns only a ModelProfile. */
  profile?: boolean
  /** Keep every failure for the exports (IdsSpecResult.more), not only the first 200 of each spec. */
  fullList?: boolean
  /** Find the classes of a rule also by the name they have in other versions of IFC. */
  anyVersion?: boolean
}

export interface IdsRunOutput { doc: IdsDocument; result: IdsResult; elements?: IdsElement[]; profile?: ModelProfile }

/** After a cancel request the worker gets this long to exit cleanly. */
const CANCEL_GRACE_MS = 2_000

/**
 * Watchdog: if the worker goes silent (no progress/result/error) for this long,
 * assume it hung (corrupt model spinning in web-ifc, lost worker) and fail with
 * `code: 'timeout'`. Reset on every inbound message. 120 s = double the
 * validator's 60 s convention, since IDS gathers large models (plan §8).
 */
const WATCHDOG_MS = 120_000

// Active run controllers keyed by run id. At most one run is active by design
// (the store's startRun is a no-op while running) but the map keeps cancellation
// correct if that ever changes.
const activeRuns = new Map<string, AbortController>()

/** Abort every in-flight IDS run. Safe to call when none is running. */
export function cancelActiveIdsRuns(): void {
  for (const controller of activeRuns.values()) controller.abort()
}

/** True while an IDS check is in flight (used by the HMR orphan guard, §7.11). */
export function hasActiveIdsRun(): boolean {
  return activeRuns.size > 0
}

/**
 * Check an IDS (XML string or pre-parsed document) against an IFC buffer.
 * Throws IdsParseError on bad XML and IdsCheckError on run failures — including
 * `code: 'cancelled'` when aborted.
 */
export async function runIds(
  ids: string | IdsDocument,
  ifcBuffer: ArrayBuffer | Uint8Array,
  options: IdsRunOptions = {},
): Promise<IdsRunOutput> {
  const doc = typeof ids === 'string' ? parseIds(ids) : ids // throws IdsParseError on bad input

  if (options.signal?.aborted) throw new IdsCheckError('cancelled', 'IDS check cancelled')

  const buffer = ifcBuffer instanceof Uint8Array
    ? ifcBuffer.slice().buffer // copy so the transfer doesn't detach the registry's buffer
    : ifcBuffer.slice(0)

  const id = crypto.randomUUID()
  const controller = new AbortController()
  activeRuns.set(id, controller)
  const onExternalAbort = (): void => controller.abort()
  options.signal?.addEventListener('abort', onExternalAbort, { once: true })

  try {
    let elements: IdsElement[] | undefined
    let profile: ModelProfile | undefined
    const result = await new Promise<IdsResult>((resolve, reject) => {
      const worker = new Worker(new URL('../../workers/ids.worker.ts', import.meta.url), { type: 'module' })
      let graceTimer: ReturnType<typeof setTimeout> | null = null
      let watchdog: ReturnType<typeof setTimeout> | null = null
      let settled = false
      // Single-shot latch: a late worker message or a timer firing after
      // settlement must never resolve/reject twice or touch a terminated worker.
      const settle = (fn: () => void): void => {
        if (settled) return
        settled = true
        if (graceTimer != null) clearTimeout(graceTimer)
        if (watchdog != null) clearTimeout(watchdog)
        worker.terminate()
        fn()
      }
      const armWatchdog = (): void => {
        if (watchdog != null) clearTimeout(watchdog)
        watchdog = setTimeout(() => {
          log.warn('IDS worker watchdog fired — no message for 120 s, terminating', { id })
          settle(() => reject(new IdsCheckError('timeout', 'IDS check timed out')))
        }, WATCHDOG_MS)
      }

      controller.signal.addEventListener('abort', () => {
        if (settled) return
        worker.postMessage({ type: 'cancel', id })
        graceTimer = setTimeout(() => {
          log.warn('IDS worker did not confirm cancel within grace — terminating', { id })
          settle(() => reject(new IdsCheckError('cancelled', 'IDS check cancelled')))
        }, CANCEL_GRACE_MS)
      }, { once: true })

      worker.onmessage = (e: MessageEvent<unknown>): void => {
        const parsed = parseIdsWorkerMsg(e.data)
        if (!parsed.ok) {
          // Split by what the message was FOR, using the only field available
          // before validation. A malformed `progress` ping is noise and dropping
          // it costs a progress update — the watchdog still covers a worker that
          // goes on to say nothing. A malformed `result`/`error` was this run's
          // settlement: drop it and the run has no signal left at all, so it can
          // only end 120 s later as `timeout`, which blames the model for what is
          // really a protocol break (most plausibly a field added to a worker
          // message and not declared in worker-schemas, since Zod strips what it
          // does not know). Failing here trades a hypothetical healthy-run-killed-
          // by-noise for an immediate, accurate error in the case that can happen.
          const claimed = (e.data as { type?: unknown } | null)?.type
          if (claimed === 'result' || claimed === 'error') {
            log.warn('IDS worker settlement failed validation — failing the run', { error: parsed.error.message })
            settle(() => reject(new IdsCheckError('unknown', parsed.error.message)))
          }
          return // logged inside parseIdsWorkerMsg
        }
        const m = parsed.data
        if (m.id !== id) {
          log.debug('Dropping IDS worker message for stale run', { got: m.id, want: id })
          return
        }
        if (!settled) armWatchdog() // any live message proves the worker is alive
        if (m.type === 'progress') {
          if (!settled) options.onProgress?.(m.pct, m.phase)
          return
        }
        if (m.type === 'result') settle(() => { elements = m.elements as unknown as IdsElement[] | undefined; profile = m.profile as unknown as ModelProfile | undefined; resolve(m.result) })
        else settle(() => reject(new IdsCheckError(m.code, m.message)))
      }
      worker.onerror = (e): void => {
        settle(() => reject(new IdsCheckError('unknown', e.message || 'IDS worker error')))
      }

      armWatchdog()
      worker.postMessage({ type: 'check-ids', id, buffer, doc, ...(options.returnElements || options.profile || options.fullList || options.anyVersion ? { options: { ...(options.anyVersion ? { anyVersion: true } : {}), ...(options.fullList ? { fullList: true } : {}), ...(options.returnElements ? { returnElements: true } : {}), ...(options.profile ? { profile: true } : {}) } } : {}) }, [buffer])
    })
    return { doc, result, elements, profile }
  } finally {
    activeRuns.delete(id)
    options.signal?.removeEventListener('abort', onExternalAbort)
  }
}
