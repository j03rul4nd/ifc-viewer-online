// How what floats comes and goes (docs/MOTION_SYSTEM.md): from what opened it,
// and away faster than it came. It can be used from its first frame, and what
// goes away is a picture of it: it is already closed, and nothing waits.

import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react'
import { fling } from './fling'
import { calm, moves } from './hand'

const IN = 240, OUT = 160, EASE = 'cubic-bezier(.22, 1, .36, 1)', DRAWER = 'cubic-bezier(.32, .72, 0, 1)'
const useIso = typeof window === 'undefined' ? useEffect : useLayoutEffect
const phone = (): boolean => innerWidth < 640
/** A picture of these is black, or loads them again. */
const HEAVY = 'iframe, canvas, video'

/** `from`: where it grows from, once it has its place. */
export function useFloat(ref: RefObject<HTMLElement>, open: boolean, on: boolean, how: { from?: () => string; veil?: RefObject<HTMLElement>; /** A sheet that is thrown is closed by this; null while it cannot be. */ close?: () => (() => void) | null } = {}): void {
  const now = useRef(how.close); now.current = how.close
  useIso(() => {
    const el = ref.current, veil = how.veil?.current ?? null
    if (!on || !open || !el || typeof el.animate !== 'function') return
    const sheet = phone(), parent = el.parentNode, held = sheet && how.close ? fling(el, () => now.current?.() ?? null) : undefined
    if (moves()) {
      el.style.transformOrigin = how.from?.() ?? ''
      el.animate(sheet ? [{ transform: 'translateY(100%)' }, { transform: 'none' }] : [{ transform: 'scale(.97)', opacity: 0 }, { opacity: 1, offset: 0.4 }, { transform: 'none', opacity: 1 }], { duration: sheet ? 280 : IN, easing: sheet ? DRAWER : EASE })
    } else if (calm()) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: OUT })
    veil?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: OUT })
    return () => {
      held?.()
      if (!moves() || !parent?.isConnected || el.querySelector(HEAVY)) return
      const last = el.cloneNode(true) as HTMLElement, gone = veil ? (veil.cloneNode(false) as HTMLElement) : last
      if (veil) gone.append(last)
      for (const x of [gone, ...gone.querySelectorAll<HTMLElement>('[id], [role], [data-testid], [name]')]) for (const a of ['id', 'role', 'data-testid', 'name']) x.removeAttribute(a)
      gone.inert = true; gone.setAttribute('aria-hidden', 'true'); gone.style.pointerEvents = 'none'
      parent.appendChild(gone)
      const end = (): void => gone.remove()
      if (sheet) last.animate([{ transform: el.style.transform || 'none' }, { transform: 'translateY(100%)' }], { duration: 200, easing: DRAWER, fill: 'forwards' })
      const a = (veil ? gone : last).animate([{ opacity: 1 }, { opacity: 0 }], { duration: sheet ? 200 : OUT, easing: 'ease-out', fill: 'forwards' })
      a.onfinish = end; a.oncancel = end; setTimeout(end, 400)
    }
  }, [open, on]) // eslint-disable-line react-hooks/exhaustive-deps
}
