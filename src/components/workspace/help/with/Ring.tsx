// The ring around an element, and the hand that comes to press it.

import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { MousePointer2 } from 'lucide-react'
import { sameSpot, seenAt, spotOf, type Spot } from './find'
import './with.css'

const PAD = 5
export const small = (): boolean => innerWidth < 640
export default function Ring({ spot, under }: { spot: Spot; /** Under the card that speaks of it. */ under?: boolean }) {
  return <><span aria-hidden className={`with-ring ${under ? 'z-[35]' : 'z-[132]'}`} style={{ left: spot.left - PAD, top: spot.top - PAD, width: spot.width + PAD * 2, height: spot.height + PAD * 2 }} />
    {!small() && <span aria-hidden className={`with-hand ${under ? 'z-[35]' : 'z-[133]'}`} style={{ left: spot.left + Math.min(spot.width * 0.7, 120), top: spot.top + Math.min(spot.height * 0.6, 60) }}><MousePointer2 size={22} fill="var(--surface)" /></span>}</>
}

/** While the help of a page is read, where it begins on that page. On a phone the help covers it. */
export function Here({ at }: { at: string }) {
  const [spot, setSpot] = useState<Spot | null>(null)
  useEffect(() => {
    if (small()) return
    let frame = 0
    const look = (): void => { const s = spotOf(seenAt(at)); setSpot((a) => (sameSpot(a, s) ? a : s)); frame = requestAnimationFrame(look) }
    look(); return () => cancelAnimationFrame(frame)
  }, [at])
  return spot && createPortal(<Ring spot={spot} under />, document.body)
}
