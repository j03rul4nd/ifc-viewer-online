// ─── Site report (Advanced → Terrain) ─────────────────────────────────────────
// One click builds the site report (ifcvo.site-report/1): terrain on the chosen
// DEM (worker), official flood + observed surface water, simulated sections
// (flag off ⇒ "not run"), DEM horizon (worker). Exports JSON / CSV / PDF, keeps
// the report with the local project (IndexedDB) and shows Pset_IfcvoSite in the
// properties panel. FREE, no server.

import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useGeoStore } from '../../../stores/geoStore'
import { useModelStore } from '../../../stores/modelStore'
import { useValidationStore } from '../../../stores/validationStore'
import { useGeoCtl } from '../useGeoController'
import { decodeImage } from './FloodOfficialSection'
import { Caption, Hint, Notice } from '../ui'
import { APP_VERSION } from '../../../lib/app-version'
import type { ProviderRef } from '../../../lib/geo/elevation/types'
import type { SpatialNode } from '../../../types'
import { fetchOfficialFlood, ringsAreaM2 } from '../../../lib/geo/flood-official/snczi'
import { sampleGswOccurrence } from '../../../lib/geo/flood-official/jrc-gsw'
import { computeHorizonInWorker } from '../../../lib/solar-analysis/horizon-client'
import { isFloodEnabled } from '../../../features/flood/flag'
import { isHazardEnabled } from '../../../features/hazard/flag'
import { buildSiteReport, SECTION_IDS, type SiteReport, type SiteReportInput } from '../../../lib/site-report/model'
import { computeSiteTerrainInWorker } from '../../../lib/site-report/client'
import { siteReportCsv } from '../../../lib/site-report/csv'
import { collectRoofs, type RoofSourceModel } from '../../../lib/site-report/roof-collect'
import { roofSun } from '../../../lib/site-report/roof-sun'
import { cachedTypicalSky } from '../../../lib/solar-analysis/climate'
import { indexTree } from '../../../lib/clash/collect'
import type { FragmentsGeometrySource } from '../../../lib/geo/footprint/scene-adapter'
import * as THREE from 'three'
import { applySitePsetOverlay, loadSiteProject, saveSiteProject, siteProjectKey } from '../../../lib/site-report/project-store'

function findSiteGuid(nodes: SpatialNode[]): string | null {
  for (const n of nodes) {
    if (n.ifcClass.toUpperCase() === 'IFCSITE' && n.globalId) return n.globalId
    const c = findSiteGuid(n.children ?? [])
    if (c) return c
  }
  return null
}

function download(name: string, blob: Blob): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url; a.download = name
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

const input = 'w-[64px] bg-[var(--surface-2)] border border-[var(--border-strong)] rounded-[6px] px-1.5 h-[24px] text-[10.5px] outline-none focus:border-[var(--accent)]'
const btn = 'text-[11px] px-2 h-[24px] rounded-[6px] border border-[var(--border-strong)] hover:bg-[var(--surface-2)] disabled:opacity-50'

export function SiteReportSection({ dem, onRestoreDem }: {
  /** The elevation source currently chosen in the DEM card (null = automatic). */
  dem: ProviderRef | null
  onRestoreDem: (ref: ProviderRef | null) => void
}) {
  const { t, i18n } = useTranslation('geo')
  const ctl = useGeoCtl()
  const placement = useGeoStore((st) => st.placement)
  const fileName = useModelStore((st) => st.modelInfo?.fileName ?? null)
  const tree = useValidationStore((st) => st.spatialTree)
  const siteGuid = findSiteGuid(tree)
  const key = fileName ? siteProjectKey(fileName, siteGuid) : null
  const [platform, setPlatform] = useState('')
  const [bearing, setBearing] = useState('90')
  const [length, setLength] = useState('120')
  const [report, setReport] = useState<SiteReport | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [restored, setRestored] = useState<string | null>(null)
  const [demNote, setDemNote] = useState(false)
  const abort = useRef<AbortController | null>(null)

  // Restore the saved report, inputs and DEM choice for this model.
  useEffect(() => {
    if (!key) return
    let live = true
    void loadSiteProject(key).then((p) => {
      if (!live || !p) return
      setReport(p.report)
      applySitePsetOverlay(p.report)
      setPlatform(p.inputs.platformZ === null ? '' : String(p.inputs.platformZ))
      setBearing(String(p.inputs.bearingDeg)); setLength(String(p.inputs.lengthM))
      setRestored(p.savedAt)
      // The relief first (the DEM card lives under it), then its source.
      if (p.terrainOn !== undefined && useGeoStore.getState().terrainEnabled !== p.terrainOn) ctl.toggleTerrain(p.terrainOn)
      if (p.dem?.id === 'user-raster') setDemNote(true)
      else if ((p.dem?.id ?? null) !== (dem?.id ?? null)) onRestoreDem(p.dem ? { id: p.dem.id } : null)
    })
    return () => { live = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  const run = async (): Promise<void> => {
    const p = ctl.getGeo()
    if (!p || !placement) return
    abort.current?.abort()
    const ac = new AbortController()
    abort.current = ac
    setBusy(true); setError(null)
    try {
      const geo = await p
      if ((geo.getModelFootprintMethod?.() ?? 'aabb') === 'aabb') await geo.refreshModelFootprints?.().catch(() => undefined)
      const rings = geo.getModelFootprint4326?.() ?? []
      if (!rings.length) { setError(t('floodOfficial.noPlan')); return }
      const platformZ = platform.trim() === '' ? null : Number(platform.replace(',', '.'))
      const bearingDeg = Number(bearing.replace(',', '.')) || 0
      const lengthM = Math.min(5000, Math.max(10, Number(length.replace(',', '.')) || 120))
      const io = { fetch: (u: string, init?: RequestInit) => fetch(u, init), decodeImage }
      const providerId = dem && dem.id !== 'user-raster' ? dem.id : null
      const [terrain, flood, gsw, horizon] = await Promise.all([
        computeSiteTerrainInWorker({ rings4326: rings, provider: dem, platformZ: Number.isFinite(platformZ) ? platformZ : null, bearingDeg, lengthM }, ac.signal)
          .catch((e: unknown) => ({ error: e instanceof Error ? e.message : String(e) })),
        fetchOfficialFlood(rings, io, { signal: ac.signal }).catch(() => null),
        sampleGswOccurrence(rings, { decodeImage }, { signal: ac.signal }).catch(() => null),
        computeHorizonInWorker({ lat: placement.lat, lon: placement.lon, providerId }, ac.signal)
          .catch((e: unknown) => ({ error: e instanceof Error ? e.message : String(e) })),
      ])
      if (ac.signal.aborted) return
      // Sun per roof, with and without the terrain occluder.
      let roofs: SiteReportInput['solarRoofs'] = null
      if (!('error' in horizon)) {
        try {
          const viewer = ctl.viewerApiRef.current
          const o0 = geo.sceneOfLatLon(placement.lat, placement.lon)
          const oN = geo.sceneOfLatLon(placement.lat + 1e-4, placement.lon)
          const oE = geo.sceneOfLatLon(placement.lat, placement.lon + 1e-4)
          if (viewer && o0 && oN && oE) {
            const north = oN.clone().sub(o0).setY(0).normalize(), east = oE.clone().sub(o0).setY(0).normalize()
            const trees = useValidationStore.getState().spatialTrees
            const models: RoofSourceModel[] = viewer.getLoadedModelIds().flatMap((id) => {
              const fm = viewer.getFragmentsModel(id) as (FragmentsGeometrySource & { object: THREE.Object3D }) | null
              if (!fm?.object) return []
              const ids = new Map([...indexTree(trees[id] ?? tree)].map(([k, v]) => [k, { guid: v.guid, name: v.name }]))
              return [{ model: fm, object: fm.object, ids }]
            })
            const list = await collectRoofs(models, east, north)
            roofs = roofSun(list, horizon, placement.lat, placement.lon, new Date().getUTCFullYear() - 1, cachedTypicalSky(placement.lat, placement.lon))
          } else roofs = { error: 'viewer-not-ready' }
        } catch (e) { roofs = { error: e instanceof Error ? e.message : String(e) } }
      } else roofs = { error: horizon.error }
      const year = new Date().getUTCFullYear() - 1
      const inputR: SiteReportInput = {
        appVersion: APP_VERSION,
        model: { name: fileName ?? 'model', siteGuid, georef: { lat: placement.lat, lon: placement.lon, source: placement.source ?? 'manual' } },
        inputs: { platformZ: Number.isFinite(platformZ) ? platformZ : null, profileBearingDeg: bearingDeg, profileLengthM: lengthM, demSourceId: dem?.id ?? 'auto' },
        footprint: {
          polygon4326: rings, areaM2: Math.round(ringsAreaM2(rings) * 10) / 10, method: geo.getModelFootprintMethod?.() ?? 'aabb',
          ...(geo.getModelFootprintReason?.() ? { reason: geo.getModelFootprintReason!()! } : {}),
        },
        terrain,
        floodOfficial: { flood, gsw, error: flood ? undefined : 'service-unavailable' },
        solar: 'error' in horizon ? horizon : { mask: horizon, lat: placement.lat, lon: placement.lon, year },
        solarRoofs: roofs,
        simulated: { flood: isFloodEnabled(), hazard: isHazardEnabled() },
      }
      const r = buildSiteReport(inputR)
      setReport(r)
      applySitePsetOverlay(r)
      if (key) {
        const ok = await saveSiteProject({
          key, savedAt: r.meta.createdAt, report: r,
          dem: dem ? { id: dem.id, label: (dem.params?.meta as { label?: string } | undefined)?.label } : null,
          inputs: { platformZ: r.meta.inputs.platformZ, bearingDeg, lengthM },
          terrainOn: useGeoStore.getState().terrainEnabled,
        })
        setRestored(ok ? null : restored)
      }
    } catch (e) {
      if (!ac.signal.aborted) setError(e instanceof Error ? e.message : String(e))
    } finally {
      if (abort.current === ac) setBusy(false)
    }
  }

  const base = (fileName ?? 'model').replace(/\.[^.]+$/, '')
  const exportJson = (): void => { if (report) download(`${base}-site-report.json`, new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' })) }
  const exportCsv = (): void => { if (report) download(`${base}-site-report.csv`, new Blob([siteReportCsv(report)], { type: 'text/csv;charset=utf-8' })) }
  const exportPdf = async (): Promise<void> => {
    if (!report) return
    const { composeSiteReport } = await import('../../../lib/report/site-report-pdf')
    const blob = await composeSiteReport({ report, locale: i18n.language, t: (k, v) => String(t(k, v as never)) })
    download(`${base}-site-report.pdf`, blob)
  }

  return (
    <div className="flex flex-col gap-1.5 pt-3" data-testid="site-report-section">
      <Caption>{t('siteReport.title')}</Caption>
      {!placement ? <Hint>{t('floodOfficial.needsPlacement')}</Hint> : (
        <>
          <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-[var(--text-faint)]">
            <label className="flex items-center gap-1">{t('siteReport.platform')}
              <input className={input} inputMode="decimal" value={platform} placeholder={t('siteReport.balancedShort')} onChange={(e) => setPlatform(e.target.value)} data-testid="site-report-platform" />
            </label>
            <label className="flex items-center gap-1">{t('siteReport.bearing')}
              <input className={input} inputMode="decimal" value={bearing} onChange={(e) => setBearing(e.target.value)} data-testid="site-report-bearing" />
            </label>
            <label className="flex items-center gap-1">{t('siteReport.length')}
              <input className={input} inputMode="decimal" value={length} onChange={(e) => setLength(e.target.value)} data-testid="site-report-length" />
            </label>
          </div>
          <Hint>{t('siteReport.inputsHint')}</Hint>
          <button type="button" className={`self-start ${btn}`} onClick={() => { void run() }} disabled={busy} data-testid="site-report-run">
            {busy ? t('siteReport.running') : report ? t('siteReport.rerun') : t('siteReport.run')}
          </button>
        </>
      )}
      {error && <Notice tone="danger">{error}</Notice>}
      {demNote && <Notice tone="warn">{t('siteReport.userDemNote')}</Notice>}
      {restored && report && <Hint>{t('siteReport.restored', { date: new Date(restored).toLocaleString(i18n.language) })}</Hint>}
      {report && (
        <div className="flex flex-col gap-1" data-testid="site-report-result">
          <ul className="text-[10px] leading-snug text-[var(--text-dim)]">
            {SECTION_IDS.map((id) => {
              const s = report.sections[id]
              const p = report.sources[s.prov]
              return (
                <li key={id} className="flex items-center gap-1.5" data-testid={`site-report-sec-${id}`}>
                  <span className={`px-1 rounded-[4px] text-[8.5px] font-semibold uppercase ${p.label === 'simulated' ? 'border border-dashed border-[#7b4fb8] text-[#7b4fb8]' : 'text-white'}`}
                    style={p.label === 'simulated' ? undefined : { background: p.label === 'official' ? '#2f7d55' : p.label === 'observed' ? '#3a6fc4' : '#b7791f' }}>
                    {t(`siteReport.label.${p.label}`)}
                  </span>
                  <span className="flex-1 truncate">{t(`siteReport.sec.${id}`)}</span>
                  <span className="text-[var(--text-faint)]">{s.status === 'ok' ? `${s.rows.length}` : t(`siteReport.status.${s.status}`)}</span>
                </li>
              )
            })}
          </ul>
          <div className="flex gap-1.5">
            <button type="button" className={btn} onClick={() => { void exportPdf() }} data-testid="site-report-pdf">PDF</button>
            <button type="button" className={btn} onClick={exportJson} data-testid="site-report-json">JSON</button>
            <button type="button" className={btn} onClick={exportCsv} data-testid="site-report-csv">CSV</button>
          </div>
          <Hint>{t('siteReport.savedLocal')}</Hint>
        </div>
      )}
    </div>
  )
}
