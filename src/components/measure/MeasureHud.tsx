// ─── MeasureHud ───────────────────────────────────────────────────────────────
// What the person needs to see WHERE they are looking, not in a side panel:
//
//   • An instruction bar at the top of the viewport — the tool, the step it is
//     waiting for ("Click the second point") and the keys that do something
//     right now. The old tools hid "Enter closes the area" in a tooltip.
//
//   • A snap marker on the point a click would place, whose SHAPE says what it
//     locked onto (square vertex, triangle midpoint, diamond edge, ring face),
//     with the live value beside it. Seeing the lock before clicking is what
//     makes a measurement trustworthy.
//
// Rendered into <body> with fixed positioning: the engine reports client
// pixels, and the panel it belongs to is inside a transformed, animated card.

import React, { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import type { MeasureSystem } from '../../lib/measure/measure-system'
import { useShortTouch } from '../../hooks/useShortTouch'
import { useTouchAim } from './useMeasureStores'
import type { MeasureHover, MeasureSnapshot, SnapKind } from '../../lib/measure/measure-types'
import { formatAngle, formatArea, formatLength } from '../../lib/measure/measure-math'
import { AngleIcon, AreaIcon, DimensionIcon, DistanceIcon, PathIcon, PointIcon } from './icons'

const SNAP_COLOR: Record<SnapKind, string> = {
  vertex: '#3DD68C',
  midpoint: '#6CE0FF',
  edge: '#E9A23B',
  face: '#ECEBE7',
  surface: '#ECEBE7',
  cloud: '#c8a97e',
  perpendicular: '#6CE0FF',
}
const AXIS_COLOR = { x: '#FF5A5A', y: '#4CD964', z: '#4C8DFF' } as const

export const TOOL_ICON = {
  distance: DistanceIcon,
  path: PathIcon,
  area: AreaIcon,
  angle: AngleIcon,
  point: PointIcon,
  dimension: DimensionIcon,
} as const

function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-[4px] border border-[color-mix(in_srgb,var(--text-primary)_15%,transparent)] bg-[color-mix(in_srgb,var(--text-primary)_7%,transparent)] text-[10px] font-mono font-semibold text-[color-mix(in_srgb,var(--text-primary)_85%,transparent)] leading-none">
      {children}
    </kbd>
  )
}

function SnapGlyph({ kind, color, closing }: { kind: SnapKind; color: string; closing: boolean }) {
  const common = { fill: 'none', stroke: color, strokeWidth: 2 }
  const halo = { fill: 'none', stroke: 'rgba(0,0,0,0.65)', strokeWidth: 4.5 }
  let shape: React.ReactNode
  if (closing) {
    shape = <><circle cx="12" cy="12" r="7" {...halo} /><circle cx="12" cy="12" r="7" {...common} /><path d="M8.5 12.2l2.4 2.3 4.6-4.8" {...common} /></>
  } else if (kind === 'vertex') {
    shape = <><rect x="6" y="6" width="12" height="12" {...halo} /><rect x="6" y="6" width="12" height="12" {...common} /></>
  } else if (kind === 'midpoint') {
    shape = <><path d="M12 5l7.5 13h-15z" {...halo} /><path d="M12 5l7.5 13h-15z" {...common} /></>
  } else if (kind === 'edge') {
    shape = <><path d="M12 5l7 7-7 7-7-7z" {...halo} /><path d="M12 5l7 7-7 7-7-7z" {...common} /></>
  } else if (kind === 'perpendicular') {
    // AutoCAD's PER marker: a right angle.
    shape = <><path d="M6 6v12h12M6 12h6v6" {...halo} /><path d="M6 6v12h12M6 12h6v6" {...common} /></>
  } else if (kind === 'cloud') {
    shape = <>{[[8, 9], [15, 8], [11, 15]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="2.2" fill={color} stroke="rgba(0,0,0,0.6)" strokeWidth="1" />)}</>
  } else {
    shape = <><circle cx="12" cy="12" r="6" {...halo} /><circle cx="12" cy="12" r="6" {...common} /><circle cx="12" cy="12" r="1.6" fill={color} /></>
  }
  return <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">{shape}</svg>
}

function useCanvasRect(canvas: HTMLCanvasElement | null): DOMRect | null {
  const [rect, setRect] = useState<DOMRect | null>(() => canvas?.getBoundingClientRect() ?? null)
  useEffect(() => {
    if (!canvas) return
    const update = () => setRect(canvas.getBoundingClientRect())
    update()
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null
    ro?.observe(canvas)
    window.addEventListener('resize', update)
    window.addEventListener('scroll', update, true)
    return () => {
      ro?.disconnect()
      window.removeEventListener('resize', update)
      window.removeEventListener('scroll', update, true)
    }
  }, [canvas])
  return rect
}

// ── The loupe ─────────────────────────────────────────────────────────────────
// A finger covers exactly the corner it is aiming at. While it is held, the
// model under it shows magnified ABOVE it, with the snap marker on the point
// that lifting will place. Near the top edge it moves to the side instead.
const LOUPE_PX = 124
const LOUPE_ZOOM = 2.2
const LOUPE_GAP = 46

function TouchLoupe({ system, canvas, aim, hover, color, snapLabel, liveText }: {
  system: MeasureSystem
  canvas: HTMLCanvasElement
  aim: { x: number; y: number }
  hover: MeasureHover | null
  color: string
  snapLabel: string | null
  liveText: string | null
}) {
  const view = useRef<HTMLCanvasElement>(null)
  const at = useRef(aim)
  at.current = aim
  // Copied from the frame just rendered: the WebGL buffer is empty at any other time.
  useEffect(() => system.onFrame(() => {
    const out = view.current
    const ctx = out?.getContext('2d')
    const r = canvas.getBoundingClientRect()
    if (!out || !ctx || r.width === 0) return
    const k = canvas.width / r.width
    const side = (LOUPE_PX / LOUPE_ZOOM) * k
    ctx.clearRect(0, 0, out.width, out.height)
    try {
      ctx.drawImage(canvas, (at.current.x - r.left) * k - side / 2, (at.current.y - r.top) * k - side / 2, side, side, 0, 0, out.width, out.height)
    } catch { /* context lost: the marker still shows */ }
  }), [system, canvas])

  const half = LOUPE_PX / 2
  const above = aim.y - LOUPE_GAP - LOUPE_PX > 30
  const cx = above
    ? Math.min(Math.max(aim.x, half + 8), window.innerWidth - half - 8)
    : aim.x > window.innerWidth / 2 ? aim.x - LOUPE_GAP - half : aim.x + LOUPE_GAP + half
  const cy = above ? aim.y - LOUPE_GAP - half : Math.max(aim.y, half + 34)
  const inside = hover && Math.hypot(hover.clientX - aim.x, hover.clientY - aim.y) * LOUPE_ZOOM < half
  return (
    <div data-testid="measure-loupe" className="fixed z-[60] pointer-events-none select-none" style={{ left: cx - half, top: cy - half, width: LOUPE_PX, height: LOUPE_PX }} aria-hidden="true">
      <div className="absolute inset-0 rounded-full overflow-hidden border-2 border-[var(--bg-surface)] bg-[var(--bg-surface)] shadow-[0_8px_28px_rgba(0,0,0,0.5)]">
        <canvas ref={view} width={LOUPE_PX * 2} height={LOUPE_PX * 2} className="w-full h-full block" />
      </div>
      <div className="absolute -translate-x-1/2 -translate-y-1/2" style={inside
        ? { left: half + (hover.clientX - aim.x) * LOUPE_ZOOM, top: half + (hover.clientY - aim.y) * LOUPE_ZOOM }
        : { left: half, top: half, opacity: 0.5 }}>
        <SnapGlyph kind={hover?.kind ?? 'surface'} color={color} closing={hover?.closing ?? false} />
      </div>
      {(liveText || snapLabel) && (
        <div className="absolute left-1/2 -translate-x-1/2 -top-[26px] flex items-center gap-1.5 px-2 py-[2px] rounded-[6px] whitespace-nowrap bg-[color-mix(in_srgb,var(--bg-surface)_92%,transparent)] border border-[color-mix(in_srgb,var(--text-primary)_15%,transparent)]">
          {liveText && <span className="text-[13px] font-semibold tabular-nums text-[var(--text-primary)]">{liveText}</span>}
          {snapLabel && <span className="text-[10.5px] font-semibold text-[var(--text-dim)]">{snapLabel}</span>}
        </div>
      )}
    </div>
  )
}

interface MeasureHudProps {
  system: MeasureSystem | null
  snapshot: MeasureSnapshot
  hover: MeasureHover | null
  canvas: HTMLCanvasElement | null
  /** On a phone there is no cursor to follow: the loupe takes over while a finger aims. */
  showMarker?: boolean
}

export function MeasureHud({ system, snapshot, hover, canvas, showMarker = true }: MeasureHudProps) {
  const { t } = useTranslation('measurement')
  const rect = useCanvasRect(canvas)
  const aim = useTouchAim(system)
  const short = useShortTouch()
  if (snapshot.tool === 'none' || typeof document === 'undefined') return null

  const tool = snapshot.tool
  const Icon = TOOL_ICON[tool]
  const step = tool === 'point' ? 'point' : tool === 'angle' && snapshot.step === 'first-point' ? 'angle-first' : snapshot.step
  const s = snapshot.settings
  const live = hover?.live
  const liveText = live
    ? live.kind === 'length' ? formatLength(live.value, s) : live.kind === 'area' ? formatArea(live.value, s) : formatAngle(live.value, s)
    : null
  const lockable = snapshot.draftPoints > 0 && (tool === 'path' || tool === 'angle' || tool === 'dimension'
    || (tool === 'distance' && snapshot.distanceMode === 'point') || (tool === 'area' && snapshot.areaMode === 'polygon'))
  const color = hover ? (hover.axis ? AXIS_COLOR[hover.axis] : SNAP_COLOR[hover.kind]) : '#fff'
  const snapLabel = hover
    ? hover.closing ? t('snap.close') : hover.axis ? t('snap.axis', { axis: hover.axis.toUpperCase() })
      : hover.polarDeg != null ? t('snap.polar', { deg: hover.polarDeg }) : t(`snap.${hover.kind}`)
    : null

  // On a phone held sideways the palette reaches the top: centre the bar on what is left of it.
  const room = rect ? rect.width - (short ? 350 : 0) : 0
  const bar = rect && (
    <div
      className="fixed z-[35] pointer-events-none select-none"
      // Below the floating capsules on phones; --mobile-top-ui is 0 elsewhere.
      style={{ top: `calc(var(--mobile-top-ui, 0px) + ${rect.top + 12}px)`, left: rect.left + room / 2, transform: 'translateX(-50%)', maxWidth: Math.max(240, room - 24) }}
      role="status"
      aria-live="polite"
    >
      <div className="flex items-center gap-2.5 pl-2.5 pr-3 py-1.5 rounded-full bg-[color-mix(in_srgb,var(--bg-surface)_88%,transparent)] border border-[color-mix(in_srgb,var(--text-primary)_10%,transparent)] shadow-[0_6px_20px_rgba(0,0,0,0.2)] backdrop-blur-md text-[var(--text-primary)]">
        <span className="flex items-center gap-1.5 text-[11.5px] font-semibold whitespace-nowrap">
          <span className="text-[var(--accent-2)]"><Icon size={15} /></span>
          {t(`tools.${tool}`)}
        </span>
        <span className="w-px h-3.5 bg-[color-mix(in_srgb,var(--text-primary)_15%,transparent)]" />
        <span className={['text-[11.5px] whitespace-nowrap truncate', snapshot.notice ? 'text-[var(--warn)]' : 'text-[color-mix(in_srgb,var(--text-primary)_90%,transparent)]'].join(' ')}>
          {snapshot.busy ? t('steps.computing') : snapshot.notice ? t(`notice.${snapshot.notice}`) : t(`steps.${step}`)}
        </span>
        <span className="hidden sm:flex [@media(pointer:coarse)]:hidden items-center gap-2 text-[10.5px] text-[color-mix(in_srgb,var(--text-primary)_55%,transparent)] whitespace-nowrap">
          {lockable && <span className="flex items-center gap-1"><Kbd>Shift</Kbd>{t('keys.axisLock')}</span>}
          {snapshot.canFinish && <span className="flex items-center gap-1"><Kbd>↵</Kbd>{t('keys.finish')}</span>}
          {snapshot.draftPoints > 0 && <span className="flex items-center gap-1"><Kbd>⌫</Kbd>{t('keys.undo')}</span>}
          <span className="flex items-center gap-1"><Kbd>Esc</Kbd>{snapshot.draftPoints > 0 ? t('keys.cancel') : t('keys.exit')}</span>
        </span>
      </div>
    </div>
  )

  const marker = showMarker && !aim && hover && (
    <div className="fixed z-[35] pointer-events-none select-none" style={{ left: hover.clientX, top: hover.clientY }}>
      <div className="absolute -translate-x-1/2 -translate-y-1/2"><SnapGlyph kind={hover.kind} color={color} closing={hover.closing} /></div>
      <div className="absolute left-[16px] top-[10px] flex flex-col items-start gap-1">
        {snapLabel && (
          <span className="px-1.5 py-[1px] rounded-[5px] text-[10px] font-semibold whitespace-nowrap flex items-center gap-1 text-[var(--text-primary)] bg-[color-mix(in_srgb,var(--bg-surface)_90%,transparent)] border border-[color-mix(in_srgb,var(--text-primary)_12%,transparent)]">
            <span className="w-1.5 h-1.5 rounded-full border border-[color-mix(in_srgb,var(--text-primary)_35%,transparent)]" style={{ background: color }} />
            {snapLabel}
          </span>
        )}
        {liveText && (
          <span className="px-2 py-[2px] rounded-[6px] text-[12px] font-semibold tabular-nums whitespace-nowrap text-[var(--text-primary)] bg-[color-mix(in_srgb,var(--bg-surface)_90%,transparent)] border border-[color-mix(in_srgb,var(--text-primary)_15%,transparent)] shadow-[0_4px_14px_rgba(0,0,0,0.45)]">
            {liveText}
          </span>
        )}
      </div>
    </div>
  )

  return createPortal(<>
    {bar}{marker}
    {aim && system && canvas && <TouchLoupe system={system} canvas={canvas} aim={aim} hover={hover} color={color} snapLabel={snapLabel} liveText={liveText} />}
  </>, document.body)
}
