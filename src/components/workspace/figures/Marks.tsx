// The marks of a graph, still. Colour is never alone: each line has its dashes
// and each name stands beside its own.

import { memo } from 'react'
import type { Answer, Step } from '../../../lib/workspace/figures/types'
import { markOf, pathOf, xOf, yOf, type Plan } from './draw'

/** Whole, and then with dashes: in black and white they are still five lines. */
const DASH = ['', '7 4', '2 4', '10 4 2 4', '14 5', '5 3 1 3']
export const colour = (k: number, n: number, rest = false): string => (n < 2 ? 'var(--text-dim)' : rest ? 'var(--fig-rest)' : `var(--fig-${(k % 6) + 1})`)
export function Key({ k, rest, className = '' }: { k: number; rest?: boolean; className?: string }) {
  return <svg aria-hidden width="16" height="8" viewBox="0 0 16 8" className={`shrink-0 ${className}`}><line x1="0" x2="16" y1="4" y2="4" stroke={colour(k, 2, rest)} strokeWidth="3" strokeDasharray={DASH[k % 6]} /></svg>
}
const MANY = 24
/** All that does not change while somebody points. */
export const Marks = memo(function Marks({ a, p, slots }: { a: Pick<Answer, 'series' | 'steps'>; p: Plan; /** The colour of each series: it follows the thing, whatever is beside it. */ slots?: readonly number[] }) {
  const n = a.series.length, cut = (i: number): boolean => !!a.steps[i].cut, slot = (k: number): number => slots?.[k] ?? k
  return <>{a.series.map((s, k) => {
    const c = colour(slot(k), slots ? 2 : n, !!s.others)
    if (p.form !== 'line') return <g key={s.key}>{s.values.map((v, i) => {
      if (v === null) return null
      const b = markOf(p, i, k, n, v), going = a.steps[i].going && v !== 0, r = Math.min(4, p.mark / 2, Math.abs(p.form === 'bars' ? b.right - b.left : b.bottom - b.top))
      // The one that has not ended is hollow: it is not less than the one before, it is not finished.
      return <path key={i} d={bar(b, r, p.form === 'bars' ? 'right' : v < 0 ? 'down' : 'up')} fill={going ? 'none' : c} stroke={going ? c : 'none'} strokeWidth={going ? 1.5 : 0} data-mark={`${k}.${i}`} />
    })}</g>
    const { lines, alone } = pathOf(p, s.values, cut), last = s.values.length - 1
    return <g key={s.key}>
      {lines.map((d) => <path key={d.slice(0, 40)} d={d} fill="none" stroke={c} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" strokeDasharray={n > 1 ? DASH[slot(k) % 6] || undefined : undefined} />)}
      {(p.n <= MANY && n < 3 ? s.values.flatMap((v, i) => (v === null ? [] : [i])) : [...new Set([...alone, ...(s.values[last] !== null ? [last] : [])])]).map((i) => { const hollow = !!a.steps[i].going; return <circle key={i} cx={xOf(p, i)} cy={yOf(p, s.values[i]!)} r={i === last || alone.includes(i) ? 4 : 3} fill={hollow ? 'var(--fig-ground)' : c} stroke={hollow ? c : 'var(--fig-ground)'} strokeWidth="2" /> })}
    </g>
  })}</>
})
/** The end of the value is round, and the side of the nought is straight. */
function bar(b: { left: number; top: number; right: number; bottom: number }, r: number, to: 'up' | 'down' | 'right'): string {
  const { left: l, top: t, right: e, bottom: o } = b
  if (e - l <= 0 || o - t <= 0) return ''
  return to === 'right' ? `M${l},${t}H${e - r}Q${e},${t} ${e},${t + r}V${o - r}Q${e},${o} ${e - r},${o}H${l}Z` : to === 'up' ? `M${l},${o}V${t + r}Q${l},${t} ${l + r},${t}H${e - r}Q${e},${t} ${e},${t + r}V${o}Z` : `M${l},${t}V${o - r}Q${l},${o} ${l + r},${o}H${e - r}Q${e},${o} ${e},${o - r}V${t}Z`
}
/** Where nothing is known: a place, and not a nought. */
export const Gaps = memo(function Gaps({ a, p }: { a: Pick<Answer, 'series' | 'steps'>; p: Plan }) {
  const none = a.steps.flatMap((s: Step, i) => (a.series.every((x) => x.values[i] === null) ? [i] : [])); if (!none.length || p.form === 'bars') return null
  const w = p.form === 'line' ? p.slot : p.slot, spans: Array<[number, number]> = []
  for (const i of none) { const l = spans[spans.length - 1]; if (l && l[1] === i - 1) l[1] = i; else spans.push([i, i]) }
  return <>{spans.map(([x, y]) => { const from = Math.max(p.plot.left, xOf(p, x) - w / 2), to = Math.min(p.plot.right, xOf(p, y) + w / 2); return <rect key={x} data-testid="fig-gap" x={from} y={p.plot.top} width={Math.max(0, to - from)} height={p.plot.bottom - p.plot.top} fill="var(--point)" /> })}</>
})
