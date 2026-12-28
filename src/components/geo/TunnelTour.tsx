// ─── TunnelTour ───────────────────────────────────────────────────────────────
// Travel the tunnel of the open models: a rule along it with its chainage, the view
// from the road or from outside with the mountain see-through, and one button for each
// system, whatever file it came in. Shown only where a model has a tunnel.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { ViewerAPI } from '../../lib/viewer'
import { useGeoStore } from '../../stores/geoStore'
import { useSceneStore } from '../../stores/sceneStore'
import { axisLength, type TunnelAxis } from '../../lib/geo/tunnel-axis'
import { SYSTEM_COLOUR, TUNNEL_SYSTEMS, alongTunnel, chainage, marks, openSide, systemOf, tourCamera, tourPaint, tradeOf, type GroundAt, type TourView, type TunnelSystem } from '../../lib/geo/tunnel-tour'
import type { SubsurfaceMode } from '../../lib/geo/subsurface'
import { useGeoCtl } from './useGeoController'
import { IconClose } from './icons'

/** Metres a second while it plays: a car in the slow lane. */
const SPEED = 14
const AXIS_EVERY_MS = 1500

const box = 'pointer-events-auto rounded-[12px] border border-[var(--border-strong)] bg-[color-mix(in_srgb,var(--bg-surface)_95%,transparent)] text-[var(--text)] shadow-xl'
const press = 'transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]'
const pill = (on: boolean): string => `${press} h-8 max-md:h-11 px-2.5 rounded-[8px] text-[12.5px] font-medium whitespace-nowrap ${on ? 'bg-[var(--accent)] text-[var(--accent-contrast)]' : 'text-[var(--text)] hover:bg-[var(--surface-hover)]'}`

/** The tunnels of the open models. They change when a file is opened, hidden or moved, and the map says so late. */
function useAxes(): TunnelAxis[] {
  const { getGeo } = useGeoCtl()
  const [axes, setAxes] = useState<TunnelAxis[]>([])
  useEffect(() => {
    let over = false, was = ''
    const look = async (): Promise<void> => {
      const geo = await getGeo()
      if (over || !geo) return
      const now = geo.getTunnelAxes()
      const key = now.map((a) => `${a.id}:${a.startPkM}:${a.points.length}:${[a.points[0], a.points[a.points.length - 1]].map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)},${p.z.toFixed(1)}`).join('/')}`).join('|')
      if (key !== was) { was = key; setAxes(now) }
    }
    void look()
    const timer = window.setInterval(() => { void look() }, AXIS_EVERY_MS)
    return () => { over = true; window.clearInterval(timer) }
  }, [getGeo])
  return axes
}

export default function TunnelTour({ viewerApiRef }: { viewerApiRef: React.RefObject<ViewerAPI | null> }) {
  const { t } = useTranslation('geo')
  const axes = useAxes()
  const [open, setOpen] = useState(false), [which, setWhich] = useState(0)
  const axis = axes[Math.min(which, axes.length - 1)]
  if (!axis) return null
  const place = 'absolute z-[21] left-1/2 -translate-x-1/2 bottom-[calc(62px+var(--story-h,0px))] max-md:bottom-[calc(var(--mobile-nav-clearance)+8px+var(--story-h,0px))]'
  if (!open) {
    return (
      <button type="button" data-testid="tunnel-enter" onClick={() => setOpen(true)} className={`${box} ${press} ${place} h-10 max-md:h-11 px-4 flex items-center gap-2 text-[13px] font-semibold hover:bg-[var(--surface-hover)]`}>
        <TunnelIcon />{t('tunnel.enter')}
      </button>
    )
  }
  return <Tour key={axis.id} axis={axis} axes={axes} onWhich={setWhich} onClose={() => setOpen(false)} viewerApiRef={viewerApiRef} place={place} />
}

const TunnelIcon = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M2 15.2V9a7 7 0 0 1 14 0v6.2" /><path d="M5.2 15.2V9.4a3.8 3.8 0 0 1 7.6 0v5.8" opacity=".55" /><path d="M9 11.2v1M9 14.2v1" />
  </svg>
)

function Tour({ axis, axes, onWhich, onClose, viewerApiRef, place }: { axis: TunnelAxis; axes: TunnelAxis[]; onWhich: (i: number) => void; onClose: () => void; viewerApiRef: React.RefObject<ViewerAPI | null>; place: string }) {
  const { t } = useTranslation('geo')
  const ctl = useGeoCtl()
  const models = useSceneStore((s) => s.models)
  const total = useMemo(() => axisLength(axis.points), [axis])
  const [at, setAt] = useState(0), [view, setView] = useState<TourView>('inside'), [plays, setPlays] = useState(false), [only, setOnly] = useState<TunnelSystem | null>(null)
  const live = useRef({ at, view, axis, total })
  live.current = { at, view, axis, total }

  /** The hill beside the line: which side lies open, and how high it is there. */
  const hill = useRef<{ side: 1 | -1; at: GroundAt } | null>(null)

  const go = useCallback((m: number, animate = false): void => {
    const l = live.current, to = Math.max(0, Math.min(l.total, m)), c = tourCamera(l.axis.points, to, l.view, hill.current?.side, hill.current?.at)
    setAt(to)
    viewerApiRef.current?.setCameraLookAt(c.eye, c.target, animate)
  }, [viewerApiRef])

  // What was on screen before comes back when the travel ends.
  const { setSubsurfaceMode, getGeo } = ctl
  useEffect(() => {
    const api = viewerApiRef.current, was = api?.getCameraViewpoint() ?? null, ground: SubsurfaceMode = useGeoStore.getState().subsurfaceMode
    void getGeo()?.then((geo) => geo.setMappedTunnels(false))
    return () => {
      void getGeo()?.then((geo) => geo.setMappedTunnels(true))
      void api?.setFocus(null)
      setSubsurfaceMode(ground)
      if (was) api?.setCameraLookAt(was.position, was.target, true)
    }
  }, [viewerApiRef, setSubsurfaceMode, getGeo])

  // From outside the mountain is in the way.
  useEffect(() => { setSubsurfaceMode(view === 'open' ? 'cut' : 'surface') }, [view, setSubsurfaceMode])
  useEffect(() => {
    let over = false
    void getGeo()?.then((geo) => {
      if (over) return
      const at: GroundAt = (x, z) => geo.groundHeightAt(x, z)
      hill.current = { side: openSide(axis.points, at), at }
      go(live.current.at, true)
    })
    return () => { over = true }
  }, [view, axis, go, getGeo])

  const nameOf = useMemo(() => new Map(models.map((m) => [m.id, m.fileName])), [models])
  // Its files: those with its walls or its line, and those that only hang things in it.
  const mine = useMemo(() => new Set(models.map((m) => m.id).filter((id) => {
    const b = axis.modelIds.includes(id) ? null : viewerApiRef.current?.getModelBounds(id)
    return b === null || (!!b && alongTunnel(axis.points, b))
  })), [axis, models, viewerApiRef])
  const { counts, trades } = useMemo(() => {
    const n = new Map<TunnelSystem, number>(), trades = new Map<string, TunnelSystem | null>()
    for (const [id, classes] of viewerApiRef.current?.countClasses() ?? []) {
      if (!mine.has(id)) continue
      const trade = tradeOf(classes, nameOf.get(id) ?? '')
      trades.set(id, trade)
      for (const [c, k] of classes) { const s = systemOf(c, trade); if (s) n.set(s, (n.get(s) ?? 0) + k) }
    }
    return { counts: n, trades }
  }, [mine, nameOf, viewerApiRef])

  useEffect(() => {
    const plain = only === null && (view === 'inside' || counts.size < 2)
    void viewerApiRef.current?.setFocus(plain ? null : (id, c) => (mine.has(id) ? tourPaint(systemOf(c, trades.get(id)), view, only) : null))
  }, [only, view, mine, trades, counts, viewerApiRef])

  useEffect(() => {
    if (!plays) return
    let frame = 0, last = performance.now()
    const step = (now: number): void => {
      const l = live.current, next = l.at + (SPEED * Math.min(100, now - last)) / 1000
      last = now
      go(next)
      if (next >= l.total) { setPlays(false); return }
      frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [plays, go])

  const said = axis.startPkM !== null
  const where = said ? `PK ${chainage(axis.startPkM! + at)}` : `${Math.round(at)} m`
  const ticks = useMemo(() => marks(total, axis.startPkM), [total, axis])
  const systems = TUNNEL_SYSTEMS.filter((s) => counts.has(s))
  return (
    <section aria-label={t('tunnel.title')} data-testid="tunnel-tour" className={`${box} ${place} w-[min(720px,calc(100%-112px))] max-md:w-[calc(100%-16px)] px-3 py-2.5`}>
      <div className="flex items-center gap-2">
        <button
          type="button" aria-label={t(plays ? 'tunnel.stop' : 'tunnel.play')} title={t(plays ? 'tunnel.stop' : 'tunnel.play')}
          onClick={() => { if (!plays && at >= total - 0.5) go(0); setPlays(!plays) }}
          className={`${press} shrink-0 w-9 h-9 max-md:w-11 max-md:h-11 rounded-full flex items-center justify-center bg-[var(--accent)] text-[var(--accent-contrast)]`}
        >
          <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor" aria-hidden>{plays ? <path d="M3 2h3v10H3zM8 2h3v10H8z" /> : <path d="M3.5 1.8v10.4L12 7z" />}</svg>
        </button>
        <output className="shrink-0 min-w-[92px] text-[17px] font-semibold tabular-nums leading-none">{where}</output>
        {axes.length > 1 && (
          <select aria-label={t('tunnel.which')} value={axes.indexOf(axis)} onChange={(e) => onWhich(Number(e.target.value))} className="h-8 max-md:h-11 rounded-[8px] bg-[var(--bg-app)] border border-[var(--border)] px-2 text-[12.5px]">
            {axes.map((a, i) => <option key={a.id} value={i}>{t('tunnel.bore', { n: i + 1, m: Math.round(axisLength(a.points)) })}</option>)}
          </select>
        )}
        <div role="group" aria-label={t('tunnel.view')} className="ml-auto flex rounded-[9px] border border-[var(--border)] p-px">
          {(['inside', 'open'] as const).map((v) => <button key={v} type="button" aria-pressed={view === v} onClick={() => { setPlays(false); setView(v) }} className={pill(view === v)}>{t(`tunnel.${v}`)}</button>)}
        </div>
        <button type="button" aria-label={t('panel.close')} title={t('panel.close')} onClick={onClose} className={`${press} shrink-0 p-2 max-md:p-3 rounded-[8px] hover:bg-[var(--surface-hover)]`}><IconClose size={14} /></button>
      </div>
      <input
        type="range" min={0} max={total} step={0.5} value={at} aria-label={t('tunnel.place')} aria-valuetext={where}
        onChange={(e) => { setPlays(false); go(Number(e.target.value)) }} className="mt-2 w-full accent-[var(--accent)] max-md:h-[36px]"
      />
      <div aria-hidden className="relative h-[15px] mx-2 text-[11px] tabular-nums text-[var(--text-dim)]">
        {ticks.map((k) => <span key={k.m} className="absolute -translate-x-1/2 whitespace-nowrap" style={{ left: `${(k.m / total) * 100}%` }}>{k.text}</span>)}
      </div>
      {systems.length > 1 && (
        <div role="group" aria-label={t('tunnel.systems')} className="mt-2 flex gap-0.5 max-md:overflow-x-auto md:flex-wrap">
          <button type="button" aria-pressed={only === null} onClick={() => setOnly(null)} className={pill(only === null)}>{t('tunnel.all')}</button>
          {systems.map((s) => <button key={s} type="button" aria-pressed={only === s} onClick={() => setOnly(only === s ? null : s)} className={`${pill(only === s)} flex items-center gap-1.5`}><span aria-hidden className="w-2 h-2 rounded-full ring-1 ring-[var(--bg-surface)]" style={{ background: SYSTEM_COLOUR[s] }} />{t(`tunnel.${s}`)}<span className="tabular-nums opacity-70">{counts.get(s)}</span></button>)}
        </div>
      )}
      {!said && <p className="mt-1.5 text-[11px] leading-snug text-[var(--text-dim)]">{t('tunnel.noPk')}</p>}
    </section>
  )
}
