// ─── MapCompass ───────────────────────────────────────────────────────────────
// Which way is north, and two ways to straighten the map: a press on the needle
// turns north up, and the button above it switches between seen from above and
// 3D. Only over the map in 3D; it stacks on the camera and eye buttons, clear of a phone's
// Add button, and shares its look (docs/RIGHT_EDGE.md).

import { useCallback, useEffect, useRef, useState, type MouseEvent, type MutableRefObject } from 'react'
import { useTranslation } from 'react-i18next'
import type { ViewerAPI } from '../../lib/viewer'
import { useGeoStore } from '../../stores/geoStore'
import { useRailReserve } from '../../hooks/useRailReserve'

/** The map can start, or open its underground, without the camera moving. */
const CHECK_MS = 1000

const button = 'flex items-center justify-center w-8 h-8 max-md:w-10 max-md:h-10 rounded-lg bg-[color-mix(in_srgb,var(--bg-app)_82%,transparent)] backdrop-blur-[14px] border border-[var(--border)] text-[var(--text-dim)] hover:text-[var(--text)] transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]'

/** A mouse press must not keep the arrow keys from the scene; a key press keeps its focus. */
const letGo = (e: MouseEvent<HTMLButtonElement>): void => { if (e.detail > 0) e.currentTarget.blur() }

export default function MapCompass({ viewerApiRef }: { viewerApiRef: MutableRefObject<ViewerAPI | null> }) {
  const { t } = useTranslation('geo')
  const on = useGeoStore((s) => s.mapMode === 'on')
  const needle = useRef<SVGGElement | null>(null)
  const heading = useRef(0)
  const [view, setView] = useState<'3d' | 'above' | null>(null)

  // The needle follows every frame of a turn, so it is moved by hand and not by React.
  const point = useCallback((): void => {
    needle.current?.setAttribute('transform', `rotate(${((-heading.current * 180) / Math.PI).toFixed(1)} 12 12)`)
  }, [])

  useEffect(() => {
    const api = viewerApiRef.current
    if (!on || !api) { setView(null); return }
    const read = (): void => {
      const now = api.getMapHeading()
      if (now) heading.current = now.heading
      setView(now ? (now.fromAbove ? 'above' : '3d') : null)
      point()
    }
    read()
    const off = api.onMapHeadingChange(read)
    const timer = setInterval(read, CHECK_MS)
    return () => { off(); clearInterval(timer) }
  }, [on, viewerApiRef, point])

  const drawn = useCallback((g: SVGGElement | null): void => { needle.current = g; point() }, [point])

  // Its place above the viewer's bottom, its two buttons and a gap.
  useRailReserve('compass', view ? 162 : null)

  if (!view) return null
  const tilt = t(view === 'above' ? 'compass.tilted' : 'compass.fromAbove')
  return (
    <div
      role="group" aria-label={t('compass.label')} data-testid="map-compass"
      className="absolute bottom-[188px] sm:bottom-[calc(88px+var(--corner-credit))] right-4 z-[8] flex flex-col gap-1.5 select-none pointer-events-auto"
    >
      <button type="button" className={`${button} text-[11px] font-semibold`} title={tilt} aria-label={tilt}
        onClick={(e) => { viewerApiRef.current?.tiltMap(view !== 'above'); letGo(e) }}>
        {view === 'above' ? '3D' : '2D'}
      </button>
      <button type="button" className={button} title={t('compass.north')} aria-label={t('compass.north')}
        onClick={(e) => { viewerApiRef.current?.turnMapNorth(); letGo(e) }}>
        <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden>
          <g ref={drawn}>
            <path d="M12 2.5 15.6 12H8.4Z" fill="var(--danger)" />
            <path d="M12 21.5 8.4 12h7.2Z" fill="currentColor" opacity="0.45" />
          </g>
        </svg>
      </button>
    </div>
  )
}
