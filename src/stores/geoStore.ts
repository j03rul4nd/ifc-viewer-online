// ─── Geo store ────────────────────────────────────────────────────────────────
// Single source of truth for GIS / Map mode *intent and status*. The geo system
// (src/lib/geo/geo-system.ts) owns the Three.js resources; this store never
// holds Three objects (repo convention: serializable state only).
//
// Async safety — the EPOCH pattern (plan §6.3): every async chain captures
// `epoch` at start and checks it before committing. `disable()` and
// `resetForScene()` bump the epoch, instantly invalidating in-flight work.

import type { FlatHost, HostView } from '../lib/geo/host-building'
import type { BurialAssessment, SubsurfaceMode } from '../lib/geo/subsurface'
import type { UndergroundCounts } from '../lib/geo/underground-layer'
import { create } from 'zustand'
import { devtools } from 'zustand/middleware'
import { createLogger } from '../lib/logger'
import { clampTerrainLook, DEFAULT_TERRAIN_LOOK } from '../lib/geo/terrain-look'
import { DEFAULT_INTERIOR, type InteriorSetting } from '../lib/scene-doc/scene-interior'
import type { SceneRails } from '../lib/scene-doc/scene-rails'
import type { FeatureKind } from '../lib/geo/osm-features'
import type { FacilityKind } from '../lib/geo/context-suppression'
import type { HiddenByModel } from '../lib/geo/model-context'
import type { FeatureLayerVisibility } from '../lib/geo/geo-system'
import type { FrameVerdict, SceneReport } from '../lib/geo/scene-budget'
import { migrateFidelityProfile, type FidelityPlan, type FidelityProfileId } from '../lib/geo/scene-presets'
import type { LegendEntry } from '../lib/geo/provenance-overlay'
import type { BuildingDetail, ContextTone } from '../lib/geo/building-mesh'
import { clampLookTuning, DEFAULT_LOOK_TUNING, type LookTuning } from '../lib/geo/map-look'
import type { GeoPlacement, GeorefExtraction, MapMode, TerrainStatus, TerrainStyle, TerrainLook } from '../lib/geo/geo-types'
import { startingDetail } from '../lib/geo/starting-detail'
import { consumeMapCrashFlag, safeMapOverrides } from '../lib/geo/map-crash-guard'

const log = createLogger('GeoStore')

/** Empty per-layer counts — the shape `buildingsCounts` always has. */
const NO_FEATURE_COUNTS: Record<FeatureKind, number> = {
  building: 0, water: 0, green: 0, sand: 0, rock: 0,
  tree: 0, bridge: 0, road: 0, rail: 0, signal: 0, pier: 0, furniture: 0, barrier: 0,
}

/**
 * The transient half of the buildings state: everything a finished query filled
 * in. Cleared whenever the epoch is bumped, because an in-flight reply will be
 * dropped and 'loading' would otherwise be permanent. `buildingsEnabled` is NOT
 * in here — that is the user's persisted preference, not a result.
 */
const clearedBuildingsResult = {
  buildingsStatus:    'idle' as const,
  buildingsCounts:    NO_FEATURE_COUNTS,
  buildingsEstimated: 0,
  buildingsTruncated: false,
  buildingsOverture: 0,
  buildingsFallback: false,
}

/** The transient health of the built scene — cleared with the map. */
const clearedSceneHealth = {
  sceneReport:   null,
  perf:          null,
  autoDowngrade: null,
  hideMode:      false,
}

export type GeoPanelMode = 'basic' | 'advanced'

// ── localStorage keys (versioned) ──────────────────────────────────────────────

const LS_CONSENT = 'ifc-geo-consent:v1'
const LS_LAYER   = 'ifc-geo-layer:v1'
const LS_TERMS   = 'ifc-geo-terms:v1'
const LS_TERRAIN = 'ifc-geo-terrain:v1'
const LS_TERRAIN_STYLE = 'ifc-geo-terrain-style:v1'
const LS_TERRAIN_EXAGG = 'ifc-geo-terrain-exagg:v1'
const LS_TERRAIN_LOOK  = 'ifc-geo-terrain-look:v1'
const LS_BUILDINGS     = 'ifc-geo-buildings:v1'
const LS_LAYERS        = 'ifc-geo-osm-layers:v1'
const LS_DETAIL        = 'ifc-geo-detail:v1'
/** The level this device fell back to when it could not hold the one it opened with. */
const LS_DETAIL_AUTO   = 'ifc-geo-detail-auto:v1'
const LS_TONE          = 'ifc-geo-context-tone:v1'
const LS_LOOK          = 'ifc-geo-map-look:v1'
const LS_LOOK_TUNE     = 'ifc-geo-look-tuning:v1'
const LS_VEHICLES      = 'ifc-geo-vehicles:v1'
const LS_SUBSURFACE_MARKERS = 'ifc-geo-subsurface-markers:v1'
const LS_SUPPRESS      = 'ifc-geo-suppress-context:v1'
const LS_HIDDEN        = 'ifc-geo-hidden-features:v1'
const LS_PANEL_MODE    = 'ifc-geo-panel-mode:v1'
const LS_ADAPTIVE      = 'ifc-geo-adaptive-quality:v1'
const LS_AUTO_DETAIL   = 'ifc-geo-auto-detail:v1'
const LS_FIDELITY      = 'ifc-geo-fidelity:v1'

/**
 * How many hand-hidden features are remembered.
 *
 * A cap rather than none: this is localStorage, the ids come from clicks, and a
 * user working through a dense district could otherwise grow the entry without
 * bound. Oldest out first — the thing you struck out five sites ago is the one
 * you have stopped thinking about.
 */
const HIDDEN_LIMIT = 200

/**
 * Detail level, persisted.
 *
 * Reads every level the type has. The previous version tested for 'detailed'
 * and fell through to 'simple', so when a third level was added the store
 * silently demoted anyone who had chosen it back to the cheapest one on the
 * next reload — a preference that only appears to persist is worse than one
 * that plainly does not.
 */
function readContextDetail(): BuildingDetail {
  const raw = lsGet(LS_DETAIL)
  if (raw === 'simple' || raw === 'detailed' || raw === 'showcase') return raw
  return lsGet(LS_DETAIL_AUTO) === 'simple' ? 'simple' : startingDetail()
}

/** True while the level is the app's choice, not the user's. */
export function detailIsAutomatic(): boolean { return lsGet(LS_DETAIL) === null }

/**
 * How loud the surroundings are. Persisted separately from the detail level
 * because it IS separate: a showcase view with a discreet street behind the
 * model is a perfectly ordinary thing to want.
 */
function readLookTuning(): LookTuning {
  try {
    const raw = lsGet(LS_LOOK_TUNE)
    if (raw) return clampLookTuning(JSON.parse(raw) as Partial<LookTuning>)
  } catch { /* corrupt — defaults */ }
  return { ...DEFAULT_LOOK_TUNING }
}

function readContextTone(): ContextTone {
  return lsGet(LS_TONE) === 'neutral' ? 'neutral' : 'natural'
}

/** Per-layer visibility, persisted. Everything on by default. */
function readFeatureLayers(): FeatureLayerVisibility {
  const fallback: FeatureLayerVisibility = {
    building: true, water: true, green: true, sand: true, rock: true,
    tree: true, bridge: true, road: true, rail: true, pier: true,
    // Off by default: a junction full of masts is a choice, not a default.
    signal: false,
    // Mapped furniture and barriers are data like the rest, and small.
    furniture: true, barrier: true,
  }
  const raw = lsGet(LS_LAYERS)
  if (!raw) return fallback
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return fallback
    const o = parsed as Record<string, unknown>
    const out = { ...fallback }
    for (const k of Object.keys(fallback) as Array<keyof FeatureLayerVisibility>) {
      if (typeof o[k] === 'boolean') out[k] = o[k] as boolean
    }
    return out
  } catch { return fallback }
}

/**
 * Terrain style, persisted. `imagery` by default, deliberately.
 *
 * The layering the map is meant to read as, bottom to top: the OpenStreetMap
 * tile draped on the relief, then our own features over it with the material
 * of what they ARE — asphalt for a carriageway, grass for a park, sand for a
 * beach, water for water. Where we have no feature, the tile shows through and
 * the map is still a map.
 *
 * A terrain-only style like `ecosystem` breaks that: it paints the ground from
 * elevation and slope, so everywhere we have not modelled something turns into
 * generic moss instead of the street it actually is.
 */
function readTerrainStyle(): TerrainStyle {
  const raw = lsGet(LS_TERRAIN_STYLE)
  return raw === 'shaded' || raw === 'hypsometric' || raw === 'slope' || raw === 'ecosystem'
    ? raw : 'imagery'
}

/** Persisted advanced look; anything malformed falls back to the defaults. */
function readTerrainLook(): TerrainLook {
  const raw = lsGet(LS_TERRAIN_LOOK)
  if (!raw) return { ...DEFAULT_TERRAIN_LOOK }
  try {
    const parsed: unknown = JSON.parse(raw)
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return clampTerrainLook(parsed as Partial<TerrainLook>)
    }
  } catch { /* corrupt — fall through */ }
  return { ...DEFAULT_TERRAIN_LOOK }
}

function readTerrainExaggeration(): number {
  const v = parseFloat(lsGet(LS_TERRAIN_EXAGG) ?? '1')
  return Number.isFinite(v) ? Math.min(3, Math.max(1, v)) : 1
}

/** Forget the value older builds saved, and start on. */
function clearStoredSuppress(): true {
  try { localStorage.removeItem(LS_SUPPRESS) } catch { /* storage blocked */ }
  return true
}

function lsGet(key: string): string | null {
  try { return localStorage.getItem(key) } catch { return null }
}
function lsSet(key: string, value: string): void {
  try { localStorage.setItem(key, value) } catch (e) {
    log.warn(`localStorage write failed for ${key}:`, e)
  }
}
function lsDel(key: string): void {
  try { localStorage.removeItem(key) } catch { /* storage unavailable: nothing was kept */ }
}

function readTerms(): Record<string, boolean> {
  const raw = lsGet(LS_TERMS)
  if (!raw) return {}
  try {
    const parsed: unknown = JSON.parse(raw)
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      const out: Record<string, boolean> = {}
      for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
        if (typeof v === 'boolean') out[k] = v
      }
      return out
    }
  } catch { /* corrupt — fall through to defaults */ }
  return {}
}

/**
 * One mapped feature the user struck out by hand.
 *
 * The id alone would be enough to hide it, but not to OFFER IT BACK: a list
 * reading `w908035012` cannot be un-done by anyone. The name and kind are
 * carried so the panel can say "Hotel Vela — building" and mean it, and they
 * are what OSM said at the time rather than anything invented.
 */
export interface HiddenMapFeature {
  /** OSM id, as `OsmFeature.id`. */
  id: string
  kind: FeatureKind
  /** `name` as mapped, when there was one. Never invented. */
  name?: string
  /** What it is — 'Hotel', 'School'. */
  label?: string
}

/** Persisted hand-hidden features; anything malformed is dropped, not guessed. */
function readHiddenFeatures(): HiddenMapFeature[] {
  const raw = lsGet(LS_HIDDEN)
  if (!raw) return []
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    const out: HiddenMapFeature[] = []
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue
      const o = item as Record<string, unknown>
      if (typeof o.id !== 'string' || typeof o.kind !== 'string') continue
      out.push({
        id: o.id,
        kind: o.kind as FeatureKind,
        name:  typeof o.name  === 'string' ? o.name  : undefined,
        label: typeof o.label === 'string' ? o.label : undefined,
      })
    }
    return out.slice(-HIDDEN_LIMIT)
  } catch { return [] }
}

// ── Store types ─────────────────────────────────────────────────────────────────

interface GeoStore {
  mapMode: MapMode
  /** i18n key (geo namespace) describing the error state, e.g. 'errors.chunkLoad'. */
  mapErrorKey: string | null
  /** Cancellation token — see header comment. */
  epoch: number
  /** Active base layer provider id (persisted). */
  baseLayerId: string
  /** Per-provider terms acknowledgement (persisted). */
  termsAccepted: Record<string, boolean>
  /** Tile-network consent — shown once before the first tile request (persisted). */
  consentGiven: boolean
  terrainEnabled: boolean
  terrainStatus: TerrainStatus
  /** Terrain visualization style (persisted). */
  terrainStyle: TerrainStyle
  /** Vertical exaggeration ×k, 1–3 (persisted). */
  terrainExaggeration: number
  /**
   * How the map treats what is under it (subsurface.ts). Not persisted: it is
   * a property of the model being looked at, not a taste — a metro station
   * wants the cut, the next building wants the plain map.
   */
  subsurfaceMode: SubsurfaceMode
  /** The storey the cut view looks down on; null shows the whole model. Not persisted. */
  subsurfaceLevel: { name: string; y: number; nextY: number | null } | null
  /** What each model is, where the user said so (model-kind reads the rest). */
  modelKinds: Record<string, FacilityKind>
  /** How each model lies in the ground, as last measured on the map (model-ground). */
  modelDepths: Record<string, { topM: number; bottomM: number; mouths: ReadonlyArray<unknown> }>
  /** What the models took off the map, with the reason of each. */
  hiddenByModels: HiddenByModel[]
  /** Ids of those the user asked back. */
  keptFeatures: string[]
  /** The mapped building each flat stands in, as opened for it (host-building). */
  flatHosts: ReadonlyArray<FlatHost>
  /** Whether the storeys over a flat are drawn. */
  hostView: HostView
  /** Models painted by their kind of element, or as their files say. */
  modelColours: 'type' | 'file'
  /** How much of the active model is under the ground, once measured on the map. */
  burial: BurialAssessment | null
  /**
   * Mark what is under the ground ON the ground (persisted): a buried model's
   * outline and the OSM metro/tunnel traces. "From above"; x-ray/cut are
   * "from below". A taste, unlike the mode, so it is remembered.
   */
  subsurfaceMarkers: boolean
  /** What the underground OSM layer is drawing, at estimated depth. */
  undergroundCounts: UndergroundCounts | null
  /** Bumped each time the map plane moves against the models (geo-system setAlignmentCallback). */
  mapAlignment: number
  /** Advanced terrain look (sun, softness, occlusion, detail, contours). */
  terrainLook: TerrainLook
  /** Surrounding OSM buildings toggle (persisted). */
  buildingsEnabled: boolean
  /** Lifecycle of the building fetch, for honest UI states. */
  buildingsStatus: 'idle' | 'loading' | 'ready' | 'empty' | 'error'
  /** Features drawn per layer, and how many building heights were guessed. */
  buildingsCounts: Record<FeatureKind, number>
  buildingsEstimated: number
  /** Which OSM layers are shown. */
  featureLayers: FeatureLayerVisibility
  /** How much of a surrounding facade to model (persisted). */
  contextDetail: BuildingDetail
  contextTone: ContextTone
  /** Art direction id (lib/geo/map-look.ts MAP_LOOKS). */
  mapLook: string
  /** User fine-tuning on top of the look: multipliers, 1 = as designed. */
  lookTuning: LookTuning
  /** Decorative cars and trains (persisted). Invented placement — off by default. */
  vehicles: boolean
  /**
   * Whether the OSM context gives way where the model stands. NOT persisted:
   * every session starts with it on. Remembered, a comparison left switched
   * off in one session drew OSM's own Oriental Pearl round the IFC in every
   * later one, and nothing on screen said why.
   *
   * ON by default: a mapped building standing inside the surveyed one is never
   * what anyone wants to look at. Off is for checking the two against each
   * other, which is a real thing to want and the reason this is a switch.
   */
  suppressContext: boolean
  /**
   * Mapped features struck out BY HAND (persisted).
   *
   * The manual half of the same decision `suppressContext` automates. It stays
   * ON while suppression is off, because turning the automatic rule off to
   * compare the model against the map is not a request for the block you
   * deliberately struck out to come back.
   */
  hiddenFeatures: HiddenMapFeature[]
  /** Mapped buildings up to this far from the site, metres; null = all. Not kept: a city that starts half empty reads as broken. */
  buildingReachM: number | null
  /**
   * Features a scene or link hides (`?hide=`, a scene's view.hide) for this
   * page view only: drawn hidden alongside `hiddenFeatures`, never saved.
   */
  sceneHidden: string[]
  /** Tracks whose height the open scene gives; this page view only. */
  sceneRails: SceneRails[]
  /** The light inside models under the ground; this page view only. */
  interior: InteriorSetting
  /** Lamps there are to light: 0 hides the control. */
  interiorLamps: number
  /** True when the query hit its cap — the view is a partial picture. */
  buildingsTruncated: boolean
  /**
   * Footprints drawn from the shipped Overture extract.
   *
   * Held so attribution can follow USE rather than availability: a district
   * with none left after de-duplication credits nobody, because it is drawing
   * nobody's data.
   */
  buildingsOverture: number
  /** The surroundings were built from vector tiles because Overpass failed. */
  buildingsFallback: boolean
  georefByModel: Record<string, GeorefExtraction>
  /** EFFECTIVE placement driving the geoRoot transform. */
  placement: GeoPlacement | null
  /** Placement editor active. */
  editing: boolean
  /** Editor working copy; null unless editing. */
  draftPlacement: GeoPlacement | null
  /** Attribution strings of everything currently on screen (license obligation). */
  attributions: string[]
  /** Tile-failure degraded banner. */
  degraded: boolean
  panelOpen: boolean
  /**
   * Which face of the panel is showing (persisted). 'basic' is four presets
   * and the handful of switches that change the picture most; 'advanced' is
   * every control, grouped. Same state underneath — the mode is only a view.
   */
  panelMode: GeoPanelMode
  /**
   * Fidelity profile the user chose (persisted, T-359a); null = the device
   * default (Fast on low-memory phones, Balanced elsewhere).
   */
  fidelityProfile: FidelityProfileId | null
  /** What the profile admits at this site, with the budget (transient). */
  fidelityPlan: FidelityPlan | null
  /** What the last scene build produced (transient; geo-system reports it). */
  sceneReport: SceneReport | null
  /** The map's frame watch, once per second while on (transient). */
  perf: FrameVerdict | null
  /**
   * Step the detail level down on its own when the scene stays slow
   * (persisted, ON by default). The user can always put it back, and a level
   * they restored is never auto-lowered again in the same session.
   */
  adaptiveQuality: boolean
  /**
   * Detail by distance (persisted, ON by default): past the full-detail
   * district the city is drawn in cells that follow the camera. Off = the
   * district alone, everything at full detail.
   */
  autoDetail: boolean
  /** Set when adaptive quality stepped the detail down, so the panel can offer it back. */
  autoDowngrade: { from: BuildingDetail; to: BuildingDetail } | null
  /** Levels the user restored after an automatic step-down (session only). */
  autoDowngradeBlocked: BuildingDetail[]
  /** The triangle budget was lifted for this session. */
  budgetLifted: boolean
  /** Provenance map requested (session only, off by default — T-358). */
  provenanceOverlay: boolean
  /** What the provenance map drew, or null when off / unavailable (D-354). */
  provenanceLegend: LegendEntry[] | null
  /**
   * While true a click on the surroundings strikes that feature out instead of
   * inspecting it. A MODE rather than a button on the inspector card, because
   * "get this mass out of my view" is one decision, not three clicks. Never
   * persisted: leaving the app in a state where clicking the map deletes
   * things, across a reload, is a trap.
   */
  hideMode: boolean

  // ── Actions ───────────────────────────────────────────────────────────────────
  startEnable: () => number
  confirmEnabled: (epoch: number) => void
  fail: (epoch: number, errorKey: string) => void
  disable: () => void
  setBaseLayer: (id: string) => void
  acceptTerms: (id: string) => void
  /**
   * Give or withdraw the tile consent. `persist: false` grants it for this
   * page session only (an embedding host's decision must not become this
   * visitor's stored choice on the app's own origin).
   */
  setConsent: (v: boolean, persist?: boolean) => void
  setTerrainEnabled: (v: boolean) => void
  setTerrainStatus: (epoch: number, s: TerrainStatus) => void
  setTerrainStyle: (s: TerrainStyle) => void
  /** Patch-merge the advanced look (clamped + persisted). */
  setTerrainLook: (patch: Partial<TerrainLook>) => void
  /** Restore the shipped look (measured-only: no synthetic detail, no contours). */
  resetTerrainLook: () => void
  setBuildingsEnabled: (v: boolean) => void
  setBuildingsResult: (
    epoch: number,
    result: {
      status: 'idle' | 'loading' | 'ready' | 'empty' | 'error'
      counts?: Record<FeatureKind, number>
      estimated?: number
      truncated?: boolean
      overture?: number
      fallback?: boolean
    },
  ) => void
  /** Toggle one OSM layer (persisted). */
  setFeatureLayer: (kind: FeatureKind, visible: boolean) => void
  /** `persist: false` is for an automatic step-down: it must not outlive the session. */
  setContextDetail: (d: BuildingDetail, persist?: boolean) => void
  setContextTone: (t: ContextTone) => void
  setMapLook: (id: string) => void
  setLookTuning: (patch: Partial<LookTuning>) => void
  setVehicles: (v: boolean) => void
  setBuildingReach: (metres: number | null) => void
  setSuppressContext: (v: boolean) => void
  /** Strike out one mapped feature. Idempotent on id. */
  hideFeature: (f: HiddenMapFeature) => void
  setSceneHidden: (ids: string[]) => void
  setSceneRails: (rails: SceneRails[]) => void
  setInterior: (s: Partial<InteriorSetting>) => void
  setInteriorLamps: (n: number) => void
  /** Put one back. */
  showFeature: (id: string) => void
  /** Put every one of them back. */
  showAllFeatures: () => void
  setTerrainExaggeration: (k: number) => void
  /** Snow on a ski area's ground: null = as the place asks. Not kept: the next place asks again. */
  winterGround: boolean | null
  setWinterGround: (on: boolean | null) => void
  /** Pistes filled with the colour of their grade. */
  pisteOverlay: boolean
  setPisteOverlay: (on: boolean) => void
  setSubsurfaceMode: (mode: SubsurfaceMode) => void
  setSubsurfaceLevel: (l: { name: string; y: number; nextY: number | null } | null) => void
  setModelKind: (modelId: string, kind: FacilityKind | null) => void
  setModelDepths: (d: Record<string, { topM: number; bottomM: number; mouths: ReadonlyArray<unknown> }>) => void
  setHiddenByModels: (list: HiddenByModel[]) => void
  setFlatHosts: (list: ReadonlyArray<FlatHost>) => void
  setHostView: (v: HostView) => void
  setModelColours: (v: 'type' | 'file') => void
  /** Draw one of them all the same, or let it go again. */
  keepFeature: (id: string, keep: boolean) => void
  setBurial: (b: BurialAssessment | null) => void
  setSubsurfaceMarkers: (on: boolean) => void
  setUndergroundCounts: (c: UndergroundCounts | null) => void
  mapAligned: () => void
  setGeoref: (modelId: string, g: GeorefExtraction) => void
  removeGeoref: (modelId: string) => void
  setPlacement: (p: GeoPlacement | null) => void
  beginEditing: (fallback: GeoPlacement) => void
  updateDraft: (patch: Partial<GeoPlacement>) => void
  applyDraft: () => void
  cancelEditing: () => void
  setAttributions: (a: string[]) => void
  setDegraded: (v: boolean) => void
  setPanelOpen: (v: boolean) => void
  setPanelMode: (m: GeoPanelMode) => void
  setFidelityProfile: (id: FidelityProfileId) => void
  setFidelityPlan: (p: FidelityPlan | null) => void
  setSceneReport: (r: SceneReport | null) => void
  setPerf: (v: FrameVerdict | null) => void
  setAdaptiveQuality: (v: boolean) => void
  setAutoDetail: (v: boolean) => void
  setAutoDowngrade: (d: { from: BuildingDetail; to: BuildingDetail } | null) => void
  blockAutoDowngrade: (level: BuildingDetail) => void
  setBudgetLifted: (v: boolean) => void
  setProvenanceOverlay: (on: boolean, legend: LegendEntry[] | null) => void
  setHideMode: (v: boolean) => void
  /** Full reset on navigate-to-landing (parallels sceneStore.clearScene). */
  resetForScene: () => void
}

// ── Store ───────────────────────────────────────────────────────────────────────

/**
 * Safe map mode: the previous map enable in this tab never disarmed the crash
 * guard (iOS killed the page). Heavy layers start off for THIS session only —
 * localStorage is not rewritten, so the user's choices come back next time.
 */
const SAFE_MAP = consumeMapCrashFlag()
/** This session started in safe map mode (the previous map enable was killed). */
export const SAFE_MAP_SESSION = SAFE_MAP

export const useGeoStore = create<GeoStore>()(
  devtools(
    (set, get) => ({
      mapMode:        'off' as MapMode,
      mapErrorKey:    null,
      epoch:          0,
      baseLayerId:    lsGet(LS_LAYER) ?? 'vt-standard',
      termsAccepted:  readTerms(),
      consentGiven:   lsGet(LS_CONSENT) === '1',
      // Persisted like the buildings switch. Safe map mode (the page was
      // killed under the map last time, iPhone) starts with it off for the
      // session without rewriting the stored choice.
      terrainEnabled: !SAFE_MAP && lsGet(LS_TERRAIN) === '1',
      terrainStatus:  'idle' as TerrainStatus,
      terrainStyle:   readTerrainStyle(),
      terrainExaggeration: readTerrainExaggeration(),
      subsurfaceMode: 'surface' as SubsurfaceMode,
      subsurfaceLevel: null,
      modelKinds: {},
      modelDepths: {},
      hiddenByModels: [],
      keptFeatures: [],
      flatHosts: [],
      hostView: 'open',
      modelColours: 'type',
      burial: null,
      subsurfaceMarkers: lsGet(LS_SUBSURFACE_MARKERS) !== '0',
      undergroundCounts: null,
      mapAlignment: 0,
      terrainLook:    readTerrainLook(),
      buildingsEnabled:   !SAFE_MAP && lsGet(LS_BUILDINGS) === '1',
      buildingsStatus:    'idle' as const,
      buildingsCounts:    NO_FEATURE_COUNTS,
      buildingsEstimated: 0,
      featureLayers:      SAFE_MAP ? safeMapOverrides(readFeatureLayers()).featureLayers : readFeatureLayers(),
      contextDetail:      SAFE_MAP ? 'simple' : readContextDetail(),
      contextTone:        readContextTone(),
      mapLook:            lsGet(LS_LOOK) ?? 'daylight',
      lookTuning:         readLookTuning(),
      vehicles:           !SAFE_MAP && lsGet(LS_VEHICLES) === '1',
      suppressContext:    clearStoredSuppress(),
      hiddenFeatures:     readHiddenFeatures(),
      sceneHidden:        [],
      sceneRails:         [],
      interior:           DEFAULT_INTERIOR,
      interiorLamps:      0,
      buildingReachM:     null,
      buildingsTruncated: false,
      buildingsOverture: 0,
      buildingsFallback: false,
      georefByModel:  {},
      placement:      null,
      editing:        false,
      draftPlacement: null,
      attributions:   [],
      degraded:       false,
      panelOpen:      false,
      fidelityProfile: migrateFidelityProfile(lsGet(LS_FIDELITY)),
      fidelityPlan:   null,
      panelMode:      lsGet(LS_PANEL_MODE) === 'advanced' ? 'advanced' : 'basic',
      sceneReport:    null,
      winterGround:   null,
      pisteOverlay:   false,
      perf:           null,
      adaptiveQuality: lsGet(LS_ADAPTIVE) !== '0',
      autoDetail: lsGet(LS_AUTO_DETAIL) !== '0',
      autoDowngrade:  null,
      autoDowngradeBlocked: [],
      budgetLifted:   false,
      provenanceOverlay: false,
      provenanceLegend: null,
      hideMode:       false,

      startEnable: () => {
        const s = get()
        if (s.mapMode === 'on' || s.mapMode === 'starting') {
          if (import.meta.env.DEV) throw new Error(`[GeoStore] illegal transition: startEnable from '${s.mapMode}'`)
          log.warn(`startEnable ignored from '${s.mapMode}'`)
          return s.epoch
        }
        const epoch = s.epoch + 1
        set({ mapMode: 'starting', mapErrorKey: null, epoch }, false, 'startEnable')
        return epoch
      },

      confirmEnabled: (epoch) =>
        set(
          (s) => {
            if (epoch !== s.epoch || s.mapMode !== 'starting') return s // stale or cancelled
            return { ...s, mapMode: 'on' as MapMode, mapErrorKey: null }
          },
          false,
          'confirmEnabled',
        ),

      fail: (epoch, errorKey) =>
        set(
          (s) => {
            if (epoch !== s.epoch || s.mapMode === 'off') return s // stale
            return { ...s, mapMode: 'error' as MapMode, mapErrorKey: errorKey }
          },
          false,
          'fail',
        ),

      disable: () =>
        set(
          (s) => ({
            ...s,
            mapMode:        'off' as MapMode,
            mapErrorKey:    null,
            epoch:          s.epoch + 1,
            editing:        false,
            draftPlacement: null,
            terrainStatus:  'idle' as TerrainStatus,
            // geo-system.disable() puts the map back on the surface.
            subsurfaceMode: 'surface' as SubsurfaceMode,
            subsurfaceLevel: null,
            hiddenByModels: [],
            flatHosts: [],
            burial:         null,
            undergroundCounts: null,
            // Bumping the epoch invalidates an in-flight buildings query, and
            // its reply will be dropped by setBuildingsResult — so the status
            // has to be cleared HERE or it stays 'loading' forever and the
            // panel keeps claiming it is fetching something that no longer is.
            // (The enabled flag is a persisted preference and survives.)
            ...clearedBuildingsResult,
            attributions:   [],
            degraded:       false,
            ...clearedSceneHealth,
          }),
          false,
          'disable',
        ),

      setBaseLayer: (id) => {
        lsSet(LS_LAYER, id)
        set({ baseLayerId: id }, false, 'setBaseLayer')
      },

      acceptTerms: (id) => {
        const next = { ...get().termsAccepted, [id]: true }
        lsSet(LS_TERMS, JSON.stringify(next))
        set({ termsAccepted: next }, false, 'acceptTerms')
      },

      setConsent: (v, persist = true) => {
        // Withdrawing has to be as complete as giving: the stored '1' would
        // have granted it again on the next visit.
        if (v && persist) lsSet(LS_CONSENT, '1')
        else if (!v) lsDel(LS_CONSENT)
        set({ consentGiven: v }, false, 'setConsent')
      },

      setTerrainEnabled: (v) => {
        lsSet(LS_TERRAIN, v ? '1' : '0')
        set({ terrainEnabled: v }, false, 'setTerrainEnabled')
      },

      setTerrainStatus: (epoch, status) =>
        set(
          (s) => (epoch !== s.epoch ? s : { ...s, terrainStatus: status }),
          false,
          'setTerrainStatus',
        ),

      setTerrainStyle: (style) => {
        lsSet(LS_TERRAIN_STYLE, style)
        set({ terrainStyle: style }, false, 'setTerrainStyle')
      },

      setTerrainLook: (patch) =>
        set(
          (s) => {
            const next = clampTerrainLook({ ...s.terrainLook, ...patch })
            lsSet(LS_TERRAIN_LOOK, JSON.stringify(next))
            return { terrainLook: next }
          },
          false,
          'setTerrainLook',
        ),

      setBuildingsEnabled: (v) => {
        lsSet(LS_BUILDINGS, v ? '1' : '0')
        set(
          v
            ? { buildingsEnabled: true, buildingsStatus: 'loading' as const }
            : { buildingsEnabled: false, ...clearedBuildingsResult },
          false,
          'setBuildingsEnabled',
        )
      },

      // Epoch-guarded like every other async result (plan §6.3): a reply that
      // lands after the user disabled map mode must not resurrect state.
      setBuildingsResult: (epoch, result) =>
        set(
          (s) => (epoch !== s.epoch ? s : {
            ...s,
            buildingsStatus: result.status,
            buildingsCounts: result.counts ?? NO_FEATURE_COUNTS,
            buildingsEstimated: result.estimated ?? 0,
            buildingsTruncated: result.truncated ?? false,
            buildingsOverture: result.overture ?? 0,
            buildingsFallback: result.fallback ?? false,
          }),
          false,
          'setBuildingsResult',
        ),

      setWinterGround: (on) => set({ winterGround: on }, false, 'setWinterGround'),
      setPisteOverlay: (on) => set({ pisteOverlay: on }, false, 'setPisteOverlay'),

      setBuildingReach: (metres) => set({ buildingReachM: metres }, false, 'setBuildingReach'),

      setVehicles: (v) => {
        lsSet(LS_VEHICLES, v ? '1' : '0')
        set({ vehicles: v }, false, 'setVehicles')
      },

      setSuppressContext: (v) => {
        set({ suppressContext: v }, false, 'setSuppressContext')
      },

      setSceneRails: (sceneRails) => set({ sceneRails }, false, 'setSceneRails'),
      setInterior: (s) => set({ interior: { ...get().interior, ...s } }, false, 'setInterior'),
      setInteriorLamps: (interiorLamps) => set({ interiorLamps }, false, 'setInteriorLamps'),
      setSceneHidden: (ids) => set({ sceneHidden: [...new Set(ids)] }, false, 'setSceneHidden'),

      hideFeature: (f) => {
        const current = get().hiddenFeatures
        // Re-hiding something already hidden is a no-op rather than a duplicate
        // row: the click that does it is a click on a feature that is not on
        // screen, which only happens through the SDK or a stale pick.
        if (current.some((h) => h.id === f.id)) return
        const next = [...current, f].slice(-HIDDEN_LIMIT)
        lsSet(LS_HIDDEN, JSON.stringify(next))
        set({ hiddenFeatures: next }, false, 'hideFeature')
      },

      showFeature: (id) => {
        const next = get().hiddenFeatures.filter((h) => h.id !== id)
        if (next.length === get().hiddenFeatures.length) return
        lsSet(LS_HIDDEN, JSON.stringify(next))
        set({ hiddenFeatures: next }, false, 'showFeature')
      },

      showAllFeatures: () => {
        if (get().hiddenFeatures.length === 0) return
        lsSet(LS_HIDDEN, '[]')
        set({ hiddenFeatures: [] }, false, 'showAllFeatures')
      },

      setContextDetail: (d, persist = true) => {
        if (persist) lsSet(LS_DETAIL, d)
        else if (d === 'simple' && detailIsAutomatic()) lsSet(LS_DETAIL_AUTO, d)
        set({ contextDetail: d }, false, 'setContextDetail')
      },

      setLookTuning: (patch) => {
        const next = clampLookTuning({ ...get().lookTuning, ...patch })
        lsSet(LS_LOOK_TUNE, JSON.stringify(next))
        set({ lookTuning: next }, false, 'setLookTuning')
      },
      setMapLook: (id) => {
        lsSet(LS_LOOK, id)
        set({ mapLook: id }, false, 'setMapLook')
      },
      setContextTone: (t) => {
        lsSet(LS_TONE, t)
        set({ contextTone: t }, false, 'setContextTone')
      },

      setFeatureLayer: (kind, visible) =>
        set(
          (s) => {
            const featureLayers = { ...s.featureLayers, [kind]: visible }
            lsSet(LS_LAYERS, JSON.stringify(featureLayers))
            return { featureLayers }
          },
          false,
          'setFeatureLayer',
        ),

      resetTerrainLook: () => {
        lsSet(LS_TERRAIN_LOOK, JSON.stringify(DEFAULT_TERRAIN_LOOK))
        set({ terrainLook: { ...DEFAULT_TERRAIN_LOOK } }, false, 'resetTerrainLook')
      },

      setTerrainExaggeration: (k) => {
        const clamped = Number.isFinite(k) ? Math.min(3, Math.max(1, k)) : 1
        lsSet(LS_TERRAIN_EXAGG, String(clamped))
        set({ terrainExaggeration: clamped }, false, 'setTerrainExaggeration')
      },

      setSubsurfaceMode: (mode) => set({ subsurfaceMode: mode, ...(mode === 'cut' || mode === 'under' ? {} : { subsurfaceLevel: null }) }, false, 'setSubsurfaceMode'),
      setSubsurfaceLevel: (l) => set({ subsurfaceLevel: l }, false, 'setSubsurfaceLevel'),
      setModelKind: (modelId, kind) => set((s) => {
        const { [modelId]: _was, ...rest } = s.modelKinds
        return { modelKinds: kind ? { ...rest, [modelId]: kind } : rest }
      }, false, 'setModelKind'),
      setModelDepths: (d) => set({ modelDepths: d }, false, 'setModelDepths'),
      setHiddenByModels: (list) => set({ hiddenByModels: list }, false, 'setHiddenByModels'),
      setFlatHosts: (list) => set({ flatHosts: list }, false, 'setFlatHosts'),
      setModelColours: (v) => set({ modelColours: v }, false, 'setModelColours'),
      setHostView: (v) => set({ hostView: v }, false, 'setHostView'),
      keepFeature: (id, keep) => set((s) => ({
        keptFeatures: keep ? [...new Set([...s.keptFeatures, id])] : s.keptFeatures.filter((k) => k !== id),
      }), false, 'keepFeature'),
      setBurial: (b) => set({ burial: b }, false, 'setBurial'),
      setSubsurfaceMarkers: (on) => {
        lsSet(LS_SUBSURFACE_MARKERS, on ? '1' : '0')
        set({ subsurfaceMarkers: on }, false, 'setSubsurfaceMarkers')
      },
      setUndergroundCounts: (c) => set({ undergroundCounts: c }, false, 'setUndergroundCounts'),
      mapAligned: () => set((s) => ({ mapAlignment: s.mapAlignment + 1 }), false, 'mapAligned'),

      setGeoref: (modelId, g) =>
        set(
          (s) => ({ georefByModel: { ...s.georefByModel, [modelId]: g } }),
          false,
          'setGeoref',
        ),

      removeGeoref: (modelId) =>
        set(
          (s) => {
            if (!(modelId in s.georefByModel)) return s
            const next = { ...s.georefByModel }
            delete next[modelId]
            return { ...s, georefByModel: next }
          },
          false,
          'removeGeoref',
        ),

      setPlacement: (p) =>
        set({ placement: p }, false, 'setPlacement'),

      beginEditing: (fallback) =>
        set(
          (s) => ({ editing: true, draftPlacement: s.placement ?? fallback }),
          false,
          'beginEditing',
        ),

      updateDraft: (patch) =>
        set(
          (s) => {
            if (!s.editing || !s.draftPlacement) return s
            return { ...s, draftPlacement: { ...s.draftPlacement, ...patch } }
          },
          false,
          'updateDraft',
        ),

      applyDraft: () =>
        set(
          (s) => {
            if (!s.editing || !s.draftPlacement) return s
            return { ...s, placement: s.draftPlacement, editing: false, draftPlacement: null }
          },
          false,
          'applyDraft',
        ),

      cancelEditing: () =>
        set({ editing: false, draftPlacement: null }, false, 'cancelEditing'),

      setAttributions: (a) =>
        set(
          (s) => {
            // Avoid churn re-renders when the list is unchanged.
            if (a.length === s.attributions.length && a.every((v, i) => v === s.attributions[i])) return s
            return { ...s, attributions: a }
          },
          false,
          'setAttributions',
        ),

      setDegraded: (v) =>
        set({ degraded: v }, false, 'setDegraded'),

      setPanelOpen: (v) =>
        set({ panelOpen: v }, false, 'setPanelOpen'),

      setPanelMode: (m) => {
        lsSet(LS_PANEL_MODE, m)
        set({ panelMode: m }, false, 'setPanelMode')
      },

      setFidelityProfile: (id) => {
        lsSet(LS_FIDELITY, id)
        set({ fidelityProfile: id }, false, 'setFidelityProfile')
      },

      setFidelityPlan: (p) =>
        set({ fidelityPlan: p }, false, 'setFidelityPlan'),

      setSceneReport: (r) =>
        // The full city may arrive after the thin one was announced (city-source).
        set((s) => ({ sceneReport: r, buildingsFallback: s.buildingsFallback && r?.thinCity !== false }), false, 'setSceneReport'),

      setPerf: (v) =>
        set(
          (s) => {
            // Once a second while the map is on: re-render only on a change
            // the panel can show.
            if (v && s.perf && v.fps === s.perf.fps && v.slow === s.perf.slow) return s
            return { ...s, perf: v }
          },
          false,
          'setPerf',
        ),

      setAdaptiveQuality: (v) => {
        lsSet(LS_ADAPTIVE, v ? '1' : '0')
        set({ adaptiveQuality: v }, false, 'setAdaptiveQuality')
      },

      setAutoDetail: (v) => {
        lsSet(LS_AUTO_DETAIL, v ? '1' : '0')
        set({ autoDetail: v }, false, 'setAutoDetail')
      },

      setAutoDowngrade: (d) =>
        set({ autoDowngrade: d }, false, 'setAutoDowngrade'),

      blockAutoDowngrade: (level) =>
        set(
          (s) => (s.autoDowngradeBlocked.includes(level)
            ? s
            : { ...s, autoDowngradeBlocked: [...s.autoDowngradeBlocked, level] }),
          false,
          'blockAutoDowngrade',
        ),

      setBudgetLifted: (v) =>
        set({ budgetLifted: v }, false, 'setBudgetLifted'),

      setProvenanceOverlay: (on, legend) =>
        set({ provenanceOverlay: on, provenanceLegend: on ? legend : null }, false, 'setProvenanceOverlay'),

      setHideMode: (v) =>
        set({ hideMode: v }, false, 'setHideMode'),

      resetForScene: () =>
        set(
          (s) => ({
            ...s,
            mapMode:        'off' as MapMode,
            mapErrorKey:    null,
            epoch:          s.epoch + 1,
            terrainEnabled: false,
            terrainStatus:  'idle' as TerrainStatus,
            ...clearedBuildingsResult,
            georefByModel:  {},
            placement:      null,
            editing:        false,
            draftPlacement: null,
            attributions:   [],
            degraded:       false,
            panelOpen:      false,
            ...clearedSceneHealth,
          }),
          false,
          'resetForScene',
        ),
    }),
    { name: 'GeoStore', enabled: import.meta.env.DEV },
  ),
)

// ── Selectors ───────────────────────────────────────────────────────────────────

export const selectMapMode      = (s: GeoStore) => s.mapMode
export const selectPlacement    = (s: GeoStore) => s.placement
export const selectEditing      = (s: GeoStore) => s.editing
export const selectAttributions = (s: GeoStore) => s.attributions
export const selectBaseLayerId  = (s: GeoStore) => s.baseLayerId
export const selectGeoPanelOpen = (s: GeoStore) => s.panelOpen
