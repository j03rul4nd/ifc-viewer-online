// An axis on the plan, with the numbers that the ground says. They are the ones
// that fit: more when one gets closer.

import { useMemo } from 'react'
import { alongOf, metresOf, pointAt, signsOf, stationText, type Axis } from '../../../../lib/evidence/axis'

const STEPS = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10_000, 50_000], ROOM = 84

export interface AxisDrawn { id: string; axis: Axis }
interface Box { x0: number; y0: number; x1: number; y1: number }
/** From where to where of the path is inside, in one or several pieces. */
export function inside(path: Axis['path'], b: Box): Array<[number, number]> {
  const at = metresOf(path), out: Array<[number, number]> = []
  for (let i = 0; i < path.length - 1; i++) {
    const [x, y] = path[i], dx = path[i + 1][0] - x, dy = path[i + 1][1] - y; let a = 0, z = 1
    for (const [d, lo, hi] of [[dx, b.x0 - x, b.x1 - x], [dy, b.y0 - y, b.y1 - y]]) { if (d === 0) { if (lo > 0 || hi < 0) z = -1; continue } a = Math.max(a, Math.min(lo / d, hi / d)); z = Math.min(z, Math.max(lo / d, hi / d)) }
    if (a > z) continue
    const len = at[i + 1] - at[i], from = at[i] + a * len, to = at[i] + z * len, last = out[out.length - 1]
    if (last && from - last[1] < 1e-6) last[1] = to; else out.push([from, to])
  }
  return out
}
export const stepFor = (k: number): number => STEPS.find((s) => s * k >= ROOM) ?? STEPS[STEPS.length - 1]

export default function AxisOn({ axes, chosen, X, Y, k, size, lang }: { axes: readonly AxisDrawn[]; chosen: string | null; X: (x: number) => number; Y: (y: number) => number; k: number; size: { w: number; h: number }; lang: string }) {
  const cx = (size.w / 2 - X(0)) / k, cy = (Y(0) - size.h / 2) / k, w = (size.w / 2 + 40) / k, h = (size.h / 2 + 40) / k, box = useMemo(() => ({ x0: cx - w, y0: cy - h, x1: cx + w, y1: cy + h }), [cx, cy, w, h])
  const seen = useMemo(() => axes.map((a) => ({ ...a, pieces: inside(a.axis.path, box) })), [axes, box]), step = stepFor(k)
  return (
    <g aria-hidden pointerEvents="none" data-testid="site-axes">{seen.map(({ id, axis, pieces }) => {
      const on = id === chosen, d = pieces.map(([a, b]) => [pointAt(axis, a), ...between(axis, a, b), pointAt(axis, b)].map(([x, y], i) => `${i ? 'L' : 'M'}${X(x).toFixed(1)} ${Y(y).toFixed(1)}`).join('')).join('')
      return <g key={id} opacity={on ? 1 : 0.55}>
        <path d={d} fill="none" stroke="var(--surface)" strokeWidth={5} strokeLinejoin="round" opacity={0.8} /><path d={d} fill="none" stroke="var(--info)" strokeWidth={on ? 2 : 1.5} strokeDasharray="14 4 3 4" strokeLinejoin="round" />
        {on && pieces.flatMap(([a, b]) => signsOf(axis, step, a, b)).slice(0, 200).map(({ m, says }) => {
          const [x, y] = pointAt(axis, m), [u, v] = pointAt(axis, m, 1), px = X(x), py = Y(y), dx = u - x, dy = -(v - y), text = stationText(says, lang), far = 9 + Math.abs(dx) * text.length * 3.6 + Math.abs(dy) * 8
          return <g key={m}><path d={`M${px - dx * 6} ${py - dy * 6}L${px + dx * 6} ${py + dy * 6}`} stroke="var(--info)" strokeWidth={2} /><text x={px + dx * far} y={py + dy * far + 4} textAnchor="middle" fontSize={12} fontWeight={500} fill="var(--info)" stroke="var(--surface)" strokeWidth={3.5} strokeLinejoin="round" paintOrder="stroke">{text}</text></g>
        })}
      </g>
    })}</g>
  )
}
function between(a: Axis, from: number, to: number): Array<readonly [number, number, number | null]> { const at = metresOf(a.path); return a.path.filter((_, i) => at[i] > from + 1e-6 && at[i] < to - 1e-6) }
/** The axis nearest to a point: where there are several, the one that is asked is the one of what was pressed. */
export function nearestAxis(axes: readonly AxisDrawn[], p: readonly [number, number]): AxisDrawn | null {
  let best: AxisDrawn | null = null, d = Infinity
  for (const a of axes) { const got = alongOf(a.axis, p)[0]; if (!got || got.past) continue; if (Math.abs(got.off) < d) { d = Math.abs(got.off); best = a } }
  return best
}
