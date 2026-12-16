// ─── history ──────────────────────────────────────────────────────────────────
// Undo and redo over immutable values: the state BEFORE each change is kept,
// and stepping swaps it with the current one. Pure, bounded, no DOM.

export interface History<T> {
  /** Remember `before`. Repeats with the same `key` inside `joinMs` are one step (typing, dragging a slider). */
  push(before: T, key?: string): void
  /** Step back from `now`; null when there is nothing to undo. */
  undo(now: T): T | null
  redo(now: T): T | null
  canUndo(): boolean
  canRedo(): boolean
}

export function createHistory<T>(limit = 60, joinMs = 1500, clock: () => number = Date.now): History<T> {
  const past: T[] = []
  const future: T[] = []
  let lastKey: string | undefined
  let lastAt = 0
  return {
    push(before, key) {
      const at = clock()
      const joined = key !== undefined && key === lastKey && at - lastAt < joinMs && past.length > 0
      lastKey = key
      lastAt = at
      future.length = 0
      if (joined) return
      past.push(before)
      if (past.length > limit) past.shift()
    },
    undo(now) {
      lastKey = undefined
      if (!past.length) return null
      future.push(now)
      return past.pop()!
    },
    redo(now) {
      lastKey = undefined
      if (!future.length) return null
      past.push(now)
      return future.pop()!
    },
    canUndo: () => past.length > 0,
    canRedo: () => future.length > 0,
  }
}
