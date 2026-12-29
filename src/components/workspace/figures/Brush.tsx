// All of it, small, under the stretch that is seen: its two ends are moved with
// the hand or with the arrows, and the stretch itself is dragged.

import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import type { Answer } from '../../../lib/workspace/figures/types'
import { nearest, planOf, scaleOf, xOf } from './draw'
import { useWidth } from './Graph'
import { Marks } from './Marks'
import { useFig } from './strings'
import type { Say } from './words'

const H = 48
export default function Brush({ a, say, from, to, left, onRange }: { /** Of the whole time. */ a: Answer; say: Say; from: number; to: number; left: number; onRange: (from: number, to: number) => void }) {
  const { t } = useFig(), box = useRef<HTMLDivElement>(null), w = useWidth(box), n = a.steps.length, p = planOf('line', n, 1, scaleOf([a.all], a.unit, 40), w, H, { left, top: 6, bottom: 6, right: 12 })
  const [now, setNow] = useState<[number, number] | null>(null), pull = useRef<{ what: 'from' | 'to' | 'both'; at: number; was: [number, number] } | null>(null), [x, y] = now ?? [from, to]
  const at = (e: PointerEvent): number => nearest(p, e.clientX - box.current!.getBoundingClientRect().left, 0), fit = (i: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, i))
  const down = (e: PointerEvent): void => { const i = at(e), near = Math.max(2, 14 / (p.slot || 1)), what = Math.abs(i - x) <= near && Math.abs(i - x) <= Math.abs(i - y) ? 'from' : Math.abs(i - y) <= near ? 'to' : i > x && i < y ? 'both' : null; e.currentTarget.setPointerCapture?.(e.pointerId); pull.current = what ? { what, at: i, was: [x, y] } : { what: 'to', at: i, was: [i, i] }; if (!what) setNow([i, i]) }
  const move = (e: PointerEvent): void => { const g = pull.current; if (!g) return; const i = at(e), d = i - g.at, [a0, b0] = g.was; setNow(g.what === 'from' ? [fit(i, 0, b0), b0] : g.what === 'to' ? (i < a0 ? [i, a0] : [a0, i]) : [fit(a0 + d, 0, n - 1 - (b0 - a0)), fit(b0 + d, b0 - a0, n - 1)]) }
  const up = (): void => { const g = now; pull.current = null; setNow(null); if (g && (g[0] !== from || g[1] !== to)) onRange(...g) }
  const key = (end: 'from' | 'to') => (e: KeyboardEvent): void => { const d = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : e.key === 'Home' ? -n : e.key === 'End' ? n : 0; if (!d) return; e.preventDefault(); onRange(...(end === 'from' ? [fit(from + d, 0, to), to] : [from, fit(to + d, from, n - 1)]) as [number, number]) }
  const end = (which: 'from' | 'to', i: number) => <span role="slider" tabIndex={0} aria-label={t(which === 'from' ? 'From' : 'To')} aria-valuemin={1} aria-valuemax={n} aria-valuenow={i + 1} aria-valuetext={say.step(i)} onKeyDown={key(which)} className="absolute top-0 -translate-x-1/2 w-[10px] cursor-ew-resize grid place-items-center rounded-[6px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]" style={{ left: xOf(p, i), height: H }}><span className="w-[4px] h-[20px] rounded-full bg-[var(--text-dim)]" /></span>
  return (
    <div ref={box} data-testid="fig-brush" role="group" aria-label={t('The stretch that is seen')} className="fig cursor-pointer" style={{ height: H }} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { pull.current = null; setNow(null) }}>
      <svg aria-hidden width={w} height={H}><rect x={p.plot.left} y="0" width={Math.max(0, p.plot.right - p.plot.left)} height={H} fill="var(--soft)" rx="6" /><rect x={xOf(p, x)} y="0" width={Math.max(2, xOf(p, y) - xOf(p, x))} height={H} fill="var(--chosen)" rx="4" /><g opacity="0.7"><Marks a={{ steps: a.steps, series: [a.all] }} p={p} /></g></svg>
      {end('from', x)}{end('to', y)}
    </div>
  )
}
