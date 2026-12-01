// ─── scene-hold (T-359d) ──────────────────────────────────────────────────────
// A scene that is OWED but not yet requested: start-up before the first build,
// or a fidelity-profile switch before the host re-requests the surroundings.
// Set synchronously, so a settled() called in that gap waits instead of
// answering "done" over an empty scene. Released when the build lands, or
// after a cap so a scene that never comes cannot hang a caller.

export interface SceneHold {
  /** Mark a scene as owed (no-op if one already is). */
  hold(): void
  /** The owed scene landed (or will never come). */
  release(): void
  /** Resolves once nothing is owed. Immediate when nothing is. */
  wait(): Promise<void>
  readonly held: boolean
}

export function createSceneHold(capMs: number): SceneHold {
  let current: { promise: Promise<void>; done: () => void } | null = null
  const release = (): void => {
    const c = current
    current = null
    c?.done()
  }
  return {
    hold() {
      if (current) return
      let resolve!: () => void
      const promise = new Promise<void>((r) => { resolve = r })
      const timer = setTimeout(release, capMs)
      current = { promise, done: () => { clearTimeout(timer); resolve() } }
    },
    release,
    wait() {
      return current ? current.promise : Promise.resolve()
    },
    get held() { return current !== null },
  }
}
