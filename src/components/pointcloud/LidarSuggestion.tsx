// ─── "Official LiDAR of this area" ────────────────────────────────────────────
// A calm, dismissible card that appears when the open IFC is located in Spain
// where an official airborne LiDAR dataset exists. One click gets the official
// tile (direct download for ICGC; the CNIG centre in a popup for PNOA, where
// the person solves the captcha themselves); dropping or picking the file crops
// it around the model in a worker and loads it like any georeferenced scan.
// Self-contained on purpose: it does not touch the point cloud panel.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useModelStore } from '../../stores/modelStore'
import { useGeoStore } from '../../stores/geoStore'
import { usePointCloudStore } from '../../stores/pointCloudStore'
import { gridToWgs84, normalizeEpsgCode, resolveCrs } from '../../lib/geo/crs'
import { findLidarOffer, type LidarOffer } from '../../lib/pointcloud/providers/lidar-providers'
import { CROP_BUDGET, CROP_RADII } from '../../lib/pointcloud/providers/lidar-crop'
import { dismissOffer, isDismissed, markShown, projectKey, shouldOffer } from '../../lib/pointcloud/providers/lidar-suggest'
import { setExtraAttributions } from '../../lib/geo/extra-attributions'
import type { GeorefExtraction, GeoPlacement } from '../../lib/geo/geo-types'

/** WGS84 location of the model: placement, then IFC georef (lat/lon or map conversion). */
export function modelLatLon(placement: GeoPlacement | null, georef: GeorefExtraction | null): { lat: number; lon: number } | null {
  if (placement && Number.isFinite(placement.lat) && Number.isFinite(placement.lon)) return { lat: placement.lat, lon: placement.lon }
  if (!georef) return null
  if (georef.lat !== null && georef.lon !== null) return { lat: georef.lat, lon: georef.lon }
  if (georef.eastings !== null && georef.northings !== null && georef.epsgCode) {
    const code = normalizeEpsgCode(georef.epsgCode)
    const crs = code ? resolveCrs(code) : null
    if (crs?.ok) {
      const r = gridToWgs84(crs.value, georef.eastings, georef.northings)
      if (r.ok) return { lat: r.value.lat, lon: r.value.lon }
    }
  }
  return null
}

function isSmallDevice(): boolean {
  try {
    const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory
    return window.matchMedia('(max-width: 768px)').matches || (mem !== undefined && mem <= 4)
  } catch { return false }
}

type Phase = 'idle' | 'waitingFile' | 'cropping' | 'loading' | 'done' | 'error'

export interface LidarSuggestionProps {
  /** Top-level full viewer, not embedded/client/tour/studio/quiet. */
  surfaceOk: boolean
  /** Another dialog is open: do not stack on it. */
  otherModalOpen?: boolean
  /** Come from a project of the workspace: it stays as its small button until somebody presses it. */
  waits?: boolean
}

export default function LidarSuggestion({ surfaceOk, otherModalOpen = false, waits = false }: LidarSuggestionProps) {
  const { t } = useTranslation('lidar')
  const activeModelId = useModelStore((s) => s.activeModelId)
  const fileName = useModelStore((s) => (s.activeModelId ? s.models[s.activeModelId]?.modelInfo.fileName : null) ?? null)
  const placement = useGeoStore((s) => s.placement)
  const georef = useGeoStore((s) => (activeModelId ? s.georefByModel[activeModelId] ?? null : null))
  const cloudCount = usePointCloudStore((s) => s.clouds.length)

  const [radius, setRadius] = useState<number>(CROP_RADII[0])
  const [open, setOpen] = useState(false)
  const [dismissedNow, setDismissedNow] = useState(false)
  const [phase, setPhase] = useState<Phase>('idle')
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [dragOver, setDragOver] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const abortRef = useRef<AbortController | null>(null)

  const loc = useMemo(() => modelLatLon(placement, georef), [placement, georef])
  const offer: LidarOffer | null = useMemo(() => (loc ? findLidarOffer(loc.lat, loc.lon, radius) : null), [loc, radius])
  const project = projectKey(fileName)

  // Unprompted: decide once per (project, offer) appearance.
  useEffect(() => {
    if (!offer) { setOpen(false); return }
    if (!waits && shouldOffer({ surface: surfaceGate(surfaceOk), project, hasOffer: true, otherModalOpen, hasClouds: cloudCount > 0 })) {
      markShown(project)
      setOpen(true)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [offer?.provider.id, project, surfaceOk])

  // The layer panel's "Update from official LiDAR" opens this card on demand.
  useEffect(() => {
    const onOpen = (): void => setOpen(true)
    window.addEventListener('ifc:lidar-offer-open', onOpen)
    return () => window.removeEventListener('ifc:lidar-offer-open', onOpen)
  }, [])

  // Credit stays on screen while a cloud is; cleared once none is left.
  useEffect(() => { if (cloudCount === 0) setExtraAttributions('lidar-offer', null) }, [cloudCount])

  // Back from the download window: point the person straight at the file picker.
  useEffect(() => {
    if (phase !== 'waitingFile') return
    const onFocus = () => inputRef.current?.focus()
    window.addEventListener('focus', onFocus)
    return () => window.removeEventListener('focus', onFocus)
  }, [phase])

  const getFile = useCallback(() => {
    if (!offer) return
    const tile = offer.tiles[0]
    if (offer.provider.access === 'download-link' && tile.url) {
      // Plain navigation download: no CORS involved, the bytes go to the user's disk.
      const a = document.createElement('a')
      a.href = tile.url; a.download = tile.fileName; a.rel = 'noopener'; a.target = '_blank'
      document.body.appendChild(a); a.click(); a.remove()
    } else {
      window.open(offer.provider.portalUrl(tile, loc!.lat, loc!.lon), 'cnig-lidar', 'popup,width=1100,height=800')
    }
    setPhase('waitingFile')
  }, [offer, loc])

  const handleFiles = useCallback(async (files: File[]) => {
    if (!offer) return
    const list = files.filter((f) => /\.(laz|las)$/i.test(f.name))
    if (list.length === 0) { setError(t('error.notLidar')); setPhase('error'); return }
    setError(null)
    setPhase('cropping'); setProgress(0)
    const ctrl = new AbortController(); abortRef.current = ctrl
    try {
      const { cropInWorker } = await import('../../lib/pointcloud/providers/lidar-crop-client')
      const res = await cropInWorker({
        files: list,
        centreE: offer.centre.e, centreN: offer.centre.n,
        radiusM: radius,
        maxPoints: isSmallDevice() ? CROP_BUDGET.mobile : CROP_BUDGET.desktop,
        epsg: Number(offer.centre.epsg.split(':')[1]),
      }, setProgress, ctrl.signal)
      if (res.points === 0) { setError(t('error.empty')); setPhase('error'); return }
      setPhase('loading')
      const base = list[0].name.replace(/\.(laz|las)$/i, '')
      const file = new File([res.las], `${base}-${radius}m.las`, { type: 'application/octet-stream' })
      const { loadPointCloudsOnce } = await import('../../lib/loading')
      await loadPointCloudsOnce([{ source: { type: 'file', file } }], { origin: 'upload', frame: false })
      setExtraAttributions('lidar-offer', [offer.provider.licence.attribution])
      setPhase('done')
      setOpen(false)
    } catch (e) {
      if (e instanceof Error && e.message === 'cancelled') { setPhase('idle'); return }
      setError(t('error.crop')); setPhase('error')
    } finally {
      abortRef.current = null
    }
  }, [offer, radius, t])

  if (!offer || !surfaceOk || dismissedNow || isDismissed(project)) return null
  if (cloudCount > 0 && !open) return null

  const p = offer.provider
  const tile = offer.tiles[0]

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed bottom-20 left-3 z-30 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs text-[var(--text)] shadow-lg hover:border-[var(--border-strong)]"
        aria-label={t('pill.aria')}
        data-testid="lidar-offer-pill"
      >
        {t('pill.label')}
      </button>
    )
  }

  const busy = phase === 'cropping' || phase === 'loading'

  return (
    <div
      role="dialog"
      aria-label={t('title')}
      data-testid="lidar-offer"
      onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => { e.preventDefault(); e.stopPropagation(); setDragOver(false); void handleFiles([...e.dataTransfer.files]) }}
      className={`fixed bottom-20 left-3 right-3 z-30 max-w-sm rounded-xl border bg-[var(--surface)] p-4 text-sm text-[var(--text)] shadow-2xl sm:right-auto ${dragOver ? 'border-[var(--accent)]' : 'border-[var(--border)]'}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-medium text-[var(--text)]">{t('title')}</p>
          <p className="mt-0.5 text-xs text-[var(--text-dim)]">
            {t('meta', { dataset: p.dataset, density: p.densityPtsM2, licence: p.licence.id.replace('-compatible', '') })}
          </p>
        </div>
        <button
          type="button"
          className="-mr-1 -mt-1 rounded p-1 text-[var(--text-dim)] hover:text-[var(--text)]"
          aria-label={t('dismiss')}
          onClick={() => { dismissOffer(project); setDismissedNow(true) }}
        >×</button>
      </div>

      <div className="mt-3 flex items-center gap-2 text-xs">
        <span className="text-[var(--text-dim)]">{t('radius')}</span>
        {CROP_RADII.map((r) => (
          <button
            key={r}
            type="button"
            disabled={busy}
            onClick={() => setRadius(r)}
            className={`rounded-full px-2.5 py-1 ${radius === r ? 'bg-[var(--accent)] text-[var(--accent-contrast)]' : 'border border-[var(--border)] text-[var(--text-dim)] hover:text-[var(--text)]'}`}
          >{t('radiusValue', { m: r })}</button>
        ))}
      </div>

      {p.access === 'portal' && (
        <p className="mt-3 text-xs text-[var(--text-dim)]">{t('pnoaSteps', { sheet: tile.id })}</p>
      )}
      {offer.tiles.length > 1 && (
        <p className="mt-2 text-xs text-[var(--text-faint)]">{t('moreTiles', { count: offer.tiles.length, ids: offer.tiles.map((x) => x.id).join(', ') })}</p>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={getFile}
          className="rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-medium text-[var(--accent-contrast)] hover:opacity-90 disabled:opacity-50"
        >{p.access === 'portal' ? t('openPortal') : t('download', { mb: Math.round((tile.approxBytes ?? 0) / 1048576) })}</button>
        <button
          type="button"
          disabled={busy}
          onClick={() => inputRef.current?.click()}
          className={`rounded-lg px-3 py-1.5 text-xs ${phase === 'waitingFile' ? 'border border-[var(--accent)] text-[var(--accent-text)]' : 'border border-[var(--border)] text-[var(--text)] hover:border-[var(--border-strong)]'} disabled:opacity-50`}
        >{t('chooseFile')}</button>
        <input
          ref={inputRef}
          type="file"
          accept=".laz,.las"
          multiple
          className="sr-only"
          onChange={(e) => { const fs = [...(e.target.files ?? [])]; e.target.value = ''; void handleFiles(fs) }}
        />
      </div>

      {phase === 'waitingFile' && <p className="mt-2 text-xs text-[var(--accent-text)]">{t('waiting')}</p>}
      {busy && (
        <div className="mt-3">
          <div className="h-1 overflow-hidden rounded bg-[var(--border)]">
            <div className="h-full bg-[var(--accent)] transition-[width] duration-300" style={{ width: `${Math.round(progress * 100)}%` }} />
          </div>
          <div className="mt-1 flex justify-between text-xs text-[var(--text-dim)]">
            <span>{phase === 'cropping' ? t('cropping', { m: radius }) : t('loadingCloud')}</span>
            {phase === 'cropping' && <button type="button" className="hover:text-[var(--text)]" onClick={() => abortRef.current?.abort()}>{t('cancel')}</button>}
          </div>
        </div>
      )}
      {error && <p className="mt-2 text-xs text-[var(--warning)]">{error}</p>}
      {phase === 'waitingFile' && dragOver === false && <p className="mt-1 text-[11px] text-[var(--text-faint)]">{t('dropHint')}</p>}
      <p className="mt-3 text-[11px] text-[var(--text-faint)]">{p.licence.attribution}</p>
    </div>
  )
}

function surfaceGate(ok: boolean) {
  // App already computed the surface; feed the gate a surface that passes iff ok.
  return { route: ok ? 'viewer' : 'other', embedded: false, embedParam: false, clientMode: false, tourPlaying: false, studioOpen: false, quiet: false }
}
