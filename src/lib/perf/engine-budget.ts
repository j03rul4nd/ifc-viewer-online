// ─── Engine budget ────────────────────────────────────────────────────────────
// How much the geometry engine may keep, and how many workers it may start, on
// THIS device. Left alone, fragments sizes its GPU budget from the number of
// screen pixels: an iPhone (very dense screen) was allowed ~590 MB, more than a
// 1080p desktop (~415 MB), in a tab iOS closes at around 1.5 GB for everything.
// Past the budget the engine frees tiles that are not on screen, so a small one
// costs a little streaming when the camera turns, never missing geometry.
//
// `deviceMemory` exists only in Chromium (up to 32 on desktop since 147, 8 on
// Android); Safari and Firefox get a middle value. docs/DEVICE_PERFORMANCE.md.

import { probeEnvironment, type EnvironmentProbe } from '../loading/resource-policy'
import { isAppleMobile, isMemoryConstrained } from '../loading/device-profile'
import { startedAfterLoadCrash } from './load-crash-guard'

const MB = 1e6

export interface EngineBudget {
  /** GPU bytes of tiles before off-screen ones are freed. */
  gpuBytes: number
  /** Decoded geometry each engine worker keeps in memory. */
  meshCacheBytes: number
  /** Engine workers (it opens one per model up to this). */
  maxWorkers: number
}

export function computeEngineBudget(env: EnvironmentProbe, constrained: boolean, apple: boolean, afterCrash = false): EngineBudget {
  if (afterCrash) return { gpuBytes: 160 * MB, meshCacheBytes: 64 * MB, maxWorkers: 2 }
  const mem = env.deviceMemoryGB
  const cores = env.cores ?? 4
  // fragments refuses fewer than 2. Every worker holds its own geometry cache.
  if (apple) return { gpuBytes: 256 * MB, meshCacheBytes: 96 * MB, maxWorkers: 2 }
  if (constrained) {
    return { gpuBytes: (mem !== null && mem >= 8 ? 384 : 256) * MB, meshCacheBytes: 128 * MB, maxWorkers: 2 }
  }
  const maxWorkers = Math.max(2, Math.min(8, cores - 3))
  if (mem === null) return { gpuBytes: 700 * MB, meshCacheBytes: 300 * MB, maxWorkers }
  if (mem >= 16) return { gpuBytes: 1500 * MB, meshCacheBytes: 800 * MB, maxWorkers }
  return { gpuBytes: 1000 * MB, meshCacheBytes: 600 * MB, maxWorkers }
}

export function engineBudget(): EngineBudget {
  return computeEngineBudget(probeEnvironment(), isMemoryConstrained(), isAppleMobile(), startedAfterLoadCrash())
}

interface EngineView { graphicThreshold?: number; meshThreshold?: number }
interface EngineViewManager { newView?: (...args: unknown[]) => EngineView }

/**
 * Put the budget in every view the engine sends to its workers. It has no
 * setting for this, so the model's own view manager is wrapped; false (and the
 * engine's defaults) if a new version moved it.
 */
export function applyEngineBudget(model: unknown, budget: EngineBudget, share: () => number = () => 1): boolean {   // read on every view: lowering it later works
  const vm = (model as { _viewManager?: EngineViewManager } | null)?._viewManager
  const original = vm?.newView
  if (!vm || typeof original !== 'function') return false
  vm.newView = function (this: unknown, ...args: unknown[]): EngineView {
    const view = original.apply(vm, args)
    // Counted by each worker on its own, and there is one per model.
    const part = share()
    view.graphicThreshold = budget.gpuBytes * part
    view.meshThreshold = budget.meshCacheBytes * part
    return view
  }
  return true
}
