// ─── Worker failures in the fix flow, in user terms ───────────────────────────
// Phones lose fix workers in three ways: the module worker fails to start (an
// ErrorEvent with no message, typically under memory pressure right after the
// viewer parsed the model), the WASM heap runs out of memory mid-probe, or the
// model's buffer is gone (detached / released). None of them should reach the
// user as a raw "failed" string: this maps them to a stable kind the UI
// translates, and says which ones are worth one quiet retry.

export type FixFailureKind = 'startup' | 'memory' | 'noModel' | 'aborted' | 'generic'

/** Thrown when the worker died before it answered (script/WASM load, OOM kill). */
export class FixWorkerStartError extends Error {
  readonly kind = 'startup' as const
  constructor(message = 'fix worker failed to start') { super(message); this.name = 'FixWorkerStartError' }
}

/** Thrown when the model's buffer is empty or detached. */
export class FixNoModelError extends Error {
  readonly kind = 'noModel' as const
  constructor() { super('the model buffer is no longer available'); this.name = 'FixNoModelError' }
}

const MEMORY_RE = /out of memory|memory access out of bounds|allocation failed|array buffer allocation|rangeerror|cannot enlarge memory|aborted\(oom\)|oom/i
const DETACHED_RE = /detached|neutered|no ifc buffer|no ifc bytes/i

export function classifyFixFailure(err: unknown): FixFailureKind {
  if (err instanceof FixNoModelError) return 'noModel'
  if (err instanceof FixWorkerStartError) return 'startup'
  const name = (err as { name?: unknown } | null)?.name
  if (name === 'AbortError') return 'aborted'
  if (name === 'RangeError') return 'memory'
  const msg = err instanceof Error ? err.message : String(err ?? '')
  if (DETACHED_RE.test(msg)) return 'noModel'
  if (MEMORY_RE.test(msg)) return 'memory'
  if (/failed to start|script error|wasm may have failed|worker crashed|failed to initiali[sz]e/i.test(msg)) return 'startup'
  return 'generic'
}

/** Worth one retry on a fresh worker: the next start usually succeeds. */
export function isRetryableFixFailure(err: unknown): boolean {
  const k = classifyFixFailure(err)
  return k === 'startup' || k === 'memory'
}

/** True when the buffer can still be copied to a worker. */
export function isUsableBuffer(buffer: ArrayBuffer | null | undefined): buffer is ArrayBuffer {
  return !!buffer && buffer.byteLength > 0
}
