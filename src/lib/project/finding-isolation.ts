// E-PROJECT P7: isolation of a cross-model finding's elements, as part of the app's
// visibility state. The app's own show-all (Shift+H, context menu, embed API) calls
// `clear`, which re-shows the scene and re-applies the regular filters on top.

export interface FindingTarget { expressId: number; modelId: string }

interface IsolationViewer {
  isolateElements(targets: Array<{ expressId: number; modelId?: string | null }>, enabled: boolean): void
  frameElements(ids: number[], modelId?: string): void
}

export interface FindingIsolation {
  readonly active: boolean
  /** Show only `targets` (any model) and, unless told not to, frame the first model's ones. */
  isolate(targets: readonly FindingTarget[], opts?: { frame?: boolean }): void
  /** Are exactly these isolated? */
  shows(targets: readonly FindingTarget[]): boolean
  /**
   * The app's filters painted over the isolation: isolate again, without what is
   * hidden. False when that leaves nothing, and there is no isolation to keep.
   */
  reapply(isHidden: (t: FindingTarget) => boolean): boolean
  /** Undo the isolation, then `reapply` the app's regular filters. No-op when inactive. */
  clear(reapply?: () => void): void
}

export function createFindingIsolation(getViewer: () => IsolationViewer | null, onChange?: (active: boolean) => void): FindingIsolation {
  let active = false
  let current: readonly FindingTarget[] = []
  const set = (v: boolean) => { if (active !== v) { active = v; onChange?.(v) } }
  return {
    get active() { return active },
    isolate(targets, opts) {
      const v = getViewer()
      if (!v || !targets.length) return
      v.isolateElements([...targets], true)
      current = [...targets]
      if (opts?.frame !== false) {
        const first = targets[0].modelId
        v.frameElements(targets.filter((x) => x.modelId === first).map((x) => x.expressId), first)
      }
      set(true)
    },
    shows(targets) {
      if (!active || targets.length !== current.length) return false
      const on = new Set(current.map((t) => `${t.modelId}:${t.expressId}`))
      return targets.every((t) => on.has(`${t.modelId}:${t.expressId}`))
    },
    reapply(isHidden) {
      if (!active) return true
      const left = current.filter((t) => !isHidden(t))
      if (left.length) getViewer()?.isolateElements(left, true)
      return left.length > 0
    },
    clear(reapply) {
      if (!active) return
      try { getViewer()?.isolateElements([], false) } catch { /* viewer gone */ }
      current = []
      set(false)
      reapply?.()
    },
  }
}
