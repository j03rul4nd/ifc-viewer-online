// ─── What did not arrive ─────────────────────────────────────────────────────
// Pure. Without network the part of the app that opens a file may not be here:
// the file has no fault, and it is not said to have one. The browser remembers
// that a part did not come until the page is loaded again, so with network
// again the way out is to load it, and not to try with the file once more.

export type Late = 'no-net' | 'reload'
/** Null: everything that was needed was here, and the fault is another one. */
export function lateOf(e: unknown, online: boolean = typeof navigator === 'undefined' || navigator.onLine !== false): Late | null {
  const said = [e instanceof Error ? e.message : String(e ?? ''), String((e as { detail?: unknown } | null)?.detail ?? '')].join(' ')
  return /dynamically imported module|importing a module|error loading|unable to preload|fake worker|failed to fetch|networkerror|load failed/i.test(said) ? (online ? 'reload' : 'no-net') : null
}
