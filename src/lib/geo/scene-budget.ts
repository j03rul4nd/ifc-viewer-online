// ─── scene-budget ─────────────────────────────────────────────────────────────
// How much surrounding geometry this device can carry, and how to tell when it
// is carrying too much.
//
// Map mode can put millions of triangles around a model: a dense district at
// Showcase is thousands of storey-banded blocks, tens of thousands of instanced
// trees and a street of authored props. On a workstation that is a view to
// bring to a client; on a thin laptop it is a frame every half second and, at
// the far end, a lost WebGL context that takes the model down with it. Neither
// of those is something the user asked for by ticking "Trees".
//
// Two guards, both pure so they can be tested without a GPU:
//
//   1. A TRIANGLE BUDGET applied after each layer is built and before it joins
//      the scene. Layers are admitted in the order the cascade builds them —
//      the blocks and streets that make a place recognisable before the
//      benches and the canopy — and one that would overflow the budget is cut
//      short around the site (city-lod-budget) or, if not even that fits, left
//      out; either way it is NAMED, never silently dropped. The user can lift it
//      in one click.
//
//   2. A FRAME WATCH fed from the map's own RAF. It reports sustained low frame
//      rates, ignoring the stalls that are not the scene's fault: a backgrounded
//      tab (no frames at all), and the shader compiles right after a rebuild.
//
// Nothing here imports three.js — the triangle counting lives in geo-system,
// which owns the objects.

import type { FeatureKind } from './osm-features'
import type { BuildingDetail } from './building-mesh'
// The device class is render-scheduler's, not a second opinion: the cascade
// already sizes fetch concurrency and scenery from it, and two classifiers
// disagreeing about the same laptop would make the budget impossible to read.
import type { DeviceTier } from './render-scheduler'

export type { DeviceTier }
import { isMemoryConstrained } from '../loading/device-profile'
import { probeEnvironment } from '../loading/resource-policy'

/**
 * A phone or tablet whose tab iOS/Android kill on memory (silent reload, no
 * JS error). Mobile AND memory-constrained — the same devices render-scheduler
 * puts on the 'low' tier — so desktops, even weak ones, are never caught here.
 */
export function isLowMemoryDevice(
  hints: { mobile: boolean; constrained: boolean } = { mobile: probeEnvironment().mobile, constrained: isMemoryConstrained() },
): boolean {
  return hints.mobile && hints.constrained
}

/**
 * Devices the fidelity profile is forced to Fast on (T-359a): any detected
 * mobile (UA / iPadOS touch / coarse pointer + small screen) or low memory.
 */
export function forcesFastFidelity(
  hints: { mobile: boolean; constrained: boolean } = { mobile: probeEnvironment().mobile, constrained: isMemoryConstrained() },
): boolean {
  return hints.mobile || isLowMemoryDevice(hints)
}

/** Tile LRU ceiling: 80 on low-memory mobile, 300 elsewhere (desktop unchanged). */
export function tileLruMax(lowMemory: boolean = isLowMemoryDevice()): number {
  return lowMemory ? 80 : 300
}

/** Multiplier for scatter caps (props, boats): ×0.25 on low-memory mobile. */
export function propCapScale(lowMemory: boolean = isLowMemoryDevice()): number {
  return lowMemory ? 0.25 : 1
}

/** A buildable slice of the scene: an OSM layer, or the invented scenery. */
export type LayerKey = FeatureKind | 'scenery'

/**
 * Triangles of SURROUNDING context the tier can draw at an interactive rate,
 * with the model and the basemap on top. Instanced geometry counts once per
 * instance — the GPU draws every copy.
 *
 * Generous on purpose: this is a guard against the scene that would stall or
 * lose the context, not a quality setting. A normal district at Detailed sits
 * well under every figure.
 */
export const TRIANGLE_BUDGET: Record<DeviceTier, number> = {
  low: 2_500_000,
  mid: 5_000_000,
  high: 10_000_000,
}

/**
 * Admits layers one at a time, in the order the cascade builds them.
 *
 * The cascade commits phase by phase — the blocks first, then the ground, the
 * ways, the furniture, the canopy — and that order IS the priority: what makes
 * a place recognisable is built first and admitted first, and the heavy,
 * decorative end of the list (trees, furniture, scenery) is what a tight budget
 * leaves out. A layer that does not fit is skipped, but a smaller one after it
 * may still be admitted: dropping the benches because the trees did not fit
 * would be losing something for nothing.
 *
 * The first layer of an empty scene is ALWAYS admitted, even alone over
 * budget: an empty neighbourhood reads as a failure, and the buildings are the
 * reason the user turned the surroundings on.
 */
export interface BudgetGate {
  /** True, and the triangles are counted, when the layer fits. */
  admit(triangles: number): boolean
  /** Whether it would be admitted, without counting it. */
  fits(triangles: number): boolean
  /** Triangles admitted so far, including what was standing at the start. */
  readonly used: number
  /** Triangles still free: what a layer that did not fit may be shrunk to (city-lod-budget). */
  readonly room: number
}

export function budgetGate(budget: number, alreadyUsed = 0): BudgetGate {
  let used = Math.max(0, alreadyUsed)
  let admitted = used > 0
  const fits = (triangles: number): boolean => !admitted || used + Math.max(0, triangles) <= budget
  return {
    fits,
    admit(triangles) {
      const tris = Math.max(0, triangles)
      if (fits(tris)) {
        used += tris
        admitted = true
        return true
      }
      return false
    },
    get used() { return used },
    get room() { return Math.max(0, budget - used) },
  }
}

/** One step down the detail ladder, or null at the bottom. */
export function lowerDetail(detail: BuildingDetail): BuildingDetail | null {
  return detail === 'showcase' ? 'detailed' : detail === 'detailed' ? 'simple' : null
}

// ── Frame watch ─────────────────────────────────────────────────────────────

export interface FrameVerdict {
  /** Frames per second over the last window, rounded. */
  fps: number
  /** True once the rate has stayed low for `slowWindows` windows in a row. */
  slow: boolean
}

export interface FrameWatchOptions {
  /** Length of one measuring window. */
  windowMs?: number
  /** Below this the window counts as slow. */
  slowFps?: number
  /** Above this a slow scene counts as recovered (hysteresis). */
  recoverFps?: number
  /** Consecutive slow windows before the verdict flips. */
  slowWindows?: number
  /** A frame gap longer than this is a hidden tab, not a slow scene. */
  gapMs?: number
}

export interface FrameWatch {
  /** Feed one RAF timestamp. Returns a verdict when a window closes. */
  sample(nowMs: number): FrameVerdict | null
  /**
   * Ignore frames until `untilMs`. Used right after a rebuild: the first frames
   * compile shaders and upload buffers, and that stall is a one-off, not the
   * scene's steady cost.
   */
  pause(untilMs: number): void
  reset(): void
}

export function createFrameWatch(opts: FrameWatchOptions = {}): FrameWatch {
  const windowMs = opts.windowMs ?? 1000
  const slowFps = opts.slowFps ?? 20
  const recoverFps = opts.recoverFps ?? 28
  const slowWindows = opts.slowWindows ?? 4
  const gapMs = opts.gapMs ?? 1000

  let last: number | null = null
  let windowStart: number | null = null
  let frames = 0
  let slowRun = 0
  let fastRun = 0
  let slow = false
  let pausedUntil = -Infinity

  const restartWindow = (now: number): void => {
    windowStart = now
    frames = 0
  }

  return {
    sample(now) {
      const prev = last
      last = now
      if (now < pausedUntil) { windowStart = null; return null }
      // A long gap is the tab being hidden (Chrome freezes the RAF), or a
      // one-off stall we already paused for. Either way it says nothing about
      // the scene's steady frame rate.
      if (prev === null || now - prev > gapMs || windowStart === null) {
        restartWindow(now)
        return null
      }
      frames++
      const elapsed = now - windowStart
      if (elapsed < windowMs) return null

      const fps = (frames * 1000) / elapsed
      restartWindow(now)
      if (fps < slowFps) { slowRun++; fastRun = 0 } else if (fps > recoverFps) { fastRun++; slowRun = 0 } else { slowRun = 0; fastRun = 0 }
      if (!slow && slowRun >= slowWindows) slow = true
      if (slow && fastRun >= 2) slow = false
      return { fps: Math.round(fps), slow }
    },
    pause(untilMs) {
      pausedUntil = Math.max(pausedUntil, untilMs)
      windowStart = null
    },
    reset() {
      last = null
      windowStart = null
      frames = 0
      slowRun = 0
      fastRun = 0
      slow = false
      pausedUntil = -Infinity
    },
  }
}

// ── Scene report ────────────────────────────────────────────────────────────

export interface SceneLayerStat {
  key: LayerKey
  /**
   * Triangles drawn (instances counted). 0 when failed; for a skipped layer,
   * what it WOULD have cost — the reason it was left out.
   */
  triangles: number
  /** Build time for this layer, ms. */
  ms: number
  status: 'ok' | 'failed' | 'skipped'
  /** Drawn, but only this far from the site, metres: the whole of it did not fit the budget. */
  reducedToM?: number
}

/**
 * What the last scene build produced, for the panel.
 *
 * Plain data — it crosses from geo-system (lazy chunk) into geoStore (eager),
 * and the store holds serializable state only.
 */
export interface SceneReport {
  phase: 'idle' | 'building' | 'ready'
  /** 0..1 while building; 1 when ready. */
  progress: number
  layers: SceneLayerStat[]
  /** Triangles in the scene now. */
  triangles: number
  /** Wall time of the last build, ms (includes the yields between layers). */
  buildMs: number
  budget: number
  tier: DeviceTier
  /** Whether the user lifted the budget for this session. */
  budgetLifted: boolean
  /**
   * WebGL contexts lost while the map was on. Each one halves the budget: a
   * lost context in map mode is almost always memory pressure from the scene.
   */
  contextLosses: number
  skipped: LayerKey[]
  failed: LayerKey[]
  /** The ski area drawn here, if there is one, and whether the ground is under its (illustrative) snow. */
  ski?: { pistes: number; lifts: number; winter: boolean }
  /**
   * A district block that follows the camera could not be fetched (OpenStreetMap
   * busy): that zone stays at the city cells' level for a minute.
   */
  districtBusy?: boolean
  /** Drawn from the basemap's tiles, the full answer not here (yet): it may still arrive. */
  thinCity?: boolean
  /** What a heavy model beside the map leaves of it (map-with-model); `reduced` is what can be seen to be less. */
  share?: { level: number; reduced: readonly import('./map-with-model').Reduced[]; why: 'model' | 'memory' | null }
  /**
   * How the Catastro source ended for this scene (T-361): `ok`, `pending`, or
   * the reason it is missing (`timeout`, `error`, `empty`, `no-cache`). Absent
   * when the plan did not ask for it.
   */
  catastro?: import('./catastro-source').CatastroStatus
}

/** Count of triangles, readable at panel scale: 845, 12.4 k, 1.2 M. */
export function formatTriangles(n: number): string {
  if (n < 1000) return String(Math.round(n))
  if (n < 1_000_000) return `${(n / 1000).toFixed(n < 10_000 ? 1 : 0)} k`
  return `${(n / 1_000_000).toFixed(1)} M`
}
