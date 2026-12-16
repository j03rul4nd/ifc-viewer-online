// ─── Latest-value cell and a flushable debounce ───────────────────────────────
// Panels that patch a record from several handlers in the same tick (two quick
// marks before React re-renders) must build each patch on the newest record,
// not on the one the render closed over. Typed fields save on change after a
// pause, and flush on blur / unmount so nothing typed is lost.

export interface Latest<T> {
  get(): T
  set(value: T): T
  /** Applies `fn` to the newest value and stores the result. */
  update(fn: (current: T) => T): T
}

export function createLatest<T>(initial: T): Latest<T> {
  let cur = initial
  return {
    get: () => cur,
    set: (v) => (cur = v),
    update: (fn) => (cur = fn(cur)),
  }
}

export interface Debounced<A extends unknown[]> {
  (...args: A): void
  /** Runs the pending call now, if any. */
  flush(): void
  cancel(): void
}

export function debounce<A extends unknown[]>(fn: (...args: A) => void, ms: number): Debounced<A> {
  let timer: ReturnType<typeof setTimeout> | null = null
  let pending: A | null = null
  const run = () => {
    if (timer) { clearTimeout(timer); timer = null }
    const args = pending; pending = null
    if (args) fn(...args)
  }
  const d = ((...args: A) => {
    pending = args
    if (timer) clearTimeout(timer)
    timer = setTimeout(run, ms)
  }) as Debounced<A>
  d.flush = run
  d.cancel = () => { if (timer) clearTimeout(timer); timer = null; pending = null }
  return d
}
