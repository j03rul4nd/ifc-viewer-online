// Where a figure comes from: how it is counted, the things themselves, what was
// left out, and what moved it since the point before. The list is the figure: its
// length, or its sum, and nothing here is counted again.

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { X } from 'lucide-react'
import type { Fact, Movement } from '../../../lib/workspace/figures/types'
import type { CoverOf } from '../../../lib/covers/recipes'
import Cover from '../../covers/Cover'
import { fmtInt, Quiet } from '../ui'
import Thumb from '../sections/site/Thumb'
import Sign from '../signs/Sign'
import type { Thing } from '../signs/signs'
import { useFig } from './strings'

/** One thing as it is said in a list. */
export interface Row { title: string; sub: string; /** What it adds, where the figure is a sum. */ value?: string; sign?: Thing; icon?: ReactNode; picture?: CoverOf | null; /** One of the photos, by its id. */ photo?: string; /** Null: it is not here any more, or it has no page. */ open: (() => void) | null }
export type RowOf = (f: Fact) => Row
export interface FromProps {
  /** "3 open issues", when, and of what. */
  value: string; when: string
  how: string
  things: readonly Fact[]; row: RowOf
  moved?: Movement | null
  /** What came and went, when it is of another sort than the figure. */
  movedOf?: string
  /** Said each one with its number. */
  left?: readonly string[]
  more?: ReactNode
  all?: { text: string; open: () => void } | null
  onClose: () => void
  /** It was opened with the keyboard: the keyboard goes there. */
  keys?: boolean
}
const FIRST = 8
export const tap = '!h-[44px] sm:!h-[34px]'

export function List({ l, row }: { l: readonly Fact[]; row: RowOf }) {
  const { t } = useFig(), [n, setN] = useState(FIRST), more = l.length - n
  return <>
    <ul className="k-rows [--from:28px]">{l.slice(0, n).map((f, k) => <One key={`${f.key}|${k}`} r={row(f)} again={!!f.again} />)}</ul>
    {more > 0 && <Quiet className={`mt-2 ${tap}`} onClick={() => setN(n + 100)}>{t('Show more ({{n}})', { n: fmtInt(more) })}</Quiet>}
  </>
}
function One({ r, again }: { r: Row; again: boolean }) {
  const { t } = useFig(), body = <>
    <span aria-hidden className="shrink-0 w-5 grid place-items-center">{r.icon ?? (r.sign ? <Sign of={r.sign} size={16} className="text-[var(--text-faint)]" /> : null)}</span>
    <span className="flex-1 min-w-0"><span className="block text-[13px] leading-[18px] [overflow-wrap:anywhere]">{r.title || t('It is not here any more')}</span>
      {(r.sub || again) && <span className="block text-[12px] leading-[16px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{[again && t('opened again'), r.sub].filter(Boolean).join(' · ')}</span>}</span>
    {r.value && <span className="shrink-0 text-[13px] tabular-nums">{r.value}</span>}
    {r.photo && <span className="shrink-0 w-[56px] h-[44px] rounded-[6px] overflow-hidden"><Thumb id={r.photo} alt="" turn={0} /></span>}
    {r.picture && <Cover of={r.picture} size="sm" otherwise={null} />}
  </>, line = 'flex w-full items-center gap-2 min-h-[44px] py-1.5 px-2 -mx-2 rounded-[8px] text-left'
  return <li data-cover-card>{r.open ? <button type="button" onClick={r.open} className={`${line} hover:bg-[var(--point)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]`}>{body}</button> : <div className={line}>{body}</div>}</li>
}

export default function From({ value, when, how, things, row, moved, movedOf, left = [], more, all, onClose, keys }: FromProps) {
  const { t } = useFig(), box = useRef<HTMLElement>(null), any = moved && (moved.in.length || moved.out.length || moved.passed.length || moved.unsure?.length)
  useEffect(() => { if (keys) box.current?.focus({ preventScroll: true }); if (box.current && box.current.getBoundingClientRect().top > innerHeight - 80) box.current.scrollIntoView?.({ block: 'nearest' }) }, [keys])
  const part = (text: string, l: readonly Fact[]): ReactNode => l.length > 0 && <div className="mt-3"><p className="text-[12px] text-[var(--text-dim)] tabular-nums">{t(text, { n: fmtInt(l.length) })}</p><List l={l} row={row} /></div>
  return (
    <section ref={box} tabIndex={-1} data-testid="fig-from" data-count={things.length} aria-label={`${value}. ${when}`} onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); onClose() } }} className="min-w-0 outline-none">
      <div className="flex items-start gap-2">
        <p className="flex-1 min-w-0 text-[15px] leading-[20px] [overflow-wrap:anywhere]"><span className="font-semibold tabular-nums">{value}</span>{when && <span className="text-[var(--text-dim)]"> · {when}</span>}</p>
        <button type="button" aria-label={t('Close')} onClick={onClose} className="-mt-3 -mr-3 sm:-mt-1.5 sm:-mr-1.5 shrink-0 grid place-items-center w-[var(--tap,34px)] h-[var(--tap,34px)] sm:w-[34px] sm:h-[34px] rounded-[8px] text-[var(--text-dim)] hover:bg-[var(--surface-2)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]"><X size={16} /></button>
      </div>
      <p className="mt-1 text-[13px] text-[var(--text-dim)] max-w-[60ch]">{how}</p>
      {things.length > 0 && <div className="mt-2"><List l={things} row={row} /></div>}
      {more}
      {left.length > 0 && <p data-testid="fig-left" className="mt-3 text-[13px] text-[var(--text-dim)]">{t('Left out')}: {left.join(', ')}.</p>}
      {moved && <div data-testid="fig-moved" className="mt-5"><h4 className="text-[13px] font-medium">{movedOf ?? t('What moved it')}</h4>
        {any ? <>{part('Came in: {{n}}', moved.in)}{part('Went out: {{n}}', moved.out)}{part('Came and went in between: {{n}}', moved.passed)}{part('Nobody can tell whether they were there before: {{n}}', moved.unsure ?? [])}</> : <p className="mt-1 text-[13px] text-[var(--text-dim)]">{t('Nothing came in and nothing went out.')}</p>}
      </div>}
      {all && <div className="mt-4"><Quiet className={tap} onClick={all.open}>{all.text}</Quiet></div>}
    </section>
  )
}
