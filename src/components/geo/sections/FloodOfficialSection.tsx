// ─── Official flood (Advanced) ────────────────────────────────────────────────
// Asks SNCZI (official flood zones) and JRC (observed surface water) about the
// placed model's plan. On demand only: one click, one query, no polling. FREE.

import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useGeoStore } from '../../../stores/geoStore'
import { useGeoCtl } from '../useGeoController'
import { FloodOfficialPanel } from '../FloodOfficialPanel'
import { fetchOfficialFlood, type DecodedImage, type FloodOfficialResult } from '../../../lib/geo/flood-official/snczi'
import { sampleGswOccurrence, type GswResult } from '../../../lib/geo/flood-official/jrc-gsw'
import { Caption, Hint } from '../ui'

/** Decode an image URL to RGBA on the main thread (OffscreenCanvas when there is one). */
export async function decodeImage(url: string, signal?: AbortSignal): Promise<DecodedImage> {
  const res = await fetch(url, { signal })
  if (!res.ok) throw new Error(`image HTTP ${res.status}`)
  const bitmap = await createImageBitmap(await res.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })
  try {
    const canvas: OffscreenCanvas | HTMLCanvasElement = typeof OffscreenCanvas !== 'undefined'
      ? new OffscreenCanvas(bitmap.width, bitmap.height)
      : Object.assign(document.createElement('canvas'), { width: bitmap.width, height: bitmap.height })
    const ctx = canvas.getContext('2d') as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null
    if (!ctx) throw new Error('2d context unavailable')
    ctx.drawImage(bitmap, 0, 0)
    return { data: ctx.getImageData(0, 0, bitmap.width, bitmap.height).data, width: bitmap.width, height: bitmap.height }
  } finally {
    bitmap.close()
  }
}

export function FloodOfficialSection() {
  const { t } = useTranslation('geo')
  const ctl = useGeoCtl()
  const placement = useGeoStore((st) => st.placement)
  const [result, setResult] = useState<FloodOfficialResult | null>(null)
  const [gsw, setGsw] = useState<GswResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [noPlan, setNoPlan] = useState(false)
  const abort = useRef<AbortController | null>(null)

  const run = async (): Promise<void> => {
    const p = ctl.getGeo()
    if (!p) return
    abort.current?.abort()
    const ac = new AbortController()
    abort.current = ac
    setLoading(true); setNoPlan(false); setResult(null); setGsw(null)
    try {
      const geo = await p
      const rings = geo.getModelFootprint4326?.() ?? []
      if (rings.length === 0) { setNoPlan(true); return }
      const io = { fetch: (u: string, init?: RequestInit) => fetch(u, init), decodeImage }
      const [flood, water] = await Promise.all([
        fetchOfficialFlood(rings, io, { signal: ac.signal }),
        sampleGswOccurrence(rings, { decodeImage }, { signal: ac.signal }).catch(() => null),
      ])
      if (ac.signal.aborted) return
      setResult(flood); setGsw(water)
    } finally {
      if (abort.current === ac) setLoading(false)
    }
  }

  return (
    <div className="flex flex-col gap-1.5 pt-2" data-testid="flood-official-section">
      <Caption>{t('floodOfficial.title')}</Caption>
      {!placement ? <Hint>{t('floodOfficial.needsPlacement')}</Hint> : (
        <button
          type="button" onClick={() => { void run() }} disabled={loading}
          className="self-start text-[11px] px-2 h-[24px] rounded-[6px] border border-[var(--border-strong)] hover:bg-[var(--surface-2)] disabled:opacity-50"
          data-testid="flood-official-run"
        >
          {result ? t('floodOfficial.rerun') : t('floodOfficial.run')}
        </button>
      )}
      {noPlan && <Hint>{t('floodOfficial.noPlan')}</Hint>}
      {(loading || result || gsw) && <FloodOfficialPanel result={result} gsw={gsw} loading={loading} />}
    </div>
  )
}
