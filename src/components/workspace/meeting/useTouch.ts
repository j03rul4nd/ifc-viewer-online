// Whether somebody is there: a meeting that nobody has touched for hours is over,
// though nobody closed it, and whoever comes then begins another.

import { useEffect } from 'react'

/** `f`: with each key or press, before anything else hears it. */
export function useTouch(f: (now: number) => void): void {
  useEffect(() => {
    const on = (): void => f(Date.now())
    addEventListener('pointerdown', on, true); addEventListener('keydown', on, true)
    return () => { removeEventListener('pointerdown', on, true); removeEventListener('keydown', on, true) }
  }, [f])
}
/** Writing it down more often than this says nothing new. */
export const TOUCH_MS = 60_000
