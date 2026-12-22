// ─── Timeline tracks: scalar keys driving opacity / reveal over time ──────────
// The integration point for every layer that can appear in a cinematic: IFC
// fragments, point clouds, Gaussian splats, capture frustums. Any of them
// implements `Fadeable` and registers under a role; templates animate roles.

import { applyEasing, clamp01, type EasingName } from './easing'

/** What a layer must implement to take part in a cinematic. */
export interface Fadeable {
  /** 0 = invisible, 1 = as authored. Called every rendered frame. */
  setOpacity(value: number): void
  /** Optional 0–1 progressive reveal (points densifying, frustums appearing one by one). */
  setRevealProgress?(value: number): void
  /** Optional 0–1 "densify": points grow toward their largest size. */
  setGrow?(value: number): void
  /** Put the layer back as it was before the cinematic. */
  restore?(): void
  /** Optional: resolves once lazy assets (photo thumbnails…) are in; recorders wait on it before frame 0. */
  ready?(): Promise<void>
}

/**
 * Roles templates animate. Other tasks register into these. 'model' is a clean
 * model derived from a scan (reality/scan-model), fitted on that scan.
 */
export type LayerRole = 'ifc' | 'points' | 'splat' | 'frustums' | 'epochA' | 'epochB' | 'model'

export const LAYER_ROLES: readonly LayerRole[] = ['ifc', 'points', 'splat', 'frustums', 'epochA', 'epochB', 'model']

export interface ScalarKey {
  /** Seconds from the start of the sequence. */
  t: number
  v: number
  /** Easing of the segment that ENDS at this key. Default 'smooth'. */
  ease?: EasingName
}

export type Channel = 'opacity' | 'reveal' | 'grow'

export interface LayerTrack {
  role: LayerRole
  channel: Channel
  keys: ScalarKey[]
}

/** Value of a key track at time t: held before the first and after the last key. */
export function valueAt(keys: readonly ScalarKey[], t: number): number {
  if (keys.length === 0) return 1
  if (t <= keys[0].t) return keys[0].v
  const last = keys[keys.length - 1]
  if (t >= last.t) return last.v
  let i = 0
  while (i < keys.length - 2 && t >= keys[i + 1].t) i++
  const a = keys[i], b = keys[i + 1]
  const span = b.t - a.t
  const p = span <= 0 ? 1 : clamp01((t - a.t) / span)
  return a.v + (b.v - a.v) * applyEasing(b.ease ?? 'smooth', p)
}

export type LayerRegistry = Partial<Record<LayerRole, Fadeable[]>>

/** Drive every registered layer to its track value at time t. Unknown roles are skipped. */
export function applyTracks(tracks: readonly LayerTrack[], layers: LayerRegistry, t: number): void {
  for (const tr of tracks) {
    const list = layers[tr.role]
    if (!list?.length) continue
    const v = clamp01(valueAt(tr.keys, t))
    for (const l of list) {
      if (tr.channel === 'opacity') l.setOpacity(v)
      else if (tr.channel === 'grow') l.setGrow?.(v)
      else l.setRevealProgress?.(v)
    }
  }
}

/** Roles that have at least one layer. */
export function presentRoles(layers: LayerRegistry): Set<LayerRole> {
  return new Set(LAYER_ROLES.filter((r) => (layers[r]?.length ?? 0) > 0))
}

// ── Global registry: other features plug their layers in here ──────────────────

const external = new Map<LayerRole, Set<Fadeable>>()

/** Register a layer for cinematics (splat, frustums…). Returns the unregister function. */
export function registerCinematicLayer(role: LayerRole, layer: Fadeable): () => void {
  let set = external.get(role)
  if (!set) { set = new Set(); external.set(role, set) }
  set.add(layer)
  return () => { external.get(role)?.delete(layer) }
}

/** Snapshot of the externally registered layers, merged into `base`. */
export function withRegisteredLayers(base: LayerRegistry): LayerRegistry {
  const out: LayerRegistry = { ...base }
  for (const [role, set] of external) {
    if (set.size) out[role] = [...(out[role] ?? []), ...set]
  }
  return out
}
