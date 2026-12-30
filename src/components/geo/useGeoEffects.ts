// ─── useGeoEffects ────────────────────────────────────────────────────────────
// The map panel's long-lived subscriptions: the SDK bridge, the scene health
// feed and adaptive quality. Pressing the surroundings is in useMapObjects.
//
// Mounted once by GeoPanel, whatever face of the panel is showing — and even
// while the panel is closed, because the SDK drives map mode through here and
// the canvas handlers must keep working with the panel out of the way.

import { resolveProvider } from '../../lib/geo/providers'
import React, { useEffect, useRef } from 'react'
import { detailIsAutomatic, useGeoStore } from '../../stores/geoStore'
import { useSceneStore } from '../../stores/sceneStore'
import { useSceneAnchorStore } from '../../stores/sceneAnchorStore'
import { appBus, MAP_CONSENT_DECLINED } from '../../lib/event-bus'
import { consentFromEventPage, emitEmbedEvent, isEmbeddedByOtherSite } from '../../lib/url-params'
import { modelRegistry } from '../../lib/model-registry'
import { ensureGeorefExtracted } from '../../lib/geo/geo-extract-runner'
import { filedBounds } from './filed-bounds'
import { resolvePlacement } from '../../lib/geo/placement'
import { lowerDetail } from '../../lib/geo/scene-budget'
import { createAutoLevelJudge } from '../../lib/geo/starting-detail'
import { FEATURE_KINDS, type FeatureKind } from '../../lib/geo/osm-features'
import type { ViewerAPI } from '../../lib/viewer'
import type { GeoSystemAPI } from '../../lib/geo/geo-system'
import { modelKindsNow, type GeoController } from './useGeoController'
import { useValidationStore } from '../../stores/validationStore'

/** While the city is fetched and built, slow frames say how busy the page is, not how heavy the view. */
export function cityArriving(s: Pick<ReturnType<typeof useGeoStore.getState>, 'buildingsStatus' | 'terrainStatus' | 'sceneReport'>): boolean {
  return s.buildingsStatus === 'loading' || s.terrainStatus === 'loading' || s.sceneReport?.phase === 'building'
}

export function useGeoEffects(
  ctl: GeoController,
  viewerApiRef: React.MutableRefObject<ViewerAPI | null>,
): void {
  const mapMode = useGeoStore((s) => s.mapMode)
  const buildingsEnabled = useGeoStore((s) => s.buildingsEnabled)
  const hiddenFeatures = useGeoStore((s) => s.hiddenFeatures)
  const sceneRails = useGeoStore((s) => s.sceneRails)
  const interior = useGeoStore((s) => s.interior)
  const sceneHidden = useGeoStore((s) => s.sceneHidden)
  const hideMode = useGeoStore((s) => s.hideMode)
  const buildingReachM = useGeoStore((s) => s.buildingReachM)
  const slow = useGeoStore((s) => s.perf?.slow ?? false)
  const adaptiveQuality = useGeoStore((s) => s.adaptiveQuality)
  const { getGeo, withGeo, setContextDetail } = ctl
  // The SDK subscription reads the controller through a ref: the controller
  // object changes whenever a sub-flow opens, and re-subscribing the bus on
  // every one of those would open a window where a host command finds no
  // handler.
  const ctlRef = useRef(ctl)
  ctlRef.current = ctl

  // ── SDK bridge: `sdk:site` commands from the embed postMessage handler ───────
  // Map mode's whole lifecycle lives in this panel — consent, tile provider,
  // the placement ladder, terrain and OSM context — so the embed bridge
  // delegates here instead of reimplementing any of it.
  //
  // Consent: a host that asks for site context is declaring tile consent for
  // its OWN page, which is a decision only that host can make. The in-app
  // consent sheet exists for people who opened the app directly; it would be
  // meaningless to show it to a visitor of someone else's dashboard. This is
  // documented on the SDK's `setSiteContext()` and on the `?site=1` param.
  // That decision lasts this session only: stored, it became the visitor's
  // own choice on the app's origin.
  //
  // Anything else — a `?map=` link or a scene opened on the app itself, or a
  // frame of this same site (the blog's live examples) — is no host's
  // decision: the visitor sees the consent sheet, and the map comes up only if
  // they accept. Before, all of these granted it silently — and stored it.
  useEffect(() => appBus.on('sdk:site', (cmd) => {
    const ctl = ctlRef.current
    void (async () => {
      try {
        if (cmd.enabled === false) {
          await ctl.disable()
          cmd.done?.(true)
          return
        }

        if (cmd.customSource !== undefined) {
          ctl.setFlow({ kind: 'custom', url: cmd.customSource })
          cmd.done?.(true)
          return
        }
        if (cmd.placeAt) {
          if (!useGeoStore.getState().consentGiven) {
            const accepted = await new Promise<boolean>((decide) => ctl.setFlow({ kind: 'consent', decide }))
            if (!accepted) throw new Error(MAP_CONSENT_DECLINED)
          }
          await ctl.applyManual(cmd.placeAt.lat, cmd.placeAt.lon)
          cmd.done?.(true)
          return
        }

        // Look settings first: they are stored preferences, so applying them
        // before the enable means the map comes up already styled — and the
        // geo system coalesces them into a single rebuild.
        if (cmd.terrainStyle) ctl.setTerrainStyle(cmd.terrainStyle)
        if (cmd.exaggeration !== undefined) ctl.setExaggeration(cmd.exaggeration)
        if (cmd.detail) ctl.setContextDetail(cmd.detail)
        if (cmd.vehicles !== undefined) ctl.setVehicles(cmd.vehicles)
        // Before the enable, like the others: it is a stored preference, so the
        // map comes up already in the look (sun included) instead of switching.
        if (cmd.look) ctl.applyMapLook(cmd.look)
        if (cmd.tone) ctl.setContextTone(cmd.tone)
        if (cmd.tuning) ctl.tuneLook(cmd.tuning)
        if (cmd.relief) ctl.setTerrainLook(cmd.relief)
        // A link never accepts a provider's terms on the visitor's behalf, nor
        // points the map at a source only its author has.
        const base = cmd.basemap ? resolveProvider(cmd.basemap) : null
        if (base && base.kind !== 'custom' && !base.requiresTermsNotice) ctl.selectBasemap(base.id)
        if (cmd.layers) {
          const on: FeatureKind[] = []
          const off: FeatureKind[] = []
          for (const [kind, visible] of Object.entries(cmd.layers)) {
            if (!(FEATURE_KINDS as readonly string[]).includes(kind)) continue
            ;(visible ? on : off).push(kind as FeatureKind)
          }
          if (on.length) ctl.setFeatureLayers(on, true)
          if (off.length) ctl.setFeatureLayers(off, false)
        }

        if (cmd.placement && useGeoStore.getState().mapMode === 'on') {
          const place = { ...cmd.placement, source: 'manual' as const, confidence: 'approximate' as const }
          useGeoStore.getState().setPlacement(place)
          ;(await getGeo())?.setPlacement(place)
        }
        if (useGeoStore.getState().mapMode !== 'on') {
          const activeModelId = useSceneStore.getState().activeModelId
          const viewer = viewerApiRef.current
          // No model, but a scene anchored the map (a scan, a KMZ, a place
          // scene like `?scene=grandvalira`): the map opens on that placement.
          const anchored = !activeModelId && useSceneAnchorStore.getState().anchor ? useGeoStore.getState().placement : null
          if (anchored && viewer) {
            if (!useGeoStore.getState().consentGiven) {
              if (!isEmbeddedByOtherSite() && !consentFromEventPage()) {
                const accepted = await new Promise<boolean>((decide) => ctl.setFlow({ kind: 'consent', decide }))
                if (!accepted) throw new Error(MAP_CONSENT_DECLINED)
              } else {
                useGeoStore.getState().setConsent(true, false)
              }
            }
            await ctl.enableWithPlacement(anchored, null)
            if (useGeoStore.getState().mapMode !== 'on') throw new Error('Map mode failed to start — the tile provider may be unreachable')
          } else {
          if (!activeModelId || !viewer) {
            throw new Error('No model in the scene — site context needs a loaded model')
          }
          if (!useGeoStore.getState().consentGiven) {
            if (!isEmbeddedByOtherSite() && !consentFromEventPage()) {
              const accepted = await new Promise<boolean>((decide) => ctl.setFlow({ kind: 'consent', decide }))
              if (!accepted) throw new Error(MAP_CONSENT_DECLINED)
            } else {
              useGeoStore.getState().setConsent(true, false)
            }
          }
          const g = await ensureGeorefExtracted(activeModelId)
          const key = modelRegistry.get(activeModelId)?.opfsCacheKey ?? null
          // A saved scene brings its own place, and it is not written as the model's.
          const resolved = cmd.placement ? { ok: true as const, value: { ...cmd.placement, source: 'manual' as const, confidence: 'approximate' as const } } : resolvePlacement(key, g, filedBounds(viewer, activeModelId))
          if (!resolved.ok) {
            throw new Error(resolved.error.message === 'unknownCrs'
              ? `Model CRS ${g.epsgCode ?? ''} is not recognised — place the model manually in Map mode first`.replace('  ', ' ')
              : 'Model is not georeferenced — place it manually in Map mode first')
          }
          await ctl.enableWithPlacement(resolved.value, g)
          if (useGeoStore.getState().mapMode !== 'on') {
            throw new Error('Map mode failed to start — the tile provider may be unreachable')
          }
          }
        }

        // Terrain and OSM context go last: enabling re-applies the stored
        // preferences, so setting them earlier would be overwritten.
        if (cmd.terrain !== undefined) ctl.toggleTerrain(cmd.terrain)
        if (cmd.buildings !== undefined) await ctl.toggleBuildings(cmd.buildings)
        // `done` means DONE: the surroundings are built, not merely requested.
        const geo = await getGeo()
        await geo?.settled()
        // The time-lapse runs once the city is standing — a transition over a
        // half-built scene would be a clip of tiles arriving.
        if (cmd.lookTo) ctl.playLookTransition(cmd.lookTo, cmd.lookDurationMs)
        // Last of all: the cut follows the ground, so it waits for the relief.
        if (cmd.subsurface) ctl.setSubsurfaceMode(cmd.subsurface)
        if (cmd.subsurfaceMarkers !== undefined) ctl.setSubsurfaceMarkers(cmd.subsurfaceMarkers)
        cmd.done?.(true)
      } catch (err) {
        cmd.done?.(false, err instanceof Error ? err.message : String(err))
      }
    })()
  }), [getGeo, viewerApiRef])

  // ── Scene health feed ────────────────────────────────────────────────────────
  // Build progress, per-layer results and the frame watch, straight into the
  // store. Subscribed only while the map is on, so nothing reports into a panel
  // describing a scene that no longer exists.
  useEffect(() => {
    if (mapMode !== 'on') return
    let cancelled = false
    let api: GeoSystemAPI | null = null
    void getGeo()?.then((geo) => {
      if (cancelled) return
      api = geo
      const s = useGeoStore.getState()
      geo.setBudgetOverride(s.budgetLifted)
      let creditedSources = -1
      geo.setSceneReportCallback((r) => {
        const st = useGeoStore.getState()
        st.setSceneReport(r)
        // A late Catastro pass (T-355c) adds a source after the scene landed:
        // the credits follow the table.
        if (r.phase === 'ready') {
          const n = geo.getProvenanceSources().length
          if (creditedSources >= 0 && n !== creditedSources) void ctlRef.current.refreshAttributions()
          creditedSources = n
        }
        // A rebuild redraws the provenance map; the legend must follow it
        // instead of keeping the counts of the scene it replaced (T-359).
        if (r.phase === 'ready' && st.provenanceOverlay) st.setProvenanceOverlay(true, geo.getProvenanceLegend())
      })
      // A level nobody asked for (starting-detail) goes sooner than one picked by hand.
      let tooSlow = createAutoLevelJudge()
      let level = useGeoStore.getState().contextDetail
      geo.setPerformanceCallback((v) => {
        const s = useGeoStore.getState()
        s.setPerf(v)
        if (cityArriving(s) || s.contextDetail !== level) { level = s.contextDetail; tooSlow = createAutoLevelJudge(); return }
        if (!tooSlow(v.fps) || !detailIsAutomatic() || !s.adaptiveQuality || !s.buildingsEnabled) return
        const next = s.autoDowngradeBlocked.includes(level) ? null : lowerDetail(level)
        if (!next) return
        s.setAutoDowngrade({ from: s.autoDowngrade?.from ?? level, to: next })
        ctlRef.current.setContextDetail(next, { auto: true })
      })
    })
    return () => {
      cancelled = true
      api?.setSceneReportCallback(null)
      api?.setPerformanceCallback(null)
    }
  }, [mapMode, getGeo])

  // ── Adaptive quality ─────────────────────────────────────────────────────────
  // When the frame watch says the view has STAYED slow, step the detail down
  // one level and say so, with the old level one click away. Each step waits
  // for a fresh verdict: the geo system resets its watch after every rebuild,
  // so a second step only happens if the lighter scene is still slow.
  useEffect(() => {
    if (!slow || !adaptiveQuality || mapMode !== 'on') return
    const s = useGeoStore.getState()
    if (!s.buildingsEnabled || cityArriving(s)) return
    if (s.autoDowngradeBlocked.includes(s.contextDetail)) return
    const next = lowerDetail(s.contextDetail)
    if (!next) return
    s.setAutoDowngrade({ from: s.autoDowngrade?.from ?? s.contextDetail, to: next })
    setContextDetail(next, { auto: true })
  }, [slow, adaptiveQuality, mapMode, setContextDetail])

  // ── Placement draft ──────────────────────────────────────────────────────────
  // Live-apply the draft while editing, so the model moves under the map as the
  // pin, the nudge pad or the rotation slider moves.
  const editing = useGeoStore((s) => s.editing)
  const draftPlacement = useGeoStore((s) => s.draftPlacement)
  const panelOpen = useGeoStore((s) => s.panelOpen)
  useEffect(() => {
    if (!editing || !draftPlacement) return
    withGeo((geo) => { if (useGeoStore.getState().editing) geo.setPlacement(draftPlacement) })
  }, [editing, draftPlacement, withGeo])

  // Closing the panel mid-edit cancels the edit. Otherwise the editor's pointer
  // lock outlives the controls that release it, and the model stops answering
  // clicks with nothing on screen to say why.
  useEffect(() => {
    if (!panelOpen && editing) void ctlRef.current.finishEditPlacement(false)
  }, [panelOpen, editing])

  // ── Hand-hidden features ─────────────────────────────────────────────────────
  // The hand-hidden set is a preference like any other, so it is pushed the
  // same way: the store is the truth, the scene follows. `setHiddenFeatures`
  // early-returns on an unchanged set, so this costs nothing on unrelated
  // renders and rebuilds exactly once when the user hides or restores one.
  useEffect(() => {
    if (mapMode !== 'on') return
    const ids = [...new Set([...hiddenFeatures.map((h) => h.id), ...sceneHidden])]
    withGeo((geo) => geo.setHiddenFeatures(ids))
  }, [mapMode, hiddenFeatures, sceneHidden, withGeo])
  useEffect(() => {
    if (mapMode === 'on' && sceneRails.length > 0) withGeo((geo) => geo.setSceneRails(sceneRails))
  }, [mapMode, sceneRails, withGeo])
  useEffect(() => {
    if (mapMode === 'on') withGeo((geo) => { geo.setInterior(interior); geo.onInteriorLamps((n) => useGeoStore.getState().setInteriorLamps(n)) })
    else useGeoStore.getState().setInteriorLamps(0)
  }, [mapMode, interior, withGeo])
  useEffect(() => {
    if (mapMode === 'on') withGeo((geo) => geo.setBuildingReach(buildingReachM))
  }, [mapMode, buildingReachM, withGeo])

  // What each model is, what the user asked back, and which files are on screen:
  // all three decide what of the map stands. Pushed only when one of them changed.
  const spatialTrees = useValidationStore((s) => s.spatialTrees)
  const modelKinds = useGeoStore((s) => s.modelKinds)
  const modelDepths = useGeoStore((s) => s.modelDepths)
  const keptFeatures = useGeoStore((s) => s.keptFeatures)
  const hostView = useGeoStore((s) => s.hostView)
  const modelsShown = useSceneStore((s) => s.models.map((m) => `${m.id}:${m.visible}`).join('|'))
  const pushedKinds = useRef('')
  useEffect(() => {
    if (mapMode !== 'on') { pushedKinds.current = ''; return }
    const kinds = modelKindsNow(), key = JSON.stringify([kinds, keptFeatures, hostView])
    if (key === pushedKinds.current) return
    pushedKinds.current = key
    withGeo((geo) => geo.setContextSuppression({ kinds, keep: keptFeatures, hostView }))
  }, [mapMode, spatialTrees, modelKinds, modelDepths, keptFeatures, hostView, modelsShown, withGeo])
  // A storey is a height in the world: once the model has moved it is another one.
  const placement = useGeoStore((s) => s.placement)
  useEffect(() => {
    if (useGeoStore.getState().subsurfaceLevel) ctlRef.current.setSubsurfaceLevel(null)
  }, [placement])
  const shownBefore = useRef(modelsShown)
  useEffect(() => {
    if (shownBefore.current === modelsShown) return
    shownBefore.current = modelsShown
    if (mapMode === 'on') withGeo((geo) => geo.refreshSatellites())
  }, [mapMode, modelsShown, withGeo])

  // Detail by distance: the store is the truth, the scene follows.
  const autoDetail = useGeoStore((s) => s.autoDetail)
  useEffect(() => {
    if (mapMode !== 'on') return
    withGeo((geo) => geo.setAutoDetail(autoDetail))
  }, [mapMode, autoDetail, withGeo])

  // Hide mode is only meaningful while there are surroundings to click, and a
  // mode nobody can leave is a bug. Dropping it here covers every exit —
  // turning the map off, turning the buildings off, or a failed refetch.
  useEffect(() => {
    if (mapMode !== 'on' || !buildingsEnabled) useGeoStore.getState().setHideMode(false)
  }, [mapMode, buildingsEnabled])

  // Say so on the cursor. Without it the only evidence that the next click
  // hides something is a switch in a panel the user has already looked away
  // from.
  useEffect(() => {
    const canvas = viewerApiRef.current?.getCanvas()
    if (!canvas || !hideMode) return
    const previous = canvas.style.cursor
    canvas.style.cursor = 'crosshair'
    return () => { canvas.style.cursor = previous }
  }, [hideMode, viewerApiRef])

  // Pressing the surroundings, to inspect or to hide, lives in useMapObjects.
}
