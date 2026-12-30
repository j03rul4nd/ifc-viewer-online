// What is being done, by the sign of what it is: it fills with what is really
// done. When nobody knows how much is left it only breathes, and not before 400 ms:
// what is quick is not said.

import { useEffect, useRef } from 'react'
import { calm } from '../kit/hand'
import Sign from './Sign'
import type { Thing } from './signs'

export default function Working({ of, part, size = 16 }: { of: Thing; /** 0 to 1, and only the real one. Null: nobody knows. */ part: number | null; size?: 16 | 20 | 24 }) {
  const box = useRef<HTMLSpanElement>(null), blind = part === null
  useEffect(() => {
    const el = box.current; if (!blind || !el || typeof el.animate !== 'function' || calm()) return
    const a = el.animate([{ opacity: 1 }, { opacity: 0.45 }, { opacity: 1 }], { duration: 1800, delay: 400, easing: 'ease-in-out', iterations: Infinity }); return () => a.cancel()
  }, [blind])
  return (
    <span ref={box} aria-hidden data-working={blind ? '' : Math.round(part * 100)} className="relative inline-grid shrink-0">
      <span className={`grid ${blind ? '' : 'opacity-30'}`}><Sign of={of} size={size} /></span>
      {!blind && <span className="absolute inset-0 grid motion-safe:transition-[clip-path] motion-safe:duration-200" style={{ clipPath: `inset(${100 - Math.max(0, Math.min(1, part)) * 100}% 0 0 0)` }}><Sign of={of} size={size} /></span>}
    </span>
  )
}
