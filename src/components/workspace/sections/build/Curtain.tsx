// Two pictures of one place, one over the other, with an edge that is dragged. The
// edge is a slider of the browser: it is moved with the arrows too.

import { useState } from 'react'
import { useB } from './strings'

export default function Curtain({ under, over, names }: { /** The one of before is on the left. */ under: string; over: string; names: readonly [string, string] }) {
  const { t } = useB(), [x, setX] = useState(50), tag = 'absolute top-2 px-2 py-0.5 rounded-[6px] bg-[var(--surface)] text-[12px] pointer-events-none max-w-[45%]'
  return (
    <div data-testid="build-curtain" className="relative w-full h-full overflow-hidden select-none touch-none">
      <img src={over} alt={names[1]} draggable={false} className="absolute inset-0 w-full h-full object-contain" />
      <img src={under} alt={names[0]} draggable={false} className="absolute inset-0 w-full h-full object-contain bg-[var(--surface-2)]" style={{ clipPath: `inset(0 ${100 - x}% 0 0)` }} />
      <span aria-hidden className="absolute inset-y-0 w-[2px] -ml-px bg-[var(--surface)] shadow-[0_0_0_1px_var(--border-strong)] pointer-events-none" style={{ left: `${x}%` }}><span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 grid place-items-center w-8 h-8 rounded-full bg-[var(--surface)] border border-[var(--border-strong)] text-[13px]">↔</span></span>
      <p className={`${tag} left-2`}>{names[0]}</p><p className={`${tag} right-2`}>{names[1]}</p>
      <input type="range" min={0} max={100} value={x} aria-label={t('Edge between the two pictures')} onChange={(e) => setX(Number(e.target.value))} className="absolute inset-0 w-full h-full opacity-0 cursor-ew-resize peer" />
      <span aria-hidden className="absolute inset-0 pointer-events-none peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:-outline-offset-2 peer-focus-visible:outline-[var(--accent)]" />
    </div>
  )
}
