// ─── basemap-engine ───────────────────────────────────────────────────────────
// BasemapEngine seam (plan §3.4) + the 3d-tiles-renderer implementation (T7).
// Everything engine-specific lives behind this interface: replacing the tile
// engine (e.g. with a hand-rolled SimpleQuadtreeBasemap) touches ONLY this file.
//
// ── T0 DECISION BLOCK (pinned against 3d-tiles-renderer@0.4.28) ───────────────
// • Plugin combo: GeneratedSurfacePlugin({ shape:'planar', center:true,
//   applyOverlayTexture:true }) + XYZTilesOverlay({ url, levels, tileDimension,
//   projection:'EPSG:3857' }). XYZTilesPlugin is DEPRECATED in this version
//   (its constructor console-warns to use exactly this combo).
// • Units/axes: planar tiles live in NORMALIZED mercator space — the whole
//   world spans exactly 1×1 centred at the origin, X = east, Y = north,
//   plane normal +Z. Matches geo-math.latLonToNormalized 1:1. The caller
//   (geo-system) applies the GeoRootTransform (tilt −π/2, yaw, ×WORLD·cosφ₀).
// • Vertex locality (§4.7) VERIFIED in source (_createPlanarMesh):
//   PlaneGeometry(2sx, 2sy) with mesh.position = tile centre → max |vertex
//   attribute| < 1; mercator-scale magnitudes exist only in Object3D matrices
//   (JS doubles), never in float32 vertex buffers.
// • Per-frame: caller drives update() from its own RAF — this OBC version
//   exposes no renderer per-frame event; one-frame-late LOD is imperceptible.
// • Camera: setCamera + setResolutionFromRenderer; MUST be re-called after
//   OrthoPerspectiveCamera projection swaps (handled by geo-system via
//   world.camera.projection.onChanged) or LOD silently freezes.
// ────────────────────────────────────────────────────────────────────────────────

import * as THREE from 'three'
import { TilesRenderer } from '3d-tiles-renderer'
import {
  GeneratedSurfacePlugin,
  XYZTilesOverlay,
  UnloadTilesPlugin,
  TilesFadePlugin,
} from '3d-tiles-renderer/plugins'
import { createLogger } from '../logger'
import { probeEnvironment } from '../loading/resource-policy'
import { isLowMemoryDevice, tileLruMax } from './scene-budget'
import type { MapProvider } from './geo-types'
import {
  errorTargetFor, lodResolution, stylePixelScale,
  type BasemapQuality, type LodResolution, type TileFormat,
} from './basemap/tile-quality'
import { createVectorOverlay, VECTOR_TILE_PX } from './basemap/vector-overlay'
import { createScreenLabelLayer, setLabelHorizonFactor, setLabelKeepBonus, type ScreenLabelLayer } from './basemap/screen-labels'
import { createCovers, type Cover } from './basemap/screen-covers'
import { getSceneMapStyle } from './basemap/map-styles'
import { sampleCoarseN } from './coarse-dem'
import { TILE_NATURE, setNatureStyle } from './natural-ground-shader'
import { createTileLiftQueue } from './basemap/tile-lift-queue'
import { createReliefBoundsPlugin, displaceTileScene, type TileRelief } from './basemap/tile-displace'
import { gatedFetch, isNetOffline } from './net-gate'
import { fromFragment, viaFragment } from './tile-template'
import { FAR_GROUND_ORDER } from './road-structures'

const log = createLogger('Basemap')

// Tunables (plan T7). The error target is no longer a constant: it comes from
// tile-quality.errorTargetFor and is measured in DEVICE pixels — see the
// diagnosis at the top of basemap/tile-quality.ts for why the old CSS-pixel
// target of 6 made every tile look pixelated.
const MB = 1024 * 1024

/**
 * How much of the streamed map a tab may keep. 3d-tiles-renderer keeps
 * 0.3–0.4 GB of tiles by default before it frees any. On an iPhone that came
 * on top of a scene's models: in the Barcelona tour, the step that brings the
 * camera down to street level streamed ~130 new tiles, and iOS killed the tab.
 * Safari then reloads it, so the tour could never get past that step. On a
 * phone the map keeps a fraction of that and evicts it sooner.
 */
export function basemapBudget(mobile: boolean): {
  minTiles: number; maxTiles: number; minBytes: number; maxBytes: number; unloadBytes: number; fadeOutTiles: number
} {
  return mobile
    ? { minTiles: 24, maxTiles: 120, minBytes: 48 * MB, maxBytes: 96 * MB, unloadBytes: 64 * MB, fadeOutTiles: 40 }
    : { minTiles: 50, maxTiles: 300, minBytes: 300 * MB, maxBytes: 400 * MB, unloadBytes: 256 * MB, fadeOutTiles: 120 }
}
const BUDGET = basemapBudget(probeEnvironment().mobile)
/** Tile LRU ceiling: 80 on low-memory mobile (iOS tab-kill budget), else BUDGET. */
const LRU_MAX_TILES = Math.min(BUDGET.maxTiles, tileLruMax())
/** Tile LOD planned at DPR 1 on low-memory mobile. */
const LOW_MEMORY = isLowMemoryDevice()
const UNLOAD_DELAY_MS = 3_000
/** What the tile renderer says when the picture changes ('needs-render': every step of a fade). */
const CHANGE_EVENTS = ['load-model', 'dispose-model', 'tile-visibility-change', 'needs-render'] as const
/** Main-thread time a frame may give to laying tiles under the water. */
const LIFT_BUDGET_MS = 4
const eye = new THREE.Vector3()
/** The relief alone, without what lies on it: that part follows in the queue. */
const bare = (r: TileRelief | null): TileRelief | null => r && { ...r, ground: null }
/** A tile shows a frame or two after it says so. */
const CHANGE_MS = 120
/** Rolling tile-outcome window for the degraded signal. */
const FAIL_WINDOW = 20
const FAIL_MIN_SAMPLES = 10
const FAIL_RATIO = 0.5
/** resetFailedTiles backoff schedule (capped retries per provider session). */
const RETRY_DELAYS_MS = [2_000, 8_000, 30_000]

export interface BasemapEngine {
  /**
   * Stable container for the streamed tiles, in NORMALIZED planar space
   * (1×1 mercator world, X east / Y north / +Z normal). The caller parents
   * this under the geoRoot and applies the GeoRootTransform there.
   */
  readonly group: THREE.Group
  /** Begin streaming tiles from a provider. Replaces any active provider. */
  setProvider(provider: MapProvider): void
  /** Register the active camera used for LOD/visibility selection. */
  setCamera(camera: THREE.Camera): void
  /**
   * Update the per-camera resolution (call on resize and projection swap).
   * `density` is the pixel ratio to plan for, when it is not the renderer's own.
   */
  setResolution(camera: THREE.Camera, renderer: THREE.WebGLRenderer, density?: () => number): void
  /** Per-frame tick — schedules tile loads and LOD selection. */
  update(): void
  /**
   * Clip a rectangular hole out of the flat basemap tiles (world-space planes,
   * intersection mode). Used while the 3D terrain patch is active so valleys
   * BELOW the ground plane aren't occluded by the flat tiles. Pass null to
   * restore the full basemap. Survives provider swaps.
   */
  setHole(planes: THREE.Plane[] | null): void
  /**
   * Lift the tiles onto the city's coarse relief (tile-displace, WP2), or lay
   * them flat again with null. Survives provider swaps. Vertical exaggeration
   * is the caller's: scale `group` on z.
   */
  setRelief(relief: TileRelief | null): void
  /** License strings for everything currently displayed. */
  getAttributions(): string[]
  /** Rough texture memory estimate for the memory HUD. */
  getGpuBytesEstimate(): number
  /**
   * Detail level of the basemap. `high`/`balanced` ask for a texel of ~1–2
   * device pixels; `economy` trades sharpness for tiles when the view is slow.
   */
  /**
   * Multiply every tile (and the underlay) by a colour. The tiles are unlit
   * images, so without this a night look would keep a noon-bright ground under
   * a moonlit city. '#ffffff' = untouched.
   */
  setTint(hex: string): void
  setQuality(q: BasemapQuality): void
  /** Part of the tile cache's usual size it may use (map-with-model). Tiles on screen are never dropped. */
  setCacheShare(part: number): void
  /** Tiles or names arrived or are fading: draw every frame. */
  isChanging(): boolean
  getQuality(): BasemapQuality
  /**
   * World boxes the place names must stay off (the loaded models). Asked every
   * frame names are placed; the caller caches.
   */
  setLabelKeepOut(boxes: (() => readonly THREE.Box3[]) | null): void
  /** World Y of the ground the names stand on (null where there is no relief). */
  setLabelGround(groundAt: ((x: number, z: number) => number | null) | null): void
  /** Tell the names when a frame is for a clip or a picture: panels over the page do not count then. */
  setCapturing(is: () => boolean): void
  /** Fired when the tile failure ratio crosses/clears the degraded threshold. */
  onDegraded: ((degraded: boolean) => void) | null
  dispose(): void
}

/**
 * The colour a provider's land mostly is — what the underlay shows while
 * tiles stream. Vector styles say it exactly; rasters are approximated.
 */
export function groundColorFor(p: MapProvider): string {
  if (p.vector) return getSceneMapStyle(p.vector.styleId).palette.background
  switch (p.kind) {
    case 'satellite': return '#3d4238'
    case 'topo': return '#eef0e4'
    case 'streets': return '#f2efe9'
    default: return '#e9e9e7'
  }
}

export function createBasemapEngine(): BasemapEngine {
  const group = new THREE.Group()
  group.name = 'basemap-engine'

  // ── Ground underlay ───────────────────────────────────────────────────────
  // The whole 1×1 mercator world as one plane in the map's own land colour,
  // drawn before any tile, any model and any opening, and never writing depth. Until the first tiles
  // arrive — and wherever one is still on its way — the ground reads as
  // "map, not yet detailed" instead of the black sky showing through holes.
  // One quad: it costs nothing, and its precision does not matter because it
  // is never depth-tested against the tiles it sits under.
  const underlay = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ color: 0xf1f0ec, depthWrite: false }),
  )
  underlay.name = 'basemap-underlay'
  underlay.renderOrder = FAR_GROUND_ORDER
  underlay.frustumCulled = false
  // Not a pick target: measuring or selecting must never land on a stand-in.
  underlay.raycast = () => {}
  group.add(underlay)

  /** The provider's land colour before the look's tint is applied. */
  const underlayBase = new THREE.Color(0xf1f0ec)

  let tiles: TilesRenderer | null = null
  let cacheShare = 1
  const fitCache = (t: TilesRenderer): void => {
    t.lruCache.minSize = Math.round(BUDGET.minTiles * cacheShare)
    t.lruCache.maxSize = Math.round(LRU_MAX_TILES * cacheShare)
    t.lruCache.minBytesSize = BUDGET.minBytes * cacheShare
    t.lruCache.maxBytesSize = BUDGET.maxBytes * cacheShare
  }
  let provider: MapProvider | null = null
  let camera: THREE.Camera | null = null
  let renderer: THREE.WebGLRenderer | null = null
  let pixelRatio = (): number => 1
  let disposed = false
  /** When the tiles last said the picture changes. */
  let changedAt = -Infinity
  let quality: BasemapQuality = 'balanced'
  /** Screen-space place names (vector providers only), and their overlay. */
  let labels: ScreenLabelLayer | null = null
  let labelOverlay: { regionKeyOfTexture?: (tex: unknown) => string | undefined } | null = null
  let labelKeepOut: (() => readonly THREE.Box3[]) | null = null
  let labelGround: ((x: number, z: number) => number | null) | null = null
  /** What of the canvas is under the interface; names keep off it. */
  let covers: (() => readonly Cover[]) | null = null
  let capturing = (): boolean => false
  const viewportCss = new THREE.Vector2()
  const tint = new THREE.Color(1, 1, 1)
  /** Last resolution handed to the tiles — re-sent only when it changes. */
  let lod: LodResolution | null = null
  const cssSize = new THREE.Vector2()

  const format = (): TileFormat => (provider?.vector ? 'vector' : 'raster')
  const errorTarget = (): number => errorTargetFor(quality, format())

  /** Active hole planes (applied to every current + future tile material). */
  let holePlanes: THREE.Plane[] | null = null
  /** Relief the tiles stand on (WP2) and the plugin that sizes their boxes. */
  let relief: TileRelief | null = null
  /** Tiles waiting to follow what is laid on the ground (tile-ground). */
  const lifts = createTileLiftQueue((scene) => displaceTileScene(scene, relief))
  let reliefBounds: ReturnType<typeof createReliefBoundsPlugin> | null = null

  // ── Degraded signal ───────────────────────────────────────────────────────────
  // Rolling window of recent tile outcomes (true = failed). 3d-tiles-renderer
  // does not retry failed tiles by itself — resetFailedTiles() re-queues them,
  // which we schedule with a capped backoff before flagging degradation.
  let outcomes: boolean[] = []
  let degraded = false
  let retryAttempt = 0
  let retryTimer: ReturnType<typeof setTimeout> | null = null

  const api: BasemapEngine = {
    group,
    onDegraded: null,

    setProvider(next) {
      if (disposed) return
      provider = next
      rebuild()
    },

    setCamera(cam) {
      if (disposed || camera === cam) return
      if (tiles && camera) tiles.deleteCamera(camera)
      camera = cam
      if (tiles) tiles.setCamera(cam)
      lod = null // force a resolution push for the new camera
      syncResolution()
    },

    setResolution(cam, r, density) {
      if (disposed) return
      if (renderer !== r && typeof document !== 'undefined') covers = createCovers(r.domElement)
      renderer = r
      pixelRatio = density ?? (() => r.getPixelRatio())
      if (camera === cam) { lod = null; syncResolution() }
    },

    update() {
      if (disposed || !tiles || !camera) return
      if (lifts.size > 0) {
        const at = tiles.group.worldToLocal(eye.setFromMatrixPosition(camera.matrixWorld))
        // A capture waits for nobody: it gets the finished ground.
        if (lifts.run(capturing() ? Infinity : LIFT_BUDGET_MS, at.x, at.y)) changedAt = performance.now()
      }
      // Every frame, because nothing else tells us: side panels opening, the
      // window resizing and a drag to a monitor with another DPR all change
      // the canvas without a projection swap. Two reads and a compare.
      syncResolution()
      tiles.update()
      updateLabels()
    },

    setCacheShare(part) { cacheShare = part; if (tiles) fitCache(tiles) },
    setQuality(q) {
      if (quality === q) return
      quality = q
      if (tiles) tiles.errorTarget = errorTarget()
      log.debug(`basemap quality → ${q} (errorTarget ${errorTarget()} device px)`)
    },

    getQuality() { return quality },

    isChanging() { return !!labels?.fading || performance.now() - changedAt < CHANGE_MS },

    setLabelKeepOut(boxes) { labelKeepOut = boxes },

    setCapturing(is) { capturing = is },

    setLabelGround(groundAt) { labelGround = groundAt },

    setTint(hex) {
      tint.set(hex)
      if (tiles) tiles.forEachLoadedModel((scene) => applyTint(scene))
    },

    setHole(planes) {
      holePlanes = planes
      applyHoleToScene(underlay)
      if (!tiles) return
      tiles.forEachLoadedModel((scene) => applyHoleToScene(scene))
    },

    setRelief(next) {
      const same = !!next && !!relief && next.dem === relief.dem && next.anchorM === relief.anchorM
        && next.metresToN === relief.metresToN && next.lodDatumM === relief.lodDatumM
      relief = next
      lifts.clear()
      if (!tiles) return
      if (!same) {
        reliefBounds?.setRelief(relief, tiles as never)
        tiles.forEachLoadedModel((scene) => displaceTileScene(scene, bare(relief)))
      }
      if (relief?.ground) tiles.forEachLoadedModel((scene) => lifts.add(scene))
    },

    getAttributions() {
      const out: string[] = []
      if (provider) out.push(provider.attribution)
      return out
    },

    getGpuBytesEstimate() {
      if (!tiles || !provider) return 0
      // RGBA + ~33% mipmap overhead per resident tile texture.
      const dim = provider.vector ? VECTOR_TILE_PX : provider.tileDimension
      const perTile = dim * dim * 4 * 1.33
      return Math.round(tiles.activeTiles.size * perTile)
    },

    dispose() {
      disposed = true
      teardown()
      underlay.geometry.dispose()
      ;(underlay.material as THREE.Material).dispose()
      api.onDegraded = null
    },
  }

  function rebuild(): void {
    teardown()
    if (!provider) return

    const p = provider
    labels = p.vector ? createScreenLabelLayer() : null
    if (import.meta.env.DEV) {
      ;(globalThis as Record<string, unknown>).__screenLabels = {
        debug: () => labels?.debug(visibleRegionKeys()),
        visible: () => [...visibleRegionKeys()].slice(0, 3),
        setHorizonFactor: setLabelHorizonFactor,
        setKeepBonus: setLabelKeepBonus,
      }
    }
    underlayBase.set(groundColorFor(p))
    setNatureStyle(TILE_NATURE, p.vector?.styleId ?? null)
    ;(underlay.material as THREE.MeshBasicMaterial).color.copy(underlayBase).multiply(tint)
    const overlay = p.vector
      ? createVectorOverlay({
        tileJsonUrl: p.vector.tileJsonUrl,
        styleId: p.vector.styleId,
        getPixelScale: () => stylePixelScale(lod?.effectiveDpr ?? 1, errorTarget()),
        getLanguage: () => (typeof document !== 'undefined' && document.documentElement.lang) || 'en',
        labels: labels ?? undefined,
      })
      : new XYZTilesOverlay({
        url: viaFragment(p.urlTemplate),
        preprocessURL: fromFragment,
        levels: p.maxZoom + 1,
        tileDimension: p.tileDimension,
        projection: 'EPSG:3857',
      })

    // Offline fidelity profile (T-359a): the raster overlay asks the gate, so
    // a tile not already in the renderer's LRU stays a hole instead of a request.
    if (!p.vector) {
      const o = overlay as unknown as { fetch: (url: string, init?: RequestInit) => Promise<Response> }
      const own = o.fetch.bind(o)
      o.fetch = (url, init) => (isNetOffline() ? gatedFetch(url, init) : own(url, init))
    }

    const t = new TilesRenderer()
    t.registerPlugin(new GeneratedSurfacePlugin({
      overlay,
      shape: 'planar',
      center: true,
      applyOverlayTexture: true,
      useRecommendedSettings: false, // recommended sets errorTarget=1 — too aggressive
    }))
    reliefBounds = createReliefBoundsPlugin()
    reliefBounds.setRelief(relief, null)
    t.registerPlugin(reliefBounds as never)
    {
      const bounds = reliefBounds
      // Not in the library's typings; the renderer calls it per tile per update.
      type Err = (tile: unknown, target: unknown) => void
      const ti = t as unknown as { cameraInfo: Parameters<typeof bounds.adjustViewError>[2]; calculateTileViewError: Err }
      const own = ti.calculateTileViewError.bind(t)
      ti.calculateTileViewError = (tile, target) => {
        own(tile, target)
        bounds.adjustViewError(tile as never, target as never, ti.cameraInfo)
      }
    }
    t.registerPlugin(new UnloadTilesPlugin({ delay: UNLOAD_DELAY_MS, bytesTarget: BUDGET.unloadBytes }))
    // Cross-fade parent → children instead of popping. More fading tiles are
    // allowed than the default 50 now that a sharp view has more of them, or a
    // fast zoom would fall back to popping exactly when it is most visible.
    t.registerPlugin(new TilesFadePlugin({ fadeDuration: 220, maximumFadeOutTiles: BUDGET.fadeOutTiles }))

    t.errorTarget = errorTarget()
    fitCache(t)

    t.addEventListener('load-model', onTileSuccess)
    t.addEventListener('load-model', onTileLoadedDisplace)
    t.addEventListener('load-model', onTileLoadedApplyHole)
    t.addEventListener('load-model', onTileLoadedTuneTextures)
    t.addEventListener('load-model', onTileLoadedTint)
    t.addEventListener('load-error', onTileError)
    t.addEventListener('dispose-model', onTileGone)
    for (const type of CHANGE_EVENTS) t.addEventListener(type as 'load-model', onTilesChanged)

    group.add(t.group)
    tiles = t
    labelOverlay = p.vector ? (overlay as { regionKeyOfTexture?: (tex: unknown) => string | undefined }) : null
    if (camera) t.setCamera(camera)
    lod = null
    syncResolution()
    if (import.meta.env.DEV) {
      // Console-reachable handle for diagnosing tile streaming in dev only.
      ;(globalThis as Record<string, unknown>).__basemapTiles = t
    }
    log.debug(`provider "${provider.id}" active`)
  }

  function teardown(): void {
    if (retryTimer !== null) { clearTimeout(retryTimer); retryTimer = null }
    outcomes = []
    retryAttempt = 0
    setDegraded(false)
    if (labels) {
      labels.group.removeFromParent()
      labels.dispose()
      labels = null
      labelOverlay = null
    }
    if (tiles) {
      tiles.removeEventListener('load-model', onTileSuccess)
      tiles.removeEventListener('load-model', onTileLoadedDisplace)
      tiles.removeEventListener('load-model', onTileLoadedApplyHole)
      tiles.removeEventListener('load-model', onTileLoadedTuneTextures)
      tiles.removeEventListener('load-model', onTileLoadedTint)
      tiles.removeEventListener('load-error', onTileError)
      tiles.removeEventListener('dispose-model', onTileGone)
      lifts.clear()
      for (const type of CHANGE_EVENTS) tiles.removeEventListener(type as 'load-model', onTilesChanged)
      group.remove(tiles.group)
      tiles.dispose()
      tiles = null
    }
  }

  /** Push the device-pixel LOD resolution to the tiles when it changed. */
  function syncResolution(): void {
    if (!tiles || !camera || !renderer) return
    renderer.getSize(cssSize)
    const next = lodResolution(cssSize.x, cssSize.y, LOW_MEMORY ? Math.min(1, pixelRatio()) : pixelRatio())
    if (lod && lod.width === next.width && lod.height === next.height) return
    lod = next
    tiles.setResolution(camera, next.width, next.height)
  }

  /**
   * Place names, once per frame after LOD. The label group lives at the SCENE
   * root (see screen-labels: the sprite shader would multiply by the basemap's
   * Earth-sized scale) — attached lazily, since the engine is built before it
   * is parented.
   */
  function updateLabels(): void {
    if (!labels || !tiles || !camera || !renderer) return
    if (!labels.group.parent) {
      let root: THREE.Object3D = group
      while (root.parent) root = root.parent
      if (root === group) return // not in a scene yet
      root.add(labels.group, labels.spots)
    }
    const keys = visibleRegionKeys()
    renderer.getSize(viewportCss)
    tiles.group.updateMatrixWorld()
    labels.update(camera, { width: viewportCss.x, height: viewportCss.y }, keys,
      Math.min(2, pixelRatio()), tiles.group.matrixWorld, labelKeepOut?.(),
      groundYUnderCamera(camera, tiles.group.matrixWorld), renderer.clippingPlanes, labelGround,
      // Panels are over the page, not in the picture, and a clip has its own size.
      capturing() ? undefined : covers?.())
  }

  const groundTmp = new THREE.Vector3()
  const frameInv = new THREE.Matrix4()
  /** World Y of the relief under the camera, or null on the flat map (WP2). */
  function groundYUnderCamera(cam: THREE.Camera, frame: THREE.Matrix4): number | null {
    if (!relief) return null
    cam.getWorldPosition(groundTmp).applyMatrix4(frameInv.copy(frame).invert())
    groundTmp.z = (sampleCoarseN(relief.dem, groundTmp.x, groundTmp.y) - relief.anchorM) * relief.metresToN
    return groundTmp.applyMatrix4(frame).y
  }

  /** Region keys of the tiles on screen now, via their textures. */
  function visibleRegionKeys(): Set<string> {
    const keys = new Set<string>()
    const lookup = labelOverlay?.regionKeyOfTexture
    if (!tiles || !lookup) return keys
    for (const tile of tiles.visibleTiles as Set<{ engineData?: { scene?: THREE.Object3D } }>) {
      tile.engineData?.scene?.traverse((o) => {
        const map = ((o as THREE.Mesh).material as THREE.MeshBasicMaterial | undefined)?.map
        const k = map ? lookup(map) : undefined
        if (k) keys.add(k)
      })
    }
    return keys
  }

  function onTileGone(e: { scene?: THREE.Object3D }): void { if (e.scene) lifts.drop(e.scene) }

  function onTilesChanged(): void { changedAt = performance.now() }

  function onTileSuccess(): void { pushOutcome(false) }

  function onTileLoadedTint(e: { scene: THREE.Object3D }): void { applyTint(e.scene) }

  function applyTint(scene: THREE.Object3D): void {
    scene.traverse((o) => {
      const mesh = o as THREE.Mesh
      if (!mesh.isMesh) return
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
      for (const m of materials) (m as THREE.MeshBasicMaterial).color?.copy(tint)
    })
    ;(underlay.material as THREE.MeshBasicMaterial).color.copy(underlayBase).multiply(tint)
  }

  function onTileLoadedDisplace(e: { scene: THREE.Object3D }): void {
    if (!relief) return
    displaceTileScene(e.scene, bare(relief))
    if (relief.ground) lifts.add(e.scene)
  }

  function onTileLoadedApplyHole(e: { scene: THREE.Object3D }): void {
    if (holePlanes) applyHoleToScene(e.scene)
  }

  /**
   * Give a freshly loaded tile the filtering the rest of the scene already has.
   *
   * ── What was measured ─────────────────────────────────────────────────────
   *
   * A live basemap tile: 256x256 `ImageBitmap`, `anisotropy: 1`,
   * `generateMipmaps: false`, and `minFilter: LinearMipmapLinearFilter` with
   * `mipmaps.length: 0`. That last combination is incoherent — the texture asks
   * for trilinear minification from mipmap levels nobody generated — and the
   * practical result is a ground plane minified with no mipmap chain and no
   * anisotropy at all.
   *
   * The basemap is the largest surface in the scene and the one seen at the
   * most grazing angles, so it is exactly where that costs most: the texture
   * aliases, and the aliasing pattern crawls with the camera instead of sitting
   * still on the ground.
   *
   * ── Why here and not upstream ─────────────────────────────────────────────
   *
   * The tile textures are built by `XYZTilesOverlay`, which never sets
   * anisotropy — the only mention of it in the whole package copies whatever a
   * source texture already had. Three.js defaults that to 1. So nobody was
   * going to set it but us, and this is the one place that sees every tile.
   *
   * Terrain patches and the procedural ground covers were both given mipmaps
   * and anisotropy long ago. This is the surface that was missed.
   */
  function onTileLoadedTuneTextures(e: { scene: THREE.Object3D }): void {
    const maxAnisotropy = renderer?.capabilities?.getMaxAnisotropy?.() ?? 1
    e.scene.traverse((o) => {
      const mesh = o as THREE.Mesh
      if (!mesh.isMesh) return
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
      for (const m of materials) {
        const map = (m as THREE.MeshBasicMaterial | undefined)?.map
        if (!map) continue
        // Both, and in this order: mipmaps give the filter the levels it was
        // already asking for, anisotropy stops those levels blurring the
        // distance into mush at a grazing angle. Either alone is half a fix.
        if (!map.generateMipmaps) {
          map.generateMipmaps = true
          map.needsUpdate = true
        }
        if (map.anisotropy < maxAnisotropy) {
          map.anisotropy = maxAnisotropy
          map.needsUpdate = true
        }
      }
    })
  }

  /**
   * Material-level (local) clipping with clipIntersection: a fragment is
   * discarded only when behind ALL planes — with 4 outward-facing planes that
   * is exactly the inside of the patch rectangle. OBC's renderer already runs
   * with localClippingEnabled, and only tile materials are touched, so the
   * model and the terrain mesh are unaffected.
   */
  function applyHoleToScene(scene: THREE.Object3D): void {
    scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh
      if (!mesh.isMesh) return
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
      for (const m of materials) {
        m.clippingPlanes = holePlanes
        m.clipIntersection = holePlanes !== null
        m.needsUpdate = true
      }
    })
  }

  function onTileError(e: { url: string | URL; error: Error }): void {
    log.debug('tile failed:', String(e.url))
    pushOutcome(true)
    // Schedule a capped retry of failed tiles (backoff); afterwards failures
    // only feed the degraded signal.
    if (retryTimer === null && retryAttempt < RETRY_DELAYS_MS.length) {
      const delay = RETRY_DELAYS_MS[retryAttempt]
      retryAttempt += 1
      retryTimer = setTimeout(() => {
        retryTimer = null
        if (!disposed && tiles) tiles.resetFailedTiles()
      }, delay)
    }
  }

  function pushOutcome(failed: boolean): void {
    outcomes.push(failed)
    if (outcomes.length > FAIL_WINDOW) outcomes.shift()
    if (outcomes.length >= FAIL_MIN_SAMPLES) {
      const fails = outcomes.filter(Boolean).length
      setDegraded(fails / outcomes.length > FAIL_RATIO)
    }
  }

  function setDegraded(next: boolean): void {
    if (degraded === next) return
    degraded = next
    api.onDegraded?.(next)
  }

  return api
}
