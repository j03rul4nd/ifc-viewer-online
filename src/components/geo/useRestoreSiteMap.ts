// ─── useRestoreSiteMap ────────────────────────────────────────────────────────
// A site report is made on the map. When the page reloads with the same model,
// the stored project brings the map back by itself — without a prompt, and
// only where the usage-mode rules allow it (full viewer, not an embed, not
// client mode, only offered after a page that died, consent already given, not on iPhone/iPad where
// a reload can be Safari dropping the tab for memory).
// Turning the map off by hand clears the wish for that project.

import { useEffect, useRef } from 'react'
import { useGeoStore } from '../../stores/geoStore'
import { showOrOffer } from '../../lib/geo/map-offer'
import { useModelStore } from '../../stores/modelStore'
import { useValidationStore } from '../../stores/validationStore'
import { useUIStore } from '../../stores/uiStore'
import { isEmbedded } from '../../lib/url-params'
import { isAppleTouch } from '../../lib/platform'
import { findSiteGuid, loadSiteProject, setSiteProjectMapOn, shouldRestoreSiteMap, siteProjectKey } from '../../lib/site-report/project-store'
import type { GeoController } from './useGeoController'

export function useRestoreSiteMap(ctl: GeoController): void {
  const fileName = useModelStore((s) => s.modelInfo?.fileName ?? null)
  const tree = useValidationStore((s) => s.spatialTree)
  const siteGuid = findSiteGuid(tree)
  const key = fileName && tree.length ? siteProjectKey(fileName, siteGuid) : null
  const mapMode = useGeoStore((s) => s.mapMode)
  const tried = useRef<string | null>(null)
  const prevMode = useRef(mapMode)
  const showRef = useRef(ctl.showOnMap)
  showRef.current = ctl.showOnMap

  // On load: bring the map back once per model.
  useEffect(() => {
    if (!key || tried.current === key) return
    // No cancel-on-cleanup: under StrictMode the effect runs twice and the
    // guard above would then skip the only live run. The checks below are
    // re-read at resolve time, so a late answer is still safe.
    tried.current = key
    void loadSiteProject(key).then((saved) => {
      if (useModelStore.getState().modelInfo?.fileName !== fileName) return
      const g = useGeoStore.getState()
      if (shouldRestoreSiteMap({
        saved, consentGiven: g.consentGiven, mapMode: g.mapMode, embedded: isEmbedded(),
        clientMode: useUIStore.getState().clientMode, safeMapSession: false,
        appleTouch: isAppleTouch(),
      })) showOrOffer(() => { void showRef.current() })
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  // The user turned the map off: do not bring it back on the next reload.
  useEffect(() => {
    const was = prevMode.current
    prevMode.current = mapMode
    if (key && was === 'on' && mapMode === 'off') void setSiteProjectMapOn(key, false)
    if (key && was !== 'on' && mapMode === 'on') void setSiteProjectMapOn(key, true)
  }, [mapMode, key])
}
