// "Press where it goes": while it is said, a press on the 3D puts it. Moving the
// camera goes on working, and for who does not press, the middle of the screen.

import { useEffect, useRef, useState } from 'react'
import type { V } from '../../../../lib/workspace/papers/seats'
import { Quiet } from '../../ui'
import { useY } from '../strings'

type At = { at: V; flat: boolean } | null
export default function Placing({ name, pick, middle, onPlace, canvas, onCancel }: { name: string; pick: (x: number, y: number) => Promise<At>; middle: () => Promise<At>; onPlace: (at: At) => Promise<boolean>; canvas: () => HTMLCanvasElement | null; onCancel: () => void }) {
  const y = useY(), [busy, setBusy] = useState(false), now = useRef({ pick, onPlace, onCancel, busy }); now.current = { pick, onPlace, onCancel, busy }
  useEffect(() => {
    const c = canvas(); let from: { x: number; y: number } | null = null; if (c) c.style.cursor = 'crosshair'
    const over = (e: Event): boolean => e.target === c, down = (e: PointerEvent): void => { from = over(e) && e.isPrimary && !e.button ? { x: e.clientX, y: e.clientY } : null }
    // The press is for this, and not for choosing the piece under it: the 3D is told that it was let go, and not where.
    const mine = (e: PointerEvent): void => { e.stopImmediatePropagation(); const same = { pointerId: e.pointerId, pointerType: e.pointerType, isPrimary: true, bubbles: true, clientX: e.clientX, clientY: e.clientY }; c?.dispatchEvent(new PointerEvent('pointercancel', same)); document.dispatchEvent(new PointerEvent('pointerup', same)) }
    const up = (e: PointerEvent): void => { const f = from; from = null; if (!f || !e.isTrusted || now.current.busy || Math.hypot(e.clientX - f.x, e.clientY - f.y) > (e.pointerType === 'mouse' ? 5 : 12)) return; mine(e); setBusy(true); void now.current.pick(e.clientX, e.clientY).then((at) => now.current.onPlace(at)).finally(() => setBusy(false)) }
    const click = (e: Event): void => { if (over(e)) { e.stopPropagation(); e.preventDefault() } }, key = (e: KeyboardEvent): void => { if (e.key === 'Escape') { e.stopPropagation(); now.current.onCancel() } }
    addEventListener('pointerdown', down, true); addEventListener('pointerup', up, true); addEventListener('click', click, true); addEventListener('dblclick', click, true); addEventListener('keydown', key, true)
    return () => { if (c) c.style.cursor = ''; removeEventListener('pointerdown', down, true); removeEventListener('pointerup', up, true); setTimeout(() => { removeEventListener('click', click, true); removeEventListener('dblclick', click, true) }); removeEventListener('keydown', key, true) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps -- what changes is read from its ref
  return (
    <div role="status" data-testid="placing" className="absolute bottom-16 left-1/2 z-[12] flex w-max max-w-[calc(100%-24px)] -translate-x-1/2 flex-wrap items-center gap-2 rounded-[12px] bg-[var(--surface)] py-1.5 pl-4 pr-1.5 text-[13px] text-[var(--text)] shadow-[var(--float)] max-md:bottom-[calc(var(--mobile-nav-clearance)+env(safe-area-inset-bottom,0px)+8px)]">
      <span className="min-w-0 [overflow-wrap:anywhere]">{busy ? y('Putting it…') : y('Press on the building where {{name}} goes.', { name })}</span>
      <Quiet disabled={busy} onClick={() => { setBusy(true); void middle().then((at) => now.current.onPlace(at)).finally(() => setBusy(false)) }}>{y('In the middle of the screen')}</Quiet><Quiet onClick={onCancel}>{y('Cancel')}</Quiet>
    </div>
  )
}
