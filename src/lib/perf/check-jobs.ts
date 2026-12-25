// ─── Is the validator busy with a file? ──────────────────────────────────────
// Every reader of the IFC opens the whole of it in its own worker. For a heavy
// model two of those at once is what the tab cannot afford, so whatever is not
// urgent (looking up where the model is on the map) waits for the checks.

let running = 0
let waiting: (() => void)[] = []

export function checkStarted(): void { running++ }

/** `all`: the workers were stopped, and every job died with them. */
export function checkEnded(all = false): void {
  running = all ? 0 : Math.max(0, running - 1)
  if (running > 0) return
  const ready = waiting
  waiting = []
  for (const go of ready) go()
}

/** The checks of a model just opened start a moment after it is on screen. */
export const SETTLE_MS = 1500

/** Resolves once no check has been running for a moment. */
export async function whenChecksIdle(settleMs = SETTLE_MS): Promise<void> {
  for (;;) {
    if (running > 0) await new Promise<void>((go) => { waiting.push(go) })
    await new Promise((go) => setTimeout(go, settleMs))
    if (running === 0) return
  }
}
