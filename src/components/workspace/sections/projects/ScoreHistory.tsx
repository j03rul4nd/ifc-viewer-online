// The Health Score of each version, and which version it is. One line per
// discipline: joined in one, a new structure would read as an architecture that
// got worse. What is under the pointer (or the arrow keys) is said in words
// above: number, version, file and date. Pressing it opens that version.

import { Suspense, useRef, useState } from 'react'
import { page } from '../../page'
import { Panel, scoreColor } from '../../ui'
import { useRoundOn } from '../round/on'
import { useTx, wsLocale } from '../../i18n'
import { officialStreams } from '../../../../lib/workspace/projects/lines'
import { inStream, previous, type Delivery, type Project } from '../../../../lib/workspace/projects/model'
import { useJ } from './strings'

/** With more than these, only the first, the last and the one looked at have a mark. */
const MARKS = 24
const day = (iso: string): string => new Date(iso).toLocaleDateString(wsLocale(), { day: 'numeric', month: 'short', year: 'numeric' })

/** Round tens around the scores, so a change of one point is not drawn as a cliff. */
export function scale(scores: readonly number[]): [lo: number, hi: number] {
  const lo = Math.max(0, Math.floor((Math.min(...scores) - 3) / 10) * 10), hi = Math.min(100, Math.ceil((Math.max(...scores) + 3) / 10) * 10)
  return hi - lo >= 20 ? [lo, hi] : hi >= 20 ? [hi - 20, hi] : [0, 20]
}

function Line({ project, list, name, onOpen }: { project: Project; list: Delivery[]; name: string; onOpen: (id: string) => void }) {
  const j = useJ(), [at, setAt] = useState<number | null>(null), box = useRef<HTMLDivElement>(null)
  const n = list.length, i = Math.min(at ?? n - 1, n - 1), d = list[i], before = previous(project, d.id), [lo, hi] = scale(list.map((x) => x.score))
  const x = (k: number): number => (n === 1 ? 50 : (k / (n - 1)) * 100), y = (s: number): number => 100 - ((s - lo) / (hi - lo)) * 100
  const nearest = (clientX: number): number => { const b = box.current!.getBoundingClientRect(); return Math.max(0, Math.min(n - 1, Math.round(((clientX - b.left) / b.width) * (n - 1)))) }
  const change = before && before.checkKey === d.checkKey ? d.score - before.score : null
  const said = [`${d.score}`, d.fileName, day(d.at)].join(' · ')
  const key = (e: React.KeyboardEvent): void => {
    const to = e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? i - 1 : e.key === 'ArrowRight' || e.key === 'ArrowUp' ? i + 1 : e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : null
    if (to !== null) { e.preventDefault(); setAt(Math.max(0, Math.min(n - 1, to))) } else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen(d.id) }
  }
  // Names of versions under the line: as many as fit, the first and the last always.
  const step = Math.max(1, Math.ceil(n / 8)), named = (k: number): boolean => k === 0 || k === n - 1 || (k % step === 0 && n - 1 - k >= step * 0.6)
  return (
    <div>
      <p className="flex flex-wrap items-baseline gap-x-2 text-[13px]" data-testid="score-said">
        {name && <span className="text-[var(--text-dim)]">{name}</span>}
        <span className="font-medium">{d.label}</span>
        <span className="inline-flex items-center gap-1.5 text-[16px] font-semibold tabular-nums"><span aria-hidden className="w-2 h-2 rounded-full" style={{ background: scoreColor(d.score) }} />{d.score}</span>
        {change !== null && before && <span className="tabular-nums text-[var(--text-dim)]">{change > 0 ? '+' : change < 0 ? '−' : ''}{Math.abs(change)} {j('since {{label}}', { label: before.label })}</span>}
        <span className="min-w-0 basis-full text-[12.5px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{d.fileName} · {day(d.at)}</span>
      </p>
      <div className="mt-3 flex gap-2">
        <div aria-hidden className="h-[84px] w-6 flex flex-col justify-between text-right text-[11px] leading-none tabular-nums text-[var(--text-faint)] -my-[5px] py-0"><span>{hi}</span><span>{lo}</span></div>
        <div className="flex-1 min-w-0 px-2">
          <div ref={box} role="slider" tabIndex={0} aria-label={[j('Version'), name].filter(Boolean).join(' · ')} aria-valuemin={1} aria-valuemax={n} aria-valuenow={i + 1} aria-valuetext={`${d.label}: ${said}`}
            onKeyDown={key} onPointerMove={(e) => setAt(nearest(e.clientX))} onPointerDown={(e) => setAt(nearest(e.clientX))} onPointerLeave={(e) => { if (e.pointerType === 'mouse') setAt(null) }}
            onClick={(e) => onOpen(list[nearest(e.clientX)].id)}
            className="relative h-[74px] cursor-pointer touch-pan-y border-y border-[var(--border)] before:absolute before:-inset-x-2 before:-inset-y-1 before:content-[''] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent)]">
            <span aria-hidden className="absolute inset-y-0 w-px bg-[var(--border-strong)]" style={{ left: `${x(i)}%` }} />
            <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 w-full h-full overflow-visible">
              <path d={list.map((v, k) => `${k ? 'L' : 'M'}${x(k)},${y(v.score)}`).join(' ')} fill="none" stroke="var(--text-dim)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            </svg>
            {list.map((v, k) => (n <= MARKS || k === 0 || k === n - 1 || k === i) && (
              <span key={v.id} aria-hidden className={`absolute rounded-full -translate-x-1/2 -translate-y-1/2 ring-2 ring-[var(--surface)] ${k === i ? 'w-3 h-3' : 'w-2 h-2'}`} style={{ left: `${x(k)}%`, top: `${y(v.score)}%`, background: k === i ? scoreColor(v.score) : 'var(--text-dim)' }} />
            ))}
          </div>
          <div aria-hidden className="relative mt-1.5 h-4 text-[11px] text-[var(--text-faint)]">
            {list.map((v, k) => named(k) && <span key={v.id} className={`absolute whitespace-nowrap -translate-x-1/2 ${k === i ? 'text-[var(--text)] font-medium' : ''}`} style={{ left: `${x(k)}%` }}>{v.label}</span>)}
          </div>
        </div>
      </div>
    </div>
  )
}

/** With the round on it answers more: what it is made of, and what moved it (../../figures). */
const Scores = page(() => import('../../figures/Scores'))
/** `nameOf`: how a discipline is called; asked only when there are several. */
export default function ScoreHistory({ project, onOpen, nameOf, bare }: { /** In a window that says already what it is. */ bare?: boolean; project: Project; onOpen: (id: string) => void; nameOf?: (stream: string) => string }) {
  const tx = useTx(), round = useRoundOn(), chains = officialStreams(project), lines = chains.map((s) => [s, inStream(project, s)] as const).filter(([, l]) => l.length > 1)
  if (!lines.length) return null
  const all = <div className="space-y-6">{lines.map(([s, list]) => { const name = chains.length > 1 ? nameOf?.(s) || s : '', plain = <Line key={s} project={project} list={list} name={name} onOpen={onOpen} />; return round ? <Suspense key={s} fallback={plain}><Scores project={project} stream={s} name={name} onOpen={onOpen} /></Suspense> : plain })}</div>
  if (bare) return all
  return (
    <Panel tour="score-history" className="p-4 sm:p-5 mb-4">
      <h3 className="text-[12px] text-[var(--text-dim)] mb-2">{tx('Health Score per delivery')}</h3>
      {all}
    </Panel>
  )
}
