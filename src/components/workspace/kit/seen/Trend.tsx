// The problems of one discipline, version by version: a line with its two ends
// written, and over it what it says. Pointing, or the arrows, says the value of
// each version; pressing goes to exactly what that one counts. Nothing more: the
// graph to be studied is another piece, that takes the place of this one inside.

import { useId, useState } from 'react'
import type { Point } from '../../../../lib/workspace/round/points'
import { shortDay } from '../../dates'
import { fmtInt } from '../../ui'
import { useSeen } from './strings'

const W = 160, H = 32
type Known = Point & { value: number }
const known = (p: Point): p is Known => p.value !== null
export default function Trend({ part, points, onOpen, className = '' }: { /** Whose they are. */ part: string; points: readonly Point[]; onOpen: (p: Point) => void; className?: string }) {
  const { t, many } = useSeen(), id = useId(), [on, setOn] = useState<number | null>(null)
  const last = points.length - 1, b = points[last], a = points.find(known); if (points.length < 3 || !known(b) || !a || a === b) return null
  const most = Math.max(1, ...points.map((p) => p.value ?? 0)), x = (i: number): number => 4 + (i / last) * (W - 8), y = (n: number): number => H - 4 - (n / most) * (H - 8)
  const says = t(b.value < a.value ? '{{part}}: fewer problems than in {{v}}' : b.value > a.value ? '{{part}}: more problems than in {{v}}' : '{{part}}: as many problems as in {{v}}', { part, v: a.label })
  const word = (p: Point): string => `${p.label}: ${known(p) ? many(t('{{n}} problem/{{n}} problems'), p.value) : t('not known')}`
  // A gap is a gap: the line stops before it and starts after it.
  const lines = points.reduce<string[][]>((l, p, i) => { if (!known(p)) return [...l, []]; const at = `${x(i)},${y(p.value)}`; return [...l.slice(0, -1), [...l[l.length - 1], at]] }, [[]]).filter((l) => l.length > 1)
  const nearest = (e: { clientX: number; currentTarget: Element }): number => { const r = e.currentTarget.querySelector('svg')!.getBoundingClientRect(); return Math.max(0, Math.min(last, Math.round((((e.clientX - r.left) / r.width) * W - 4) / (W - 8) * last))) }
  const step = (e: React.KeyboardEvent): void => {
    const now = on ?? last, to = e.key === 'ArrowLeft' ? Math.max(0, now - 1) : e.key === 'ArrowRight' ? Math.min(last, now + 1) : e.key === 'Home' ? 0 : e.key === 'End' ? last : null
    if (to !== null) { e.preventDefault(); setOn(to) } else if (e.key === 'Escape' && on !== null) { e.stopPropagation(); setOn(null) }
  }
  const go = (e: React.MouseEvent): void => { const p = points[e.detail ? nearest(e) : on ?? last]; if (known(p)) onOpen(p) }
  const shown = on === null ? null : points[on], f = on === null ? 0 : on / last
  return (
    <button type="button" data-testid="trend" data-now={b.value} aria-describedby={id} onClick={go} onKeyDown={step} onBlur={() => setOn(null)} onPointerMove={(e) => setOn(nearest(e))} onPointerDown={(e) => setOn(nearest(e))} onPointerLeave={() => setOn(null)} onPointerCancel={() => setOn(null)}
      className={`block min-w-0 text-left touch-pan-y rounded-[8px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] ${className}`}>
      <span className="block text-[13px] [overflow-wrap:anywhere]">{says}</span>
      <span aria-hidden className="mt-1 flex items-center gap-2 text-[13px] tabular-nums">
        <span className="text-[var(--text-dim)]">{fmtInt(a.value)}</span>
        <span className="relative block shrink-0" style={{ width: W }}>
          <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} className="block">{shown && <line x1={x(on!)} x2={x(on!)} y1="0" y2={H} stroke="var(--border-strong)" />}{lines.map((l) => <polyline key={l[0]} points={l.join(' ')} fill="none" stroke="var(--text-faint)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />)}{points.map((p, i) => known(p) && <circle key={p.key} cx={x(i)} cy={y(p.value)} r={i === on || i === last ? 4 : 2.5} fill={i === on || i === last ? 'var(--text)' : 'var(--text-faint)'} />)}</svg>
          {shown && <span data-testid="trend-says" className="absolute z-10 bottom-full mb-1 pointer-events-none whitespace-nowrap rounded-[6px] border border-[var(--border)] bg-[var(--surface)] px-2 py-1 shadow-[var(--shadow)]" style={{ left: `${f * 100}%`, transform: `translateX(${-f * 100}%)` }}><span className="font-medium">{word(shown)}</span><span className="text-[var(--text-dim)]"> · {shortDay(shown.at)}</span></span>}
        </span>
        <span className="font-medium">{fmtInt(b.value)}</span>
      </span>
      <span id={id} className="sr-only">{points.map(word).join('. ')}</span>
      <span role="status" className="sr-only">{shown ? word(shown) : ''}</span>
    </button>
  )
}
