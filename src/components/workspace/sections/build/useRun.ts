// The day in sight: play, the keys, and a handle that answers at once.

import { useCallback, useEffect, useRef, useState } from 'react'
import type { Day } from '../../../../lib/workspace/build/days'

export const RATES = [1, 7, 30] as const
export interface Run { at: Day; by: (d: Day) => void; playing: boolean; play: (on: boolean) => void; rate: number; setRate: (n: number) => void }
/** `steps`: there are no days, only an order. */
export function useRun(o: { first: Day; last: Day; begin: () => Day; steps: boolean; rate?: number; onRate: (n: number) => void; onEscape: () => void }): Run {
  const { first, last, steps } = o, [day, setDay] = useState<Day>(o.begin), [playing, play] = useState(false), [rate, setRateNow] = useState<number>(() => o.rate ?? RATES.find((r) => (last - first) / r <= 45) ?? 30), at = Math.max(first, Math.min(last, day))
  const by = useCallback((d: Day): void => { play(false); setDay(Math.max(first, Math.min(last, d))) }, [first, last])
  useEffect(() => {
    if (!playing) return
    let id = 0, was = performance.now(), day0 = at >= last ? first : at
    const speed = steps ? 1 : rate, go = (n: number): void => { day0 += ((n - was) / 1000) * speed; was = n; if (day0 >= last) { setDay(last); play(false); return } setDay(Math.floor(day0)); id = requestAnimationFrame(go) }
    id = requestAnimationFrame(go)
    return () => cancelAnimationFrame(id)
  }, [playing, rate, last, first, steps]) // eslint-disable-line react-hooks/exhaustive-deps -- it goes on from where it is
  const live = useRef({ at, by, esc: o.onEscape }); live.current = { at, by, esc: o.onEscape }
  useEffect(() => {
    const key = (e: KeyboardEvent): void => {
      const el = e.target as HTMLElement | null; if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || el?.closest?.('input,textarea,select,[contenteditable],[role="dialog"],[role="menu"],[role="radio"]')) return
      if (e.key === ' ' && !el?.closest?.('button,a,summary')) { play((x) => !x); e.preventDefault() }
      const go = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0; if (go) { live.current.by(live.current.at + go * (e.shiftKey && !steps ? 7 : 1)); e.preventDefault() }
      if (e.key === 'Escape') live.current.esc()
    }
    document.addEventListener('keydown', key); return () => document.removeEventListener('keydown', key)
  }, [steps])
  const { onRate } = o
  return { at, by, playing, play, rate, setRate: useCallback((n) => { setRateNow(n); onRate(n) }, [onRate]) }
}
