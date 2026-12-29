// All the levels at once, one over the other, to understand the place. It is a
// drawing and not a scale: they are at an even distance. To work, one level flat.

import { useEffect, useId, useMemo, useRef, useState } from 'react'
import type { Joined } from '../../../../lib/evidence/connectors'
import type { LevelFloor } from '../../../../lib/evidence/levels'
import { buildingOf, type Plan } from '../../../../lib/evidence/plan'
import type { Walked } from '../../../../lib/evidence/route'
import { useSceneTheme } from '../round/viewer/scene'
import { STRUCTURE } from './draw'
import { SheetOn, type Sheet } from './PlanView'
import { useS } from './strings'

/** Seen from the south and from above: what goes north goes up and to the right. */
const A = 0.94, B = 0.42, C = 0.4
/** More lines than these on one level make the page slow. */
const MOST = 12_000

export default function Stack({ floors, planOf, sheetsOf, joined, walks, floor, onFloor, onJoin }: {
  floors: readonly LevelFloor[]; planOf: (f: LevelFloor) => Plan; sheetsOf: (f: LevelFloor) => readonly Sheet[]; joined: readonly Joined[]; walks: readonly Walked[]
  floor: string | null; onFloor: (key: string) => void; onJoin: (id: string) => void
}) {
  const cut = useId(), { t } = useS(), dark = useSceneTheme() === 'dark', wrap = useRef<HTMLDivElement>(null), [wide, setWide] = useState(600)
  useEffect(() => { const el = wrap.current; if (!el) return; const o = new ResizeObserver(() => setWide(el.clientWidth || 600)); o.observe(el); return () => o.disconnect() }, [])
  const drawn = useMemo(() => floors.map((f) => { const p = planOf(f); let d = '', n = 0; for (let i = 0; i < p.of.length && n < MOST; i++) if (STRUCTURE.test(p.elements[p.of[i]].c)) { n++; d += `M${p.lines[i * 4].toFixed(2)} ${p.lines[i * 4 + 1].toFixed(2)}L${p.lines[i * 4 + 2].toFixed(2)} ${p.lines[i * 4 + 3].toFixed(2)}` } return { f, d, origin: p.origin, box: buildingOf(p) } }), [floors, planOf])
  const boxes = drawn.flatMap((x) => (x.box ? [x.box] : [])), box = boxes.length ? boxes.reduce((a, b) => ({ x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1) })) : { x0: 0, y0: 0, x1: 40, y1: 20 }
  const w = Math.max(1, box.x1 - box.x0), h = Math.max(1, box.y1 - box.y0), name = Math.min(150, wide * 0.24), k = Math.min(9, (wide - name - 24) / (w * A + h * B)), tall = h * C * k, step = Math.max(64, tall + 26), all = step * (floors.length - 1) + tall + 40
  // The lowest one is the first of the list, and goes at the bottom.
  const base = (i: number): number => all - 20 - i * step, X = (x: number, y: number): number => name + 12 + ((x - box.x0) * A + (y - box.y0) * B) * k, Y = (i: number, y: number): number => base(i) - (y - box.y0) * C * k
  const at = (level: string): number => floors.findIndex((f) => f.ids.includes(level)), blind = floors.some((f) => f.unknown)
  return (
    <div ref={wrap} data-testid="site-stack" className="rounded-[10px] border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
      <svg width={wide} height={all} role="group" aria-label={t('All the levels, one over the other')} className="block">
        {drawn.map(({ f, d, origin }, i) => { const on = f.key === floor, o = [X(origin[0], origin[1]), Y(i, origin[1])], edge = `M${X(box.x0, box.y0)} ${Y(i, box.y0)}L${X(box.x1, box.y0)} ${Y(i, box.y0)}L${X(box.x1, box.y1)} ${Y(i, box.y1)}L${X(box.x0, box.y1)} ${Y(i, box.y1)}Z`; return (
          <g key={f.key} role="button" tabIndex={0} aria-label={f.name || f.key} onClick={() => onFloor(f.key)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onFloor(f.key) } }} className="group cursor-pointer outline-none" data-level={f.key}>
            {/* A sheet has its margins and its box of titles: over the level next to it they would only be noise. */}
            <clipPath id={`${cut}${i}`}><path d={edge} /></clipPath>
            <path d={edge} fill="var(--surface-2)" fillOpacity={0.82} stroke={on ? 'var(--accent)' : 'var(--border-control)'} strokeWidth={on ? 2 : 1} strokeDasharray={f.unknown ? '6 4' : undefined} className="group-hover:stroke-[var(--accent)] group-focus-visible:stroke-[var(--focus-ring)] group-focus-visible:[stroke-width:3]" />
            <g clipPath={`url(#${cut}${i})`} pointerEvents="none"><g transform={`matrix(${A * k} 0 ${B * k} ${-C * k} ${o[0]} ${o[1]})`} pointerEvents="none">{sheetsOf(f).map((s) => <SheetOn key={s.id} s={{ ...s, opacity: 0.75 }} dark={dark} origin={origin} />)}<path d={d} fill="none" stroke="var(--text)" strokeWidth={0.9} vectorEffect="non-scaling-stroke" /></g></g>
            <text x={10} y={Y(i, box.y0) - tall / 2} fontSize={14} fontWeight={on ? 600 : 500} fill="var(--text)">{fits(f.name || f.key, name)}</text>
            {f.unknown && <text x={10} y={Y(i, box.y0) - tall / 2 + 17} fontSize={12} fill="var(--text-dim)">{t('Without a height')}</text>}
          </g>) })}
        <g fill="none" strokeLinecap="round" strokeLinejoin="round" pointerEvents="none" data-testid="site-stack-walks">{walks.map((r) => { let d = '', last: [number, number] | null = null
          for (const l of r.legs) { const i = l.level ? at(l.level) : -1; if (i < 0) continue; for (const [x, y] of l.path) { const q: [number, number] = [X(x, y), Y(i, y)]; d += `${last ? 'L' : 'M'}${q[0].toFixed(1)} ${q[1].toFixed(1)}`; last = q } }
          return <g key={r.id}><path d={d} stroke="var(--surface)" strokeWidth={5} opacity={0.85} /><path d={d} stroke="var(--accent)" strokeWidth={2.2} /></g> })}</g>
        {joined.filter((c) => c.at.length > 1).map((c) => { const pts = c.at.map((s) => [X(s.x, s.y), Y(at(s.level), s.y)] as const).filter((p) => Number.isFinite(p[1])), top = pts[pts.length - 1], ink = c.out ? 'var(--danger)' : 'var(--text)'; return top && (
          <g key={c.id} role="button" tabIndex={0} aria-label={c.out ? t('{{code}}, out of service', { code: c.code }) : c.code} onClick={() => onJoin(c.id)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onJoin(c.id) } }} className="cursor-pointer outline-none group" data-join={c.id}>
            <path d={pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('')} fill="none" stroke="transparent" strokeWidth={22} />
            <path d={pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('')} fill="none" stroke={ink} strokeWidth={c.out ? 3 : 2} strokeDasharray={c.out ? '5 5' : undefined} className="group-focus-visible:stroke-[var(--focus-ring)]" />
            {pts.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={4} fill="var(--surface)" stroke={ink} strokeWidth={2} />)}
            <text x={(pts[0][0] + top[0]) / 2 + 8} y={(pts[0][1] + top[1]) / 2 + 4} fontSize={12.5} fontWeight={c.out ? 600 : 400} fill={ink} stroke="var(--surface)" strokeWidth={3.5} paintOrder="stroke" strokeLinejoin="round">{c.code}</text>
          </g>) })}
      </svg>
      <p className="px-3 pb-3 text-[13px] text-[var(--text-dim)]">{blind ? t('It is a drawing: the levels are at an even distance, and the one with a dashed edge has no known height. Press one to open it.') : t('It is a drawing: the levels are at an even distance. Press one to open it.')}</p>
    </div>
  )
}
/** About seven pixels for each letter; a wide one counts for two. */
function fits(s: string, room: number): string { let n = 0, out = ''; for (const c of s) { n += c > '\u2e80' ? 14 : 7.4; if (n > room - 16) return `${out.trimEnd()}…`; out += c } return out }
