// ─── GeoPanel ─────────────────────────────────────────────────────────────────
// GIS / Map mode UI: the floating panel, the overlays it owns on the canvas,
// and the long-lived subscriptions (SDK bridge, scene health, canvas picking).
//
// TWO FACES, ONE STATE. 'Basic' is four ready-made views, the basemap, two
// switches and a quality choice — everything that changes the picture a lot,
// for someone who wants to see their building in its street. 'Advanced' is
// every control, in five tabs, including what the scene costs. Both drive the
// same controller (geo/useGeoController.ts) and read the same store, so a
// preset and the advanced switches can never disagree about what is on screen.
//
// This file only COMPOSES. The logic lives in geo/useGeoController.ts and
// geo/useGeoEffects.ts; the pieces live in geo/ (chrome, flows, QuickSetup,
// AdvancedTabs, sections/). Each section sits behind its own error boundary:
// the panel is also where the map is turned OFF and where the licence
// attribution is kept alive, so a render error in one table must not cost
// either.
//
// Loaded via React.lazy — it statically imports placement, crs (proj4) and the
// geo runners, which must all stay out of the entry chunk. Product state lives
// in geoStore; GPU state lives in the viewer's GeoSystem.

import { useRestoreSiteMap } from './geo/useRestoreSiteMap'
import React, { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useGeoStore } from '../stores/geoStore'
import { ViewportPanel } from './ViewportPanel'
import { GeoControllerProvider, useGeoController } from './geo/useGeoController'
import { useGeoEffects } from './geo/useGeoEffects'
import { MapHero, PanelHeader, SceneFootnote, SceneStatus } from './geo/chrome'
import { QuickSetup } from './geo/QuickSetup'
import { AdvancedTabs, type AdvancedTabId } from './geo/AdvancedTabs'
import { ConsentDialog, CrsStep, CustomSourceSheet, ManualStep, PlacementEditor, TermsSheet } from './geo/flows'
import { MapOverlays } from './geo/MapOverlays'
import { useMapObjects } from './geo/useMapObjects'
import { MapObjectCard } from './geo/MapObjectCard'
import { SECTION_X, SectionBoundary } from './geo/ui'
import type { ViewerAPI } from '../lib/viewer'

interface GeoPanelProps {
  viewerApiRef: React.MutableRefObject<ViewerAPI | null>
  /**
   * False in client mode (D-25): the map still comes up — from `?map=`, a
   * scene or the SDK — with its attribution and consent, but the technical
   * panel never shows.
   */
  panel?: boolean
}

/** Below this much room (header included), the panel scrolls as one piece. */
const COMPACT_BELOW_PX = 402

/**
 * True while the ROOM the panel has is shorter than `px`.
 *
 * The room, not the body: the card hugs its content, so a body that was short
 * only because its sections had not rendered yet used to read as a short
 * viewport, and the panel swapped scrollers once they did.
 */
function useShortRoom(el: HTMLElement | null, px: number): boolean {
  const [short, setShort] = useState(false)
  useEffect(() => {
    // Desktop: the lane the card sits in. Phone: the sheet's visible band.
    const room = el?.closest<HTMLElement>('[data-viewport-panel]') ?? el?.parentElement
    if (!room || typeof ResizeObserver === 'undefined') return
    const measure = (): void => { if (room.clientHeight > 0) setShort(room.clientHeight < px) }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(room)
    return () => ro.disconnect()
  }, [el, px])
  return short
}

export default function GeoPanel({ viewerApiRef, panel = true }: GeoPanelProps) {
  const { t } = useTranslation('geo')
  const ctl = useGeoController(viewerApiRef)
  useGeoEffects(ctl, viewerApiRef)
  useMapObjects(ctl, viewerApiRef)
  useRestoreSiteMap(ctl)

  const panelOpen = useGeoStore((s) => s.panelOpen)
  const panelMode = useGeoStore((s) => s.panelMode)
  const editing = useGeoStore((s) => s.editing)
  const setPanelOpen = useGeoStore((s) => s.setPanelOpen)
  // Once the map is up, a phone's sheet steps down to its peek detent so the
  // map is what you look at, not the form that switched it on.
  const mapOnKey = useGeoStore((s) => (s.mapMode === 'on' ? 'on' : null))
  /**
   * Which Advanced tab is showing. Four (now five) tabs make the whole option
   * space visible at a glance and keep each body short — the old single column
   * was ~1500px of scroll in a 304px well.
   */
  const [tab, setTab] = useState<AdvancedTabId>('base')
  const close = (): void => setPanelOpen(false)
  const boundary = { message: t('panel.sectionFailed'), retryLabel: t('panel.sectionRetry') }
  const [bodyEl, setBodyEl] = useState<HTMLDivElement | null>(null)
  const compact = useShortRoom(bodyEl, COMPACT_BELOW_PX)
  const scrollBody = compact ? 'border-t border-[var(--border)]' : 'border-t border-[var(--border)] flex-1 overflow-y-auto overscroll-contain'

  // A sub-flow takes the whole body — one question at a time, with a way back.
  const flow = ctl.flow
  const sheet: React.ReactNode =
    editing ? <PlacementEditor />
    : flow?.kind === 'crs' ? <CrsStep key={flow.epsg} epsg={flow.epsg} />
    : flow?.kind === 'manual' ? <ManualStep />
    : flow?.kind === 'terms' ? <TermsSheet />
    : flow?.kind === 'custom' ? <CustomSourceSheet />
    : null

  return (
    <GeoControllerProvider value={ctl}>
      <MapOverlays viewerApiRef={viewerApiRef} />
      <MapObjectCard viewerApiRef={viewerApiRef} canEdit={panel} />

      <ViewportPanel
        id="map"
        open={panel && panelOpen}
        onClose={close}
        label={t('panel.title')}
        mobile="sheet"
        // Peek: header + the map's on/off and where-am-I strip, map in view.
        peek
        collapseKey={mapOnKey}
        widthPx={panelMode === 'advanced' ? 352 : 332}
        anchor="top"
      >
        <PanelHeader onClose={close} />
        {/* Pinned chrome above a scrolling body — while there is room for it.
            On a short viewport (a laptop with the validation drawer open, a
            phone in landscape) the pinned part alone could fill the card and
            leave the body unreachable, so the whole thing becomes one scroller
            and only the tab bar stays stuck. */}
        <div
          ref={setBodyEl}
          className={`flex-1 min-h-0 flex flex-col ${compact ? 'overflow-y-auto overscroll-contain' : ''}`}
        >
          <SectionBoundary {...boundary}>
            <MapHero />
          </SectionBoundary>
          <SectionBoundary {...boundary}>
            <SceneStatus />
          </SectionBoundary>

          {sheet ? (
            <div className={scrollBody}>
              <SectionBoundary {...boundary}>{sheet}</SectionBoundary>
            </div>
          ) : panelMode === 'basic' ? (
            <div className={scrollBody}>
              <SectionBoundary {...boundary}>
                <QuickSetup />
              </SectionBoundary>
            </div>
          ) : (
            <>
              <div className={`${SECTION_X} -mt-1 pb-1.5 shrink-0 empty:hidden`}>
                <SceneFootnote />
              </div>
              <AdvancedTabs tab={tab} onTab={setTab} scroll={!compact} />
            </>
          )}
        </div>
      </ViewportPanel>

      <ConsentDialog />
    </GeoControllerProvider>
  )
}
