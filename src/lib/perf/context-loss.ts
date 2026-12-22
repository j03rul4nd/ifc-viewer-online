// ─── Context loss policy ──────────────────────────────────────────────────────
// A lost WebGL context usually means the GPU ran out of memory. Loading the
// models again the same way loses it again, so each loss in a row asks for less,
// and the third stops: a viewer that keeps blinking is worse than a message.

export const LOSS_WINDOW_MS = 5 * 60_000
export const MAX_RECOVERIES = 2

export interface Recovery {
  /** Load the models again; false = tell the user and stop. */
  reload: boolean
  /** Share of the normal GPU budget and of the normal pixel density. */
  budget: number
  density: number
}

export class ContextLossPolicy {
  private losses: number[] = []

  /** The context came back at `now`. */
  recover(now: number): Recovery {
    this.losses = this.losses.filter((t) => now - t < LOSS_WINDOW_MS)
    this.losses.push(now)
    const n = this.losses.length
    if (n > MAX_RECOVERIES) return { reload: false, budget: 0.25, density: 0.5 }
    return n === 1 ? { reload: true, budget: 1, density: 1 } : { reload: true, budget: 0.5, density: 0.7 }
  }
}
