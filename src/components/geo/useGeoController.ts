// ─── useGeoController ─────────────────────────────────────────────────────────
// Every action the map panel can take, in one place, shared by both faces of
// the panel (Basic and Advanced) and by the SDK bridge.
//
// This is the logic that used to live inline in GeoPanel.tsx next to 900 lines
// of markup. It moved for two reasons: the two panel modes must drive EXACTLY
// the same code (a preset and the advanced switches cannot be allowed to reach
// the scene by different routes), and a section's markup should be readable
// without scrolling past the placement ladder.
//
// Division of labour, unchanged: geoStore holds product state, the viewer's
// GeoSystem holds GPU state, and this hook is the only thing that talks to
// both. Sections read the store and call these actions — nothing else.

import type { SubsurfaceMode } from '../../lib/geo/subsurface'
import { outOfSight, viewFor } from '../../lib/geo/tunnel-set'
import { orthoOffsetPx } from '../../lib/geo/ortho-metadata'
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSceneAnchorStore } from '../../stores/sceneAnchorStore'
import { useGeoStore } from '../../stores/geoStore'
import { useSceneStore } from '../../stores/sceneStore'
import { useValidationStore } from '../../stores/validationStore'
import { refuseWithoutIfc } from '../../lib/ifc-availability'
import { useEditorStore } from '../../stores/editorStore'
import { toast } from '../../stores/toastStore'
import { modelRegistry } from '../../lib/model-registry'
import { createLogger } from '../../lib/logger'
import { facilityKindFromTree, type FacilityKind } from '../../lib/geo/context-suppression'
import { modelKind } from '../../lib/geo/model-kind'
import { ensureGeorefExtracted } from '../../lib/geo/geo-extract-runner'
import { filedBounds } from './filed-bounds'
import { resolvePlacement, placementFromExtraction, savePlacement, clearPlacement, siteCoordinatesFor } from '../../lib/geo/placement'
import { registerCustomProj4, resolveCrs } from '../../lib/geo/crs'
import {
  DEFAULT_PROVIDER_ID, DEFAULT_VECTOR_PROVIDER_ID, isVectorProviderId, lastVectorProviderId,
  rememberVectorProvider, resolveProvider, saveCustomProvider, vectorProviderId,
} from '../../lib/geo/providers'
import { TERRARIUM_ATTRIBUTION } from '../../lib/geo/elevation'
import { demSourceFor } from '../../lib/geo/dem-sources'
import { inShanghaiGround, SHANGHAI_GROUND_ATTRIBUTION } from '../../lib/geo/shanghai-ground'
import { getExtraAttributions, onExtraAttributions } from '../../lib/geo/extra-attributions'
import { BUILDINGS_ATTRIBUTION, OVERTURE_ATTRIBUTION } from '../../lib/geo/buildings'
import { lowerDetail } from '../../lib/geo/scene-budget'
import { withSourceCredits } from './MapAttribution'
import { presetById, type FidelityProfileId, type ScenePresetId } from '../../lib/geo/scene-presets'
import type { FeatureKind } from '../../lib/geo/osm-features'
import type { BuildingDetail, ContextTone } from '../../lib/geo/building-mesh'
import { LIGHT_PRESETS, resolveLook } from '../../lib/geo/map-look'
import { siteSunFor } from '../../lib/geo/site-sun'
import {
  trackMapModeEnabled, trackMapModeDisabled, trackMapLayerChanged, trackMapDetailChanged,
  trackMapPlacementSaved, trackMapTerrainToggled, trackMapGeorefExtracted, trackMapError,
} from '../../lib/analytics'
import type { ViewerAPI } from '../../lib/viewer'
import { armForMapEnable, disarmMapCrashGuard } from '../../lib/geo/map-crash-guard'
import type { GeoSystemAPI } from '../../lib/geo/geo-system'
import type { GeoPlacement, GeorefExtraction, MapProvider, TerrainStyle, TerrainLook } from '../../lib/geo/geo-types'

const log = createLogger('GeoPanel')

/**
 * The sub-flow that owns the panel body, if any. One at a time, by type: the
 * old panel could have the CRS form, the manual form and a terms sheet all
 * "open" at once, and which one you saw depended on render order.
 */
export type GeoFlow =
  /** `decide`: someone is waiting for the answer (a shared link that asks for the map). */
  | { kind: 'consent'; decide?: (accepted: boolean) => void }
  | { kind: 'crs'; epsg: string }
  | { kind: 'manual' }
  | { kind: 'terms' }
  | { kind: 'custom'; url?: string }

/** The satellite providers, all behind the same terms sheet. */
export const SATELLITE_PROVIDERS = ['esri-imagery', 'eox-s2', 'gibs'] as const

export interface GeoController {
  getGeo: () => Promise<GeoSystemAPI> | null
  /** Run something against the geo system; never throws into React. */
  withGeo: (fn: (geo: GeoSystemAPI) => void | Promise<unknown>) => void
  flow: GeoFlow | null
  setFlow: (f: GeoFlow | null) => void

  // Lifecycle
  showOnMap: () => Promise<void>
  /** Enable at a resolved placement — the step after the georeference ladder. */
  enableWithPlacement: (placement: GeoPlacement, g: GeorefExtraction | null) => Promise<void>
  acceptConsent: () => void
  /** Close the consent sheet without consenting. */
  declineConsent: () => void
  /** Withdraw the tile consent: the map turns off and asks again before any further request. */
  revokeConsent: () => Promise<void>
  disable: () => Promise<void>
  applyCrs: (code: string, proj4: string) => Promise<boolean>
  applyManual: (lat: number, lon: number) => Promise<void>

  // Basemap
  selectBasemap: (id: string) => void
  acceptTerms: (id: string) => void
  saveCustomSource: (url: string, attribution: string, name?: string) => boolean
  applyProvider: (p: MapProvider) => void
  switchProviderAfterFailure: () => void

  // Terrain
  toggleTerrain: (enabled: boolean) => void
  setTerrainStyle: (style: TerrainStyle) => void
  setExaggeration: (k: number) => void
  /** Surface / x-ray / cut view of what is under the map (subsurface.ts). */
  setSubsurfaceMode: (mode: SubsurfaceMode) => void
  /** Cut view: look down on one storey (null = the whole model). */
  setSubsurfaceLevel: (l: { name: string; y: number; nextY: number | null } | null) => void
  /** Raise or lower the active model on the map; the placement becomes the user's. */
  raiseModel: (deltaM: number) => Promise<void>
  /** Put a placement back as it was before `raiseModel`. */
  restorePlacement: (p: GeoPlacement) => Promise<void>
  /** Show what is under the ground as marks on the ground ("from above"). */
  setSubsurfaceMarkers: (on: boolean) => void
  /** Measure how much of the active model is under the ground, into the store. */
  measureBurial: () => void
  setTerrainLook: (patch: Partial<TerrainLook>) => void
  resetTerrainLook: () => void

  // Surroundings
  toggleBuildings: (enabled: boolean) => Promise<void>
  setFeatureLayer: (kind: FeatureKind, visible: boolean) => void
  setFeatureLayers: (kinds: ReadonlyArray<FeatureKind>, visible: boolean) => void
  /** Provenance map on/off (T-358); the legend lands in the store. */
  setProvenanceOverlay: (on: boolean) => void
  setContextDetail: (level: BuildingDetail, opts?: { auto?: boolean }) => void
  setContextTone: (tone: ContextTone) => void
  /** One click art direction: sun, light colours, building finish, basemap. */
  applyMapLook: (id: string) => void
  tuneLook: (patch: { exposure?: number; glow?: number }) => void
  /** Animate from the current look to another (time-lapse), then commit it. */
  playLookTransition: (toId: string, durationMs?: number) => void
  setSuppressContext: (enabled: boolean) => void
  setVehicles: (enabled: boolean) => void
  /** Snow on a ski area's ground, and its pistes filled with colour. */
  setWinterGround: (on: boolean) => void
  setPisteOverlay: (on: boolean) => void
  applyPreset: (id: ScenePresetId) => void
  /**
   * Fidelity profile (T-359a): persisted, pushed into the scene, and the
   * surroundings / relief re-fetched under it - progressively, the cheap
   * layers first, never a page reload.
   */
  setFidelityProfile: (id: FidelityProfileId) => void

  // Scene health
  rebuildScene: () => void
  setBudgetLifted: (lifted: boolean) => void
  lowerQuality: () => void
  restoreQuality: () => void

  // Placement
  viewerApiRef: React.MutableRefObject<ViewerAPI | null>
  beginEditPlacement: () => void
  finishEditPlacement: (apply: boolean) => Promise<void>
  saveGeorefToIfc: () => void
  /** Refresh the attribution pill — the licence obligation follows what is drawn. */
  refreshAttributions: () => Promise<void>
  applyTerrain: (enabled: boolean) => Promise<void>
}

const GeoControllerContext = createContext<GeoController | null>(null)

export const GeoControllerProvider = GeoControllerContext.Provider

export function useGeoCtl(): GeoController {
  const ctl = useContext(GeoControllerContext)
  if (!ctl) throw new Error('useGeoCtl outside GeoControllerProvider')
  return ctl
}

/** What each loaded file is: as the user said, else as its own evidence says. */
export function modelKindsNow(): Record<string, FacilityKind> {
  const { spatialTrees } = useValidationStore.getState(), { modelKinds, modelDepths } = useGeoStore.getState()
  return Object.fromEntries(useSceneStore.getState().models.map((m) =>
    [m.id, modelKinds[m.id] ?? modelKind(spatialTrees[m.id], modelDepths[m.id], m.fileName).kind]))
}

export function useGeoController(viewerApiRef: React.MutableRefObject<ViewerAPI | null>): GeoController {
  const { t } = useTranslation('geo')
  const [flow, setFlow] = useState<GeoFlow | null>(null)
  const enabledAtRef = useRef(0)

  const getGeo = useCallback((): Promise<GeoSystemAPI> | null => {
    const viewer = viewerApiRef.current
    return viewer ? viewer.getGeo() : null
  }, [viewerApiRef])

  const withGeo = useCallback((fn: (geo: GeoSystemAPI) => void | Promise<unknown>): void => {
    const p = getGeo()
    if (!p) return
    // A failed map action is logged, never thrown into a click handler: an
    // unhandled rejection here used to surface as nothing at all, with the
    // control and the scene quietly disagreeing afterwards.
    void p.then(fn).catch((err: unknown) => {
      log.warn('map action failed:', err instanceof Error ? err.message : err)
    })
  }, [getGeo])

  // ── Attributions (provider + terrain + OSM) ──────────────────────────────────
  const orthoRetryTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => () => { if (orthoRetryTimer.current) clearTimeout(orthoRetryTimer.current) }, [])
  const refreshAttributions = useCallback(async (): Promise<void> => {
    const geo = await getGeo()
    if (!geo) return
    // Style or terrain may have changed what the profile can admit here.
    useGeoStore.getState().setFidelityPlan(geo.getFidelityPlan())
    const s = useGeoStore.getState()
    // The ortho draping the relief, with its flight date and resolution (T-357).
    // Asked first: getAttributions() then carries its fresh credit itself.
    const ortho = await geo.getOrthoProvenance().catch(() => null)
    const list = [...geo.getAttributions()]
    // The elevation source in use: the regional one where it covers the site.
    if (s.terrainEnabled && s.terrainStatus === 'ready') {
      // A mosaic patch (T-356) credits every source that contributed cells.
      const mosaic = geo.getTerrainProvenance?.()?.mosaic
      if (mosaic?.length) {
        for (const m of mosaic) if (m.attribution && !list.includes(m.attribution)) list.push(m.attribution)
      } else {
        list.push(s.placement ? demSourceFor(s.placement.lat, s.placement.lon).attribution : TERRARIUM_ATTRIBUTION)
      }
      // Shanghai's ground level is DeltaDTM's (CC BY): credited where it is used.
      if (s.placement && inShanghaiGround(s.placement.lat, s.placement.lon)) list.push(SHANGHAI_GROUND_ATTRIBUTION)
    }
    // ODbL requires attributing OSM whenever its data is shown, and building
    // footprints are OSM data even when the basemap is someone else's imagery.
    if (s.buildingsEnabled && s.buildingsStatus === 'ready') {
      list.push(BUILDINGS_ATTRIBUTION)
      // Credited only while its footprints are actually drawn. Attribution
      // follows use: a district whose extra buildings all de-duplicated away
      // is drawing nobody's data but OpenStreetMap's.
      if (s.buildingsOverture > 0) list.push(OVERTURE_ATTRIBUTION)
      // The city came from the basemap's vector tiles (Overpass was down).
      if (s.buildingsFallback) list.push('OpenFreeMap © OpenMapTiles')
    }
    // Layers drawn outside the geo system (ski land cover / winter imagery).
    for (const c of getExtraAttributions()) if (!list.includes(c)) list.push(c)
    // Then every dataset the scene's features actually came from (provenance).
    const sources = s.buildingsEnabled && s.buildingsStatus === 'ready' ? [...geo.getProvenanceSources()] : []
    if (ortho?.attribution && !list.includes(ortho.attribution)) sources.push(ortho)
    s.setAttributions(withSourceCredits(list, sources))
    // No flight date yet (service blocked or down): ask again after the
    // backoff ortho-metadata keeps (max 2 retries), not for the whole session.
    if (ortho && !ortho.sourceDate) {
      const wait = geo.getOrthoRetryMs?.()
      if (wait != null && !orthoRetryTimer.current) {
        orthoRetryTimer.current = setTimeout(() => {
          orthoRetryTimer.current = null
          void refreshAttributionsRef.current?.()
        }, wait + 50)
      }
    }
  }, [getGeo])
  const refreshAttributionsRef = useRef(refreshAttributions)
  refreshAttributionsRef.current = refreshAttributions
  useEffect(() => onExtraAttributions(() => { void refreshAttributionsRef.current?.() }), [])

  // ── Terrain ──────────────────────────────────────────────────────────────────
  const applyTerrain = useCallback(async (enabled: boolean): Promise<void> => {
    const s = useGeoStore.getState()
    const epoch = s.epoch
    s.setTerrainStatus(epoch, enabled ? 'loading' : 'idle')
    try {
      const geo = await getGeo()
      if (!geo) return
      // Sync persisted visual prefs into the geo system BEFORE the build so
      // the patch comes up already styled/exaggerated.
      geo.setTerrainStyle(s.terrainStyle)
      geo.setTerrainExaggeration(s.terrainExaggeration)
      geo.setTerrainLook(s.terrainLook)
      geo.setFidelityProfile(useGeoStore.getState().fidelityProfile)
      useGeoStore.getState().setFidelityPlan(geo.getFidelityPlan())
      await geo.setTerrain(enabled)
      useGeoStore.getState().setFidelityPlan(geo.getFidelityPlan())
      useGeoStore.getState().setTerrainStatus(epoch, enabled ? 'ready' : 'idle')
      void refreshAttributions()
      // The relief moves the ground under the model: measure the burial against it.
      useGeoStore.getState().setBurial(geo.assessSubsurface())
    } catch {
      useGeoStore.getState().setTerrainStatus(epoch, 'error')
      trackMapError({ stage: 'terrain' })
    }
  }, [getGeo, refreshAttributions])

  const toggleTerrain = useCallback((enabled: boolean): void => {
    useGeoStore.getState().setTerrainEnabled(enabled)
    trackMapTerrainToggled({ enabled })
    if (useGeoStore.getState().mapMode === 'on') void applyTerrain(enabled)
  }, [applyTerrain])

  const setTerrainStyle = useCallback((style: TerrainStyle): void => {
    useGeoStore.getState().setTerrainStyle(style)
    withGeo((geo) => geo.setTerrainStyle(style))
  }, [withGeo])

  const setExaggeration = useCallback((k: number): void => {
    useGeoStore.getState().setTerrainExaggeration(k)
    // The store clamps; the scene gets the clamped value.
    const clamped = useGeoStore.getState().terrainExaggeration
    withGeo((geo) => geo.setTerrainExaggeration(clamped))
  }, [withGeo])

  /** Nobody has chosen a view of the ground on this map yet; `ours`: the one shown was opened for a file nobody could see. */
  const groundView = useRef({ chosen: false, ours: false })
  const setSubsurfaceMode = useCallback((mode: SubsurfaceMode): void => {
    groundView.current = { chosen: true, ours: false }
    useGeoStore.getState().setSubsurfaceMode(mode)
    withGeo((geo) => geo.setSubsurfaceMode(mode))
  }, [withGeo])

  const setSubsurfaceLevel = useCallback((l: { name: string; y: number; nextY: number | null } | null): void => {
    useGeoStore.getState().setSubsurfaceLevel(l)
    withGeo((geo) => geo.setSubsurfaceMode(useGeoStore.getState().subsurfaceMode === 'under' ? 'under' : 'cut', l))
  }, [withGeo])

  const setSubsurfaceMarkers = useCallback((on: boolean): void => {
    useGeoStore.getState().setSubsurfaceMarkers(on)
    withGeo((geo) => geo.setSubsurfaceMarkers(on))
  }, [withGeo])

  const measureBurial = useCallback((): void => {
    withGeo((geo) => useGeoStore.getState().setBurial(geo.assessSubsurface()))
  }, [withGeo])

  const setTerrainLook = useCallback((patch: Partial<TerrainLook>): void => {
    useGeoStore.getState().setTerrainLook(patch)
    const look = useGeoStore.getState().terrainLook
    withGeo((geo) => geo.setTerrainLook(look))
  }, [withGeo])

  const resetTerrainLook = useCallback((): void => {
    useGeoStore.getState().resetTerrainLook()
    const look = useGeoStore.getState().terrainLook
    withGeo((geo) => geo.setTerrainLook(look))
  }, [withGeo])

  // ── Surroundings ─────────────────────────────────────────────────────────────

  /**
   * Toggle surrounding OSM buildings. The query can take seconds and can fail
   * (Overpass is a shared public service), so every outcome maps to a distinct
   * status the panel reports rather than a spinner that never resolves.
   */
  const toggleBuildings = useCallback(async (enabled: boolean): Promise<void> => {
    const epoch = useGeoStore.getState().epoch
    useGeoStore.getState().setBuildingsEnabled(enabled)
    if (useGeoStore.getState().mapMode !== 'on') {
      // Map off: this is an intent, applied when the map comes on. There is no
      // query in flight, so the status must not claim one.
      useGeoStore.getState().setBuildingsResult(epoch, { status: 'idle' })
      return
    }
    if (!enabled) {
      // Tell the scene too. Without this the switch reads "off" while the
      // buildings, trees and water are still standing in the viewport.
      withGeo((geo) => geo.setBuildings(false))
      void refreshAttributions()
      return
    }
    try {
      const geo = await getGeo()
      if (!geo) return
      // Push the STICKY preferences into the scene before the first build.
      //
      // The geo system is constructed fresh with hardcoded defaults ('simple',
      // no scenery), while these are persisted and are already rendering as
      // chosen in this panel. Nothing else carries them across, and the setters
      // early-return when the value "has not changed" — so a reload left the
      // detail control reading Showcase while the scene was built simple. That
      // is the failure users describe as "the button doesn't do anything", and
      // it is invisible in tests because the store and the UI agree perfectly.
      const prefs = useGeoStore.getState()
      geo.setContextDetail(prefs.contextDetail)
      geo.setContextTone(prefs.contextTone)
      geo.setLookTuning(prefs.lookTuning)
      geo.setMapLook(prefs.mapLook)
      geo.setVehicles(prefs.vehicles)
      geo.setWinterGround(prefs.winterGround)
      geo.setPisteOverlay(prefs.pisteOverlay ? 1 : 0)
      geo.setFeatureLayers(prefs.featureLayers)
      geo.setBudgetOverride(prefs.budgetLifted)
      geo.setFidelityProfile(prefs.fidelityProfile)
      useGeoStore.getState().setFidelityPlan(geo.getFidelityPlan())
      // Tell the scene WHAT the model is before the first build, so the OSM
      // context yields correctly on the first frame rather than flickering the
      // mapped building on and off again. Read the active model from the store,
      // NOT from a closure: a captured id goes stale the moment the user loads
      // a second model before turning the map on.
      const modelId = useSceneStore.getState().activeModelId
      geo.setContextSuppression({
        enabled: prefs.suppressContext,
        kind: facilityKindFromTree(
          modelId ? useValidationStore.getState().spatialTrees[modelId] : null,
        ),
        kinds: modelKindsNow(),
        keep: prefs.keptFeatures,
        hostView: prefs.hostView,
      })
      // The geo system starts with an empty set, while these were struck out in
      // a previous session and the panel already lists them as hidden.
      geo.setHiddenFeatures([...new Set([...prefs.hiddenFeatures.map((h) => h.id), ...useGeoStore.getState().sceneHidden])])
      const outcome = await geo.setBuildings(true)
      // 'off' is not a result, it is "this call was superseded" — map mode went
      // down under it, or a later toggle took over. Writing it as 'idle' with
      // zero counts is a claim about the neighbourhood, and a false one.
      if (outcome.status === 'off') return
      useGeoStore.getState().setBuildingsResult(epoch, {
        status: outcome.status,
        counts: outcome.status === 'ready' ? outcome.counts : undefined,
        estimated: outcome.status === 'ready' ? outcome.estimatedCount : 0,
        truncated: outcome.status === 'ready' ? outcome.truncated : false,
        overture: outcome.status === 'ready' ? outcome.overture : 0,
        fallback: outcome.status === 'ready' ? outcome.fallback === true : false,
      })
      if (outcome.status === 'error') trackMapError({ stage: 'buildings' })
      void refreshAttributions()
    } catch {
      useGeoStore.getState().setBuildingsResult(epoch, { status: 'error' })
      trackMapError({ stage: 'buildings' })
    }
  }, [getGeo, withGeo, refreshAttributions])

  /** One OSM layer — removed on the spot, or built alone from the cache. */
  const setFeatureLayer = useCallback((kind: FeatureKind, visible: boolean): void => {
    useGeoStore.getState().setFeatureLayer(kind, visible)
    const layers = useGeoStore.getState().featureLayers
    withGeo((geo) => geo.setFeatureLayers(layers))
  }, [withGeo])

  /** A group of layers in one go — one scene update, not one per layer. */
  const setFeatureLayers = useCallback((kinds: ReadonlyArray<FeatureKind>, visible: boolean): void => {
    const s = useGeoStore.getState()
    for (const k of kinds) s.setFeatureLayer(k, visible)
    const layers = useGeoStore.getState().featureLayers
    withGeo((geo) => geo.setFeatureLayers(layers))
  }, [withGeo])

  const setProvenanceOverlay = useCallback((on: boolean): void => {
    useGeoStore.getState().setProvenanceOverlay(on, null)
    withGeo((geo) => {
      const legend = geo.setProvenanceOverlay(on)
      if (useGeoStore.getState().provenanceOverlay === on) useGeoStore.getState().setProvenanceOverlay(on, legend)
    })
  }, [withGeo])

  /** Facade detail — re-extrudes from the cached features, never refetches. */
  const setContextDetail = useCallback((level: BuildingDetail, opts?: { auto?: boolean }): void => {
    const s = useGeoStore.getState()
    if (s.contextDetail !== level) {
      trackMapDetailChanged({ level, auto: !!opts?.auto, from_link: new URLSearchParams(location.search).has('map') })
    }
    s.setContextDetail(level, !opts?.auto)
    // A level chosen by hand supersedes an automatic step-down: the notice
    // offering the old level back would now be offering something else.
    if (!opts?.auto) s.setAutoDowngrade(null)
    withGeo((geo) => geo.setContextDetail(level))
  }, [withGeo])

  /** Fine-tune the look: instant, uniforms and light values only. */
  const tuneLook = useCallback((patch: { exposure?: number; glow?: number }): void => {
    useGeoStore.getState().setLookTuning(patch)
    const t = useGeoStore.getState().lookTuning
    withGeo((geo) => geo.setLookTuning(t))
  }, [withGeo])

  /** How loud the context is — rebuilt from cache. */
  const setContextTone = useCallback((tone: ContextTone): void => {
    useGeoStore.getState().setContextTone(tone)
    withGeo((geo) => geo.setContextTone(tone))
  }, [withGeo])

  /**
   * Whether the OSM context gives way where the model stands. The facility
   * kind is re-read on every toggle: the user can load a bridge after the map
   * is already up, and a stale `building` would leave the mapped deck fighting
   * the modelled one.
   */
  const setSuppressContext = useCallback((enabled: boolean): void => {
    useGeoStore.getState().setSuppressContext(enabled)
    const id = useSceneStore.getState().activeModelId
    const kind = facilityKindFromTree(id ? useValidationStore.getState().spatialTrees[id] : null)
    withGeo((geo) => geo.setContextSuppression({ enabled, kind, kinds: modelKindsNow() }))
  }, [withGeo])

  /** Decorative vehicles — built alone from cache. */
  const setVehicles = useCallback((enabled: boolean): void => {
    useGeoStore.getState().setVehicles(enabled)
    withGeo((geo) => geo.setVehicles(enabled))
  }, [withGeo])

  const setWinterGround = useCallback((on: boolean): void => {
    useGeoStore.getState().setWinterGround(on)
    withGeo((geo) => geo.setWinterGround(on))
  }, [withGeo])
  const setPisteOverlay = useCallback((on: boolean): void => {
    useGeoStore.getState().setPisteOverlay(on)
    withGeo((geo) => geo.setPisteOverlay(on ? 1 : 0))
  }, [withGeo])

  /**
   * Apply a preset by writing the ordinary preferences. Appearance first: the
   * geo system coalesces them into ONE rebuild, which then runs before (or
   * instead of) anything the terrain and surroundings switches trigger.
   */
  const applyPreset = useCallback((id: ScenePresetId): void => {
    const p = presetById(id)
    const s = useGeoStore.getState()
    if (p.buildings) {
      if (s.contextDetail !== p.detail) setContextDetail(p.detail)
      if (s.vehicles !== p.vehicles) setVehicles(p.vehicles)
    }
    if (s.terrainEnabled !== p.terrain) toggleTerrain(p.terrain)
    // Map off, this only records the intent; enabling re-applies it.
    if (s.buildingsEnabled !== p.buildings) void toggleBuildings(p.buildings)
  }, [setContextDetail, setVehicles, toggleTerrain, toggleBuildings])

  // ── Scene health ─────────────────────────────────────────────────────────────
  const rebuildScene = useCallback((): void => {
    withGeo((geo) => geo.rebuildScene())
  }, [withGeo])

  const setBudgetLifted = useCallback((lifted: boolean): void => {
    useGeoStore.getState().setBudgetLifted(lifted)
    withGeo((geo) => geo.setBudgetOverride(lifted))
  }, [withGeo])

  /**
   * One step lighter. Down the detail ladder first; at the bottom, the two
   * layers that are most geometry for least information — trees and furniture.
   */
  const lowerQuality = useCallback((): void => {
    const s = useGeoStore.getState()
    const next = lowerDetail(s.contextDetail)
    if (next) { setContextDetail(next); return }
    const heavy = (['tree', 'furniture'] as const).filter((k) => s.featureLayers[k])
    if (heavy.length > 0) setFeatureLayers(heavy, false)
  }, [setContextDetail, setFeatureLayers])

  const restoreQuality = useCallback((): void => {
    const s = useGeoStore.getState()
    const d = s.autoDowngrade
    if (!d) return
    // The user has seen the trade and chosen the heavier view: never lower this
    // level on their behalf again this session.
    s.blockAutoDowngrade(d.from)
    setContextDetail(d.from)
  }, [setContextDetail])

  // ── Enable / disable ─────────────────────────────────────────────────────────
  const enableWithPlacement = useCallback(async (placement: GeoPlacement, g: GeorefExtraction | null): Promise<void> => {
    const epoch = useGeoStore.getState().startEnable()
    groundView.current = { chosen: useGeoStore.getState().subsurfaceMode !== 'surface', ours: false }
    try {
      const geoPromise = getGeo()
      if (!geoPromise) throw new Error('viewer not ready')
      const geo = await geoPromise
      const provider =
        resolveProvider(useGeoStore.getState().baseLayerId) ?? resolveProvider(DEFAULT_PROVIDER_ID)!
      geo.setDegradedCallback((d) => {
        useGeoStore.getState().setDegraded(d)
        if (d) trackMapError({ stage: 'tiles' })
      })
      geo.setSubsurfaceMarkers(useGeoStore.getState().subsurfaceMarkers)
      geo.setAlignmentCallback(() => useGeoStore.getState().mapAligned())
      geo.setUndergroundCallback((c) => useGeoStore.getState().setUndergroundCounts(c))
      geo.onFlatHosts((list) => useGeoStore.getState().setFlatHosts(list))
      geo.onHiddenByModels((list) => useGeoStore.getState().setHiddenByModels(list))
      geo.onModelGrounds((list) => {
        useGeoStore.getState().setModelDepths(Object.fromEntries(list.flatMap((m) =>
          m.ids.map((id) => [id, { topM: m.ground.topM, bottomM: m.ground.bottomM + m.foundationM, mouths: m.ground.mouths }]))))
        // Piles and footings are told apart only now: until then the whole box counted.
        useGeoStore.getState().setBurial(geo.assessSubsurface())
        // Only the fans of a tunnel, or its cables: the hill opens round them. After this measuring, not in it.
        const hidden = outOfSight(list.map((m) => m.ground))
        setTimeout(() => {
          const st = useGeoStore.getState(), next = viewFor(hidden, { mode: st.subsurfaceMode, ...groundView.current })
          if (!next || st.mapMode !== 'on') return
          groundView.current.ours = next === 'cut'
          st.setSubsurfaceMode(next); geo.setSubsurfaceMode(next)
        }, 0)
      })
      // Crash-loop guard: if iOS kills the page under this, the reload starts
      // in safe map mode instead of restoring the same heavy layers.
      const guard = armForMapEnable()
      await geo.enable(placement, provider)
      const s = useGeoStore.getState()
      if (epoch !== s.epoch) { disarmMapCrashGuard(); geo.disable(); return } // cancelled mid-flight
      s.setPlacement(placement)
      s.confirmEnabled(epoch)
      enabledAtRef.current = Date.now()
      s.setBurial(geo.assessSubsurface())
      trackMapModeEnabled({ georef_status: g?.status ?? 'none', source: placement.source })
      void refreshAttributions()
      // Re-apply the persisted toggles. Both survive a reload, so without
      // this the switches come back on over an empty scene and the only way to
      // get the context back is to switch off and on again.
      if (useGeoStore.getState().terrainEnabled) void applyTerrain(true)
      if (useGeoStore.getState().buildingsEnabled) void toggleBuildings(true)
      else geo.releaseSceneHold()
      guard.markStable()
    } catch {
      disarmMapCrashGuard()
      useGeoStore.getState().fail(epoch, 'errors.enableFailed')
      trackMapError({ stage: 'enable' })
    }
  }, [getGeo, refreshAttributions, applyTerrain, toggleBuildings])

  const showOnMap = useCallback(async (): Promise<void> => {
    const activeModelId = useSceneStore.getState().activeModelId
    // No model, but a scan / a study area (KMZ) anchored the scene and wrote
    // the map's placement: the map opens there.
    const anchored = !activeModelId && useSceneAnchorStore.getState().anchor ? useGeoStore.getState().placement : null
    if ((!activeModelId && !anchored) || !viewerApiRef.current) return
    if (!useGeoStore.getState().consentGiven) { setFlow({ kind: 'consent' }); return }
    setFlow(null)
    if (anchored) { await enableWithPlacement(anchored, null); return }
    if (!activeModelId) return

    const g = await ensureGeorefExtracted(activeModelId)
    trackMapGeorefExtracted({
      status: (g.status === 'extracting' ? 'unknown' : g.status),
      rung: g.rung,
      has_epsg: g.epsgCode !== null,
    })
    const viewer = viewerApiRef.current
    if (!viewer) return
    const cacheKey = modelRegistry.get(activeModelId)?.opfsCacheKey ?? null
    const bounds = filedBounds(viewer, activeModelId)
    const resolved = resolvePlacement(cacheKey, g, bounds)
    if (resolved.ok) {
      await enableWithPlacement(resolved.value, g)
      return
    }
    if (resolved.error.message === 'unknownCrs') {
      setFlow({ kind: 'crs', epsg: g.epsgCode ?? '' })
      return
    }
    // none / invalid / conversion failures → manual placement flow
    setFlow({ kind: 'manual' })
  }, [viewerApiRef, enableWithPlacement])

  const acceptConsent = useCallback((): void => {
    useGeoStore.getState().setConsent(true)
    const decide = flow?.kind === 'consent' ? flow.decide : undefined
    setFlow(null)
    // Asked on behalf of a link: it turns the map on itself, with its options.
    if (decide) decide(true)
    else void showOnMap()
  }, [showOnMap, flow])

  const declineConsent = useCallback((): void => {
    const decide = flow?.kind === 'consent' ? flow.decide : undefined
    setFlow(null)
    decide?.(false)
  }, [flow])

  const disable = useCallback(async (): Promise<void> => {
    const geo = await getGeo()
    geo?.disable()
    useGeoStore.getState().disable()
    if (enabledAtRef.current > 0) {
      trackMapModeDisabled({ duration_s: Math.round((Date.now() - enabledAtRef.current) / 1000) })
      enabledAtRef.current = 0
    }
  }, [getGeo])

  const revokeConsent = useCallback(async (): Promise<void> => {
    if (useGeoStore.getState().mapMode === 'on') await disable()
    useGeoStore.getState().setConsent(false)
    setFlow(null)
    toast(t('privacy.revoked'), 'info')
  }, [disable, t])

  const applyCrs = useCallback(async (codeRaw: string, proj4Raw: string): Promise<boolean> => {
    const activeModelId = useSceneStore.getState().activeModelId
    const viewer = viewerApiRef.current
    if (!activeModelId || !viewer) return false
    const code = codeRaw.trim()
    const proj4 = proj4Raw.trim()
    if (proj4) {
      const reg = registerCustomProj4(code || 'CUSTOM', proj4)
      if (!reg.ok) return false
    } else if (!code || !resolveCrs(code).ok) {
      return false
    }
    const g = useGeoStore.getState().georefByModel[activeModelId]
    if (!g) return false
    const patched: GeorefExtraction = { ...g, epsgCode: code || g.epsgCode }
    const r = placementFromExtraction(patched, filedBounds(viewer, activeModelId))
    if (!r.ok) return false
    setFlow(null)
    const cacheKey = modelRegistry.get(activeModelId)?.opfsCacheKey
    if (cacheKey) savePlacement(cacheKey, r.value, proj4 || undefined)
    await enableWithPlacement(r.value, patched)
    return true
  }, [viewerApiRef, enableWithPlacement])

  const applyManual = useCallback(async (lat: number, lon: number): Promise<void> => {
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 85 || Math.abs(lon) > 180) return
    const placement: GeoPlacement = {
      lat, lon, rotationDeg: 0, heightOffsetM: 0, source: 'manual', confidence: 'approximate',
    }
    setFlow(null)
    const activeModelId = useSceneStore.getState().activeModelId
    const cacheKey = activeModelId ? modelRegistry.get(activeModelId)?.opfsCacheKey : null
    if (cacheKey) {
      savePlacement(cacheKey, placement)
      trackMapPlacementSaved({ source: 'manual' })
    }
    const extraction = activeModelId ? useGeoStore.getState().georefByModel[activeModelId] ?? null : null
    await enableWithPlacement(placement, extraction)
  }, [enableWithPlacement])

  // ── Basemap ──────────────────────────────────────────────────────────────────
  const applyProvider = useCallback((p: MapProvider): void => {
    useGeoStore.getState().setBaseLayer(p.id)
    trackMapLayerChanged({ layer: (p.kind === 'custom' ? 'custom' : p.id) as Parameters<typeof trackMapLayerChanged>[0]['layer'] })
    if (useGeoStore.getState().mapMode === 'on') {
      withGeo((geo) => {
        geo.setProvider(p)
        void refreshAttributions()
      })
    }
  }, [withGeo, refreshAttributions])

  /**
   * A look moves the ONE sun (through the terrain look, so hillshade, sky,
   * surfaces and key light agree), recolours the light and the buildings
   * (instant, uniforms only) and switches to the basemap designed with it.
   */
  const applyMapLook = useCallback((id: string): void => {
    const look = resolveLook(id)
    const light = LIGHT_PRESETS[look.light]
    const st = useGeoStore.getState()
    st.setMapLook(look.id)
    // The real sun at this site today when the preset has a solar moment;
    // otherwise (night, polar days, no placement) the preset's own.
    const site = st.placement ? siteSunFor(look.light, st.placement.lat, st.placement.lon, new Date()) : null
    st.setTerrainLook({
      sunAzimuth: site?.azimuth ?? light.sunAzimuth,
      sunAltitude: site?.altitude ?? light.sunAltitude,
    })
    const terrainLook = useGeoStore.getState().terrainLook
    withGeo((geo) => {
      geo.setTerrainLook(terrainLook)
      geo.setMapLook(look.id)
    })
    if (look.mapStyle && isVectorProviderId(st.baseLayerId)) {
      // Only within the vector family: a user on satellite or a custom
      // source chose that ground on purpose, and a mood must not take it away.
      const p = resolveProvider(vectorProviderId(look.mapStyle))
      if (p && p.id !== st.baseLayerId) { rememberVectorProvider(p.id); applyProvider(p) }
    }
  }, [withGeo, applyProvider])

  const playLookTransition = useCallback((toId: string, durationMs = 6000): void => {
    const st = useGeoStore.getState()
    const from = st.mapLook
    if (from === toId) return
    const p = st.placement
    const now = new Date()
    const suns = p ? {
      from: siteSunFor(resolveLook(from).light, p.lat, p.lon, now),
      to: siteSunFor(resolveLook(toId).light, p.lat, p.lon, now),
    } : undefined
    withGeo(async (geo) => {
      await geo.animateLook(from, toId, durationMs, suns)
      applyMapLook(toId)
    })
  }, [withGeo, applyMapLook])

  const selectBasemap = useCallback((id: string): void => {
    if (id === 'satellite') { setFlow({ kind: 'terms' }); return }
    if (id === 'vector') {
      const current = useGeoStore.getState().baseLayerId
      id = isVectorProviderId(current) ? current : lastVectorProviderId()
    }
    rememberVectorProvider(id)
    if (id === 'custom') { setFlow({ kind: 'custom' }); return }
    const p = resolveProvider(id)
    if (p) applyProvider(p)
  }, [applyProvider])

  const acceptTerms = useCallback((id: string): void => {
    useGeoStore.getState().acceptTerms(id)
    setFlow(null)
    const p = resolveProvider(id)
    if (p) applyProvider(p)
  }, [applyProvider])

  const saveCustomSource = useCallback((url: string, attribution: string, name?: string): boolean => {
    const r = saveCustomProvider(url, attribution, name)
    if (!r.ok) return false
    setFlow(null)
    applyProvider(r.value)
    return true
  }, [applyProvider])

  /**
   * The degraded banner's way out: a provider that is not the one failing.
   * Streets and Topo are the two keyless, terms-free sources, so each is the
   * other's fallback.
   */
  const switchProviderAfterFailure = useCallback((): void => {
    const current = useGeoStore.getState().baseLayerId
    // Vector tiles come from another host than the rasters, so the raster
    // OSM map is a true fallback for them, and they for it.
    const next = resolveProvider(current === 'osm' ? DEFAULT_VECTOR_PROVIDER_ID : 'osm')
    if (next) applyProvider(next)
    useGeoStore.getState().setDegraded(false)
  }, [applyProvider])

  // ── Placement editor ─────────────────────────────────────────────────────────
  const beginEditPlacement = useCallback((): void => {
    const p = useGeoStore.getState().placement
    if (!p) return
    useGeoStore.getState().beginEditing(p)
    withGeo((geo) => geo.setEditorPointerLock(true))
  }, [withGeo])

  const finishEditPlacement = useCallback(async (apply: boolean): Promise<void> => {
    const s = useGeoStore.getState()
    const draft = s.draftPlacement
    const geo = await getGeo()
    geo?.setEditorPointerLock(false)
    if (apply && draft) {
      const manual: GeoPlacement = { ...draft, source: 'manual', confidence: 'approximate' }
      s.applyDraft()
      useGeoStore.getState().setPlacement(manual)
      geo?.setPlacement(manual)
      const activeModelId = useSceneStore.getState().activeModelId
      const cacheKey = activeModelId ? modelRegistry.get(activeModelId)?.opfsCacheKey : null
      if (cacheKey) {
        savePlacement(cacheKey, manual)
        trackMapPlacementSaved({ source: 'manual' })
      }
      // Terrain tiles are anchored geographically — rebuild after a move.
      if (s.terrainEnabled) {
        await geo?.setTerrain(false)
        void applyTerrain(true)
      }
    } else {
      s.cancelEditing()
      const original = useGeoStore.getState().placement
      if (original) geo?.setPlacement(original)
    }
  }, [getGeo, applyTerrain])

  const raiseModel = useCallback(async (deltaM: number): Promise<void> => {
    const geo = await getGeo(), p = useGeoStore.getState().placement, now = geo?.measureFit()
    if (!p || !now) return
    // From the height it stands at now, not from the one the file states.
    useGeoStore.getState().beginEditing(p)
    useGeoStore.getState().updateDraft({ heightOffsetM: Math.round((now.liftM + deltaM) * 100) / 100 })
    await finishEditPlacement(true)
  }, [getGeo, finishEditPlacement])

  const restorePlacement = useCallback(async (p: GeoPlacement): Promise<void> => {
    useGeoStore.getState().setPlacement(p)
    const id = useSceneStore.getState().activeModelId, cacheKey = id ? modelRegistry.get(id)?.opfsCacheKey : null
    if (cacheKey) { if (p.source === 'manual') savePlacement(cacheKey, p); else clearPlacement(cacheKey) }
    (await getGeo())?.setPlacement(p)
  }, [getGeo])

  // ── Placement → IFC ──────────────────────────────────────────────────────────
  /**
   * Write the current placement into the model's IfcSite as a normal, undoable
   * edit — so it exports with the file instead of living only in this browser.
   * Nothing is written to disk here: it joins the diff stack like a rename, and
   * the user still has to export.
   */
  const saveGeorefToIfc = useCallback((): void => {
    const s = useGeoStore.getState()
    const placement = s.placement
    const activeModelId = useSceneStore.getState().activeModelId
    const g = activeModelId ? s.georefByModel[activeModelId] : null
    if (refuseWithoutIfc(activeModelId)) return
    if (!placement || !activeModelId || !g?.siteExpressId) return
    const site = siteCoordinatesFor(placement, filedBounds(viewerApiRef.current, activeModelId), g.rotationDeg)
    useEditorStore.getState().addCommand({
      id: crypto.randomUUID(),
      timestamp: Date.now(),
      modelId: activeModelId,
      description: t('placement.saveToIfcDescription'),
      diffs: [{
        type: 'SET_GEOREF',
        expressId: g.siteExpressId,
        lat: site.lat,
        lon: site.lon,
        // Only write an elevation we actually know; inventing 0 would claim
        // the site sits at sea level.
        elevationM: g.heightM,
        oldLat: g.lat,
        oldLon: g.lon,
        oldElevationM: g.heightM,
      }],
    })
    toast(t('placement.saveToIfcDone'), 'success')
  }, [t, viewerApiRef])

  // DEV bench handle (scripts/geo/map-bench.mjs): move the model to another
  // site by the same path as the manual placement editor (draft + confirm),
  // then rebuild the OSM district around the new anchor — confirming alone
  // re-seats the relief but keeps the old district.
  useEffect(() => {
    if (!import.meta.env.DEV) return
    const g = globalThis as Record<string, unknown>
    g.__geoStore = useGeoStore
    // QA (T-357): the ortho ↔ footprint offset on two same-size grids — a
    // Sobel of the ortho square and the painted footprints (see ortho-metadata).
    g.__orthoOffsetPx = orthoOffsetPx
    g.__geoRelocate = async (lat: number, lon: number): Promise<void> => {
      const p = useGeoStore.getState().placement
      if (!p) throw new Error('no placement')
      useGeoStore.getState().beginEditing(p)
      useGeoStore.getState().updateDraft({ lat, lon })
      try {
        await finishEditPlacement(true)
      } catch (err) {
        if (useGeoStore.getState().editing) useGeoStore.getState().cancelEditing()
        throw err
      }
      if (useGeoStore.getState().buildingsEnabled) {
        await toggleBuildings(false)
        await toggleBuildings(true)
      }
    }
    // The store only remembers the look; this is what the look buttons call.
    g.__geoLook = applyMapLook
    return () => { delete g.__geoRelocate; delete g.__geoStore; delete g.__geoLook }
  }, [finishEditPlacement, toggleBuildings, applyMapLook])

  const setFidelityProfile = useCallback((id: FidelityProfileId): void => {
    const st = useGeoStore.getState()
    if (st.fidelityProfile === id) return
    st.setFidelityProfile(id)
    if (st.mapMode !== 'on') return
    withGeo(async (geo) => {
      const before = geo.getFidelityPlan()
      geo.setFidelityProfile(id)
      const plan = geo.getFidelityPlan()
      useGeoStore.getState().setFidelityPlan(plan)
      if (!plan.layers.some((l) => l.id === 'provenance' && l.on) && useGeoStore.getState().provenanceOverlay) {
        useGeoStore.getState().setProvenanceOverlay(false, null)
      }
      // Same effective profile (e.g. High forced to Fast on a phone): nothing to redo.
      if (before.profile === plan.profile) return
      const now = useGeoStore.getState()
      if (now.terrainEnabled) {
        await geo.setTerrain(false)
        void applyTerrain(true)
      }
      if (now.buildingsEnabled) {
        await geo.setBuildings(false)
        void toggleBuildings(true)
      }
    })
  }, [withGeo, applyTerrain, toggleBuildings])

  return useMemo<GeoController>(() => ({
    getGeo, withGeo, flow, setFlow,
    showOnMap, enableWithPlacement, acceptConsent, declineConsent, revokeConsent, disable, applyCrs, applyManual,
    selectBasemap, acceptTerms, saveCustomSource, applyProvider, switchProviderAfterFailure,
    toggleTerrain, setTerrainStyle, setExaggeration, setSubsurfaceMode, setSubsurfaceLevel, raiseModel, restorePlacement, setSubsurfaceMarkers, measureBurial, setTerrainLook, resetTerrainLook,
    toggleBuildings, setFeatureLayer, setFeatureLayers, setContextDetail, setContextTone, applyMapLook, tuneLook, playLookTransition,
    setSuppressContext, setVehicles, setWinterGround, setPisteOverlay, applyPreset, setFidelityProfile,
    rebuildScene, setBudgetLifted, setProvenanceOverlay, lowerQuality, restoreQuality,
    viewerApiRef, beginEditPlacement, finishEditPlacement,
    saveGeorefToIfc, refreshAttributions, applyTerrain,
  }), [
    getGeo, withGeo, flow,
    showOnMap, enableWithPlacement, acceptConsent, declineConsent, revokeConsent, disable, applyCrs, applyManual,
    selectBasemap, acceptTerms, saveCustomSource, applyProvider, switchProviderAfterFailure,
    toggleTerrain, setTerrainStyle, setExaggeration, setSubsurfaceMode, setSubsurfaceLevel, raiseModel, restorePlacement, setSubsurfaceMarkers, measureBurial, setTerrainLook, resetTerrainLook,
    toggleBuildings, setFeatureLayer, setFeatureLayers, setContextDetail, setContextTone, applyMapLook, tuneLook, playLookTransition,
    setSuppressContext, setVehicles, setWinterGround, setPisteOverlay, applyPreset, setFidelityProfile,
    rebuildScene, setBudgetLifted, setProvenanceOverlay, lowerQuality, restoreQuality,
    viewerApiRef, beginEditPlacement, finishEditPlacement,
    saveGeorefToIfc, refreshAttributions, applyTerrain,
  ])
}
