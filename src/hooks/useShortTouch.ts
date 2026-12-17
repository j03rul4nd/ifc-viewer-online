// ─── useShortTouch ────────────────────────────────────────────────────────────
// A phone held sideways: wide enough for the desktop layout (so `useIsMobile`
// says no) and too short for it. With the tree and the results drawer open the
// model had a fifth of the screen left. Everything stays reachable; the side
// surfaces just start folded, and the palettes spend less height.

import { useEffect, useState } from 'react'
import { useUIStore } from '../stores/uiStore'

export const SHORT_TOUCH_QUERY = '(min-width: 768px) and (max-height: 500px) and (pointer: coarse)'

export function isShortTouch(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.(SHORT_TOUCH_QUERY).matches
}

export function useShortTouch(): boolean {
  const [short, setShort] = useState(isShortTouch)
  useEffect(() => {
    if (!window.matchMedia) return
    const q = window.matchMedia(SHORT_TOUCH_QUERY)
    const on = (): void => setShort(q.matches)
    on()
    q.addEventListener('change', on)
    return () => q.removeEventListener('change', on)
  }, [])
  return short
}

/**
 * Fold the tree and the results drawer while the screen is that short. Set on
 * the store directly, not through the setters: those save the choice, and
 * turning the phone is not choosing a layout for the next visit.
 */
export function useFoldWhenShort(): void {
  const short = useShortTouch()
  useEffect(() => {
    if (short) useUIStore.setState({ treeVisible: false, validationPanelOpen: false })
  }, [short])
}
