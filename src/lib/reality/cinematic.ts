// ─── Reality layers in cinematics ─────────────────────────────────────────────
// Every RealityLayer in the scene registers itself for the cinematic timeline:
// its frustums (+ trajectory, hidden during a clip like the reference reels)
// under 'frustums', its sparse points (living points) under 'points'.
// Auto-registers on import and unregisters on remove.

import { registerCinematicLayer, type Fadeable } from '../cinematic/tracks'
import { livingPointsFadeable } from '../cinematic/living-points'
import { getRealityLayers, onRealityLayersChange } from './import'
import type { RealityLayer } from './reality-layer'

/** Frustums of one capture: fade + one-by-one reveal along the capture order (≥ 1 shown). */
export function frustumsFadeable(layer: RealityLayer): Fadeable {
  const n = layer.frustums.count
  let touched = false
  return {
    setOpacity(v) {
      touched = true
      layer.frustums.setOpacity(v)
      layer.trajectory?.setOpacity(0)
    },
    setRevealProgress(v) {
      touched = true
      layer.frustums.setRevealCount(Math.max(1, Math.ceil(Math.max(0, Math.min(1, v)) * n)))
    },
    restore() {
      if (!touched) return
      touched = false
      layer.frustums.setOpacity(1)
      layer.frustums.setRevealCount(n)
      layer.trajectory?.setOpacity(1)
      layer.trajectory?.setRevealSegments(n)
    },
  }
}

const registered = new Map<RealityLayer, Array<() => void>>()
let installed: (() => void) | null = null

function sync(): void {
  const now = new Set(getRealityLayers())
  for (const [layer, offs] of registered) {
    if (!now.has(layer)) { offs.forEach((f) => f()); registered.delete(layer) }
  }
  for (const layer of now) {
    if (registered.has(layer)) continue
    const offs = [registerCinematicLayer('frustums', frustumsFadeable(layer))]
    if (layer.points) offs.push(registerCinematicLayer('points', livingPointsFadeable(layer.points.object)))
    registered.set(layer, offs)
  }
}

/** Idempotent. Returns the uninstall function. */
export function installRealityCinematics(): () => void {
  if (installed) return installed
  sync()
  const off = onRealityLayersChange(sync)
  installed = () => {
    off()
    for (const offs of registered.values()) offs.forEach((f) => f())
    registered.clear()
    installed = null
  }
  return installed
}
