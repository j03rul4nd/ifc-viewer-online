// A question answered in a page: the graph, or the sentence that says it better,
// and under it where what is pressed comes from. With one value there is no
// graph; with two, a sentence.

import { useMemo, useRef, useState, type ReactNode } from 'react'
import { movedAt, sizeAt, thingsAt } from '../../../lib/workspace/figures/answer'
import { isTime, type Answer, type FactSet, type Form, type Movement } from '../../../lib/workspace/figures/types'
import { formsOf, scaleOf } from './draw'
import From, { type RowOf } from './From'
import Graph, { namesOutside, useWidth, type GraphProps, type Spot } from './Graph'
import { Key } from './Marks'
import { useFig } from './strings'
import type { Say } from './words'

/** How many known values there are: a gap is not one. */
export const valuesIn = (a: Answer): number => Math.max(0, ...a.series.map((s) => s.values.filter((v) => v !== null).length))
const inTime = (a: Answer): boolean => isTime(a.ask.by) || a.ask.by === 'version'
/** Said in words, and not drawn. */
export const inWords = (a: Answer, from = 3): boolean => { const n = valuesIn(a); return !n || (inTime(a) ? n < from : a.steps.length < 2) }

export interface DrawingProps extends Pick<GraphProps, 'height' | 'scale' | 'more' | 'lit' | 'name' | 'slots' | 'over' | 'left' | 'inLine' | 'quiet' | 'onRange' | 'written'> {
  a: Answer; say: Say; form?: Form
  at: Spot | null; onAt: (s: Spot | null) => void
  held: Spot | null; onHold: (s: Spot | null, keys: boolean) => void
  /** From how many values it is drawn. */
  from?: number
}
/** The sentence, one graph, or one for each series. */
export function Drawing(p: DrawingProps) {
  const { a, say, at, held, onAt, onHold } = p, box = useRef<HTMLDivElement>(null), width = useWidth(box), who = useRef(0)
  const forms = formsOf(a, width), form = p.form && (forms.includes(p.form) || p.form === 'small') ? p.form : forms[0], small = form === 'small' && a.series.length > 1
  const together = useMemo(() => (small ? p.scale ?? scaleOf(a.series, a.unit, 60) : undefined), [small, a, p.scale]), each = useMemo(() => (small ? a.series.map((s) => ({ ...a, series: [s] })) : []), [small, a])
  const shared = { say, onHold, height: p.height, more: p.more, lit: p.lit, over: p.over }
  return <div ref={box} className="min-w-0">{inWords(a, p.from) ? <Sentence a={a} say={say} held={held} onHold={onHold} />
    : small ? <div className="grid gap-x-6 gap-y-5 grid-cols-1 sm:grid-cols-2 xl:grid-cols-3">{each.map((x, k) => {
      const on = at ?? held, now = x.series[0].values[on ? on.i : a.steps.length - 1], name = say.series(a.series[k])
      return <div key={x.series[0].key} className="min-w-0" onPointerEnter={() => { who.current = k }} onFocus={() => { who.current = k }}>
        <p className="flex items-baseline gap-2 text-[13px]"><span className="min-w-0 flex-1 truncate" title={name}>{name}</span><span className="tabular-nums font-medium">{now === null ? '–' : say.short(now)}</span></p>
        <Graph {...shared} a={x} height={92} small scale={together} form={a.how === 'there' || a.how === 'one' ? 'line' : 'columns'} name={`${say.title}, ${name}`} at={at ? { i: at.i, s: 0 } : null} held={held ? { i: held.i, s: 0 } : null} quiet={p.quiet || (at ? who.current !== k : held?.s !== k)} onAt={(q) => onAt(q && { i: q.i, s: k })} onHold={(q, by) => onHold(q && { i: q.i, s: k }, by)} />
      </div>
    })}</div>
      : <>
        {namesOutside(a, form, width, p.inLine) && <Legend a={a} say={say} slots={p.slots} />}
        <Graph {...shared} a={a} form={form === 'small' ? 'line' : form} scale={p.scale} name={p.name} slots={p.slots} left={p.left} inLine={p.inLine} written={p.written} quiet={p.quiet} onRange={p.onRange} at={at} held={held} onAt={onAt} />
      </>}</div>
}

export interface PanelProps {
  a: Answer; say: Say; spot: Spot
  /** The list behind it is drawn by whoever knows what the things are. */
  row: RowOf
  set?: FactSet
  /** What moved it, when its source says it better than the difference of two lists. */
  moved?: (s: Spot) => Movement | null
  movedOf?: string
  /** Where all of them are, in the page they are of. */
  all?: (s: Spot) => { text: string; open: () => void } | null
  /** Whose it is, when several are being read. */
  of?: string
  /** After the list. */
  more?: ReactNode
  keys?: boolean; onClose: () => void
}
export function Panel({ a, say, spot, row, set, moved, movedOf, all, of, more, keys, onClose }: PanelProps) {
  const s = a.series[spot.s], v = s.values[spot.i], things = useMemo(() => thingsAt(s, spot.i), [s, spot.i])
  return <From value={[of, a.series.length > 1 && say.series(s), v === null ? say.gap(s.gaps[spot.i] ?? 'none', sizeAt(s, spot.i)) : say.value(v, a.how === 'share' ? things.length : undefined)].filter(Boolean).join(' · ')} when={say.step(spot.i)} how={say.how} things={things} row={row}
    moved={moved ? moved(spot) : movedAt(a, s, spot.i, set)} movedOf={movedOf} left={(Object.entries(a.left) as Array<[Parameters<Say['left']>[0], string[]]>).map(([w, l]) => say.left(w, l.length))} all={all?.(spot)} more={more} keys={keys} onClose={onClose} />
}
export const fits = (a: Answer, s: Spot | null): Spot | null => (s && s.i < a.steps.length && s.s < a.series.length ? s : null)

export type FigureProps = Omit<DrawingProps, 'at' | 'onAt' | 'held' | 'onHold'> & Omit<PanelProps, 'spot' | 'keys' | 'onClose' | 'of' | 'more'> & { held?: Spot | null; onHold?: (s: Spot | null) => void }
export default function Figure({ row, set, moved, movedOf, all, held: given, onHold, ...p }: FigureProps) {
  const { a, say } = p, { t } = useFig(), box = useRef<HTMLDivElement>(null), [at, onAt] = useState<Spot | null>(null), [own, setOwn] = useState<Spot | null>(null), keys = useRef(false)
  const held = fits(a, given !== undefined ? given : own)
  const hold = (s: Spot | null, byKeys = false): void => { keys.current = byKeys; (onHold ?? setOwn)(s); if (!s && byKeys) box.current?.querySelector<HTMLElement>('[role=slider]')?.focus() }
  return (
    <div ref={box} data-testid="figure" data-ask={`${a.ask.of}.${a.ask.what}.${a.ask.by}`}>
      <Drawing {...p} at={at} onAt={onAt} held={held} onHold={hold} />
      {held && <div className="mt-5"><Panel key={`${held.i}.${held.s}`} {...{ a, say, row, set, moved, movedOf, all }} spot={held} keys={keys.current} onClose={() => hold(null, true)} /></div>}
      <p className="sr-only">{t('The arrows go from one to another. Enter says what it is made of.')}</p>
    </div>
  )
}
export function Legend({ a, say, slots }: { a: Pick<Answer, 'series'>; say: Say; slots?: readonly number[] }): ReactNode {
  return <ul data-testid="fig-legend" className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-[var(--text-dim)]">{a.series.map((s, k) => <li key={s.key} className="inline-flex items-center gap-2 min-w-0"><Key k={slots?.[k] ?? k} rest={!!s.others} /><span className="min-w-0 [overflow-wrap:anywhere]">{say.series(s)}</span></li>)}</ul>
}
/** One value or two say more in words. Each of them is still a door. */
function Sentence({ a, say, held, onHold }: { a: Answer; say: Say; held: Spot | null; onHold: (s: Spot, keys: boolean) => void }) {
  const { t } = useFig(), known = a.series.flatMap((s, k) => { const l = s.values.flatMap((v, i) => (v === null ? [] : [{ v, i }])); return l.length ? [{ s, k, l }] : [] })
  if (!known.length) return <p data-testid="fig-none" className="text-[13px] text-[var(--text-dim)]">{a.series.length && a.steps.length ? say.gap(a.series[0].gaps[a.steps.length - 1] ?? 'none', sizeAt(a.series[0], a.steps.length - 1)) : t('There are none here.')}</p>
  return <div data-testid="fig-words" className="space-y-1">{known.map(({ s, k, l }) => <p key={s.key} className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-[15px]">
    {a.series.length > 1 && <span className="text-[13px] text-[var(--text-dim)]">{say.series(s)}</span>}
    {l.map(({ v, i }, n) => <span key={i} className="inline-flex flex-wrap items-baseline gap-x-2">{n > 0 && <span aria-hidden className="text-[var(--text-faint)]">→</span>}
      <button type="button" aria-expanded={held?.i === i && held.s === k} onClick={(e) => onHold({ i, s: k }, !e.detail)} className="min-h-[44px] sm:min-h-[28px] rounded-[6px] text-left underline decoration-[var(--border-strong)] underline-offset-4 hover:decoration-[var(--text)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]"><span className="font-semibold tabular-nums">{say.value(v, a.how === 'share' ? sizeAt(s, i) : undefined)}</span>{say.step(i) && <span className="text-[13px] text-[var(--text-dim)]"> · {say.step(i)}</span>}</button></span>)}
    {l.length === 2 && l[1].i === l[0].i + 1 && say.since(s, l[1].i) && <span className="text-[13px] text-[var(--text-dim)] tabular-nums">{say.since(s, l[1].i)}</span>}
  </p>)}</div>
}
