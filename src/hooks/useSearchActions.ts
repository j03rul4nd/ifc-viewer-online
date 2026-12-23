// ─── useSearchActions ─────────────────────────────────────────────────────────
// What happens when a row of the search box is chosen. Every action goes
// through the door its own button uses (a store setter, an App handler, the
// panel command bus), so the search box adds a way in and no second behaviour.

import { useRef } from 'react'
import { refuseWithoutIfc } from '../lib/ifc-availability'
import { useTranslation } from 'react-i18next'
import { useCoverStudioStore } from '../stores/coverStudioStore'
import { useClipStudioStore } from '../stores/clipStudioStore'
import { useClashStore } from '../stores/clashStore'
import { useDrawingStore } from '../stores/drawingStore'
import { useEditorStore } from '../stores/editorStore'
import { useFloodStore } from '../features/flood/store'
import { useGeoStore } from '../stores/geoStore'
import { usePresentationStore } from '../stores/presentationStore'
import { useSearchStore } from '../stores/searchStore'
import { useSolarStore } from '../stores/solarStore'
import { useSteelStore } from '../stores/steelStore'
import { toast } from '../stores/toastStore'
import { useTwinDeviceStore } from '../stores/twinDeviceStore'
import { useUIStore } from '../stores/uiStore'
import { useValidationStore } from '../stores/validationStore'
import { useVectorLayerStore } from '../stores/vectorLayerStore'
import { useVideoStore } from '../stores/videoStore'
import { useTheme } from '../theme'
import { expandWithDecomp } from '../lib/visibility'
import { MAP_CONSENT_DECLINED, type SdkSiteCommand, type SdkSolarCommand } from '../lib/event-bus'
import type { CommandId } from '../lib/command-search/commands'
import type { SearchAction, Target } from '../components/search/rows'
import type { SelectedInfo } from '../types'

export interface SearchHost {
  selected: SelectedInfo | null
  openUpload: () => void
  openDemos: () => void
  openAddData: () => void
  openExport: () => void
  openEmbed: () => void
  openShareScene: () => void
  openIds: () => void
  openCompare: () => void
  openHelp: () => void
  openSketch: () => void
  validate: () => void
  resetCamera: () => void
  cameraPreset: (p: 'top' | 'front') => void
  showAll: () => void
  /** Category filter (`IFCSPACE`…) without touching the rest of it. */
  unhideClasses: (classes: readonly string[]) => void
  isolate: (targets: Target[]) => void
  goToElement: (expressId: number, modelId: string) => void
  openIfcUrl: (url: string) => void
  site: (cmd: Omit<SdkSiteCommand, 'done'>) => Promise<unknown>
  solar: (cmd: Omit<SdkSolarCommand, 'done'>) => Promise<unknown>
}

export function useSearchActions(host: SearchHost): (action: SearchAction) => void {
  const { t, i18n } = useTranslation('search')
  const theme = useTheme()
  // The box runs the action a tick after it closes: read what is current then.
  const ref = useRef({ host, t, theme })
  ref.current = { host, t, theme }

  return useRef((action: SearchAction): void => {
    const { host: h, t: tr, theme: th } = ref.current
    const ui = useUIStore.getState()
    const failed = (err: unknown): void => {
      const reason = err instanceof Error ? err.message : String(err)
      if (reason !== MAP_CONSENT_DECLINED) toast(tr('failed', { reason }), 'error')
    }
    const openMap = (): void => useGeoStore.getState().setPanelOpen(true)
    // A map that cannot start says why, and what to do, in its own panel.
    const site = (cmd: Omit<SdkSiteCommand, 'done'>): void => { openMap(); void h.site(cmd).catch(() => undefined) }

    const commands: Record<CommandId, () => void> = {
      openIfc: h.openUpload, addData: h.openAddData, demos: h.openDemos, pointCloud: h.openAddData, mesh3d: h.openAddData,
      gisLayers: () => useVectorLayerStore.getState().setPanelOpen(true),
      liveData: () => useTwinDeviceStore.getState().setPanelOpen(true),
      video3d: () => useVideoStore.getState().setPanelOpen(true),
      validate: () => { ui.setValidationPanelOpen(true); h.validate() },
      issues: () => { useValidationStore.getState().setFilters({ ruleIds: [], search: '' }); ui.setValidationPanelOpen(true) },
      issues3d: () => { if (!useValidationStore.getState().validationMode) useValidationStore.getState().toggleValidationMode() },
      ids: h.openIds, compare: h.openCompare,
      clash: () => useClashStore.getState().setOpen(true),
      // These carry their data in the row (fix requests, forms); reached only when there is nothing to fill in.
      fixSafe: () => ui.setValidationPanelOpen(true), fixGeoref: () => ui.setValidationPanelOpen(true), fixProxy: () => ui.setValidationPanelOpen(true),
      fixQuantities: () => ui.setValidationPanelOpen(true), fixNames: () => ui.setValidationPanelOpen(true), rename: () => undefined, placeAt: openMap,
      showAll: h.showAll, resetCamera: h.resetCamera,
      viewTop: () => h.cameraPreset('top'), viewFront: () => h.cameraPreset('front'),
      tree: () => ui.setTreeVisible(true),
      properties: () => { ui.setPendingSidebarTab('props'); ui.setSidebarExpanded(true) },
      quantities: () => { ui.setPendingSidebarTab('qty'); ui.setSidebarExpanded(true) },
      legend: () => ui.openSidebarLegend(),
      scene: () => ui.setScenePanelOpen(true),
      undo: () => useEditorStore.getState().undo(),
      theme: () => th.setMode(th.mode === 'dark' ? 'light' : 'dark'),
      measure: () => ui.setMeasurementPanelOpen(true),
      section: () => ui.setClipPanelOpen(true),
      plans: () => ui.setPlansPanelOpen(true),
      drawings: () => useDrawingStore.getState().setPanelOpen(true),
      steel: () => useSteelStore.getState().setOpen(true),
      sketch: h.openSketch,
      map: openMap, basemap: () => { useGeoStore.getState().setPanelMode('advanced'); openMap() },
      mapSource: () => { openMap(); void h.site({ customSource: '' }).catch(failed) },
      sun: () => useSolarStore.getState().setPanelOpen(true),
      flood: () => useFloodStore.getState().setPanelOpen(true),
      export: h.openExport, embed: h.openEmbed, shareScene: h.openShareScene,
      client: () => ui.setClientMode(true),
      tour: () => usePresentationStore.getState().setRecording(true),
      clip: () => useClipStudioStore.getState().openStudio(),
      cover: () => useCoverStudioStore.getState().setOpen(true),
      shortcuts: h.openHelp,
      guides: () => { window.open(i18n.language.startsWith('en') ? '/blog/' : `/${i18n.language.split('-')[0]}/blog/`, '_blank', 'noopener') },
      claude: () => { window.open('/blog/ifc-mcp-server-claude-bim-3d-viewer/', '_blank', 'noopener') },
    }

    /** Per model, with the parts of what has parts: hiding a stair hides its flights. */
    const byModel = (targets: readonly Target[]): Map<string, number[]> => {
      const maps = useValidationStore.getState().decompMaps
      const out = new Map<string, Set<number>>()
      for (const x of targets) {
        let set = out.get(x.modelId)
        if (!set) out.set(x.modelId, set = new Set())
        for (const id of expandWithDecomp(x.expressId, maps[x.modelId])) set.add(id)
      }
      return new Map([...out].map(([m, ids]) => [m, [...ids]]))
    }

    switch (action.type) {
      case 'command': commands[action.id](); break
      case 'elements': {
        const groups = byModel(action.targets)
        if (action.op === 'isolate') {
          h.unhideClasses(action.classes)
          h.isolate([...groups].flatMap(([modelId, ids]) => ids.map((expressId) => ({ modelId, expressId }))))
        } else {
          if (action.op === 'show') h.unhideClasses(action.classes)
          for (const [modelId, ids] of groups) ui.setElementsVisible(ids, action.op === 'show', modelId)
        }
        break
      }
      case 'element':
        h.goToElement(action.expressId, action.modelId)
        ui.setPendingSidebarTab('props'); ui.setSidebarExpanded(true)
        break
      case 'sun':
        useSolarStore.getState().setPanelOpen(true)
        void h.solar({ active: true, date: action.date ?? undefined, time: action.time ?? undefined }).catch(() => undefined)
        break
      case 'place': site({ placeAt: { lat: action.lat, lon: action.lon } }); break
      case 'basemap': site({ basemap: action.id, enabled: true }); break
      case 'openUrl':
        if (action.target === 'ifc') h.openIfcUrl(action.url)
        else if (action.target === 'map') { openMap(); void h.site({ customSource: action.url }).catch(failed) }
        else {
          useVectorLayerStore.getState().setPanelOpen(true)
          void import('../lib/layers/vector-runner').then((m) => m.addGeoJsonUrl(action.url)).then((r) => {
            if (!r.ok) toast(i18n.getFixedT(null, 'layers')(r.errorKey as never), 'error')
          }).catch(failed)
        }
        break
      case 'layer':
        useVectorLayerStore.getState().setPanelOpen(true)
        void import('../lib/layers/vector-runner').then((m) => m.frameVectorLayer(action.id)).catch(failed)
        break
      case 'issues':
        useValidationStore.getState().setFilters({ ruleIds: action.ruleIds, search: '' })
        ui.setValidationPanelOpen(true)
        break
      case 'fix':
        ui.setValidationPanelOpen(true)
        useSearchStore.getState().requestFix(action.request)
        break
      case 'rename': {
        const s = h.selected
        if (!s || refuseWithoutIfc(s.modelId)) break
        const expressId = Number(s.id)
        const pending = useEditorStore.getState().diffs.filter((d) => d.type === 'RENAME' && d.expressId === expressId && d.field === 'Name').pop()
        useEditorStore.getState().addCommand({
          id: crypto.randomUUID(), timestamp: Date.now(), modelId: s.modelId,
          description: `Rename Name of #${expressId}: "${s.name}" → "${action.name}"`,
          diffs: [{ type: 'RENAME', expressId, field: 'Name', oldValue: pending?.type === 'RENAME' ? pending.newValue : s.name, newValue: action.name }],
        })
        toast(tr('renamed', { name: action.name }), 'success')
        break
      }
    }
  }).current
}
