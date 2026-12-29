import * as THREE from 'three'
import { uprightObb, padObb, obbEdgeSegments, type UprightObb } from './orientedBox'
import * as OBC from '@thatopen/components'
import * as OBCF from '@thatopen/components-front'
import * as FRAGS from '@thatopen/fragments'
// The fragments worker, emitted with the build (served from this origin, see initPromise).
import fragmentsWorkerUrl from '@thatopen/fragments/worker?url'
import { isWebKit, fragmentsWorkerOptions } from './platform'
import { guardFragments, type FragmentsGuard } from './fragments-guard'
import { createSceneGizmo, type SceneGizmo, type GizmoOptions } from './scene-gizmo'
import { safeVoid } from './errors'
import { appBus } from './event-bus'
import { cameraRangeForBounds, widenCameraRange } from './camera-range'
import { bindNavigation, PINCH_DOLLY_MARK, type NavBinding } from './camera-nav'
import { createTraveller, rayToGround, type Vec } from './camera-travel'
import { AT_YOUR_FEET_M, azimuthOfNorth, clearPolar, createMapDrag, FLOOR_M, headingOf, LOOK_AROUND_M, NEAR_PIVOT_M, openGround, outwards, tether } from './camera-map'
import { createLookAround, type LookAround } from './camera-look'
import { getNavStyle } from './nav-style'
import { aimPoint } from './aim-point'
import { bindWalkNavigation, type WalkNavigation, type WalkState } from './camera-walk'
import { createTileRanges } from './perf/tile-ranges'
import { isMemoryConstrained } from './loading/device-profile'
import { jitterLens, StillImage, StillSampler, stillSamplesFor } from './perf/still-image'
import { fewerPixelsCanHelp, FrameGate, GestureScale, redrawInterval, ResolutionGovernor, ACTIVE_MS, QUIET_REDRAW_MS } from './perf/render-governor'
import { applyEngineBudget, engineBudget } from './perf/engine-budget'
import { tileLoad } from './perf/model-load'
import { engineShare } from './geo/map-with-model'
import { ContextLossPolicy } from './perf/context-loss'
import { rebuildModel } from './perf/model-rebuild'
import { createSelectionPaint, type HighlightModel, type SelectionGroups } from './selection-paint'
import { startedAfterLoadCrash } from './perf/load-crash-guard'
import { createFrameCoalescer } from './frame-coalescer'
import { createScenePicker } from './measure/picker'
import { haptic } from './haptics'
import { createTouchGesture } from './measure/touch-gesture'
import { createMeasureSystem, type MeasureSystem } from './measure/measure-system'
import { createSectionSystem, type SectionSystem } from './measure/section-system'
import { toIfcAxes } from './measure/measure-math'
import { calibrateLevels, mergeLevels, type Level, type RawStorey } from './measure/section-math'
import { createOverlayController, type SeverityFilter, type OverlayMaterials } from './overlay-controller'
import { ownerModelId } from './element-owner'
import { pivotForYaw } from './geo/multi-placement'
import { createPhotoLook, groupByPreset, loadDefaultHdri, PBR_PRESETS, PHOTO_FOV, photoCameraPose } from './presentation/photo-look'
import { loadTextureDefault } from './presentation/pbr-materials'
import { resolveThemedBackground, followsTheme, DEFAULT_BACKGROUND, type BackgroundSettings } from './scene/background'
import { getSceneTheme, subscribeSceneTheme, type SceneTheme } from '../theme/sceneTheme'
import { clearInspectorTarget } from './inspector'
import { resolveFraming, presetPose, fitPose, viewFromDirection, openingViewOfFlat, PRESET_VIEW, type FitView, type FramingItem, type FramingResult, type FramingScope } from './camera-framing'
import type { Category, ModelInfo, SelectedInfo, ViewerStyle, ValidationIssue, CameraPreset, ModelTransform, CameraViewpoint, Vec3Like } from '../types'
import { createLogger } from './logger'
import { tagSetupError, type SetupStep } from './loading/setup-step'
import {
  ITEM_DATA_CONFIG, PROJECT_UNITS_CONFIG, ELEMENT_SUMMARY_CONFIG, parseItemData, parseProjectUnits, summarizeItem,
  type IFCItemData, type IFCElementSummary, type ProjectUnits,
} from './ifc-item-data'
import { fileNameOfModelId, mintModelId } from './loading/model-id'
import { IFC_PALETTE, IFC_DISPLAY_NAMES, DEFAULT_HIDDEN_TYPES } from './ifc-classes'
import type { RouteService } from './route/route-service'
import { setSceneDatumProvider, currentDatumProvider } from './bcf-viewpoint'
import { resolveDatum, withinDatum, isShifted, crsPlacement, ZERO as DATUM_ZERO, DATUM_JOIN_RADIUS_M, type MapConversionLike, type Vec3 as DatumVec3 } from './coordination-datum'
import {
  isAbortError, isFragmentsLoadAborted, loadCancelledError, pickActiveAfterDiscard,
  pollModelIdle, stageFraction, throwIfLoadAborted, type ModelIdleResult,
} from './loading/viewer-abort'
import type { RenderStats } from './loading/controller'
import { ifcClassNameFromUpper } from './ifc-type-names'
import { glide, glideToBoxOblique } from './camera-glide'
import { createAggregateExpander } from './aggregate-parts'
import { isRoundOn } from './workspace/round/flag'

const log = createLogger('Viewer')

/** Scene dressing for one Cover Studio capture (see lib/cover/looks.ts). */
export interface PresentationLook {
  base: 'original' | 'clay' | 'ghost' | 'file'
  baseColor: string
  baseOpacity: number
  /** IFC types (e.g. 'IFCWALL') kept solid and painted focusColor. */
  focusTypes: string[]
  focusColor: string | null
  /** Hide the ground grid (drawings: line work, sections, plans). */
  hideGrid?: boolean
  /**
   * Per-model base colour for 'clay' / 'ghost' (model id → '#rrggbb'),
   * overriding `baseColor` — a federated set tinted by discipline.
   */
  modelColors?: Record<string, string>
  /** Per-model opacity for non-focus elements (model id → 0–1), overriding `baseOpacity`. */
  modelOpacities?: Record<string, number>
  /** Painted last, over everything above: explicit elements in explicit colours (e.g. unlit windows at night). */
  overrides?: Array<{ modelId: string; ids: number[]; color: string; /** A list beside the 3D says what this colour is: it keeps it in the shade. */ keyed?: boolean }>
}

/** Plane cut for a Cover Studio capture. */
export interface PresentationSection {
  normal: Vec3Like
  point: Vec3Like
  /** Fill for cut solids, '#rrggbb'. */
  poche: string
}

/** One storey of an exploded axonometric: element ids per model. */
export type ExplodeLayer = Array<{ modelId: string; ids: number[] }>

export interface CameraPresetOptions {
  scope?: FramingScope
  /**
   * Group id per model/cloud id (from useModelGroups). Omitted = the map last
   * handed to `setFramingGroups`, so SDK and embed calls frame groups too.
   */
  groupIdOf?: Record<string, string>
  /** Point clouds the user has visible. Omitted = every loaded cloud, as one item. */
  visibleCloudIds?: string[]
  /**
   * Fly (default) or jump. Captures jump: a flight only advances on rendered
   * frames, so a snapshot taken while the tab is throttled would still show
   * the old view.
   */
  animate?: boolean
  /**
   * Fill this share of the frame (0.2–0.98) with a tight fit on the box's
   * corners instead of the bounding sphere. What an article or a cover wants:
   * the sphere leaves a long, low building as a sliver. See fitPose.
   */
  fill?: number
  /** Look from these angles instead of the preset's own (degrees). Implies a tight fit. */
  azimuthDeg?: number
  elevationDeg?: number
}

// ─── Palette & label tables ──────────────────────────────────────────────────


/**
 * Categories hidden the first time a model is shown, as canonical IFC types.
 *
 * SPACES ARE VOLUME, NOT FABRIC. An `IfcSpace` is the air in a room: a solid
 * box filling the storey from floor to ceiling, one per room, and on a hotel
 * that is hundreds of them stacked behind the facade. Drawn at 12 % green they
 * are individually invisible and collectively a wash of colour over everything
 * behind them — which is what made the Hotel Vela's curtain wall read as
 * saturated teal when the glass material is `#6693aa`, a muted blue-grey, and
 * arrives from the IFC exactly as the model authored it. Nothing was wrong with
 * the glass. It was being seen through the building's own air.
 *
 * Hiding them by default is what every BIM viewer does, and for this reason.
 * They stay one click away in the category list, which is where somebody who
 * actually wants to look at room volumes will go for them.
 */

/** What the host tells map mode about models it should place geographically. */
export type SatelliteResolver = () => Array<{
  modelId: string
  placement: import('./geo/geo-types').GeoPlacement
  bounds: { center: { x: number; y: number; z: number }; size: { x: number; y: number; z: number } }
  /** World Y of the model's own origin (its stated ground floor). */
  originY?: number | null
  /** World position of the model's own origin. */
  origin?: { x: number; y: number; z: number } | null
  /** The model's current pivot position. */
  pivot?: { x: number; y: number; z: number }
  /** Same key = files of one project sharing an IfcMapConversion. */
  georefKey?: string | null
}> | null

export { IFC_PALETTE, IFC_DISPLAY_NAMES, DEFAULT_HIDDEN_TYPES }

// ─── Tipos IFC contenedores espaciales — se omiten en el raycast ─────────────
const SPATIAL_CONTAINER_TYPES = new Set([
  'IFCSPACE',
  'IFCBUILDING',
  'IFCBUILDINGSTOREY',
  'IFCSITE',
  'IFCZONE',
  // IFC 4.3 facility parts may carry a bounding volume; a click must reach the
  // element inside, not the road part around it.
  'IFCFACILITY', 'IFCFACILITYPART', 'IFCROAD', 'IFCROADPART', 'IFCBRIDGE', 'IFCBRIDGEPART', 'IFCRAILWAY', 'IFCRAILWAYPART', 'IFCMARINEFACILITY', 'IFCMARINEPART',
])

function canonicalType(raw: string): string {
  return raw.replace('STANDARDCASE', '').replace('ELEMENTEDCASE', '')
}

/** Which palette bucket an IFC class is painted with (art-directed looks). */
function paletteBucket(cls: string): 'structure' | 'envelope' | 'glazing' | 'mep' | 'interiors' | 'other' {
  if (/^IFC(WINDOW|CURTAINWALL|PLATE)$/.test(cls)) return 'glazing'
  if (/^IFC(BEAM|COLUMN|SLAB|FOOTING|MEMBER|PILE|REINFORCING|TENDON|STAIRFLIGHT|RAMPFLIGHT)/.test(cls)) return 'structure'
  if (/^IFC(WALL|ROOF|COVERING|DOOR|SHADINGDEVICE)/.test(cls)) return 'envelope'
  if (/^IFC(PIPE|DUCT|CABLE|FLOW|ENERGY|DISTRIBUTION|AIRTERMINAL|SANITARY|LIGHTFIXTURE|LAMP|VALVE|PUMP|FAN|BOILER|CHILLER|OUTLET|ELECTRIC|FIRESUPPRESSION|UNITARY|SWITCHING|JUNCTION)/.test(cls)) return 'mep'
  if (/^IFC(FURNISHING|FURNITURE|SYSTEMFURNITURE|STAIR|RAILING|RAMP)/.test(cls)) return 'interiors'
  return 'other'
}

function prettyType(raw: string): string {
  // Word breaks come from the schema's own PascalCase name, so
  // IFCDISTRIBUTIONCHAMBERELEMENT reads "Distribution chamber element",
  // not "Distributionchamberelement".
  const pascal = ifcClassNameFromUpper(raw)
  if (pascal) {
    const words = pascal.replace(/^Ifc/, '').replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    return words.charAt(0) + words.slice(1).toLowerCase()
  }
  const noPrefix = raw.startsWith('IFC') ? raw.slice(3) : raw
  return noPrefix.charAt(0) + noPrefix.slice(1).toLowerCase()
}

// ─── IFC Item Data types ─────────────────────────────────────────────────────
// Defined with their parser in ifc-item-data.ts; re-exported for the many
// importers that know them from here.
export type {
  IFCAttribute, IFCProperty, IFCPropertySet, IFCQuantitySet, IFCMaterial, IFCItemData,
  IFCEffectiveProperty, IFCEffectivePropertySet, IFCElementSummary,
} from './ifc-item-data'

/** What findElements matches on; every given field must match. */
export interface ElementQuery {
  /** IFC class(es), any case: 'IfcWindow', 'IFCDOOR'. StandardCase variants count as their class. */
  ifcClass?: string | string[]
  /** GlobalId(s). */
  globalId?: string | string[]
  /** Case-insensitive substring of the Name attribute. */
  name?: string
  /** Only this model. */
  modelId?: string
  /** Default 1000. */
  limit?: number
}

/** 2D overlay painted into captures (see ViewerAPI.addCapturePainter). */
export type CapturePainter = (ctx: CanvasRenderingContext2D, width: number, height: number, s: number) => boolean

// ─── Public API ──────────────────────────────────────────────────────────────

/** Appearance/filter knobs for the overlay, forwarded to the OverlayController. */
/** A node of Fragments' spatial structure. */
interface SpatialItem { category: string | null; localId: number | null; children?: SpatialItem[] }

const SPATIAL_CONTAINERS = new Set(['IFCPROJECT', 'IFCSITE', 'IFCBUILDING', 'IFCBUILDINGSTOREY', 'IFCSPACE', 'IFCZONE', 'IFCFACILITY', 'IFCFACILITYPART', 'IFCROAD', 'IFCROADPART', 'IFCBRIDGE', 'IFCBRIDGEPART', 'IFCRAILWAY', 'IFCRAILWAYPART', 'IFCMARINEFACILITY', 'IFCMARINEPART'])

/**
 * Visit every item in a spatial structure with its IFC class. Fragments
 * returns two shapes — items carrying their own category, and category
 * GROUP nodes (no id) whose children are the items — so an item's class is
 * its own category or its group's. Return false to skip an item's subtree.
 */
function walkSpatial(node: SpatialItem, visit: (id: number, cls: string, node: SpatialItem) => boolean, groupCls: string | null = null): void {
  const cls = (node.category ?? groupCls ?? '').toUpperCase()
  if (node.localId !== null && node.localId !== undefined) {
    if (!visit(node.localId, cls, node)) return
    for (const c of node.children ?? []) walkSpatial(c, visit, null)
    return
  }
  // A group node: its children inherit its category.
  for (const c of node.children ?? []) walkSpatial(c, visit, node.category ?? groupCls)
}

function itemName(d: unknown): string {
  const r = d as Record<string, { value?: unknown } | undefined> | undefined
  // Name is the short label ("Level 01"); LongName is often a sentence.
  const pick = (v: unknown) => (typeof v === 'string' || typeof v === 'number' ? String(v).trim() : '')
  return pick(r?.Name?.value) || pick(r?.LongName?.value)
}

/** A lighting setup for art-directed renders (see `setLighting`). */
export interface SceneLighting {
  sky: string
  ground: string
  ambient: number
  key: string
  keyIntensity: number
  /** Where the sun comes from: degrees around Y, degrees above the horizon. */
  azimuth: number
  elevation: number
  fill: string
  fillIntensity: number
}

export interface OverlayApplyOptions {
  /** Which severities to paint in colour; the rest fall back to the ghost. */
  severities?: SeverityFilter
  /** Opacity of the dimmed (ghosted) context (0.02–0.4). */
  ghostOpacity?: number
  /** Render flagged elements through occluding geometry (no depth test). */
  xray?: boolean
}

/**
 * Where a `loadFragments` call is, as reported by the code doing it:
 *   decompressing / parsing / generating — fragments' own worker stages
 *     (`generating` carries a real 0..1 fraction; the other two report 1 when
 *     they finish, never a partial value);
 *   setup — categories, type map and palette on the main thread (no fraction);
 *   done  — the model is registered, painted and (optionally) framed.
 * fragments also emits a `done` of its own when its worker finishes; it is NOT
 * forwarded, because at that point the model is not usable yet — `done` here
 * means the whole call succeeded, and it is always the last stage reported.
 */
export type LoadFragmentsStage = 'decompressing' | 'parsing' | 'generating' | 'setup' | 'done'

export interface LoadFragmentsOptions {
  /**
   * Scene id to register the model under. The loading manager mints it before
   * the job starts (see loading/model-id.ts) so it can cancel and correlate the
   * load; omitted, the viewer mints one the same way.
   */
  modelId?: string
  /**
   * Cancels the load. Before fragments has the model it is aborted inside the
   * worker (`core.abort`); after, the viewer undoes everything it registered.
   * Either way the call rejects with DOMException('Load cancelled', 'AbortError')
   * and the scene is left as it was before the call.
   */
  signal?: AbortSignal
  /** Real stages with their fraction (null = no measurable progress). */
  onStage?: (stage: LoadFragmentsStage, fraction: number | null) => void
  /**
   * Frame the camera on the new model (default true — the historic behaviour).
   * false leaves the camera alone and only retunes near/far/fog to every loaded
   * model, so a model that lands off-screen is not clipped or fogged out.
   */
  frame?: boolean
}

export interface ViewerAPI {
  loadIfc(
    file: File,
    onProgress?: (pct: number) => void,
  ): Promise<{
    modelInfo: ModelInfo
    modelObject: unknown
    getElementInfo: (id: string) => SelectedInfo | null
  }>
  /**
   * Add a fragments model to the scene (never replaces the loaded ones).
   *
   * `buffer` decides who pays for the copy into the fragments worker:
   *   ArrayBuffer — TRANSFERRED (zero-copy). The caller's buffer is detached
   *     (byteLength 0) the moment the load starts; write it to a cache first.
   *   Uint8Array  — structured-cloned (copied); the caller keeps its bytes.
   *     The historic behaviour, and what the blog embed relies on.
   *
   * `onProgress` keeps its historic fixed milestones (5…100) for old callers;
   * `options.onStage` reports the real stages. Rejects with an AbortError when
   * `options.signal` cancels it; on any rejection nothing of the model is left
   * in the scene or the viewer's maps, and the previously active model is
   * active again.
   */
  loadFragments(
    buffer: Uint8Array | ArrayBuffer,
    fileName: string,
    fileSize?: number,
    onProgress?: (pct: number) => void,
    options?: LoadFragmentsOptions,
  ): Promise<{
    modelInfo: ModelInfo
    modelObject: unknown
    getElementInfo: (id: string) => SelectedInfo | null
    /**
     * Scene id of this model — `options.modelId` when given, else minted here.
     * Same id used in sceneStore, modelRegistry, validationStore.
     */
    modelId: string
  }>
  /** True while `modelId` is loaded in the viewer (registered and not removed). */
  hasModel(modelId: string): boolean
  /**
   * Resolve once a loaded model has finished streaming its current view to the
   * GPU (fragments `isBusy` false on two consecutive polls, 100 ms apart).
   * 'missing' when the model is not loaded or is removed meanwhile, 'timeout'
   * after `timeoutMs` of wall time, 'aborted' when `signal` fires. Never
   * rejects. Polls on timers, so it also ends in a hidden pane or background
   * tab, where requestAnimationFrame never fires: if streaming stalls there,
   * the answer is 'timeout', never a hang.
   */
  waitForModelIdle(modelId: string, timeoutMs: number, signal?: AbortSignal): Promise<ModelIdleResult>
  /**
   * three.js renderer counters for the Loading Center's Advanced view, or null
   * when the renderer cannot be read. `calls`/`triangles` are for the LAST
   * render call (three resets them per call): with quality mode
   * (postproduction) on, that is only the last pass of the frame.
   * `geometries`/`textures`/`programs` are live GPU allocations.
   */
  getRenderStats(): RenderStats | null
  /**
   * Fetches real IFC data for a given expressId.
   * Pass modelId to target a specific loaded model; omit to query the current model.
   * Returns null if no suitable model is loaded or the element is not found.
   */
  getItemData(expressId: number, modelId?: string): Promise<IFCItemData | null>
  resetCamera(): void
  /** Frame camera on elements of a category. Targets the active model unless modelId is given. */
  frameCategory(id: string, modelId?: string): void
  /**
   * Frame + zoom camera to a single element. Pass modelId whenever it is known:
   * expressIDs collide across models. Without it, the active model is used when
   * it has that id, otherwise the first loaded model that does.
   */
  focusElement(expressId: number, modelId?: string): void
  /**
   * Programmatically select an element.
   * Pass modelId to target an element in a specific model (important with multiple models loaded).
   */
  selectElement(expressId: number, modelId?: string): void
  /**
   * Light up several elements at once, by model, on top of `selectElement`'s one
   * (which keeps the box and the properties). null goes back to that one.
   */
  setSelectionSet(groups: ReadonlyMap<string, readonly number[]> | null): void
  /** Drop the selection: its highlight, its box, and the `onSelect(null)` that tells the app. */
  clearSelection(): void
  /** Who took the last press on the canvas: a tool, the model, or nobody. The model always wins over the map. */
  lastPress(): Promise<'taken' | 'model' | 'empty'>
  /**
   * Apply category/element visibility.
   * `isolatedElement` (a localId) takes precedence over category/hidden-element rules
   * within its owning model. Other models show normally when `isolatedModelId` is given.
   */
  applyFilters(
    hidden: Set<string>,
    isolated: string | null,
    hiddenElements?: Set<string>,
    isolatedElement?: number | null,
    isolatedModelId?: string | null,
  ): void
  applyStyle(style: ViewerStyle): void
  /**
   * Dress the scene for a presentation capture (Cover Studio looks): repaint
   * non-focus elements as a clay model or ghost them, and paint the focus IFC
   * types in one colour. null restores the category palette. Resolves once
   * the fragments have been updated, so a takeSnapshot() right after sees it.
   */
  setPresentationLook(look: PresentationLook | null): Promise<void>
  /**
   * Photo look (T-408): HDRI light, AgX, soft sun shadows on a ground catcher
   * and the PBR material table by IFC class. Off by default; resolves false
   * (and does nothing) on touch / low-memory devices. Off restores the palette.
   */
  setPhotoLook(on: boolean): Promise<boolean>
  /** Capture framing for the photo look: level low 3/4 'wide' or a close 'detail'. */
  framePhoto(shot: 'wide' | 'detail'): Promise<void>
  /**
   * Paint some elements and fade the rest, for going from one to the next.
   * Only the first call repaints the whole model; after that only what changes
   * does. null puts the category palette back. Resolves once it is drawn.
   * `color`: when two groups have to be told apart (the two sides of a clash).
   */
  setSpotlight(groups: ReadonlyArray<{ modelId: string; ids: number[]; color?: string }> | null): Promise<void>
  /**
   * Paint by model and class: a colour for what `paint` answers one for, its own colours for
   * null. One system of a tunnel or of a building stands out and the others step back.
   * null puts back the colours that were there.
   */
  setFocus(paint: ((modelId: string, ifcClass: string) => { color: string; opacity: number } | null) | null): Promise<void>
  /** How many elements of each class every open model has. */
  countClasses(): Map<string, Map<string, number>>
  /**
   * Cut the scene with one plane for a capture, and paint the cut solids in
   * `poche` (the architectural section fill). Keeps the side the normal points
   * TOWARD: normal (0,-1,0) through y=h keeps everything below h — a plan cut.
   * null removes the cut and restores the materials.
   */
  setPresentationSection(section: PresentationSection | null): Promise<void>
  /**
   * Move the cut set by setPresentationSection to pass through `point` (same
   * normal). Synchronous and cheap — a video shot moves it every frame.
   */
  movePresentationSection(point: Vec3Like): void
  /**
   * Exploded view for shot frames: each band (a y-range of the model, in
   * scene metres) is drawn lifted by its offset, clipped to its range, all
   * passes sharing one depth buffer — a real 3D explosion, no geometry moved
   * between frames. null (or all offsets 0) renders normally. Only
   * renderShotFrame honours it.
   */
  setShotExplode(explode: { bands: Array<{ min: number; max: number }>; offsets: number[] } | null): void
  /**
   * Exploded axonometric: render each layer (a storey: element ids per model)
   * alone, lifted by index × gap, over a transparent background, from the
   * current camera. Returns one PNG data URL per layer, in input order; the
   * caller stacks them bottom-up. Visibility and positions are restored.
   */
  captureExplodedLayers(layers: ExplodeLayer[], gap: number, scale?: number): Promise<string[]>
  /** Frame camera on a set of elements. Targets the active model unless modelId is given. */
  frameElements(ids: number[], modelId?: string): void
  setValidationHighlights(issues: ValidationIssue[], enabled: boolean, options?: OverlayApplyOptions): void
  /**
   * Highlight IDS check failures in red. Shares the overlay channel with
   * validation highlights (the two modes are mutually exclusive — enabling one
   * must disable the other at the store level; see IDS_IMPLEMENTATION_PLAN §3.6).
   */
  setIdsHighlights(
    failures: Array<{ expressId: number; modelId?: string | null }>,
    enabled: boolean,
    options?: OverlayApplyOptions,
  ): void
  /**
   * Advanced overlay UX (consumed by the OverlayHud):
   *  - Fly to + select the Nth flagged element (errors first, then warnings, info),
   *    wrapping around. Returns the resolved {index,total}, or null if there are none.
   */
  focusOverlayIssue(index: number): { index: number; total: number } | null
  /** How many elements the overlay currently has flagged (for the HUD counter). */
  getOverlayIssueCount(): number
  /**
   * Show only the given elements across all visible models (transient view
   * filter; any applyFilters/restore call supersedes it). enabled=false
   * re-shows everything.
   */
  isolateElements(targets: Array<{ expressId: number; modelId?: string | null }>, enabled: boolean): void
  setSelectCallback(cb: (info: SelectedInfo | null) => void): void
  /**
   * Register a callback fired on right-click over a model element. The payload
   * carries the screen coordinates and the (now selected) element's info, or
   * null when the right-click missed all geometry. Pass null to unregister.
   */
  setContextMenuCallback(cb: ((payload: { x: number; y: number; info: SelectedInfo } | null) => void) | null): void
  getGpuEstimateBytes(): number
  /**
   * Fly to a named camera preset (iso, top, front, right, left, back, bottom)
   * framing a SCOPE of the scene (see lib/camera-framing). Default `auto`:
   * everything visible, narrowed to the active group when the scene spans
   * several distant sites. Returns what was framed, or null when nothing is
   * visible (the camera does not move).
   */
  setCameraPreset(preset: CameraPreset, opts?: CameraPresetOptions): FramingResult | null
  /**
   * Show the move/turn handle on a scope's pivot, or hide it (null). The viewer
   * only draws it and reports the drag; placement applies it (useScenePlacement).
   */
  setGizmo(opts: GizmoOptions | null): void
  /** Re-seat the handle after the pivot moved by other means (undo, typed edit). */
  setGizmoPosition(p: Vec3Like): void
  /** Remember the scene's grouping for framing calls that do not pass one (SDK, embed). */
  setFramingGroups(groupIdOf: Record<string, string>): void
  /** The world boxes a preset would choose from, with visibility applied. */
  getFramingItems(opts?: CameraPresetOptions): FramingItem[]
  /**
   * Fit the camera to the union of these models / clouds (hidden ones included —
   * framing a hidden group is how you find where it went). False when none of
   * the ids has geometry.
   */
  frameItems(ids: ReadonlyArray<string>, opts?: CameraPresetOptions): boolean
  /**
   * Which way the view looks over the map, in radians clockwise from true north,
   * and whether from straight above. Null without a map to turn: off, on a plan
   * or elevation, underground, or walking.
   */
  getMapHeading(): { heading: number; fromAbove: boolean } | null
  /** Called whenever that may have changed, up to once a frame. Returns unsubscribe. */
  onMapHeadingChange(cb: () => void): () => void
  /** Turn the map until north is up, around the middle of the view. */
  turnMapNorth(): void
  /** See the map from straight above, or at an angle again. */
  tiltMap(fromAbove: boolean): void
  /** Turn the head and not the camera: its mode, and a half turn to look behind. */
  getLookAround(): Pick<LookAround, 'isOn' | 'setOn' | 'onChange' | 'turnAround'>
  /** Orbit by a step in degrees (numpad): right and up are positive. */
  orbitStep(right: number, up: number): void
  /** Bring everything into view from the angle the camera already has. */
  frameAllFromHere(): void
  /**
   * First-person walk mode: WASD to move, left-drag to look, Q/E for height.
   *
   * Orbiting is how you look AT a building; this is how you get INSIDE one.
   * Returns the resulting state, which is `false` when the mode could not be
   * armed (camera-controls missing its ACTION table on an odd build).
   */
  setWalkMode(on: boolean): boolean
  /** Toggle walk mode; returns the state it ended in. */
  toggleWalkMode(): boolean
  isWalkMode(): boolean
  /** Walking speed in metres per second (Shift sprints, Alt creeps). */
  setWalkSpeed(metresPerSecond: number): void
  getWalkSpeed(): number
  /** Current walk state, for a HUD mounting mid-walk. */
  getWalkState(): WalkState
  /** Subscribe to walk state (active / speed / pointer lock). Returns unsubscribe. */
  onWalkStateChange(cb: (state: WalkState) => void): () => void
  /**
   * Analog movement for the on-screen stick, each axis in [-1, 1]. Added to
   * the keyboard, so there is only ever one movement path.
   */
  setWalkMoveInput(forward: number, right: number, up?: number): void
  /** Turn the view by an explicit amount in radians (touch look). */
  walkLook(yawDelta: number, pitchDelta: number): void
  /** Capture the cursor while walking, so a 180° turn is not a drag limit. */
  setWalkPointerLock(on: boolean): void
  /**
   * Apply a positional/rotational/scale offset to a model's pivot group.
   * Pass modelId to target a specific model; defaults to the active model.
   * Rotation values are Euler angles in degrees (X, Y, Z order).
   * Scale can be a uniform number or per-axis object.
   */
  setModelTransform(transform: ModelTransform, modelId?: string): void
  /**
   * Hear about every change to a model's transform — including the ones the
   * viewer makes itself (map satellites). The app mirrors them into sceneStore;
   * without it the Scene panel and group moves worked from stale positions.
   */
  onModelTransformChange(cb: (modelId: string, transform: Required<ModelTransform>) => void): () => void
  /**
   * Host hook: which loaded models carry their own georeferencing.
   *
   * Map mode uses it to send every non-anchor model to its own coordinates.
   * It lives as a callback rather than a store read because resolving a
   * placement needs the georef store, and this module deliberately imports no
   * stores — that separation is why the viewer can be driven from an embed, a
   * test or the SDK without dragging app state in.
   */
  setSatelliteResolver(fn: SatelliteResolver | null): void
  /** Reset a model's transform back to identity. Defaults to the active model. */
  resetModelTransform(modelId?: string): void
  /**
   * Return the world-space bounding box of a model after its pivot transform.
   * Returns null when the model has no geometry or is not loaded.
   *
   * `coordination` is the model's getModelCoordination(), carried along so a
   * consumer that needs the box in the file's REAL coordinates (the map
   * placement applies the IfcMapConversion to the centre) can subtract it.
   */
  getModelBounds(modelId?: string): {
    center: { x: number; y: number; z: number }
    size: { x: number; y: number; z: number }
    coordination?: { x: number; y: number; z: number } | null
  } | null
  /**
   * The model's plan outline in world space, as four ORIENTED corners.
   *
   * `getModelBounds` re-boxes the transformed corners into a world-axis-aligned
   * Box3, which is the right answer for framing a camera and the wrong one for
   * asking "what ground does this cover": a building at 45 degrees to the world
   * axes reports a box twice its own area, and anything keyed off that box
   * reaches into the plot next door. This keeps the rotation.
   */
  getModelFootprint(modelId?: string): Array<{ x: number; z: number }> | null
  /**
   * The fragments model behind a loaded model, for callers that need to read
   * geometry back rather than just draw it.
   *
   * The scene object is not enough for that: fragments frees the CPU copy of
   * every vertex array after upload, so anything serialising the model — the GLB
   * export above all — has to ask the library for the data instead.
   */
  getFragmentsModel(modelId?: string): unknown | null
  /**
   * Translation between a model's own IFC coordinates and the geometry drawn on
   * screen, in SCENE axes, or null when it is not known.
   *
   * ADD this to a position expressed in the model's IFC coordinates to get where
   * that position belongs in the scene. Anything registered against the real
   * file — a surveyed point cloud above all — has to go through here, because a
   * loader is entitled to move geometry for precision and the datum must not be
   * lost when it does.
   */
  getModelCoordination(modelId?: string): { x: number; y: number; z: number } | null
  /**
   * Draw a LOCAL model where its IfcMapConversion puts it on the grid that
   * the scene datum is drawn in (a UTM model loaded beside it). Pass null to
   * undo. Returns true when the model is now placed by its conversion.
   * See coordination-datum, crsPlacement.
   */
  placeByMapConversion(modelId: string, conv: MapConversionLike | null): boolean
  /** Read back a model's transform values (in degrees for rotation). Defaults to active model. */
  getModelTransform(modelId?: string): Required<ModelTransform>
  /** Fit the camera to the combined bounding box of ALL loaded models. */
  frameAllModels(): void
  /**
   * Hide all models except the specified one.
   * Call showAllModels() to restore visibility.
   */
  isolateModel(modelId: string): void
  /** Restore all models to visible. */
  showAllModels(): void
  /**
   * Make a different loaded model the active target for hover/select/frame operations.
   * No-ops silently if the modelId is not currently loaded in the viewer.
   */
  setActiveModel(modelId: string): void
  /** IDs of all models currently loaded in the viewer, in load order. */
  getLoadedModelIds(): string[]
  /**
   * Show or hide a model's geometry in the scene without unloading it.
   * No-ops silently if the modelId is not currently loaded.
   */
  setModelVisible(modelId: string, visible: boolean): void
  /**
   * Side-by-side view of two sets of models (revision compare A | B) with ONE
   * camera and ONE WebGL context: each frame is drawn twice with scissor and
   * viewport, the left half with only `left` visible, the right half with only
   * `right`. Orbit, pan, zoom and framing act on the shared camera, so both
   * halves stay in sync by construction and no geometry is duplicated. Picking
   * still uses the whole canvas. null restores the normal single view.
   */
  setSplitView(split: { left: string[]; right: string[]; /** CSS px covered by UI on the left; the halves share the rest. */ insetLeft?: number } | null): void
  /**
   * Set a uniform presentation opacity on one model or every loaded model.
   * Values are clamped to 0.02–1. Used by scan/BIM comparison modes; geometry
   * and model placements are not changed. Passing 1 restores source opacity.
   */
  setModelOpacity(opacity: number, modelId?: string): void
  /**
   * Fully unload a model from the scene and release its GPU/memory resources.
   * After this call the modelId is no longer valid in the viewer.
   */
  removeModel(modelId: string): Promise<void>
  /**
   * Fit the camera to the active model's bounding box (after pivot transform),
   * from the current viewing angle and with a margin (it fills FIT_FILL of
   * the frame). No-ops silently if no model is active or the model has no
   * geometry.
   */
  frameActiveModel(): void
  /**
   * A small square still of ONE model framed alone (the model list's
   * thumbnail). Other models are hidden, the camera moved, the frame read and
   * everything put back in the same task, so nothing shows on screen.
   * Returns a WebP data URL, or null when the model is not loaded.
   */
  captureModelThumbnail?(modelId: string, px?: number): string | null
  /**
   * Frame one element so it fills `fill` of the frame (default 0.75), seen
   * from `view` (default: the current viewing angle). Resolves false when the
   * element is not in that model or has no geometry.
   */
  frameElement(expressId: number, modelId?: string, opts?: { fill?: number; view?: FitView; animate?: boolean }): Promise<boolean>
  /**
   * The part of the canvas a floating panel covers, in CSS pixels. The view's
   * centre moves into the uncovered part — a lens shift of the projection,
   * not a move of the camera, so orbiting still turns about the model — and
   * framing fits the uncovered width. When the visitor has not moved the
   * camera since the last framing, that framing is redone for the new space.
   * A side left out keeps its last value; `bottom` is a phone's bottom sheet.
   */
  setViewportInsets(insets: { left?: number; right?: number; bottom?: number }, opts?: { animate?: boolean }): void
  /** Elements matching a class, GlobalId and/or name, across the loaded models (or one). */
  findElements(query: ElementQuery): Promise<IFCElementSummary[]>
  /** GlobalIds of elements, in order (null where unknown). */
  getGlobalIds(expressIds: number[], modelId?: string): Promise<(string | null)[]>
  /**
   * Return the Three.js pivot Object3D for the specified model.
   * Used by the GLB exporter to get the correct mesh hierarchy.
   * Returns null if the modelId is not currently loaded.
   */
  getModelObject(modelId: string): import('three').Object3D | null
  /**
   * Move the camera to a specific BCF viewpoint.
   * position: camera eye; direction: normalized look-at vector.
   */
  setCameraViewpoint(
    position:  { x: number; y: number; z: number },
    direction: { x: number; y: number; z: number },
  ): void
  /** Vertical angle of the camera, in degrees; null goes back to its own. */
  setLens(fovDeg: number | null): void
  /**
   * Read the current camera state (position/target/direction + frustum).
   * Shared capture primitive for BCF viewpoints and Tour Mode (D-24).
   */
  getCameraViewpoint(): CameraViewpoint | null
  /**
   * Fly the camera to an explicit position + orbit target with the native
   * camera-controls smooth transition. Unlike setCameraViewpoint (BCF pos+dir,
   * target implied at distance 1), this preserves the stored orbit distance —
   * used by Tour Mode playback.
   */
  setCameraLookAt(position: Vec3Like, target: Vec3Like, animate?: boolean): void
  /**
   * `'ctrl'`: the wheel scrolls whatever hosts the viewer and zooms only with
   * Ctrl/⌘ held (a trackpad pinch sends Ctrl too), with `hint` shown briefly
   * over the canvas when a plain wheel arrives. `'always'` (default) zooms.
   */
  setWheelMode(mode: 'always' | 'ctrl', hint?: string): void
  /**
   * Stop painting frames (a figure scrolled out of view). The scene, the
   * camera and every tool keep their state; resuming paints the next frame.
   */
  setPaused(paused: boolean): void
  /**
   * Slow idle orbit around the scene's target, in degrees per second (0 or
   * `enabled: false` stops it). It stops for good the moment the visitor
   * takes the camera, and never runs under prefers-reduced-motion.
   */
  setTurntable(enabled: boolean, degPerSec?: number): { active: boolean; speed: number }
  /**
   * World-space merged AABB of a set of elements (serialisable, no THREE
   * objects). Reuses the same getMergedBox path as frameElements. Null when
   * the model/elements are unknown or the box is empty.
   */
  getElementsBox(ids: number[], modelId?: string): Promise<{ min: Vec3Like; max: Vec3Like } | null>
  /**
   * World points → container pixels (CSS px, origin top-left). `visible` is
   * false behind the camera or outside the view. For HTML overlays that follow
   * the scene (twin labels); call it per frame.
   */
  projectToScreen(points: Vec3Like[]): Array<{ x: number; y: number; visible: boolean }>
  /**
   * Attributes + Psets/Qtos (same parse as getItemData) AND the world box of
   * many elements at once — what the twin search indexes. Batched internally;
   * entries come back in `ids` order, null where an element is unknown.
   */
  getElementsDetail(ids: number[], modelId: string): Promise<Array<{
    expressId: number
    data: IFCItemData | null
    box: { min: Vec3Like; max: Vec3Like } | null
  }>>
  /**
   * The model's storeys, straight from its spatial structure (no validation
   * run needed): each with its name and every element contained under it.
   */
  getStoreys(modelId?: string): Promise<Array<{ expressId: number; name: string; elementIds: number[] }>>
  /**
   * Art direction: repaint every loaded model from a palette — structure,
   * envelope, glazing, MEP, interiors, other — as flat matte colours (glass
   * translucent). Null puts the models' own materials back.
   */
  applyModelPalette(palette: Record<'structure' | 'envelope' | 'glazing' | 'mep' | 'interiors' | 'other', string> | null, glazingOpacity?: number): Promise<void>
  /**
   * Undo a per-element setColor: resetColor drops the category palette too,
   * so the palette colour of those ids is painted back.
   */
  restoreDefaultColors(modelId: string, ids: number[]): Promise<void>
  /**
   * Art direction: the scene's light — sky/ground ambient, a key "sun" (colour,
   * strength, azimuth and elevation in degrees) and a fill from the opposite
   * side. Null puts the viewer's own lighting back.
   */
  setLighting(light: SceneLighting | null): void
  /** Show or hide the ground grid (art-directed looks hide it); returns what it was. */
  setGridVisible(visible: boolean): boolean
  /** Express ids for IFC GlobalIds in one model (null where the model has no such element). */
  getIdsByGuids(guids: string[], modelId?: string): Promise<(number | null)[]>
  /**
   * Operational twin: paint / hide elements from live device state, in every
   * model. `paint` = modelId → expressId → "#rrggbb:opacity"; null clears.
   * Diffed against what is painted, so a refresh touches only what changed.
   * Validation / IDS overlays win while on; the twin comes back when they end.
   */
  setTwinPaint(plan: { paint: Map<string, Map<number, string>>; hidden: Map<string, Set<number>> } | null): Promise<void>
  /** Names of the model's IfcProject and IfcBuilding (null when absent or empty). */
  getProjectNames(modelId?: string): Promise<{ project: string | null; building: string | null }>
  /** IfcProject's text attributes (naming check, N1); null when the model has no IfcProject. */
  getProjectTexts(modelId?: string): Promise<{ name: string | null; longName: string | null; description: string | null; phase: string | null } | null>
  /**
   * Swap the scene backdrop (solid colour or vertical gradient) and the derived
   * fog / grid colours. Purely visual: no geometry, camera or material state is
   * touched, and the change lands in screenshots and replay clips because it is
   * part of the rendered frame.
   */
  setBackground(settings: BackgroundSettings): void
  /**
   * Capture a PNG snapshot of the current renderer canvas. Returns a data URL.
   * `scale` > 1 renders the frame at that multiple of the on-screen resolution
   * (print boards), capped at the GPU's render-buffer limit; the on-screen view
   * is unchanged.
   *
   * Measurements come WITH their numbers (the labels are HTML, so they are
   * painted onto the frame here); section handles never appear. Pass
   * `annotations: false` for a clean presentation image with no measurements.
   */
  takeSnapshot(scale?: number, options?: { annotations?: boolean }): string
  /**
   * A 2D canvas that repeats every rendered frame WITH the measurement labels
   * painted on it — the surface a video recording should capture. The labels
   * are HTML, so a captureStream of the WebGL canvas records the lines of a
   * measurement and never its numbers. The canvas is only kept up to date
   * while held: call `release()` when the recording stops.
   */
  acquireRecordingCanvas(): { canvas: HTMLCanvasElement; release(): void }
  /**
   * Paint a 2D overlay into every capture that carries annotations — PNG
   * snapshots, clip shots and the recording surface behind clips and GIFs. `s`
   * is device pixels per CSS pixel, so an overlay keeps its on-screen size.
   * Return true when something was drawn. Returns the unregister function.
   */
  addCapturePainter(paint: CapturePainter): () => void
  /**
   * Stable reference to the WebGL canvas (Capture Toolkit replay buffer).
   * Read-only access — callers must never mutate or re-parent the element.
   */
  getCanvas(): HTMLCanvasElement | null
  /**
   * Shot rendering (Clip Studio): draw camera moves frame by frame at an
   * OUTPUT resolution — 1080×1920 for a Reel — instead of recording the screen.
   *
   *   begin(w, h)  resizes only the drawing buffer (the canvas keeps its CSS
   *                size, so nothing reflows), matches the camera's aspect to
   *                the output, and pauses the renderer's own loop
   *   frame(pose)  places the camera, waits for Fragments to stream in what
   *                that pose can see, renders, and returns the canvas — read it
   *                (drawImage / new VideoFrame) before the next await
   *   end()        restores size, camera, projection and the render loop
   *
   * Always pair begin/end (try/finally): between them the on-screen view is
   * frozen at the output aspect.
   */
  beginShotRender(width: number, height: number): Promise<void>
  renderShotFrame(pose: { position: Vec3Like; target: Vec3Like; fovDeg: number }): Promise<HTMLCanvasElement>
  endShotRender(): Promise<void>
  /**
   * Lazily load and return the GIS map subsystem (separate chunk, created once
   * per viewer, disposed with it). Nothing GIS-related loads until first call.
   */
  getGeo(): Promise<import('./geo/geo-system').GeoSystemAPI>
  /**
   * Re-place non-anchor models on the map, if map mode is already up.
   *
   * Deliberately NOT `getGeo().then(...)`: that would CREATE the geo system, so
   * loading a second model would drag the whole map chunk in for a user who
   * never opened the map. This is inert unless the map is already running.
   */
  refreshMapSatellites(): void
  /**
   * Lazily load and return the Sun & Moon study subsystem (separate chunk,
   * created once per viewer, disposed with it).
   */
  getSolar(): Promise<import('./solar/solar-system').SolarSystemAPI>
  /**
   * Lazily load the solar ANALYSIS (sun hours, irradiation, sensors, heatmap) —
   * its own chunk, created once per viewer, disposed with it.
   */
  getSolarAnalysis(): Promise<import('./solar-analysis/analysis-system').SolarAnalysisAPI>
  /**
   * Lazily load the rain-flood simulation (grid from the IFC and the map,
   * water layer, GPU solver in a worker) — its own chunk, created once per
   * viewer, disposed with it.
   */
  getFlood(): Promise<import('../features/flood/system').FloodSystemAPI>
  /** Lazily load the rain-triggered slope hazard study (runs on the flood grid). */
  getHazard(): Promise<import('../features/hazard/system').HazardSystemAPI>
  /**
   * Lazily load and return the point cloud subsystem (separate chunk, created
   * once per viewer, disposed with it). Point clouds render in THIS scene with
   * THIS camera; the IFC model is never moved to accommodate them.
   */
  getPointClouds(): Promise<import('./pointcloud/point-cloud-system').PointCloudSystemAPI>
  /**
   * Lazily load the vector layer subsystem (GeoJSON / WFS routes, zones,
   * points). Separate chunk, created once per viewer.
   */
  getVectorLayers(): Promise<import('./layers/vector-layer-system').VectorLayerSystemAPI>
  /**
   * World-space ground height under (x, z) from the running map — terrain as
   * displayed, or the basemap plane. Null when the map is off. Never creates
   * the geo system.
   */
  mapGroundAt(x: number, z: number): number | null
  /** Scene height of a level over the datum on the map's relief as drawn. Null without relief. */
  mapLevelY(elevationM: number): number | null
  /**
   * The map's own lat/lon ↔ scene pairing (geo-system getAnchor): what data
   * layers project through while the map is on. Null when the map is off.
   * Never creates the geo system.
   */
  mapAnchor(): { placement: import('./geo/geo-types').GeoPlacement; scene: { x: number; z: number }; floorY: number } | null
  /**
   * The point cloud system if it is already loaded, else null. For callers that
   * must apply a change in the same tick they read it back (group moves read
   * the cloud's new bounds right after moving it).
   */
  peekPointClouds(): import('./pointcloud/point-cloud-system').PointCloudSystemAPI | null
  /**
   * Lazy mesh importer. Owns every GPU resource a GLB/OBJ import touches; the
   * IFC model is never moved to accommodate one.
   */
  getMeshes(): Promise<import('./mesh/mesh-system').MeshSystemAPI>
  /**
   * Lazy 3D video surfaces. Video elements, decoders and GPU textures are
   * created only after the user opens a clip and disposed with the viewer.
   */
  getVideos(): Promise<import('./video/video-system').VideoSystemAPI>
  /**
   * Switch between standard WebGL rendering and quality mode (SSAO + edge detection).
   * Falls back silently to standard if postproduction failed to initialise on this GPU.
   */
  setRenderQuality(quality: 'standard' | 'quality'): void
  /**
   * The measurement engine (lib/measure): the active tool, the measurement being
   * drawn, every finished measurement and the overlay they draw. While a tool is
   * active, click-select, hover highlight and the context menu stand down.
   */
  getMeasure(): MeasureSystem
  /** Remove all placed measurements from the scene. */
  clearMeasurements(): void

  // ─── Sections ────────────────────────────────────────────────────────────────
  /**
   * Section planes (plan, elevation, face-aligned) and the section box, with
   * their in-scene handles. Every cut is a global renderer plane, and picking —
   * selection as well as measurement — only ever hits what the cut left.
   */
  getSections(): SectionSystem
  /**
   * Storey levels of every visible model, bottom to top, in scene metres (the
   * height a plan cut is measured from). Calibrated against the geometry, so
   * millimetre and offset models come out right; merged across federated
   * models. Empty when no model has IfcBuildingStorey entities.
   */
  /** Of every model shown, or of one of them. */
  getStoreyLevels(modelId?: string): Promise<Array<{ name: string; y: number }>>
  /** Remove all section planes and the box, and close any open storey view. */
  cleanupSectionAndPlans(): void

  // ─── Technical drawings (see docs/DRAWINGS.md) ───────────────────────────────
  /** What drawings need of the scene: where to lay a sheet in 3D and how to redraw. */
  drawingHost(): { scene: THREE.Scene; requestRender(): void }
  /** What the Gaussian-splat and 360-photo layers need: scene, WebGL renderer, live camera, canvas. */
  splatHost(): { scene: THREE.Scene; renderer: THREE.WebGLRenderer; camera(): THREE.Camera; canvas: HTMLCanvasElement; requestRender(): void; getView(): { position: THREE.Vector3; target: THREE.Vector3 }; setView(position: THREE.Vector3, target: THREE.Vector3, smooth?: boolean): void } | null
  /** The shared scene picker (measure/section snapping); used by the As-Built point-pair tool. */
  getScenePicker(): import('./measure/picker').ScenePicker
  /** Every visible model's triangles in scene space, per IFC class; the source of plans and sections. */
  collectDrawingSoups(skip: RegExp): Promise<Map<string, Float32Array[]>>
  /** The scene's box in scene space, or null with nothing loaded. */
  drawingSceneBounds(): THREE.Box3 | null
  /**
   * Cut the visible models with horizontal planes at these scene heights, as they
   * are read: memory holds one batch, never the model. Per height, the cut
   * segments (x1,y1,x2,y2 in plan metres) of each IFC class. Rejects on abort.
   */
  cutFloorPlans(heights: number[], o: { skip?: RegExp; signal?: AbortSignal; onProgress?(fraction: number): void }): Promise<[string, Float32Array][][]>
  /** Centres of elements by GlobalId in model XY (x, −z), across all models. */
  drawingElementCenters(guids: string[]): Promise<Map<string, { x: number; y: number }>>
  /** The 3D camera in model XY, for the marker on the sheet. */
  drawingCamera(): { x: number; y: number; dx: number; dy: number } | null

  // ─── Floor plan / storey views ───────────────────────────────────────────────
  /**
   * Detect IfcBuildingStorey entities and create a section view for each one.
   * Returns an array of { id, name } descriptors for the UI.
   * Must be called after at least one model is loaded.
   */
  createStoreyViews(): Promise<{ id: string; name: string }[]>
  /**
   * Open a storey section view by ID — switches the camera to 2D plan mode.
   * Close with closeStoreyView().
   */
  openStoreyView(id: string): void
  /** Exit the active section view and return the camera to 3D orbit mode. */
  closeStoreyView(): void
  /**
   * Return all views currently in the Views component (storeys + any manually added).
   * id is the key used by openStoreyView / closeStoreyView.
   */
  getViews(): { id: string; name: string }[]

  dispose(): void
}

// ─── Highlight material presets ──────────────────────────────────────────────

const HOVER_MAT: FRAGS.MaterialDefinition = {
  color: new THREE.Color(getSceneTheme().highlight.hover),
  renderedFaces: FRAGS.RenderedFaces.TWO,
  opacity: 0.45,
  transparent: true,
  preserveOriginalMaterial: true,
}

const SELECT_MAT: FRAGS.MaterialDefinition = {
  color: new THREE.Color(getSceneTheme().highlight.select),
  renderedFaces: FRAGS.RenderedFaces.TWO,
  opacity: 0.75,
  transparent: true,
  preserveOriginalMaterial: true,
}

const VALIDATION_ERROR_MAT: FRAGS.MaterialDefinition = {
  color: new THREE.Color(getSceneTheme().highlight.error),
  renderedFaces: FRAGS.RenderedFaces.TWO,
  opacity: 0.85,
  transparent: true,
  preserveOriginalMaterial: true,
}

const VALIDATION_WARN_MAT: FRAGS.MaterialDefinition = {
  color: new THREE.Color(getSceneTheme().highlight.warn),
  renderedFaces: FRAGS.RenderedFaces.TWO,
  opacity: 0.85,
  transparent: true,
  preserveOriginalMaterial: true,
}

const VALIDATION_INFO_MAT: FRAGS.MaterialDefinition = {
  color: new THREE.Color(getSceneTheme().highlight.info),
  renderedFaces: FRAGS.RenderedFaces.TWO,
  opacity: 0.7,
  transparent: true,
  preserveOriginalMaterial: true,
}

// IDS failure overlay — danger hue at higher opacity than the validation tri-color.
// IDS and validation highlights are mutually exclusive (shared overlay channel),
// so the two never appear together.
const IDS_FAIL_MAT: FRAGS.MaterialDefinition = {
  color: new THREE.Color(getSceneTheme().highlight.error),
  renderedFaces: FRAGS.RenderedFaces.TWO,
  opacity: 0.9,
  transparent: true,
  preserveOriginalMaterial: true,
}

// Isolate-issues mode: while an overlay is on, every element that ISN'T flagged is
// repainted with this faint neutral so the coloured problems read clearly in
// context (and stay visible through ghosted geometry, since it's transparent and
// writes no depth). Flat (preserveOriginalMaterial:false) so the model reads as a
// uniform ghost; resetHighlight() reverts cleanly to the per-category palette.
const OVERLAY_GHOST_MAT: FRAGS.MaterialDefinition = {
  color: new THREE.Color(getSceneTheme().highlight.ghost),
  renderedFaces: FRAGS.RenderedFaces.TWO,
  opacity: 0.1,
  transparent: true,
  preserveOriginalMaterial: false,
}

/**
 * Repaint the shared highlight colours for a theme. The Color objects are
 * mutated in place, so every definition spread from these presets follows.
 */
function applyHighlightTheme(t: SceneTheme): void {
  const h = t.highlight
  HOVER_MAT.color.set(h.hover)
  SELECT_MAT.color.set(h.select)
  SELECT_MAT.opacity = h.selectOpacity
  for (const m of [HOVER_MAT, SELECT_MAT] as Array<FRAGS.MaterialDefinition & { _explicitProps?: string[] }>) {
    if (h.tint) m._explicitProps = ['color', 'opacity', 'transparent']
    else delete m._explicitProps
  }
  VALIDATION_ERROR_MAT.color.set(h.error)
  VALIDATION_WARN_MAT.color.set(h.warn)
  VALIDATION_INFO_MAT.color.set(h.info)
  IDS_FAIL_MAT.color.set(h.error)
  OVERLAY_GHOST_MAT.color.set(h.ghost)
}

/**
 * A model's unit assignment, read once per model: a measure that names no unit
 * is in the project's (a U-value of 1.2 in a project that assigns W/(m²·K)).
 * Never rejects — a model without an IfcProject simply has no units to give.
 */
const projectUnitsByModel = new WeakMap<FRAGS.FragmentsModel, Promise<ProjectUnits>>()
function projectUnitsOf(model: FRAGS.FragmentsModel): Promise<ProjectUnits> {
  let units = projectUnitsByModel.get(model)
  if (!units) {
    units = (async () => {
      try {
        const ids = Object.values(await model.getItemsOfCategories([/^IFCPROJECT$/])).flat()
        if (ids.length === 0) return {}
        const [project] = await model.getItemsData([ids[0]], PROJECT_UNITS_CONFIG)
        return parseProjectUnits(project)
      } catch (err) {
        console.debug('[Viewer] project units unavailable:', err)
        return {}
      }
    })()
    projectUnitsByModel.set(model, units)
  }
  return units
}

// ─── Factory ─────────────────────────────────────────────────────────────────

/**
 * Paint the category palette onto a model. Batched by palette entry (≤25 calls
 * instead of one per element). Shared by the load path and by
 * setPresentationLook(null), which has to put exactly this back.
 */
async function paintPalette(model: FRAGS.FragmentsModel, typeMap: Map<number, string>): Promise<void> {
  const colorBatches:   Map<number, number[]> = new Map()
  const opacityBatches: Map<number, number[]> = new Map()
  for (const [localId, rawType] of typeMap.entries()) {
    const pal = IFC_PALETTE[rawType] ?? IFC_PALETTE[canonicalType(rawType)]
    if (!pal) continue
    const cb = colorBatches.get(pal.color) ?? []; cb.push(localId); colorBatches.set(pal.color, cb)
    if (pal.opacity !== undefined) {
      const ob = opacityBatches.get(pal.opacity) ?? []; ob.push(localId); opacityBatches.set(pal.opacity, ob)
    }
  }
  // What setColor/setOpacity paint, but stored once per colour and not once per
  // element: every later highlight is compared with the whole list, so 20 000
  // entries made selecting a storey take seconds (see also lookMaterial).
  const once = (def: object): FRAGS.MaterialDefinition => ({ ...def, preserveOriginalMaterial: false }) as FRAGS.MaterialDefinition
  for (const [hex, ids] of colorBatches) await model.highlight(ids, once({ color: new THREE.Color(hex), _explicitProps: ['color'] }))
  for (const [opacity, ids] of opacityBatches) {
    await model.highlight(ids, once({ opacity, transparent: opacity < 1, _explicitProps: ['opacity', 'transparent'] }))
  }
}

/**
 * A complete material for presentation looks. setColor/setOpacity mark their
 * materials `preserveOriginalMaterial`, which the fragments' material list
 * never de-duplicates: every call appends one entry PER ITEM, and the list's
 * ids are capped at 65 535 — a 2 000-element tower overflowed ("Fragments:
 * Memory overflow!") after ~30 repaints, i.e. one style pack. A full material
 * is de-duplicated by value, so repainting the same colours adds nothing.
 */
/** Mark of the colours that a list explains. They light themselves in part: in the shade, yellow was brown and blue black. */
const KEYED = 'keyed-colour'
function lookMaterial(color: THREE.ColorRepresentation, opacity = 1): FRAGS.MaterialDefinition {
  return {
    color: new THREE.Color(color),
    opacity,
    transparent: opacity < 0.999,
    renderedFaces: FRAGS.RenderedFaces.TWO,
    preserveOriginalMaterial: false,
  }
}

/** The category palette as de-duplicated look materials (presentation captures only). */
async function paintPaletteFlat(model: FRAGS.FragmentsModel, typeMap: Map<number, string>): Promise<void> {
  const batches = new Map<string, { color: number; opacity: number; ids: number[] }>()
  for (const [localId, rawType] of typeMap.entries()) {
    const pal = IFC_PALETTE[rawType] ?? IFC_PALETTE[canonicalType(rawType)]
    if (!pal) continue
    const opacity = pal.opacity ?? 1
    const key = `${pal.color}:${opacity}`
    const b = batches.get(key) ?? { color: pal.color, opacity, ids: [] }
    b.ids.push(localId)
    batches.set(key, b)
  }
  for (const b of batches.values()) await model.highlight(b.ids, lookMaterial(b.color, b.opacity))
}

export function createViewer(container: HTMLElement): ViewerAPI {
  // ── Wheel: zoom, or leave it to the page (setWheelMode) ───────────────────
  // Capture phase on the container runs before camera-controls' listener on
  // the canvas, so stopping it there is enough. NOT preventDefault: the
  // browser then scrolls the host page, through the iframe boundary.
  let wheelMode: 'always' | 'ctrl' = 'always'
  let wheelHintText = 'Ctrl + scroll to zoom'
  let wheelHintEl: HTMLDivElement | null = null
  let wheelHintTimer: ReturnType<typeof setTimeout> | null = null
  const showWheelHint = (): void => {
    if (!wheelHintEl) {
      wheelHintEl = document.createElement('div')
      wheelHintEl.setAttribute('role', 'status')
      Object.assign(wheelHintEl.style, {
        position: 'absolute', inset: '0', display: 'flex', alignItems: 'center', justifyContent: 'center',
        pointerEvents: 'none', zIndex: '40', opacity: '0', transition: 'opacity 160ms ease',
      })
      const pill = document.createElement('span')
      Object.assign(pill.style, {
        padding: '8px 14px', borderRadius: '999px', font: '500 13px/1.3 system-ui, sans-serif',
        color: '#fff', background: 'rgba(9, 9, 13, 0.72)', backdropFilter: 'blur(6px)',
      })
      wheelHintEl.appendChild(pill)
      if (getComputedStyle(container).position === 'static') container.style.position = 'relative'
      container.appendChild(wheelHintEl)
    }
    ;(wheelHintEl.firstChild as HTMLSpanElement).textContent = wheelHintText
    wheelHintEl.style.opacity = '1'
    if (wheelHintTimer) clearTimeout(wheelHintTimer)
    wheelHintTimer = setTimeout(() => { if (wheelHintEl) wheelHintEl.style.opacity = '0' }, 1100)
  }
  // Engaged: the reader has clicked or dragged inside the view, so the wheel
  // is meant for it — until the pointer leaves. Ctrl-only zoom is right for a
  // reader scrolling PAST a figure; for one exploring a twin inside it, having
  // to hold Ctrl on every zoom is what made the camera feel stuck.
  let wheelEngaged = false
  container.addEventListener('pointerdown', () => { wheelEngaged = true }, { capture: true, passive: true })
  container.addEventListener('pointerleave', () => { wheelEngaged = false }, { passive: true })
  container.addEventListener('wheel', (e) => {
    if (wheelMode !== 'ctrl' || wheelEngaged || e.ctrlKey || e.metaKey) return
    // A pinch re-raised as a plain wheel by camera-nav: the original passed.
    if ((e as unknown as Record<string, unknown>)[PINCH_DOLLY_MARK]) return
    e.stopPropagation()
    showWheelHint()
  }, { capture: true, passive: true })


  const components = new OBC.Components()
  const worlds     = components.get(OBC.Worlds)
  const world      = worlds.create<OBC.SimpleScene, OBC.OrthoPerspectiveCamera, OBCF.PostproductionRenderer>()

  world.scene    = new OBC.SimpleScene(components)
  // A laptop with two GPUs draws with the slow one unless asked. Phones have one.
  world.renderer = new OBCF.PostproductionRenderer(components, container, { powerPreference: 'high-performance' })
  world.renderer.showLogo = false
  world.camera   = new OBC.OrthoPerspectiveCamera(components)

  const wr = world.renderer.three
  // ── Split view (setSplitView) ──
  // The renderer's own render() is wrapped once; with no split active it is a
  // straight call. Kept here because fragments buffers live in THIS context
  // only (a second renderer cannot draw them).
  let splitView: { left: string[]; right: string[]; insetLeft: number } | null = null
  const splitCam = new THREE.PerspectiveCamera()
  const splitOrtho = new THREE.OrthographicCamera()
  {
    const baseRender = wr.render.bind(wr)
    const half = (cam: THREE.Camera, aspect: number): THREE.Camera => {
      if ((cam as THREE.PerspectiveCamera).isPerspectiveCamera) {
        splitCam.copy(cam as THREE.PerspectiveCamera)
        splitCam.aspect = aspect
        splitCam.updateProjectionMatrix()
        return splitCam
      }
      const o = cam as THREE.OrthographicCamera
      splitOrtho.copy(o)
      const h = (o.top - o.bottom) / 2, cx = (o.left + o.right) / 2
      splitOrtho.left = cx - h * aspect; splitOrtho.right = cx + h * aspect
      splitOrtho.updateProjectionMatrix()
      return splitOrtho
    }
    wr.render = (scene: THREE.Object3D, camera: THREE.Camera): void => {
      const sv = splitView
      if (!sv || camera !== world.camera.three || wr.getRenderTarget() !== null) { baseRender(scene, camera); return }
      const size = wr.getSize(new THREE.Vector2())
      const x0 = Math.min(Math.max(0, Math.round(sv.insetLeft)), Math.floor(size.x / 2))
      const w = Math.floor((size.x - x0) / 2), h = size.y
      const objs = (ids: string[]) => ids.map((id) => modelObjects.get(id)?.object).filter((o): o is THREE.Object3D => !!o)
      const left = objs(sv.left), right = objs(sv.right)
      const was = new Map<THREE.Object3D, boolean>([...left, ...right].map((o) => [o, o.visible]))
      const cam = half(camera, w / Math.max(1, h))
      const autoClear = wr.autoClear
      try {
        wr.setScissorTest(true)
        // Clear the strip under the UI too, so no stale single-view frame shows there.
        wr.setViewport(0, 0, size.x, size.y); wr.setScissor(0, 0, size.x, size.y); wr.clear()
        for (const [x, show, hide] of [[x0, left, right], [x0 + w, right, left]] as const) {
          for (const o of show) o.visible = was.get(o) ?? true
          for (const o of hide) o.visible = false
          wr.setViewport(x, 0, w, h)
          wr.setScissor(x, 0, w, h)
          wr.autoClear = true
          baseRender(scene, cam)
        }
      } finally {
        for (const [o, v] of was) o.visible = v
        wr.setScissorTest(false)
        wr.setViewport(0, 0, size.x, size.y)
        wr.setScissor(0, 0, size.x, size.y)
        wr.autoClear = autoClear
      }
    }
  }
  // ── Render density on touch devices ──
  // ThatOpen renders at min(devicePixelRatio, 2). On a phone that is 2x: four
  // times the pixels of 1x, on the weakest GPU the app runs on, for detail a
  // 6-inch Retina screen barely shows. The 'standard' quality (the default)
  // renders phones and tablets at 1.5x — ~44% fewer pixels per frame, so
  // orbiting stays fluid and the battery lasts — and 'quality' gives them the
  // full 2x back. Desktop is untouched.
  const coarsePointer = typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    && window.matchMedia('(pointer: coarse)').matches
  const densityFor = (quality: 'standard' | 'quality'): number =>
    Math.min(window.devicePixelRatio || 1, startedAfterLoadCrash() ? 1.25 : coarsePointer && quality !== 'quality' ? 1.5 : 2)
  if (coarsePointer) wr.setPixelRatio(densityFor('standard'))

  // ── Render governor (docs/DEVICE_PERFORMANCE.md) ──
  // Draw only when the picture can have changed, and fewer pixels while the
  // camera moves if this GPU cannot fill the screen in time.
  const frameGate = new FrameGate(performance.now())
  let baseDensity = wr.getPixelRatio()
  if (startedAfterLoadCrash()) { baseDensity = Math.min(baseDensity, 1.25); wr.setPixelRatio(baseDensity) }
  // A 1x screen shows every missing pixel; a dense one hides half of them.
  let resolution = new ResolutionGovernor(baseDensity >= 1.5 ? 0.5 : 0.7)
  let gesture = new GestureScale(resolution)
  /** Decided when a gesture starts (fewerPixelsCanHelp). */
  let mayBlur = false
  /** The picture of a camera at rest: many drawings, averaged (still-image.ts). */
  let stillSampler: StillSampler | null = null
  let stillImage: StillImage | null = null
  /** Size of the IFC of each open model. */
  const modelBytes = new Map<string, number>()
  let wokenAt = -Infinity
  let cameraMoving = false
  let lastMoveFrame = 0
  /** Last camera input while a scan draws fewer points for it; 0 = it draws them all. */
  let scanBusyAt = 0
  let effectsHeld = false
  /** Set once the engine is up: its slow refresh must not outlive the viewer. */
  let stopEngineRefresh: (() => void) | null = null
  /** When the engine last sent a tile to the scene. */
  let tileAt = -Infinity
  /** The models being built again after a lost context; settled when they stand. */
  let recovering: Promise<void> = Promise.resolve()
  /** What the engine may keep; lowered when the GPU runs out (see "Losing the GPU"). */
  const budget = engineBudget()
  /** Fewer drawing orders per tile. `?tiles=0`: as the engine lists them, to compare or to rule this out. */
  const tileRanges = ((): ReturnType<typeof createTileRanges> | null => {
    try { if (new URLSearchParams(window.location.search).get('tiles') === '0') return null } catch { /* no URL */ }
    return createTileRanges({ maxKeptBytes: isMemoryConstrained() ? 24e6 : 128e6 })
  })()
  /** components.init() draws at once, before the rest of this function has run. */
  let governorReady = false
  let wakes = 0
  let drawn = 0
  /** The scene says itself how often it needs drawing (the map): a hover alone changes nothing. */
  let selfPaced = false
  /** The camera counts as still after this: the engine is told where it stopped. */
  const SETTLE_MS = 140
  /**
   * A still camera gets its full resolution back after this. Longer than the gap
   * between two wheel notches: each change resizes the canvas, which can stop
   * the page for a moment.
   */
  const RESTORE_MS = 500
  /** `?governor=0`: the engine's own behaviour, to compare or to rule this out. */
  const GOVERNOR_OFF = (() => { try { return new URLSearchParams(window.location.search).get('governor') === '0' } catch { return false } })()
  /** Late detail (sharper tiles, streamed elements) has usually arrived by then. */
  const REMAKE_MS = 2500
  /** Nothing has changed for this long: the engine may refresh slowly too. */
  const STILL_MS = 1500
  const ENGINE_IDLE_REFRESH_MS = 900
  const wakeRenderer = (): void => { wokenAt = performance.now(); frameGate.wake(wokenAt); if (import.meta.env.DEV) wakes++ }
  const setDensity = (ratio: number): void => {
    if (Math.abs(wr.getPixelRatio() - ratio) < 1e-3) return
    wr.setPixelRatio(ratio)
    try { if (postproductionReady) world.renderer!.postproduction.setSize(wr.domElement.width, wr.domElement.height) } catch { /* not initialised */ }
  }
  /** Ambient occlusion is the dearest pass: held while a struggling GPU moves. */
  const holdEffects = (hold: boolean): void => {
    if (hold === effectsHeld) return
    try {
      const pp = world.renderer!.postproduction
      // The split view has its own reason to keep them off, and puts them back.
      if (hold && (!pp.enabled || splitView)) return
      pp.enabled = !hold
      effectsHeld = hold
    } catch { /* not initialised */ }
  }
  /** Full resolution and effects, now: for the still picture and before any capture. */
  const settleRenderer = (): void => {
    if (!governorReady) return
    cameraMoving = false
    gesture.pause()
    // A capture owns the buffer and its size while it runs.
    if (shotSession) return
    setDensity(baseDensity)
    holdEffects(false)
    wakeRenderer()
  }
  /** The camera stopped: the picture sharpens a little later (RESTORE_MS). */
  const cameraStopped = (): void => {
    if (!governorReady) return
    cameraMoving = false
    gesture.pause()
    // Resting changes nothing in the picture: it may start to sharpen. A tile that
    // came with the last move keeps its own news.
    frameGate.wake(performance.now(), ACTIVE_MS, false)
    wokenAt = -Infinity
  }
  {
    const renderer = world.renderer
    const engineDraw = renderer.update.bind(renderer)
    // The engine asks for its next frame after drawing this one: one exception
    // here (a lost context, a broken tile) and the view froze for good.
    let failures = 0
    // First in the list, so a recording copies the averaged picture too.
    let sampling = false
    renderer.onAfterUpdate.add(() => {
      if (!sampling || !stillSampler) return
      try { (stillImage ??= new StillImage(wr)).add(stillSampler.end()) } catch (err) {
        log.warn('still image off:', err)
        stillSampler = null
      }
    })
    const samplesHere = (): number => {
      const c = wr.domElement
      return stillSamplesFor(c.width * c.height, coarsePointer, startedAfterLoadCrash(), [...modelBytes.values()].reduce((a, b) => a + b, 0))
    }
    let stillKey = ''
    let busy = false
    let remade = false
    /** One drawing; at rest it is one sample of the still picture. */
    const draw = (changed = true, lively = true): void => {
      let undo: (() => void) | null = null
      try {
        const c = wr.domElement
        const still = governorReady && !cameraMoving && !shotSession && !splitView && !wr.xr.isPresenting
          && Math.abs(wr.getPixelRatio() - baseDensity) < 1e-3 && !wr.getContext().isContextLost()
        const key = `${c.width}x${c.height}x${modelBytes.size}`
        if (key !== stillKey) { stillKey = key; stillImage?.free(); stillSampler = new StillSampler(samplesHere()) }
        // `__ifcStillOff` in the console: the plain frame, to compare.
        const off = import.meta.env.DEV && (globalThis as Record<string, unknown>).__ifcStillOff === true
        const by = stillSampler?.begin({ still: still && !off, changed, lively }) ?? null
        sampling = by !== null
        if (by) undo = jitterLens(world.camera.three, by, c.width, c.height)
        engineDraw()
        failures = 0
      } catch (err) {
        if (failures++ === 0) log.error('a frame could not be drawn:', err)
        renderer.needsUpdate = false
      } finally {
        sampling = false
        undo?.()
      }
    }
    const seenCam = new THREE.Matrix4()
    const seenProj = new THREE.Matrix4()
    const cssSize = new THREE.Vector2()
    // What a plain model scene holds. The map says how often it needs drawing
    // (redrawInterval). Anything else at the root (particles, splats, a scan
    // arriving) may animate by itself: draw every tick.
    const still = (o: THREE.Object3D): boolean => !o.visible || (o as THREE.Light).isLight === true || o === grid.three
      || o === selectionBox || o.name === 'measure-overlay' || o.name === 'section-gizmos' || o.name.startsWith('ifc-model-pivot-')
    renderer.update = (): void => {
      if (!renderer.enabled || !renderer.currentWorld) return
      const now = performance.now()
      // 'rest' does not always come: a map pan sets the pose without a glide,
      // and a press that moves nothing never rests.
      if (scanBusyAt && now - Math.max(scanBusyAt, lastMoveFrame) > SETTLE_MS) {
        scanBusyAt = 0
        pointCloudInstance?.setInteractionActive(false)
      }
      if (!governorReady) { draw(); return }
      const cam = world.camera.three
      // Relief that arrives late may rise under a camera at rest.
      keepAboveGround()
      const moved = !seenCam.equals(cam.matrixWorld) || !seenProj.equals(cam.projectionMatrix)
      const every = redrawInterval(world.scene.three.children, still)
      selfPaced = every > 0 && every < Infinity
      const changed = moved || renderer.needsUpdate || every <= 0
      if (!moved && cameraMoving && now - lastMoveFrame > SETTLE_MS) { cameraStopped(); fragmentUpdates.request() }
      if (!moved && !cameraMoving && now - lastMoveFrame > RESTORE_MS
        && (effectsHeld || Math.abs(wr.getPixelRatio() - baseDensity) > 1e-3) && !shotSession) settleRenderer()
      const sharpening = !moved && !cameraMoving && !shotSession && stillSampler?.wantsMore === true
      if (!frameGate.shouldRender(now, changed, sharpening ? 0 : every)) return
      // What was announced, streaming that has just ended, and once more a while
      // after the camera stopped: the finished picture is made again after each.
      if (moved) remade = false
      const settled = !remade && now - lastMoveFrame > REMAKE_MS
      if (settled) remade = true
      const announced = renderer.needsUpdate || frameGate.news || now - wokenAt < ACTIVE_MS || (busy && every > 0) || settled
      busy = every <= 0
      if (import.meta.env.DEV) drawn++
      if (moved && !shotSession) {
        // Judged by the camera, not by input events: walking and turntables count.
        if (!cameraMoving) {
          const size = wr.getSize(cssSize)
          let effects = effectsHeld
          try { effects ||= postproductionReady && renderer.postproduction.enabled } catch { /* not initialised */ }
          mayBlur = fewerPixelsCanHelp(size.x * size.y * baseDensity ** 2, baseDensity, effects)
        }
        const scale = !mayBlur ? 1 : cameraMoving ? gesture.frame(now, now - lastMoveFrame) : gesture.start(now)
        holdEffects(scale < 1)
        setDensity(baseDensity * scale)
        cameraMoving = true
        lastMoveFrame = now
        fragmentUpdates.request()
      }
      draw(announced, every < QUIET_REDRAW_MS)
      seenCam.copy(cam.matrixWorld)
      seenProj.copy(cam.projectionMatrix)
    }
    renderer.onResize.add(wakeRenderer)
  }
  // Any press, key or wheel, in the scene or in a panel, may change the picture;
  // so may a pointer over the canvas (hover highlight). Over the map a full
  // drawing is dear and comes soon anyway, and the highlight announces itself:
  // only a drag or a tool that follows the pointer asks for every frame there.
  const wakeEvents = ['pointerdown', 'pointerup', 'keydown', 'wheel', 'input', 'change', 'drop'] as const
  for (const e of wakeEvents) document.addEventListener(e, wakeRenderer, { capture: true, passive: true })
  document.addEventListener('visibilitychange', wakeRenderer)
  const onPointerOver = (e: PointerEvent): void => {
    const follows = !selfPaced || e.buttons !== 0
      || measureSystem.isActive() || sectionSystem.isPlacing() || sectionSystem.isOverHandle()
    if (follows) wakeRenderer(); else frameGate.notice(performance.now())
  }
  container.addEventListener('pointermove', onPointerOver, { passive: true })
  wr.shadowMap.enabled   = true
  wr.shadowMap.type      = THREE.PCFShadowMap   // PCFSoftShadowMap deprecated in Three.js r175+

  // ── Losing the GPU ──
  // iOS reclaims a tab's WebGL context under memory pressure (a second heavy
  // tab, the map, a big model) and the canvas goes blank. three.js already
  // keeps the context restorable and re-uploads what it draws; the postpro
  // targets need their size back. Safari often never gives the context back,
  // though — after a few seconds the visitor gets a toast with a reload
  // instead of a black viewer that looks like a crash.
  {
    const canvas = wr.domElement
    // The engine answers a restored context by building a SECOND renderer on the
    // same canvas. Everything here (split view, captures, density, map) holds the
    // first one, which three.js restores by itself, so the first one stays.
    const engine = world.renderer as unknown as { onContextBack?: EventListener }
    if (typeof engine.onContextBack === 'function') canvas.removeEventListener('webglcontextrestored', engine.onContextBack, false)
    let lostTimer: ReturnType<typeof setTimeout> | null = null
    const tellGpuLost = (): void => {
      void Promise.all([import('../stores/toastStore'), import('../i18n/config')]).then(([{ toast }, { default: i18n }]) => {
        toast(i18n.t('toasts:viewer.gpuLost'), 'error', {
          duration: 0,
          action: { label: i18n.t('toasts:viewer.reload'), run: () => window.location.reload() },
        })
      }).catch(() => { /* nothing left to tell */ })
    }
    const losses = new ContextLossPolicy()
    let lossCount = 0
    let offReload: (() => void) | null = null
    /** Second resort: the app loads the models again from the cache or their files. */
    const reloadFromFiles = async (ids: string[]): Promise<void> => {
      const [{ loadingController }, { appBus }] = await Promise.all([import('./loading/controller'), import('./event-bus')])
      const controls = world.camera.controls
      foldOrbitOffset()
      const position = controls.getPosition(new THREE.Vector3())
      const target = controls.getTarget(new THREE.Vector3())
      offReload?.()
      offReload = appBus.on('load:idle', () => {
        offReload?.()
        offReload = null
        void controls.setLookAt(position.x, position.y, position.z, target.x, target.y, target.z, false)
        fragmentUpdates.request()
      })
      log.info(`reloading ${ids.length} model(s) into the new WebGL context`)
      // False too for a viewer outside the app (an article's figure).
      if (!await loadingController.reloadModels(ids)) tellGpuLost()
    }
    /**
     * A new context has nothing to draw the models from (see model-rebuild.ts),
     * and three.js throws on every frame trying: take them out of the picture
     * and build them again in place, one at a time to keep the memory peak low.
     */
    const recoverModels = async (loss: number): Promise<void> => {
      const ids = [...modelObjects.keys()]
      if (ids.length === 0) return
      for (const id of ids) { const pivot = modelPivots.get(id); if (pivot) pivot.visible = false }
      const step = losses.recover(performance.now())
      if (step.density < 1) {
        baseDensity = Math.max(0.75, baseDensity * step.density)
        budget.gpuBytes *= step.budget
        settleRenderer()
        log.warn(`context lost again: density ${baseDensity.toFixed(2)}, GPU budget ${Math.round(budget.gpuBytes / 1e6)} MB`)
      }
      if (!step.reload) { tellGpuLost(); return }
      const failed: string[] = []
      for (const id of ids) {
        // Lost again meanwhile: that recovery is queued behind this one.
        if (loss !== lossCount) return
        try { await rebuildInPlace(id) } catch (err) {
          log.warn(`"${id}" not rebuilt in place:`, err)
          if (modelObjects.has(id)) failed.push(id)
        }
      }
      if (loss === lossCount && failed.length) await reloadFromFiles(failed)
    }
    canvas.addEventListener('webglcontextlost', () => {
      log.warn('WebGL context lost')
      lossCount++
      if (lostTimer) clearTimeout(lostTimer)
      lostTimer = setTimeout(() => {
        lostTimer = null
        // A disposed viewer loses its context on purpose (forceContextLoss —
        // React mounts the viewer twice in dev, a remount replaces it): its
        // canvas has left the page. Only a live, still-lost canvas is news.
        if (!canvas.isConnected) return
        try { if (!wr.getContext().isContextLost()) return } catch { /* no context at all: tell */ }
        tellGpuLost()
      }, 4000)
    })
    canvas.addEventListener('webglcontextrestored', () => {
      log.info('WebGL context restored')
      if (lostTimer) { clearTimeout(lostTimer); lostTimer = null }
      // The engine switched its loop off when the context went.
      if (world.renderer && !paused && !shotSession) world.renderer.enabled = true
      stillSampler?.reset()
      stillImage?.free()
      wakeRenderer()
      const loss = lossCount
      recovering = recovering.then(() => recoverModels(loss)).catch((err) => { log.warn('models not reloaded after the context came back:', err); tellGpuLost() })
      // Inside the try: this can fire before postproductionReady is declared.
      try {
        if (postproductionReady) world.renderer?.postproduction.setSize(canvas.width, canvas.height)
      } catch { /* not initialised */ }
    })
  }
  wr.outputColorSpace    = THREE.SRGBColorSpace
  wr.toneMapping         = THREE.ACESFilmicToneMapping
  wr.toneMappingExposure = 1.05

  components.init()

  // ── Upright frames ──
  // A camera keeps its vertical angle, so a phone held upright sees a sliver
  // of what a landscape screen shows: a scene framed for a laptop (a square, a
  // station) loses both sides. Inside a frame (articles, the event page) an
  // upright view widens towards what a square one would show. Walk mode keeps
  // its own optics; a full-page app on a phone is left as it was.
  let uprightBaseFov: number | null = null
  /** The angle somebody asked for: the one of a photo, to stand next to it. */
  let lensDeg: number | null = null
  let indoor: THREE.HemisphereLight | null = null
  const fitUprightFrame = (): void => {
    if (window.self === window.top || walkTuningApplied || lensDeg !== null) return
    const cam = world.camera.threePersp
    const r = container.getBoundingClientRect()
    const aspect = r.width / Math.max(1, r.height)
    if (uprightBaseFov === null) uprightBaseFov = cam.fov
    const base = uprightBaseFov
    const want = aspect < 0.9
      ? Math.min(62, (2 * Math.atan(Math.tan((base * Math.PI) / 360) / Math.max(0.45, aspect)) * 180) / Math.PI)
      : base
    if (Math.abs(cam.fov - want) > 0.1) { cam.fov = want; cam.updateProjectionMatrix() }
  }
  const uprightObserver = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => fitUprightFrame()) : null
  uprightObserver?.observe(container)

  world.scene.three.background = new THREE.Color(0x0A0A0C)
  world.scene.three.fog        = new THREE.Fog(0x0A0A0C, 80, 200)

  const hemi = new THREE.HemisphereLight(0xB8C4E0, 0x1A1A22, getSceneTheme().ambientIntensity)
  world.scene.three.add(hemi)
  const dir = new THREE.DirectionalLight(0xFFF5E8, getSceneTheme().directionalIntensity)
  dir.position.set(40, 60, 30)
  dir.castShadow = true
  dir.shadow.mapSize.set(2048, 2048)
  const dsc = dir.shadow.camera
  dsc.left = -50; dsc.right = 50; dsc.top = 50; dsc.bottom = -50; dsc.far = 200
  dir.shadow.bias   = -0.0008
  dir.shadow.radius = 4
  world.scene.three.add(dir)
  const fill = new THREE.DirectionalLight(0x6B7AC8, 0.3)
  fill.position.set(-40, 20, -30)
  world.scene.three.add(fill)
  // What setLighting(null) restores.
  const defaultLighting = {
    sky: hemi.color.clone(), ground: hemi.groundColor.clone(), ambient: hemi.intensity,
    key: dir.color.clone(), keyIntensity: dir.intensity, keyPos: dir.position.clone(),
    fill: fill.color.clone(), fillIntensity: fill.intensity, fillPos: fill.position.clone(),
  }

  const grids = components.get(OBC.Grids)
  const grid  = grids.create(world)

  // ─── Scene backdrop ────────────────────────────────────────────────────────
  // Presentation feature: users shooting client-facing stills and clips want a
  // white or brand-coloured backdrop, not the default near-black studio. Solid
  // fills go straight on scene.background; gradients are baked into a 1-px-wide
  // CanvasTexture (three draws a non-env-mapped background texture as a
  // screen-space quad, so the sweep is camera-independent and free).
  let bgTexture: THREE.CanvasTexture | null = null

  function makeGradientTexture(top: string, bottom: string): THREE.CanvasTexture | null {
    const canvas = document.createElement('canvas')
    canvas.width = 1
    canvas.height = 256
    const ctx = canvas.getContext('2d')
    if (!ctx) return null
    const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height)
    gradient.addColorStop(0, top)
    gradient.addColorStop(1, bottom)
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    const texture = new THREE.CanvasTexture(canvas)
    texture.colorSpace = THREE.SRGBColorSpace
    return texture
  }

  // Last settings applied; the default (`studio`) re-resolves on theme change.
  let currentBackground: BackgroundSettings = DEFAULT_BACKGROUND

  function applyBackground(settings: BackgroundSettings): void {
    currentBackground = settings
    const bg = resolveThemedBackground(settings, getSceneTheme())
    const previous = bgTexture
    bgTexture = null

    if (bg.mode === 'gradient') {
      const texture = makeGradientTexture(bg.top, bg.bottom)
      if (texture) {
        bgTexture = texture
        world.scene.three.background = texture
      } else {
        // Canvas 2D unavailable (headless / blocked) — the top stop is a fine
        // stand-in; never leave the scene without a background.
        world.scene.three.background = new THREE.Color(bg.top)
      }
    } else {
      world.scene.three.background = new THREE.Color(bg.top)
    }
    previous?.dispose()

    // Distant geometry must fade into the horizon, not into the old studio black.
    const fog = world.scene.three.fog
    if (fog instanceof THREE.Fog) fog.color.set(bg.fog)

    // Light backdrops need dark grid ink or the floor plane disappears.
    try { grid.config.color = new THREE.Color(bg.grid) } catch { /* grid config not ready */ }
  }

  applyBackground(DEFAULT_BACKGROUND)

  // UI theme switch: only the default backdrop follows it, updated in place.
  applyHighlightTheme(getSceneTheme())
  const unsubscribeSceneTheme = subscribeSceneTheme((t) => {
    if (followsTheme(currentBackground)) applyBackground(currentBackground)
    applyHighlightTheme(t)
    // Default light levels follow the theme; a custom setLighting() keeps its own.
    const wasDefault = hemi.intensity === defaultLighting.ambient && dir.intensity === defaultLighting.keyIntensity
    defaultLighting.ambient = t.ambientIntensity
    defaultLighting.keyIntensity = t.directionalIntensity
    if (wasDefault) { hemi.intensity = t.ambientIntensity; dir.intensity = t.directionalIntensity }
    if (selectionBox) (selectionBox.material as THREE.LineBasicMaterial).color.set(t.highlight.selectBox)
    // Live highlights hold a copy of the old colour: repaint the selection.
    reassertSelection()
  })

  // GIS map mode (lazy chunk) — set by getGeo(); guards below stay inert otherwise.
  let sceneTuneLocked      = false
  let geoPointerSuppressed = false
  /** The flood probe owns the click (no hover, no selection) while it is armed. */
  let floodPointerSuppressed = false
  // Move/turn handle — created on first use (lib/scene-gizmo).
  let sceneGizmo: SceneGizmo | null = null
  /** Grouping pushed by the app; the default for framing calls without one. */
  let framingGroupIdOf: Record<string, string> = {}
  const transformListeners = new Set<(modelId: string, transform: Required<ModelTransform>) => void>()
  function emitTransform(modelId: string): void {
    const t = pivotTransforms.get(modelId)
    if (!t) return
    for (const cb of transformListeners) {
      try { cb(modelId, { position: { ...t.position }, rotation: { ...t.rotation }, scale: t.scale }) } catch { /* a listener must not break a move */ }
    }
  }
  /** The press started on a gizmo axis: its release is a drag end, never a pick. */
  let pressOnGizmo = false
  let satelliteResolver: SatelliteResolver | null = null
  let geoSystemInstance: import('./geo/geo-system').GeoSystemAPI | null = null
  let geoLoadPromise: Promise<import('./geo/geo-system').GeoSystemAPI> | null = null

  // Sun & Moon study (lazy chunk) — set by getSolar().
  let solarSystemInstance: import('./solar/solar-system').SolarSystemAPI | null = null
  let solarLoadPromise: Promise<import('./solar/solar-system').SolarSystemAPI> | null = null
  let solarAnalysisInstance: import('./solar-analysis/analysis-system').SolarAnalysisAPI | null = null
  let floodPromise: Promise<import('../features/flood/system').FloodSystemAPI> | null = null
  let floodInstance: import('../features/flood/system').FloodSystemAPI | null = null
  let hazardPromise: Promise<import('../features/hazard/system').HazardSystemAPI> | null = null
  let solarAnalysisPromise: Promise<import('./solar-analysis/analysis-system').SolarAnalysisAPI> | null = null

  // Point clouds (lazy chunk) — set by getPointClouds().
  let meshInstance: import('./mesh/mesh-system').MeshSystemAPI | null = null
  let meshLoadPromise: Promise<import('./mesh/mesh-system').MeshSystemAPI> | null = null
  let videoInstance: import('./video/video-system').VideoSystemAPI | null = null
  let videoLoadPromise: Promise<import('./video/video-system').VideoSystemAPI> | null = null
  let pointCloudInstance: import('./pointcloud/point-cloud-system').PointCloudSystemAPI | null = null
  let pointCloudLoadPromise: Promise<import('./pointcloud/point-cloud-system').PointCloudSystemAPI> | null = null
  let vectorLoadPromise: Promise<import('./layers/vector-layer-system').VectorLayerSystemAPI> | null = null
  /** The data layers, once loaded — their features are measurable like any geometry. */
  let vectorInstance: import('./layers/vector-layer-system').VectorLayerSystemAPI | null = null

  void world.camera.controls.setLookAt(30, 24, 36, 0, 2, 0, false)

  // ─── Fitting a box, with a margin ──────────────────────────────────────────
  // camera-controls' fitToBox puts the box edge to edge: a 1.2 m window touched
  // every side of the frame, and anything under a floating panel was simply
  // hidden. Fits the SDK and the F key make go through here instead: the box's
  // corners fill `fill` of the frame (fitPose), seen from the current angle
  // unless told otherwise, with near/far and the dolly limits sized first so
  // a small object can be approached at all.
  const FIT_FILL = 0.8

  // ── Viewport insets: a floating panel over part of the canvas ────────────
  // Applied as a lens shift (Camera.setViewOffset): the projection's centre
  // moves into the uncovered part, the camera and its orbit target do not —
  // so picking, snapping and projected labels, which all go through the
  // projection matrix, stay exact.
  let viewInsets = { left: 0, right: 0, bottom: 0 }
  let appliedShift = 0
  // Vertical part of the shift (a bottom sheet on a phone): applied as is, no animation.
  let viewShiftY = 0
  let insetRaf = 0
  // The last programmatic framing, and whether the visitor has moved the
  // camera since: if not, a change of free space redoes it.
  let lastFrame: (() => void) | null = null
  let movedSinceFrame = true
  /** Where that framing left the camera; null when it did not say. Anything else that flies the camera away ends the redo. */
  let framedFrom: THREE.Vector3 | null = null
  function stillAsFramed(): boolean {
    return !framedFrom || world.camera.controls.getPosition(new THREE.Vector3()).distanceTo(framedFrom) < 1e-3 * (1 + framedFrom.length())
  }
  function canvasCss(): { w: number; h: number } {
    const el = world.renderer?.three.domElement
    return { w: el?.clientWidth || 0, h: el?.clientHeight || 0 }
  }
  function applyLensShift(shift: number): void {
    const { w, h } = canvasCss()
    // A host can set insets as soon as the viewer exists — before the
    // fragments engine is up, or after a dispose: neither is an error.
    let cams: Array<THREE.PerspectiveCamera | THREE.OrthographicCamera>
    try { cams = [world.camera.threePersp, world.camera.threeOrtho] } catch { return }
    const none = Math.abs(shift) < 0.5 && Math.abs(viewShiftY) < 0.5
    for (const cam of cams) {
      if (!w || !h || none) cam.clearViewOffset()
      else cam.setViewOffset(w, h, shift, viewShiftY, w, h)
    }
    appliedShift = Math.abs(shift) < 0.5 ? 0 : shift
    if (world.renderer) world.renderer.needsUpdate = true
    try { void fragmentsManager.core.update(true) } catch { /* engine not initialised yet */ }
  }
  /** The aspect a framing should fit: the uncovered width over the height. */
  function framingAspect(base: number): number {
    const { w } = canvasCss()
    const free = w - viewInsets.left - viewInsets.right
    const wide = w > 0 && free >= w * 0.25 ? base * (free / w) : base
    const k = freeHeightRatio()
    return k < 1 ? wide / k : wide
  }
  /** Uncovered height over the canvas height (1 without a bottom inset). */
  function freeHeightRatio(): number {
    const { h } = canvasCss()
    const free = h - viewInsets.bottom
    return h > 0 && viewInsets.bottom > 0 && free >= h * 0.25 ? free / h : 1
  }
  /** The vertical field of view a framing should fit: the uncovered height's. */
  function framingFov(fov: number): number {
    const k = freeHeightRatio()
    return k < 1 ? (2 * Math.atan(Math.tan((fov * Math.PI) / 360) * k) * 180) / Math.PI : fov
  }
  // 'control', not 'controlstart': a click that picks an element starts a
  // control without moving anything, and it is exactly the click that opens
  // the panel this redo is for.
  world.camera.controls.addEventListener('control', () => { movedSinceFrame = true })
  // A resize re-sets the projection; the shift is in pixels of the old size.
  world.camera.onAspectUpdated.add(() => { if (appliedShift || viewShiftY) applyLensShift(appliedShift) })

  function currentView(): FitView {
    const pos = new THREE.Vector3()
    const tgt = new THREE.Vector3()
    world.camera.controls.getPosition(pos)
    world.camera.controls.getTarget(tgt)
    return viewFromDirection({ x: tgt.x - pos.x, y: tgt.y - pos.y, z: tgt.z - pos.z })
  }
  function fitBoxWithMargin(box: THREE.Box3, opts: { fill?: number; view?: FitView; animate?: boolean } = {}): void {
    if (box.isEmpty()) return
    const scene = combinedModelsBox()
    tuneSceneToBounds(scene.isEmpty() ? box : scene.clone().union(box))
    const cam = world.camera.three
    const fov = framingFov(cam instanceof THREE.PerspectiveCamera ? cam.fov : 45)
    const el = world.renderer?.three.domElement
    const aspect = framingAspect(cam instanceof THREE.PerspectiveCamera ? cam.aspect : (el?.clientWidth || 16) / (el?.clientHeight || 9))
    // The view is decided once: a redo after the free space changed keeps it.
    const view = opts.view ?? currentView()
    lastFrame = () => fitBoxWithMargin(box, { ...opts, view })
    movedSinceFrame = false
    const { position, target } = fitPose(
      { min: box.min, max: box.max }, view, fov, aspect, opts.fill ?? FIT_FILL,
    )
    const animate = opts.animate !== false
    void world.camera.controls.setLookAt(position.x, position.y, position.z, target.x, target.y, target.z, animate)
    framedFrom = world.camera.controls.getPosition(new THREE.Vector3())
    if (!animate) {
      try { world.camera.controls.update(0) } catch { /* no controls yet */ }
      void fragmentsManager.core.update(true)
    }
  }

  /** How whole models are framed: a building from its nearest side, a flat site from above. */
  function frameFromTheUsualSide(box: THREE.Box3): void {
    // On the map the opening view belongs to the map.
    const view = sceneTuneLocked ? null : openingViewOfFlat(box)
    if (view) fitBoxWithMargin(box, { view })
    else void world.camera.controls.fitToBox(box, true)
  }

  // ─── Adaptive scale tuning ─────────────────────────────────────────────────
  // IFC models range from a single chair (~1 m) to a campus (hundreds of m).
  // A fixed near/far + fog hides small elements when zoomed in (near-plane
  // clipping) and fogs out whole buildings when zoomed out. Re-tune both to the
  // actual scene scale so geometry of every size renders crisply.
  /** What is loaded, as last tuned for: the wheel paces itself by it. */
  const sceneExtent = new THREE.Box3()
  function tuneSceneToBounds(box: THREE.Box3): void {
    if (!box.isEmpty()) sceneExtent.copy(box)
    // Map mode owns near/far/fog while active (INV-3) — a model load mid-map
    // must not clobber the 60 km horizon. Re-tuning resumes after exit.
    if (sceneTuneLocked) return
    if (box.isEmpty()) return
    const size = box.getSize(new THREE.Vector3()).length()
    if (!Number.isFinite(size) || size <= 0) return

    const near = Math.max(0.01, Math.min(0.5, size / 1000))
    const far  = Math.max(1000, size * 50)
    for (const cam of [world.camera.threePersp, world.camera.threeOrtho]) {
      cam.near = near
      cam.far  = far
      cam.updateProjectionMatrix()
    }

    // ── The camera must be ALLOWED to stand where a fit needs it
    // camera-controls clamps the distance `fitToBox` computes into
    // [minDistance, maxDistance] — silently, so a box outside that range does
    // not fail, it frames wrong. OBC's defaults (1 m … 300 m) fit a building
    // and nothing either side of it: the Red Rocks scan is 703 × 884 m, and
    // "fit to scan" parked the camera at 300 m, inside the cloud, with no way
    // to back out. See camera-range.ts for the arithmetic and its tests.
    const range = cameraRangeForBounds(size, world.camera.threePersp.fov)
    if (range) Object.assign(world.camera.controls, widenCameraRange(world.camera.controls, range))

    // Keep all real geometry unfogged; only fade the distant background for depth.
    const fog = world.scene.three.fog
    if (fog instanceof THREE.Fog) {
      fog.near = size * 2
      fog.far  = size * 6
    }

    // A walking pace is right for a building and absurd for a site: 3.4 m/s
    // across 700 m of scan is three minutes of holding a key. Scale the default
    // to what was loaded — and only the default, because a speed the user chose
    // with the wheel is an answer, not a guess to be overwritten by the next
    // file they open.
    walkNav?.suggestSpeed(Math.max(3.4, Math.min(25, size / 35)))

    // Widen the directional shadow frustum so shadows cover the whole model.
    const half = Math.max(50, size * 0.6)
    dsc.left = -half; dsc.right = half; dsc.top = half; dsc.bottom = -half
    dsc.far  = Math.max(200, size * 4)
    dsc.updateProjectionMatrix()
  }

  const fragmentsManager = components.get(OBC.FragmentsManager)

  /** The lens shift a capture session took off, to put back after it. */
  let shotLensShift = 0
  let shotShiftY = 0
  /** Everything beginShotRender changed, so endShotRender can put it back. */
  let shotSession: {
    width: number
    height: number
    pixelRatio: number
    size: THREE.Vector2
    aspect: number
    fov: number
    position: THREE.Vector3
    target: THREE.Vector3
    wasOrtho: boolean
    rendererEnabled: boolean
  } | null = null
  const ifcLoader        = components.get(OBC.IfcLoader)

  // Raw wheel and pointer events can arrive faster than the display refresh.
  // Updating the fragments core for every one of them competes with the camera
  // itself; one update per animation frame is both fresher and cheaper.
  const fragmentUpdates = createFrameCoalescer(() => { void fragmentsManager.core.update() })
  const onCameraControl = (): void => {
    scanBusyAt = performance.now()
    pointCloudInstance?.setInteractionActive(true)
    fragmentUpdates.request()
    // The measurement HUD sits on a projected point: keep it on it. (The system
    // is created further down; a control event can never precede that, but a
    // TDZ read would throw, so it is guarded rather than assumed.)
    try { measureSystem.cameraChanged() } catch { /* not created yet */ }
  }
  const onCameraRest = (): void => {
    // Not the end of the gesture: a slow orbit rests between two moves of the
    // hand. renderer.update sees when the camera has really stopped.
    wakeRenderer()
    scanBusyAt = 0
    pointCloudInstance?.setInteractionActive(false)
    fragmentUpdates.request()
    try { measureSystem.cameraChanged() } catch { /* not created yet */ }
  }
  world.camera.controls.addEventListener('control', onCameraControl)
  world.camera.controls.addEventListener('rest', onCameraRest)

  // ─── Presentation: pause and turntable (setPaused / setTurntable) ─────────
  let paused = false
  let turntableSpeed = 0            // deg/s; 0 = off
  let turntableRaf = 0
  let turntableLast = 0
  const reducedMotion = (): boolean => {
    try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches } catch { return false }
  }
  const turntableTick = (now: number): void => {
    turntableRaf = 0
    if (turntableSpeed <= 0) return
    const dt = turntableLast ? Math.min(0.1, (now - turntableLast) / 1000) : 0
    turntableLast = now
    if (!paused && dt > 0) {
      try { void world.camera.controls.rotate((turntableSpeed * dt * Math.PI) / 180, 0, false) } catch { /* no controls */ }
    }
    turntableRaf = requestAnimationFrame(turntableTick)
  }
  const stopTurntable = (): void => {
    turntableSpeed = 0
    if (turntableRaf) cancelAnimationFrame(turntableRaf)
    turntableRaf = 0
    turntableLast = 0
  }
  // The visitor's hand wins, once and for all: a figure that starts turning
  // again after you let go fights you for the camera.
  world.camera.controls.addEventListener('controlstart', stopTurntable)

  // ─── Navigation feel ───────────────────────────────────────────────────────
  //
  // THE SCENE HAD NO PAN. camera-controls maps right-drag to TRUCK by default,
  // and this viewer takes right-click for the element context menu — so the
  // truck never got a chance. Left-drag orbits and the wheel dollies, which
  // leaves the orbit target as the only thing that decides where you can look,
  // and the only way to change it was to focus another element. With several
  // models loaded that reads as "I cannot get away from this one", because you
  // could not.
  //
  // So: middle-drag pans (the CAD convention), Shift+left-drag pans too (for
  // anyone without a middle button), and double-clicking geometry re-centres
  // the orbit on the point you clicked without moving the camera.
  //
  // The wheel travels towards the cursor instead of zooming (camera-travel).
  /** The map's ground, while it is a floor: with its underground open (the
   * camera may look up from below) going through it is the point. */
  const travelGroundAt = (x: number, z: number): number | null =>
    (geoSystemInstance?.isActive() && world.camera.controls.maxPolarAngle <= Math.PI / 2
      ? geoSystemInstance.walkHeightAt(x, z) : null)
  const navRay = new THREE.Raycaster()
  const navNdc = new THREE.Vector2()
  function aimNavRay(x: number, y: number): THREE.Ray {
    const r = wr.domElement.getBoundingClientRect()
    navNdc.set(((x - r.left) / r.width) * 2 - 1, 1 - ((y - r.top) / r.height) * 2)
    navRay.setFromCamera(navNdc, world.camera.three)
    return navRay.ray
  }
  const pickForTravel = async (x: number, y: number): Promise<{ point: THREE.Vector3; model: boolean } | null> => {
    const p = await travelPicker.pick(x, y, { snaps: null })
    return p && { point: p.surfacePoint, model: p.map === null }
  }
  type DragHit = { point: THREE.Vector3; model: boolean }
  /** The map under the cursor, ground or building, without waiting for anyone. */
  const mapUnder = (x: number, y: number): DragHit | null => {
    const { origin, direction } = aimNavRay(x, y)
    const eye = origin.clone()
    const g = rayToGround(eye, direction, 30_000, travelGroundAt)
    const ground = g && new THREE.Vector3(g.x, g.y, g.z)
    const wall = geoSystemInstance?.buildingPointAt(x, y) ?? null
    const point = wall && (!ground || wall.distanceTo(eye) < ground.distanceTo(eye)) ? wall : ground
    return point && { point, model: false }
  }
  /** What a hand takes hold of: whatever the picture shows, map buildings included. */
  const pickForDrag = async (x: number, y: number): Promise<DragHit | null> => {
    const map = mapUnder(x, y)
    // Asking the models takes a worker's round trip, and most drags start far
    // from them: the map answers at once.
    const models = combinedModelsBox().expandByScalar(2)
    const { origin } = aimNavRay(x, y)
    if (modelObjects.size > 0 && models.isEmpty()) return await pickForTravel(x, y) ?? map
    if (looseMeshes().length === 0 && !navRay.ray.intersectsBox(models)) return map
    const eye = origin.clone()
    // The map's own copy of the building, not taken away yet, is not in front of it.
    const twin = map !== null && models.containsPoint(map.point)
      && map.point.y > (travelGroundAt(map.point.x, map.point.z) ?? Infinity) + 2
    const limit = map && !twin ? map.point.distanceTo(eye) : Infinity
    const seen = await pickForTravel(x, y)
    // A basement is hit through the ground that hides it.
    return seen?.model && seen.point.distanceTo(eye) < limit + 2 ? seen : map
  }
  /** Moves by hand stay this near to the project, or to the map's own place without one. */
  function mapLeash(): { centre: Vec; max: number } | null {
    const site = geoSystemInstance?.getAnchor()
    if (sceneExtent.isEmpty() && !site) return null
    const centre = sceneExtent.isEmpty() ? { x: site!.scene.x, y: site!.floorY, z: site!.scene.z } : sceneExtent.getCenter(new THREE.Vector3())
    return { centre, max: world.camera.controls.maxDistance }
  }
  function createWheelTravel(): ReturnType<typeof createTraveller> {
    const ctrls = world.camera.controls
    const ray = navRay
    const hit = new THREE.Vector3()
    const size = (): number => (sceneExtent.isEmpty() ? 20 : sceneExtent.getSize(new THREE.Vector3()).length())
    return createTraveller({
      canTravel: () => (world.camera.three as THREE.PerspectiveCamera).isPerspectiveCamera === true,
      getPose: () => {
        foldOrbitOffset()
        return {
          position: ctrls.getPosition(new THREE.Vector3(), true),
          target: ctrls.getTarget(new THREE.Vector3(), true),
        }
      },
      rayDirection: (x, y) => aimNavRay(x, y).direction.clone(),
      pick: pickForTravel,
      groundAt: travelGroundAt,
      insideModel: (p) => sceneExtent.containsPoint(p as THREE.Vector3),
      openDepth: (position, direction) => {
        if (sceneExtent.isEmpty()) return size()
        ray.ray.origin.set(position.x, position.y, position.z)
        ray.ray.direction.set(direction.x, direction.y, direction.z)
        // In the open there is nothing to be careful with: pace by the scene's
        // size, and by the height when flying over a map.
        const open = Math.max(size() * 0.15, Math.abs(position.y - sceneExtent.min.y))
        if (sceneExtent.containsPoint(ray.ray.origin)) return size() * 0.15
        const entry = ray.ray.intersectBox(sceneExtent, hit)
        return Math.max(open, entry ? entry.distanceTo(ray.ray.origin) : 0)
      },
      sceneSize: size,
      sceneDistance: (p) => (sceneExtent.isEmpty() ? 0 : sceneExtent.getCenter(hit).distanceTo(p as THREE.Vector3)),
      maxDistance: () => ctrls.maxDistance,
      moveTo: (target, distance) => {
        void ctrls.moveTo(target.x, target.y, target.z, true)
        void ctrls.dollyTo(distance, true)
        // What a wheel zoom announces: fragments stream, framing redo stands down.
        ctrls.dispatchEvent({ type: 'control' })
      },
    })
  }
  /** The camera as drawn, and a target straight ahead of it at the pivot's distance. */
  function drawnPose(): { position: THREE.Vector3; target: THREE.Vector3 } {
    const ctrls = world.camera.controls
    const cam = world.camera.three
    const distance = ctrls.getPosition(new THREE.Vector3(), false).distanceTo(ctrls.getTarget(new THREE.Vector3(), false))
    const position = cam.position.clone()
    return { position, target: cam.getWorldDirection(new THREE.Vector3()).multiplyScalar(distance).add(position) }
  }

  /**
   * The pose for whoever only asks: panels poll it several times a second, and
   * a reader that folded the offset away took the pivot from under the next drag.
   */
  function readPose(): { position: THREE.Vector3; target: THREE.Vector3 } {
    const ctrls = world.camera.controls
    if (ctrls.getFocalOffset(focalOffset).lengthSq() > 1e-12) return drawnPose()
    return { position: ctrls.getPosition(new THREE.Vector3()), target: ctrls.getTarget(new THREE.Vector3()) }
  }

  // Double-clicking a model moves the pivot off the middle of the view, which
  // camera-controls does with a hidden sideways offset in metres. Only an orbit
  // wants it: whatever is about to move the camera must first turn it into an
  // ordinary pose (the picture does not change) or it works from a camera that
  // is somewhere else. To read the pose, use readPose.
  const focalOffset = new THREE.Vector3()
  function foldOrbitOffset(): void {
    const ctrls = world.camera.controls
    if (ctrls.getFocalOffset(focalOffset, false).lengthSq() < 1e-12) return
    const { position: p, target: t } = drawnPose()
    void ctrls.setFocalOffset(0, 0, 0, false)
    void ctrls.setLookAt(p.x, p.y, p.z, t.x, t.y, t.z, false)
  }
  {
    // A view command says where the camera goes: not that, plus the offset.
    const ctrls = world.camera.controls
    const setLookAt = ctrls.setLookAt.bind(ctrls)
    ctrls.setLookAt = (px, py, pz, tx, ty, tz, smooth) => {
      if (ctrls.getFocalOffset(focalOffset).lengthSq() > 1e-12) void ctrls.setFocalOffset(0, 0, 0, smooth)
      return setLookAt(px, py, pz, tx, ty, tz, smooth)
    }
  }

  /** Over the map, above its ground and in perspective: where the hands move the map. */
  const overMap = (): boolean => (world.camera.three as THREE.PerspectiveCamera).isPerspectiveCamera === true
    && travelGroundAt(world.camera.three.position.x, world.camera.three.position.z) !== null

  /** Pans that hold the ground, and orbits around what is in view, on the map. */
  function createMapDragging(): ReturnType<typeof createMapDrag> {
    const ctrls = world.camera.controls
    const box = new THREE.Vector3()
    return createMapDrag({
      active: overMap,
      free: () => !walkNav?.isActive() && !measureSystem.isActive() && !sectionSystem.isPlacing() && !sectionSystem.isOverHandle()
        && !geoPointerSuppressed && !floodPointerSuppressed && !sceneGizmo?.isHot(),
      getPose: drawnPose,
      heldAt: () => ctrls.getPosition(new THREE.Vector3(), false),
      gliding: () => ctrls.getPosition(new THREE.Vector3(), false).distanceTo(ctrls.getPosition(new THREE.Vector3(), true)),
      rayDirection: (x, y) => aimNavRay(x, y).direction.clone(),
      pick: pickForDrag,
      middle: () => {
        const cam = world.camera.three
        const r = wr.domElement.getBoundingClientRect()
        const p = cam.getWorldDirection(new THREE.Vector3()).add(cam.position).project(cam)
        return { x: r.left + ((p.x + 1) / 2) * r.width, y: r.top + ((1 - p.y) / 2) * r.height }
      },
      leash: mapLeash,
      ground: mapUnder,
      overModel: () => hoveredLocalId !== null,
      groundAt: travelGroundAt,
      model: (position, view) => {
        navRay.ray.origin.copy(position as THREE.Vector3)
        navRay.ray.direction.copy(view as THREE.Vector3)
        if (sceneExtent.isEmpty() || !navRay.ray.intersectBox(sceneExtent, box)) return null
        const entry = box.distanceTo(navRay.ray.origin)
        const middle = sceneExtent.getCenter(box).sub(navRay.ray.origin).dot(navRay.ray.direction)
        return { entry, middle: Math.max(entry, middle) }
      },
      // Indoors a drag looks around, and a pivot on the model is there on purpose.
      keepsPivot: (position, target) =>
        sceneExtent.containsPoint(position as THREE.Vector3) || sceneExtent.containsPoint(target as THREE.Vector3),
      setPose: (p, t) => { void ctrls.setLookAt(p.x, p.y, p.z, t.x, t.y, t.z, false) },
      orbitBy: (dx, dy) => {
        // As camera-controls measures it: the height of the canvas is a full turn.
        const turn = (2 * Math.PI) / Math.max(1, wr.domElement.clientHeight)
        void ctrls.rotate(-dx * turn * ctrls.azimuthRotateSpeed, -dy * turn * ctrls.polarRotateSpeed, true)
        ctrls.dispatchEvent({ type: 'control' })
      },
      moving: () => { ctrls.dispatchEvent({ type: 'control' }) },
      reducedMotion,
      // Never quite from above: there a view has no heading to keep.
      polarLimits: () => ({ min: Math.max(0.01, ctrls.minPolarAngle), max: ctrls.maxPolarAngle }),
      requestFrame: (cb) => requestAnimationFrame(cb),
      cancelFrame: (id) => cancelAnimationFrame(id),
    })
  }

  // ── The map's floor ────────────────────────────────────────────────────────
  // Every way of moving ends here, on the frame it happens and before it is
  // drawn: drags, keys, inertia and flights over a hill. Only the inside of a
  // model may be under the ground, and not by dragging the camera down into it.
  let underground = false
  const standingGroundAt = (x: number, z: number): number | null => {
    const g = travelGroundAt(x, z)
    if (g === null || sectionSystem.getSnapshot().active === 0) return g
    const b = combinedModelsBox()
    return b.isEmpty() ? g : openGround(g, x, z, sectionSystem.getActivePlanes(), b.min.y)
  }
  const keepAboveGround = (): void => {
    const cam = world.camera.three
    if ((cam as THREE.PerspectiveCamera).isPerspectiveCamera !== true) return
    // In a model's own tunnel the floor is its road, not the mountain over it.
    const road = geoSystemInstance?.isActive() ? geoSystemInstance.tunnelRoadUnder(cam.position) : null
    const ground = road ?? standingGroundAt(cam.position.x, cam.position.z)
    if (ground === null) return
    const short = ground + FLOOR_M - cam.position.y
    if (short < 0.005) { underground = false; return }
    const ctrls = world.camera.controls
    const ACTION = (ctrls.constructor as unknown as { ACTION: Record<string, number> }).ACTION
    const action = ctrls.currentAction as number
    if (inModelFootprint(cam.position) && (underground || action === ACTION.NONE)) { underground = true; return }

    const target = ctrls.getTarget(new THREE.Vector3(), false)
    if (action & (ACTION.ROTATE | ACTION.TOUCH_ROTATE | ACTION.TOUCH_DOLLY_ROTATE | ACTION.TOUCH_ZOOM_ROTATE)) {
      // An orbit stops at the ground, or rides up over the hill, and comes
      // back the way it went.
      const from = ctrls.getPosition(new THREE.Vector3(), false)
      const polar = clearPolar(target, from.distanceTo(target), ctrls.azimuthAngle, ctrls.polarAngle, standingGroundAt)
      if (polar !== null) {
        const radius = from.distanceTo(target)
        if (radius < AT_YOUR_FEET_M && ctrls.polarAngle > polar) {
          // Down in the street, looking at the paving: there is no lower to go,
          // so the same drag raises the eyes instead of doing nothing.
          const wanted = ctrls.getSpherical(new THREE.Spherical(), true)
          const eye = new THREE.Vector3().setFromSphericalCoords(radius, polar, wanted.theta).add(target)
          const ahead = new THREE.Vector3().setFromSphericalCoords(radius, wanted.phi, wanted.theta).negate().add(eye)
          void ctrls.setLookAt(eye.x, eye.y, eye.z, ahead.x, ahead.y, ahead.z, false)
          cam.position.copy(eye)
          cam.lookAt(ahead)
          return
        }
        ctrls.polarAngle = polar
        cam.position.copy(ctrls.getPosition(from, false))
        cam.lookAt(target)
        return
      }
    }
    // Lift the frame being drawn, and where the movement will end only as far
    // as that needs: a flight over a hill still lands where it was sent.
    const end = ctrls.getTarget(new THREE.Vector3(), true)
    const landing = ctrls.getPosition(new THREE.Vector3(), true)
    const under = standingGroundAt(landing.x, landing.z)
    if (under !== null && !inModelFootprint(landing)) end.y += Math.max(0, under + FLOOR_M - landing.y)
    void ctrls.moveTo(target.x, target.y + short, target.z, false)
    void ctrls.moveTo(end.x, end.y, end.z, true)
    cam.position.y += short
  }
  // Asked only under the ground. Of the models where they stand now: in a scene
  // of several files they are moved to their places after they were framed.
  const inModelFootprint = (p: THREE.Vector3): boolean => {
    const b = combinedModelsBox()
    return !b.isEmpty() && p.x > b.min.x && p.x < b.max.x && p.z > b.min.z && p.z < b.max.z
  }
  world.camera.controls.addEventListener('update', keepAboveGround)

  const mapDrag = createMapDragging()

  /** The head turns and the eye stays (camera-look). */
  const lookAround: LookAround = (() => {
    const ctrls = world.camera.controls
    const eye = new THREE.Vector3()
    const seen = new THREE.Spherical()
    return createLookAround({
      free: () => (world.camera.three as THREE.PerspectiveCamera).isPerspectiveCamera === true && ctrls.enabled
        && !walkNav?.isActive() && !sectionSystem.isPlacing() && !sectionSystem.isOverHandle()
        && !geoPointerSuppressed && !floodPointerSuppressed && !sceneGizmo?.isHot(),
      begin: () => {
        foldOrbitOffset()
        ctrls.getSpherical(seen, false)
        return { azimuth: seen.theta, polar: seen.phi }
      },
      aim: (azimuth, polar) => {
        ctrls.getPosition(eye, false)
        const back = outwards(azimuth, polar)
        const r = ctrls.getSpherical(seen, false).radius
        void ctrls.setLookAt(eye.x, eye.y, eye.z, eye.x - back.x * r, eye.y - back.y * r, eye.z - back.z * r, false)
        ctrls.dispatchEvent({ type: 'control' })
      },
      settle: () => { void seatPivotInView() },
      engage: () => { walkNav?.stop() },
      reducedMotion,
      requestFrame: (cb) => requestAnimationFrame(cb),
      cancelFrame: (id) => cancelAnimationFrame(id),
    })
  })()
  /**
   * After a look the old pivot is as far ahead as ever, in the middle of nothing:
   * put it on what is in view, along the line of sight, so the picture stays.
   * Indoors it is left alone: an orbit around the far wall goes through the near one.
   */
  async function seatPivotInView(): Promise<void> {
    const ctrls = world.camera.controls
    const before = readPose()
    if (sceneExtent.containsPoint(before.position)) return
    const r = wr.domElement.getBoundingClientRect()
    // The camera is drawn on the next frame, and the ray goes through the picture.
    await new Promise((done) => requestAnimationFrame(done))
    const hit = await pickForDrag(r.left + r.width / 2, r.top + r.height / 2).catch(() => null)
    const now = readPose()
    if (!hit || !lookAround.free() || now.position.distanceTo(before.position) > 1e-3 || now.target.distanceTo(before.target) > 1e-3) return
    const view = now.target.clone().sub(now.position).normalize()
    const depth = hit.point.clone().sub(now.position).dot(view)
    if (depth < NEAR_PIVOT_M) return
    const t = view.multiplyScalar(depth).add(now.position)
    void ctrls.setLookAt(now.position.x, now.position.y, now.position.z, t.x, t.y, t.z, false)
  }
  /** Nearer to the vertical than this counts as seen from above. */
  const FROM_ABOVE_POLAR = 0.12
  /** The angle the compass goes back to from there: a calm view of the streets. */
  const TILTED_POLAR = 0.95
  let unbindNavigation: NavBinding | null = null
  try {
    const ctrls = world.camera.controls
    // camera-controls narrows each button to the actions it accepts, and ACTION
    // reached through the constructor is only `number` — same values, less type.
    type ButtonAction = typeof ctrls.mouseButtons.left
    const ACTION = (ctrls.constructor as unknown as { ACTION?: Record<string, ButtonAction> }).ACTION

    if (ACTION?.TRUCK !== undefined) {
      unbindNavigation = bindNavigation(ctrls, window, {
        truckAction: ACTION.TRUCK,
        wheelTarget: wr.domElement,
        traveller: createWheelTravel(),
        mapDrag,
        look: lookAround,
        style: getNavStyle,
        zoomAction: ACTION.DOLLY,
        noneAction: ACTION.NONE,
        rotateAction: ACTION.ROTATE,
      })
    }
  } catch (err) {
    console.debug('[Viewer] camera-controls tuning skipped:', err instanceof Error ? err.message : err)
  }

  // ─── Walk mode ─────────────────────────────────────────────────────────────
  // Bound once and left inert; toggling it must not re-wire listeners.
  let walkNav: WalkNavigation | null = null
  const walkStateSubscribers = new Set<(state: WalkState) => void>()

  /**
   * Standing inside a building asks different things of the lens than orbiting
   * one does.
   *
   * NEAR PLANE: tuneSceneToBounds scales it to the model — up to 0.5 m on a
   * site-sized file. That is invisible from outside and it eats the wall you
   * are standing next to from inside, which reads as the geometry being broken.
   * FIELD OF VIEW: the orbit default is a portrait lens. In a 1.2 m corridor it
   * shows the two walls and nothing else; every walkthrough tool widens to
   * roughly 70-75° because peripheral vision is how you judge a space.
   *
   * Both are restored on the way out, and the restore reads the values back
   * rather than assuming — a model loaded mid-walk re-tunes them underneath us.
   */
  let walkTuningApplied = false
  let restoredOptics: { fov: number; near: number } | null = null

  function applyWalkOptics(on: boolean): void {
    const cam = world.camera.threePersp
    if (on) {
      if (!restoredOptics) restoredOptics = { fov: cam.fov, near: cam.near }
      cam.fov  = 72
      cam.near = Math.min(cam.near, 0.05)
      cam.updateProjectionMatrix()
    } else if (restoredOptics) {
      cam.fov  = restoredOptics.fov
      cam.near = restoredOptics.near
      cam.updateProjectionMatrix()
      restoredOptics = null
    }
    walkTuningApplied = on
  }
  try {
    const ctrls = world.camera.controls
    type ButtonAction = typeof ctrls.mouseButtons.left
    const ACTION = (ctrls.constructor as unknown as { ACTION?: Record<string, ButtonAction> }).ACTION
    if (ACTION?.NONE !== undefined) {
      walkNav = bindWalkNavigation({
        getPosition: (out) => { foldOrbitOffset(); return ctrls.getPosition(out as THREE.Vector3) },
        getTarget: (out) => ctrls.getTarget(out as THREE.Vector3),
        setLookAt: (px, py, pz, tx, ty, tz, smooth) => {
          // The keys do not fly off the map either.
          const leash = travelGroundAt(px, pz) === null ? null : mapLeash()
          const to = { x: px, y: py, z: pz }
          const kept = leash ? tether(ctrls.getPosition(new THREE.Vector3(), false), to, leash.centre, leash.max) : to
          const dx = kept.x - px
          const dz = kept.z - pz
          return ctrls.setLookAt(px + dx, py, pz + dz, tx + dx, ty, tz + dz, smooth)
        },
        mouseButtons: ctrls.mouseButtons,
      }, window, {
        // Keys at walking pace look dead from high over the map.
        speedScale: () => {
          const { x, y, z } = world.camera.three.position
          const ground = travelGroundAt(x, z)
          return ground === null || sceneExtent.containsPoint(world.camera.three.position) ? 1 : Math.max(1, (y - ground) / 10)
        },
        turn: { free: () => mapDrag.free(), by: (azimuth, polar, start) => mapDrag.turnBy(azimuth, polar, start) },
        settleButtons: () => unbindNavigation?.cancel(),
        noneAction: ACTION.NONE,
        pointerTarget: wr.domElement,
        // Fragments stream geometry on camera movement, and walking never fires
        // camera-controls' own 'control' event because every step is a
        // transition-less setLookAt. Without this the corridor ahead of you
        // simply does not load in.
        onMove: () => { fragmentUpdates.request() },
        // A plan or elevation is orthographic: there is no depth to walk into,
        // so the keys pan the drawing instead of pushing the frustum around.
        isOrthographic: () => (world.camera.three as THREE.OrthographicCamera).isOrthographicCamera === true,
        onStateChange: (state) => {
          if (state.active !== walkTuningApplied) applyWalkOptics(state.active)
          if (state.active) lookAround.setOn(false)
          for (const cb of walkStateSubscribers) {
            try { cb(state) } catch (err) { console.debug('[Viewer] walk subscriber:', err) }
          }
        },
      })
    }
    // WASD moves the camera whether or not walk mode is on. Without this the
    // first thing anyone does in a 3D scene — press W — did nothing, and the
    // mode that would have made it work was behind a button they had no reason
    // to press.
    walkNav?.setAmbientMovement(true)
  } catch (err) {
    console.debug('[Viewer] walk mode unavailable:', err instanceof Error ? err.message : err)
  }

  // ─── Postproduction — start disabled; enable on demand ───────────────────────
  let postproductionReady = false
  let splitPpWas = false
  try {
    const pp = world.renderer.postproduction
    pp.enabled = false
    // Tune AO defaults for architectural geometry
    pp.defaultAoParameters.radius           = 0.3
    pp.defaultAoParameters.samples          = 16
    pp.defaultAoParameters.distanceFallOff  = 0.1
    pp.defaultAoParameters.screenSpaceRadius = false
    postproductionReady = true
  } catch (err) {
    // Expected on some GPUs / headless environments — postproduction is
    // optional.  Use info level so it doesn't alarm in normal dev sessions.
    console.info('[Viewer] PostproductionRenderer unavailable, using standard renderer:', (err as Error)?.message ?? err)
  }

  // Measurement and section tools (lib/measure) are created once the scene
  // state they read is declared — see "Measurement & sections" below.

  // ─── Floor plan / section views (OBC.Views) ───────────────────────────────────
  const views = components.get(OBC.Views)
  views.world = world

  let engineGuard: FragmentsGuard | null = null
  const initPromise = (async () => {
    // Both from this origin. The libraries' defaults fetched them from unpkg
    // on every start: the fragments worker as code run from a blob (no
    // integrity check), and web-ifc's WASM at `web-ifc@>=<peer>` — whatever
    // version unpkg resolved that to, not the one installed. The worker is
    // the package's own export, emitted with the build; the WASM is the copy
    // the build already ships (vite.config copyWebIfcWasm), as our workers use.
    // components types only `classicWorker`, but passes the options through
    // as-is to fragments' FragmentsModels, which reads the worker-pool ones.
    const initFragments = fragmentsManager.init.bind(fragmentsManager) as (url: string, options?: ReturnType<typeof fragmentsWorkerOptions>) => void
    initFragments(fragmentsWorkerUrl, fragmentsWorkerOptions(isWebKit()) ?? { maxWorkers: budget.maxWorkers, threadGroups: {} })
    engineGuard = guardFragments(fragmentsManager.core, fragmentsWorkerUrl, {
      // A fence set by update(true) waits for the worker that is gone.
      onLost: () => {
        const models = fragmentsManager.core.models as unknown as { _fenceWaiters?: { resolve: () => void }[] }
        const fences = models._fenceWaiters ?? []
        models._fenceWaiters = []
        for (const f of fences) f.resolve()
      },
    })
    // What the engine may keep follows the device, not the size of its screen.
    fragmentsManager.core.models.list.onItemSet.add(({ value }) => {
      if (!GOVERNOR_OFF && !applyEngineBudget(value, budget, () => engineShare(Math.min(modelObjects.size, budget.maxWorkers)))) log.warn('engine budget not applied: fragments changed its view manager')
      value.tiles.onBeforeDelete.add(({ value: tile }) => { tileRanges?.remove(tile) })
    })
    // Everything the engine changes on screen (a tile arriving, a highlight, an
    // element hidden) goes through here. Not `update()` or `onViewUpdated`: the
    // engine refreshes itself every 100 ms whether or not anything changed.
    const meshes = fragmentsManager.core.models as unknown as {
      processTileRequest?: (request: { tileRequestClass?: number; modelId?: string; tileId?: number }) => void
      _onUpdate?: () => void
      requests?: { arePending?: boolean }
    }
    const processTile = meshes.processTileRequest
    const scheduleRefresh = meshes._onUpdate
    if (typeof processTile === 'function' && !GOVERNOR_OFF) {
      const CREATE = 1, DELETE = 2, FINISH = 3   // TileRequestClass, not exported
      let settled = false
      const tileOf = (r: { modelId?: string; tileId?: number }): THREE.Mesh | undefined =>
        r.modelId === undefined || r.tileId === undefined ? undefined
          : fragmentsManager.core.models.list.get(r.modelId)?.tiles.get(r.tileId as never)
      meshes.processTileRequest = (request) => {
        if (request.tileRequestClass === DELETE) {
          // Deleting a tile disposes of its materials, which every other tile of
          // the model shares: the GPU prepared them again in the middle of a turn.
          // The engine still disposes of them with the model.
          const gone = tileOf(request)
          if (gone) gone.material = []
        }
        processTile.call(meshes, request)
        settled = request.tileRequestClass === FINISH
        if (tileRanges && !settled && request.tileRequestClass !== DELETE) {
          const tile = tileOf(request)
          if (tile) tileRanges.sync(tile)
        }
        // A tile that only changed state (every camera move) is not one arriving.
        if (request.tileRequestClass === CREATE) tileAt = performance.now()
        if (!settled) wakeRenderer()
      }
      // That refresh sends the view to the workers and back for ever, even with
      // nothing moving. A still scene does it once a second: enough to pick up a
      // change nobody announced, and it lets the cores sleep.
      if (typeof scheduleRefresh === 'function') {
        let slow: ReturnType<typeof setTimeout> | null = null
        stopEngineRefresh = () => { if (slow) clearTimeout(slow); slow = null; meshes._onUpdate = () => {} }
        meshes._onUpdate = () => {
          if (slow) { clearTimeout(slow); slow = null }
          if (settled && !meshes.requests?.arePending && frameGate.idleFor(performance.now()) > STILL_MS) {
            slow = setTimeout(() => { slow = null; scheduleRefresh() }, ENGINE_IDLE_REFRESH_MS)
          } else scheduleRefresh()
        }
      }
    } else if (!GOVERNOR_OFF) {
      log.warn('render governor: tile hook not found, relying on the heartbeat')
    }
    // fragments aligns every model to the FIRST one it loaded, whatever that
    // one is: a UTM model loaded after a local one is sent back to its
    // 4,600 km coordinates, and a local model loaded after a UTM one is thrown
    // that far the other way. The scene datum (reconcileCoordination) does
    // this job with the knowledge fragments lacks — which models share a site.
    fragmentsManager.core.settings.autoCoordinate = false
    await ifcLoader.setup({
      autoSetWasm: false,
      wasm: {
        ...ifcLoader.settings.wasm,
        path: import.meta.env.DEV ? `${import.meta.env.BASE_URL}node_modules/web-ifc/` : import.meta.env.BASE_URL,
        absolute: true,
      },
    })
  })()

  /**
   * A model's bounding box in its PIVOT's space — what every "apply the pivot
   * matrix to the box" caller below needs.
   *
   * NOT `model.box`: that getter already applies `object.matrixWorld`, which
   * includes the pivot, and it uses whatever matrixWorld was last computed (one
   * render ago). Transforming it by the pivot again moved/rotated a transformed
   * model twice, and by a stale amount — framing, footprints and group pivots
   * all drifted as soon as a model was moved.
   */
  function pivotLocalBox(model: FRAGS.FragmentsModel): THREE.Box3 {
    const raw = (model as unknown as { _bbox?: unknown })._bbox
    if (raw instanceof THREE.Box3) {
      model.object.updateMatrix()
      return raw.clone().applyMatrix4(model.object.matrix)
    }
    // Library internals changed: fall back to the world box, un-transformed by
    // a FRESH pivot matrix. Exact for translation-only pivots.
    const pivot = model.object.parent
    if (!pivot) return model.box
    pivot.updateMatrixWorld(true)
    return model.box.applyMatrix4(pivot.matrixWorld.clone().invert())
  }

  // ─── Per-model pivot groups ───────────────────────────────────────────────────
  // Each loaded model gets its own THREE.Group pivot so transforms are independent.
  const modelPivots:     Map<string, THREE.Group>             = new Map()
  const pivotTransforms: Map<string, Required<ModelTransform>> = new Map()
  let   currentPivot:   THREE.Group | null = null

  let currentModel:   FRAGS.FragmentsModel | null = null
  let currentModelId: string | null = null

  // Per-model maps — survive a model swap so past data stays addressable
  const modelObjects:    Map<string, FRAGS.FragmentsModel> = new Map()
  // Elements whose geometry lives in aggregated/nested parts (a Revit wall made
  // of IfcBuildingElementParts) draw nothing by their own ID: every path that
  // hands IDs to the renderer (highlight, box, frame, isolate, overlay) goes
  // through renderIds(). Cached per model, freed with it.
  const aggregates = createAggregateExpander((modelId) => {
    const model = modelObjects.get(modelId)
    if (!model) return undefined
    return {
      idsWithGeometry: () => model.getItemsIdsWithGeometry(),
      relations: (ids) => model.getRelations(ids),
      isRoom: (id) => canonicalType(typeMapByModel.get(modelId)?.get(id) ?? '') === 'IFCSPACE',
      isContainer: (id) => {
        const type = canonicalType(typeMapByModel.get(modelId)?.get(id) ?? '')
        return type !== 'IFCSPACE' && SPATIAL_CONTAINER_TYPES.has(type)
      },
    }
  })
  /**
   * Renderable IDs for `ids` in a model (given by id or object). A storey, a
   * building or a system stands for the elements in it, except in `own` mode: an
   * issue ABOUT a storey must not paint the whole storey red.
   */
  async function renderIds(target: string | FRAGS.FragmentsModel | null | undefined, ids: readonly number[], own = false): Promise<number[]> {
    if (!target) return [...ids]
    let modelId: string | undefined
    if (typeof target === 'string') modelId = target
    else for (const [id, m] of modelObjects) if (m === target) { modelId = id; break }
    return modelId ? aggregates.expand(modelId, ids, { contained: !own }) : [...ids]
  }
  /**
   * Translation the loader applied between a model's own IFC coordinates and the
   * geometry we draw, in SCENE axes. See getModelCoordination.
   */
  const modelCoordination: Map<string, { x: number; y: number; z: number }> = new Map()
  /**
   * One shift for every model the converter moved to the origin, so files from
   * one site stay registered to each other. See coordination-datum.
   */
  let sceneDatum: DatumVec3 | null = null
  // BCF reads and writes real coordinates; it learns the datum from here.
  const datumProvider = (): DatumVec3 | null => sceneDatum
  setSceneDatumProvider(datumProvider)

  /** Centre of a model's geometry in its pivot's space, without its object offset. */
  function drawnCentreOf(model: FRAGS.FragmentsModel): DatumVec3 | null {
    try {
      const box = pivotLocalBox(model)
      if (box.isEmpty()) return null
      const c = box.getCenter(new THREE.Vector3()).sub(model.object.position)
      return Number.isFinite(c.x) && Number.isFinite(c.y) && Number.isFinite(c.z) ? { x: c.x, y: c.y, z: c.z } : null
    } catch {
      return null
    }
  }

  function offsetModelObject(model: FRAGS.FragmentsModel, d: DatumVec3): void {
    if (d.x === 0 && d.y === 0 && d.z === 0) return
    model.object.position.x += d.x
    model.object.position.y += d.y
    model.object.position.z += d.z
    model.object.updateMatrixWorld(true)
  }

  /**
   * Record what the loader did to this model's datum, rather than assuming it
   * did nothing, and draw it in the scene's shared datum when it belongs there.
   *
   * Normally the shift is zero: the converter keeps a model's own coordinates.
   * It is not zero for a file with coordinates past 100 km (UTM baked into the
   * geometry), which the converter moves to the origin so the importer does not
   * drop every element. Each such file picks its own shift; resolveDatum makes
   * files from one site share one, so a road and its drainage still meet.
   */
  async function reconcileCoordination(modelId: string, model: FRAGS.FragmentsModel): Promise<void> {
    let own: DatumVec3
    try {
      // getCoordinates, not getCoordinationMatrix: the matrix is cached per
      // model and handed out BEFORE it is filled, so a call that lands while
      // another is in flight reads the identity. Measured: a cached model
      // reported no shift while carrying 4.6 million metres of one.
      const [x, y, z] = await model.getCoordinates()
      if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return
      own = { x, y, z }
    } catch {
      // Older fragments build without the accessor. Absent beats invented:
      // callers read null as "unknown" and leave positions alone.
      return
    }

    const r = resolveDatum({ own, drawnCentre: drawnCentreOf(model), datum: sceneDatum })
    offsetModelObject(model, r.objectOffset)
    modelCoordination.set(modelId, r.coordination)

    if (r.role === 'set' && r.datum) {
      sceneDatum = r.datum
      log.info(`"${modelId}" has coordinates far from the origin; drawn shifted by (${fmtShift(r.datum)}) m, real coordinates kept`)
      // A model loaded earlier in local coordinates that turns out to sit on
      // this site (real coordinates under 100 km, a little past the datum's)
      // joins it now, or the two would be drawn kilometres apart.
      for (const [otherId, other] of modelObjects) {
        if (otherId === modelId || isShifted(modelCoordination.get(otherId))) continue
        if (!withinDatum(drawnCentreOf(other), DATUM_ZERO, r.datum)) continue
        offsetModelObject(other, r.datum)
        modelCoordination.set(otherId, { ...r.datum })
      }
    } else if (r.role === 'joined') {
      log.info(`"${modelId}" drawn in the scene datum (offset ${fmtShift(r.objectOffset)} m)`)
    } else if (r.role === 'separate') {
      log.warn(`"${modelId}" is more than ${DATUM_JOIN_RADIUS_M / 1000} km from the other far-coordinate models; kept on its own shift (another site or another CRS)`)
    }
  }

  /** Forget the datum once no loaded model is drawn in it. */
  function releaseDatumIfUnused(): void {
    if (!sceneDatum) return
    const d = sceneDatum
    for (const [id, c] of modelCoordination) {
      if (crsPlaced.has(id)) continue
      if (c.x === d.x && c.y === d.y && c.z === d.z) return
    }
    sceneDatum = null
    // Models placed through their map conversion were placed against this
    // datum; without it they go back to their own coordinates.
    for (const id of [...crsPlaced.keys()]) unplaceByConversion(id)
  }

  /** Local models drawn through their IfcMapConversion, and the placement applied. */
  const crsPlaced = new Map<string, { position: DatumVec3; yawRad: number }>()

  function unplaceByConversion(modelId: string): void {
    const applied = crsPlaced.get(modelId)
    crsPlaced.delete(modelId)
    const model = modelObjects.get(modelId)
    if (!applied || !model) return
    model.object.position.sub(new THREE.Vector3(applied.position.x, applied.position.y, applied.position.z))
    model.object.rotation.y -= applied.yawRad
    model.object.updateMatrixWorld(true)
    modelCoordination.set(modelId, { ...DATUM_ZERO })
  }

  function fmtShift(v: DatumVec3): string {
    return `${v.x.toFixed(2)}, ${v.y.toFixed(2)}, ${v.z.toFixed(2)}`
  }
  const typeMapByModel:  Map<string, Map<number, string>>  = new Map()
  // Models explicitly hidden at the model level (via setModelVisible / isolateModel).
  // applyFilters skips these so element-level calls never re-show a model-hidden model.
  const modelHidden: Set<string> = new Set()
  // Cover Studio section capture: materials patched for poché, and the
  // renderer's planes before the cut (restored by setPresentationSection(null)).
  const pochePatched = new Map<THREE.MeshLambertMaterial, {
    side: THREE.Side
    onBeforeCompile: THREE.MeshLambertMaterial['onBeforeCompile']
    cacheKey: THREE.MeshLambertMaterial['customProgramCacheKey']
  }>()
  let sectionPrevPlanes: THREE.Plane[] | null = null
  let presentationPlane: THREE.Plane | null = null
  let shotExplode: { bands: Array<{ min: number; max: number }>; offsets: number[] } | null = null
  // Grid visibility before a presentation look/section hid it (null = untouched).
  let presentationGridPrev: boolean | null = null
  const hidePresentationGrid = (hide: boolean) => {
    if (hide) {
      if (presentationGridPrev === null) presentationGridPrev = grid.visible
      grid.visible = false
    } else if (presentationGridPrev !== null) {
      grid.visible = presentationGridPrev
      presentationGridPrev = null
    }
  }

  /**
   * One exploded frame: a pass per band, the models lifted by the band's
   * offset and clipped to its (lifted) range, over one shared depth buffer so
   * the floors occlude each other correctly. Background only on the first
   * pass (a colour background clears the buffer).
   */
  function renderExploded(ex: { bands: Array<{ min: number; max: number }>; offsets: number[] }, cam: THREE.Camera) {
    const wr3 = world.renderer!.three
    const scene3 = world.scene.three
    const baseplanes = wr3.clippingPlanes
    const bg = scene3.background
    const autoClear = wr3.autoClear
    const objects = [...new Set([...modelObjects.values()].map((m) => m.object))]
    const origY = objects.map((o) => o.position.y)
    // Keep y ≤ max (normal down) and y ≥ min (normal up); three discards the negative side.
    const below = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0)
    const above = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
    try {
      wr3.autoClear = false
      wr3.clear()
      ex.bands.forEach((b, i) => {
        const off = ex.offsets[i] ?? 0
        objects.forEach((o, k) => { o.position.y = origY[k] + off; o.updateMatrixWorld(true) })
        below.constant = b.max + off
        above.constant = -(b.min + off)
        wr3.clippingPlanes = [
          ...baseplanes,
          ...(Number.isFinite(b.max) ? [below] : []),
          ...(Number.isFinite(b.min) ? [above] : []),
        ]
        if (i > 0) scene3.background = null
        wr3.render(scene3, cam)
      })
    } finally {
      objects.forEach((o, k) => { o.position.y = origY[k]; o.updateMatrixWorld(true) })
      wr3.clippingPlanes = baseplanes
      scene3.background = bg
      wr3.autoClear = autoClear
    }
  }

  /**
   * Run `fn` with the drawing buffer at `scale` × its normal pixel ratio — the
   * CSS size (and so the camera aspect and framing) is untouched, only the
   * pixel count grows. Postproduction targets are resized to match, and both
   * are put back before returning, so the live view never sees the change.
   */
  function withRenderScale<T>(scale: number, fn: () => T): T {
    settleRenderer()
    if (!(scale > 1)) return fn()
    const renderer = world.renderer!
    const three = renderer.three
    const base = three.getPixelRatio()
    const gl = three.getContext()
    const limit = Math.min(8192, gl.getParameter(gl.MAX_RENDERBUFFER_SIZE) as number)
    const css = new THREE.Vector2()
    three.getSize(css)
    const longest = Math.max(css.x, css.y, 1)
    const ratio = Math.min(base * scale, limit / longest)
    const pp = postproductionReady ? renderer.postproduction : null
    three.setPixelRatio(ratio)
    try { pp?.setSize(three.domElement.width, three.domElement.height) } catch { /* not initialised */ }
    try {
      return fn()
    } finally {
      three.setPixelRatio(base)
      try { pp?.setSize(three.domElement.width, three.domElement.height) } catch { /* not initialised */ }
    }
  }

  // Backward-compat reference: always points to the current model's type map
  let expressIDToType: Map<number, string> = new Map()

  let selectCallback: ((info: SelectedInfo | null) => void) | null = null
  let contextMenuCallback: ((payload: { x: number; y: number; info: SelectedInfo } | null) => void) | null = null
  let hoveredLocalId:  number | null = null
  let hoveredModelId:  string | null = null
  let selectedLocalId: number | null = null
  let selectedModelId: string | null = null

  // The overlay layer (validation issues / IDS failures + isolate-ghosting) is
  // owned by a dedicated, unit-tested controller (overlay-controller.ts). It is
  // robust on its own (per-model error isolation, idempotent re-paints), so the
  // viewer just feeds it intent and asks it what colour an element should restore
  // to under a transient hover/selection highlight.
  const overlayQueue = new Map<string, Promise<void>>()
  // Latest isolate / filter request wins: an older async expansion must not paint over it.
  let isolateGen = 0
  let filterGen = 0
  const overlay = createOverlayController<FRAGS.MaterialDefinition>({
    getTarget: (modelId) => {
      const model = modelObjects.get(modelId)
      if (!model) return undefined
      const run = (op: () => Promise<void>): Promise<void> => {
        const next = (overlayQueue.get(modelId) ?? Promise.resolve()).catch(() => undefined)
          .then(() => (modelObjects.get(modelId) === model ? op() : undefined))
        overlayQueue.set(modelId, next)
        return next
      }
      return {
        highlight: (ids, mat) => run(async () => { const r = await renderIds(modelId, ids, true); if (r.length) await model.highlight(r, mat) }),
        resetHighlight: (ids) => run(async () => {
          if (!ids) { await model.resetHighlight(); return }
          const r = await renderIds(modelId, ids, true)
          if (r.length) await model.resetHighlight(r)
        }),
      }
    },
    typeMaps: typeMapByModel,
    materials: {
      error:   VALIDATION_ERROR_MAT,
      warning: VALIDATION_WARN_MAT,
      info:    VALIDATION_INFO_MAT,
      idsFail: IDS_FAIL_MAT,
      ghost:   OVERLAY_GHOST_MAT,
    },
  })

  // What setSpotlight() left painted, per model; null when something else owns the colours.
  let spotlight: Map<string, Map<number, string>> | null = null
  const spotMat = (color: string): FRAGS.MaterialDefinition => keyed(lookMaterial(color), color)
  // Colours that a list beside the 3D explains: they must look the same in the shade.
  const keyed = (m: FRAGS.MaterialDefinition, color: string): FRAGS.MaterialDefinition => (color === SPOT_COLOR ? m : { ...m, customId: KEYED })
  let spotQueue: Promise<void> = Promise.resolve()
  // theme-allow-color: 3D materials, the same in both themes
  const SPOT_COLOR = '#d6402b', SPOT_REST = '#8f949c', SPOT_REST_OPACITY = 0.16
  const SPOT_REST_MAT = lookMaterial(SPOT_REST, SPOT_REST_OPACITY)

  // ─── Photo look (T-408) ───────────────────────────────────────────────
  const photoLookAllowed = (): boolean => {
    if (coarsePointer) return false
    const mem = (navigator as { deviceMemory?: number }).deviceMemory
    return !(typeof mem === 'number' && mem < 4)
  }
  let photoFovWas: number | null = null
  /** The photo look's material of each class. */
  const paintPresets = async (model: FRAGS.FragmentsModel, types: ReadonlyMap<number, string>): Promise<void> => {
    for (const [key, ids] of groupByPreset(types)) {
      const p = PBR_PRESETS[key]
      if (ids.length) await model.highlight(ids, lookMaterial(p.color, p.opacity))
    }
  }
  const photoLook = createPhotoLook({
    renderer: world.renderer!.three,
    scene: world.scene.three,
    sun: dir,
    getBounds: () => { const b = combinedModelsBox(); return b.isEmpty() ? null : b },
    getModelRoots: () => [...modelObjects.values()].map((m) => m.object),
    hasGround: () => sceneTuneLocked,   // the map is on
    ownColours: () => fileColours,
    loadEnvironment: () => loadDefaultHdri(),
    loadTexture: loadTextureDefault,
    async paint() {
      hidePresentationGrid(true)
      for (const [modelId, model] of modelObjects) {
        await model.resetHighlight(undefined)
        // The page asked for the colours of the file: the look brings its light and leaves them.
        if (!fileColours) await paintPresets(model, typeMapByModel.get(modelId) ?? new Map<number, string>())
      }
      // Live data says something about the piece: its colour stays over the look's.
      twinSuppressed = false
      scheduleTwin(true)
      await twinQueue
      await fragmentsManager.core.update(true)
      photoLook.refresh()
    },
    unpaint: () => paintLook(null),
  })

  /** `?finish=file`: the models show the colours of the file, not the palette by class. */
  let fileColours = false, fileIsBase = false

  async function paintLook(look: PresentationLook | null): Promise<void> {
    spotlight = null
    // Asked for by the page: it is what every other look goes back to.
    if (look?.base === 'file') fileIsBase = true
    if (!look && fileIsBase) look = { base: 'file', baseColor: '', baseOpacity: 1, focusTypes: [], focusColor: null, hideGrid: false }
    fileColours = look?.base === 'file'
    if (!sectionPrevPlanes) hidePresentationGrid(!!look?.hideGrid)
    if (modelObjects.size === 0) return
    for (const [modelId, model] of modelObjects) {
      const typeMap = typeMapByModel.get(modelId) ?? new Map<number, string>()
      // resetHighlight clears without creating materials (resetColor/resetOpacity
      // would append one per item — see lookMaterial()).
      await model.resetHighlight(undefined)
      if (!look) { await paintPalette(model, typeMap); continue }
      // The file's own colours are what is left when nothing is painted.
      if (fileColours) continue

      const focus = new Set(look.focusTypes.map((t) => t.toUpperCase()))
      const focusIds: number[] = []
      const restIds: number[] = []
      for (const [localId, rawType] of typeMap) {
        const t = rawType.toUpperCase()
        if (focus.has(t) || focus.has(canonicalType(rawType))) focusIds.push(localId)
        else restIds.push(localId)
      }
      const opacity = look.modelOpacities?.[modelId] ?? look.baseOpacity
      if (look.base === 'original') {
        await paintPaletteFlat(model, new Map(restIds.map((id) => [id, typeMap.get(id)!])))
      } else if (restIds.length) {
        await model.highlight(restIds, lookMaterial(look.modelColors?.[modelId] ?? look.baseColor, opacity))
      }
      if (focusIds.length) {
        if (look.focusColor) await model.highlight(focusIds, lookMaterial(look.focusColor))
        else await paintPaletteFlat(model, new Map(focusIds.map((id) => [id, typeMap.get(id)!])))
      }
      for (const o of look.overrides ?? []) {
        if (o.modelId === modelId && o.ids.length) await model.highlight(o.ids, o.keyed ? { ...lookMaterial(o.color), customId: KEYED } : lookMaterial(o.color))
      }
    }
    // Every highlight was reset: a look owns the colours; without one the twin comes back.
    twinSuppressed = !!look && !fileColours
    scheduleTwin(true)
    // A look is for a picture: the selection stays out of it until it is over.
    // Colour by discipline is not one: people keep working in it.
    if (!look || look.modelColors || fileColours) reassertSelection()
    await fragmentsManager.core.update(true)
  }

  /** Several elements picked in a list; null: only the one selected element. */
  let selectionSet: SelectionGroups | null = null
  /** The colour of everything selected or hovered, and of what it covered. */
  const selectionPaint = createSelectionPaint({
    model: (modelId) => modelObjects.get(modelId) as unknown as HighlightModel | undefined,
    expand: (modelId, ids) => renderIds(modelId, ids),
    material: (kind) => (kind === 'select' ? SELECT_MAT : HOVER_MAT),
    fallback: (modelId, id) => {
      const lit = spotlight && !overlayActive ? spotlight.get(modelId) : undefined
      return overlay.materialFor(modelId, id)
        ?? (lit ? (lit.has(id) ? spotMat(lit.get(id)!) : SPOT_REST_MAT) : null)
        ?? (overlayActive ? null : twinMaterialFor(modelId, id))
    },
    settled: (modelId) => overlayQueue.get(modelId),
  })

  function paintSelection(): void {
    selectionPaint.select(selectionSet
      ?? (selectedLocalId !== null && selectedModelId !== null ? new Map([[selectedModelId, [selectedLocalId]]]) : null))
  }

  /** Put the selection back on top of a repaint of the scene. */
  function reassertSelection(): void { selectionPaint.reassert() }

  // Tracks the overlay on/off edge so we only frame the camera on a fresh enable
  // (not on every re-validation / re-paint while it's already on).
  let overlayActive = false

  // ─── Operational twin channel ────────────────────────────────────────────────
  // Live device state painted onto elements (see twin/devices.planPaint). Sits
  // between the category palette and the validation overlay: the overlay wins
  // while on (it ghosts everything anyway), and the twin is repainted whole
  // when it ends or when a look/palette reset wiped every highlight.
  type TwinPlan = { paint: Map<string, Map<number, string>>; hidden: Map<string, Set<number>> }
  let twinWanted: TwinPlan = { paint: new Map(), hidden: new Map() }
  let twinApplied: TwinPlan = { paint: new Map(), hidden: new Map() }
  const twinMats = new Map<string, FRAGS.MaterialDefinition>()
  let twinQueue: Promise<void> = Promise.resolve()
  /** An art-directed look / palette owns the colours (hides still apply). */
  let twinSuppressed = false

  function twinMaterial(key: string): FRAGS.MaterialDefinition {
    let m = twinMats.get(key)
    if (!m) {
      const [color, op] = key.split(':')
      m = lookMaterial(color, Number(op) || 1)
      twinMats.set(key, m)
    }
    return m
  }

  function twinMaterialFor(modelId: string, localId: number): FRAGS.MaterialDefinition | null {
    const key = twinApplied.paint.get(modelId)?.get(localId)
    return key ? twinMaterial(key) : null
  }

  async function reconcileTwin(): Promise<void> {
    const want: TwinPlan = overlayActive || twinSuppressed ? { paint: new Map(), hidden: twinWanted.hidden } : twinWanted
    const modelIds = new Set([...want.paint.keys(), ...want.hidden.keys(), ...twinApplied.paint.keys(), ...twinApplied.hidden.keys()])
    const next: TwinPlan = { paint: new Map(), hidden: new Map() }
    for (const modelId of modelIds) {
      const model = modelObjects.get(modelId)
      if (!model) continue
      const before = twinApplied.paint.get(modelId) ?? new Map<number, string>()
      const after = want.paint.get(modelId) ?? new Map<number, string>()
      try {
        const cleared = [...before.keys()].filter((id) => !after.has(id))
        if (cleared.length && !overlayActive && !twinSuppressed) await model.resetHighlight(cleared)
        if (cleared.length && photoLook.active && !fileColours && !overlayActive && !twinSuppressed) {
          const types = typeMapByModel.get(modelId)
          if (types) await paintPresets(model, new Map(cleared.filter((id) => types.has(id)).map((id) => [id, types.get(id)!])))
        }
        const byKey = new Map<string, number[]>()
        for (const [id, key] of after) {
          if (before.get(id) === key) continue
          const list = byKey.get(key)
          if (list) list.push(id); else byKey.set(key, [id])
        }
        for (const [key, ids] of byKey) await model.highlight(ids, twinMaterial(key))
        if (after.size) next.paint.set(modelId, after)

        const hidBefore = twinApplied.hidden.get(modelId) ?? new Set<number>()
        const hidAfter = want.hidden.get(modelId) ?? new Set<number>()
        const show = [...hidBefore].filter((id) => !hidAfter.has(id))
        const hide = [...hidAfter].filter((id) => !hidBefore.has(id))
        if (show.length) await model.setVisible(show, true)
        if (hide.length) await model.setVisible(hide, false)
        if (hidAfter.size) next.hidden.set(modelId, hidAfter)
      } catch (e) {
        console.debug('[Viewer] twin paint failed:', e instanceof Error ? e.message : e)
      }
    }
    const was = twinApplied
    twinApplied = next
    // DEV: what the twin actually painted, for QA without reading pixels.
    if (import.meta.env.DEV) (globalThis as Record<string, unknown>).__ifcTwinPaint = next
    if ([...modelIds].some((id) => [was.paint.get(id), next.paint.get(id)].some((m) => m && selectionPaint.touches(id, m)))) reassertSelection()
  }

  function scheduleTwin(forgetPainted = false): void {
    twinQueue = twinQueue.then(async () => {
      // Something else reset every highlight: what we "applied" is gone.
      if (forgetPainted) twinApplied = { paint: new Map(), hidden: twinApplied.hidden }
      await reconcileTwin()
    }).catch(() => { /* logged inside */ })
  }

  /** UX: when the overlay turns on, fly the camera to the flagged elements across
   *  the WHOLE scene (federation-aware) so the user sees their problems at once. */
  function frameOverlayFlags(): void {
    const targets = overlay.flaggedTargets()
    if (targets.length === 0) return
    void (async () => {
      const union = new THREE.Box3()
      let found = false
      for (const { modelId, localIds } of targets) {
        const model = modelObjects.get(modelId)
        if (!model || localIds.length === 0) continue
        try {
          const box = await model.getMergedBox(localIds)
          if (!box.isEmpty()) { union.union(box); found = true }
        } catch (e) {
          console.debug('[Viewer] frameOverlayFlags box failed:', e instanceof Error ? e.message : e)
        }
      }
      if (found && !union.isEmpty()) {
        union.expandByScalar(2) // a little breathing room around the issues
        try { void world.camera.controls.fitToBox(union, true) } catch (e) {
          console.debug('[Viewer] frameOverlayFlags fit failed:', e instanceof Error ? e.message : e)
        }
      }
    })()
  }

  /** Drive the overlay controller for a channel and frame on the off→on edge. */
  function applyOverlay(apply: () => void, enabled: boolean): void {
    if (enabled) {
      const wasActive = overlayActive
      overlayActive = true
      if (!wasActive) twinApplied = { paint: new Map(), hidden: twinApplied.hidden }
      apply()
      reassertSelection()
      if (!wasActive) frameOverlayFlags()
    } else {
      const wasActive = overlayActive
      overlay.clear()
      reassertSelection()
      overlayActive = false
      if (wasActive) scheduleTwin(true)
    }
  }

  // ─── Overlay appearance (ghost opacity / x-ray) ──────────────────────────────
  // Built by cloning the base material constants so colours/opacities live in one
  // place. Only re-pushed to the controller when the look actually changes (so a
  // plain re-validation doesn't needlessly repaint).
  let currentGhostOpacity = OVERLAY_GHOST_MAT.opacity
  let currentXray = false

  function buildOverlayMaterials(ghostOpacity: number, xray: boolean): OverlayMaterials<FRAGS.MaterialDefinition> {
    // x-ray = flagged elements ignore depth so they show through walls.
    const seeThrough = (m: FRAGS.MaterialDefinition): FRAGS.MaterialDefinition => ({ ...m, depthTest: !xray })
    return {
      error:   seeThrough(VALIDATION_ERROR_MAT),
      warning: seeThrough(VALIDATION_WARN_MAT),
      info:    seeThrough(VALIDATION_INFO_MAT),
      idsFail: seeThrough(IDS_FAIL_MAT),
      ghost:   { ...OVERLAY_GHOST_MAT, opacity: ghostOpacity },
    }
  }

  /** Push appearance options to the controller only when they actually changed. */
  function syncOverlayAppearance(options?: { ghostOpacity?: number; xray?: boolean }): void {
    const ghostOpacity = options?.ghostOpacity ?? currentGhostOpacity
    const xray = options?.xray ?? currentXray
    if (ghostOpacity === currentGhostOpacity && xray === currentXray) return
    currentGhostOpacity = ghostOpacity
    currentXray = xray
    overlay.setMaterials(buildOverlayMaterials(ghostOpacity, xray))
  }

  /** Core element selection (highlight + selection box + callback), shared by the
   *  public selectElement API and overlay-issue navigation. */
  let selectRunSeq = 0
  function runSelectElement(expressId: number, modelId?: string): void {
    const targetModel = (modelId && modelObjects.get(modelId)) ?? currentModel
    const targetId    = (modelId && modelObjects.has(modelId)) ? modelId : currentModelId
    if (!targetModel) return
    const seq = ++selectRunSeq
    selectedLocalId = expressId
    selectedModelId = targetId ?? null
    paintSelection()
    void (async () => {
      // The caller's own state first: the answer below must not land inside its click.
      await Promise.resolve()
      if (seq !== selectRunSeq) return
      addSelectionBox([expressId], targetModel)
      const typeMap = (targetId ? typeMapByModel.get(targetId) : undefined) ?? expressIDToType
      const rawType = typeMap.get(expressId) ?? 'IFCELEMENT'
      const canon   = canonicalType(rawType)
      const name    = `${IFC_DISPLAY_NAMES[canon] ?? prettyType(canon)} #${expressId}`
      // An IFC element is now the most recent answer to "what is this?", so the
      // inspector must stop showing a scanned point or an OSM building.
      clearInspectorTarget()
      selectCallback?.({ id: String(expressId), name, type: rawType, storey: '', modelId: targetId ?? undefined })
    })()
  }

  let selectionBox: THREE.LineSegments | null = null
  let selectionBoxSeq = 0

  const canvas = wr.domElement

  // ─── Mouse position — actualizado en cada pointermove ────────────────────
  const mouse = new THREE.Vector2()

  /**
   * Where the user is actually pointing.
   *
   * Normally that is the cursor. Under Pointer Lock there IS no cursor:
   * clientX/clientY freeze at wherever it was captured, so hovering and
   * clicking kept picking whatever happened to be under the mouse at the moment
   * you started walking — an element on the other side of the room, forever.
   * While the pointer is locked the aim is the centre of the canvas, which is
   * what the crosshair in the HUD draws and what a first-person view means by
   * "the thing in front of you".
   */
  function aimAt(e: { clientX: number; clientY: number }): void {
    const locked = typeof document !== 'undefined' && document.pointerLockElement === canvas
    const p = aimPoint(locked, canvas.getBoundingClientRect(), e.clientX, e.clientY)
    mouse.set(p.x, p.y)
  }

  function removeSelectionBox(): void {
    selectionBoxSeq++
    if (selectionBox) {
      world.scene.three.remove(selectionBox)
      selectionBox.geometry.dispose()
      ;(selectionBox.material as THREE.Material).dispose()
      selectionBox = null
    }
  }

  /** World-space vertices of the items, capped; null when the library cannot give them. */
  async function selectionPoints(model: FRAGS.FragmentsModel, ids: number[]): Promise<Float64Array | null> {
    const MAX_POINTS = 200_000
    const m = model as unknown as { getItemsGeometry?: (ids: number[]) => Promise<Array<Array<{ transform?: THREE.Matrix4; positions?: ArrayLike<number> }>>> }
    if (typeof m.getItemsGeometry !== 'function') return null
    const items = await m.getItemsGeometry(ids)
    let total = 0
    for (const it of items) for (const part of it ?? []) total += Math.floor((part?.positions?.length ?? 0) / 3)
    if (total === 0) return null
    const step = Math.max(1, Math.ceil(total / MAX_POINTS))
    model.object.updateMatrixWorld(true)
    const world = model.object.matrixWorld
    const out = new Float64Array(Math.ceil(total / step) * 3 + 3 * 64)
    const v = new THREE.Vector3(), mat = new THREE.Matrix4()
    let k = 0, idx = 0
    for (const it of items) for (const part of it ?? []) {
      const pos = part?.positions
      if (!pos) continue
      mat.copy(world)
      if (part.transform) mat.multiply(part.transform)
      const n = Math.floor(pos.length / 3)
      for (let i = 0; i < n; i++, idx++) {
        if (idx % step !== 0 || k + 3 > out.length) continue
        v.set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]).applyMatrix4(mat)
        out[k++] = v.x; out[k++] = v.y; out[k++] = v.z
      }
    }
    return out.subarray(0, k)
  }

  /** Upright box hugging the points, or null when they disagree with the library's box. */
  function obbFromPoints(pts: Float64Array | null, box: THREE.Box3): UprightObb | null {
    if (!pts || pts.length < 3) return null
    // Sanity: every point must land inside the library's own box (else the
    // transform convention differs from what we assumed) — fall back to the AABB.
    const tol = Math.max(0.05, box.getSize(new THREE.Vector3()).length() * 0.02)
    for (let i = 0; i < pts.length; i += 3) {
      if (pts[i] < box.min.x - tol || pts[i] > box.max.x + tol || pts[i + 1] < box.min.y - tol || pts[i + 1] > box.max.y + tol || pts[i + 2] < box.min.z - tol || pts[i + 2] > box.max.z + tol) return null
    }
    const o = uprightObb(pts)
    if (!o) return null
    return o
  }

  function addSelectionBox(ids: number[], model: FRAGS.FragmentsModel | null): void {
    if (!model || ids.length === 0) return
    const seq = ++selectionBoxSeq
    safeVoid(
      (async () => {
        const r = await renderIds(model, ids)
        const box = await model.getMergedBox(r)
        let obb: UprightObb | null = null
        // Big selections (storeys, categories) would pull all their geometry onto the main thread: keep the AABB.
        if (!box.isEmpty() && r.length <= 400) {
          try { obb = obbFromPoints(await selectionPoints(model, r), box) } catch { obb = null }
        }
        if (seq !== selectionBoxSeq) return
        removeSelectionBox()
        if (box.isEmpty()) return
        if (!obb) {
          obb = { corners: [[box.min.x, box.min.z], [box.max.x, box.min.z], [box.max.x, box.max.z], [box.min.x, box.max.z]], minY: box.min.y, maxY: box.max.y, angle: 0 }
        }
        const geo = new THREE.BufferGeometry()
        geo.setAttribute('position', new THREE.BufferAttribute(obbEdgeSegments(padObb(obb, 0.05)), 3))
        const mat = new THREE.LineBasicMaterial({ color: new THREE.Color(getSceneTheme().highlight.selectBox), toneMapped: false })
        mat.depthTest    = false
        mat.transparent  = true
        mat.opacity      = 0.9
        const helper = new THREE.LineSegments(geo, mat)
        helper.name = 'selection-box'
        world.scene.three.add(helper)
        selectionBox = helper
      })(),
      'addSelectionBox',
    )
  }

  /**
   * Re-draw the selection outline where the selected element NOW is.
   *
   * The outline is a Box3Helper built from the element's world box at the moment
   * of selection, and it is parented to the scene rather than to the model — so
   * offsetting a model in the scene panel leaves the outline behind, hanging in
   * space over the position the element used to occupy. Selecting an element and
   * then placing its model is the ordinary order of work, which makes the stale
   * outline the common case rather than the odd one.
   */
  function refreshSelectionBox(): void {
    if (selectedLocalId === null || selectedModelId === null) return
    const model = modelObjects.get(selectedModelId)
    if (model) addSelectionBox([selectedLocalId], model)
  }

  // ─── Raycast ─────────────────────────────────────────────────────────────
  async function getBestHit(): Promise<{ localId: number; modelId: string } | null> {
    if (modelObjects.size === 0) return null

    let bestHit: { localId: number; modelId: string; distance: number } | null = null

    for (const [modelId, model] of modelObjects) {
      const typeMap = typeMapByModel.get(modelId) ?? new Map<number, string>()

      const result = await model.raycast({
        camera: world.camera.three,
        mouse,
        dom: canvas,
      }) as { localId?: number; distance?: number } | null

      if (!result || result.localId === undefined) continue

      const rawType = typeMap.get(result.localId) ?? ''
      const canon   = canonicalType(rawType)

      let finalLocalId: number | null = result.localId

      if (SPATIAL_CONTAINER_TYPES.has(canon)) {
        const spatialIds: number[] = []
        for (const [id, raw] of typeMap.entries()) {
          if (SPATIAL_CONTAINER_TYPES.has(canonicalType(raw))) spatialIds.push(id)
        }

        await model.setVisible(spatialIds, false)
        void fragmentsManager.core.update()

        try {
          const result2 = await model.raycast({
            camera: world.camera.three,
            mouse,
            dom: canvas,
          }) as { localId?: number } | null
          finalLocalId = result2?.localId ?? null
        } catch (err) {
          console.debug('[Viewer] secondary raycast failed:', err instanceof Error ? err.message : err)
        }

        await model.setVisible(spatialIds, true)
        void fragmentsManager.core.update()

        if (finalLocalId === null) continue
      }

      const distance = result.distance ?? Infinity
      if (!bestHit || distance < bestHit.distance) {
        bestHit = { localId: finalLocalId, modelId, distance }
      }
    }

    return bestHit ? { localId: bestHit.localId, modelId: bestHit.modelId } : null
  }

  let lastRaycastTime = 0
  /** Goes up when the pointer leaves: a pick still on its way must not light anything. */
  let hoverRun = 0
  const RAYCAST_THROTTLE_MS = 32

  /**
   * The nearest world-space point under `mouse`, across every loaded model.
   *
   * Derived from the raycast DISTANCE rather than asking the hit for a point:
   * distance is what every fragments raycast reports, and camera position plus
   * ray direction times distance is the same point without depending on a field
   * that may not be there.
   */
  /**
   * The world-space point under the cursor, across every loaded model.
   *
   * `raycast` already hands back the hit point, so take it. Rebuilding it from
   * the distance and a fresh ray is not just redundant, it is wrong: `mouse`
   * holds raw client coordinates, and the canvas does not start at the top-left
   * of the viewport — it sits under the toolbar. Everywhere else that offset is
   * handled by passing `dom: canvas` and letting fragments do the arithmetic.
   */
  const pickWorldPoint = async (): Promise<THREE.Vector3 | null> => {
    let best: { point: THREE.Vector3; distance: number } | null = null
    for (const model of modelObjects.values()) {
      try {
        const hit = await model.raycast({
          camera: world.camera.three, mouse, dom: canvas,
        }) as { point?: THREE.Vector3; distance?: number } | null
        if (!hit?.point || hit.distance === undefined) continue
        if (!best || hit.distance < best.distance) {
          best = { point: hit.point, distance: hit.distance }
        }
      } catch { /* a model that cannot be picked simply does not win */ }
    }
    return best ? best.point : null
  }

  function hitInfo(hit: { localId: number; modelId: string }): SelectedInfo {
    const rawType = (typeMapByModel.get(hit.modelId) ?? expressIDToType).get(hit.localId) ?? 'IFCELEMENT'
    const canon   = canonicalType(rawType)
    const name    = `${IFC_DISPLAY_NAMES[canon] ?? prettyType(canon)} #${hit.localId}`
    return { id: String(hit.localId), name, type: rawType, storey: '', modelId: hit.modelId, picked: true }
  }

  /** `keepSet`: a right click on one of several selected elements keeps them all. */
  const commitSelection = async (keepSet = false): Promise<SelectedInfo | null> => {
    if (modelObjects.size === 0) return null

    const hit = await getBestHit()
    if (keepSet && hit && selectionSet && selectionPaint.has(hit.modelId, hit.localId)) return hitInfo(hit)
    selectRunSeq++ // a selection still on its way from a list is older than this click
    selectionSet = null

    if (hit !== null) {
      // Auto-activate the clicked model so the sidebar/validator target it
      if (hit.modelId !== currentModelId) {
        const clickedModel = modelObjects.get(hit.modelId)
        if (clickedModel) {
          currentModel   = clickedModel
          currentModelId = hit.modelId
          expressIDToType = typeMapByModel.get(hit.modelId) ?? new Map()
          currentPivot   = modelPivots.get(hit.modelId) ?? null
        }
      }

      selectedLocalId = hit.localId
      selectedModelId = hit.modelId

      paintSelection()
      addSelectionBox([hit.localId], modelObjects.get(hit.modelId) ?? null)

      const info = hitInfo(hit)
      selectCallback?.(info)
      return info
    } else {
      selectedLocalId = null
      selectedModelId = null
      paintSelection()
      removeSelectionBox()
      selectCallback?.(null)
      return null
    }
  }

  const onPointerMove = async (e: PointerEvent): Promise<void> => {
    aimAt(e)
    if (e.pointerType === 'touch') touchGesture.move(e)
    if (geoPointerSuppressed || floodPointerSuppressed) return // the map placement editor / the flood probe owns the pointer

    // Section handles first (they only answer while the section panel is
    // open), then the measurement tool. Both draw their own pointer feedback,
    // so element hover highlighting stands down while either has the cursor.
    sectionSystem.pointerMove(e)
    if (measureSystem.isActive()) { measureSystem.pointerMove(e); return }
    if (sectionSystem.isPlacing() || sectionSystem.isOverHandle()) return
    if (modelObjects.size === 0) return
    // Orbiting or panning: the engine is busy enough without a pick per move.
    if (e.buttons !== 0) return
    // Two that cross are being looked at (crossing/layer): the rest is faded on
    // purpose, and a slab lit under the pointer would cover them.
    if (world.scene.three.userData.onlyPair) {
      if (hoveredLocalId !== null) { hoveredLocalId = null; hoveredModelId = null; selectionPaint.hover(null); canvas.style.cursor = 'default' }
      return
    }

    const now = performance.now()
    if (now - lastRaycastTime < RAYCAST_THROTTLE_MS) return
    lastRaycastTime = now

    try {
      const run = hoverRun
      const under = await getBestHit()
      if (run !== hoverRun) return
      // In the workspace, with something lit on purpose, the faded rest does not light up over it.
      const hit = under && spotlight && isRoundOn() && !spotlight.get(under.modelId)?.has(under.localId) ? null : under

      hoveredLocalId = hit?.localId ?? null
      hoveredModelId = hit?.modelId ?? null
      selectionPaint.hover(hit ? { modelId: hit.modelId, id: hit.localId } : null)
      canvas.style.cursor = hit && !selectionPaint.has(hit.modelId, hit.localId) ? 'pointer' : 'default'
    } catch (e) {
      // Hover errors are non-fatal — pointer moves 60fps, a single frame failure is ignorable
      console.debug('[Viewer] hover frame error:', e instanceof Error ? e.message : e)
    }
  }

  let pdTime = 0
  let pdX    = 0
  let pdY    = 0

  // Fingers (measure/touch-gesture): taps with a finger's tolerance, and while
  // a measuring tool is armed, hold to aim. The camera stands down for the aim
  // and gets back whatever it had (walking keeps the controls off).
  let controlsBeforeAim: boolean | null = null
  const touchGesture = createTouchGesture({
    canHold: () => measureSystem.isActive() && !measureSystem.isDraggingGrip() && !pressOnGizmo && !geoPointerSuppressed && !floodPointerSuppressed,
    onAimStart: (p) => {
      const controls = world.camera.controls
      controlsBeforeAim = controls.enabled
      controls.enabled = false
      controls.stop() // the damping of the last orbit must not slide the model under the finger
      haptic('tick')
      measureSystem.aimTouch(p)
    },
    onAimMove: (p) => { measureSystem.aimTouch(p) },
    onAimEnd: () => {
      if (controlsBeforeAim !== null) world.camera.controls.enabled = controlsBeforeAim
      controlsBeforeAim = null
      measureSystem.aimTouch(null)
    },
  })
  const onPointerCancel = (e: PointerEvent): void => { touchGesture.cancel(e) }

  const onPointerDown = (e: PointerEvent): void => {
    pressOnGizmo = sceneGizmo?.isHot() ?? false
    if (e.pointerType === 'touch') touchGesture.down(e)
    pdTime = e.timeStamp
    pdX    = e.clientX
    pdY    = e.clientY
    // Pressing on the scene hands the keyboard back to it: a toolbar button
    // clicked a moment ago would otherwise keep focus and eat the arrow keys.
    const focused = document.activeElement as HTMLElement | null
    if (focused && focused !== document.body && !canvas.contains(focused)) focused.blur?.()
  }

  /** What the last press became, for whoever shares the canvas (the map): a tool's, the model's, or nobody's. */
  let lastPress: Promise<'taken' | 'model' | 'empty'> = Promise.resolve('taken')
  const onPointerUp = (e: PointerEvent): void => {
    lastPress = Promise.resolve('taken')
    // Always told, so a finger is never left "down" by one of the returns below.
    const touched = e.pointerType === 'touch' ? touchGesture.up(e) : null
    if (geoPointerSuppressed || floodPointerSuppressed) return   // the map placement editor / the flood probe owns the pointer
    // A short click on a gizmo axis would otherwise select the element behind
    // it — and swap the active model out from under the handle being used.
    if (pressOnGizmo) { pressOnGizmo = false; return }
    // Of the events, not of their handlers: a busy page would call a quick tap a long press.
    const dt   = e.timeStamp - pdTime
    const dist = Math.hypot(e.clientX - pdX, e.clientY - pdY)
    if (e.pointerType === 'touch') {
      // Past 500 ms with no tool armed it was the long-press menu (camera-nav).
      if (!touched || (touched === 'tap' && !measureSystem.isActive() && dt > 500)) return
    } else if (dt > 300 || dist > 5) {   // ignore drags / long-press
      // Too slow to select an element, but still a press for the map, when there is no element there.
      if (dist <= 5 && !measureSystem.isActive()) {
        aimAt(e)
        lastPress = getBestHit().then((hit) => (hit ? 'model' : 'empty'), () => 'taken')
      }
      return
    }

    // ── Measurement tools / face section placement ────────────────────────────
    if (measureSystem.isActive()) {
      measureSystem.click(e)
      return
    }
    if (sectionSystem.click(e)) return

    aimAt(e)

    // ── Element selection ─────────────────────────────────────────────────────
    lastPress = commitSelection().then((info) => (info ? 'model' : 'empty'), () => 'empty')
  }

  // Double-click: while measuring it finishes a path or an area.
  const onDoubleClick = (e: MouseEvent): void => {
    if (geoPointerSuppressed || floodPointerSuppressed) return // two quick probes are not a double-click
    if (measureSystem.doubleClick(e)) return
    if (sectionSystem.isPlacing()) return
    // ── Walking: double-click is "go there" ───────────────────────────────────
    // Re-centring an orbit means nothing while you are standing in a room, and
    // crossing a building on foot is a minute of holding W. Aim at the floor of
    // the room you want and arrive standing in it — the interaction every tour
    // tool converged on, for the same reason.
    if (walkNav?.isActive()) {
      if (modelObjects.size === 0) return
      aimAt(e)
      void (async () => {
        const point = await pickWorldPoint() ?? (await pickForTravel(e.clientX, e.clientY))?.point
        if (point) walkNav?.walkTo(point)
      })()
      return
    }

    // On the map: fly towards the ground or the building that was double-clicked,
    // or turn to the model, so that it is in the middle of the view and the next
    // drag goes around it.
    if (travelGroundAt(world.camera.three.position.x, world.camera.three.position.z) !== null) {
      // Inside a 360 photo there is nowhere to go: the map is behind the picture.
      if (world.camera.controls.distance < LOOK_AROUND_M) return
      void (async () => {
        const hit = mapDrag.free() ? await mapDrag.fly(e.clientX, e.clientY) : await pickForTravel(e.clientX, e.clientY)
        if (!hit) return
        const ctrls = world.camera.controls
        const { position: p, target: ahead } = drawnPose()
        const to = new THREE.Vector3(hit.point.x, hit.point.y, hit.point.z).sub(p)
        // No higher than the map lets an orbit look up, or the next one jumps.
        to.y = Math.min(to.y, -Math.hypot(to.x, to.z) / Math.tan(ctrls.maxPolarAngle))
        if (to.length() < NEAR_PIVOT_M) to.setLength(NEAR_PIVOT_M)
        // The pivot goes to its new distance first, unseen, so that the camera
        // stays where it is while the view turns.
        ahead.sub(p).setLength(to.length()).add(p)
        void ctrls.setLookAt(p.x, p.y, p.z, ahead.x, ahead.y, ahead.z, false)
        const from = ctrls.azimuthAngle
        const turn = Math.atan2(-to.x, -to.z) - from
        const polar = Math.acos(-to.y / to.length())
        void ctrls.moveTo(p.x + to.x, p.y + to.y, p.z + to.z, true)
        // The short way round.
        void ctrls.rotateTo(from + Math.atan2(Math.sin(turn), Math.cos(turn)), polar, true)
      })()
      return
    }

    // Re-centre the orbit on whatever was double-clicked, WITHOUT moving the
    // camera. Orbiting only ever revolves around the target, so being unable to
    // move it is being unable to look at anything else — and until now the only
    // thing that moved it was framing an element, which also flies you there.
    // This changes what you turn around and leaves you where you are.
    if (modelObjects.size === 0) return
    aimAt(e)
    void (async () => {
      const point = await pickWorldPoint()
      if (!point) return
      try { world.camera.controls.setOrbitPoint(point.x, point.y, point.z) } catch (err) {
        console.debug('[Viewer] setOrbitPoint failed:', err instanceof Error ? err.message : err)
      }
    })()
  }

  // Right-click: select the element under the cursor and surface a context menu.
  // While measuring it is the CAD "done" gesture instead: it finishes a path or
  // an area when there is enough to finish, and otherwise drops the
  // measurement being drawn. Never the browser's own menu over the canvas.
  const onContextMenu = (e: MouseEvent): void => {
    lastPress = Promise.resolve('taken')
    if (measureSystem.isActive()) {
      e.preventDefault()
      // A finger held down is aiming. The long press also raises this event,
      // and it used to throw away the first point of the measurement.
      if (touchGesture.isDown()) return
      if (measureSystem.getSnapshot().canFinish) measureSystem.finishDraft()
      else measureSystem.cancelDraft()
      return
    }
    if (sectionSystem.isPlacing()) {
      e.preventDefault()
      sectionSystem.cancelFacePlacement()
      return
    }
    if (modelObjects.size === 0) return
    e.preventDefault()
    aimAt(e)
    void (async () => {
      try {
        const run = commitSelection(true)
        lastPress = run.then((got) => (got ? 'model' : 'empty'), () => 'empty')
        const info = await run
        if (info) contextMenuCallback?.({ x: e.clientX, y: e.clientY, info })
        else      contextMenuCallback?.(null)
      } catch (err) {
        console.debug('[Viewer] context menu select error:', err instanceof Error ? err.message : err)
        contextMenuCallback?.(null)
      }
    })()
  }

  // ─── Measurement & sections (lib/measure) ─────────────────────────────────
  //
  // One picker for both: it tests every hit against the section planes (the
  // GPU picker the old tools used ignores them, so a click on the inside of a
  // cut measured the wall that had been cut away), and it snaps in screen
  // pixels rather than @thatopen's fixed metre.
  const snapResolver = ((): OBC.SnapResolver | null => {
    try { return components.get(OBC.SnapResolvers).get() } catch { return null }
  })()
  const aimClient = (e: { clientX: number; clientY: number }): { x: number; y: number } => {
    const locked = typeof document !== 'undefined' && document.pointerLockElement === canvas
    return aimPoint(locked, canvas.getBoundingClientRect(), e.clientX, e.clientY)
  }
  const pickerDeps: Parameters<typeof createScenePicker>[0] = {
    canvas,
    getCamera: () => world.camera.three,
    getModels: function* () {
      for (const [id, model] of modelObjects) {
        if (modelHidden.has(id)) continue
        yield [id, model] as [string, FRAGS.FragmentsModel]
      }
    },
    getExtraTargets: () => {
      const roots = new Set<THREE.Object3D>()
      for (const m of modelObjects.values()) roots.add(m.object)
      const extra = [...world.meshes].filter((o) => !roots.has(o)) as THREE.Object3D[]
      // The map's OSM buildings and relief: measure to the neighbour, on the street, up a slope.
      const geo = geoSystemInstance?.isActive() ? geoSystemInstance : null
      const layers = vectorInstance?.measureTargets() ?? []
      return [...extra, ...layers, ...(geo ? geo.measureTargets() : [])]
    },
    getClippingPlanes: () => wr.clippingPlanes,
    getSnapResolver: () => snapResolver,
    describeMapHit: (object, faceIndex) => (geoSystemInstance?.isActive() ? geoSystemInstance.describeMapHit(object, faceIndex) : null),
    mapFeatureTriangles: (id) => (geoSystemInstance?.isActive() ? geoSystemInstance.featureTriangles(id) : null),
    mapGroundAt: (x, y) => (geoSystemInstance?.isActive() ? geoSystemInstance.groundHitAt(x, y) : null),
    mapSnapsNear: (p, reach) => (geoSystemInstance?.isActive() ? geoSystemInstance.objects().snapsNear(p, reach) : []),
  }
  const picker = createScenePicker(pickerDeps)
  // The wheel's picker asks many times a second, so of the map it takes the
  // ground height alone: raycasting a loaded city takes half a second.
  const travelRay = new THREE.Raycaster()
  /** Imported meshes and clouds: whatever is loaded that is not an IFC model. */
  function looseMeshes(): THREE.Object3D[] {
    const roots = new Set<THREE.Object3D>()
    for (const m of modelObjects.values()) roots.add(m.object)
    return [...world.meshes].filter((o) => !roots.has(o)) as THREE.Object3D[]
  }
  const travelPicker = createScenePicker({
    ...pickerDeps,
    getExtraTargets: looseMeshes,
    mapGroundAt: (x, y) => {
      const r = canvas.getBoundingClientRect()
      travelRay.setFromCamera(new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, 1 - ((y - r.top) / r.height) * 2), world.camera.three)
      const g = rayToGround(travelRay.ray.origin, travelRay.ray.direction, 30_000, travelGroundAt)
      return g && new THREE.Vector3(g.x, g.y, g.z)
    },
  })

  let controlsBeforeGrip: boolean | null = null
  const measureSystem: MeasureSystem = createMeasureSystem({
    scene: world.scene.three,
    canvas,
    getCamera: () => world.camera.three,
    picker,
    toModelCoordinates: (point, modelId) => {
      // The picked model's own IFC frame: undo its placement in the scene, then
      // the loader's coordination. That is the number on the drawings.
      const pivot = modelId ? modelPivots.get(modelId) : undefined
      if (!modelId || !pivot) return { coords: toIfcAxes(point), frame: 'scene' }
      pivot.updateMatrixWorld(true)
      const local = point.clone().applyMatrix4(pivot.matrixWorld.clone().invert())
      const c = modelCoordination.get(modelId)
      if (c) local.sub(new THREE.Vector3(c.x, c.y, c.z))
      return { coords: toIfcAxes(local), frame: 'model' }
    },
    frameBox: (box) => {
      try { void world.camera.controls.fitToBox(box, true) } catch (err) {
        console.debug('[Viewer] measurement focus failed:', err instanceof Error ? err.message : err)
      }
    },
    aim: aimClient,
    onFrame: (listener) => {
      const renderer = world.renderer
      if (!renderer) return () => undefined
      renderer.onAfterUpdate.add(listener)
      renderer.needsUpdate = true
      return () => { try { renderer.onAfterUpdate.remove(listener) } catch { /* disposed */ } }
    },
    // Grips are caught on the container in the capture phase, before the camera.
    container,
    setControlsEnabled: (enabled) => {
      const controls = world.camera.controls
      if (enabled) {
        if (controlsBeforeGrip !== null) controls.enabled = controlsBeforeGrip
        controlsBeforeGrip = null
        return
      }
      if (controlsBeforeGrip === null) controlsBeforeGrip = controls.enabled
      controls.enabled = false
      controls.stop()
    },
    onGripStart: () => { touchGesture.spend(); haptic('tick') },
    modelName: (modelId) => fileNameOfModelId(modelId),
    planRoute: async (req) => {
      const svc = await routeService()
      return svc.plan(req)
    },
    geoOf: (p, onTerrain) => (geoSystemInstance?.isActive() ? geoSystemInstance.geoOfScenePoint(p, onTerrain) : null),
  })

  // ── Routes (lib/route): loaded on first use, a separate chunk ──────────────
  // The public API is built at the end; the route service reads storeys through it.
  let selfApi: ViewerAPI | null = null
  let routeServicePromise: Promise<RouteService> | null = null
  let routeModelKey = ''
  function routeService(): Promise<RouteService> {
    // A different set of models is a different building: start over.
    const key = [...modelObjects.keys()].sort().join('|')
    if (key !== routeModelKey) { routeModelKey = key; routeServicePromise = null }
    routeServicePromise ??= import('./route/route-service').then(({ createRouteService, fetchOverpassJson }) => createRouteService({
      findElements: async (classes) => {
        const out: Array<{ modelId: string; expressId: number; name: string | null }> = []
        for (const [modelId, model] of modelObjects) {
          if (modelHidden.has(modelId)) continue
          let ids: number[] = []
          try {
            const byCat = await model.getItemsOfCategories(classes.map((c) => new RegExp(`^${c}$`, 'i')))
            ids = Object.values(byCat).flat()
          } catch { ids = [] }
          for (let i = 0; i < ids.length; i += 500) {
            const chunk = ids.slice(i, i + 500)
            let names: Array<string | null> = chunk.map(() => null)
            try {
              const data = await model.getItemsData(chunk, { attributesDefault: false, attributes: ['Name'] })
              names = data.map((d) => {
                const n = (d as Record<string, unknown>).Name as { value?: unknown } | undefined
                return typeof n?.value === 'string' ? n.value : null
              })
            } catch { /* names are a nicety (lift spaces) */ }
            chunk.forEach((id, k) => out.push({ modelId, expressId: id, name: names[k] }))
          }
        }
        return out
      },
      elementsTriangles: (modelId, ids) => picker.elementsTriangles(modelId, ids),
      storeyLevels: () => (selfApi ? selfApi.getStoreyLevels() : Promise.resolve([])),
      geoOf: (p) => (geoSystemInstance?.isActive() ? geoSystemInstance.geoOfScenePoint(p, true) : null),
      sceneOf: (ll) => (geoSystemInstance?.isActive() ? geoSystemInstance.sceneOfLatLon(ll.lat, ll.lon) : null),
      // Only with the map up: the map's consent is what covers this request.
      fetchOverpass: (q) => (geoSystemInstance?.isActive() ? fetchOverpassJson(q) : Promise.reject(new Error('map off'))),
    }))
    return routeServicePromise
  }

  // ── Poché: flat-filled cut solids ─────────────────────────────────────────
  // A cut closed solid exposes its inside, i.e. its back faces. Rendering those
  // double-sided and flat is the classic section fill without stencil caps.
  // Shared by the section tool and Cover Studio, which must not stack patches:
  // the presentation cut wins while it is up, and the section tool's fill comes
  // back when it is lifted.
  // theme-allow-color: the cut face of a wall in the 3D scene, as poché on a plan
  const FLAT_CUT_FILL = '#3a3f47'
  let sectionPoche: string | null = null
  let presentationPoche: string | null = null
  /** Models the map has cut to look into (geo/host-building). */
  let mapPoche: string | null = null
  let appliedPoche: string | null = null

  function patchPocheMaterial(mat: unknown, color: string, section: boolean): void {
    if (!(mat instanceof THREE.MeshLambertMaterial) || pochePatched.has(mat)) return
    // Glass seen through glass would show its own back faces filled.
    if (section && (mat.transparent || mat.opacity < 1)) return
    const c = new THREE.Color(color)
    const fill = `vec4(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)}, 1.0)`
    const { onBeforeCompile: before, customProgramCacheKey: beforeKey } = mat
    pochePatched.set(mat, { side: mat.side, onBeforeCompile: before, cacheKey: beforeKey })
    mat.side = THREE.DoubleSide
    // The section tool's tone goes in before the output is encoded, or it came
    // out near black whatever was chosen. Cover Studio keeps the look it had.
    const after = section ? '#include <opaque_fragment>' : '#include <dithering_fragment>'
    mat.onBeforeCompile = (shader, renderer) => {
      before.call(mat, shader, renderer)
      shader.fragmentShader = shader.fragmentShader.replace(after, `${after}\n  if (!gl_FrontFacing) gl_FragColor = ${fill};`)
    }
    const key = `${beforeKey.call(mat)}|poche-${color}-${section}`
    mat.customProgramCacheKey = () => key
    mat.needsUpdate = true
  }

  function clearPoche(): void {
    for (const [mat, orig] of pochePatched) {
      mat.side = orig.side
      mat.onBeforeCompile = orig.onBeforeCompile
      mat.customProgramCacheKey = orig.cacheKey
      mat.needsUpdate = true
    }
    pochePatched.clear()
    appliedPoche = null
  }

  function applyPoche(color: string, skipTransparent: boolean): void {
    for (const model of modelObjects.values()) {
      model.object.traverse((o) => {
        const mesh = o as THREE.Mesh
        if (!mesh.isMesh) return
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
        for (const mat of mats) patchPocheMaterial(mat, color, skipTransparent)
      })
    }
    appliedPoche = color
  }

  function syncPoche(): void {
    const want = presentationPoche ?? sectionPoche ?? mapPoche
    if (want === appliedPoche) return
    clearPoche()
    if (want) applyPoche(want, presentationPoche === null)
  }

  // Materials created after the cut (streamed tiles, highlight materials) are
  // filled too, or the poché would come and go as the camera moved.
  try {
    fragmentsManager.core.models.materials.list.onItemSet.add(({ value }) => {
      if (value instanceof THREE.MeshLambertMaterial && value.userData.customId === KEYED) { value.emissive.copy(value.color).multiplyScalar(0.55); value.color.multiplyScalar(0.55) }
      if (appliedPoche) patchPocheMaterial(value, appliedPoche, presentationPoche === null)
    })
  } catch (err) {
    console.debug('[Viewer] poché material hook unavailable:', err instanceof Error ? err.message : err)
  }

  const sectionSystem: SectionSystem = createSectionSystem({
    scene: world.scene.three,
    canvas,
    container,
    getCamera: () => world.camera.three,
    picker,
    setPlane: (active, plane) => { world.renderer!.setPlane(active, plane) },
    getSceneBounds: () => {
      const box = combinedModelsBox()
      return box.isEmpty() ? null : box
    },
    getSelectionBounds: async () => {
      if (selectedLocalId === null || !selectedModelId) return null
      const model = modelObjects.get(selectedModelId)
      if (!model) return null
      try { return await model.getMergedBox(await renderIds(selectedModelId, [selectedLocalId])) } catch { return null }
    },
    setControlsEnabled: (enabled) => { world.camera.controls.enabled = enabled },
    planesChanged: (final) => {
      // Fragments cull streamed tiles against the planes too, so moving a cut
      // must re-run the view or what it uncovers would stay missing.
      if (final) void fragmentsManager.core.update(true)
      else fragmentUpdates.request()
    },
    setPoche: (color) => { sectionPoche = color; syncPoche() },
    lookAt: (position, target) => {
      // A NaN handed to camera-controls poisons it for the session: nothing
      // it is asked afterwards (framing included) brings the camera back.
      const finite = [position.x, position.y, position.z, target.x, target.y, target.z].every(Number.isFinite)
      if (!finite) return
      try {
        void world.camera.controls.setLookAt(position.x, position.y, position.z, target.x, target.y, target.z, true)
      } catch (err) {
        console.debug('[Viewer] section lookAt failed:', err instanceof Error ? err.message : err)
      }
    },
    aim: aimClient,
    isPointerBusy: () => measureSystem.isActive(),
  })

  // Dev handle, like __ifcLoad / __basemapTiles: lets a session inspect the
  // measurement and section state (and drive the picker) without pixels.
  if (import.meta.env.DEV) {
    ;(globalThis as Record<string, unknown>).__measure = {
      measure: measureSystem, sections: sectionSystem, picker, travelPicker, travelGroundAt, pickForDrag,
      camera: () => world.camera.three,
      scene: () => world.scene.three,
      geo: () => geoLoadPromise,
      frame: () => { const b = combinedModelsBox(); if (!b.isEmpty()) void world.camera.controls.fitToBox(b, false) },
      controls: () => world.camera.controls,
      recordingCanvas: () => recording?.canvas ?? null,
      planRoute: (req: Parameters<RouteService['plan']>[0]) => routeService().then((svc) => svc.plan(req)),
      routeDebug: () => routeService().then((svc) => svc.debug()),
    }
  }

  // ── Recording surface ─────────────────────────────────────────────────────
  // Copied right after each render (onAfterUpdate runs in the same task, while
  // the WebGL buffer still holds the frame), then the labels are painted over.
  // At most ~30 copies a second: the replay buffer samples at 24 fps, and a
  // blit per 60 Hz frame would be half wasted.
  let recording: { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; holders: number; last: number } | null = null
  /** Overlays that ride along in captures: the data legend, and whatever comes next. */
  const capturePainters = new Set<CapturePainter>()
  const paintCaptureOverlays = (ctx: CanvasRenderingContext2D, w: number, h: number, sc: number): boolean => {
    let drew = false
    for (const p of capturePainters) {
      try { drew = p(ctx, w, h, sc) || drew } catch (err) {
        console.debug('[Viewer] capture overlay failed:', err instanceof Error ? err.message : err)
      }
    }
    return drew
  }
  const RECORD_MIN_INTERVAL_MS = 1000 / 30
  const paintRecordingFrame = (): void => {
    const rec = recording
    if (!rec) return
    const now = performance.now()
    if (now - rec.last < RECORD_MIN_INTERVAL_MS) return
    const src = wr.domElement
    if (src.width === 0 || src.height === 0) return
    rec.last = now
    // The buffer shrinks while a slow GPU moves; a recording keeps one size.
    const full = shotSession ? 1 : baseDensity / wr.getPixelRatio()
    const w = Math.round(src.width * full), h = Math.round(src.height * full)
    if (Math.abs(rec.canvas.width - w) > 2 || Math.abs(rec.canvas.height - h) > 2) {
      rec.canvas.width = w
      rec.canvas.height = h
    }
    const cw = rec.canvas.width, ch = rec.canvas.height
    try {
      rec.ctx.drawImage(src, 0, 0, cw, ch)
      const sc = cw / Math.max(1, src.clientWidth || cw)
      measureSystem.paintLabels(rec.ctx, cw, ch, sc)
      paintCaptureOverlays(rec.ctx, cw, ch, sc)
    } catch (err) {
      console.debug('[Viewer] recording frame failed:', err instanceof Error ? err.message : err)
    }
  }
  function acquireRecordingCanvas(): { canvas: HTMLCanvasElement; release(): void } {
    if (!recording) {
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, wr.domElement.width)
      canvas.height = Math.max(1, wr.domElement.height)
      const ctx = canvas.getContext('2d', { alpha: false })
      if (!ctx) {
        // No 2D context (exotic / headless): recording the WebGL canvas is the
        // honest fallback — lines without labels beats no recording.
        return { canvas: wr.domElement, release: () => undefined }
      }
      recording = { canvas, ctx, holders: 0, last: 0 }
      world.renderer!.onAfterUpdate.add(paintRecordingFrame)
    }
    const rec = recording
    rec.holders += 1
    let released = false
    return {
      canvas: rec.canvas,
      release: () => {
        if (released || recording !== rec) return
        released = true
        rec.holders -= 1
        if (rec.holders > 0) return
        try { world.renderer!.onAfterUpdate.remove(paintRecordingFrame) } catch { /* disposed */ }
        recording = null
      },
    }
  }

  // ── Shot frames (Clip Studio, director) ───────────────────────────────────
  // renderShotFrame hands back a canvas the caller draws into its encoder in
  // the same task. The labels are HTML, so the WebGL canvas alone gave clips
  // the lines of every measurement and none of its numbers: they are painted
  // onto a copy here, and the copy is what the encoder gets.
  let shotLabels: { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null = null
  let shotHandlesRestore: (() => void) | null = null
  function withShotLabels(frame: HTMLCanvasElement, s: number): HTMLCanvasElement {
    if (!shotLabels) {
      const canvas = document.createElement('canvas')
      const ctx = canvas.getContext('2d')
      if (!ctx) return frame
      shotLabels = { canvas, ctx }
    }
    const { canvas, ctx } = shotLabels
    if (canvas.width !== frame.width || canvas.height !== frame.height) {
      canvas.width = frame.width
      canvas.height = frame.height
    }
    try {
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.drawImage(frame, 0, 0)
      const labels = measureSystem.paintLabels(ctx, canvas.width, canvas.height, s)
      const overlays = paintCaptureOverlays(ctx, canvas.width, canvas.height, s)
      return labels || overlays ? canvas : frame
    } catch {
      return frame
    }
  }

  // Storey levels are read once per set of visible models (and after a move).
  let storeyLevelsCache: { key: string; levels: Level[] } | null = null

  const onPointerLeave = (): void => {
    measureSystem.pointerLeave()
    hoverRun++
    hoveredLocalId = null
    hoveredModelId = null
    selectionPaint.hover(null)
  }

  canvas.addEventListener('pointermove',  onPointerMove)
  canvas.addEventListener('pointerdown',  onPointerDown)
  canvas.addEventListener('pointerup',    onPointerUp)
  canvas.addEventListener('pointercancel', onPointerCancel)
  canvas.addEventListener('pointerleave', onPointerLeave)
  canvas.addEventListener('dblclick',     onDoubleClick)
  canvas.addEventListener('contextmenu',  onContextMenu)

  // ─── Setup post-carga ─────────────────────────────────────────────────────

  /**
   * Hand the renderer's clipping planes to a model's own raycasting and culling.
   *
   * Fragments only honour the planes it is given, and nothing gave it any — so
   * with a section in place, clicking the exposed inside of a cut SELECTED THE
   * WALL THAT HAD BEEN CUT AWAY in front of it, and streamed tiles behind the
   * cut kept being fetched. The getter is live: planes added, moved or removed
   * later are read on the next raycast and the next view update.
   */
  function bindClippingPlanes(model: FRAGS.FragmentsModel): void {
    try { model.getClippingPlanesEvent = () => wr.clippingPlanes } catch { /* older build */ }
  }

  /**
   * World-space union of every loaded model's box, pivot transforms applied.
   * Empty when nothing has geometry. Shared by frameAllModels and by unframed
   * loads, which must retune the scene to ALL models without moving the camera.
   */
  function combinedModelsBox(): THREE.Box3 {
    const combined = new THREE.Box3()
    for (const [mid, model] of modelObjects) {
      const box   = pivotLocalBox(model)
      const pivot = modelPivots.get(mid)
      if (box.isEmpty()) continue
      if (pivot) {
        pivot.updateMatrixWorld(true)
        const m = pivot.matrixWorld
        // Transform all 8 corners: a rotated/scaled pivot turns the box into an
        // oriented box, and the AABB of just min+max would be wrong. (Same pattern
        // as getModelBounds.)
        const corners: THREE.Vector3[] = [
          new THREE.Vector3(box.min.x, box.min.y, box.min.z),
          new THREE.Vector3(box.max.x, box.min.y, box.min.z),
          new THREE.Vector3(box.min.x, box.max.y, box.min.z),
          new THREE.Vector3(box.max.x, box.max.y, box.min.z),
          new THREE.Vector3(box.min.x, box.min.y, box.max.z),
          new THREE.Vector3(box.max.x, box.min.y, box.max.z),
          new THREE.Vector3(box.min.x, box.max.y, box.max.z),
          new THREE.Vector3(box.max.x, box.max.y, box.max.z),
        ]
        for (const v of corners) combined.expandByPoint(v.applyMatrix4(m))
      } else {
        combined.expandByPoint(box.min)
        combined.expandByPoint(box.max)
      }
    }
    return combined
  }

  interface SetupOptions {
    signal?: AbortSignal
    /** Default true: tune the scene to this model and fit the camera to it. */
    frame?: boolean
    onStage?: LoadFragmentsOptions['onStage']
  }

  async function setupLoadedModel(
    model: FRAGS.FragmentsModel,
    modelId: string,
    fileName: string,
    fileSize: number,
    onProgress?: (pct: number) => void,
    opts: SetupOptions = {},
  ): Promise<{ modelInfo: ModelInfo; modelObject: unknown; getElementInfo: (id: string) => SelectedInfo | null }> {

    // Every await below yields to the rest of the app, which may cancel this
    // load or remove the model outright (removeModel on an id it already
    // knows). Carrying on would paint a disposed model and re-register the type
    // map of a model nobody holds any more — so each await is a checkpoint, and
    // the caller's compensation cleans up whatever was registered so far.
    const checkpoint = (): void => {
      throwIfLoadAborted(opts.signal)
      if (modelObjects.get(modelId) !== model) {
        throw new Error(`[Viewer] model "${modelId}" was removed while it was being set up`)
      }
    }

    opts.onStage?.('setup', null)

    // Which step a setup failure happened in travels with the error as a
    // `[setup:<step>]` tag (an allowlisted token for analytics, never data):
    // `scene@setup` alone hid 20 production failures of 300+ MB models. The
    // first call (categories) also absorbs the fragments worker finishing the
    // model — 7 s of a 383 MB model's 7.6 s setup — so its time is logged.
    const setupStart = performance.now()
    let setupStep: SetupStep = 'categories'
    try {
      const categoryNames = await model.getCategories()
      checkpoint()
      log.info(`setup: categories ready after ${Math.round(performance.now() - setupStart)} ms`)
      setupStep = 'items'
      const regexes    = categoryNames.map((c) => new RegExp(`^${c}$`, 'i'))
      const byCategory = await model.getItemsOfCategories(regexes)
      checkpoint()
      setupStep = 'types'

      // Build a fresh per-model type map (never mutates a map from another model)
      const modelTypeMap = new Map<number, string>()

      const categoryAccum    = new Map<string, number>()
      const categoryElements = new Map<string, number[]>()

      for (const [rawKey, ids] of Object.entries(byCategory)) {
        const upperType = rawKey.replace(/[\^$]/g, '').toUpperCase()
        const canon     = canonicalType(upperType)
        categoryAccum.set(canon, (categoryAccum.get(canon) ?? 0) + ids.length)
        const arr = categoryElements.get(canon) ?? []
        for (const id of ids) {
          modelTypeMap.set(id, upperType)
          arr.push(id)
        }
        categoryElements.set(canon, arr)
      }

      // Register per-model map and update the current alias — but only while this
      // model is still the active one. The alias must describe `currentModel`:
      // if another load or setActiveModel took the focus during the awaits above,
      // pointing the alias here would pair that model with this one's types.
      typeMapByModel.set(modelId, modelTypeMap)
      if (currentModelId === modelId) expressIDToType = modelTypeMap

      onProgress?.(80)

      // From here on read the LOCAL map, never the alias: every await lets a
      // concurrent load reassign `expressIDToType`, and this model would then be
      // painted, counted and labelled with another model's types.
      // Batched by palette entry (≤25 calls instead of one per element); shared
      // with setPresentationLook(null), which has to put exactly this back.
      setupStep = 'paint'
      // `?finish=file` may have been asked for while this model was still loading.
      if (!fileColours) await paintPalette(model, modelTypeMap)
      checkpoint()
      setupStep = 'frame'

      onProgress?.(90)

      if (opts.frame !== false) {
        const box = model.box
        if (!box.isEmpty()) {
          tuneSceneToBounds(box)
          frameFromTheUsualSide(box)
        }
      } else {
        // Unframed (a federated member landing behind the one being looked at):
        // leave the camera where the user put it, but size near/far/fog to the
        // whole scene — tuned to the previous models alone, a model that lands
        // beyond them would be clipped by `far` or buried in fog.
        const all = combinedModelsBox()
        if (!all.isEmpty()) tuneSceneToBounds(all)
      }

      void fragmentsManager.core.update()

      onProgress?.(100)

      const categories: Category[] = Array.from(categoryAccum.entries())
        .map(([id, count]) => ({
          id,
          label:      IFC_DISPLAY_NAMES[id] ?? prettyType(id),
          count,
          color:      IFC_PALETTE[id]?.color ?? 0x888888,
          elementIds: categoryElements.get(id) ?? [],
        }))
        .sort((a, b) => b.count - a.count)

      modelBytes.set(modelId, fileSize)
      const modelInfo: ModelInfo = {
        fileName,
        fileSize,
        elementCount: modelTypeMap.size,
        categories,
      }

      // Closes over THIS model's map: the alias would answer for whichever model
      // is active when a caller asks, which is not necessarily this one.
      const getElementInfo = (id: string): SelectedInfo | null => {
        const localId = parseInt(id, 10)
        const rawType = modelTypeMap.get(localId) ?? 'IFCELEMENT'
        const canon   = canonicalType(rawType)
        const name    = `${IFC_DISPLAY_NAMES[canon] ?? prettyType(canon)} #${localId}`
        return { id, name, type: rawType, storey: '', modelId }
      }

      log.info(`setup: done in ${Math.round(performance.now() - setupStart)} ms`)
      return { modelInfo, modelObject: model, getElementInfo }
    } catch (err) {
      throw tagSetupError(err, setupStep)
    }
  }

  /** Models whose setup is still running, by id: swapping one now would fail its load. */
  const settingUp = new Map<string, Promise<void>>()

  /** Build a loaded model again under the same id, after a lost WebGL context. */
  async function rebuildInPlace(modelId: string): Promise<void> {
    await settingUp.get(modelId)
    const old = modelObjects.get(modelId)
    const pivot = modelPivots.get(modelId)
    if (!old || !pivot) return
    const { core } = fragmentsManager
    const next = await rebuildModel<FRAGS.FragmentsModel>(old, {
      forget: () => {
        // A tile still queued for the old model would be hung on the new one.
        const queue = (core.models as unknown as { requests?: { list?: { modelId?: string }[] } }).requests
        if (queue?.list) queue.list = queue.list.filter((r) => r.modelId !== modelId)
      },
      load: async (bytes) => {
        const model = await core.load(bytes, { modelId, raw: true, camera: world.camera.three })
        bindClippingPlanes(model)
        return model
      },
    })
    // The user may have removed the model meanwhile.
    if (modelObjects.get(modelId) !== old) { await next.dispose(); return }
    next.object.position.copy(old.object.position)
    next.object.quaternion.copy(old.object.quaternion)
    next.object.scale.copy(old.object.scale)
    next.object.visible = old.object.visible
    old.object.removeFromParent()
    pivot.add(next.object)
    pivot.visible = true
    modelObjects.set(modelId, next)
    if (currentModel === old) currentModel = next
    await core.update(true)
    log.info(`"${modelId}" rebuilt in the new WebGL context`)
  }

  /**
   * Undo a loadFragments call that got its model from fragments but did not
   * finish — cancelled during setup, or setup threw. Leaves the viewer as the
   * call found it: no pivot in the scene, no entry in any per-model map, the
   * fragments model disposed on both threads, and the focus back on the model
   * that had it. Before this, a throwing setup left the model drawn in the
   * scene and registered in every map, with no id handed to anyone who could
   * remove it.
   *
   * Never throws: it runs on the way out of a failure the caller is about to
   * rethrow, and must not replace that error with its own.
   */
  async function discardUncommittedLoad(
    modelId: string,
    model: FRAGS.FragmentsModel,
    previousActiveId: string | null,
  ): Promise<void> {
    // The maps are keyed by id; only clear them if the id is still ours
    // (removeModel may have run during setup, and a later load could in
    // principle have reused the id since).
    const ownsId = !modelObjects.has(modelId) || modelObjects.get(modelId) === model
    if (ownsId) {
      const pivot = modelPivots.get(modelId)
      if (pivot) world.scene.three.remove(pivot)
      modelPivots.delete(modelId)
      pivotTransforms.delete(modelId)
      modelObjects.delete(modelId)
      modelBytes.delete(modelId)
      aggregates.forget(modelId)
      overlayQueue.delete(modelId)
      modelCoordination.delete(modelId)
      crsPlaced.delete(modelId)
      releaseDatumIfUnused()
      typeMapByModel.delete(modelId)
      modelHidden.delete(modelId)
      selectionPaint.forget(modelId)
      if (selectionSet?.has(modelId)) selectionSet = new Map([...selectionSet].filter(([id]) => id !== modelId))
      if (hoveredModelId  === modelId) { hoveredLocalId  = null; hoveredModelId  = null }
      if (selectedModelId === modelId) {
        selectedLocalId = null
        selectedModelId = null
        try { removeSelectionBox() } catch { /* a helper box is not worth masking the load error */ }
      }
      overlay.forget(modelId)
    }

    // Hand the focus back — only if this model still has it. Something that
    // moved it meanwhile (setActiveModel, removeModel's own promotion) wins.
    if (currentModel === model) {
      const nextId = pickActiveAfterDiscard(previousActiveId, modelObjects.keys())
      currentModel    = nextId ? (modelObjects.get(nextId) ?? null) : null
      currentModelId  = nextId
      currentPivot    = nextId ? (modelPivots.get(nextId) ?? null) : null
      expressIDToType = nextId ? (typeMapByModel.get(nextId) ?? new Map()) : new Map()
    }

    try {
      await model.dispose()
    } catch (err) {
      log.warn(`discarding "${modelId}": dispose failed`, err)
    }

    void fragmentsManager.core.update()
  }

  async function teardownCurrentModel(): Promise<void> {
    if (modelObjects.size === 0 && !currentModel) return
    overlay.forgetAll() // geometry is about to be disposed — just drop tracking
    overlayActive = false
    removeSelectionBox()

    // Remove all per-model pivot groups from scene
    for (const pivot of modelPivots.values()) {
      world.scene.three.remove(pivot)
    }
    modelPivots.clear()
    pivotTransforms.clear()

    // Dispose all loaded models
    for (const model of modelObjects.values()) {
      await model.dispose()
    }
    for (const id of modelObjects.keys()) aggregates.forget(id)
    overlayQueue.clear()
    modelObjects.clear()
    modelCoordination.clear()
    crsPlaced.clear()
    sceneDatum = null
    typeMapByModel.clear()
    modelHidden.clear()

    currentModel   = null
    currentModelId = null
    currentPivot   = null
    expressIDToType = new Map()
    hoveredLocalId  = null
    hoveredModelId  = null
    selectedLocalId = null
    selectedModelId = null
    selectionSet    = null
    selectionPaint.select(null)
    selectionPaint.hover(null)
  }

  // ─── API pública ──────────────────────────────────────────────────────────

  const viewerApi: ViewerAPI = {

    async loadIfc(file, onProgress) {
      await initPromise
      await teardownCurrentModel()

      onProgress?.(15)
      const buffer = new Uint8Array(await file.arrayBuffer())
      onProgress?.(25)

      const assignedId = mintModelId(file.name)

      let model: FRAGS.FragmentsModel
      try {
        model = await ifcLoader.load(buffer, true, file.name)
        model.useCamera(world.camera.three)
      } catch (err) {
        console.error('[Viewer] loadIfc error:', err)
        throw err
      }

      const pivot = new THREE.Group()
      pivot.name = `ifc-model-pivot-${assignedId}`
      world.scene.three.add(pivot)
      pivot.add(model.object)
      modelPivots.set(assignedId, pivot)
      pivotTransforms.set(assignedId, { position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0 }, scale: 1 })

      currentModel   = model
      currentModelId = assignedId
      currentPivot   = pivot
      modelObjects.set(assignedId, model)
      bindClippingPlanes(model)

      await reconcileCoordination(assignedId, model)
      onProgress?.(60)

      return setupLoadedModel(model, assignedId, file.name, file.size, onProgress)
    },

    async loadFragments(buffer, fileName, fileSize, onProgress, options) {
      const signal = options?.signal
      throwIfLoadAborted(signal)
      await initPromise
      // The first load waits here for the fragments worker (fetched when the
      // viewer starts); a cancel that landed meanwhile must not start a parse.
      await engineGuard?.ready()
      throwIfLoadAborted(signal)
      // Do NOT teardown here — multiple models can coexist in the scene.
      // Use removeModel(modelId) for explicit unloading.

      onProgress?.(5)
      // The loading manager mints the id before the job starts, so it can abort
      // and correlate the load; direct callers (the blog embed, the legacy
      // loader) still get one minted here, in the same shape.
      const modelId = options?.modelId ?? mintModelId(fileName)
      if (modelObjects.has(modelId) || fragmentsManager.core.models.list.has(modelId)) {
        // fragments keys its model list by id and would silently replace the
        // loaded model's entry: two models drawn, one of them unreachable.
        throw new Error(`[Viewer] loadFragments: model id "${modelId}" is already loaded`)
      }

      // A progress listener is the caller's code; it must never fail the load
      // (or, called from inside fragments' message handler, break fragments).
      const stage = (s: LoadFragmentsStage, fraction: number | null): void => {
        if (!options?.onStage) return
        try { options.onStage(s, fraction) } catch (err) { log.warn('loadFragments onStage listener threw', err) }
      }

      // What a cancelled or failed load has to put back.
      const previousActiveId = currentModelId

      // fragments' own cancel: the worker checks between its stages and rejects
      // the pending load. It cannot interrupt a stage (inflate is one
      // synchronous call) and is a no-op once the worker has finished — the
      // checks after the await cover that window.
      const onAbort = (): void => {
        try { fragmentsManager.core.abort(modelId) } catch { /* nothing in flight */ }
      }
      signal?.addEventListener('abort', onAbort, { once: true })

      let model: FRAGS.FragmentsModel | null = null
      try {
        try {
          model = await fragmentsManager.core.load(buffer, {
            modelId,
            camera: world.camera.three,
            onProgress: (event) => {
              const stagePercent: Record<string, number> = {
                decompressing: 20, parsing: 45, generating: 65, done: 75,
              }
              onProgress?.(stagePercent[event.stage] ?? 50)
              // fragments' own 'done' is its worker finishing, not this call
              // (see LoadFragmentsStage) — ours is reported after setup.
              if (event.stage !== 'done') stage(event.stage, stageFraction(event.progress))
            },
          })
        } catch (err) {
          // fragments already disposed its partial model on both threads.
          if (signal?.aborted || err instanceof FRAGS.LoadAbortedError || isFragmentsLoadAborted(err)) {
            throw loadCancelledError()
          }
          log.error('loadFragments error:', err)
          throw err
        }
        throwIfLoadAborted(signal)

        const pivot = new THREE.Group()
        pivot.name = `ifc-model-pivot-${modelId}`
        world.scene.three.add(pivot)
        pivot.add(model.object)
        modelPivots.set(modelId, pivot)
        pivotTransforms.set(modelId, { position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0 }, scale: 1 })

        currentModel   = model
        currentModelId = modelId
        currentPivot   = pivot
        modelObjects.set(modelId, model)
        bindClippingPlanes(model)

        const setup = (async () => {
          await reconcileCoordination(modelId, model)
          throwIfLoadAborted(signal)
          return setupLoadedModel(model, modelId, fileName, fileSize ?? 0, onProgress, {
            signal,
            frame: options?.frame,
            onStage: stage,
          })
        })()
        settingUp.set(modelId, setup.then(() => undefined, () => undefined))
        const result = await setup.finally(() => settingUp.delete(modelId))
        stage('done', 1)
        return { ...result, modelId }
      } catch (err) {
        // A cancel can surface as any error from the call it interrupted; the
        // signal is the truth. Either way nothing of this model may stay behind.
        const cancelled = signal?.aborted === true || isAbortError(err)
        if (model) {
          if (!cancelled) log.error(`loadFragments: setup of "${modelId}" failed — model discarded:`, err)
          await discardUncommittedLoad(modelId, model, previousActiveId)
        }
        if (cancelled) throw isAbortError(err) ? err : loadCancelledError()
        throw err
      } finally {
        signal?.removeEventListener('abort', onAbort)
      }
    },

    hasModel(modelId: string): boolean {
      return modelObjects.has(modelId)
    },

    waitForModelIdle(modelId: string, timeoutMs: number, signal?: AbortSignal) {
      return pollModelIdle(() => {
        const model = modelObjects.get(modelId)
        return model ? model.isBusy : null
      }, { timeoutMs, signal })
    },

    getRenderStats(): RenderStats | null {
      try {
        const info = wr.info
        return {
          calls:      info.render.calls,
          triangles:  info.render.triangles,
          geometries: info.memory.geometries,
          textures:   info.memory.textures,
          programs:   info.programs?.length ?? 0,
        }
      } catch {
        return null
      }
    },

    // ─── getItemData ─────────────────────────────────────────────────────────
    // Fetches real IFC attributes + Psets + spatial containment for an element.
    // Pass modelId to target a specific loaded model; omit to use the current model.
    async getItemData(expressId: number, modelId?: string): Promise<IFCItemData | null> {
      // Resolve the correct model: prefer the explicitly requested one
      const targetModel = (modelId && modelObjects.get(modelId)) ?? currentModel
      if (!targetModel) return null

      try {
        const units = await projectUnitsOf(targetModel)
        const [data] = await targetModel.getItemsData([expressId], ITEM_DATA_CONFIG)

        if (!data) return null

        return parseItemData(data as Record<string, unknown>, units)
      } catch (err) {
        console.warn('[Viewer] getItemData error:', err)
        return null
      }
    },

    async getElementsDetail(ids, modelId) {
      const model = modelObjects.get(modelId)
      if (!model) return ids.map((expressId) => ({ expressId, data: null, box: null }))
      const out: Array<{ expressId: number; data: IFCItemData | null; box: { min: Vec3Like; max: Vec3Like } | null }> = []
      const units = await projectUnitsOf(model)
      const BATCH = 400
      for (let i = 0; i < ids.length; i += BATCH) {
        const chunk = ids.slice(i, i + BATCH)
        let items: unknown[] = []
        let boxes: THREE.Box3[] = []
        try { items = await model.getItemsData(chunk, ITEM_DATA_CONFIG) } catch (e) { console.debug('[Viewer] getElementsDetail data:', e) }
        try { boxes = await model.getBoxes(chunk) } catch (e) { console.debug('[Viewer] getElementsDetail boxes:', e) }
        chunk.forEach((expressId, k) => {
          const raw = items[k] as Record<string, unknown> | undefined
          const b = boxes[k]
          out.push({
            expressId,
            data: raw ? parseItemData(raw, units) : null,
            box: b && !b.isEmpty()
              ? { min: { x: b.min.x, y: b.min.y, z: b.min.z }, max: { x: b.max.x, y: b.max.y, z: b.max.z } }
              : null,
          })
        })
        // Yield between batches: indexing a 20 000-element model must not
        // freeze the orbit controls.
        await new Promise((r) => setTimeout(r, 0))
      }
      return out
    },

    resetCamera() {
      walkNav?.stop()
      void world.camera.controls.setLookAt(30, 24, 36, 0, 2, 0, true)
    },

    getMapHeading() {
      if (!geoSystemInstance || walkNav?.isActive() || !overMap()) return null
      const { azimuthAngle, polarAngle } = world.camera.controls
      return { heading: headingOf(azimuthAngle, geoSystemInstance.getNorthDirection()), fromAbove: polarAngle < FROM_ABOVE_POLAR }
    },

    onMapHeadingChange(cb) {
      const controls = world.camera.controls
      controls.addEventListener('update', cb)
      world.camera.projection.onChanged.add(cb)
      walkStateSubscribers.add(cb)
      return () => {
        controls.removeEventListener('update', cb)
        world.camera.projection.onChanged.remove(cb)
        walkStateSubscribers.delete(cb)
      }
    },

    turnMapNorth() {
      if (geoSystemInstance) mapDrag.turnTo(azimuthOfNorth(geoSystemInstance.getNorthDirection()), null)
    },

    tiltMap(fromAbove: boolean) {
      mapDrag.turnTo(null, fromAbove ? 0.01 : TILTED_POLAR)
    },

    getLookAround() { return lookAround },

    orbitStep(right: number, up: number) {
      if (walkNav?.isActive()) return
      const rad = Math.PI / 180
      const ctrls = world.camera.controls
      foldOrbitOffset()
      if (mapDrag.free()) {
        const s = ctrls.getSpherical(new THREE.Spherical(), false)
        mapDrag.turnTo(right ? s.theta + right * rad : null, up ? s.phi - up * rad : null)
        return
      }
      void ctrls.rotate(right * rad, -up * rad, true)
      ctrls.dispatchEvent({ type: 'control' })
    },

    frameAllFromHere() {
      if (walkNav?.isActive() || sceneExtent.isEmpty()) return
      foldOrbitOffset()
      void world.camera.controls.fitToSphere(sceneExtent.getBoundingSphere(new THREE.Sphere()), true)
      world.camera.controls.dispatchEvent({ type: 'control' })
    },

    setWalkMode(on: boolean): boolean {
      if (!walkNav) return false
      if (on) walkNav.start(); else walkNav.stop()
      return walkNav.isActive()
    },

    toggleWalkMode(): boolean {
      return walkNav ? walkNav.toggle() : false
    },

    isWalkMode(): boolean {
      return walkNav?.isActive() ?? false
    },

    setWalkSpeed(metresPerSecond: number) {
      walkNav?.setSpeed(metresPerSecond)
    },

    getWalkSpeed(): number {
      return walkNav?.getSpeed() ?? 0
    },

    getWalkState(): WalkState {
      return walkNav?.getState() ?? { active: false, speed: 0, pointerLocked: false }
    },

    onWalkStateChange(cb: (state: WalkState) => void): () => void {
      walkStateSubscribers.add(cb)
      return () => { walkStateSubscribers.delete(cb) }
    },

    setWalkMoveInput(forward: number, right: number, up = 0) {
      walkNav?.setMoveInput(forward, right, up)
    },

    walkLook(yawDelta: number, pitchDelta: number) {
      walkNav?.look(yawDelta, pitchDelta)
    },

    setWalkPointerLock(on: boolean) {
      walkNav?.setPointerLockEnabled(on)
    },

    frameCategory(id, modelId) {
      if (modelId) {
        // Specific model requested — single-model path (unchanged)
        const typeMap = typeMapByModel.get(modelId) ?? expressIDToType
        const model   = modelObjects.get(modelId) ?? currentModel
        if (!model) return
        const ids = [...typeMap.entries()].filter(([, raw]) => canonicalType(raw) === id).map(([lid]) => lid)
        if (ids.length === 0) return
        safeVoid(renderIds(model, ids).then((r) => model.getMergedBox(r)).then(box => { if (!box.isEmpty()) void world.camera.controls.fitToBox(box, true) }), 'frameCategory')
        return
      }
      // No modelId — collect boxes from every loaded model that has this type and union them
      const boxPromises: Promise<THREE.Box3>[] = []
      for (const [mid, model] of modelObjects) {
        const typeMap = typeMapByModel.get(mid) ?? expressIDToType
        const ids = [...typeMap.entries()].filter(([, raw]) => canonicalType(raw) === id).map(([lid]) => lid)
        if (ids.length > 0) boxPromises.push(renderIds(model, ids).then((r) => model.getMergedBox(r)))
      }
      if (boxPromises.length === 0) return
      safeVoid(
        Promise.all(boxPromises).then(boxes => {
          const merged = new THREE.Box3()
          for (const b of boxes) if (!b.isEmpty()) merged.union(b)
          if (!merged.isEmpty()) void world.camera.controls.fitToBox(merged, true)
        }),
        'frameCategory',
      )
    },

    focusElement(expressId, modelId) {
      // expressIDs collide across models; without a modelId, frame the model
      // selectElement would pick (the active one), not the first that has the id.
      const targetId = ownerModelId(expressId, modelId, currentModelId, typeMapByModel)
      const model = (targetId ? modelObjects.get(targetId) : null) ?? currentModel
      if (!model) return
      safeVoid(
        renderIds(model, [expressId]).then((r) => model.getMergedBox(r)).then((box) => {
          if (!box.isEmpty()) fitBoxWithMargin(box, { fill: 0.75 })
        }),
        'focusElement',
      )
    },

    async frameElement(expressId, modelId, opts) {
      const targetId = ownerModelId(expressId, modelId, currentModelId, typeMapByModel)
      const model = (targetId ? modelObjects.get(targetId) : null) ?? (modelId ? null : currentModel)
      if (!model) return false
      let box: THREE.Box3
      try {
        const ids = await renderIds(model, [expressId])
        if (ids.length === 0) return false
        box = await model.getMergedBox(ids)
      } catch { return false }
      if (box.isEmpty()) return false
      fitBoxWithMargin(box, { fill: opts?.fill ?? 0.75, view: opts?.view, animate: opts?.animate })
      return true
    },

    setViewportInsets(next, opts) {
      const prev = viewInsets
      viewInsets = { left: Math.max(0, next.left ?? prev.left), right: Math.max(0, next.right ?? prev.right), bottom: Math.max(0, next.bottom ?? prev.bottom) }
      if (prev.left === viewInsets.left && prev.right === viewInsets.right && prev.bottom === viewInsets.bottom) return
      viewShiftY = viewInsets.bottom / 2
      const to = (viewInsets.right - viewInsets.left) / 2
      const from = appliedShift
      if (insetRaf) cancelAnimationFrame(insetRaf)
      insetRaf = 0
      const hidden = typeof document !== 'undefined' && document.hidden
      if (opts?.animate === false || hidden || Math.abs(to - from) < 1) {
        applyLensShift(to)
      } else {
        // rAF, not a timer: a frame-paced shift, and nothing at all in a
        // hidden tab (handled above by jumping straight there).
        const t0 = performance.now()
        const step = (now: number): void => {
          const k = Math.min(1, (now - t0) / 240)
          applyLensShift(from + (to - from) * (1 - Math.pow(1 - k, 3)))
          insetRaf = k < 1 ? requestAnimationFrame(step) : 0
        }
        insetRaf = requestAnimationFrame(step)
      }
      // Untouched since the last framing: redo it for the new free space.
      if (!movedSinceFrame && lastFrame && stillAsFramed()) lastFrame()
    },

    async findElements(query) {
      const classes = query.ifcClass === undefined ? null
        : (Array.isArray(query.ifcClass) ? query.ifcClass : [query.ifcClass]).map((c) => canonicalType(c.trim().toUpperCase()))
      const guids = query.globalId === undefined ? null
        : (Array.isArray(query.globalId) ? query.globalId : [query.globalId]).filter((g) => typeof g === 'string' && g)
      const name = query.name?.trim().toLowerCase() || null
      const limit = query.limit && query.limit > 0 ? query.limit : 1000
      const out: IFCElementSummary[] = []
      for (const [mid, model] of modelObjects) {
        if (query.modelId && mid !== query.modelId) continue
        let ids: number[]
        if (guids) {
          if (guids.length === 0) continue
          try {
            ids = (await model.getLocalIdsByGuids(guids)).filter((x): x is number => typeof x === 'number')
          } catch { ids = [] }
        } else {
          ids = [...(typeMapByModel.get(mid) ?? new Map<number, string>()).entries()]
            .filter(([, t]) => !classes || classes.includes(canonicalType(t)))
            .map(([id]) => id)
        }
        for (let i = 0; i < ids.length && out.length < limit; i += 500) {
          let items: unknown[] = []
          try { items = await model.getItemsData(ids.slice(i, i + 500), ELEMENT_SUMMARY_CONFIG) } catch { items = [] }
          for (const raw of items) {
            if (!raw || typeof raw !== 'object') continue
            const e = summarizeItem(raw as Record<string, unknown>, mid)
            if (classes && !(e.ifcClass && classes.includes(canonicalType(e.ifcClass)))) continue
            if (name && !(e.name ?? '').toLowerCase().includes(name)) continue
            out.push(e)
            if (out.length >= limit) break
          }
        }
        if (out.length >= limit) break
      }
      return out
    },

    async getGlobalIds(expressIds, modelId) {
      const model = (modelId ? modelObjects.get(modelId) : null) ?? (modelId ? null : currentModel)
      if (!model || expressIds.length === 0) return expressIds.map(() => null)
      try { return await model.getGuidsByLocalIds(expressIds) } catch { return expressIds.map(() => null) }
    },

    frameElements(ids, modelId) {
      const model = (modelId ? modelObjects.get(modelId) : null) ?? currentModel
      if (!model || ids.length === 0) return
      safeVoid(
        renderIds(model, ids).then((r) => model.getMergedBox(r)).then((box) => {
          if (!box.isEmpty()) void world.camera.controls.fitToBox(box, true)
        }),
        'frameElements',
      )
    },

    selectElement(expressId, modelId) {
      runSelectElement(expressId, modelId)
    },

    setSelectionSet(groups) {
      if (!groups && !selectionSet) return
      selectionSet = groups?.size ? groups : null
      paintSelection()
    },

    lastPress: () => lastPress,

    clearSelection() {
      selectRunSeq++
      selectionSet = null
      selectedLocalId = null
      selectedModelId = null
      paintSelection()
      removeSelectionBox()
      selectCallback?.(null)
    },

    setValidationHighlights(issues, enabled, options) {
      if (modelObjects.size === 0) return
      if (enabled) syncOverlayAppearance(options)
      // The controller owns the overlay layer; applyOverlay re-asserts the selection
      // on top and frames the camera on the issues when the overlay first turns on.
      applyOverlay(() => overlay.applyValidation(issues, currentModelId, options?.severities), enabled)
    },

    setIdsHighlights(failures, enabled, options) {
      if (modelObjects.size === 0) return
      if (enabled) syncOverlayAppearance(options)
      // Validation/IDS share the overlay channel — the controller swaps cleanly.
      applyOverlay(() => overlay.applyIds(failures, currentModelId), enabled)
    },

    getOverlayIssueCount() {
      return overlay.flaggedList().length
    },

    focusOverlayIssue(index) {
      const list = overlay.flaggedList()
      if (list.length === 0) return null
      const i = ((index % list.length) + list.length) % list.length // wrap both ways
      const { modelId, localId } = list[i]
      runSelectElement(localId, modelId)
      // Frame the single element so the user lands right on it.
      const model = modelObjects.get(modelId)
      if (model) {
        safeVoid(
          renderIds(modelId, [localId]).then((r) => model.getMergedBox(r)).then((box) => {
            if (!box.isEmpty()) { box.expandByScalar(1.5); void world.camera.controls.fitToBox(box, true) }
          }),
          'focusOverlayIssue',
        )
      }
      return { index: i, total: list.length }
    },

    isolateElements(targets, enabled) {
      if (modelObjects.size === 0) return
      if (!enabled) {
        ++isolateGen
        // Re-show everything (model-level hidden state is respected by the guard below).
        for (const [modelId, model] of modelObjects) {
          if (modelHidden.has(modelId) || !model.object.visible) continue
          const typeMap = typeMapByModel.get(modelId)
          const allIds = typeMap ? [...typeMap.keys()] : []
          if (allIds.length) void model.setVisible(allIds, true)
        }
        void fragmentsManager.core.update()
        return
      }

      const wantedByModel = new Map<string, Set<number>>()
      for (const t of targets) {
        if (t.expressId < 0) continue
        const mid = t.modelId ?? currentModelId ?? ''
        if (!mid || !modelObjects.has(mid)) continue
        if (!wantedByModel.has(mid)) wantedByModel.set(mid, new Set())
        wantedByModel.get(mid)!.add(t.expressId)
      }

      const gen = ++isolateGen
      void (async () => {
      let shape = false, visible = false
      for (const [mid, set] of wantedByModel) {
        const drawn = await aggregates.drawn(mid, await renderIds(mid, [...set]))
        wantedByModel.set(mid, new Set(drawn))
        if (drawn.length === 0) continue
        shape = true
        if (!modelHidden.has(mid) && modelObjects.get(mid)?.object.visible) visible = true
      }
      if (gen !== isolateGen) return
      // Hiding everything to show nothing: leave the scene as it is and say why.
      if (!visible) { appBus.emit('isolate:empty', { reason: shape ? 'modelHidden' : 'noShape' }); return }
      for (const [modelId, model] of modelObjects) {
        if (modelHidden.has(modelId) || !model.object.visible) continue
        const typeMap = typeMapByModel.get(modelId) ?? new Map<number, string>()
        const wanted = wantedByModel.get(modelId)
        const toShow: number[] = []
        const toHide: number[] = []
        for (const localId of typeMap.keys()) {
          if (wanted?.has(localId)) toShow.push(localId)
          else toHide.push(localId)
        }
        if (toHide.length) void model.setVisible(toHide, false)
        if (toShow.length) void model.setVisible(toShow, true)
      }
      void fragmentsManager.core.update()
      })()
    },

    applyFilters(hidden, isolated, hiddenElements, isolatedElement, isolatedModelId) {
      if (modelObjects.size === 0) return
      const gen = ++filterGen
      const isoModelId = isolatedModelId ?? currentModelId
      /** The parts of an isolated category that draws through them (a stair's flights), by model. */
      let isolatedParts: Map<string, Set<number>> | null = null
      if (isolatedElement != null && isoModelId) {
        const element = isolatedElement
        void renderIds(isoModelId, [element]).then((ids) => aggregates.drawn(isoModelId, ids)).then((ids) => {
          if (gen !== filterGen) return
          if (ids.length === 0) { appBus.emit('isolate:empty', { reason: 'noShape' }); isolatedElement = null }
          paintFilters(ids.length ? new Set(ids) : null)
        })
      } else if (isolated) {
        void (async () => {
          const parts = new Map<string, Set<number>>()
          for (const [modelId, model] of modelObjects) {
            if (modelHidden.has(modelId) || !model.object.visible) continue
            const ids: number[] = []
            for (const [id, raw] of typeMapByModel.get(modelId) ?? []) if (canonicalType(raw) === isolated) ids.push(id)
            const drawn = ids.length ? await aggregates.drawn(modelId, await renderIds(modelId, ids)) : []
            if (drawn.length) parts.set(modelId, new Set(drawn))
          }
          if (gen !== filterGen) return
          if (parts.size === 0) { appBus.emit('isolate:empty', { reason: 'noShape' }); isolated = null } else isolatedParts = parts
          paintFilters(null)
        })().catch((e: unknown) => {
          console.debug('[Viewer] category isolation failed:', e instanceof Error ? e.message : e)
          paintFilters(null)
        })
      } else {
        paintFilters(isolatedElement != null ? new Set([isolatedElement]) : null)
      }
      function paintFilters(isoSet: Set<number> | null): void {
      if (gen !== filterGen) return
      for (const [modelId, model] of modelObjects) {
        // Skip models hidden at the model level — element-level calls must not
        // re-show a model that the user explicitly hid via ScenePanel.
        if (modelHidden.has(modelId) || !model.object.visible) continue
        const typeMap = typeMapByModel.get(modelId) ?? new Map<number, string>()
        const toHide: number[] = []
        const toShow: number[] = []
        for (const [localId, rawType] of typeMap.entries()) {
          let show: boolean
          if (isolatedElement != null) {
            if (isolatedModelId != null && modelId !== isolatedModelId) {
              // Isolation is scoped: other models render normally under category filters
              const canon = canonicalType(rawType)
              show = isolated ? (canon === isolated) : !hidden.has(canon)
            } else {
              show = !!isoSet?.has(localId)
            }
          } else {
            const canon   = canonicalType(rawType)
            const catShow = isolated ? (canon === isolated || !!isolatedParts?.get(modelId)?.has(localId)) : !hidden.has(canon)
            show          = catShow && !(hiddenElements?.has(`${modelId}:${localId}`))
          }
          if (show) toShow.push(localId)
          else      toHide.push(localId)
        }
        if (toHide.length) void model.setVisible(toHide, false)
        if (toShow.length) void model.setVisible(toShow, true)
      }
      void fragmentsManager.core.update()
      }
    },

    applyStyle(style) {
      if (modelObjects.size === 0) return
      // Apply style to every loaded model
      for (const model of modelObjects.values()) {
        if (style === 'xray') {
          void model.resetColor(undefined)
          void model.setOpacity(undefined, 0.2)
        } else if (style === 'blueprint') {
          void model.resetOpacity(undefined)
          void model.setColor(undefined, new THREE.Color(0xE6E9F2))
        } else {
          void model.resetOpacity(undefined)
          void model.resetColor(undefined)
        }
      }
      reassertSelection()
    },

    setFocus(paint) {
      spotQueue = spotQueue.catch(() => undefined).then(async () => {
        if (!paint) { await paintLook(null); return }
        await paintLook(fileIsBase ? null : { base: 'original', baseColor: '', baseOpacity: 1, focusTypes: [], focusColor: null })
        for (const [modelId, model] of modelObjects) {
          const groups = new Map<string, { ids: number[]; color: string; opacity: number }>(), answers = new Map<string, { color: string; opacity: number } | null>()
          for (const [id, type] of typeMapByModel.get(modelId) ?? []) {
            let a = answers.get(type)
            if (a === undefined) answers.set(type, a = paint(modelId, type))
            if (!a) continue
            const key = `${a.color}:${a.opacity}`, g = groups.get(key)
            if (g) g.ids.push(id); else groups.set(key, { ids: [id], ...a })
          }
          for (const g of groups.values()) await model.highlight(g.ids, lookMaterial(g.color, g.opacity))
        }
        await fragmentsManager.core.update(true)
      })
      return spotQueue
    },
    countClasses() {
      return new Map([...typeMapByModel].filter(([id]) => modelObjects.has(id)).map(([id, types]) => {
        const n = new Map<string, number>()
        for (const type of types.values()) n.set(type, (n.get(type) ?? 0) + 1)
        return [id, n]
      }))
    },
    setSpotlight(groups) {
      // One at a time: two quick steps must not mix their colours.
      spotQueue = spotQueue.catch(() => undefined).then(async () => {
        const want = groups && new Map([...modelObjects.keys()].map((id) => [id, new Map(groups.filter((g) => g.modelId === id).flatMap((g) => g.ids.map((x) => [x, g.color ?? SPOT_COLOR] as const)))]))
        const byColor = (ids: Iterable<readonly [number, string]>): Array<{ color: string; ids: number[] }> => {
          const m = new Map<string, number[]>()
          for (const [x, color] of ids) { const l = m.get(color); if (l) l.push(x); else m.set(color, [x]) }
          return [...m].map(([color, l]) => ({ color, ids: l }))
        }
        const was = spotlight
        if (!want || !was || overlayActive) {
          await paintLook(want && {
            base: 'ghost', baseColor: SPOT_REST, baseOpacity: SPOT_REST_OPACITY, focusTypes: [], focusColor: null, hideGrid: true,
            overrides: [...want].flatMap(([modelId, ids]) => byColor(ids).map((g) => ({ modelId, ...g, ...(g.color === SPOT_COLOR ? {} : { keyed: true }) }))),
          })
          spotlight = want
          return
        }
        for (const [id, model] of modelObjects) {
          const before = was.get(id) ?? new Map<number, string>(), after = want.get(id)
          if (!after) continue
          // A model that has come since: it still has its own colours.
          if (!was.has(id)) { await model.resetHighlight(undefined); await model.highlight([...(typeMapByModel.get(id)?.keys() ?? [])], SPOT_REST_MAT) }
          const off = [...before.keys()].filter((x) => !after.has(x)), on = byColor([...after].filter(([x, color]) => before.get(x) !== color))
          if (off.length) await model.highlight(off, SPOT_REST_MAT)
          for (const g of on) await model.highlight(g.ids, spotMat(g.color))
        }
        spotlight = want
        await fragmentsManager.core.update(true)
      })
      return spotQueue
    },

    setPresentationLook: paintLook,

    async framePhoto(shot) {
      const box = combinedModelsBox()
      if (box.isEmpty()) return
      const cam = world.camera.threePersp
      if (photoFovWas === null) photoFovWas = cam.fov
      cam.fov = PHOTO_FOV
      cam.updateProjectionMatrix()
      const r = container.getBoundingClientRect()
      const { position: p, target: t } = photoCameraPose(box, shot, r.width / Math.max(1, r.height))
      await world.camera.controls.setLookAt(p.x, p.y, p.z, t.x, t.y, t.z, false)
    },

    async setPhotoLook(on: boolean) {
      if (!on) {
        await photoLook.disable()
        if (photoFovWas !== null) { const cam = world.camera.threePersp; cam.fov = photoFovWas; cam.updateProjectionMatrix(); photoFovWas = null }
        return true
      }
      if (!photoLookAllowed()) return false
      await photoLook.enable()
      return true
    },

    async setPresentationSection(section) {
      const wr3 = world.renderer!.three
      wr3.clippingPlanes = sectionPrevPlanes ?? wr3.clippingPlanes
      sectionPrevPlanes = null
      presentationPlane = null
      if (!section) {
        // Hand the fill back to the section tool, if it has one up.
        presentationPoche = null
        syncPoche()
        hidePresentationGrid(false)
        void fragmentsManager.core.update(true)
        return
      }
      // A cut is a drawing: the ground grid only adds noise to it.
      hidePresentationGrid(true)

      const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(
        new THREE.Vector3(section.normal.x, section.normal.y, section.normal.z).normalize(),
        new THREE.Vector3(section.point.x, section.point.y, section.point.z),
      )
      sectionPrevPlanes = wr3.clippingPlanes
      wr3.clippingPlanes = [...wr3.clippingPlanes, plane]
      presentationPlane = plane

      // Poché for the cut (see patchPocheMaterial). Takes over from any section
      // tool fill while the capture is set up.
      presentationPoche = section.poche
      syncPoche()
      await fragmentsManager.core.update(true)
    },

    movePresentationSection(point) {
      const plane = presentationPlane
      if (!plane) return
      plane.setFromNormalAndCoplanarPoint(plane.normal, new THREE.Vector3(point.x, point.y, point.z))
    },

    async captureExplodedLayers(layers, gap, scale = 1) {
      const scene3 = world.scene.three
      const wr3 = world.renderer!.three
      const prevBg = scene3.background
      const prevFog = scene3.fog
      const prevClear = wr3.getClearAlpha()
      const prevGrid = grid.visible
      // Hide everything that isn't a model or a light (grid, OSM context,
      // markers) so each layer is the storey alone on transparency.
      const pivots = new Set<THREE.Object3D>(modelPivots.values())
      for (const m of modelObjects.values()) pivots.add(m.object)
      const hidden: THREE.Object3D[] = []
      for (const child of scene3.children) {
        if (pivots.has(child) || (child as THREE.Light).isLight || !child.visible) continue
        child.visible = false
        hidden.push(child)
      }
      scene3.background = null
      scene3.fog = null
      grid.visible = false
      wr3.setClearAlpha(0)

      const origY = new Map<string, number>()
      for (const [mid, m] of modelObjects) origY.set(mid, m.object.position.y)
      const allIds = (mid: string) => [...(typeMapByModel.get(mid)?.keys() ?? [])]
      const out: string[] = []
      try {
        for (let i = 0; i < layers.length; i++) {
          const wanted = new Map(layers[i].map((l) => [l.modelId, l.ids]))
          for (const [mid, m] of modelObjects) {
            if (modelHidden.has(mid)) continue
            const all = allIds(mid)
            if (all.length) await m.setVisible(all, false)
            const ids = wanted.get(mid)
            if (ids?.length) await m.setVisible(ids, true)
            m.object.position.y = (origY.get(mid) ?? 0) + i * gap
            m.object.updateMatrixWorld(true)
          }
          await fragmentsManager.core.update(true)
          await new Promise((r) => setTimeout(r, 250))
          try { world.camera.controls.update(0) } catch { /* no controls */ }
          out.push(withRenderScale(scale, () => {
            wr3.render(scene3, world.camera.three)
            return wr3.domElement.toDataURL('image/png')
          }))
        }
      } finally {
        for (const [mid, m] of modelObjects) {
          m.object.position.y = origY.get(mid) ?? 0
          m.object.updateMatrixWorld(true)
          if (modelHidden.has(mid)) continue
          const all = allIds(mid)
          if (all.length) await m.setVisible(all, true)
        }
        for (const o of hidden) o.visible = true
        scene3.background = prevBg
        scene3.fog = prevFog
        grid.visible = prevGrid
        wr3.setClearAlpha(prevClear)
        await fragmentsManager.core.update(true)
      }
      return out
    },


    setSelectCallback(cb) { selectCallback = cb },

    setContextMenuCallback(cb) { contextMenuCallback = cb },

    getGpuEstimateBytes() {
      const info      = wr.info
      // Point cloud buffers are the largest single allocation the app can make
      // and their size is known exactly — count them for real and take their
      // geometries out of the 128 KB-per-geometry guess so they aren't double-counted.
      const pc         = pointCloudInstance?.getStats() ?? { gpuBytes: 0, chunkCount: 0 }
      const geometries = Math.max(0, info.memory.geometries - pc.chunkCount)
      const geomBytes  = geometries * 1024 * 128
      const texBytes   = info.memory.textures * 1024 * 256
      return geomBytes + texBytes + pc.gpuBytes
    },

    // ─── Camera presets ───────────────────────────────────────────────────────

    getFramingItems(opts?: CameraPresetOptions) {
      const items: FramingItem[] = []
      for (const [mid, model] of modelObjects) {
        const box = pivotLocalBox(model)
        if (box.isEmpty()) continue
        const world = box.clone()
        const pivot = modelPivots.get(mid)
        if (pivot) {
          pivot.updateMatrixWorld(true)
          // Box3.applyMatrix4 transforms all 8 corners, so a rotated pivot
          // still yields a correct world AABB.
          world.applyMatrix4(pivot.matrixWorld)
        }
        items.push({
          id: mid,
          kind: 'model',
          groupId: (opts?.groupIdOf ?? framingGroupIdOf)[mid] ?? null,
          visible: !modelHidden.has(mid) && model.object.visible,
          box: { min: world.min.clone(), max: world.max.clone() },
        })
      }
      if (pointCloudInstance) {
        const ids = opts?.visibleCloudIds
        if (ids) {
          for (const id of ids) {
            const b = pointCloudInstance.getBounds(id)
            if (b) items.push({ id, kind: 'cloud', groupId: (opts?.groupIdOf ?? framingGroupIdOf)[id] ?? null, visible: true, box: { min: b.min, max: b.max } })
          }
        } else {
          const b = pointCloudInstance.getBounds()
          if (b) items.push({ id: 'clouds', kind: 'cloud', groupId: null, visible: true, box: { min: b.min, max: b.max } })
        }
      }
      return items
    },

    frameItems(ids: ReadonlyArray<string>, opts?: CameraPresetOptions) {
      const want = new Set(ids)
      const framing = resolveFraming({
        items: this.getFramingItems({ ...opts, visibleCloudIds: [...want] })
          .filter((i) => want.has(i.id))
          .map((i) => ({ ...i, visible: true })),
        activeModelId: null,
        scope: 'all',
      })
      if (!framing) return false
      const box = new THREE.Box3(
        new THREE.Vector3(framing.box.min.x, framing.box.min.y, framing.box.min.z),
        new THREE.Vector3(framing.box.max.x, framing.box.max.y, framing.box.max.z),
      )
      void world.camera.controls.fitToBox(box, true)
      return true
    },

    setFramingGroups(groupIdOf: Record<string, string>) {
      framingGroupIdOf = groupIdOf
    },

    setGizmo(opts: GizmoOptions | null) {
      if (!opts && !sceneGizmo) return
      sceneGizmo ??= createSceneGizmo({
        scene: world.scene.three,
        getCamera: () => world.camera.three,
        domElement: canvas,
        setOrbitEnabled: (enabled) => { world.camera.controls.enabled = enabled },
      })
      sceneGizmo.set(opts)
    },

    setGizmoPosition(p: Vec3Like) {
      sceneGizmo?.setPosition(p)
    },

    setCameraPreset(preset: CameraPreset, opts?: CameraPresetOptions) {
      const framing = resolveFraming({
        items: this.getFramingItems(opts),
        activeModelId: currentModelId,
        scope: opts?.scope ?? 'auto',
      })
      if (!framing) return null

      const cam = world.camera.three
      const fov = framingFov(cam instanceof THREE.PerspectiveCamera ? cam.fov : 45)
      const aspect = framingAspect(cam instanceof THREE.PerspectiveCamera
        ? cam.aspect
        : (world.renderer?.three.domElement.clientWidth || 16) / (world.renderer?.three.domElement.clientHeight || 9))
      const self = this
      lastFrame = () => { self.setCameraPreset(preset, opts) }
      framedFrom = null
      movedSinceFrame = false
      const tight = opts?.fill !== undefined || opts?.azimuthDeg !== undefined || opts?.elevationDeg !== undefined
      const { position, target } = tight
        ? fitPose(framing.box, {
          azimuthDeg: opts?.azimuthDeg ?? PRESET_VIEW[preset].azimuthDeg,
          elevationDeg: opts?.elevationDeg ?? PRESET_VIEW[preset].elevationDeg,
        }, fov, aspect, opts?.fill)
        : presetPose(framing.box, preset, fov, aspect)

      // Retune near/far/fog to the whole visible scene, not just the framed
      // part: narrowing the shot must not clip the other site out of existence.
      const all = resolveFraming({ items: this.getFramingItems(opts), activeModelId: currentModelId, scope: 'all' })
      if (all) {
        tuneSceneToBounds(new THREE.Box3(
          new THREE.Vector3(all.box.min.x, all.box.min.y, all.box.min.z),
          new THREE.Vector3(all.box.max.x, all.box.max.y, all.box.max.z),
        ))
      }

      const animate = opts?.animate !== false
      void world.camera.controls.setLookAt(
        position.x, position.y, position.z,
        target.x,   target.y,   target.z,
        animate,
      )
      if (!animate) {
        try { world.camera.controls.update(0) } catch { /* no controls yet */ }
        void fragmentsManager.core.update(true)
      }
      return framing
    },

    // ─── Model transform ──────────────────────────────────────────────────────

    setModelTransform(transform: ModelTransform, modelId?: string) {
      const tid   = modelId ?? currentModelId
      const pivot = (tid ? modelPivots.get(tid) : null) ?? currentPivot
      if (!pivot || !tid) return
      const DEG    = Math.PI / 180
      const stored = pivotTransforms.get(tid) ?? { position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0 }, scale: 1 }

      if (transform.position) {
        const p = transform.position
        pivot.position.set(p.x, p.y, p.z)
        stored.position = { ...p }
      }
      if (transform.rotation) {
        const r = transform.rotation
        pivot.rotation.set(r.x * DEG, r.y * DEG, r.z * DEG)
        stored.rotation = { ...r }
      }
      if (transform.scale !== undefined) {
        const s = transform.scale
        if (typeof s === 'number') pivot.scale.setScalar(s)
        else pivot.scale.set(s.x, s.y, s.z)
        stored.scale = s
      }

      pivotTransforms.set(tid, stored)
      void fragmentsManager.core.update()
      refreshSelectionBox()
      // Snap geometry is cached in WORLD space: a moved model would snap to
      // where it used to be.
      try { snapResolver?.clear() } catch { /* ok */ }
      storeyLevelsCache = null
      emitTransform(tid)
    },

    onModelTransformChange(cb) {
      transformListeners.add(cb)
      return () => { transformListeners.delete(cb) }
    },

    setSatelliteResolver(fn) { satelliteResolver = fn },

    resetModelTransform(modelId?: string) {
      const tid   = modelId ?? currentModelId
      const pivot = (tid ? modelPivots.get(tid) : null) ?? currentPivot
      if (!pivot || !tid) return
      pivot.position.set(0, 0, 0)
      pivot.rotation.set(0, 0, 0)
      pivot.scale.set(1, 1, 1)
      pivotTransforms.set(tid, { position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0 }, scale: 1 })
      void fragmentsManager.core.update()
      refreshSelectionBox()
      try { snapResolver?.clear() } catch { /* ok */ }
      storeyLevelsCache = null
      emitTransform(tid)
    },

    getModelBounds(modelId?: string) {
      const tid   = modelId ?? currentModelId
      const model = (tid ? modelObjects.get(tid) : null) ?? currentModel
      const pivot = (tid ? modelPivots.get(tid) : null) ?? currentPivot
      if (!model || !pivot) return null
      const box = pivotLocalBox(model)
      if (box.isEmpty()) return null

      pivot.updateMatrixWorld(true)
      const m  = pivot.matrixWorld
      const wx = new THREE.Box3()
      const corners: THREE.Vector3[] = [
        new THREE.Vector3(box.min.x, box.min.y, box.min.z),
        new THREE.Vector3(box.max.x, box.min.y, box.min.z),
        new THREE.Vector3(box.min.x, box.max.y, box.min.z),
        new THREE.Vector3(box.max.x, box.max.y, box.min.z),
        new THREE.Vector3(box.min.x, box.min.y, box.max.z),
        new THREE.Vector3(box.max.x, box.min.y, box.max.z),
        new THREE.Vector3(box.min.x, box.max.y, box.max.z),
        new THREE.Vector3(box.max.x, box.max.y, box.max.z),
      ]
      for (const v of corners) wx.expandByPoint(v.applyMatrix4(m))

      const center = new THREE.Vector3()
      const size   = new THREE.Vector3()
      wx.getCenter(center)
      wx.getSize(size)
      return {
        center: { x: center.x, y: center.y, z: center.z },
        size:   { x: size.x,   y: size.y,   z: size.z   },
        coordination: (tid ? modelCoordination.get(tid) : null) ?? null,
      }
    },

    getModelCoordination(modelId?: string) {
      const tid = modelId ?? currentModelId
      return (tid ? modelCoordination.get(tid) : null) ?? null
    },

    placeByMapConversion(modelId, conv) {
      const model = modelObjects.get(modelId)
      if (!model) return false
      // Only a model the loader left in its own coordinates: one drawn
      // shifted already has its grid in its vertices.
      const own = modelCoordination.get(modelId)
      if (!crsPlaced.has(modelId) && isShifted(own)) return false
      const next = conv ? crsPlacement(conv, sceneDatum) : null
      const prev = crsPlaced.get(modelId)
      if (prev && next && prev.yawRad === next.yawRad
        && prev.position.x === next.position.x && prev.position.y === next.position.y && prev.position.z === next.position.z) return true
      unplaceByConversion(modelId)
      if (!next) return false
      model.object.rotation.y += next.yawRad
      model.object.position.add(new THREE.Vector3(next.position.x, next.position.y, next.position.z))
      model.object.updateMatrixWorld(true)
      crsPlaced.set(modelId, next)
      // The translation part. Exact for an unrotated conversion; with a
      // rotation, real file coordinates are no longer a pure offset away.
      modelCoordination.set(modelId, { ...next.position })
      log.info(`"${modelId}" placed by its IfcMapConversion in the scene datum (${fmtShift(next.position)} m, ${(next.yawRad * 180 / Math.PI).toFixed(2)}°)`)
      return true
    },

    getFragmentsModel(modelId?: string) {
      const tid = modelId ?? currentModelId
      return (tid ? modelObjects.get(tid) : null) ?? currentModel ?? null
    },

    getModelFootprint(modelId?: string) {
      const tid   = modelId ?? currentModelId
      const model = (tid ? modelObjects.get(tid) : null) ?? currentModel
      const pivot = (tid ? modelPivots.get(tid) : null) ?? currentPivot
      if (!model || !pivot) return null
      const box = pivotLocalBox(model)
      if (box.isEmpty()) return null

      pivot.updateMatrixWorld(true)
      const m = pivot.matrixWorld
      // The four plan corners of the LOCAL box, transformed individually and
      // NOT re-boxed. Taken at the box's floor: a transform with any tilt in it
      // would otherwise report the roof's outline, and the footprint question
      // is always about where the model meets the ground.
      const corners = [
        new THREE.Vector3(box.min.x, box.min.y, box.min.z),
        new THREE.Vector3(box.max.x, box.min.y, box.min.z),
        new THREE.Vector3(box.max.x, box.min.y, box.max.z),
        new THREE.Vector3(box.min.x, box.min.y, box.max.z),
      ]
      return corners.map((v) => {
        v.applyMatrix4(m)
        return { x: v.x, z: v.z }
      })
    },

    getModelTransform(modelId?: string) {
      const tid    = modelId ?? currentModelId
      const stored = tid ? (pivotTransforms.get(tid) ?? null) : null
      return {
        position: stored ? { ...stored.position } : { x: 0, y: 0, z: 0 },
        rotation: stored ? { ...(stored.rotation as { x: number; y: number; z: number }) } : { x: 0, y: 0, z: 0 },
        scale:    stored ? stored.scale : 1,
      }
    },

    frameAllModels() {
      if (modelObjects.size === 0) return
      const combined = combinedModelsBox()
      if (!combined.isEmpty()) {
        tuneSceneToBounds(combined)
        frameFromTheUsualSide(combined)
      }
    },

    isolateModel(modelId: string) {
      for (const [mid, model] of modelObjects) {
        const visible = mid === modelId
        const allIds  = [...(typeMapByModel.get(mid) ?? new Map()).keys()]
        if (!visible) {
          modelHidden.add(mid)
          model.object.visible = false
          if (allIds.length) void model.setVisible(allIds, false)
        } else {
          modelHidden.delete(mid)
          model.object.visible = true
          if (allIds.length) void model.setVisible(allIds, true)
        }
      }
      void fragmentsManager.core.update()
    },

    showAllModels() {
      for (const [mid, model] of modelObjects) {
        modelHidden.delete(mid)
        model.object.visible = true
        const allIds = [...(typeMapByModel.get(mid) ?? new Map()).keys()]
        if (allIds.length) void model.setVisible(allIds, true)
      }
      void fragmentsManager.core.update()
    },

    setActiveModel(modelId: string) {
      const model = modelObjects.get(modelId)
      if (!model) {
        console.warn(`[Viewer] setActiveModel: "${modelId}" is not loaded`)
        return
      }
      currentModel   = model
      currentModelId = modelId
      expressIDToType = typeMapByModel.get(modelId) ?? new Map()
      currentPivot   = modelPivots.get(modelId) ?? null
    },

    getLoadedModelIds(): string[] {
      return [...modelObjects.keys()]
    },

    setSplitView(split) {
      holdEffects(false)
      splitView = split && (split.left.length || split.right.length) ? { left: [...split.left], right: [...split.right], insetLeft: split.insetLeft ?? 0 } : null
      // Postproduction renders through its own targets; the split draws straight to the canvas.
      if (postproductionReady) {
        const pp = world.renderer!.postproduction
        if (splitView) { splitPpWas = pp.enabled; if (pp.enabled) pp.enabled = false }
        else if (splitPpWas) { pp.enabled = true; splitPpWas = false }
      }
      if (world.renderer) world.renderer.needsUpdate = true
      try { void fragmentsManager.core.update(true) } catch { /* not ready */ }
    },

    setModelVisible(modelId: string, visible: boolean) {
      const model = modelObjects.get(modelId)
      if (!model) {
        console.warn(`[Viewer] setModelVisible: "${modelId}" is not loaded`)
        return
      }

      const typeMap = typeMapByModel.get(modelId) ?? new Map<number, string>()
      const allIds  = [...typeMap.keys()]

      if (!visible) {
        modelHidden.add(modelId)
        model.object.visible = false
        // Also hide via Fragments API so transparent meshes (IfcSpace, etc.) that
        // live in a separate render pass are also properly hidden.
        if (allIds.length) void model.setVisible(allIds, false)
      } else {
        modelHidden.delete(modelId)
        model.object.visible = true
        // Show all elements first; the caller (App.tsx) immediately re-calls
        // applyFilters to restore the correct per-element/category visibility.
        if (allIds.length) void model.setVisible(allIds, true)
      }
      void fragmentsManager.core.update()
    },

    setModelOpacity(opacity: number, modelId?: string) {
      const clamped = Math.max(0.02, Math.min(1, opacity))
      const targets = modelId
        ? [[modelId, modelObjects.get(modelId)] as const]
        : [...modelObjects.entries()]

      for (const [id, model] of targets) {
        if (!model) {
          console.warn(`[Viewer] setModelOpacity: "${id}" is not loaded`)
          continue
        }
        if (clamped >= 0.999) void model.resetOpacity(undefined)
        else void model.setOpacity(undefined, clamped)
      }
      void fragmentsManager.core.update()
    },

    async removeModel(modelId: string) {
      const model = modelObjects.get(modelId)
      if (!model) {
        console.warn(`[Viewer] removeModel: "${modelId}" is not loaded`)
        return
      }

      // Remove and dispose the per-model pivot group
      const pivot = modelPivots.get(modelId)
      if (pivot) {
        world.scene.three.remove(pivot)
        modelPivots.delete(modelId)
      }
      pivotTransforms.delete(modelId)

      // A dispose that throws (worker already gone, a tile half-deleted) must
      // not strand the model in the maps: it is out of the scene already, and
      // the callers go on to drop it from every store. Leaving it here made
      // the id look loaded forever, and every loop over the loaded models
      // (raycast, filters, framing) kept visiting a disposed one.
      try {
        await model.dispose()
      } catch (err) {
        log.error(`removeModel: dispose of "${modelId}" failed — dropping it anyway:`, err)
      }
      modelObjects.delete(modelId)
      modelBytes.delete(modelId)
      aggregates.forget(modelId)
      overlayQueue.delete(modelId)
      modelCoordination.delete(modelId)
      crsPlaced.delete(modelId)
      releaseDatumIfUnused()
      typeMapByModel.delete(modelId)
      modelHidden.delete(modelId)

      // Clear hover/select state that referenced this model
      selectionPaint.forget(modelId)
      if (selectionSet?.has(modelId)) selectionSet = new Map([...selectionSet].filter(([id]) => id !== modelId))
      if (hoveredModelId  === modelId) { hoveredLocalId  = null; hoveredModelId  = null }
      if (selectedModelId === modelId) { selectedLocalId = null; selectedModelId = null; removeSelectionBox() }

      // If the removed model was active, promote another
      if (currentModelId === modelId) {
        const nextId = modelObjects.keys().next().value ?? null
        currentModel    = nextId ? (modelObjects.get(nextId) ?? null) : null
        currentModelId  = nextId
        expressIDToType = nextId ? (typeMapByModel.get(nextId) ?? new Map()) : new Map()
        currentPivot    = nextId ? (modelPivots.get(nextId) ?? null) : null
      }

      overlay.forget(modelId)
      void fragmentsManager.core.update()
    },

    captureModelThumbnail(modelId: string, px = 96): string | null {
      const model = modelObjects.get(modelId)
      if (!model || modelHidden.has(modelId)) return null
      const box = new THREE.Box3().setFromObject(model.object)
      if (box.isEmpty()) return null
      const controls = world.camera.controls
      foldOrbitOffset()
      const pos = controls.getPosition(new THREE.Vector3())
      const tgt = controls.getTarget(new THREE.Vector3())
      const others: THREE.Object3D[] = []
      for (const [id, m] of modelObjects) if (id !== modelId && m.object.visible) { m.object.visible = false; others.push(m.object) }
      const restoreHandles = sectionSystem.hideForCapture()
      try {
        // A square tile: frame the whole model only when it is roughly cube-shaped.
        // Tall, slender models (towers) would shrink to a sliver, so frame their
        // crown instead — the part people recognise. Very flat ones get a higher view.
        const size = box.getSize(new THREE.Vector3())
        const foot = Math.max(size.x, size.z, 1e-3)
        const sub = box.clone()
        const tall = size.y > foot * 1.6
        if (tall) sub.min.y = Math.max(box.min.y, box.max.y - foot * 1.6)
        const c = sub.getCenter(new THREE.Vector3())
        // Tighter than the bounding sphere (which leaves the tile mostly empty).
        const r = Math.max(1e-3, sub.getSize(new THREE.Vector3()).length() / 2) * 0.82
        const cam = world.camera.three as THREE.PerspectiveCamera
        const fov = ((cam as THREE.PerspectiveCamera).isPerspectiveCamera ? cam.fov : 45) * Math.PI / 180
        const elev = tall ? 0.35 : size.y < foot * 0.25 ? 1.1 : 0.7
        const eye = new THREE.Vector3(1, elev, 1).normalize().multiplyScalar(r / Math.sin(fov / 2)).add(c)
        void controls.setLookAt(eye.x, eye.y, eye.z, c.x, c.y, c.z, false)
        controls.update(0)
        wr.render(world.scene.three, world.camera.three)
        const frame = wr.domElement
        const out = document.createElement('canvas')
        out.width = px; out.height = px
        const side = Math.min(frame.width, frame.height)
        out.getContext('2d')?.drawImage(frame, (frame.width - side) / 2, (frame.height - side) / 2, side, side, 0, 0, px, px)
        return out.toDataURL('image/webp', 0.8)
      } catch {
        return null
      } finally {
        others.forEach((o) => { o.visible = true })
        restoreHandles()
        void controls.setLookAt(pos.x, pos.y, pos.z, tgt.x, tgt.y, tgt.z, false)
        try { controls.update(0); wr.render(world.scene.three, world.camera.three) } catch { /* next frame */ }
      }
    },

    frameActiveModel() {
      if (!currentModel) return
      const box = currentPivot ? pivotLocalBox(currentModel) : currentModel.box
      if (box.isEmpty()) return
      // If the model has a pivot transform, compute the world-space box
      if (currentPivot) {
        currentPivot.updateMatrixWorld(true)
        const m  = currentPivot.matrixWorld
        const wx = new THREE.Box3()
        const corners: THREE.Vector3[] = [
          new THREE.Vector3(box.min.x, box.min.y, box.min.z),
          new THREE.Vector3(box.max.x, box.min.y, box.min.z),
          new THREE.Vector3(box.min.x, box.max.y, box.min.z),
          new THREE.Vector3(box.max.x, box.max.y, box.min.z),
          new THREE.Vector3(box.min.x, box.min.y, box.max.z),
          new THREE.Vector3(box.max.x, box.min.y, box.max.z),
          new THREE.Vector3(box.min.x, box.max.y, box.max.z),
          new THREE.Vector3(box.max.x, box.max.y, box.max.z),
        ]
        for (const v of corners) wx.expandByPoint(v.applyMatrix4(m))
        fitBoxWithMargin(wx)
      } else {
        fitBoxWithMargin(box)
      }
    },

    getModelObject(modelId: string): THREE.Object3D | null {
      return modelPivots.get(modelId) ?? null
    },

    setCameraViewpoint(
      position:  { x: number; y: number; z: number },
      direction: { x: number; y: number; z: number },
    ) {
      const { x: px, y: py, z: pz } = position
      const { x: dx, y: dy, z: dz } = direction
      void world.camera.controls.setLookAt(px, py, pz, px + dx, py + dy, pz + dz, true)
    },

    setLens(fovDeg: number | null): void {
      const cam = world.camera.threePersp
      if (uprightBaseFov === null) uprightBaseFov = cam.fov
      lensDeg = fovDeg === null ? null : Math.max(10, Math.min(120, fovDeg))
      if (lensDeg === null) { cam.fov = uprightBaseFov; fitUprightFrame() } else cam.fov = lensDeg
      // Next to a photo one is inside, where the lights of the scene do not reach: ceilings would be black.
      if (lensDeg !== null && !indoor) { indoor = new THREE.HemisphereLight(0xFFFFFF, 0xE4E0D8, 1.9); world.scene.three.add(indoor) }
      if (indoor) indoor.visible = lensDeg !== null
      cam.updateProjectionMatrix()
    },

    getCameraViewpoint(): CameraViewpoint | null {
      try {
        const { position: pos, target: tgt } = readPose()
        const dir = tgt.clone().sub(pos)
        if (dir.lengthSq() === 0) dir.set(0, 0, -1)
        dir.normalize()
        const cam = world.camera.three as THREE.PerspectiveCamera | THREE.OrthographicCamera
        const isPersp = (cam as THREE.PerspectiveCamera).isPerspectiveCamera === true
        const fovDeg  = isPersp ? (cam as THREE.PerspectiveCamera).fov : 45
        const aspect  = isPersp
          ? (cam as THREE.PerspectiveCamera).aspect
          : container.clientWidth / Math.max(1, container.clientHeight)
        // The top of the screen as drawn. Taken from the camera, not derived
        // from `dir`: looking straight down, only the camera knows which way
        // the plan is turned.
        cam.updateMatrixWorld()
        const up = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 1).normalize()
        return {
          position:  { x: pos.x, y: pos.y, z: pos.z },
          target:    { x: tgt.x, y: tgt.y, z: tgt.z },
          direction: { x: dir.x, y: dir.y, z: dir.z },
          up:        { x: up.x, y: up.y, z: up.z },
          fovDeg,
          aspect,
          ...(isPersp ? {} : {
            orthoWorldHeight: ((cam as THREE.OrthographicCamera).top - (cam as THREE.OrthographicCamera).bottom)
              / Math.max(1e-9, (cam as THREE.OrthographicCamera).zoom),
          }),
        }
      } catch {
        return null
      }
    },

    setPaused(p: boolean) {
      paused = p
      // A shot session owns the loop while it runs; it restores what it found.
      if (!shotSession && world.renderer) world.renderer.enabled = !p
      if (!p) fragmentUpdates.request()
    },

    setTurntable(enabled: boolean, degPerSec = 6) {
      if (!enabled || !(degPerSec > 0) || reducedMotion()) {
        stopTurntable()
        return { active: false, speed: 0 }
      }
      turntableSpeed = Math.min(90, degPerSec)
      turntableLast = 0
      if (!turntableRaf) turntableRaf = requestAnimationFrame(turntableTick)
      return { active: true, speed: turntableSpeed }
    },

    setWheelMode(mode: 'always' | 'ctrl', hint?: string) {
      wheelMode = mode
      if (hint) wheelHintText = hint
    },

    setCameraLookAt(position: Vec3Like, target: Vec3Like, animate = true) {
      void world.camera.controls.setLookAt(
        position.x, position.y, position.z,
        target.x, target.y, target.z,
        animate,
      )
      if (!animate) {
        // Land the jump now and re-cull fragments for the new view; otherwise
        // the camera only moves on the next frame and a snapshot taken before it
        // renders with tiles streamed for the old viewpoint (half a building).
        try { world.camera.controls.update(0) } catch { /* no controls yet */ }
        void fragmentsManager.core.update(true)
      }
    },

    async getElementsBox(ids: number[], modelId?: string) {
      const model = (modelId ? modelObjects.get(modelId) : null) ?? currentModel
      if (!model || ids.length === 0) return null
      try {
        const r = await renderIds(model, ids)
        if (r.length === 0) return null
        const box = await model.getMergedBox(r)
        if (box.isEmpty()) return null
        return {
          min: { x: box.min.x, y: box.min.y, z: box.min.z },
          max: { x: box.max.x, y: box.max.y, z: box.max.z },
        }
      } catch {
        return null
      }
    },

    async restoreDefaultColors(modelId, ids) {
      const model = modelObjects.get(modelId)
      if (!model || ids.length === 0) return
      await model.resetColor(ids)
      const typeMap = typeMapByModel.get(modelId)
      if (!typeMap) return
      const sub = new Map<number, string>()
      for (const id of ids) { const t = typeMap.get(id); if (t !== undefined) sub.set(id, t) }
      if (!fileColours) await paintPalette(model, sub)
      reassertSelection()
    },

    async applyModelPalette(palette, glazingOpacity = 0.5) {
      spotlight = null
      for (const [modelId, model] of modelObjects) {
        const typeMap = typeMapByModel.get(modelId)
        if (!typeMap) continue
        try {
          await model.resetHighlight()
          if (!palette) continue
          const buckets = new Map<keyof typeof palette, number[]>()
          for (const [id, raw] of typeMap) {
            const key = paletteBucket(canonicalType(raw))
            const list = buckets.get(key)
            if (list) list.push(id)
            else buckets.set(key, [id])
          }
          for (const [key, ids] of buckets) {
            const glass = key === 'glazing'
            await model.highlight(ids, {
              color: new THREE.Color(palette[key]),
              renderedFaces: FRAGS.RenderedFaces.TWO,
              opacity: glass ? glazingOpacity : 1,
              transparent: glass && glazingOpacity < 1,
              preserveOriginalMaterial: false,
            })
          }
        } catch (e) {
          console.warn('[Viewer] applyModelPalette:', e)
        }
      }
      twinSuppressed = !!palette
      scheduleTwin(true)
      if (!palette) reassertSelection()
      try { await fragmentsManager.core.update(true) } catch { /* next frame */ }
    },

    setLighting(light) {
      if (!light) {
        hemi.color.copy(defaultLighting.sky)
        hemi.groundColor.copy(defaultLighting.ground)
        hemi.intensity = defaultLighting.ambient
        dir.color.copy(defaultLighting.key)
        dir.intensity = defaultLighting.keyIntensity
        dir.position.copy(defaultLighting.keyPos)
        fill.color.copy(defaultLighting.fill)
        fill.intensity = defaultLighting.fillIntensity
        fill.position.copy(defaultLighting.fillPos)
        return
      }
      const az = (light.azimuth * Math.PI) / 180
      const el = (Math.max(2, Math.min(88, light.elevation)) * Math.PI) / 180
      const r = defaultLighting.keyPos.length()
      hemi.color.set(light.sky)
      hemi.groundColor.set(light.ground)
      hemi.intensity = light.ambient
      dir.color.set(light.key)
      dir.intensity = light.keyIntensity
      dir.position.set(Math.sin(az) * Math.cos(el) * r, Math.sin(el) * r, Math.cos(az) * Math.cos(el) * r)
      // The fill comes from the other side, lower, so the shadow side never goes flat black.
      fill.color.set(light.fill)
      fill.intensity = light.fillIntensity
      fill.position.set(-Math.sin(az) * r * 0.8, r * 0.3, -Math.cos(az) * r * 0.8)
    },

    setGridVisible(visible: boolean) {
      const was = grid.visible
      grid.visible = visible
      return was
    },

    projectToScreen(points) {
      const cam = world.camera.three
      const w = container.clientWidth
      const h = container.clientHeight
      const v = new THREE.Vector3()
      return points.map((p) => {
        v.set(p.x, p.y, p.z).project(cam)
        const visible = v.z > -1 && v.z < 1 && Math.abs(v.x) <= 1.05 && Math.abs(v.y) <= 1.05
        return { x: (v.x + 1) / 2 * w, y: (1 - v.y) / 2 * h, visible }
      })
    },

    setTwinPaint(plan) {
      twinWanted = plan ?? { paint: new Map(), hidden: new Map() }
      scheduleTwin()
      return twinQueue
    },

    async getIdsByGuids(guids: string[], modelId?: string) {
      const model = (modelId ? modelObjects.get(modelId) : null) ?? currentModel
      if (!model || guids.length === 0) return guids.map(() => null)
      try {
        return await model.getLocalIdsByGuids(guids)
      } catch {
        return guids.map(() => null)
      }
    },

    async getProjectTexts(modelId?: string) {
      const model = (modelId ? modelObjects.get(modelId) : null) ?? currentModel
      if (!model) return null
      try {
        const ids = Object.values(await model.getItemsOfCategories([/^IFCPROJECT$/])).flat()
        if (ids.length === 0) return null
        const [d] = await model.getItemsData([ids[0]], { attributesDefault: false, attributes: ['Name', 'LongName', 'Description', 'Phase'] })
        const r = d as Record<string, { value?: unknown } | undefined> | undefined
        const pick = (k: string): string | null => {
          const v = r?.[k]?.value
          return typeof v === 'string' || typeof v === 'number' ? String(v).trim() || null : null
        }
        return { name: pick('Name'), longName: pick('LongName'), description: pick('Description'), phase: pick('Phase') }
      } catch {
        return null
      }
    },

    async getProjectNames(modelId?: string) {
      const none = { project: null, building: null }
      const model = (modelId ? modelObjects.get(modelId) : null) ?? currentModel
      if (!model) return none
      try {
        const root = await model.getSpatialStructure() as SpatialItem
        const found: Record<string, number> = {}
        walkSpatial(root, (id, cls) => {
          if ((cls === 'IFCPROJECT' || cls === 'IFCBUILDING') && !(cls in found)) found[cls] = id
          return cls !== 'IFCBUILDINGSTOREY'
        })
        const wanted = [found.IFCPROJECT, found.IFCBUILDING].filter((id): id is number => id !== undefined)
        if (wanted.length === 0) return none
        const data = await model.getItemsData(wanted, { attributesDefault: false, attributes: ['Name', 'LongName'] })
        const nameOf = (id: number | undefined) => (id === undefined ? null : itemName(data[wanted.indexOf(id)]) || null)
        return { project: nameOf(found.IFCPROJECT), building: nameOf(found.IFCBUILDING) }
      } catch {
        return none
      }
    },

    async getStoreys(modelId?: string) {
      const model = (modelId ? modelObjects.get(modelId) : null) ?? currentModel
      if (!model) return []
      try {
        const root = await model.getSpatialStructure() as SpatialItem
        const storeys: Array<{ expressId: number; elementIds: number[] }> = []
        walkSpatial(root, (id, cls, node) => {
          if (cls !== 'IFCBUILDINGSTOREY') return true
          const ids = new Set<number>()
          // Everything below the storey that is not itself a spatial container.
          walkSpatial(node, (cid, ccls) => {
            if (cid !== id && !SPATIAL_CONTAINERS.has(ccls)) ids.add(cid)
            return true
          }, cls)
          storeys.push({ expressId: id, elementIds: [...ids] })
          return false
        })
        if (storeys.length === 0) return []
        const data = await model.getItemsData(storeys.map((s) => s.expressId), { attributesDefault: false, attributes: ['Name', 'LongName'] })
        return storeys.map((s, i) => ({ ...s, name: itemName(data[i]) || `#${s.expressId}` }))
      } catch (e) {
        console.warn('[Viewer] getStoreys failed:', e)
        return []
      }
    },

    setBackground(settings) {
      applyBackground(settings)
    },

    takeSnapshot(scale = 1, options: { annotations?: boolean } = {}): string {
      const annotations = options.annotations !== false
      // The WebGL drawing buffer is cleared after compositing
      // (preserveDrawingBuffer is off), so reading pixels outside the render
      // loop yields a black PNG. Force a synchronous render into the buffer
      // and read it back in the same task.
      // Apply any pending camera-controls state (an instant setLookAt only lands
      // on the next update) so the frame shows the camera that was asked for.
      try { world.camera.controls.update(0) } catch { /* no controls yet */ }
      // Hidden for this one render only; the next frame shows them again.
      const restoreHandles = sectionSystem.hideForCapture()
      const restoreMeasures = annotations ? null : measureSystem.hideForCapture()
      try {
        return withRenderScale(scale, () => {
          try {
            const pp = postproductionReady ? world.renderer?.postproduction : null
            if (pp?.enabled && pp.composer) {
              pp.composer.render()
            } else {
              wr.render(world.scene.three, world.camera.three)
            }
          } catch {
            try { wr.render(world.scene.three, world.camera.three) } catch { /* read whatever the buffer holds */ }
          }
          try {
            const frame = wr.domElement
            if (annotations) {
              // Copy the frame in the same task (the buffer is not preserved),
              // then paint the measurement labels over it.
              const out = document.createElement('canvas')
              out.width = frame.width
              out.height = frame.height
              const ctx = out.getContext('2d')
              if (ctx) {
                ctx.drawImage(frame, 0, 0)
                const s = frame.width / Math.max(1, frame.clientWidth || frame.width)
                const labels = measureSystem.paintLabels(ctx, out.width, out.height, s)
                const overlays = paintCaptureOverlays(ctx, out.width, out.height, s)
                if (labels || overlays) return out.toDataURL('image/png')
              }
            }
            return frame.toDataURL('image/png')
          } catch {
            return ''
          }
        })
      } finally {
        restoreHandles()
        restoreMeasures?.()
      }
    },

    acquireRecordingCanvas,

    addCapturePainter(paint) {
      capturePainters.add(paint)
      return () => { capturePainters.delete(paint) }
    },

    getCanvas(): HTMLCanvasElement | null {
      try {
        return wr.domElement
      } catch {
        return null
      }
    },

    // ─── Shot rendering (Clip Studio) ─────────────────────────────────────────

    async beginShotRender(width: number, height: number): Promise<void> {
      // A capture is the whole frame: no panel covers it, so no lens shift.
      shotLensShift = appliedShift
      shotShiftY = viewShiftY
      viewShiftY = 0
      if (shotLensShift || shotShiftY) applyLensShift(0)
      if (shotSession) return
      const controls = world.camera.controls
      const pos = new THREE.Vector3()
      const tgt = new THREE.Vector3()
      foldOrbitOffset()
      controls.getPosition(pos)
      controls.getTarget(tgt)
      settleRenderer()
      const size = wr.getSize(new THREE.Vector2())
      const wasOrtho = world.camera.projection.current !== 'Perspective'
      // Shots are perspective moves; an ortho view would ignore the fov.
      if (wasOrtho) await world.camera.projection.set('Perspective')
      const cam = world.camera.threePersp
      shotSession = {
        width: Math.max(2, Math.round(width)),
        height: Math.max(2, Math.round(height)),
        pixelRatio: wr.getPixelRatio(),
        size,
        aspect: cam.aspect,
        fov: cam.fov,
        position: pos,
        target: tgt,
        wasOrtho,
        rendererEnabled: world.renderer!.enabled,
      }
      // Stop the renderer's own loop from painting between our frames.
      world.renderer!.enabled = false
      // Section handles are interface, not content: never in a clip.
      shotHandlesRestore = sectionSystem.hideForCapture()
      wr.setPixelRatio(1)
      // updateStyle=false: only the drawing buffer changes size, not the CSS box,
      // so the layout and the renderer's ResizeObserver never notice.
      wr.setSize(shotSession.width, shotSession.height, false)
      cam.aspect = shotSession.width / shotSession.height
      cam.updateProjectionMatrix()
    },

    async renderShotFrame(pose): Promise<HTMLCanvasElement> {
      const s = shotSession
      if (!s) throw new Error('renderShotFrame called outside beginShotRender/endShotRender')
      const cam = world.camera.threePersp
      // A window resize during a long render would reset the buffer — re-assert it.
      const now = wr.getSize(new THREE.Vector2())
      if (now.x !== s.width || now.y !== s.height) wr.setSize(s.width, s.height, false)
      if (cam.fov !== pose.fovDeg || cam.aspect !== s.width / s.height) {
        cam.fov = pose.fovDeg
        cam.aspect = s.width / s.height
        cam.updateProjectionMatrix()
      }
      const controls = world.camera.controls
      await controls.setLookAt(
        pose.position.x, pose.position.y, pose.position.z,
        pose.target.x, pose.target.y, pose.target.z,
        false,
      )
      controls.update(0)
      cam.updateMatrixWorld()
      // Fragments decides what to stream (and at what detail) from the camera.
      // Waiting for it is what makes an instant camera jump render complete
      // geometry instead of whatever the previous pose had loaded.
      // With no IFC (a reality-capture / splat-only clip) there is nothing to
      // stream, and the update never settles after the last model is removed.
      if (fragmentsManager.core.models.list.size > 0) {
        try { await fragmentsManager.core.update(true) } catch { /* render what is loaded */ }
      }
      const ex = shotExplode
      if (ex && ex.offsets.some((o) => o !== 0)) renderExploded(ex, cam)
      else wr.render(world.scene.three, cam)
      // Labels at the size they have on screen, relative to the frame height.
      return withShotLabels(wr.domElement, s.height / Math.max(1, s.size.y))
    },

    setShotExplode(explode) { shotExplode = explode },

    async endShotRender(): Promise<void> {
      if (shotLensShift || shotShiftY) {
        const shift = shotLensShift; shotLensShift = 0
        viewShiftY = shotShiftY; shotShiftY = 0
        setTimeout(() => applyLensShift(shift), 0)
      }
      const s = shotSession
      if (!s) return
      shotExplode = null
      shotSession = null
      shotHandlesRestore?.()
      shotHandlesRestore = null
      const cam = world.camera.threePersp
      wr.setPixelRatio(s.pixelRatio)
      wr.setSize(s.size.x, s.size.y, false)
      cam.fov = s.fov
      cam.aspect = s.aspect
      cam.updateProjectionMatrix()
      await world.camera.controls.setLookAt(
        s.position.x, s.position.y, s.position.z,
        s.target.x, s.target.y, s.target.z,
        false,
      )
      if (s.wasOrtho) await world.camera.projection.set('Orthographic')
      world.renderer!.enabled = s.rendererEnabled
      // Let the renderer re-derive everything from its container (CSS size,
      // postproduction targets) now that the buffer is back.
      try { world.renderer!.resize(undefined) } catch { /* next resize event fixes it */ }
      void fragmentsManager.core.update(true)
    },

    // ─── Postproduction ───────────────────────────────────────────────────────

    setRenderQuality(quality: 'standard' | 'quality') {
      // Touch devices also trade render density (see "Render density" above).
      effectsHeld = false
      if (coarsePointer) baseDensity = densityFor(quality)
      // Another cost per pixel: what was learnt about this GPU starts over.
      resolution = new ResolutionGovernor(baseDensity >= 1.5 ? 0.5 : 0.7)
      gesture = new GestureScale(resolution)
      settleRenderer()
      if (!postproductionReady) return
      try {
        const renderer = world.renderer
        if (!renderer) return
        const pp = renderer.postproduction
        pp.enabled = (quality === 'quality')
      } catch (err) {
        console.warn('[Viewer] setRenderQuality failed:', err)
      }
    },

    // ─── Measurements ─────────────────────────────────────────────────────────

    getMeasure() {
      return measureSystem
    },

    clearMeasurements() {
      measureSystem.setTool('none')
      measureSystem.clear()
    },

    // ─── Sections ─────────────────────────────────────────────────────────────

    getSections() {
      return sectionSystem
    },

    async getStoreyLevels(only) {
      const key = [...modelObjects.keys()].filter((id) => !modelHidden.has(id) && (!only || id === only)).join('|')
      if (storeyLevelsCache?.key === key) return storeyLevelsCache.levels
      const all: Level[] = []
      for (const [modelId, model] of modelObjects) {
        if (modelHidden.has(modelId) || (only && modelId !== only)) continue
        try {
          const ids = Object.values(await model.getItemsOfCategories([/BUILDINGSTOREY/])).flat()
          if (ids.length === 0) continue
          const data = await model.getItemsData(ids, {
            attributesDefault: true,
            relationsDefault: { attributes: false, relations: false },
          }) as Array<Record<string, { value?: unknown } | undefined>>
          const raw: RawStorey[] = []
          for (let i = 0; i < ids.length; i++) {
            const d = data[i] ?? {}
            const name = String(d.Name?.value ?? d.LongName?.value ?? `#${ids[i]}`)
            const e = Number(d.Elevation?.value)
            let contentMinY: number | null = null
            try {
              const children = await model.getItemsChildren([ids[i]])
              if (children.length) {
                const b = await model.getMergedBox(children)
                if (!b.isEmpty()) contentMinY = b.min.y
              }
            } catch { /* no spatial children: elevation alone */ }
            raw.push({ name, elevation: Number.isFinite(e) ? e : null, contentMinY })
          }
          // World box (model.box already carries the pivot): only the unit guess
          // for storeys with no contents reads it.
          const box = model.box
          all.push(...calibrateLevels(raw, box.min.y, box.max.y))
        } catch (err) {
          console.debug('[Viewer] storey levels unavailable:', err instanceof Error ? err.message : err)
        }
      }
      const levels = mergeLevels(all)
      storeyLevelsCache = { key, levels }
      return levels
    },

    getScenePicker() { return picker },

    splatHost() {
      if (!world.renderer) return null
      const r = world.renderer
      return { scene: world.scene.three, renderer: r.three, camera: () => world.camera.three, canvas: r.three.domElement, requestRender: () => { r.needsUpdate = true },
        getView: readPose,
        setView: (p, t, smooth) => {
          const c = world.camera.controls
          // smooth = an arrival (a capture or splat just landed): the same soft
          // glide as a scan, instant under reduced motion. Default stays a cut.
          if (smooth) glide(c, (tr) => c.setLookAt(p.x, p.y, p.z, t.x, t.y, t.z, tr))
          else void c.setLookAt(p.x, p.y, p.z, t.x, t.y, t.z, false)
          r.needsUpdate = true
        },
      }
    },

    drawingHost() {
      return { scene: world.scene.three, requestRender: () => { if (world.renderer) world.renderer.needsUpdate = true } }
    },

    async collectDrawingSoups(skip) {
      const out = new Map<string, Float32Array[]>()
      const { collectItemTriangles } = await import('./scene/item-triangles')
      const v = new THREE.Vector3()
      for (const [modelId, model] of modelObjects) {
        if (modelHidden.has(modelId)) continue
        const soups = await collectItemTriangles(model as unknown as import('./scene/item-triangles').ItemGeometrySource, {
          skip, bucket: (category) => category,
          onWarn: (m, e) => console.debug('[Viewer] drawing soups:', m, e),
        })
        model.object.updateWorldMatrix(true, false)
        const m = model.object.matrixWorld
        for (const [category, chunks] of soups) {
          for (const tri of chunks) {
            for (let i = 0; i < tri.length; i += 3) {
              v.set(tri[i], tri[i + 1], tri[i + 2]).applyMatrix4(m)
              tri[i] = v.x; tri[i + 1] = v.y; tri[i + 2] = v.z
            }
          }
          const list = out.get(category)
          if (list) list.push(...chunks); else out.set(category, chunks)
        }
      }
      return out
    },

    async cutFloorPlans(heights, o) {
      const { collectItemTriangles } = await import('./scene/item-triangles')
      const { sliceTriangles } = await import('./drawing/plan-cut')
      const cuts = heights.map(() => new Map<string, number[]>())
      const v = new THREE.Vector3()
      const models = [...modelObjects].filter(([id]) => !modelHidden.has(id))
      let breath = performance.now()
      for (let mi = 0; mi < models.length; mi++) {
        const model = models[mi][1]
        model.object.updateWorldMatrix(true, false)
        const m = model.object.matrixWorld
        await collectItemTriangles(model as unknown as import('./scene/item-triangles').ItemGeometrySource, {
          skip: o.skip, bucket: (category) => category, batch: 200, signal: o.signal,
          onWarn: (msg, e) => console.debug('[Viewer] floor plans:', msg, e),
          onPart: (category, tri) => {
            let lo = Infinity, hi = -Infinity
            for (let i = 0; i < tri.length; i += 3) {
              v.set(tri[i], tri[i + 1], tri[i + 2]).applyMatrix4(m)
              tri[i] = v.x; tri[i + 1] = v.y; tri[i + 2] = v.z
              if (v.y < lo) lo = v.y
              if (v.y > hi) hi = v.y
            }
            heights.forEach((y, k) => {
              if (y < lo || y > hi) return
              let seg = cuts[k].get(category)
              if (!seg) { seg = []; cuts[k].set(category, seg) }
              sliceTriangles(tri, { kind: 'plan', y }, seg)
            })
          },
          onBatch: async (done, total) => {
            o.onProgress?.((mi + done / Math.max(1, total)) / models.length)
            // The page keeps orbiting while the model is read.
            if (performance.now() - breath > 24) { await new Promise((r) => setTimeout(r, 0)); breath = performance.now() }
          },
        })
      }
      return cuts.map((c) => [...c].map(([category, seg]): [string, Float32Array] => [category, Float32Array.from(seg)]))
    },

    drawingSceneBounds() {
      const box = combinedModelsBox()
      return box.isEmpty() ? null : box
    },

    async drawingElementCenters(guids) {
      const out = new Map<string, { x: number; y: number }>()
      for (const model of modelObjects.values()) {
        const missing = guids.filter((g) => !out.has(g))
        if (!missing.length) break
        try {
          const ids = await model.getLocalIdsByGuids(missing)
          for (let i = 0; i < missing.length; i++) {
            const id = ids[i]
            if (typeof id !== 'number') continue
            const b = await model.getMergedBox([id])
            if (b.isEmpty()) continue
            const c = b.getCenter(new THREE.Vector3())
            out.set(missing[i], { x: c.x, y: -c.z })
          }
        } catch (e) { console.debug('[Viewer] element centres:', e) }
      }
      return out
    },

    drawingCamera() {
      try {
        const { position: pos, target: tgt } = readPose()
        return { x: pos.x, y: -pos.z, dx: tgt.x - pos.x, dy: -(tgt.z - pos.z) }
      } catch { return null }
    },

    cleanupSectionAndPlans() {
      // Every plane and the box go, and any face placement in progress.
      try { sectionSystem.cancelFacePlacement() } catch { /* ok */ }
      try { sectionSystem.clear() } catch { /* ok */ }
      // Close any open storey view
      try { views.close() } catch { /* ok */ }
      // Restore perspective orbit camera mode
      try {
        const cam = world.camera
        if (cam && 'set' in cam && typeof (cam as OBC.OrthoPerspectiveCamera).set === 'function') {
          ;(cam as OBC.OrthoPerspectiveCamera).set('Orbit')
        }
      } catch { /* ok */ }
    },

    // ─── Floor plan / storey views ─────────────────────────────────────────────

    async createStoreyViews() {
      try {
        // Dispose existing storey views to prevent duplicates on re-generate
        const existing = [...views.list.keys()]
        for (const id of existing) {
          try { views.list.get(id)?.dispose() } catch { /* ok */ }
        }
        const created = await views.createFromIfcStoreys()
        return created
          .filter((v) => v && typeof v.id === 'string')
          .map((v) => ({
            id:   v.id,
            // createFromIfcStoreys uses storey name as ID; sanitise for display
            name: v.id.trim() || `Storey ${v.id}`,
          }))
      } catch (err) {
        console.warn('[Viewer] createStoreyViews failed:', err)
        return []
      }
    },

    openStoreyView(id: string) {
      // A plan view is an orthographic camera looking straight down. Walking
      // inside one is a mode with no view of its own — you keep the floor plan
      // and lose the walls — so the storey wins and the walk ends.
      walkNav?.stop()
      if (!id || typeof id !== 'string') return
      try {
        // Close any already-open view
        try { views.close() } catch { /* ok */ }
        if (!views.list.has(id)) {
          console.warn('[Viewer] openStoreyView: unknown view id', id)
          return
        }
        views.open(id)
      } catch (err) {
        console.warn('[Viewer] openStoreyView failed:', err)
      }
    },

    closeStoreyView() {
      try { views.close() } catch (err) { console.debug('[Viewer] closeStoreyView:', err) }
      // Restore perspective orbit mode on OrthoPerspectiveCamera
      try {
        const cam = world.camera
        if (cam && 'set' in cam && typeof (cam as OBC.OrthoPerspectiveCamera).set === 'function') {
          ;(cam as OBC.OrthoPerspectiveCamera).set('Orbit')
        }
      } catch { /* ok */ }
    },

    getViews() {
      const result: { id: string; name: string }[] = []
      try {
        for (const [id] of views.list) {
          if (id && typeof id === 'string') {
            result.push({ id, name: id.trim() || id })
          }
        }
      } catch { /* ok */ }
      return result
    },

    refreshMapSatellites() { geoSystemInstance?.refreshSatellites() },

    getGeo() {
      // Dynamic import keeps three-tiles/geo code in its own chunk; nothing
      // GIS-related loads until the user opens map mode.
      const self = this
      geoLoadPromise ??= import('./geo/geo-system').then((m) => {
        geoSystemInstance = m.createGeoSystem({
          scene: world.scene.three,
          perspCamera: world.camera.threePersp,
          orthoCamera: world.camera.threeOrtho,
          getActiveCamera: () => world.camera.three,
          renderer: world.renderer!.three,
          getRestPixelRatio: () => baseDensity,
          getCameraPose: readPose,
          controls: world.camera.controls,
          onProjectionChanged: (cb) => {
            world.camera.projection.onChanged.add(cb)
            return () => { world.camera.projection.onChanged.remove(cb) }
          },
          getGridVisible: () => grid.visible,
          setGridVisible: (v) => { grid.visible = v },
          setSceneTuneLock: (locked) => { sceneTuneLocked = locked; if (locked) lastFrame = null; photoLook.syncGround() },
          setPointerSuppressed: (s) => { geoPointerSuppressed = s },
          keyLight: dir,
          // Read through the lazy instance rather than importing the solar
          // module: map mode must not drag the sun-study chunk in with it.
          isSolarActive: () => solarSystemInstance?.isActive() ?? false,
          onSkyDrawn: () => solarSystemInstance?.syncSky(),
          // Not `recording`: the replay buffer holds that one all the time, and
          // the person at the page would see names cut by every panel.
          isCapturing: () => shotSession !== null,
          getActiveModelId: () => currentModelId ?? null,
          isModelShown: (id) => !modelHidden.has(id),
          getActiveModelBounds: () => self.getModelBounds(),
          getActiveModelFootprint: () => self.getModelFootprint(),
          // Real plan footprints are projected from these (footprint/scene-adapter).
          getModelObjects: () => [...modelObjects.values()].map((m) => m.object),
          getModelFragments: () => [...modelObjects].map(([id, m]) => ({ id, model: m as unknown as import('./geo/footprint/scene-adapter').FragmentsGeometrySource, object: m.object })),
          getSectionCuts: () => { const s = sectionSystem.getSnapshot(); return { cuts: s.active > 0 ? sectionSystem.getActivePlanes() : [], cap: s.poche ? s.pocheColor : null } },
          wantsInteriorLight: () => fileColours,
          fillCuts: (ids) => { mapPoche = ids ? FLAT_CUT_FILL : null; syncPoche() },
          // One budget for the model and the map (geo/map-with-model).
          getModelLoads: () => [...modelObjects].map(([id, m]) => ({ id, ...tileLoad(m.object) })),
          getEngineBytes: () => budget.gpuBytes,
          getLastTileAt: () => tileAt,
          whenModelsStand: () => recovering,
          // EVERY model, not just the active one. A federated delivery is one
          // building in three files, and the active one is whichever finished
          // loading last — routinely the MEP set, whose plan is a plant room.
          // Map mode decides what mapped context to stand down from these, and
          // one discipline's footprint is not the building's.
          // Only the ones on screen: a file switched off replaces nothing.
          getModelVolumes: () => self.getLoadedModelIds().filter((id) => !modelHidden.has(id)).flatMap((id) => {
            const ring = self.getModelFootprint(id), b = self.getModelBounds(id)
            return ring && ring.length >= 3 && b ? [{ id, ring, low: b.center.y - b.size.y / 2, high: b.center.y + b.size.y / 2 }] : []
          }),
          getModelFootprints: () => self.getLoadedModelIds().filter((id) => !modelHidden.has(id))
            .map((id) => self.getModelFootprint(id))
            .filter((f): f is Array<{ x: number; z: number }> => f !== null && f.length >= 3),
          // The top of each of those models, same order and same filter: map
          // mode needs it to tell a station under a square from a building.
          getModelTops: () => self.getLoadedModelIds()
            .filter((id) => { if (modelHidden.has(id)) return false; const f = self.getModelFootprint(id); return f !== null && f.length >= 3 })
            .map((id) => { const b = self.getModelBounds(id); return b ? b.center.y + b.size.y / 2 : Number.NaN }),
          // Where the model's own y = 0 ended up: its pivot, plus whatever the
          // loader's coordination moved it by. Normally both are zero, and it
          // is the moment they are NOT that this has to be read rather than
          // assumed — a placement drag moves the pivot, and the map plane has
          // to follow the model rather than stay behind on the old ground.
          getModelOriginY: () => {
            const t = self.getModelTransform()
            const c = self.getModelCoordination()
            return t.position.y + (c?.y ?? 0)
          },
          getSatelliteModels: () => satelliteResolver?.() ?? null,
          // Applied as a DELTA on the pivot rather than an absolute position,
          // which makes it idempotent: getModelBounds reports WORLD bounds, so
          // once a model has been sent to its coordinates the next offset comes
          // out at zero. Re-running on every map move therefore converges
          // instead of walking the model across the city.
          setModelOffset: (modelId, offset) => {
            const pivot = modelPivots.get(modelId)
            if (!pivot) return
            self.setModelTransform({ position: {
              x: pivot.position.x + offset.x,
              y: pivot.position.y + offset.y,
              z: pivot.position.z + offset.z,
            } }, modelId)
          },
          // A satellite drawn in a frame rotated against the anchor's: turned
          // about a world point (its centre), which stays where it is.
          setModelYaw: (modelId, yawRad, about) => {
            const pivot = modelPivots.get(modelId)
            if (!pivot) return
            const p = pivotForYaw(pivot.position, pivot.rotation.y, yawRad, about)
            const DEG = 180 / Math.PI
            self.setModelTransform({
              position: { x: p.x, y: pivot.position.y, z: p.z },
              rotation: { x: pivot.rotation.x * DEG, y: yawRad * DEG, z: pivot.rotation.z * DEG },
            }, modelId)
          },
        })
        return geoSystemInstance
      })
      return geoLoadPromise
    },

    getSolarAnalysis() {
      const self = this
      solarAnalysisPromise ??= import('./solar-analysis/analysis-system').then((m) => {
        solarAnalysisInstance = m.createSolarAnalysis({
          renderer: world.renderer!.three,
          scene: world.scene.three,
          camera: () => world.camera.three,
          canvas: world.renderer!.three.domElement,
          getLoadedModelIds: () => self.getLoadedModelIds(),
          getFragmentsModel: (id) => (modelObjects.get(id) ?? null) as never,
          getModelObject: (id) => modelPivots.get(id) ?? null,
          getModelBounds: (id) => self.getModelBounds(id),
          setGridVisible: (v) => self.setGridVisible(v),
          setPaused: (p) => self.setPaused(p),
          getGeo: () => (geoSystemInstance?.isActive() ? geoSystemInstance : null),
          // Fragments streams tiles and simplifies far items for the USER's
          // camera; a shadow pass drawn from the sun must see every element at
          // full detail, or the result depends on where the user is looking.
          setFullGeometry: async (on) => {
            const mode = on ? FRAGS.LodMode.ALL_VISIBLE : FRAGS.LodMode.DEFAULT
            await Promise.all([...modelObjects.values()].map((m) => m.setLodMode(mode).catch(() => undefined)))
            // One update is not enough: the tiles the user's camera had culled
            // (a slab behind the façade) stream in over several. Wait until no
            // model is busy — measured: the first daylight map after a load
            // missed the slabs and saw sky through every floor.
            const deadline = performance.now() + 8000
            for (let k = 0; performance.now() < deadline; k++) {
              try { await fragmentsManager.core.update(true) } catch { break }
              await new Promise((r) => setTimeout(r, 50))
              if (k >= 2 && ![...modelObjects.values()].some((m) => (m as unknown as { isBusy?: boolean }).isBusy)) break
            }
          },
          hideItems: async (modelId, ids) => {
            const m = modelObjects.get(modelId)
            if (!m || !ids.length) return async () => undefined
            // Only what is visible now — and only that comes back.
            let shown: number[] = ids
            try { const vis = await m.getVisible(ids); shown = ids.filter((_, i) => vis[i]) } catch { /* assume all */ }
            if (shown.length) {
              try { await m.setVisible(shown, false) } catch { /* leave it */ }
              try { await fragmentsManager.core.update(true) } catch { /* next frame */ }
            }
            return async () => {
              if (!shown.length) return
              try { await m.setVisible(shown, true) } catch { /* leave it */ }
              try { await fragmentsManager.core.update(true) } catch { /* next frame */ }
            }
          },
        })
        return solarAnalysisInstance
      })
      return solarAnalysisPromise
    },

    getFlood() {
      const self = this
      floodPromise ??= import('../features/flood/system').then((m) => {
        floodInstance = m.createFloodSystem({
          renderer: world.renderer!.three,
          scene: world.scene.three,
          getLoadedModelIds: () => self.getLoadedModelIds(),
          getFragmentsModel: (id) => (modelObjects.get(id) ?? null) as never,
          getModelFootprint: (id) => self.getModelFootprint(id),
          getModelBounds: (id) => self.getModelBounds(id),
          getStoreyLevels: () => self.getStoreyLevels(),
          getGeo: () => (geoSystemInstance?.isActive() ? geoSystemInstance : null),
          requestRender: () => { if (world.renderer) world.renderer.needsUpdate = true },
          setGridVisible: (v) => self.setGridVisible(v),
          camera: () => world.camera.three,
          canvas: world.renderer!.three.domElement,
          setPointerSuppressed: (on) => { floodPointerSuppressed = on },
          getItemsOfClasses: async (id, classes) => {
            const model = modelObjects.get(id)
            if (!model) return []
            const res = await model.getItemsOfCategories(classes.map((c) => new RegExp(`^${c}$`, 'i')))
            return Object.entries(res).map(([k, ids]) => ({ ifcClass: k.replace(/[\^$]/g, '').toUpperCase(), ids }))
          },
          getBoxes: async (id, ids) => {
            const model = modelObjects.get(id)
            if (!model) return ids.map(() => null)
            const out: Array<{ min: Vec3Like; max: Vec3Like } | null> = []
            for (let i = 0; i < ids.length; i += 2000) {
              const boxes = await model.getBoxes(ids.slice(i, i + 2000))
              for (const b of boxes) out.push(b && !b.isEmpty() ? { min: { x: b.min.x, y: b.min.y, z: b.min.z }, max: { x: b.max.x, y: b.max.y, z: b.max.z } } : null)
            }
            return out
          },
          getElementsInfo: async (id, ids) => (await self.getElementsDetail(ids, id)).map((d) => ({
            expressId: d.expressId, name: d.data?.name ?? null, globalId: d.data?.globalId ?? null, storey: d.data?.storey ?? null,
          })),
          addCapturePainter: (paint) => self.addCapturePainter(paint),
          frameBox: (min, max) => {
            tuneSceneToBounds(new THREE.Box3(new THREE.Vector3(min.x, min.y, min.z), new THREE.Vector3(max.x, max.y, max.z)))
            const cam = world.camera.three as THREE.PerspectiveCamera
            // From the south-west, looking down: the whole simulated area and the depth of the water.
            const pose = fitPose({ min, max }, { azimuthDeg: 225, elevationDeg: 38 }, cam.fov ?? 45, cam.aspect ?? 16 / 9, 0.92)
            void world.camera.controls.setLookAt(pose.position.x, pose.position.y, pose.position.z, pose.target.x, pose.target.y, pose.target.z, true)
          },
        })
        return floodInstance
      })
      return floodPromise
    },

    getHazard() {
      const self = this
      hazardPromise ??= import('../features/hazard/system').then((m) => m.createHazardSystem({
        scene: world.scene.three,
        requestRender: () => { if (world.renderer) world.renderer.needsUpdate = true },
        getGeo: () => (geoSystemInstance?.isActive() ? geoSystemInstance : null),
        getFlood: () => self.getFlood(),
      }))
      return hazardPromise
    },

    getSolar() {
      const self = this
      solarLoadPromise ??= import('./solar/solar-system').then((m) => {
        solarSystemInstance = m.createSolarSystem({
          scene: world.scene.three,
          keyLight: dir,
          hemiLight: hemi,
          fillLight: fill,
          getActiveModelBounds: () => self.getModelBounds(),
          getLoadedModelIds: () => self.getLoadedModelIds(),
          getModelObject: (id) => self.getModelObject(id),
          onModelLoaded: (cb) => appBus.on('model:loaded', ({ modelId }) => cb(modelId)),
          groundAt: (x, z) => (geoSystemInstance?.isActive() ? geoSystemInstance.groundHeightAt(x, z) : null),
        })
        return solarSystemInstance
      })
      return solarLoadPromise
    },

    getMeshes() {
      // Dynamic import keeps GLTFLoader, OBJLoader and MTLLoader in their own
      // chunk: a user who never imports a model never downloads them.
      const self = this
      meshLoadPromise ??= import('./mesh/mesh-system').then((m) => {
        meshInstance = m.createMeshSystem({
          scene: world.scene.three,
          getActiveCamera: () => world.camera.three,
          renderer: world.renderer!.three,
          frameBox: (min, max) => {
            try {
              // Same reasoning as the point cloud fit: retune to the WHOLE scene
              // before framing, or an import that is far larger or far smaller
              // than the model clamps against limits tuned for the model alone.
              const box = new THREE.Box3(min, max)
              const scene = box.clone()
              const model = self.getModelBounds()
              if (model) {
                const half = new THREE.Vector3(model.size.x / 2, model.size.y / 2, model.size.z / 2)
                const centre = new THREE.Vector3(model.center.x, model.center.y, model.center.z)
                scene.expandByPoint(centre.clone().sub(half))
                scene.expandByPoint(centre.clone().add(half))
              }
              tuneSceneToBounds(scene)
              void world.camera.controls.fitToBox(box, true)
            } catch (e) {
              console.debug('[Viewer] mesh fit failed:', e instanceof Error ? e.message : e)
            }
          },
          // An imported mesh is ordinary geometry, so registering it makes it
          // both measurable and selectable by the same raycaster everything else
          // uses. Unlike a point cloud root this really is mesh-shaped, so no
          // custom raycast is needed — three handles it.
          registerRaycastTarget: (object) => {
            world.meshes.add(object as unknown as THREE.Mesh)
          },
          unregisterRaycastTarget: (object) => {
            world.meshes.delete(object as unknown as THREE.Mesh)
          },
        })
        return meshInstance
      })
      return meshLoadPromise
    },

    getVideos() {
      const self = this
      videoLoadPromise ??= import('./video/video-system').then((module) => {
        videoInstance = module.createVideoSystem({
          scene: world.scene.three,
          getActiveCamera: () => world.camera.three,
          getActiveModelBounds: () => self.getModelBounds(),
          frameBox: (min, max) => {
            try {
              const box = new THREE.Box3(min, max)
              const scene = box.clone()
              const model = self.getModelBounds()
              if (model) {
                const half = new THREE.Vector3(model.size.x / 2, model.size.y / 2, model.size.z / 2)
                const centre = new THREE.Vector3(model.center.x, model.center.y, model.center.z)
                scene.expandByPoint(centre.clone().sub(half))
                scene.expandByPoint(centre.clone().add(half))
              }
              tuneSceneToBounds(scene)
              void world.camera.controls.fitToBox(box, true)
            } catch (error) {
              console.debug('[Viewer] video fit failed:', error instanceof Error ? error.message : error)
            }
          },
          frameBoxFrom: (min, max, dir) => {
            try {
              tuneSceneToBounds(new THREE.Box3(min, max))
              const cam = world.camera.three as THREE.PerspectiveCamera
              // fitPose looks FROM azimuth/elevation: the opposite of `dir`, raised a little.
              const pose = fitPose(
                { min: { x: min.x, y: min.y, z: min.z }, max: { x: max.x, y: max.y, z: max.z } },
                { azimuthDeg: (Math.atan2(-dir.z, -dir.x) * 180) / Math.PI, elevationDeg: 18 },
                cam.fov ?? 45, cam.aspect ?? 16 / 9, 0.85,
              )
              void world.camera.controls.setLookAt(
                pose.position.x, pose.position.y, pose.position.z,
                pose.target.x, pose.target.y, pose.target.z, true,
              )
            } catch (error) {
              console.debug('[Viewer] video face-on fit failed:', error instanceof Error ? error.message : error)
            }
          },
          requestRender: () => { if (world.renderer) world.renderer.needsUpdate = true },
        })
        return videoInstance
      })
      return videoLoadPromise
    },

    peekPointClouds() {
      return pointCloudInstance
    },

    getVectorLayers() {
      const self = this
      vectorLoadPromise ??= import('./layers/vector-layer-system').then((m) => m.createVectorLayerSystem({
        scene: world.scene.three,
        getActiveCamera: () => world.camera.three,
        getCanvas: () => self.getCanvas(),
        moveTarget: (x, y, z) => {
          try { void world.camera.controls.moveTo(x, y, z, true) } catch (e) {
            console.debug('[Viewer] follow failed:', e instanceof Error ? e.message : e)
          }
        },
        frameBox: (min, max) => {
          try {
            const box = new THREE.Box3(min, max)
            tuneSceneToBounds(box.clone())
            // Routes and zones are read from above: keeping the current camera
            // direction (fitToBox) frames a 1 km route edge-on from eye level.
            // An oblique ~55° view from the south shows the layout AND heights.
            const c = box.getCenter(new THREE.Vector3())
            const size = box.getSize(new THREE.Vector3())
            const d = Math.max(size.x, size.z, size.y * 2) * 0.9
            void world.camera.controls.setLookAt(c.x, c.y + d * 0.82, c.z + d * 0.57, c.x, c.y, c.z, true)
          } catch (e) {
            console.debug('[Viewer] vector layer fit failed:', e instanceof Error ? e.message : e)
          }
        },
      })).then((v) => { vectorInstance = v; return v })
      return vectorLoadPromise
    },

    mapGroundAt(x, z) {
      return geoSystemInstance?.groundAtWorld(x, z) ?? null
    },

    mapLevelY(elevationM) {
      return geoSystemInstance?.reliefYOfElevation(elevationM) ?? null
    },

    mapAnchor() {
      return geoSystemInstance?.getAnchor() ?? null
    },

    getPointClouds() {
      // Dynamic import keeps the point cloud engine, its shader and its readers
      // in their own chunk: a user who never opens a scan never downloads them.
      const self = this
      pointCloudLoadPromise ??= import('./pointcloud/point-cloud-system').then((m) => {
        pointCloudInstance = m.createPointCloudSystem({
          scene: world.scene.three,
          getActiveCamera: () => world.camera.three,
          renderer: world.renderer!.three,
          getActiveModelBounds: () => self.getModelBounds(),
          frameBox: (min, max) => {
            try {
              const box = new THREE.Box3(min, max)
              // Retune to the WHOLE scene, then frame just the box. A scan is
              // the one thing that arrives after the camera was tuned, and it
              // can be two orders of magnitude bigger than the IFC model it
              // sits next to — without this the fit clamps against limits set
              // for the model (see tuneSceneToBounds).
              //
              // The union matters: tuning to the scan alone would pull the fog
              // in around a 1 m tabletop capture and swallow the building.
              const scene = box.clone()
              const model = self.getModelBounds()
              if (model) {
                const half = new THREE.Vector3(model.size.x / 2, model.size.y / 2, model.size.z / 2)
                const centre = new THREE.Vector3(model.center.x, model.center.y, model.center.z)
                scene.expandByPoint(centre.clone().sub(half))
                scene.expandByPoint(centre.clone().add(half))
              }
              tuneSceneToBounds(scene)
              glideToBoxOblique(world.camera.controls, box.getBoundingSphere(new THREE.Sphere()))
            } catch (e) {
              console.debug('[Viewer] point cloud fit failed:', e instanceof Error ? e.message : e)
            }
          },
          // `world.meshes` is what OBC's Casters hand to three, so putting a
          // cloud root in it is what lets the measurement tools reach a scan —
          // castRay runs this alongside its IFC fast-pick and keeps whichever is
          // nearer, which is the whole as-built-vs-as-designed measurement.
          //
          // The Set is typed Set<THREE.Mesh> and a cloud root is a Group. The
          // cast is safe and deliberate: three's raycasting is polymorphic and
          // only ever calls `.raycast()`, which the root provides. Nothing here
          // reads Mesh-specific members.
          registerRaycastTarget: (object) => {
            world.meshes.add(object as unknown as THREE.Mesh)
          },
          unregisterRaycastTarget: (object) => {
            world.meshes.delete(object as unknown as THREE.Mesh)
          },
        })
        return pointCloudInstance
      })
      return pointCloudLoadPromise
    },

    dispose() {
      void photoLook.dispose()
      unsubscribeSceneTheme()
      stopTurntable()
      uprightObserver?.disconnect()
      // Hand BCF back to "no datum" unless a newer viewer already took over.
      if (currentDatumProvider() === datumProvider) setSceneDatumProvider(() => null)
      try { sceneGizmo?.dispose() } catch { /* ok */ }
      sceneGizmo = null
      try { videoInstance?.dispose() } catch { /* ok */ }
      videoInstance = null
      videoLoadPromise = null
      try { meshInstance?.dispose() } catch { /* ok */ }
      meshInstance = null
      meshLoadPromise = null
      try { pointCloudInstance?.dispose() } catch { /* ok */ }
      pointCloudInstance = null
      pointCloudLoadPromise = null
      if (vectorLoadPromise) void vectorLoadPromise.then((v) => v.dispose()).catch(() => { /* ok */ })
      vectorLoadPromise = null
      vectorInstance = null
      try { solarSystemInstance?.dispose() } catch { /* ok */ }
      try { solarAnalysisInstance?.dispose() } catch { /* ok */ }
      if (hazardPromise) void hazardPromise.then((h) => h.clear()).catch(() => { /* ok */ })
      hazardPromise = null
      try { floodInstance?.dispose() } catch { /* ok */ }
      floodInstance = null
      floodPromise = null
      solarSystemInstance = null
      solarLoadPromise    = null
      try { geoSystemInstance?.dispose() } catch { /* ok */ }
      geoSystemInstance = null
      geoLoadPromise    = null
      canvas.removeEventListener('pointermove',  onPointerMove)
      canvas.removeEventListener('pointerdown',  onPointerDown)
      canvas.removeEventListener('pointerup',    onPointerUp)
      canvas.removeEventListener('pointercancel', onPointerCancel)
      touchGesture.dispose()
      canvas.removeEventListener('pointerleave', onPointerLeave)
      canvas.removeEventListener('dblclick',     onDoubleClick)
      canvas.removeEventListener('contextmenu',  onContextMenu)
      // Window-level, so nothing else here would have caught it: without this
      // every reload leaves another set of key listeners holding dead controls.
      unbindNavigation?.()
      walkNav?.dispose()
      stopEngineRefresh?.()
      for (const e of wakeEvents) document.removeEventListener(e, wakeRenderer, { capture: true })
      document.removeEventListener('visibilitychange', wakeRenderer)
      container.removeEventListener('pointermove', onPointerOver)
      world.camera.controls.removeEventListener('control', onCameraControl)
      world.camera.controls.removeEventListener('update', keepAboveGround)
      world.camera.controls.removeEventListener('rest', onCameraRest)
      fragmentUpdates.dispose()
      if (recording) {
        try { world.renderer!.onAfterUpdate.remove(paintRecordingFrame) } catch { /* ok */ }
        recording = null
      }
      try { measureSystem.dispose() } catch { /* ok */ }
      try { sectionSystem.dispose() } catch { /* ok */ }
      clearPoche()
      bgTexture?.dispose()
      bgTexture = null
      stillImage?.dispose()
      components.dispose()
      engineGuard?.dispose()
    },
  }
  selfApi = viewerApi
  if (import.meta.env.DEV) (globalThis as Record<string, unknown>).__ifcDev = { scene: world.scene.three, renderer: wr, engine: () => fragmentsManager.core, budget }
  if (import.meta.env.DEV) (globalThis as Record<string, unknown>).__ifcGovernor = () => ({ tiles: tileRanges?.stats(), wakes, drawn, selfPaced, density: wr.getPixelRatio(), base: baseDensity, scale: resolution.scale, moving: cameraMoving, needsUpdate: world.renderer?.needsUpdate, children: world.scene.three.children.map((c) => c.name || c.type) })
  governorReady = !GOVERNOR_OFF
  return viewerApi
}
