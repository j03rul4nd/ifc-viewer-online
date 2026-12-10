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
  /** Show only `targets` (any model) and frame the first model's ones. */
  isolate(targets: readonly FindingTarget[]): void
  /** Undo the isolation, then `reapply` the app's regular filters. No-op when inactive. */
  clear(reapply?: () => void): void
}

export function createFindingIsolation(getViewer: () => IsolationViewer | null, onChange?: (active: boolean) => void): FindingIsolation {
  let active = false
  const set = (v: boolean) => { if (active !== v) { active = v; onChange?.(v) } }
  return {
    get active() { return active },
    isolate(targets) {
      const v = getViewer()
      if (!v || !targets.length) return
      v.isolateElements([...targets], true)
      const first = targets[0].modelId
      v.frameElements(targets.filter((x) => x.modelId === first).map((x) => x.expressId), first)
      set(true)
    },
    clear(reapply) {
      if (!active) return
      try { getViewer()?.isolateElements([], false) } catch { /* viewer gone */ }
      set(false)
      reapply?.()
    },
  }
}
