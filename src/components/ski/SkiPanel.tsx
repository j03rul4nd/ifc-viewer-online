// ─── SkiPanel ─────────────────────────────────────────────────────────────────
// The compact panel of the Grandvalira twin (`?scene=grandvalira`): runs and
// lifts to fly along, peak finder, 360 photos, splat hint, lift status from a
// saved snapshot, sector weather and the optional snow-cover overlay. It owns
// the SkiTwin (3D ski layer) and disposes it when the scene goes away.
//
// Desktop: a small card bottom-left. Phone: a "Ski" button opening a sheet.

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Modal } from '../Modal'
import { useTranslation } from 'react-i18next'
import * as THREE from 'three'
import type { ViewerAPI } from '../../lib/viewer'
import { useGeoStore } from '../../stores/geoStore'
import { useVectorLayerStore } from '../../stores/vectorLayerStore'
import { useSceneAnchorStore } from '../../stores/sceneAnchorStore'
import { useIsMobile } from '../../hooks/useIsMobile'
import { usePlan } from '../../hooks/usePlan'
import { MobileSheet } from '../mobile/MobileSheet'
import NotifyMeForm from '../pricing/NotifyMeForm'
import { toast } from '../../stores/toastStore'
import { loadGrandvalira, SKI_ATTRIBUTION, type SkiArea } from '../../lib/ski/ski-data'
import {
  GRANDVALIRA_NDSI_URL, GRANDVALIRA_STATUS_URL, parseNdsiBounds, skiItems, snapshotDate, STATUS_COLORS, SkiTwin,
  type NdsiOverlay, type SkiItem,
} from '../../lib/ski/ski-twin'
import { liftStatusEnabled, normaliseLiftStatus, type LiftRunState, type LiftStatus } from '../../lib/layers/connectors/lift-status'
import { fetchSectorWeather, resolveWeatherProvider, type SectorWeather } from '../../lib/layers/connectors/weather-sector'
import type { WeatherSample } from '../../lib/layers/connectors/weather-provider'
import { isLowMemoryDevice } from '../../lib/geo/scene-budget'
import type { EquirectPin } from '../../lib/ski/equirect-pin'
import { SKI_EXTRA_LEGEND, SKI_LEGEND } from '../../lib/ski/ski-layer'
import { loadWindGrid, resolveWindProvider, type WindGrid } from '../../lib/ski/ski-wind-grid'
import { WIND_COLOR_STOPS, WIND_RATING_COLORS, type WindRating } from '../../lib/ski/ski-wind'
import { snapHour, useSkiTime } from '../../lib/ski/ski-time'
import SkiTimeline from './SkiTimeline'

/** The `ski` namespace loads lazily, so its keys are not in the typed resources. */
type SkiT = (key: string, defaultOrVars?: string | Record<string, unknown>, vars?: Record<string, unknown>) => string

const PeakOverlay = React.lazy(() => import('./PeakOverlay'))

const SKI_FILE_RE = /\/models\/ski\/grandvalira-(runs|lifts|peaks)\.geojson/

/** The sample closest to now (forecasts start at midnight UTC). */
function nowSample(xs: WeatherSample[]): WeatherSample | null {
  if (!xs.length) return null
  const now = Date.now()
  return xs.reduce((a, b) => (Math.abs(Date.parse(b.time) - now) < Math.abs(Date.parse(a.time) - now) ? b : a))
}

const fmt = (v: number | null, unit: string, k = 1): string => (v === null || !Number.isFinite(v) ? '—' : `${Math.round(v * k)} ${unit}`)

/** The flat data layers the scene document loads stay as the fallback; hidden while the 3D layer stands. */
function setFlatFallbackVisible(visible: boolean): void {
  const s = useVectorLayerStore.getState()
  for (const l of s.layers) {
    const url = (l.source as { url?: string }).url ?? ''
    if (SKI_FILE_RE.test(url) && l.visible !== visible) s.update(l.id, { visible })
  }
}

export interface SkiPanelProps {
  viewerApiRef: React.MutableRefObject<ViewerAPI | null>
  /** Our own Grandvalira showcase: free demo data paths (snapshot, Open-Meteo free tier) are allowed. */
  demo: boolean
}

export default function SkiPanel({ viewerApiRef, demo }: SkiPanelProps) {
  const { t: tRaw } = useTranslation('ski' as never)
  const t = tRaw as unknown as SkiT
  const isMobile = useIsMobile()
  const plan = usePlan()
  const mapMode = useGeoStore((s) => s.mapMode)
  const terrainOn = useGeoStore((s) => s.terrainEnabled)
  const terrainStatus = useGeoStore((s) => s.terrainStatus)
  // Ribbons are draped on the relief: wait for it (or build flat when it is off / failed).
  const terrainSettled = !terrainOn || terrainStatus === 'ready' || terrainStatus === 'error'
  const layerCount = useVectorLayerStore((s) => s.layers.length)
  // Open on desktop, closed on a phone (the map first) until the visitor chooses.
  const [openPref, setOpen] = useState<boolean | null>(null)
  const open = openPref ?? !isMobile
  const [area, setArea] = useState<SkiArea | null>(null)
  const [ready, setReady] = useState(false)
  const [query, setQuery] = useState('')
  const [flying, setFlying] = useState<string | null>(null)
  const [peaksOpen, setPeaksOpen] = useState(false)
  const [status, setStatus] = useState<LiftStatus | null>(null)
  const [statusOn, setStatusOn] = useState(false)
  const [weather, setWeather] = useState<SectorWeather[] | null>(null)
  const [weatherState, setWeatherState] = useState<'idle' | 'loading' | 'error'>('idle')
  const [ndsi, setNdsi] = useState<NdsiOverlay | null>(null)
  const [ndsiOn, setNdsiOn] = useState(false)
  const [pin, setPin] = useState<EquirectPin | null>(null)
  const [windOn, setWindOn] = useState(false)
  const [windGrid, setWindGrid] = useState<WindGrid | null>(null)
  const [windState, setWindState] = useState<'idle' | 'loading' | 'error'>('idle')
  const [exposure, setExposure] = useState<Map<string, { rating: WindRating; gustKmh: number }> | null>(null)
  const [exposureOn, setExposureOn] = useState(false)
  const timeMs = useSkiTime((s) => s.currentMs)
  const twinRef = useRef<SkiTwin | null>(null)
  const pinRef = useRef<EquirectPin | null>(null)
  const framedRef = useRef(false)

  // Ski data (static OSM snapshot) and the optional NDSI overlay.
  useEffect(() => {
    let cancelled = false
    loadGrandvalira().then((a) => { if (!cancelled) setArea(a) }).catch((e) => console.warn('[ski] data:', e))
    fetch(GRANDVALIRA_NDSI_URL)
      .then((r) => (r.ok && (r.headers.get('content-type') ?? '').includes('json') ? r.json() : null))
      .then((j) => { if (!cancelled) { const o = parseNdsiBounds(j, GRANDVALIRA_NDSI_URL); setNdsi(o); setNdsiOn(!!o) } })
      .catch(() => { /* no overlay published: off */ })
    return () => { cancelled = true }
  }, [])

  // The 3D layer: built once the map (and its terrain) is up, freed on unload.
  useEffect(() => {
    const viewer = viewerApiRef.current
    if (!area || !viewer || mapMode !== 'on' || !terrainSettled) return
    let cancelled = false
    const twin = twinRef.current ?? new SkiTwin(viewer, area)
    twinRef.current = twin
    // Dev only: lets the screenshot script frame lifts and POIs.
    if (import.meta.env.DEV) (window as unknown as { __skiTwin?: SkiTwin }).__skiTwin = twin
    void (async () => {
      const geo = await viewer.getGeo()
      await geo.settled()
      if (cancelled) return
      if (await twin.build()) { setReady(true); setFlatFallbackVisible(false) }
    })()
    return () => { cancelled = true }
  }, [area, mapMode, terrainSettled, terrainStatus, viewerApiRef])

  // Frame the whole area as soon as the map is up, so the relief that loads is the one in view.
  useEffect(() => {
    const viewer = viewerApiRef.current
    if (!area || !viewer || mapMode !== 'on' || framedRef.current) return
    const twin = twinRef.current ?? new SkiTwin(viewer, area)
    twinRef.current = twin
    void twin.frameArea().then((ok) => { framedRef.current = ok })
  }, [area, mapMode, viewerApiRef])

  // A layer the scene document adds later is hidden too while the 3D layer stands.
  useEffect(() => { if (ready) setFlatFallbackVisible(false) }, [ready, layerCount])

  useEffect(() => () => {
    twinRef.current?.dispose(); twinRef.current = null
    pinRef.current?.dispose(); pinRef.current = null
    setFlatFallbackVisible(true)
  }, [])

  // Lift status: our demo shows the saved snapshot; a resort's own feed is a Pro connector.
  useEffect(() => {
    const twin = twinRef.current
    if (!ready || !twin) return
    if (!statusOn) { void twin.setStatus(null); return }
    void (async () => {
      let s = status
      if (!s) {
        const res = await fetch(GRANDVALIRA_STATUS_URL)
        s = normaliseLiftStatus(await res.json(), 'grandvalira')
        setStatus(s)
      }
      await twin.setStatus(s)
    })().catch((e) => { console.warn('[ski] status:', e); setStatusOn(false) })
  }, [statusOn, ready, status])

  useEffect(() => {
    const twin = twinRef.current
    if (!ready || !twin) return
    void twin.setNdsi(ndsiOn ? ndsi : null).catch((e) => console.warn('[ski] ndsi:', e))
  }, [ndsiOn, ndsi, ready])

  const provider = useMemo(() => resolveWeatherProvider({ plan, scene: demo ? 'grandvalira' : null }), [plan, demo])
  const loadWeather = useCallback(() => {
    if (!provider) return
    setWeatherState('loading')
    fetchSectorWeather(provider, undefined, 24)
      .then((w) => { setWeather(w); setWeatherState('idle') })
      .catch(() => setWeatherState('error'))
  }, [provider])

  // Wind field (ski-wind.ts) on the shared timeline (ski-time.ts).
  const windProvider = useMemo(() => resolveWindProvider({
    plan, scene: demo ? 'grandvalira' : null,
    serverUrl: (import.meta.env.VITE_SKI_SERVER_URL as string | undefined) ?? null,
  }), [plan, demo])
  useEffect(() => {
    const twin = twinRef.current
    if (!ready || !twin) return
    if (!windOn || !windProvider) { void twin.setWind(null); setExposure(null); return }
    let cancelled = false
    setWindState('loading')
    loadWindGrid(windProvider)
      .then(async (g) => {
        if (cancelled) return
        setWindGrid(g); setWindState('idle')
        if (await twin.setWind(g, useSkiTime.getState().currentMs)) setExposure(twin.windExposure())
      })
      .catch((e) => { console.warn('[ski] wind:', e); if (!cancelled) setWindState('error') })
    return () => { cancelled = true }
  }, [windOn, windProvider, ready])
  const hour = snapHour(timeMs)
  useEffect(() => {
    const twin = twinRef.current
    if (!twin || !windOn || !windGrid) return
    twin.setWindTime(timeMs)
  }, [timeMs, windOn, windGrid])
  useEffect(() => {
    const twin = twinRef.current
    if (twin && windOn && windGrid) setExposure(twin.windExposure())
  }, [hour, windOn, windGrid])
  // The overlay recolours the ski layer only when a rating actually changes.
  const ratingKey = useMemo(() => (exposure ? [...exposure].map(([k, v]) => `${k}=${v.rating}`).join('|') : ''), [exposure])
  useEffect(() => {
    const twin = twinRef.current
    if (!twin || !ready) return
    const on = exposureOn && windOn && !!exposure
    void twin.setExposureOverlay(on ? new Map([...exposure!].map(([k, v]) => [k, v.rating])) : null)
  }, [exposureOn, windOn, ratingKey, ready])

  const items = useMemo(() => (area ? skiItems(area) : []), [area])
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (q ? items.filter((i) => i.name.toLowerCase().includes(q)) : items).slice(0, 60)
  }, [items, query])

  const fly = useCallback(async (it: SkiItem) => {
    const twin = twinRef.current
    if (!twin) return
    if (flying === it.id) { twin.stopFlight(); return }
    setFlying(it.id)
    if (isMobile) setOpen(false)
    try { await twin.fly(it.kind, it.id) } finally { setFlying((f) => (f === it.id ? null : f)) }
  }, [flying, isMobile])

  const addPhoto = useCallback(async (file: File) => {
    const viewer = viewerApiRef.current
    const host = viewer?.splatHost()
    const anchor = useSceneAnchorStore.getState().anchor
    if (!viewer || !host || !anchor) return
    try {
      const geo = await viewer.getGeo()
      // The anchor's absolute height at its scene point, so a GPS altitude lands on the relief.
      const y0 = geo.groundAtWorld(anchor.scene.x, anchor.scene.z)
      const e0 = geo.geoOfScenePoint(new THREE.Vector3(anchor.scene.x, y0 ?? 0, anchor.scene.z), true)?.elevationM ?? null
      const { createEquirectPin } = await import('../../lib/ski/equirect-pin')
      pinRef.current?.dispose()
      const p = await createEquirectPin(host, file, {
        anchor: { ...anchor, elevationM: e0, scene: { ...anchor.scene, y: y0 ?? anchor.scene.y } },
        lowMemory: isLowMemoryDevice(),
      })
      pinRef.current = p
      setPin(p)
      await p.enter()
      if (isMobile) setOpen(false)
    } catch (e) {
      toast(t('photo360.failed', { message: e instanceof Error ? e.message : String(e) }), 'error')
    }
  }, [viewerApiRef, isMobile, t])

  const statusLegend: LiftRunState[] = ['open', 'closed', 'hold', 'scheduled']

  const body = (
    <div className="flex min-h-0 flex-col gap-3 text-xs" data-testid="ski-panel">
      {!ready && <p className="text-[var(--text-dim)]">{mapMode === 'on' ? t('building') : t('waitingMap')}</p>}

      <details className="flex flex-col gap-1" data-testid="ski-legend">
        <summary className="cursor-pointer font-semibold">{t('legend.title')}</summary>
        <ul className="mt-1 grid grid-cols-2 gap-x-3 gap-y-1">
          {[...SKI_LEGEND.map((g) => ({ key: g.key, color: g.color, dashed: g.key === 'freeride', area: false })), ...SKI_EXTRA_LEGEND].map((r) => (
            <li key={r.key} className="flex items-center gap-1.5">
              <span aria-hidden className="inline-block h-2 w-4 shrink-0 rounded-sm" style={r.dashed
                ? { backgroundImage: `repeating-linear-gradient(90deg, ${r.color} 0 4px, transparent 4px 7px)` }
                : { background: r.color, opacity: r.area ? 0.7 : 1 }} />
              <span className="truncate">{t(`legend.${r.key}`)}</span>
            </li>
          ))}
        </ul>
      </details>

      <section className="flex flex-col gap-1.5">
        <h3 className="font-semibold">{t('fly.title')}</h3>
        <input
          type="search" value={query} onChange={(e) => setQuery(e.target.value)}
          placeholder={t('fly.search')} aria-label={t('fly.search')}
          className="w-full rounded border border-[var(--border)] bg-transparent px-2 py-1"
        />
        <ul className="max-h-48 overflow-y-auto pr-1" aria-label={t('fly.title')}>
          {shown.map((it) => (
            <li key={`${it.kind}:${it.id}`}>
              <button
                type="button" disabled={!ready} data-testid="ski-fly"
                onClick={() => void fly(it)}
                className="flex w-full items-center gap-2 rounded px-1.5 py-1 text-left hover:bg-[var(--border)] disabled:opacity-50"
              >
                <span aria-hidden className="w-4 text-center">{it.kind === 'lift' ? '⌁' : '◆'}</span>
                <span className="min-w-0 flex-1 truncate">{it.name}</span>
                {(() => {
                  const ex = windOn ? exposure?.get(`${it.kind}:${it.id}`) : undefined
                  return ex ? (
                    <span
                      data-testid="ski-wind-chip" title={t('wind.chip', { rating: t(`wind.rating.${ex.rating}`), gust: Math.round(ex.gustKmh) })}
                      className="shrink-0 rounded px-1 text-[10px] font-semibold text-white" /* theme-allow-color: label on the rating colour */ style={{ background: WIND_RATING_COLORS[ex.rating] }}
                    >
                      {Math.round(ex.gustKmh)}
                    </span>
                  ) : null
                })()}
                <span className="shrink-0 tabular-nums opacity-60">{flying === it.id ? t('fly.stop') : `${(it.lengthM / 1000).toFixed(1)} km`}</span>
              </button>
            </li>
          ))}
          {area && shown.length === 0 && <li className="opacity-60">{t('fly.none')}</li>}
        </ul>
      </section>

      <section className="flex flex-wrap gap-1.5">
        <button type="button" className="rounded border border-[var(--border)] px-2 py-1" onClick={() => setPeaksOpen(true)}>
          {t('peaks.open')}
        </button>
        <label className="cursor-pointer rounded border border-[var(--border)] px-2 py-1">
          {t('photo360.add')}
          <input type="file" accept="image/jpeg" className="hidden" disabled={!ready}
            onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void addPhoto(f) }} />
        </label>
        {pin && (
          <button type="button" className="rounded border border-[var(--border)] px-2 py-1" onClick={() => (pin.inside ? pin.exit() : void pin.enter())}>
            {t('photo360.toggle')}
          </button>
        )}
      </section>
      <p className="opacity-70">{t('splat.hint')}</p>

      <section className="flex flex-col gap-1.5">
        <h3 className="font-semibold">{t('status.title')}</h3>
        {demo ? (
          <>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={statusOn} disabled={!ready} onChange={(e) => setStatusOn(e.target.checked)} />
              {t('status.show')}
            </label>
            {statusOn && status && (
              <>
                <p className="font-medium" data-testid="ski-status-snapshot">{t('status.snapshot', { date: snapshotDate(status) })}</p>
                <ul className="flex flex-wrap gap-x-3 gap-y-1">
                  {statusLegend.map((s) => (
                    <li key={s} className="flex items-center gap-1">
                      <span aria-hidden className="inline-block h-2 w-3 rounded-sm" style={{ background: STATUS_COLORS[s] }} />
                      {t(`status.state.${s}`)}
                    </li>
                  ))}
                </ul>
                <p className="opacity-70">{t('status.note')}</p>
              </>
            )}
          </>
        ) : liftStatusEnabled(plan) ? (
          <p className="opacity-80">{t('status.connect')}</p>
        ) : (
          <>
            <p className="opacity-80">{t('status.paid')}</p>
            <NotifyMeForm compact source="ski:lift-status" label={t('upsell.email')} text={{ submit: t('upsell.submit'), thanks: t('upsell.thanks'), error: t('upsell.error') }} />
          </>
        )}
      </section>

      <section className="flex flex-col gap-1.5">
        <h3 className="font-semibold">{t('weather.title')}</h3>
        {!provider ? (
          <>
            <p className="opacity-80">{t('weather.paid')}</p>
            <NotifyMeForm compact source="ski:weather" label={t('upsell.email')} text={{ submit: t('upsell.submit'), thanks: t('upsell.thanks'), error: t('upsell.error') }} />
          </>
        ) : !weather ? (
          <button type="button" className="self-start rounded border border-[var(--border)] px-2 py-1" disabled={weatherState === 'loading'} onClick={loadWeather}>
            {weatherState === 'loading' ? t('weather.loading') : weatherState === 'error' ? t('weather.retry') : t('weather.load')}
          </button>
        ) : (
          <>
            <ul className="grid grid-cols-2 gap-1.5">
              {weather.map((w) => {
                const top = nowSample(w.top); const base = nowSample(w.base)
                return (
                  <li key={w.sector.id} className="rounded border border-[var(--border)] p-1.5" data-testid="ski-weather-card">
                    <div className="font-medium">{w.sector.name}</div>
                    <div>{t('weather.snow')}: {fmt(top?.snowDepthM ?? null, 'cm', 100)}</div>
                    <div>{t('weather.temp')}: {fmt(top?.temperatureC ?? null, '°C')} / {fmt(base?.temperatureC ?? null, '°C')}</div>
                    <div>{t('weather.wind')}: {fmt(top?.windKmh ?? null, 'km/h')}</div>
                    <div>{t('weather.freezing')}: {fmt(top?.freezingLevelM ?? null, 'm')}</div>
                  </li>
                )
              })}
            </ul>
            <p className="opacity-70">{t('weather.source', { source: provider.attribution })}</p>
          </>
        )}
      </section>

      <section className="flex flex-col gap-1.5" data-testid="ski-wind">
        <h3 className="font-semibold">{t('wind.title')}</h3>
        {!windProvider ? (
          <>
            <p className="opacity-80">{t('wind.paid')}</p>
            <NotifyMeForm compact source="ski:wind" label={t('upsell.email')} text={{ submit: t('upsell.submit'), thanks: t('upsell.thanks'), error: t('upsell.error') }} />
          </>
        ) : (
          <>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={windOn} disabled={!ready} onChange={(e) => setWindOn(e.target.checked)} data-testid="ski-wind-toggle" />
              {windState === 'loading' ? t('wind.loading') : windState === 'error' ? t('wind.error') : t('wind.show')}
            </label>
            {windOn && windGrid && (
              <>
                <ul className="flex flex-wrap gap-x-2.5 gap-y-1" aria-label={t('wind.legend')}>
                  {WIND_COLOR_STOPS.map((s) => (
                    <li key={s.key} className="flex items-center gap-1">
                      <span aria-hidden className="inline-block h-1 w-4 rounded-sm" style={{ background: s.color }} />
                      {t(`wind.scale.${s.key}`)} <span className="opacity-60">{s.kmh}+</span>
                    </li>
                  ))}
                </ul>
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={exposureOn} onChange={(e) => setExposureOn(e.target.checked)} />
                  {t('wind.exposure')}
                </label>
                <ul className="flex flex-wrap gap-x-3 gap-y-1">
                  {(['good', 'moderate', 'poor'] as WindRating[]).map((r) => (
                    <li key={r} className="flex items-center gap-1">
                      <span aria-hidden className="inline-block h-2 w-3 rounded-sm" style={{ background: WIND_RATING_COLORS[r] }} />
                      {t(`wind.rating.${r}`)}
                    </li>
                  ))}
                </ul>
                <p className="opacity-70">{t('wind.note')}</p>
                <p className="opacity-70">{t('weather.source', { source: windGrid.attribution })}</p>
              </>
            )}
          </>
        )}
      </section>

      {ndsi && (
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={ndsiOn} onChange={(e) => setNdsiOn(e.target.checked)} />
          {t('ndsi.show', { date: ndsi.date ?? '—' })}
        </label>
      )}

      <p className="opacity-60">{SKI_ATTRIBUTION}{ready ? (twinRef.current?.sceneryAttribution ?? []).map((a) => ` · ${a}`).join('') : ''}{ndsiOn && ndsi ? ` · ${ndsi.attribution}` : ''}</p>
    </div>
  )

  const peaks = peaksOpen && (
    <Modal open onClose={() => setPeaksOpen(false)} title={t('peaks.open')} size="lg" bare>
      <React.Suspense fallback={null}>
        <PeakOverlay onClose={() => setPeaksOpen(false)} />
      </React.Suspense>
    </Modal>
  )

  if (isMobile) {
    return (
      <>
        <button
          type="button" onClick={() => setOpen(true)} data-testid="ski-open"
          className="fixed left-3 top-16 z-30 rounded-full bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text)] shadow"
        >
          {t('title')}
        </button>
        <MobileSheet open={open} onClose={() => setOpen(false)} label={t('title')} snapPoints={[0.5, 0.92]}>
          <div className="h-full overflow-y-auto px-4 pb-6">{body}</div>
        </MobileSheet>
        {windOn && windGrid && !open && <SkiTimeline compact />}
        {peaks}
      </>
    )
  }

  return (
    <>
      <div className="absolute bottom-14 left-3 z-20 w-[300px] max-w-[calc(100%-1.5rem)] rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] shadow-lg backdrop-blur">
        <button type="button" className="flex w-full items-center justify-between px-3 py-2 text-sm font-semibold" aria-expanded={open} onClick={() => setOpen(!open)}>
          {t('title')}
          <span aria-hidden>{open ? '▾' : '▸'}</span>
        </button>
        {open && <div className="max-h-[60vh] overflow-y-auto px-3 pb-3">{body}</div>}
      </div>
      {windOn && windGrid && <SkiTimeline />}
      {peaks}
    </>
  )
}
