// ─── ModelRegistry ────────────────────────────────────────────────────────────
// Central in-memory registry for per-model non-serialisable data.
//
// WHY this exists instead of extending Zustand stores:
//   • ArrayBuffer and Map<number,string> are non-serialisable — they cannot be
//     reliably diff'd, devtools-logged, or persisted by Zustand middleware.
//   • The viewer owns the actual Three.js objects; the registry owns per-model
//     metadata that multiple subsystems (validator, export, sidebar) need to
//     read without going through the viewer API.
//   • Every entry is indexed by the same `modelId` string used in sceneStore,
//     so cross-referencing between stores is a single lookup.
//
// Lifecycle:
//   register()    — called by the loading system's commit (src/lib/loading/index.ts)
//                   after viewer.loadFragments() succeeds, before `model:loaded`.
//   unregister()  — called when a model is explicitly removed from the scene.
//   clear()       — called on navigate-to-landing (full reset).

import { createLogger } from './logger'

const log = createLogger('ModelRegistry')

// ── Types ─────────────────────────────────────────────────────────────────────

export interface ModelRegistryEntry {
  /** Stable scene-level ID. Same string used in sceneStore / validationStore. */
  modelId:       string
  /** Original filename for display and debugging. */
  fileName:      string
  /** Original IFC bytes — needed by the validator worker and IFC exporter.
   *  May be an empty ArrayBuffer if the model was loaded from OPFS cache
   *  without a persisted IFC backup (legacy entries). Callers must size-check. */
  ifcBuffer:     ArrayBuffer
  /** The person's own file, when it was opened from one: a heavy model is
   *  checked straight from it instead of from a copy (perf/from-disk.ts). */
  ifcFile?:      Blob | null
  /** OPFS cache key used to persist and retrieve the fragment binary. */
  opfsCacheKey:  string
  /** Map from IFC express ID → raw IFC type string (e.g. "IFCWALL").
   *  Populated by viewer.ts during setupLoadedModel.
   *  Lets the validator and UI resolve element types without re-querying the viewer. */
  expressIDToType: ReadonlyMap<number, string>
  loadedAt: number
  /** Object URL of a small still of this model (model list tile); revoked on unload. */
  thumbnailUrl?: string
}

// ── Internal store ────────────────────────────────────────────────────────────

const _registry = new Map<string, ModelRegistryEntry>()
const _listeners = new Set<() => void>()
let _version = 0
const _changed = () => { _version++; _listeners.forEach((fn) => fn()) }
const _revoke = (url?: string) => { if (url) try { URL.revokeObjectURL(url) } catch { /* not an object URL */ } }

// ── Public API ────────────────────────────────────────────────────────────────

export const modelRegistry = {

  /**
   * Register a newly loaded model.
   * Overwrites any previous entry with the same modelId (model reload path).
   */
  register(entry: ModelRegistryEntry): void {
    const prev = _registry.get(entry.modelId)
    if (prev) {
      log.warn(`Overwriting registry entry for "${entry.modelId}"`)
      if (prev.thumbnailUrl !== entry.thumbnailUrl) _revoke(prev.thumbnailUrl)
    }
    _registry.set(entry.modelId, entry)
    log.debug(`Registered "${entry.modelId}" (${_registry.size} total)`)
  },

  /**
   * Remove a model's registry entry.
   * Call AFTER the viewer has disposed the model geometry to avoid dangling refs.
   */
  unregister(modelId: string): void {
    _revoke(_registry.get(modelId)?.thumbnailUrl)
    const removed = _registry.delete(modelId)
    if (removed) {
      _changed()
      log.debug(`Unregistered "${modelId}" (${_registry.size} remaining)`)
    } else {
      log.warn(`unregister: unknown modelId "${modelId}"`)
    }
  },

  /**
   * Get the registry entry for a specific model.
   * Returns null (not throws) when the model is not registered.
   */
  get(modelId: string): ModelRegistryEntry | null {
    return _registry.get(modelId) ?? null
  },

  /** All registered entries, sorted oldest-first. */
  getAll(): ModelRegistryEntry[] {
    return [..._registry.values()].sort((a, b) => a.loadedAt - b.loadedAt)
  },

  /** Model IDs in load order (oldest first). */
  ids(): string[] {
    return modelRegistry.getAll().map((e) => e.modelId)
  },

  /**
   * Resolve an express ID to its IFC type and the owning model.
   * Searches ALL registered models — use when you don't know which model owns an ID.
   * Returns null if the ID is not found in any model.
   */
  findByExpressId(expressId: number): { type: string; modelId: string } | null {
    for (const entry of _registry.values()) {
      const type = entry.expressIDToType.get(expressId)
      if (type !== undefined) return { type, modelId: entry.modelId }
    }
    return null
  },

  /**
   * Get the IFC buffer for a specific model.
   * Returns null when the model is not registered or the buffer is empty (cache-only load).
   */
  getBuffer(modelId: string): ArrayBuffer | null {
    const entry = _registry.get(modelId)
    if (!entry) return null
    if (entry.ifcBuffer.byteLength === 0) return null
    return entry.ifcBuffer
  },

  /**
   * Get the expressID→type map for a specific model.
   * Returns null when the model is not registered.
   */
  getTypeMap(modelId: string): ReadonlyMap<number, string> | null {
    return _registry.get(modelId)?.expressIDToType ?? null
  },

  /**
   * Set a model's thumbnail (an object URL the registry now owns: the previous
   * one is revoked, and this one is revoked when the model goes). A model that
   * is not registered gets nothing and the URL is revoked at once.
   */
  setThumbnail(modelId: string, url: string): void {
    const e = _registry.get(modelId)
    if (!e) { _revoke(url); return }
    if (e.thumbnailUrl !== url) _revoke(e.thumbnailUrl)
    e.thumbnailUrl = url
    _changed()
  },

  /** Listen for thumbnail and membership changes (useSyncExternalStore). */
  subscribe(fn: () => void): () => void {
    _listeners.add(fn)
    return () => { _listeners.delete(fn) }
  },

  /** Bumps on every change `subscribe` reports. */
  version(): number {
    return _version
  },

  /** Number of currently registered models. */
  size(): number {
    return _registry.size
  },

  /**
   * Flush all entries. Called on navigate-to-landing (full scene reset).
   * Does NOT dispose Three.js geometry — the viewer is responsible for that.
   */
  clear(): void {
    for (const e of _registry.values()) _revoke(e.thumbnailUrl)
    _registry.clear()
    _changed()
    log.debug('Registry cleared')
  },
}
