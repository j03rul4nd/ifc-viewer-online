// ─── Splat layers in cinematics ───────────────────────────────────────────────
// Each open splat registers under the 'splat' role; follows the splat store so
// adding/removing a splat (un)registers it.

import { registerCinematicLayer, type Fadeable } from '../cinematic/tracks'
import { useSplatStore } from '../../stores/splatStore'
import { setSplatOpacity, setSplatRevealProgress } from './splat-registry'

export function splatFadeable(id: string): Fadeable {
  let snap: { opacity: number; reveal: number } | null = null
  const remember = () => {
    if (snap) return
    const e = useSplatStore.getState().layers.find((l) => l.id === id)
    snap = { opacity: e?.opacity ?? 1, reveal: e?.reveal ?? 1 }
  }
  return {
    setOpacity(v) { remember(); setSplatOpacity(id, v) },
    setRevealProgress(v) { remember(); setSplatRevealProgress(id, v) },
    restore() {
      if (!snap) return
      setSplatOpacity(id, snap.opacity)
      setSplatRevealProgress(id, snap.reveal)
      snap = null
    },
  }
}

const registered = new Map<string, () => void>()
let installed: (() => void) | null = null

function sync(ids: readonly string[]): void {
  const now = new Set(ids)
  for (const [id, off] of registered) if (!now.has(id)) { off(); registered.delete(id) }
  for (const id of now) if (!registered.has(id)) registered.set(id, registerCinematicLayer('splat', splatFadeable(id)))
}

/** Idempotent. Returns the uninstall function. */
export function installSplatCinematics(): () => void {
  if (installed) return installed
  sync(useSplatStore.getState().layers.map((l) => l.id))
  const unsub = useSplatStore.subscribe((s) => sync(s.layers.map((l) => l.id)))
  installed = () => {
    unsub()
    for (const off of registered.values()) off()
    registered.clear()
    installed = null
  }
  return installed
}
