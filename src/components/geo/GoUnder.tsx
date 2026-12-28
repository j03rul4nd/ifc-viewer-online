// ─── GoUnder ──────────────────────────────────────────────────────────────────
// The button on the map's right edge that takes one below the street and back.
// Only where something lies there: a mapped railway in a tunnel, a model, or the
// pipes of a data layer. Those are spread under the whole district, so for them the
// ground turns to glass and one stays above.

import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useShallow } from 'zustand/react/shallow'
import { useGeoStore } from '../../stores/geoStore'
import { useVectorLayerStore } from '../../stores/vectorLayerStore'
import { drawsUnderground } from '../../lib/layers/style-groups'
import { onLookUnder } from '../../lib/layers/look-under'
import { useRailReserve } from '../../hooks/useRailReserve'
import { useGeoCtl } from './useGeoController'

const round = 'pointer-events-auto flex items-center justify-center w-8 h-8 max-md:w-10 max-md:h-10 rounded-lg backdrop-blur-[14px] border transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]'

export function GoUnder() {
  const { t } = useTranslation('geo')
  const ctl = useGeoCtl()
  const { mode, buried, tracks, on } = useGeoStore(useShallow((s) => ({
    mode: s.subsurfaceMode, buried: s.burial?.buried === true, on: s.mapMode === 'on',
    tracks: s.buildingsStatus === 'ready' && s.buildingsCounts.rail > 0,
  })))
  const [some, setSome] = useState(false)
  const { getGeo } = ctl
  useEffect(() => {
    if (!tracks) { setSome(false); return }
    let over = false
    void getGeo()?.then((geo) => { if (!over) setSome(geo.hasUnderground()) })
    return () => { over = true }
  }, [tracks, getGeo])
  const pipes = useVectorLayerStore((s) => s.layers.some((l) => l.visible && l.status === 'ready' && drawsUnderground(l.layerStyle)))
  useEffect(() => onLookUnder(() => { if (on && mode === 'surface') ctl.setSubsurfaceMode('xray') }), [on, mode, ctl])
  const show = on && (some || buried || pipes || mode === 'under' || mode === 'xray')
  useRailReserve('under', show ? 202 : null)
  if (!show) return null
  const down = mode === 'under' || mode === 'xray', label = t(down ? 'under.up' : 'under.down')
  return (
    <button
      type="button" data-testid="go-under" aria-label={label} title={label} aria-pressed={down}
      onClick={(e) => { ctl.setSubsurfaceMode(down ? 'surface' : pipes ? 'xray' : 'under'); if (e.detail > 0) e.currentTarget.blur() }}
      className={`${round} absolute right-4 z-[8] bottom-[280px] sm:bottom-[164px] ${down ? 'bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-contrast)]' : 'bg-[color-mix(in_srgb,var(--bg-app)_82%,transparent)] border-[var(--border)] text-[var(--text-dim)] hover:text-[var(--text)]'}`}
    >
      <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M2 6.5h4.2M11.8 6.5H16" />
        {down ? <path d="M9 15V3.4M5.6 6.6 9 3.2l3.4 3.4" /> : <path d="M9 2.6V12M5.6 8.8 9 12.2l3.4-3.4" />}
        <path d="M3.5 15.4h11" opacity="0.5" />
      </svg>
    </button>
  )
}
