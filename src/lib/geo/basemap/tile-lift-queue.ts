// ─── tile-lift-queue ──────────────────────────────────────────────────────────
// Lifting the loaded tiles again when what lies on the ground changes, a few per
// frame. A new block of the district arrives while the camera moves, and laying
// two hundred tiles under its water in one go was a second of frozen page.

import type { Object3D } from 'three'

export interface TileLiftQueue {
  /** Ask for a tile to be lifted; once is enough however often it is asked. */
  add(scene: Object3D): void
  drop(scene: Object3D): void
  clear(): void
  readonly size: number
  /**
   * Lift tiles for about `budgetMs`, at least one, the nearest to (x, y) first.
   * True when the drawing changed or more is waiting.
   */
  run(budgetMs: number, x: number, y: number): boolean
}

export function createTileLiftQueue(lift: (scene: Object3D) => void, now: () => number = () => performance.now()): TileLiftQueue {
  const waiting = new Set<Object3D>()
  const away = (s: Object3D, x: number, y: number): number => {
    let d = Infinity
    s.traverse((o) => { if ((o as { isMesh?: boolean }).isMesh) d = Math.min(d, Math.hypot(o.position.x - x, o.position.y - y)) })
    return d
  }
  return {
    add: (s) => { waiting.add(s) },
    drop: (s) => { waiting.delete(s) },
    clear: () => waiting.clear(),
    get size() { return waiting.size },
    run(budgetMs, x, y) {
      if (waiting.size === 0) return false
      const from = now()
      const order = [...waiting].map((s) => ({ s, d: away(s, x, y) })).sort((a, b) => a.d - b.d)
      for (const { s } of order) {
        waiting.delete(s)
        lift(s)
        if (now() - from >= budgetMs) break
      }
      return true
    },
  }
}
