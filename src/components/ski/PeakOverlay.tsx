// ─── PeakOverlay ──────────────────────────────────────────────────────────────
// Free, browser-only peak labelling for a phone photo: EXIF GPS → DEM horizon
// (existing horizon worker) → sky line (no ML) → skyline match → labels.
// Low match score ⇒ the user nudges the yaw by hand.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { computeHorizonInWorker } from '../../lib/solar-analysis/horizon-client'
import type { HorizonMask } from '../../lib/solar-analysis/horizon'
import { matchSkyline, type MatchResult } from '../../lib/ski/skyline-match'
import {
  labelPeaks, overpassPeaksQuery, parseOverpassPeaks, parsePeaksGeoJson, readExifGps, segmentSky,
  type ExifGps, type Peak,
} from '../../lib/ski/photo-peaks'
import { acceptFor, drawable, isHeicFile } from '../../lib/photos/heic'
import { fetchOverpassWithMirrors } from '../../lib/geo/buildings'

/** The `ski` namespace loads lazily, so its keys are not in the typed resources. */
type SkiT = (key: string, defaultOrVars?: string | Record<string, unknown>, vars?: Record<string, unknown>) => string

const PEAKS_URL = '/models/ski/grandvalira-peaks.geojson'
const LOW_SCORE = 0.8
const ANALYSIS_W = 480

async function loadPeaks(lat: number, lon: number): Promise<Peak[]> {
  try {
    const res = await fetch(PEAKS_URL)
    if (res.ok && (res.headers.get('content-type') ?? '').includes('json')) {
      const list = parsePeaksGeoJson(await res.json())
      if (list.length) return list
    }
  } catch { /* fall back to OSM */ }
  return parseOverpassPeaks(await fetchOverpassWithMirrors(overpassPeaksQuery(lat, lon, 30000), 30000))
}

async function skylineOf(url: string): Promise<{ rows: Float32Array; width: number; height: number }> {
  const img = new Image()
  img.src = url
  await img.decode()
  const width = Math.min(ANALYSIS_W, img.naturalWidth)
  const height = Math.round((img.naturalHeight * width) / img.naturalWidth)
  const canvas = document.createElement('canvas')
  canvas.width = width; canvas.height = height
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('2d context unavailable')
  ctx.drawImage(img, 0, 0, width, height)
  const rows = segmentSky(ctx.getImageData(0, 0, width, height).data, width, height)
  canvas.width = canvas.height = 0
  return { rows, width, height }
}

type Phase = 'idle' | 'working' | 'done' | 'error'

export function PeakOverlay({ onClose }: { onClose?: () => void }) {
  const { t: tRaw } = useTranslation('ski' as never)
  const t = tRaw as unknown as SkiT
  const [phase, setPhase] = useState<Phase>('idle')
  const [message, setMessage] = useState('')
  const [photoUrl, setPhotoUrl] = useState<string | null>(null)
  const [gps, setGps] = useState<ExifGps | null>(null)
  const [mask, setMask] = useState<HorizonMask | null>(null)
  const [peaks, setPeaks] = useState<Peak[]>([])
  const [match, setMatch] = useState<MatchResult | null>(null)
  const [size, setSize] = useState({ w: 1, h: 1 })
  const [nudge, setNudge] = useState(0)
  const abort = useRef<AbortController | null>(null)

  useEffect(() => () => { abort.current?.abort(); if (photoUrl) URL.revokeObjectURL(photoUrl) }, [photoUrl])

  const onFile = useCallback(async (file: File) => {
    abort.current?.abort()
    const ac = new AbortController(); abort.current = ac
    setMatch(null); setNudge(0); setMessage('')
    // An iPhone photo may keep its data at the end.
    const bytes = new Uint8Array(await (await isHeicFile(file) ? file : file.slice(0, 256 * 1024)).arrayBuffer())
    const exif = readExifGps(bytes)
    if (!exif.ok) {
      setPhase('error')
      setMessage(t('peaks.noGps', 'This photo has no GPS position. Take it with location enabled.'))
      return
    }
    setPhase('working')
    const seen = await drawable(file).catch(() => null)
    if (ac.signal.aborted) return
    if (!seen) { setPhase('error'); setMessage(t('peaks.cannotOpen', 'This photo could not be opened. It may be damaged: copy it again from the phone.')); return }
    const url = URL.createObjectURL(seen)
    setPhotoUrl(url); setGps(exif.gps); setPhase('working')
    try {
      const [m, sky, list] = await Promise.all([
        computeHorizonInWorker({ lat: exif.gps.lat, lon: exif.gps.lon, farHalfM: 30000 }, ac.signal),
        skylineOf(url),
        loadPeaks(exif.gps.lat, exif.gps.lon).catch(() => [] as Peak[]),
      ])
      if (ac.signal.aborted) return
      const fov = exif.gps.hfovDeg
      const r = matchSkyline(m, { width: sky.width, height: sky.height, rows: sky.rows }, {
        fovRangeDeg: fov ? [Math.max(20, fov - 8), fov + 8] : undefined,
        yawHintDeg: exif.gps.headingDeg, yawWindowDeg: exif.gps.headingDeg != null ? 40 : undefined,
      })
      setMask(m); setPeaks(list); setMatch(r); setSize({ w: sky.width, h: sky.height })
      setPhase('done')
      if (!r) setMessage(t('peaks.noSky', 'No clear sky line found in this photo.'))
    } catch (e) {
      if ((e as Error).name === 'AbortError') return
      setPhase('error'); setMessage((e as Error).message)
    }
  }, [t])

  const labels = useMemo(() => {
    if (!match || !mask || !gps) return []
    const pose = { ...match, yawDeg: match.yawDeg + nudge }
    return labelPeaks(peaks, { lat: gps.lat, lon: gps.lon, eleM: mask.observerElevationM }, mask, pose, size.w, size.h, { maxDistM: 60000 })
  }, [match, mask, gps, peaks, nudge, size])

  const low = match != null && match.score < LOW_SCORE

  return (
    <div className="flex flex-col gap-2 p-3 text-sm" data-testid="peak-overlay">
      <div className="flex items-center gap-2">
        <label className="cursor-pointer rounded border px-2 py-1">
          {t('peaks.pick', 'Choose a mountain photo (with GPS)')}
          <input type="file" accept={acceptFor('files')} className="hidden"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) void onFile(f) }} />
        </label>
        {phase === 'working' && <span>{t('peaks.working', 'Reading the horizon…')}</span>}
        {onClose && <button type="button" className="ml-auto" onClick={onClose} aria-label={t('close', 'Close')}>×</button>}
      </div>
      {message && <p role="status">{message}</p>}
      {photoUrl && phase !== 'error' && (
        <div className="relative w-full select-none" style={{ aspectRatio: `${size.w} / ${size.h}` }}>
          <img src={photoUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
          <svg viewBox={`0 0 ${size.w} ${size.h}`} className="absolute inset-0 h-full w-full" aria-label={t('peaks.labels', 'Peak labels')}>
            {labels.map((p) => (
              <g key={`${p.name}-${p.lat}`} transform={`translate(${p.x},${p.y})`}>
                <line y1={0} y2={-26} stroke="white" strokeWidth={1} />
                <text y={-30} textAnchor="middle" fill="white" fontSize={11} stroke="black" strokeWidth={2.5} paintOrder="stroke">
                  {`${p.name} ${Math.round(p.eleM)} m · ${(p.distanceM / 1000).toFixed(1)} km`}
                </text>
              </g>
            ))}
          </svg>
        </div>
      )}
      {match && (
        <div className="flex flex-wrap items-center gap-2">
          <span>{t('peaks.fit', 'Match')}: {Math.round(match.score * 100)}% · {Math.round((match.yawDeg + nudge + 360) % 360)}°</span>
          {low && <span>{t('peaks.lowFit', 'Low match: nudge the direction until the labels sit on the peaks.')}</span>}
          <button type="button" className="rounded border px-2" onClick={() => setNudge((n) => n - 1)}>◀ 1°</button>
          <button type="button" className="rounded border px-2" onClick={() => setNudge((n) => n + 1)}>1° ▶</button>
          <span className="opacity-70">{t('peaks.source', 'Terrain: DEM-derived horizon; peaks: OpenStreetMap contributors.')}</span>
        </div>
      )}
    </div>
  )
}

export default PeakOverlay
