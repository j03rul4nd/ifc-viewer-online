// ─── SkiConditionsPanel ───────────────────────────────────────────────────────
// Live conditions of the Grandvalira twin, inside the Ski panel (a sheet on a
// phone): lift/run status colouring with open counters, snow zones or
// avalanche bands draped on the terrain, the radar loop and one card per
// sector (open lifts/runs, snow, quality, temperature/wind, fresh snow,
// avalanche level, last update).
//
// Data comes from ski-live-source.ts (our server on Pro, the free demo sources
// on our showcase scene). The shared timeline (ski-time.ts) drives it through
// `time` / `live`: live = poll now; a past hour = stored status (server
// history on Pro) and the nearest radar frame; a forecast hour = latest status,
// forecast snow, no radar (observation only).
//
// The sections are exported one by one so the Ski panel can order them
// (Time → Status → Wind → Snow → Radar → Sectors → …).

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { PlanKey } from '../../lib/plans/types'
import type { SkiTwin } from '../../lib/ski/ski-twin'
import { STATUS_COLORS } from '../../lib/ski/ski-twin'
import {
  createPoller, hhmm, liveMode, POLL_MS, sectorCounters, SkiLiveSource, skiServerUrl, statusCounters,
  type LiveSnow, type LiveStatus, type SkiSectorId, type Sourced,
} from '../../lib/ski/ski-live-source'
import {
  ASPECTS, blendSnowDepth, BPA_COLORS, bpaLevelAt, bpaRose, fitSnowScale, FRESH_COLOR, parseSnowQuality, profileFreshAt, SNOW_SCALE,
  type BpaLevel,
} from '../../lib/ski/ski-snow'
import type { SnowLayerMode } from '../../lib/ski/ski-snow-layer'
import { radarForTime, type RadarFrames, type SkiRadarLayer } from '../../lib/ski/ski-radar'
import { snapHour, timePhase, type TimePhase } from '../../lib/ski/ski-time'
import { fetchSectorWeather, GRANDVALIRA_SECTORS, resolveWeatherProvider, type SectorWeather } from '../../lib/layers/connectors/weather-sector'
import type { WeatherSample } from '../../lib/layers/connectors/weather-provider'
import NotifyMeForm from '../pricing/NotifyMeForm'

type SkiT = (key: string, defaultOrVars?: string | Record<string, unknown>, vars?: Record<string, unknown>) => string

export interface SkiConditionsOptions {
  twin: () => SkiTwin | null
  /** The 3D layer stands. */
  ready: boolean
  demo: boolean
  plan: PlanKey
  /** Timeline time (default now). */
  time?: Date
  /** True = follow now and poll; false = show `time` once. Default true. */
  live?: boolean
}

/** A sample further than this from the time is not shown (the forecast does not reach it). */
const SAMPLE_MAX_GAP_MS = 2 * 3600_000
/** Scrubbing settles this long before the data for the new hour is fetched. */
const SCRUB_SETTLE_MS = 250

export function sampleAt(xs: WeatherSample[], t: number): WeatherSample | null {
  if (!xs.length) return null
  const best = xs.reduce((a, b) => (Math.abs(Date.parse(b.time) - t) < Math.abs(Date.parse(a.time) - t) ? b : a))
  return Math.abs(Date.parse(best.time) - t) <= SAMPLE_MAX_GAP_MS ? best : null
}

const r0 = (v: number | null | undefined, unit: string) => (v == null || !Number.isFinite(v) ? '—' : `${Math.round(v)} ${unit}`)

/** Eight-wedge aspect rose coloured by danger level. */
function AspectRose({ levels, label }: { levels: Record<string, BpaLevel>; label: string }) {
  const R = 30; const c = 34
  return (
    <svg width={68} height={68} viewBox="0 0 68 68" role="img" aria-label={label} data-testid="ski-bpa-rose">
      {ASPECTS.map((a, i) => {
        const a0 = ((i * 45 - 22.5 - 90) * Math.PI) / 180; const a1 = ((i * 45 + 22.5 - 90) * Math.PI) / 180
        const d = `M${c},${c} L${c + R * Math.cos(a0)},${c + R * Math.sin(a0)} A${R},${R} 0 0 1 ${c + R * Math.cos(a1)},${c + R * Math.sin(a1)} Z`
        return <path key={a} d={d} fill={BPA_COLORS[levels[a]]} stroke="currentColor" strokeOpacity={0.5} strokeWidth={0.5}><title>{`${a}: ${levels[a]}`}</title></path>
      })}
      <text x={c} y={8} textAnchor="middle" fontSize={8} fill="currentColor">N</text>
    </svg>
  )
}

/**
 * Data, polling and 3D overlays of the conditions panel. Called by the always
 * mounted SkiPanel, so the overlays and polling survive the phone sheet closing.
 */
export function useSkiConditions({ twin, ready, demo, plan, time, live = true }: SkiConditionsOptions) {
  const mode = useMemo(() => liveMode({ serverUrl: skiServerUrl(), plan, demo }), [plan, demo])
  const source = useMemo(() => (mode === 'off' ? null : new SkiLiveSource({ mode, serverUrl: skiServerUrl() })), [mode])
  // The hour the timeline asks for (null = live), applied once scrubbing settles.
  const reqMs = live || !time ? null : snapHour(time.getTime())
  const [timeMs, setTimeMs] = useState<number | null>(reqMs)
  useEffect(() => {
    if (reqMs === null) { setTimeMs(null); return }
    const id = setTimeout(() => setTimeMs(reqMs), SCRUB_SETTLE_MS)
    return () => clearTimeout(id)
  }, [reqMs])
  const phase: TimePhase = timeMs === null ? 'now' : timePhase(timeMs)
  const at = useCallback(() => (timeMs === null ? new Date() : new Date(timeMs)), [timeMs])

  const [status, setStatus] = useState<Sourced<LiveStatus> | null>(null)
  const [snow, setSnow] = useState<Sourced<LiveSnow> | null>(null)
  const [weather, setWeather] = useState<SectorWeather[] | null>(null)
  const [statusOn, setStatusOn] = useState(true)
  const [snowMode, setSnowMode] = useState<'off' | SnowLayerMode>('off')
  const [radarOn, setRadarOn] = useState(false)
  const [radar, setRadar] = useState<RadarFrames | null>(null)
  const [radarFrame, setRadarFrame] = useState<Date | null>(null)
  const [radarPlaying, setRadarPlaying] = useState(false)
  const [radarLayer, setRadarLayer] = useState<SkiRadarLayer | null>(null)
  const [error, setError] = useState<string | null>(null)
  const radarRef = useRef<SkiRadarLayer | null>(null)

  // Live: status (10 min) and snow (60 min), paused while the tab is hidden.
  // A timeline hour: once. Forecast hours keep the latest status (there is no forecast of it).
  useEffect(() => {
    if (!source) return
    let cancelled = false
    const statusAt = phase === 'forecast' ? new Date() : at()
    const loadStatus = () => source.status(timeMs === null ? new Date() : statusAt)
      .then((s) => { if (!cancelled) { setStatus(s); setError(null) } })
      .catch((e) => { console.warn('[ski] live status:', e); if (!cancelled) setError('status') })
    const loadSnow = () => source.snow(at())
      .then((s) => { if (!cancelled) setSnow(s) })
      .catch((e) => { console.warn('[ski] live snow:', e); if (!cancelled) setError('snow') })
    if (timeMs !== null) { void loadStatus(); void loadSnow(); return () => { cancelled = true } }
    const a = createPoller(loadStatus, POLL_MS.status)
    const b = createPoller(loadSnow, POLL_MS.snow)
    return () => { cancelled = true; a.stop(); b.stop() }
  }, [source, at, timeMs, phase])

  // Temperature / wind per sector (weather-sector.ts, cached 15 min); 72 h reach the forecast end of the timeline.
  const provider = useMemo(() => resolveWeatherProvider({ plan, scene: demo ? 'grandvalira' : null }), [plan, demo])
  useEffect(() => {
    if (!provider) return
    let cancelled = false
    fetchSectorWeather(provider, undefined, 72).then((w) => { if (!cancelled) setWeather(w) }).catch(() => { /* cards show — */ })
    return () => { cancelled = true }
  }, [provider])

  // Lift/run colours on the 3D layer.
  useEffect(() => {
    const tw = twin()
    if (!ready || !tw) return
    void tw.setStatus(statusOn && status ? status.data : null).catch((e) => console.warn('[ski] status colours:', e))
  }, [ready, statusOn, status, twin])

  // Without the resort's min/max (demo fixture without snow), the model profile drives the colours
  // on a scale fitted to its own range, labelled as a model estimate.
  const station = status?.data.snow ?? null
  const snowFit = useMemo(() => (station ? null : fitSnowScale(snow?.data.profile)), [station, snow])

  // Snow zones / avalanche bands.
  useEffect(() => {
    const tw = twin()
    if (!ready || !tw) return
    if (snowMode === 'off') { void tw.setSnow(null); return }
    void tw.setSnow({
      mode: snowMode,
      station,
      profile: snow?.data.profile ?? null,
      fresh24hCm: snow?.data.fresh24hCm ?? null,
      bpa: snow?.data.bpa ?? null,
      fit: snowFit,
      time: at(),
    }).catch((e) => console.warn('[ski] snow layer:', e))
  }, [ready, snowMode, station, snow, snowFit, twin, at])

  // Radar frames (10 min) while the overlay is on.
  useEffect(() => {
    if (!source || !radarOn) { setRadar(null); return }
    const p = createPoller(() => source.radarFrames().then(setRadar).catch((e) => { console.warn('[ski] radar:', e); setError('radar') }), POLL_MS.radar)
    return () => p.stop()
  }, [source, radarOn])

  // Radar is observation only: no layer on forecast hours.
  const radarHidden = phase === 'forecast'
  useEffect(() => {
    const tw = twin()
    if (!ready || !tw) return
    let cancelled = false
    if (!radarOn || !radar || radarHidden) { radarRef.current = null; setRadarLayer(null); void tw.setRadar(null); setRadarPlaying(false); return }
    void tw.setRadar(radar.frames, at()).then((layer) => {
      if (cancelled || !layer) return
      radarRef.current = layer
      layer.onFrame = (f) => setRadarFrame(f.time)
      setRadarFrame(layer.currentFrame?.time ?? null)
      setRadarLayer(layer)
    })
    return () => { cancelled = true }
    // `at` is left out on purpose: the next effect moves the frame, without reloading tiles.
  }, [ready, radarOn, radar, twin, radarHidden])

  // Follow the timeline: loop the last 2 h when live, else the frame nearest to the hour.
  useEffect(() => {
    const l = radarLayer
    if (!l) return
    if (timeMs === null) { l.play(); setRadarPlaying(true) } else { l.setTime(new Date(timeMs)); setRadarPlaying(false); setRadarFrame(l.currentFrame?.time ?? null) }
  }, [radarLayer, timeMs])

  const radarInfo = useMemo(() => (radar ? radarForTime(radar.frames, timeMs ?? Date.now(), phase) : null), [radar, timeMs, phase])

  const toggleRadarPlay = useCallback(() => {
    const l = radarRef.current
    if (!l) return
    if (l.playing) { l.pause(); setRadarPlaying(false) } else { l.play(); setRadarPlaying(true) }
  }, [])

  return {
    source, at, phase, status, snow, snowFit, weather, provider, error,
    statusOn, setStatusOn, snowMode, setSnowMode, radarOn, setRadarOn, radar, radarFrame, radarPlaying, radarInfo, toggleRadarPlay, ready,
  }
}

export type SkiConditions = ReturnType<typeof useSkiConditions>

function useSkiT(): SkiT {
  const { t } = useTranslation('ski' as never)
  return t as unknown as SkiT
}

function stampOf(t: SkiT, s: Sourced<unknown> | null): string {
  return s ? t('conditions.updated', { time: hhmm(s.updatedAt), source: s.source }) + (s.snapshot ? ` · ${t('conditions.snapshot')}` : '') : ''
}

/** Paid notice when no live source is allowed. */
export function SkiConditionsUpsell() {
  const t = useSkiT()
  return (
    <section className="flex flex-col gap-1.5" data-testid="ski-conditions">
      <h3 className="font-semibold">{t('conditions.title')}</h3>
      <p className="opacity-80">{t('conditions.paid')}</p>
      <NotifyMeForm compact source="ski:conditions" label={t('upsell.email')} text={{ submit: t('upsell.submit'), thanks: t('upsell.thanks'), error: t('upsell.error') }} />
    </section>
  )
}

/** Open counters, status colouring and its legend. */
export function SkiStatusSection({ c }: { c: SkiConditions }) {
  const t = useSkiT()
  const { status, statusOn, setStatusOn, ready, phase, error } = c
  const counters = status ? statusCounters(status.data) : null
  return (
    <section className="flex flex-col gap-1.5" data-testid="ski-conditions">
      <h3 className="font-semibold">{t('conditions.title')}</h3>
      {counters ? (
        <p className="font-medium tabular-nums" data-testid="ski-status-counters">
          {t('conditions.counters', { runs: counters.runsOpen, runsTotal: counters.runsTotal, lifts: counters.liftsOpen, liftsTotal: counters.liftsTotal })}
        </p>
      ) : <p className="opacity-70">{t('conditions.loading')}</p>}
      <label className="flex items-center gap-2">
        <input type="checkbox" checked={statusOn} disabled={!ready} onChange={(e) => setStatusOn(e.target.checked)} />
        {t('status.show')}
      </label>
      {statusOn && (
        <ul className="flex flex-wrap gap-x-3 gap-y-1">
          {(['open', 'closed', 'hold', 'scheduled'] as const).map((s) => (
            <li key={s} className="flex items-center gap-1">
              <span aria-hidden className="inline-block h-2 w-3 rounded-sm" style={{ background: STATUS_COLORS[s] }} />
              {t(`status.state.${s}`)}
            </li>
          ))}
        </ul>
      )}
      {phase === 'forecast' && <p className="opacity-70" data-testid="ski-forecast-note">{t('conditions.forecastNote')}</p>}
      {status && <p className="opacity-60" data-testid="ski-status-stamp">{stampOf(t, status)}</p>}
      {error && <p className="text-[var(--danger)]">{t('conditions.error')}</p>}
    </section>
  )
}

/** Snow depth / avalanche overlay switch, legend and the aspect rose. */
export function SkiSnowSection({ c }: { c: SkiConditions }) {
  const t = useSkiT()
  const { snow, snowFit, snowMode, setSnowMode, ready } = c
  const bpa = snow?.data.bpa ?? null
  return (
    <fieldset className="flex flex-col gap-1" data-testid="ski-snow">
      <legend className="font-semibold">{t('conditions.snowLayer')}</legend>
      <div className="flex flex-wrap gap-1.5" role="radiogroup">
        {(['off', 'depth', 'avalanche'] as const).map((m) => (
          <button key={m} type="button" role="radio" aria-checked={snowMode === m} disabled={!ready || (m === 'avalanche' && !bpa)}
            data-testid={`ski-snow-${m}`}
            onClick={() => setSnowMode(m)}
            className={`rounded border px-2 py-0.5 disabled:opacity-40 ${snowMode === m ? 'border-[var(--accent)] font-semibold' : 'border-[var(--border)]'}`}>
            {t(`conditions.mode.${m}`)}
          </button>
        ))}
      </div>
      {snowMode === 'depth' && (
        <div data-testid="ski-snow-legend">
          <div className="flex h-2 overflow-hidden rounded-sm" aria-hidden>
            {SNOW_SCALE.map((s) => <span key={s.cm} className="flex-1" style={{ background: s.color }} />)}
          </div>
          {snowFit ? (
            <div className="flex justify-between tabular-nums opacity-70">
              <span>{snowFit.minCm} cm</span><span>{Math.round((snowFit.minCm + snowFit.maxCm) / 2)}</span><span>{snowFit.maxCm}</span>
            </div>
          ) : <div className="flex justify-between tabular-nums opacity-70"><span>0 cm</span><span>150</span><span>300+</span></div>}
          {snowFit && <p className="font-medium" data-testid="ski-snow-estimate">{t('conditions.modelEstimate')}</p>}
          <p className="flex items-center gap-1"><span aria-hidden className="inline-block h-2 w-3 rounded-sm" style={{ background: FRESH_COLOR }} />{t('conditions.fresh')}</p>
        </div>
      )}
      {snowMode === 'avalanche' && bpa && (
        <ul className="flex flex-wrap gap-x-2">
          {([1, 2, 3, 4, 5] as BpaLevel[]).map((l) => (
            <li key={l} className="flex items-center gap-1"><span aria-hidden className="inline-block h-2 w-3 rounded-sm" style={{ background: BPA_COLORS[l] }} />{l}</li>
          ))}
        </ul>
      )}
      {bpa ? (
        <div className="flex items-center gap-2" data-testid="ski-bpa">
          <AspectRose levels={bpaRose(bpa)} label={t('conditions.rose')} />
          <p>{t('conditions.bpa', { level: bpa.level })}</p>
        </div>
      ) : <p className="opacity-60">{t('conditions.noBpa')}</p>}
      {snowMode !== 'off' && <p className="opacity-70">{t('conditions.approx')}</p>}
      {snow && <p className="opacity-60">{stampOf(t, snow)}</p>}
    </fieldset>
  )
}

/** Precipitation radar toggle, loop controls and the frame the timeline picked. */
export function SkiRadarSection({ c }: { c: SkiConditions }) {
  const t = useSkiT()
  const { radarOn, setRadarOn, radar, radarFrame, radarPlaying, toggleRadarPlay, radarInfo, phase, ready } = c
  const hidden = radarInfo && 'hidden' in radarInfo ? radarInfo.hidden : null
  return (
    <section className="flex flex-col gap-1" data-testid="ski-radar">
      <label className="flex items-center gap-2 font-semibold">
        <input type="checkbox" checked={radarOn} disabled={!ready} data-testid="ski-radar-toggle" onChange={(e) => setRadarOn(e.target.checked)} />
        {t('conditions.radar')}
      </label>
      {radarOn && phase === 'forecast' && <p className="opacity-70" data-testid="ski-radar-note">{t('conditions.radarForecast')}</p>}
      {radarOn && radar && !hidden && (
        <div className="flex items-center gap-2">
          {phase === 'now' && (
            <button type="button" className="rounded border border-[var(--border)] px-2 py-0.5" disabled={radar.frames.length < 2}
              onClick={toggleRadarPlay}>
              {radarPlaying ? t('conditions.pause') : t('conditions.play')}
            </button>
          )}
          <span className="tabular-nums opacity-80" data-testid="ski-radar-frame">{radarFrame ? hhmm(radarFrame.toISOString()) : '—'}</span>
          <span className="opacity-60">{t('conditions.radarFrames', { count: radar.frames.length })}</span>
        </div>
      )}
      {radarOn && radarInfo && 'stale' in radarInfo && radarInfo.stale && radarFrame && (
        <p className="opacity-70" data-testid="ski-radar-note">{t('conditions.radarNearest', { time: hhmm(radarFrame.toISOString()) })}</p>
      )}
      {radarOn && radar && <p className="opacity-60">{radar.attribution}</p>}
    </section>
  )
}

/** One card per sector at the timeline time. */
export function SkiSectorsSection({ c, compact }: { c: SkiConditions; compact?: boolean }) {
  const t = useSkiT()
  const { at, status, snow, weather, provider } = c
  const perSector = status ? sectorCounters(status.data) : null
  const st = status?.data.snow ?? null
  const profile = snow?.data.profile ?? null
  const bpa = snow?.data.bpa ?? null
  const quality = snow?.data.quality ?? parseSnowQuality(st?.quality)
  const nowMs = at().getTime()
  return (
    <section className="flex flex-col gap-1.5" data-testid="ski-sectors">
      <h3 className="font-semibold">{t('conditions.sectors')}</h3>
      <ul className={`grid grid-cols-1 gap-1.5 ${compact ? 'pb-2' : ''}`}>
        {GRANDVALIRA_SECTORS.map((sec) => {
          const cnt = perSector?.[sec.id as SkiSectorId]
          const w = weather?.find((x) => x.sector.id === sec.id)
          const top = w ? sampleAt(w.top, nowMs) : null
          const base = w ? sampleAt(w.base, nowMs) : null
          const dBase = blendSnowDepth(sec.base.elevation, null, st, profile)
          const dTop = blendSnowDepth(sec.top.elevation, null, st, profile)
          const fresh = profile?.length ? profileFreshAt(sec.top.elevation, profile) : (snow?.data.fresh24hCm ?? null)
          return (
            <li key={sec.id} className="rounded border border-[var(--border)] p-1.5" data-testid="ski-sector-card">
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-medium">{sec.name}</span>
                <span className="opacity-60">{t('conditions.card.updated', { time: hhmm(status?.updatedAt) })}</span>
              </div>
              <div className="tabular-nums">{t('conditions.card.open', { lifts: cnt?.liftsOpen ?? '—', liftsTotal: cnt?.liftsTotal ?? '—', runs: cnt?.runsOpen ?? '—', runsTotal: cnt?.runsTotal ?? '—' })}</div>
              <dl className="mt-0.5 grid grid-cols-[auto_1fr] gap-x-2 tabular-nums">
                <dt className="opacity-70">{t('conditions.card.snow')}</dt><dd>{dBase === null ? '—' : `${Math.round(dBase)}–${Math.round(dTop ?? dBase)} cm`}</dd>
                {quality && <><dt className="opacity-70">{t('conditions.card.quality')}</dt><dd>{t(`conditions.quality.${quality}`)}</dd></>}
                <dt className="opacity-70">{t('conditions.card.temp')}</dt><dd>{r0(top?.temperatureC, '°C')} / {r0(base?.temperatureC, '°C')}</dd>
                <dt className="opacity-70">{t('conditions.card.wind')}</dt><dd>{r0(top?.windKmh, 'km/h')}</dd>
                <dt className="opacity-70">{t('conditions.card.fresh')}</dt><dd>{r0(fresh, 'cm')}</dd>
                <dt className="opacity-70">{t('conditions.card.bpa')}</dt><dd>{bpa ? `${bpaLevelAt(bpa, sec.top.elevation)}/5` : '—'}</dd>
              </dl>
            </li>
          )
        })}
      </ul>
      {provider && <p className="opacity-60">{t('weather.source', { source: provider.attribution })}</p>}
    </section>
  )
}

/** Every conditions section in the panel order (used where the sections are not placed one by one). */
export default function SkiConditionsPanel({ c, compact }: { c: SkiConditions; compact?: boolean }) {
  if (!c.source) return <SkiConditionsUpsell />
  return (
    <div className="flex flex-col gap-3">
      <SkiStatusSection c={c} />
      <SkiSnowSection c={c} />
      <SkiRadarSection c={c} />
      <SkiSectorsSection c={c} compact={compact} />
    </div>
  )
}
