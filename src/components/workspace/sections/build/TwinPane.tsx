// The same models beside, with the days of another plan: one handle of the days
// and one camera for the two. It is drawn by the viewer of the other half
// (lib/build/second), so what is moved here is told to that one.

import { useEffect, useRef } from 'react'
import type { TwinView } from '../../../../lib/build/second'
import type { BuildViewerHandle } from './BuildViewer'

interface Props { viewer: React.RefObject<BuildViewerHandle>; days: Float32Array; /** Which models stand: it is drawn again. */ turn: string; label: string; sub: string }
/** What it is, over each of the two. */
export const PaneName = ({ name, sub }: { name: string; sub: string }): React.ReactNode => <p className="pointer-events-none absolute left-3 top-3 z-[3] max-w-[calc(100%-24px)] px-2 py-1 rounded-[6px] bg-[var(--surface)] text-[13px] leading-snug [overflow-wrap:anywhere]"><span className="font-medium">{name}</span><span className="block text-[12px] text-[var(--text-dim)] tabular-nums">{sub}</span></p>

export default function TwinPane({ viewer, days, turn, label, sub }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const draw = useRef<() => void>(() => undefined); draw.current = () => { const v = viewer.current; if (v) void v.ask('build', { ask: { second: { kind: 'twin', days, paint: null } satisfies TwinView, paper: v.paper() } }) }
  useEffect(() => { draw.current() }, [days, turn])
  useEffect(() => {
    const c = canvas.current, v = viewer.current; if (!c || !v) return
    v.attach(c)
    const o = new ResizeObserver(() => { const d = Math.min(2, devicePixelRatio || 1); c.width = Math.round(c.clientWidth * d); c.height = Math.round(c.clientHeight * d); draw.current() }); o.observe(c)
    // The same movement, on the canvas of the other half, as far from its corner as here.
    const held = new Set<number>(), send = (e: PointerEvent | WheelEvent): void => {
      const to = v.target(), w = to?.ownerDocument.defaultView as (Window & typeof globalThis) | null | undefined; if (!to || !w) return
      const a = c.getBoundingClientRect(), b = to.getBoundingClientRect(), init = { bubbles: true, cancelable: true, view: w, clientX: b.left + ((e.clientX - a.left) / a.width) * b.width, clientY: b.top + ((e.clientY - a.top) / a.height) * b.height, button: e.button, buttons: e.buttons, ctrlKey: e.ctrlKey, shiftKey: e.shiftKey, altKey: e.altKey, metaKey: e.metaKey }
      if (e.type === 'wheel') { const x = e as WheelEvent; e.preventDefault(); to.dispatchEvent(new w.WheelEvent('wheel', { ...init, deltaX: x.deltaX, deltaY: x.deltaY, deltaMode: x.deltaMode })); return }
      const x = e as PointerEvent; if (x.type === 'pointerdown') { held.add(x.pointerId); c.setPointerCapture(x.pointerId) } else if (!held.has(x.pointerId)) return
      if (x.type === 'pointerup' || x.type === 'pointercancel') held.delete(x.pointerId)
      to.dispatchEvent(new w.PointerEvent(x.type, { ...init, pointerId: x.pointerId, pointerType: x.pointerType, isPrimary: x.isPrimary, movementX: x.movementX, movementY: x.movementY }))
    }
    const kinds = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'wheel'] as const, menu = (e: Event): void => e.preventDefault()
    for (const k of kinds) c.addEventListener(k, send as EventListener, { passive: false }); c.addEventListener('contextmenu', menu)
    return () => { o.disconnect(); for (const k of kinds) c.removeEventListener(k, send as EventListener); c.removeEventListener('contextmenu', menu); v.attach(null); void v.ask('build', { ask: { second: null } }) }
  }, [viewer])
  return (
    <div data-testid="build-twin" className="relative overflow-hidden h-[40vh] min-h-[250px] sm:h-full sm:min-w-0 sm:flex-1 max-sm:border-t sm:border-l border-[var(--border)]">
      <canvas ref={canvas} role="img" aria-label={`${label}. ${sub}`} className="absolute inset-0 w-full h-full touch-none cursor-grab active:cursor-grabbing" />
      <PaneName name={label} sub={sub} />
    </div>
  )
}
