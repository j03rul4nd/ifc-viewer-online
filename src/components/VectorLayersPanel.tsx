// ─── VectorLayersPanel ────────────────────────────────────────────────────────
// "Data layers": connect GeoJSON files, GeoJSON URLs and WFS feature types, and
// style what came in — routes, zones, areas with height, points.
//
// Loaded via React.lazy. Everything spatial goes through lib/layers/vector-runner,
// which places every layer against the scene's one geographic anchor.

import React, { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { TmbArrivals } from './TmbPanels'
import { FeatureHistory } from './FeatureHistory'
import { exportIndices, toGeoJsonFile, toCsvFile } from '../lib/layers/layer-export'
import { groupIndexOf } from '../lib/layers/style-groups'
import { tmbStopCode } from '../lib/layers/tmb'
import { ViewportPanel } from './ViewportPanel'
import { LAYER_FILE_ACCEPT } from '../lib/loading/drop-routing'
import { useVectorLayerStore, trackWait, hostLabel, type VectorLayer } from '../stores/vectorLayerStore'
import { useSceneAnchorStore } from '../stores/sceneAnchorStore'
import { useGeoStore } from '../stores/geoStore'
import { toast } from '../stores/toastStore'
import { confirmExternalData, hostsIn, layersSetupHosts } from '../lib/privacy/external-data'
import {
  attachVectorHost, addFileLayer, addGeoJsonUrl, addGeoJsonText, loadWfsCapabilities, addWfsLayer,
  frameVectorLayer, removeVectorLayer, layerDistanceKm, pickVectorAt, restoreVectorLayers, addSimulatedLiveLayer, followFeature,
  exportLayersFile, importLayersFile, importLayersFromUrl, importLayersSession, isLayersFile, layerRows,
} from '../lib/layers/vector-runner'
import { flattenProperties } from '../lib/twin/flatten-props'
import { TwinSearch } from './TwinSearch'
import { LayerStyleEditor } from './LayerStyleEditor'
import { PresetSources, LiveControls, ProxySetting, JoinForm } from './LiveSources'
import type { TwinHost } from '../lib/twin/twin-sources'
import { SAMPLE_GEOJSON, SAMPLE_LAYER_NAME } from '../lib/layers/sample-layers'
import { CrsPrompt, LayerPicker, type LayerChoice, type MissingCrs } from './LayerFileImport'
import type { FileLayer } from '../lib/layers/formats/types'
import type { AddResult } from '../lib/layers/vector-runner'
import type { WfsCapabilities } from '../lib/layers/wfs'
import type { HeightMode } from '../lib/layers/geojson'
import { isUntouched } from '../lib/coordination-datum'
import type { ViewerAPI } from '../lib/viewer'
import { useSceneStore } from '../stores/sceneStore'
import { placementFromExtraction } from '../lib/geo/placement'
import type { AnchorPairing } from '../lib/layers/layer-anchor'
import { FieldValue } from './FieldValue'

interface Props {
  viewerApiRef: React.RefObject<ViewerAPI | null>
  onClose: () => void
}

const RADII = [250, 500, 1000, 2000, 5000]

const inputCls =
  'w-full min-w-0 px-2 py-1.5 max-md:py-2.5 rounded-[7px] text-[11px] max-md:text-[13px] bg-[var(--surface-2)] border border-[var(--border)] text-[var(--text)] placeholder:text-[var(--text-faint)] focus:outline-none focus:border-[var(--accent)]'
const btnCls =
  'shrink-0 px-2.5 py-1.5 max-md:py-2.5 rounded-[7px] text-[11px] max-md:text-[13px] font-medium border border-[var(--border)] text-[var(--text)] hover:bg-[var(--surface-2)] hover:border-[var(--accent)] transition-colors disabled:opacity-40'


/**
 * A loaded model's own georeference as a lat/lon ↔ scene pairing, the active
 * model first — what data layers line up with while the map is off. The same
 * resolution the map uses for satellites (App: setSatelliteResolver).
 */
function georefPairing(api: ViewerAPI | null): AnchorPairing | null {
  if (!api) return null
  const { models, activeModelId } = useSceneStore.getState()
  const georefs = useGeoStore.getState().georefByModel
  // One that stands as drawn first: the scene is turned like its file, not like
  // a model drawn beside it. Among those, the active one.
  const moved = new Set(models.filter((m) => !isUntouched(api.getModelTransform(m.id))).map((m) => m.id))
  const order = [...models].sort((a, b) => Number(moved.has(a.id)) - Number(moved.has(b.id)) || Number(b.id === activeModelId) - Number(a.id === activeModelId))
  for (const m of order) {
    const g = georefs[m.id]
    const b = api.getModelBounds(m.id)
    if (!g || !b) continue
    const r = placementFromExtraction(g, b)
    if (!r.ok) continue
    // No map plane while the map is off: the file's stated elevation has
    // nothing to be measured against, so the ground is the model's floor.
    return { placement: { ...r.value, heightOffsetM: 0 }, scene: { x: b.center.x, z: b.center.z }, floorY: b.center.y - b.size.y / 2 }
  }
  return null
}

export default function VectorLayersPanel({ viewerApiRef, onClose }: Props) {
  const { t } = useTranslation('layers')
  const { t: tc } = useTranslation('common')
  const open = useVectorLayerStore((s) => s.panelOpen)
  const layers = useVectorLayerStore((s) => s.layers)
  const scrollRef = useRef<HTMLDivElement>(null)
  // "Add data" starts open only when there is nothing yet; after that it is the user's call.
  const [addOpen, setAddOpen] = useState(() => useVectorLayerStore.getState().layers.length === 0 && !useVectorLayerStore.getState().restorePending)
  // A feature picked in the scene: bring its card (top of the panel) into view.
  const selectedKey = useVectorLayerStore((s) => (s.selected ? `${s.selected.layerId}|${s.selected.featureIndex}` : ''))
  useEffect(() => {
    if (selectedKey) scrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' })
  }, [selectedKey])
  const anchor = useSceneAnchorStore((s) => s.anchor)
  const placement = useGeoStore((s) => s.placement)
  const fileRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [url, setUrl] = useState('')
  const [wfsUrl, setWfsUrl] = useState('')
  const [caps, setCaps] = useState<WfsCapabilities | null>(null)
  const [wfsType, setWfsType] = useState('')
  const [radius, setRadius] = useState(1000)
  const [expanded, setExpanded] = useState<string | null>(null)
  const [choices, setChoices] = useState<LayerChoice[]>([])
  const [missingCrs, setMissingCrs] = useState<MissingCrs[]>([])

  // The runner lives as long as the panel's chunk; layers keep rendering when
  // the panel is closed because the component stays mounted (open just hides).
  useEffect(() => attachVectorHost({
    getSystem: () => {
      const v = viewerApiRef.current
      return v ? v.getVectorLayers() : Promise.reject(new Error('no viewer'))
    },
    getModelBounds: () => viewerApiRef.current?.getModelBounds() ?? null,
    mapGroundAt: (x, z) => viewerApiRef.current?.mapGroundAt(x, z) ?? null,
    mapLevelY: (m) => viewerApiRef.current?.mapLevelY(m) ?? null,
    getMapAnchor: () => viewerApiRef.current?.mapAnchor() ?? null,
    getGeorefAnchor: () => georefPairing(viewerApiRef.current),
  }), [viewerApiRef])

  // Dropped .geojson files, the Add data hub's picks and the layers saved on
  // this device are taken over here, AFTER the runner is attached — so they
  // anchor against the model. Queued files go through onFiles, so a shared
  // layer setup picked from the hub imports as a setup, as from this panel.
  const pendingCount = useVectorLayerStore((s) => s.pendingFiles.length)
  useEffect(() => {
    if (pendingCount === 0) return
    onFiles(useVectorLayerStore.getState().takePendingFiles())
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingCount])
  useEffect(() => {
    const setup = useVectorLayerStore.getState().setupUrl
    if (setup) {
      useVectorLayerStore.getState().setSetupUrl(null)
      // A link's layers live on other servers: the visitor is asked first
      // (lib/privacy/external-data). A setup on another server is named itself
      // (the servers it lists are known only once it has been read, from
      // there); one on this site is read first and its servers listed.
      void (async () => {
        const foreign = hostsIn(new URL(setup, location.href).href)
        let text: string | null = null
        let hosts = foreign
        if (foreign.length === 0) {
          try {
            const res = await fetch(setup)
            if (res.ok) { text = await res.text(); hosts = await layersSetupHosts(JSON.parse(text)) }
          } catch { /* the importer reports a bad setup */ }
        }
        const accepted = await confirmExternalData(foreign.length ? 'layersUrl' : 'layers', hosts)
        if (!accepted) { toast(tc('externalData.skipped'), 'info'); return }
        const body = text
        void run(async () => reportImport(body !== null ? await importLayersSession(body) : await importLayersFromUrl(setup)), setup)
      })()
      return
    }
    if (!useVectorLayerStore.getState().restorePending) return
    useVectorLayerStore.getState().setRestorePending(false)
    void restoreVectorLayers().then(({ failed, problems }) => {
      if (failed > 0) toast(t('restore.failed', { count: failed }) + ' ' + describeProblems(problems), 'warning', { duration: 12000 })
    })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // A scene document's layers arrive as text once its models are in (App);
  // taken whenever they are set, not only at mount.
  const setupText = useVectorLayerStore((s) => s.setupText)
  useEffect(() => {
    // Taken from the store, not the render's value: an effect that runs twice
    // (StrictMode, a re-render before the clear lands) must import it once.
    const text = useVectorLayerStore.getState().setupText
    if (!text) return
    useVectorLayerStore.getState().setSetupText(null)
    // Asked for already: the scene's question (App) covered its layers.
    // Several servers at once (a scene's presets): the hint says only how long.
    void run(async () => reportImport(await importLayersSession(text)), null)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setupText])

  // Click a route, zone or point to read its attributes. Never swallows the
  // click: the IFC selection behind it still happens, the two just coexist.
  useEffect(() => {
    const canvas = viewerApiRef.current?.getCanvas()
    if (!canvas) return
    let down: { x: number; y: number } | null = null
    const onDown = (e: PointerEvent): void => { down = { x: e.clientX, y: e.clientY } }
    const onClick = (e: MouseEvent): void => {
      // An orbit drag ends in a click too; only a still click picks.
      if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 4) return
      void pickVectorAt(e.clientX, e.clientY)
    }
    canvas.addEventListener('pointerdown', onDown, true)
    canvas.addEventListener('click', onClick)
    return () => {
      canvas.removeEventListener('pointerdown', onDown, true)
      canvas.removeEventListener('click', onClick)
    }
  }, [viewerApiRef])

  const twinHost = React.useMemo<TwinHost>(() => ({
    getModelBounds: (id) => viewerApiRef.current?.getModelBounds(id) ?? null,
    getCloudBounds: (id) => {
      const b = viewerApiRef.current?.peekPointClouds()?.getBounds(id)
      return b ? { min: b.min, max: b.max } : null
    },
    getElementsDetail: (ids, modelId) => {
      const v = viewerApiRef.current
      return v ? v.getElementsDetail(ids, modelId) : Promise.resolve([])
    },
    selectIfcElement: (modelId, expressId) => {
      const v = viewerApiRef.current
      if (!v) return
      v.selectElement(expressId, modelId)
      v.focusElement(expressId, modelId)
    },
  }), [viewerApiRef])

  const report = (r: { ok: true; id: string } | { ok: false; errorKey: string }, frame = true): void => {
    if (!r.ok) { toast(t(r.errorKey as never), 'error'); return }
    if (frame) setTimeout(() => void frameVectorLayer(r.id), 200)
  }

  /**
   * `server`: the URL being waited on, so the panel can say who is slow once
   * it takes a while; null when several are (the hint then says only how long);
   * omitted for local work, which never waits on anyone.
   */
  const run = async (fn: () => Promise<void>, server?: string | null): Promise<void> => {
    setBusy(true)
    try { await (server === undefined ? fn() : trackWait(hostLabel(server), fn())) } finally { setBusy(false) }
  }

  const onFiles = (files: FileList | readonly File[]): void => void run(async () => {
    const data: File[] = []
    for (const f of Array.from(files)) {
      // A shared layer setup (exported from here) opens as layers, not as data.
      if (/\.json$/i.test(f.name) && f.size < 20_000_000) {
        const text = await f.text()
        if (isLayersFile(text)) { reportImport(await importLayersFile(text)); continue }
      }
      data.push(f)
    }
    const { readLayerFiles } = await import('../lib/layers/layer-files')
    for (const r of await readLayerFiles(data)) {
      const file = { name: r.name, size: r.size }
      if (r.kind === 'error') toast(`${r.name}: ${t(r.errorKey as never)}`, 'error')
      else if (r.kind === 'text') {
        const add = (crs: string | null): AddResult => addGeoJsonText(r.name, r.text, { type: 'file', ...file }, crs)
        place(r.name, add)
      } else if (r.layers.length > 1) setChoices((c) => [...c, { file: r.name, size: r.size, layers: r.layers }])
      else addLayers(r.layers, file)
    }
  })

  /** Add now, or ask for the coordinate system when that is all that is missing. */
  const place = (name: string, add: (crs: string | null) => AddResult): void => {
    const r = add(null)
    if (!r.ok && (r.errorKey === 'error.unknownCrs' || r.errorKey === 'error.projectedWithoutCrs')) {
      setMissingCrs((m) => [...m, { name, add: (crs) => { const again = add(crs); if (again.ok) report(again); return again.ok } }])
    } else report(r)
  }

  const addLayers = (list: FileLayer[], file: { name: string; size: number }): void => {
    for (const l of list) {
      place(l.name, (crs) => addFileLayer(l, file, crs))
      if (l.truncated) toast(t('import.truncated', { name: l.name, shown: l.features.length.toLocaleString(), total: (l.features.length + l.truncated).toLocaleString() }), 'warning', { duration: 12000 })
    }
  }

  /** "Metro lines: TMB needs your own keys…" — which layer failed, and why, for up to three. */
  const describeProblems = (ps: Array<{ name: string; errorKey: string }>): string => {
    const shown = ps.slice(0, 3).map((p) => `${p.name}: ${t(p.errorKey as never)}`)
    return shown.join(' · ') + (ps.length > 3 ? ` (+${ps.length - 3})` : '')
  }

  const reportImport = (r: Awaited<ReturnType<typeof importLayersFile>>): void => {
    if (!r.ok) { toast(t(r.errorKey as never), 'error'); return }
    toast(t('share.imported', { n: r.restored }) + (r.failed ? ' ' + t('share.importFailed', { n: r.failed }) + ' ' + describeProblems(r.problems) : ''),
      r.failed ? 'warning' : 'success', r.failed ? { duration: 12000 } : undefined)
  }

  const exportSetup = (): void => {
    const r = exportLayersFile()
    const url = URL.createObjectURL(new Blob([r.json], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `data-layers-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    toast(t('share.exported', { n: r.layers }) + (r.secretsRemoved ? ' ' + t('share.secretsRemoved', { n: r.secretsRemoved }) : ''), 'success')
  }

  const anchorLabel = anchor
    ? t('anchor.by', { label: anchor.label, source: t(`anchor.source.${anchor.source}` as never) })
    : placement ? t('anchor.map') : t('anchor.none')

  return (
    <ViewportPanel
      id="layers"
      open={open}
      onClose={onClose}
      label={t('title')}
      mobile="sheet"
      peek
      widthPx={310}
      anchor="top"
    >
      {/* Title + close on every viewport: the rail icon and Escape are not the only way out. */}
      <div className="shrink-0 flex items-center gap-2 pl-3.5 pr-1.5 pb-1 md:pt-1.5 md:pl-3 md:pr-1.5">
        <span className="flex-1 text-[14px] md:text-[12.5px] font-semibold text-[var(--text)] truncate">{t('title')}</span>
        <button type="button" onClick={onClose} aria-label={tc('actions.close')}
          className="w-7 h-7 max-md:w-10 max-md:h-10 rounded-[7px] max-md:rounded-[11px] hover:text-[var(--text)] bg-white/[0.05] text-[var(--text-dim)] flex items-center justify-center">
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><path d="M2 2l10 10M12 2L2 12" /></svg>
        </button>
      </div>
      <div ref={scrollRef} className="flex-1 min-h-0 flex flex-col gap-3 p-3 max-md:pt-1 overflow-y-auto overscroll-contain" data-testid="layers-panel">
        {/* One file picker for data and shared setups; outside the foldable section so both always reach it. */}
        <input ref={fileRef} type="file" multiple accept={LAYER_FILE_ACCEPT} className="hidden"
          onChange={(e) => { if (e.target.files?.length) onFiles(e.target.files); e.target.value = '' }} />

        <SlowLoadHint />

        {choices[0] && (
          <LayerPicker key={choices[0].file} choice={choices[0]}
            onAdd={(l) => { addLayers(l, { name: choices[0].file, size: choices[0].size }); setChoices((c) => c.slice(1)) }}
            onCancel={() => setChoices((c) => c.slice(1))} />
        )}
        {missingCrs[0] && <CrsPrompt key={missingCrs[0].name} missing={missingCrs[0]} onDone={() => setMissingCrs((m) => m.slice(1))} />}

        {/* What was just picked in the scene comes first: it is what the user is looking at. */}
        <SelectedFeature />

        {layers.length === 0 && (
          <div className="text-[10px] text-[var(--text-faint)] leading-snug">{t('intro')}</div>
        )}

        <TwinSearch host={twinHost} />

        {/* Layers */}
        {layers.length > 0 && (
          <div className="flex flex-col gap-1.5">
            <div className="text-[11px] font-medium">{t('list.title', { count: layers.length })}</div>
            {layers.map((l) => (
              <LayerRow key={l.id} layer={l} expanded={expanded === l.id}
                onToggleExpand={() => setExpanded(expanded === l.id ? null : l.id)} />
            ))}
          </div>
        )}

        {/* Anchor */}
        <div className="flex items-start gap-1.5 px-2 py-1.5 rounded-[7px] bg-[var(--surface-2)] text-[10px] text-[var(--text-dim)] leading-snug">
          <span aria-hidden>⌖</span><span data-testid="layers-anchor">{anchorLabel}</span>
        </div>

        {/* Adding data: open while there is nothing yet, folded away once there is. */}
        <div className="flex flex-col gap-3 pt-2 border-t border-[var(--border)]" data-testid="layers-add">
          <button className="flex items-center gap-1.5 text-left text-[11px] font-medium text-[var(--text)]" aria-expanded={addOpen}
            onClick={() => setAddOpen(!addOpen)}>
            <span aria-hidden className="text-[var(--text-dim)]">{addOpen ? '▾' : '▸'}</span>{t('add.title')}
          </button>
          {addOpen && (
            <>
              {/* File */}
              <div className="flex flex-col gap-1">
                <button disabled={busy} onClick={() => fileRef.current?.click()}
                  className="w-full px-2 py-2 max-md:py-3 max-md:text-[13px] rounded-[7px] text-[11px] font-medium border border-dashed border-[var(--border-strong)] text-[var(--text-dim)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] transition-colors disabled:opacity-50">
                  {busy ? t('working') : t('file.drop')}
                </button>
                <button disabled={busy} className="text-left text-[10px] text-[var(--accent-text)] hover:underline disabled:opacity-40"
                  onClick={() => report(addGeoJsonText(SAMPLE_LAYER_NAME, JSON.stringify(SAMPLE_GEOJSON), { type: 'url', url: 'sample:passeig-de-gracia', format: 'geojson' }))}>
                  {t('file.sample')}
                </button>
                <button disabled={busy} className="text-left text-[10px] text-[var(--accent-text)] hover:underline disabled:opacity-40"
                  onClick={() => report(addSimulatedLiveLayer(t('file.sampleLiveName')))}>
                  {t('file.sampleLive')}
                </button>
              </div>

              <PresetSources />

              {/* URL */}
              <div className="flex flex-col gap-1 pt-2 border-t border-[var(--border)]">
                <div className="text-[11px] font-medium">{t('url.title')}</div>
                <div className="flex gap-1.5">
                  <input className={inputCls} value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…/data.geojson, .gpkg" />
                  <button className={btnCls} disabled={busy || !url.trim()}
                    onClick={() => void run(async () => { const r = await addGeoJsonUrl(url.trim()); report(r); if (r.ok) setUrl('') }, url.trim())}>
                    {t('url.add')}
                  </button>
                </div>
              </div>

              {/* WFS */}
              <div className="flex flex-col gap-1 pt-2 border-t border-[var(--border)]">
                <div className="text-[11px] font-medium">{t('wfs.title')}</div>
                <div className="flex gap-1.5">
                  <input className={inputCls} value={wfsUrl} onChange={(e) => { setWfsUrl(e.target.value); setCaps(null) }} placeholder="https://…/wfs" />
                  <button className={btnCls} disabled={busy || !wfsUrl.trim()}
                    onClick={() => void run(async () => {
                      const r = await loadWfsCapabilities(wfsUrl.trim())
                      if (!r.ok) { toast(t(r.errorKey as never), 'error'); return }
                      setCaps(r.caps)
                      setWfsType(r.caps.featureTypes.find((f) => f.supportsJson)?.name ?? r.caps.featureTypes[0].name)
                    }, wfsUrl.trim())}>
                    {t('wfs.connect')}
                  </button>
                </div>
                {caps && (
                  <div className="flex flex-col gap-1.5 mt-1">
                    <div className="text-[10px] text-[var(--text-faint)]">{t('wfs.found', { count: caps.featureTypes.length, title: caps.title || wfsUrl })}</div>
                    <select className={inputCls} value={wfsType} onChange={(e) => setWfsType(e.target.value)}>
                      {caps.featureTypes.map((f) => (
                        <option key={f.name} value={f.name}>{f.title}{f.supportsJson ? '' : ` — ${t('wfs.noJson')}`}</option>
                      ))}
                    </select>
                    <div className="flex gap-1.5 items-center">
                      <span className="text-[10px] text-[var(--text-dim)]">{t('wfs.radius')}</span>
                      <select className={inputCls} value={radius} onChange={(e) => setRadius(Number(e.target.value))}>
                        {RADII.map((r) => <option key={r} value={r}>{r >= 1000 ? `${r / 1000} km` : `${r} m`}</option>)}
                      </select>
                      <button className={btnCls} disabled={busy || !wfsType}
                        onClick={() => void run(async () => report(await addWfsLayer(wfsUrl.trim(), caps, wfsType, radius, 5000)), wfsUrl.trim())}>
                        {t('wfs.load')}
                      </button>
                    </div>
                    <div className="text-[10px] text-[var(--text-faint)] leading-snug">{t('wfs.hint')}</div>
                  </div>
                )}
              </div>

              <ProxySetting />
            </>
          )}
        </div>

        {/* Share the setup */}
        <div className="flex flex-col gap-1 pt-2 border-t border-[var(--border)]" data-testid="layers-share">
          <div className="text-[11px] font-medium">{t('share.title')}</div>
          <div className="text-[10px] text-[var(--text-faint)] leading-snug">{t('share.hint')}</div>
          <div className="flex gap-1">
            <button disabled={busy || layers.length === 0} onClick={exportSetup}
              className="flex-1 px-2 py-1 max-md:py-2 rounded-[6px] text-[10px] max-md:text-[12px] font-medium border border-[var(--border)] text-[var(--text)] hover:bg-[var(--surface-2)] hover:border-[var(--accent)] disabled:opacity-40">
              {t('share.export')}
            </button>
            <button disabled={busy} onClick={() => fileRef.current?.click()}
              className="flex-1 px-2 py-1 max-md:py-2 rounded-[6px] text-[10px] max-md:text-[12px] font-medium border border-[var(--border)] text-[var(--text)] hover:bg-[var(--surface-2)] hover:border-[var(--accent)] disabled:opacity-40">
              {t('share.import')}
            </button>
          </div>
        </div>
      </div>
    </ViewportPanel>
  )
}

function LayerRow({ layer, expanded, onToggleExpand }: { layer: VectorLayer; expanded: boolean; onToggleExpand: () => void }) {
  const { t } = useTranslation('layers')
  const store = useVectorLayerStore.getState()
  const d = layer.data
  const far = layerDistanceKm(layer)

  return (
    <div className="rounded-[7px] border border-[var(--border)] px-2 py-1.5" data-testid="layers-row">
      <div className="flex items-center gap-1.5">
        <input type="color" value={layer.style.color} aria-label={t('style.color')}
          onChange={(e) => store.setStyle(layer.id, { color: e.target.value })}
          className="w-5 h-5 shrink-0 rounded cursor-pointer bg-transparent border-0 p-0" />
        <button className="flex-1 min-w-0 text-left" onClick={onToggleExpand}>
          <div className="text-[11px] truncate text-[var(--text)]">{layer.name}</div>
          {d && (
            <div className="text-[10px] text-[var(--text-faint)] truncate">
              {[
                d.counts.line && t('count.lines', { count: d.counts.line }),
                d.counts.polygon && t('count.polygons', { count: d.counts.polygon }),
                d.counts.point && t('count.points', { count: d.counts.point }),
              ].filter(Boolean).join(' · ')}
              {d.sourceCrs !== 'CRS84' ? ` · ${d.sourceCrs}` : ''}
            </div>
          )}
        </button>
        <IconBtn label={layer.visible ? t('action.hide') : t('action.show')}
          onClick={() => store.update(layer.id, { visible: !layer.visible })}>
          {layer.visible ? '◉' : '○'}
        </IconBtn>
        <IconBtn label={t('action.frame')} onClick={() => void frameVectorLayer(layer.id)}>⤢</IconBtn>
        <IconBtn label={t('action.remove')} onClick={() => removeVectorLayer(layer.id)}>✕</IconBtn>
      </div>

      {far !== null && far > 20 && (
        <div className="mt-1 text-[10px] text-[var(--warning,#e9a23b)] leading-snug">{t('warn.far', { km: Math.round(far) })}</div>
      )}

      {expanded && d && (
        <div className="mt-2 flex flex-col gap-2">
          <label className="flex flex-col gap-0.5">
            <span className="text-[10px] text-[var(--text-dim)]">{t('height.title')}</span>
            <select className={inputCls} value={layer.heightMode}
              onChange={(e) => store.update(layer.id, { heightMode: e.target.value as HeightMode })}>
              {(['relative', 'absolute', 'ignore'] as const).map((m) => <option key={m} value={m}>{t(`height.${m}`)}</option>)}
            </select>
            <span className="text-[10px] text-[var(--text-faint)] leading-snug">
              {t(`height.source.${d.heightSource}`, { prop: d.heightProperty ?? '' })}
            </span>
          </label>
          <LiveControls layer={layer} />
          <JoinForm layer={layer} />
          <LayerStyleEditor layer={layer} />
          <LayerDownload layer={layer} />
          {d.skipped > 0 && <div className="text-[10px] text-[var(--text-faint)]">{t('warn.skipped', { count: d.skipped })}</div>}
          {layer.attribution && <div className="text-[10px] text-[var(--text-faint)]">© {layer.attribution}</div>}
        </div>
      )}
    </div>
  )
}

function IconBtn({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick}
      className="w-6 h-6 max-md:w-9 max-md:h-9 shrink-0 rounded-[6px] text-[11px] text-[var(--text-dim)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] flex items-center justify-center">
      {children}
    </button>
  )
}

function Slider({ label, value, min, max, step, unit, onChange }: {
  label: string; value: number; min: number; max: number; step: number; unit?: string; onChange: (v: number) => void
}) {
  return (
    <label className="flex flex-col gap-0.5">
      <span className="flex justify-between text-[10px] text-[var(--text-dim)]">
        <span>{label}</span><span className="font-mono">{unit ? `${value} ${unit}` : value.toFixed(2)}</span>
      </span>
      <input type="range" min={min} max={max} step={step} value={value}
        onChange={(e) => onChange(Number(e.target.value))} className="w-full accent-[var(--accent)]" />
    </label>
  )
}

function SelectedFeature() {
  const { t } = useTranslation('layers')
  const sel = useVectorLayerStore((s) => s.selected)
  const layer = useVectorLayerStore((s) => (s.selected ? s.layers.find((l) => l.id === s.selected!.layerId) : undefined))
  const feature = sel && layer?.data ? layer.data.features[sel.featureIndex] : undefined
  const following = useVectorLayerStore((s) => !!s.following && s.following.layerId === sel?.layerId)
  if (!sel || !layer || !feature) return null
  const rows = flattenProperties(feature.properties)
  const stopCode = tmbStopCode(feature.properties)
  const canFollow = !!layer.live?.enabled && feature.geometry.type === 'point'
  return (
    <div className="rounded-[7px] border border-[var(--accent)] px-2 py-1.5 flex flex-col gap-1" data-testid="layers-selected">
      <div className="flex items-center gap-1.5">
        <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: layer.style.color }} />
        <span className="flex-1 min-w-0 text-[11px] font-medium truncate">{layer.name} · {t(`kind.${feature.geometry.type}`)}</span>
        {canFollow && (
          <button onClick={() => followFeature(layer.id, following ? null : sel.featureIndex)} aria-pressed={following}
            title={t(following ? 'follow.stop' : 'follow.start')}
            className={`shrink-0 px-1.5 py-0.5 rounded-[5px] text-[10px] font-medium border ${following ? 'border-[var(--accent)] bg-[var(--accent)] text-white' : 'border-[var(--border)] text-[var(--text)] hover:border-[var(--accent)]'}`}>
            {following ? '◉ ' : '◎ '}{t(following ? 'follow.on' : 'follow.start')}
          </button>
        )}
        <IconBtn label={t('action.close')} onClick={() => useVectorLayerStore.getState().setSelected(null)}>✕</IconBtn>
      </div>
      {rows.length === 0
        ? <div className="text-[10px] text-[var(--text-faint)]">{t('selected.noProps')}</div>
        : (
          <dl className="grid grid-cols-[minmax(0,40%)_1fr] gap-x-2 gap-y-0.5 max-h-56 overflow-y-auto text-[10px]">
            {rows.slice(0, 200).map((r) => (
              <React.Fragment key={r.path}>
                <dt className="font-mono text-[var(--text-faint)] truncate" title={r.path}>{r.path}</dt>
                <dd className="text-[var(--text)] break-words"><FieldValue text={r.display} /></dd>
              </React.Fragment>
            ))}
          </dl>
        )}
      {stopCode && <TmbArrivals stopCode={stopCode} />}
      {layer.history?.enabled && <FeatureHistory layerId={layer.id} featureIndex={sel.featureIndex} refreshKey={layer.fetchedAt} />}
    </div>
  )
}

/** Take the layer's data out: what the scene shows, as GeoJSON or CSV. */
function LayerDownload({ layer }: { layer: VectorLayer }) {
  const { t } = useTranslation('layers')
  const [onlyVisible, setOnlyVisible] = useState(false)
  // While rewinding, the moment on screen is what gets exported.
  const shown = useVectorLayerStore((s) => (s.timeTravel ? s.historyData[layer.id]?.data ?? layer.data : layer.data))
  const hasGroups = layer.layerStyle.groups.length > 0
  const save = (kind: 'geojson' | 'csv'): void => {
    if (!shown) return
    const rows = layerRows(shown)
    const idx = exportIndices(rows, layer.layerStyle, onlyVisible && hasGroups)
    const names = rows.map((r) => {
      const g = groupIndexOf(r, layer.layerStyle)
      return g < 0 ? '' : layer.layerStyle.groups[g].name
    })
    const text = kind === 'geojson' ? toGeoJsonFile(shown, idx, hasGroups ? names : undefined) : toCsvFile(shown, rows, idx, names)
    const type = kind === 'geojson' ? 'application/geo+json' : 'text/csv;charset=utf-8'
    const url = URL.createObjectURL(new Blob([text], { type }))
    const a = document.createElement('a')
    const stamp = new Date(useVectorLayerStore.getState().timeTravel?.t ?? Date.now()).toISOString().slice(0, 16).replace(/[:T]/g, '-')
    a.href = url
    a.download = `${layer.name.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'layer'}-${stamp}.${kind === 'geojson' ? 'geojson' : 'csv'}`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    toast(t('download.done', { n: idx.length }), 'success')
  }
  const btnCls = 'px-2 py-1 max-md:py-2 rounded-[6px] text-[10px] max-md:text-[12px] font-medium border border-[var(--border)] text-[var(--text)] hover:bg-[var(--surface-2)] hover:border-[var(--accent)]'
  return (
    <div className="flex items-center gap-1.5 flex-wrap pt-1.5 border-t border-[var(--border)] text-[10px]" data-testid="layer-download">
      <span className="text-[var(--text-dim)]">{t('download.title')}</span>
      <button className={btnCls} onClick={() => save('geojson')}>GeoJSON</button>
      <button className={btnCls} onClick={() => save('csv')}>CSV</button>
      {hasGroups && (
        <label className="flex items-center gap-1 text-[var(--text-dim)]">
          <input type="checkbox" checked={onlyVisible} onChange={(e) => setOnlyVisible(e.target.checked)} />{t('download.onlyVisible')}
        </label>
      )}
    </div>
  )
}

/**
 * "Waiting for ovc.catastro.meh.es… 9 s": some public servers take 10-15 s to
 * answer, and a silent '…' for that long reads as a hang. Only after 2 s, and
 * only for loads the user started (background live refreshes never show it).
 *
 * The counter is for the eye only: a screen reader gets one announcement per
 * wait from a live region that is always mounted (one inserted together with
 * its text is often not read at all), not a new one every second.
 */
function SlowLoadHint() {
  const { t } = useTranslation('layers')
  const waiting = useVectorLayerStore((s) => s.waiting)
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!waiting) return
    setNow(Date.now())
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [waiting])
  const s = waiting ? Math.max(0, Math.floor((now - waiting.since) / 1000)) : 0
  const show = !!waiting && s >= 2
  return (
    <>
      <span role="status" className="sr-only">
        {show ? (waiting.label ? t('wait.announce', { host: waiting.label }) : t('wait.announceGeneric')) : ''}
      </span>
      {show && (
        // Sticky: the button that started the load is usually further down
        // the panel (the URL and WFS forms), and the hint must be in view there.
        <div aria-hidden data-testid="slow-load"
          className="sticky top-0 z-10 flex items-center gap-1.5 px-2 py-1.5 rounded-[7px] border border-[var(--border)] bg-[var(--surface-2)] shadow-sm text-[10px] text-[var(--text-dim)]">
          <span className="w-2 h-2 rounded-full bg-[var(--accent)] animate-pulse" />
          <span className="flex-1 min-w-0 truncate">
            {waiting.label ? t('wait.server', { host: waiting.label, s }) : t('wait.generic', { s })}
          </span>
        </div>
      )}
    </>
  )
}
