// Where everything of a graph goes: pure numbers, so that the drawing, what the
// pointer finds and where its label stands are the same and can be tried
// without a screen. Pixels of the page, never a drawing that is stretched.

import { type Answer, type Form, type Series, type Unit } from '../../../lib/workspace/figures/types'
import { isTime } from '../../../lib/workspace/figures/types'

export interface Box { left: number; top: number; right: number; bottom: number }
/** The forms that tell the truth of this answer; the first one is the one that is drawn. */
export function formsOf(a: Pick<Answer, 'ask' | 'how' | 'series' | 'steps'>, width = 800): Form[] {
  if (!isTime(a.ask.by) && a.ask.by !== 'version') return ['bars']
  const n = a.series.length, goes = a.how === 'there' || a.how === 'one' || a.how === 'half' || a.how === 'share'
  // Columns that are too thin to be told apart, side by side, are each one in its own.
  const thin = n > 1 && (width - 40) / Math.max(1, a.steps.length) / n < 5, one: Form = goes ? 'line' : 'columns'
  if (n < 2) return goes ? ['line', 'columns'] : ['columns', 'line']
  return n > 4 || (one === 'columns' && thin) ? ['small', ...(n <= 6 ? ['line' as const] : [])] : one === 'line' ? ['line', 'small'] : ['columns', 'small', 'line']
}
/** What the axis says: from where to where, and at which values there is a line. Columns begin at nought; the score does not, and then its two ends are written. */
export interface Scale { lo: number; hi: number; ticks: number[] }
/** Round tens around the scores, so a change of one point is not drawn as a cliff. */
export function around(scores: readonly number[]): [lo: number, hi: number] {
  const lo = Math.max(0, Math.floor((Math.min(...scores) - 3) / 10) * 10), hi = Math.min(100, Math.ceil((Math.max(...scores) + 3) / 10) * 10)
  return hi - lo >= 20 ? [lo, hi] : hi >= 20 ? [hi - 20, hi] : [0, 20]
}
const nice = (n: number): number => { const p = 10 ** Math.floor(Math.log10(n)), m = n / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p }
export function scaleOf(series: ReadonlyArray<Pick<Series, 'values'>>, unit: Unit, height: number): Scale {
  let lo = 0, hi = 0; const known: number[] = []
  for (const s of series) for (const v of s.values) if (v !== null) { if (v < lo) lo = v; if (v > hi) hi = v; if (unit === 'score') known.push(v) }
  if (unit === 'score') { const [a, b] = known.length ? around(known) : [0, 100]; return { lo: a, hi: b, ticks: [a, b] } }
  if (unit === 'share') return { lo: 0, hi: 1, ticks: height < 100 ? [0, 1] : [0, 0.5, 1] }
  if (hi === lo) return { lo: 0, hi: 1, ticks: [0] }
  const parts = height < 100 ? 1 : height < 200 ? 2 : 4
  let step = nice((hi - lo) / parts); if (unit === 'things' && step < 1) step = 1; if (unit === 'things' && step === 2.5) step = 3
  const from = Math.floor(lo / step), to = Math.ceil(hi / step), ticks = Array.from({ length: to - from + 1 }, (_, i) => Math.round((from + i) * step * 1e6) / 1e6)
  return { lo: ticks[0], hi: ticks[ticks.length - 1], ticks }
}

/** One set of axes. In the lying bars `x` is the value and `y` the kind. */
export interface Plan {
  form: Exclude<Form, 'small'>
  /** Where the marks go. */
  plot: Box; scale: Scale; n: number
  /** The width of what a point has for itself, and of its mark. */
  slot: number; mark: number
  /** A line with its points in the middle of their place, as columns have it: one under another, a day is under itself. */
  mid?: true
}
export const ROW = 28, LINE_ROW = 34
export function planOf(form: Plan['form'], n: number, series: number, scale: Scale, w: number, h: number, pad: Partial<Box> = {}, mid = false): Plan {
  const plot: Box = { left: pad.left ?? 32, top: pad.top ?? 8, right: w - (pad.right ?? 8), bottom: h - (pad.bottom ?? 24) }
  if (form === 'bars') { const slot = (plot.bottom - plot.top) / Math.max(1, n); return { form, plot, scale, n, slot, mark: Math.max(4, Math.min(16, slot * 0.5)) } }
  const wide = plot.right - plot.left, slot = form === 'line' && !mid ? (n > 1 ? wide / (n - 1) : wide) : wide / Math.max(1, n)
  return { form, plot, scale, n, slot, ...(mid && form === 'line' ? { mid: true as const } : {}), mark: Math.max(1, Math.min(24, (slot * 0.72 - 2 * (series - 1)) / series)) }
}
export const xOf = (p: Plan, i: number): number => (p.form === 'line' && !p.mid ? (p.n > 1 ? p.plot.left + i * p.slot : (p.plot.left + p.plot.right) / 2) : p.plot.left + (i + 0.5) * p.slot)
export const yOf = (p: Plan, v: number): number => p.plot.bottom - ((v - p.scale.lo) / (p.scale.hi - p.scale.lo || 1)) * (p.plot.bottom - p.plot.top)
export const rowOf = (p: Plan, i: number): number => p.plot.top + (i + 0.5) * p.slot
export const lengthOf = (p: Plan, v: number): number => ((v - p.scale.lo) / (p.scale.hi - p.scale.lo || 1)) * (p.plot.right - p.plot.left)
/** The mark of one value: a column from nought, or a lying bar. Something that is there is never drawn as nothing. */
export function markOf(p: Plan, i: number, s: number, series: number, v: number): Box {
  if (p.form === 'bars') { const y = rowOf(p, i), l = v === 0 ? 0 : Math.max(2, lengthOf(p, v)); return { left: p.plot.left, top: y - p.mark / 2, right: p.plot.left + l, bottom: y + p.mark / 2 } }
  const gap = p.mark < 3 ? 0 : 2, all = series * p.mark + (series - 1) * gap, left = xOf(p, i) - all / 2 + s * (p.mark + gap), zero = yOf(p, Math.max(p.scale.lo, 0)), y = v === 0 ? zero : v > 0 ? Math.min(zero - 2, yOf(p, v)) : Math.max(zero + 2, yOf(p, v))
  return { left, right: left + p.mark, top: Math.min(zero, y), bottom: Math.max(zero, y) }
}
/** The point nearest to the pointer: nobody has to hit a dot. */
export function nearest(p: Plan, x: number, y: number): number {
  if (!p.n) return -1
  const k = p.form === 'bars' ? Math.floor((y - p.plot.top) / p.slot) : p.form === 'line' && !p.mid ? Math.round((x - p.plot.left) / (p.slot || 1)) : Math.floor((x - p.plot.left) / p.slot)
  return Math.max(0, Math.min(p.n - 1, k))
}
/** And of the series that are in that place, the one that is closest. −1: none has a value there. */
export function closest(p: Plan, series: ReadonlyArray<Pick<Series, 'values'>>, i: number, x: number, y: number): number {
  let best = -1, far = Infinity
  series.forEach((s, k) => {
    const v = s.values[i]; if (v === null || v === undefined) return
    let d = Math.abs(y - yOf(p, v)); if (p.form === 'columns') { const b = markOf(p, i, k, series.length, v); d = x < b.left ? b.left - x : x > b.right ? x - b.right : 0 }
    if (d < far) { far = d; best = k }
  })
  return best
}

/** Where the label stands, on the screen. It is beside what is pointed at, never on it, and always inside. With a finger, over it. */
export function placeLabel(at: Box, size: { w: number; h: number }, view: Box, over: boolean): { left: number; top: number } {
  const GAP = 12, inX = (x: number): number => Math.max(view.left + 8, Math.min(x, view.right - 8 - size.w)), inY = (y: number): number => Math.max(view.top + 8, Math.min(y, view.bottom - 8 - size.h))
  const right = at.right + GAP + size.w <= view.right - 8, left = at.left - GAP - size.w >= view.left + 8, up = at.top - GAP - size.h >= view.top + 8, middle = (at.left + at.right) / 2 - size.w / 2
  if (over ? !up : right || left) { if (right || left) return { left: right ? at.right + GAP : at.left - GAP - size.w, top: inY(at.top + Math.min(24, (at.bottom - at.top) / 2) - size.h / 2) } }
  if (up) return { left: inX(middle), top: at.top - GAP - size.h }
  return { left: inX(middle), top: Math.min(at.bottom + GAP, view.bottom - 8 - size.h) }
}

/** Which of them have their name under the axis: the first and the last always, and the others that fit. */
export function named(n: number, width: number, each: number): number[] {
  if (n <= 1) return n ? [0] : []
  const room = Math.max(2, Math.floor(width / each)); if (n <= room) return Array.from({ length: n }, (_, i) => i)
  const step = Math.ceil((n - 1) / (room - 1)), out: number[] = []
  for (let i = 0; i < n - 1 - step * 0.6; i += step) out.push(i)
  return [...out, n - 1]
}
/** Points for a line, broken where nothing is known and where the rules changed. With more of them than pixels, the highest and the lowest of each pixel. */
export function pathOf(p: Plan, values: ReadonlyArray<number | null>, cut: (i: number) => boolean): { lines: string[]; alone: number[] } {
  const parts: number[][] = []; let now: number[] = []
  values.forEach((v, i) => { if (v === null || cut(i)) { if (now.length) parts.push(now); now = [] } if (v !== null) now.push(i) }); if (now.length) parts.push(now)
  const f = (n: number): string => (Math.round(n * 10) / 10).toString(), at = (i: number): string => `${f(xOf(p, i))},${f(yOf(p, values[i]!))}`
  return { alone: parts.filter((l) => l.length === 1).map((l) => l[0]), lines: parts.filter((l) => l.length > 1).map((l) => {
    if (p.slot >= 1) return `M${l.map(at).join('L')}`
    const out: number[] = [], per = Math.ceil(1 / p.slot)
    for (let k = 0; k < l.length; k += per) { const g = l.slice(k, k + per), hi = g.reduce((a, b) => (values[b]! > values[a]! ? b : a)), lo = g.reduce((a, b) => (values[b]! < values[a]! ? b : a)); out.push(...[...new Set([g[0], hi, lo, g[g.length - 1]])].sort((a, b) => a - b)) }
    return `M${out.map(at).join('L')}`
  }) }
}
/** Names at the ends of the lines, moved apart when they would be one over another. Null: they do not fit, and they are said above. */
export function ends(ys: readonly number[], top: number, bottom: number, each = 16): number[] | null {
  if (ys.length * each > bottom - top) return null
  const order = ys.map((y, i) => ({ y, i })).sort((a, b) => a.y - b.y), out = order.map((o) => o.y)
  for (let k = 1; k < out.length; k++) out[k] = Math.max(out[k], out[k - 1] + each)
  const over = out[out.length - 1] - bottom; if (over > 0) { out[out.length - 1] -= over; for (let k = out.length - 2; k >= 0; k--) out[k] = Math.min(out[k], out[k + 1] - each) }
  // Far from its line, a name is of nobody.
  if (order.some((o, k) => Math.abs(out[k] - o.y) > each * 1.5)) return null
  const back: number[] = []; order.forEach((o, k) => { back[o.i] = out[k] }); return back
}

