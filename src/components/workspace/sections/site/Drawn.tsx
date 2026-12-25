// A photo that is drawn on: what must not be seen is covered, and what is wrong
// is pointed at. With the finger, the mouse or the keyboard.

import { useRef, useState } from 'react'
import { coverOf, type Cover } from '../../../../lib/evidence/share'

const STEP = 0.02
/** `point`: a ring around it, and not a cover over it. */
export interface Box extends Cover { point?: true }

export default function Drawn({ url, alt, label, shape, boxes, onBoxes, pointing = false }: { url: string; alt: string; label: string; /** Width by height, as it is seen. */ shape: number; boxes: readonly Box[]; onBoxes: (f: (l: Box[]) => Box[]) => void; /** What is drawn now points at something. */ pointing?: boolean }) {
  const [from, setFrom] = useState<[number, number] | null>(null), [at, setAt] = useState<[number, number]>([0.5, 0.5]), [keys, setKeys] = useState(false), box = useRef<HTMLDivElement>(null)
  const spot = (e: React.PointerEvent): [number, number] => { const r = box.current!.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height] }
  const kind = pointing ? { point: true as const } : {}
  const close = (end: [number, number]): void => { const c = from && coverOf(...from, ...end); if (c) onBoxes((l) => [...l, { ...c, ...kind }]); setFrom(null) }
  const now = from && coverOf(...from, ...at)
  const onKey = (e: React.KeyboardEvent): void => {
    const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
    if (k) { e.preventDefault(); setKeys(true); const s = e.shiftKey ? STEP / 4 : STEP; setAt(([x, y]) => [Math.max(0, Math.min(1, x + k[0] * s)), Math.max(0, Math.min(1, y + k[1] * s))]) }
    else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); setKeys(true); if (from) close(at); else setFrom(at) }
    else if (e.key === 'Backspace') { e.preventDefault(); if (from) setFrom(null); else onBoxes((l) => l.slice(0, -1)) }
    else if (e.key === 'Escape' && from) { e.stopPropagation(); setFrom(null) }
  }
  return (
    <div className="h-[46dvh] lg:h-[62dvh] rounded-[10px] bg-[var(--surface-2)] grid place-items-center overflow-hidden" style={{ containerType: 'size' }}>
      <div ref={box} tabIndex={0} role="application" aria-label={label}
        className="relative select-none cursor-crosshair outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]" style={{ width: `min(100cqw, calc(100cqh * ${shape}))`, aspectRatio: String(shape), touchAction: 'none' }}
        onPointerDown={(e) => { if (e.button) return; e.currentTarget.setPointerCapture(e.pointerId); setKeys(false); const s = spot(e); setFrom(s); setAt(s) }} onPointerMove={(e) => { if (from && !keys) setAt(spot(e)) }} onPointerUp={(e) => { if (from && !keys) close(spot(e)) }} onPointerCancel={() => setFrom(null)} onKeyDown={onKey}>
        <img src={url} alt={alt} draggable={false} className="w-full h-full" />
        {/* theme-allow-color: it is over a photo as it will go out */}
        {[...boxes, ...(now ? [{ ...now, ...kind } as Box] : [])].map((c, i) => <span key={i} aria-hidden className={`absolute ${c.point ? 'rounded-[50%] border-[3px] border-[#ff5a1f] shadow-[0_0_0_2px_#fff,inset_0_0_0_2px_#fff]' : 'bg-[#1b1b1b] outline outline-1 outline-white/60'}`} style={{ left: `${c.x0 * 100}%`, top: `${c.y0 * 100}%`, width: `${(c.x1 - c.x0) * 100}%`, height: `${(c.y1 - c.y0) * 100}%` }} />)}
        {/* theme-allow-color: over a photo, that is the same in light and dark */}
        {keys && <span aria-hidden className="absolute w-4 h-4 -ml-2 -mt-2 rounded-full border-2 border-white bg-[var(--accent)]" style={{ left: `${at[0] * 100}%`, top: `${at[1] * 100}%` }} />}
      </div>
    </div>
  )
}
