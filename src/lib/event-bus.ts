// ─── Typed Event Bus — Observer Pattern ──────────────────────────────────────
// Decouples producers (loader, validator) from consumers (UI, other stores)
// without them needing direct references to each other.
//
// Usage — emit:
//   appBus.emit('model:loaded', { modelInfo, fromCache, cacheKey })
//
// Usage — subscribe (outside React):
//   const off = appBus.on('validation:complete', ({ result }) => ...)
//   off() // unsubscribe
//
// Usage — subscribe (inside React): use the useAppEvent hook instead.

import type { ModelInfo, ValidationResult, EditorCommand } from '../types'
import { createLogger } from './logger'

const log = createLogger('EventBus')

// ── App-level event map ────────────────────────────────────────────────────────
// Every event and its payload type is declared here — the compiler enforces
// that emitters and subscribers agree on the shape.

// ── SDK command payloads ──────────────────────────────────────────────────────
// The embed bridge in App.tsx owns the postMessage protocol, but Map mode and
// the Sun & Moon study are orchestrated inside their panels (location
// resolution, tile providers, consent) — logic that would have to be duplicated
// to drive them from App. So the bridge emits a command on the bus and the
// panel that already knows how executes it, acknowledging through `done`.
// No listener (feature flag off, or no model yet) = no ack, which the bridge
// reports back to the host as a plain error instead of hanging.

/** `sdk:solar` — drive the Sun & Moon study. Omitted fields are left alone. */
export interface SdkSolarCommand {
  /** Start (true) or stop (false) the study. */
  active?: boolean
  /** Site-local date, `YYYY-MM-DD` or evergreen `MM-DD`. */
  date?: string
  /** Site-local time, `HH:MM`. */
  time?: string
  moon?: boolean
  sky?: boolean
  quality?: 'standard' | 'high'
  /** Site location to use when the IFC carries no georeference. */
  location?: { lat: number; lon: number }
  done?: (ok: boolean, error?: string) => void
}

/** `sdk:site` — drive Map mode (site context). Omitted fields are left alone. */
/** The error a `sdk:site` command ends with when the visitor declines the map. */
export const MAP_CONSENT_DECLINED = 'map-consent-declined'

export interface SdkSiteCommand {
  enabled?: boolean
  terrain?: boolean
  buildings?: boolean
  /** Per-kind OSM feature layers, e.g. `{ water: true, tree: false }`. */
  layers?: Record<string, boolean>
  /** Surrounding-facade fidelity. `showcase` also downloads the authored props. */
  detail?: 'simple' | 'detailed' | 'showcase'
  /** Terrain relief style. */
  terrainStyle?: 'imagery' | 'shaded' | 'hypsometric' | 'slope' | 'ecosystem'
  /** Vertical exaggeration multiplier for the terrain (1–3). */
  exaggeration?: number
  /** Decorative cars and trains. */
  vehicles?: boolean
  /** Underground view: `surface`, `xray` (see-through ground) or `cut` (pit over the model). */
  subsurface?: 'surface' | 'under' | 'xray' | 'cut'
  /** Basemap id (lib/geo/providers); only sources free of terms to accept. */
  basemap?: string
  /** Mark buried models and OSM metro/tunnels on the ground ("from above"). */
  subsurfaceMarkers?: boolean
  /** App only (the search box): put the active model at this point by hand. */
  placeAt?: { lat: number; lon: number }
  /** App only: open the own-source form with this address filled in. Nothing is saved until the user does. */
  customSource?: string
  /** App only (a saved scene): where the active model stands, for this session. Nothing that is saved changes. */
  placement?: { lat: number; lon: number; rotationDeg: number; heightOffsetM: number }
  /** App only (a saved scene): how loud the surroundings are, and the fine tuning of the look. */
  tone?: 'natural' | 'neutral'
  tuning?: { exposure?: number; glow?: number }
  /** App only (a saved scene): the light over the relief as it was, after the look, that puts the one of today. */
  relief?: Partial<import('./geo/geo-types').TerrainLook>
  /** Art direction (map-look MAP_LOOKS id): the map comes up in this look. */
  look?: string
  /** Once the scene is built, play a time-of-day transition to this look. */
  lookTo?: string
  /** Duration of that transition, ms (default 6000). */
  lookDurationMs?: number
  done?: (ok: boolean, error?: string) => void
}

/**
 * `sdk:pointcloud` — load and tune point clouds. Same delegation reason as the
 * two above: the loader needs the viewer's PointCloudSystem, the model bounds
 * to align against, and the alignment ladder — all of which live in the panel.
 */
/**
 * Import and place a 3D model from the embed bridge.
 *
 * `files` is a LIST because two of the three formats need one: a .gltf points at
 * its .bin and its images, an .obj at its .mtl. Sending only the entry file gets
 * the host grey geometry, which is the failure that makes the import pointless.
 */
export interface SdkMeshCommand {
  action: 'add' | 'remove' | 'clear' | 'visible' | 'frame' | 'placement' | 'upAxis' | 'unit'
  /** `add`: the model and everything it references. */
  files?: File[]
  /** `remove` / `visible` / `frame` / placement: which import. Omit for the active one. */
  meshId?: string
  visible?: boolean
  /** `placement`: a partial manual offset, merged over what is there. */
  placement?: Record<string, unknown>
  /** `upAxis`: which axis the SOURCE treats as up. Ignored for glTF, which declares it. */
  upAxis?: 'y' | 'z'
  /** `unit`: source unit → metre. 1, 0.01, 0.001, 0.3048. */
  unitScale?: number
  /** Resolves with the new id on `add`, or rejects with a reason. */
  done?: (ok: boolean, errorOrId?: string) => void
}

export interface SdkPointCloudCommand {
  action: 'add' | 'remove' | 'clear' | 'visible' | 'display' | 'frame' | 'inspect'
    | 'placement' | 'upAxis' | 'replay'
  /** `add`: the scan itself. A File so the readers can stream slices of it. */
  file?: File
  /**
   * `add`: the URL the bytes were fetched from, when they were. This is the
   * scan's identity across sessions — a File wrapped around downloaded bytes
   * carries the fetch time as its lastModified, so it has no stable one of its
   * own, and anything keyed by it (saved offsets, saved proj4, the decoded-node
   * cache) would miss every time.
   */
  sourceUrl?: string
  /** `remove` / `visible` / `frame`: which cloud. */
  cloudId?: string
  visible?: boolean
  /** `display`: partial patch over the shared display settings. */
  display?: Record<string, unknown>
  /** Points drawn per frame at density 1. */
  renderBudget?: number
  /**
   * `placement`: a partial manual offset — position, yaw, the two levelling
   * angles, scale. Merged over whatever is there, then persisted per file.
   */
  placement?: Record<string, unknown>
  /**
   * `upAxis`: which axis the SOURCE treats as up. Correcting this re-runs the
   * whole alignment rather than patching the transform, because the up axis
   * feeds the bounding-box comparisons the local rung makes.
   */
  upAxis?: 'y' | 'z'
  /**
   * `inspect`: arm (default) or disarm click-to-read on the scan. Picks are
   * reported to the host through the `pointcloud-picked` event.
   */
  inspect?: boolean
  /** `replay`: bundled temporal showcase to start. Defaults to the pavilion. */
  replayId?: string
  /** `add` resolves with the new cloud's id so the host can address it. */
  done?: (ok: boolean, errorOrId?: string) => void
}

/**
 * `sdk:cover` — drive Cover Studio. Its document, capture pipeline and
 * exporters all live in the (lazy) modal, so the bridge hands it the command.
 */
export interface SdkCoverCommand {
  action: 'apply' | 'export' | 'state'
  /** `apply`: a quick-start recipe to run first (captures the views it needs). */
  recipe?: string
  template?: string
  format?: string
  /** A stock palette id, or 'image' / 'image-dark'. */
  palette?: string
  /** Title, subtitle, client, location, date, studio, tagline, concept. */
  text?: Record<string, string>
  /** `export`: file type. */
  type?: 'png' | 'jpeg' | 'pdf' | 'pptx' | 'zip'
  /** `export` png/jpeg: which slide, 0-based. */
  slide?: number
  done?: (ok: boolean, error?: string, data?: unknown) => void
}

/** Internal/embed command used by article demos to start the bundled IFC + video scene. */
export interface SdkVideoCommand {
  action: 'demo'
  done?: (ok: boolean, error?: string) => void
}

/**
 * Load-job lifecycle, bridged from the loading manager (src/lib/loading). One
 * `jobId` per job, the way validation events carry a `runId`. These are for
 * code that reacts to loads (analytics, SDK relays, tests); the UI reads the
 * loading store instead, which is already throttled and diffed.
 *
 * `model:loaded` keeps its exact payload and timing — it still fires after the
 * registry and modelStore hold the model and before sceneStore does — and
 * `load:completed` follows it for the same job.
 */
export interface LoadJobEventBase {
  jobId: string
  kind: string
  fileName: string
  batchId: string | null
  requestId: string | null
}

export type AppEventMap = {
  'model:loaded':           { modelInfo: ModelInfo; fromCache: boolean; cacheKey: string; modelId: string }
  'model:cleared':          void
  /** A model left the scene (user, SDK or reset of one model). */
  'model:removed':          { modelId: string }
  /** Select an element and show its row in the model tree. */
  'element:reveal':         { modelId: string; expressId: number }
  /** Isolating this would have left the scene empty, so nothing was isolated. */
  'isolate:empty':          { reason: 'noShape' | 'modelHidden' }
  'load:queued':            LoadJobEventBase & { sizeBytes: number; priority: number; origin: string }
  'load:started':           LoadJobEventBase
  'load:phase':             LoadJobEventBase & { phase: string }
  'load:progress':          LoadJobEventBase & { fraction: number; phase: string | null }
  'load:completed':         LoadJobEventBase & { resultId: string; fromCache: boolean; durationMs: number }
  'load:failed':            LoadJobEventBase & { code: string; phase: string | null; autoRetryable: boolean; userRetryable: boolean }
  'load:cancelled':         LoadJobEventBase & { phase: string | null }
  'load:batch-settled':     { batchId: string; name: string; loaded: number; failed: number; cancelled: number }
  /** Nothing is loading any more (background enrichment may still run). */
  'load:idle':              void
  'validation:started':     { runId: string }
  'validation:progress':    { runId: string; progress: number }
  'validation:complete':    { runId: string; result: ValidationResult; durationMs: number }
  'validation:failed':      { runId: string; error: string }
  'editor:command-applied': { command: EditorCommand }
  'editor:undone':          { command: EditorCommand }
  'editor:redone':          { command: EditorCommand }
  'editor:history-cleared': void
  'cache:saved':            { key: string; sizeBytes: number }
  'cache:deleted':          { key: string }
  'bcf:imported':           { topicCount: number }
  'bcf:exported':           { topicCount: number }
  'ui:open-legend':         void
  'capture:started':        { mode: 'replay' }
  'capture:ready':          { kind: 'screenshot' | 'clip'; durationSec?: number }
  'capture:exported':       { format: 'png' | 'webm' | 'mp4' | 'gif' | 'pdf' | 'pptx'; target: 'download' | 'clipboard' | 'share' }
  'tour:started':           { tourId: string; createdFrom: 'auto' | 'manual'; steps: number }
  'tour:step-changed':      { tourId: string; index: number; total: number }
  'tour:completed':         { tourId: string }
  'ui:client-mode-toggled': { enabled: boolean }
  'sdk:solar':              SdkSolarCommand
  'sdk:site':               SdkSiteCommand
  'sdk:pointcloud':         SdkPointCloudCommand
  'sdk:video':              SdkVideoCommand
  'sdk:mesh':               SdkMeshCommand
  'sdk:cover':              SdkCoverCommand
}

// ── Core bus class ─────────────────────────────────────────────────────────────

type Handler<T>  = (payload: T) => void
type AnyHandler  = Handler<unknown>

export class TypedEventBus<M extends Record<string, unknown>> {
  private readonly _listeners = new Map<keyof M, Set<AnyHandler>>()

  /**
   * Is anyone subscribed to this event yet?
   *
   * Needed because the panels that serve `sdk:*` commands are lazy AND gated on
   * a loaded model, so a host command can easily arrive before its handler
   * exists. Emitting into the void would look like a silent failure; retrying
   * blindly would double-execute a command like `add`. Asking first makes the
   * wait explicit and side-effect free.
   */
  hasListeners(event: keyof M): boolean {
    return (this._listeners.get(event)?.size ?? 0) > 0
  }

  /**
   * Subscribe to an event.
   * @returns An unsubscribe function — call it to stop listening.
   */
  on<K extends keyof M>(event: K, handler: Handler<M[K]>): () => void {
    let set = this._listeners.get(event)
    if (!set) { set = new Set(); this._listeners.set(event, set) }
    set.add(handler as AnyHandler)
    log.debug('Subscribed:', String(event), `(${set.size} listeners)`)
    return () => this.off(event, handler)
  }

  off<K extends keyof M>(event: K, handler: Handler<M[K]>): void {
    const set = this._listeners.get(event)
    if (set) {
      set.delete(handler as AnyHandler)
      log.debug('Unsubscribed:', String(event), `(${set.size} listeners)`)
    }
  }

  /**
   * Emit an event to all current subscribers.
   * Handler exceptions are caught and logged — one failing listener
   * does not prevent the rest from receiving the event.
   */
  emit<K extends keyof M>(event: K, payload: M[K]): void {
    const set = this._listeners.get(event)
    if (!set?.size) return
    log.debug('Emitting:', String(event), `(${set.size} listeners)`)
    for (const handler of set) {
      try {
        handler(payload)
      } catch (err) {
        log.error(`Handler threw for "${String(event)}":`, err)
      }
    }
  }

  /**
   * Subscribe and automatically unsubscribe after the first fire.
   * @returns An unsubscribe function for early cancellation.
   */
  once<K extends keyof M>(event: K, handler: Handler<M[K]>): () => void {
    const off = this.on(event, (payload) => { off(); handler(payload) })
    return off
  }

  /**
   * Wait for an event to fire, resolving the promise with the payload.
   * Optionally cancel with an AbortSignal.
   */
  next<K extends keyof M>(event: K, signal?: AbortSignal): Promise<M[K]> {
    return new Promise((resolve, reject) => {
      if (signal?.aborted) { reject(new DOMException('Aborted', 'AbortError')); return }
      const off = this.once(event, resolve)
      signal?.addEventListener('abort', () => { off(); reject(new DOMException('Aborted', 'AbortError')) }, { once: true })
    })
  }

  /** Remove all listeners — useful for test teardown. */
  clear(): void {
    this._listeners.clear()
    log.debug('All listeners cleared')
  }

  /** Number of listeners for a specific event (useful for tests/debugging). */
  listenerCount<K extends keyof M>(event: K): number {
    return this._listeners.get(event)?.size ?? 0
  }
}

// ── Application singleton ─────────────────────────────────────────────────────

export const appBus = new TypedEventBus<AppEventMap>()
