// Who goes with the keyboard loses the place when what was pressed is gone: the
// next Tab begins at the top of the page. What takes its place takes the focus.

import { useEffect, type RefObject } from 'react'

export const isLost = (): boolean => !document.activeElement || document.activeElement === document.body
/** When `now` changes and the focus was left nowhere, it goes to `to` (that can take it: tabIndex -1). Never on arriving. */
export function useFocusLeft(to: RefObject<HTMLElement> | (() => HTMLElement | null), now: unknown): void {
  useEffect(() => {
    if (!now) return
    const h = requestAnimationFrame(() => { if (isLost()) (typeof to === 'function' ? to() : to.current)?.focus({ preventScroll: true }) }); return () => cancelAnimationFrame(h)
  }, [now]) // eslint-disable-line react-hooks/exhaustive-deps
}
