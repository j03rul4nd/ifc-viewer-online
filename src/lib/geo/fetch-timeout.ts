// ─── fetch-timeout ────────────────────────────────────────────────────────────
// One stalled request must not hold a whole terrain build until the 60 s
// worker watchdog: each fetch gets its own deadline and fails on its own, so
// the caller falls back (fill colour, Terrarium) for that tile only.
// AbortSignal.timeout / AbortSignal.any are missing on older Safari (< 16 /
// < 17.4): an AbortController + setTimeout does the same there.

export const FETCH_TIMEOUT_MS = 12_000

/** A signal that aborts after `ms`, or when `outer` aborts. `done()` clears the timer. */
export function timeoutSignal(ms: number, outer?: AbortSignal | null): { signal: AbortSignal; done: () => void } {
  const ac = new AbortController()
  const timer = setTimeout(() => ac.abort(new DOMException(`fetch timed out after ${ms} ms`, 'TimeoutError')), ms)
  const onOuter = (): void => ac.abort(outer?.reason)
  if (outer) {
    if (outer.aborted) ac.abort(outer.reason)
    else outer.addEventListener('abort', onOuter, { once: true })
  }
  return { signal: ac.signal, done: () => { clearTimeout(timer); outer?.removeEventListener('abort', onOuter) } }
}

/** `fetch` with a deadline that also covers reading the body inside `use`. */
export async function fetchWithTimeout<T>(
  doFetch: (input: string, init?: RequestInit) => Promise<Response>,
  input: string, use: (res: Response) => Promise<T>, init: RequestInit = {}, ms = FETCH_TIMEOUT_MS,
): Promise<T> {
  const t = timeoutSignal(ms, init.signal)
  try { return await use(await doFetch(input, { ...init, signal: t.signal })) } finally { t.done() }
}
