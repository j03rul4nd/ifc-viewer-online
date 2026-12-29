// Dragging a box around several papers, with the mouse and from an empty place.

import { useEffect, useRef, type RefObject } from 'react'

export function useBox(host: RefObject<HTMLElement>, onBox: (ids: string[], add: boolean) => void): void {
  const say = useRef(onBox); say.current = onBox
  useEffect(() => {
    const el = host.current; if (!el) return
    let x0 = 0, y0 = 0, on = false, box: HTMLElement | null = null, add = false, last = ''
    const move = (e: PointerEvent): void => {
      const x = e.clientX + scrollX, y = e.clientY + scrollY; if (!on && Math.hypot(x - x0, y - y0) < 6) return
      if (!on) { on = true; box = document.createElement('div'); box.className = 'pp-box'; el.appendChild(box); getSelection()?.removeAllRanges() }
      e.preventDefault(); const l = Math.min(x, x0) - scrollX, t = Math.min(y, y0) - scrollY, r = Math.max(x, x0) - scrollX, b = Math.max(y, y0) - scrollY
      Object.assign(box!.style, { left: `${l}px`, top: `${t}px`, width: `${r - l}px`, height: `${b - t}px` })
      const ids = [...el.querySelectorAll<HTMLElement>('[data-paper]')].filter((c) => { const q = c.getBoundingClientRect(); return q.left < r && q.right > l && q.top < b && q.bottom > t }).map((c) => c.dataset.paper!)
      if (ids.join() !== last) { last = ids.join(); say.current(ids, add) }
    }
    const end = (): void => { removeEventListener('pointermove', move); removeEventListener('pointerup', end); box?.remove(); box = null; if (on) addEventListener('click', stop, { capture: true, once: true }); setTimeout(() => removeEventListener('click', stop, true)); on = false }
    const stop = (e: Event): void => { e.stopPropagation(); e.preventDefault() }
    const down = (e: PointerEvent): void => { if (e.pointerType !== 'mouse' || e.button !== 0 || (e.target as HTMLElement).closest('[data-paper], button, a, input, select, label, [role="dialog"], [data-testid="papers-rail"]')) return; x0 = e.clientX + scrollX; y0 = e.clientY + scrollY; add = e.shiftKey || e.ctrlKey || e.metaKey; last = ''; addEventListener('pointermove', move); addEventListener('pointerup', end) }
    el.addEventListener('pointerdown', down); return () => { el.removeEventListener('pointerdown', down); end() }
  }, [host])
}
