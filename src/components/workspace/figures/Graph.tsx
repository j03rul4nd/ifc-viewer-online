// One graph: its marks, what is pointed at and its label. The nearest point is
// found by itself. Who points is outside (Figure, or several graphs side by side
// that point at the same day), so a graph never says something that its
// neighbours do not.

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import type { Answer, Form } from '../../../lib/workspace/figures/types'
import { closest, ends, lengthOf, markOf, named, nearest, planOf, rowOf, scaleOf, xOf, yOf, type Box, type Plan, type Scale } from './draw'
import './figures.css'
import Label from './Label'
import { colour, Gaps, Marks } from './Marks'
import { useFig } from './strings'
import { labelOf, type Say } from './words'

export interface Spot { i: number; s: number }
export interface GraphProps {
  a: Answer; say: Say; form: Exclude<Form, 'small'>
  /** What is pointed at, and what was left fixed. */
  at: Spot | null; held: Spot | null
  onAt: (s: Spot | null) => void
  onHold: (s: Spot | null, keys: boolean) => void
  height?: number
  /** The same ones for all, when several are side by side. */
  scale?: Scale
  /** More that is known of a point, said in its label. */
  more?: (i: number) => string
  /** The colour of a point that is lit, where a colour says a state. */
  lit?: (i: number) => string
  /** Its name for who does not see it. By default, what is asked. */
  name?: string
  slots?: readonly number[]
  /** Its label is not here: another one is being pointed at, and this one says only its value. */
  quiet?: boolean
  /** Marks on the axis and over the plot, from outside. */
  over?: (p: Plan) => ReactNode
  small?: boolean
  /** Room for the axis: the same for all the ones that are in line. */
  left?: number
  /** One under another: the days of all of them are in line. */
  inLine?: boolean
  /** On paper there is nothing to point with: each value is over its point. */
  written?: boolean
  /** Dragging over it with the mouse looks closer. */
  onRange?: (from: number, to: number) => void
}
export const useWidth = (box: React.RefObject<HTMLElement>): number => {
  const [w, set] = useState(640)
  useLayoutEffect(() => {
    const el = box.current; if (!el) return
    const read = (): void => { const n = el.clientWidth; if (n > 0) set(n) }
    read(); if (typeof ResizeObserver === 'undefined') return
    const o = new ResizeObserver(read); o.observe(el); return () => o.disconnect()
  }, [box])
  return w
}
/** Under this the names of the lying bars go over them. */
const NARROW = 480

export default function Graph({ a, say, form, at, held, onAt, onHold, height, scale: given, more, lit, name, slots, quiet, over, small, left, inLine, onRange, written }: GraphProps) {
  const { t } = useFig(), box = useRef<HTMLDivElement>(null), w = useWidth(box), n = a.steps.length, bars = form === 'bars', stacked = bars && w < NARROW
  const h = bars ? n * (stacked ? 48 : 32) + 8 : height ?? (small ? 96 : 180), scale = useMemo(() => given ?? scaleOf(a.series, a.unit, bars ? 300 : h - 32), [given, a, h, bars])
  const lasts = a.series.map((s) => { for (let i = n - 1; i >= 0; i--) if (s.values[i] !== null) return i; return -1 })
  const wide = Math.max(...scale.ticks.map((x) => say.tick(x).length), 1) * 7 + 10, names = !bars && !inLine && form === 'line' && a.series.length > 1 && w >= 560
  // As wide as the longest one asks for, and never more than a quarter of the drawing.
  const room = Math.round(Math.min(w / 4, Math.max(110, ...a.series.map((s) => say.series(s).length * 7.5 + (written ? 60 : 30)))))
  const plan = useMemo(() => {
    const first = planOf(form, n, a.series.length, scale, w, h, bars ? { left: stacked ? 0 : Math.min(200, Math.round(w * 0.3)), top: 4, bottom: 4, right: 64 } : { left: left ?? wide, top: 10, bottom: 24, right: names ? room : inLine ? 8 : form === 'line' ? 12 : 4 }, inLine)
    return stacked ? { ...first, plot: { ...first.plot, top: first.plot.top + 10, bottom: first.plot.bottom + 10 } } : first
  }, [form, n, a, scale, w, h, bars, stacked, wide, names, room, left, inLine])
  const spots = names ? ends(lasts.map((i, k) => (i < 0 ? plan.plot.bottom : yOf(plan, a.series[k].values[i]!))), plan.plot.top, plan.plot.bottom) : null
  const [finger, setFinger] = useState(false), shown = at ?? held, i = shown ? Math.min(shown.i, n - 1) : -1
  const find = useCallback((e: { clientX: number; clientY: number }): Spot => {
    const r = box.current!.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, k = nearest(plan, x, y)
    return { i: k, s: Math.max(0, bars ? 0 : closest(plan, a.series, k, x, y)) }
  }, [plan, a, bars])
  // The label is there in the frame of the movement, and not in the next one.
  const point = (e: PointerEvent): void => {
    if (!n) return; const s = find(e)
    if (onRange && e.pointerType === 'mouse' && e.type === 'pointerdown' && e.button === 0) { drag.current = { i: s.i, x: e.clientX }; setPulled(null) }
    else if (drag.current && e.buttons && Math.abs(e.clientX - drag.current.x) > 6) { e.currentTarget.setPointerCapture?.(e.pointerId); setPulled([Math.min(drag.current.i, s.i), Math.max(drag.current.i, s.i)]) }
    setFinger(e.pointerType === 'touch'); if (!at || s.i !== at.i || s.s !== at.s) flushSync(() => onAt(s))
  }
  const drag = useRef<{ i: number; x: number } | null>(null), [pulled, setPulled] = useState<[number, number] | null>(null), was = useRef(false)
  const drop = (): void => { was.current = !!pulled; if (pulled && pulled[1] > pulled[0]) onRange?.(...pulled); drag.current = null; setPulled(null) }
  const leave = (e: PointerEvent): void => { if (e.pointerType === 'mouse' || e.type === 'pointercancel') onAt(null) }
  useEffect(() => {
    if (!finger || !at) return
    const out = (e: Event): void => { if (!box.current?.contains(e.target as Node)) onAt(null) }
    document.addEventListener('pointerdown', out); return () => document.removeEventListener('pointerdown', out)
  }, [finger, at, onAt])
  const press = (e: MouseEvent): void => { if (was.current) { was.current = false; return } if (n) onHold(find(e), false) }
  const keys = (e: KeyboardEvent): void => {
    if (!n) return
    const now = shown ?? { i: n - 1, s: 0 }, back = bars ? 'ArrowUp' : 'ArrowLeft', on = bars ? 'ArrowDown' : 'ArrowRight'
    const to = e.key === back ? Math.max(0, now.i - 1) : e.key === on ? Math.min(n - 1, now.i + 1) : e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : null
    if (to !== null) { e.preventDefault(); setFinger(false); onAt({ ...now, i: to }) }
    else if (!bars && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); const m = a.series.length; onAt({ ...now, s: (now.s + (e.key === 'ArrowUp' ? m - 1 : 1)) % m }) }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onHold(now, true) }
    else if (e.key === 'Escape' && shown) { e.preventDefault(); e.stopPropagation(); onAt(null); if (held) onHold(null, true) }
  }
  const says = i >= 0 ? labelOf(a, say, i, more?.(i)) : null, last = labelOf(a, say, Math.max(0, n - 1), more?.(Math.max(0, n - 1)))
  const label = (): Box => {
    if (bars) { const v = a.series[0].values[i] ?? 0, y = rowOf(plan, i); return { left: plan.plot.left, right: plan.plot.left + Math.max(0, lengthOf(plan, v)) + 48, top: y - plan.mark / 2 - (stacked ? 22 : 4), bottom: y + plan.mark / 2 + 4 } }
    const x = xOf(plan, i), ys = a.series.flatMap((s) => (s.values[i] === null ? [] : [yOf(plan, s.values[i]!)])), half = form === 'columns' ? Math.max(4, plan.slot / 2) : 6
    return { left: x - half, right: x + half, top: (ys.length ? Math.min(...ys) : plan.plot.bottom) - 6, bottom: plan.plot.bottom }
  }
  const under = bars ? [] : named(n, plan.plot.right - plan.plot.left, Math.max(...a.steps.slice(0, 40).map((_, k) => say.axis(k).length), 1) * 7 + 14)
  return (
    <div ref={box} data-testid="fig" data-form={form} role="slider" tabIndex={0} aria-label={name ?? say.title} aria-orientation={bars ? 'vertical' : undefined} aria-valuemin={1} aria-valuemax={Math.max(1, n)} aria-valuenow={(i < 0 ? n - 1 : i) + 1} aria-valuetext={n ? (says && a.series.length > 1 && shown ? `${says.rows[shown.s]?.name ?? ''}: ${says.text}` : (says ?? last).text) : t('There are none here.')}
      onPointerMove={point} onPointerDown={point} onPointerUp={drop} onPointerLeave={leave} onPointerCancel={leave} onClick={press} onKeyDown={keys} onBlur={() => onAt(null)} className="fig cursor-pointer" style={{ height: h }}>
      <svg aria-hidden width={w} height={h}>
        {!bars && plan.scale.ticks.map((v) => <g key={v}><line x1={plan.plot.left} x2={plan.plot.right} y1={yOf(plan, v)} y2={yOf(plan, v)} stroke={v === 0 || v === plan.scale.lo ? 'var(--border-strong)' : 'var(--hair)'} shapeRendering="crispEdges" /><text x={plan.plot.left - 8} y={yOf(plan, v) + 4} textAnchor="end">{say.tick(v)}</text></g>)}
        <Gaps a={a} p={plan} />
        {i >= 0 && !bars && (form === 'columns' ? <rect x={xOf(plan, i) - plan.slot / 2} y={plan.plot.top} width={plan.slot} height={plan.plot.bottom - plan.plot.top} fill="var(--chosen)" /> : <line x1={xOf(plan, i)} x2={xOf(plan, i)} y1={plan.plot.top} y2={plan.plot.bottom} stroke="var(--border-control)" shapeRendering="crispEdges" />)}
        {i >= 0 && bars && <rect x={stacked ? -4 : 0} y={rowOf(plan, i) - plan.slot / 2 - (stacked ? 10 : 0)} width={w + (stacked ? 8 : 0)} height={plan.slot} rx="6" fill="var(--chosen)" />}
        {pulled && <rect data-testid="fig-pull" x={xOf(plan, pulled[0]) - (form === 'columns' ? plan.slot / 2 : 0)} y={plan.plot.top} width={xOf(plan, pulled[1]) - xOf(plan, pulled[0]) + (form === 'columns' ? plan.slot : 0)} height={plan.plot.bottom - plan.plot.top} fill="var(--chosen)" />}
        <Marks a={a} p={plan} slots={slots} />
        {over?.(plan)}
        {i >= 0 && a.series.map((s, k) => { const v = s.values[i]; if (v === null) return null; const c = lit?.(i) ?? (a.series.length < 2 && !slots ? 'var(--text)' : colour(slots?.[k] ?? k, 2, !!s.others)); if (form === 'line') return <circle key={s.key} cx={xOf(plan, i)} cy={yOf(plan, v)} r={k === shown!.s ? 6 : 4.5} fill={c} stroke="var(--fig-ground)" strokeWidth="2" />; const b = markOf(plan, i, k, a.series.length, v); return a.series.length < 2 && v !== 0 && !a.steps[i].going ? <rect key={s.key} x={b.left} y={b.top} width={b.right - b.left} height={b.bottom - b.top} rx={Math.min(3, plan.mark / 2)} fill={c} /> : null })}
        {bars ? a.steps.map((s, k) => { const v = a.series[0].values[k], x = plan.plot.left + (v === null ? 0 : lengthOf(plan, v)) + 8; return <text key={s.key} x={x} y={rowOf(plan, k) + 4} className={k === i ? 'fig-on' : 'fig-name'}>{v === null ? '–' : say.short(v)}</text> })
          : under.map((k) => <text key={k} x={xOf(plan, k)} y={h - 6} textAnchor={form === 'line' && !inLine && n > 1 ? (k === 0 && plan.plot.left < 30 ? 'start' : k === n - 1 && !names ? 'end' : 'middle') : 'middle'} className={k === i ? 'fig-on' : undefined}>{say.axis(k)}</text>)}
        {written && !bars && a.series.length === 1 && plan.slot >= 20 && a.series[0].values.map((v, k) => v !== null && <text key={k} x={xOf(plan, k)} y={yOf(plan, v) - 8} textAnchor="middle" className="fig-on">{say.short(v)}</text>)}
        {names && spots && a.series.map((s, k) => lasts[k] >= 0 && <g key={s.key}><line x1={xOf(plan, lasts[k]) + 7} x2={plan.plot.right + 14} y1={yOf(plan, s.values[lasts[k]]!)} y2={spots[k]} stroke={colour(slots?.[k] ?? k, 2, !!s.others)} opacity={Math.abs(spots[k] - yOf(plan, s.values[lasts[k]]!)) > 1 ? 1 : 0} /></g>)}
      </svg>
      {bars && a.steps.map((s, k) => <span key={s.key} aria-hidden className={`absolute left-0 pointer-events-none text-[13px] leading-[16px] line-clamp-1 [overflow-wrap:anywhere] ${k === i ? 'font-medium' : ''}`} style={stacked ? { top: rowOf(plan, k) - 28, right: 0 } : { top: rowOf(plan, k) - 8, width: plan.plot.left - 12 }}>{say.step(k)}</span>)}
      {names && spots && a.series.map((s, k) => <span key={s.key} aria-hidden className={`absolute pointer-events-none text-[13px] leading-[16px] truncate ${shown?.s === k && i >= 0 ? 'font-medium' : 'text-[var(--text-dim)]'}`} style={{ left: plan.plot.right + 18, top: spots[k] - 8, width: w - plan.plot.right - 18 }}>{say.series(s)}{written && lasts[k] >= 0 ? ` · ${say.short(s.values[lasts[k]]!)}` : ''}</span>)}
      {says && !quiet && <Label box={box} at={label()} over={finger} says={says} lit={shown!.s} />}
    </div>
  )
}
/** Whether the names go at the ends of the lines: if not, they are said above. */
export const namesOutside = (a: Answer, form: Form, width: number, inLine = false): boolean => a.series.length > 1 && !(form === 'line' && width >= 560 && !inLine)
