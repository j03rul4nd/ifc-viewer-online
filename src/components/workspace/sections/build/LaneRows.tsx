// The bar, opened: a lane for each model and for each other thing that has a day.
// All of them have the width of day of the bar, and one line of the day goes
// through them. Docs: JOB_IN_TIME.md, "A", and ./lanes for who fills them.

import { memo, useMemo, useRef, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { isoDay, isoOf, weekOf, type Day } from '../../../../lib/workspace/build/days'
import { fmtInt } from '../../ui'
import type { Band, Lane, Mark } from './lanes'
import { shortDay, spanText } from './say'
import { useB } from './strings'

export interface Scale { first: Day; last: Day; wide: number }
export interface LanesProps extends Scale {
  lanes: readonly Lane[]; folded: ReadonlySet<string>
  onFold: (id: string) => void
  /** The lanes in the order of the person. */
  onOrder: (ids: string[]) => void
  /** Several that fall in the same place: they are said one by one in the side. */
  onMany: (l: Lane, m: readonly Mark[]) => void
}
/** Of a day, in per cent of the bar: where it begins. */
export const placeOf = (s: Scale, d: Day): number => ((d - s.first) / (s.last - s.first + 1)) * 100
const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--focus-ring)]'
export const LABEL = 148
const touch = (): boolean => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches

interface Bunch { x: number; marks: Mark[]; d: Day }
/** The ones that would fall one over another are one, with its number. Pure. */
export function bunches(marks: readonly Mark[], s: Scale, near: number): Bunch[] {
  const out: Bunch[] = [], l = marks.flatMap((m) => { const d = isoDay(m.day); return d === null || d < s.first || d > s.last ? [] : [{ m, d }] }).sort((a, b) => a.d - b.d)
  for (const { m, d } of l) {
    const x = placeOf(s, d) + 50 / (s.last - s.first + 1), o = out[out.length - 1]
    if (o && ((x - o.x) / 100) * s.wide < near) o.marks.push(m); else out.push({ x, marks: [m], d })
  }
  return out
}

/** Closed: a tick. Open: hollow. Mine: the accent. Never only a colour. */
export function Dot({ tone, n = 1 }: { tone: Mark['tone']; n?: number }) {
  if (n > 1) return <span aria-hidden className="grid place-items-center min-w-[20px] h-5 px-1 rounded-full bg-[var(--surface)] border border-[var(--border-control)] text-[12px] leading-none font-medium tabular-nums">{fmtInt(n)}</span>
  if (tone === 'closed') return <svg aria-hidden viewBox="0 0 14 14" className="w-[14px] h-[14px]"><circle cx="7" cy="7" r="6.5" fill="var(--text-dim)" /><path d="M4.2 7.2 6.2 9.1l3.6-4" fill="none" stroke="var(--surface)" strokeWidth="1.6" /></svg>
  return <span aria-hidden className={`block w-3 h-3 rounded-full ${tone === 'open' ? 'border-[3px] border-[var(--danger)] bg-[var(--surface)]' : tone === 'mine' ? 'bg-[var(--accent)]' : 'bg-[var(--text)]'}`} />
}

const Marks = memo(function Marks({ lane, s, onMany }: { lane: Lane; s: Scale; onMany: LanesProps['onMany'] }) {
  const { t, lang } = useB(), l = useMemo(() => bunches(lane.marks, s, touch() ? 40 : 22), [lane.marks, s.first, s.last, s.wide]) // eslint-disable-line react-hooks/exhaustive-deps
  const row = useRef<HTMLDivElement>(null)
  // One stop of the keyboard for each lane: inside it, the arrows.
  const key = (e: React.KeyboardEvent): void => { const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!by) return; const all = [...row.current!.querySelectorAll('button')], i = all.indexOf(document.activeElement as HTMLButtonElement); if (i < 0) return; e.preventDefault(); e.stopPropagation(); all[Math.max(0, Math.min(all.length - 1, i + by))].focus() }
  return <div ref={row} onKeyDown={key}>
    {lane.marks.map((m) => { const a = m.to ? isoDay(m.day) : null, b = m.to ? isoDay(m.to) : null; if (a === null || b === null || b <= a || b < s.first || a > s.last) return null; const x = placeOf(s, Math.max(a, s.first)); return <span key={`t${m.id}`} aria-hidden className="absolute top-1/2 -mt-px h-[2px] bg-[var(--border-control)]" style={{ left: `${x}%`, width: `${placeOf(s, Math.min(b, s.last) + 1) - x}%` }} /> })}
    {l.map((b, i) => { const m = b.marks[0], n = b.marks.length, text = n > 1 ? `${lane.label}: ${fmtInt(n)}. ${spanText(isoDay(m.day)!, isoDay(b.marks[n - 1].day)!, lang)}` : `${m.label}. ${shortDay(b.d, lang)}${m.tone === 'open' ? `. ${t('Open')}` : m.tone === 'closed' ? `. ${t('Closed')}` : ''}`
      return <button key={m.id} type="button" tabIndex={i ? -1 : 0} aria-label={text} title={text} onPointerDown={(e) => e.stopPropagation()} onClick={() => (n > 1 ? onMany(lane, b.marks) : m.onPress())} className={`k-still absolute top-1/2 -translate-x-1/2 -translate-y-1/2 grid place-items-center w-6 h-6 max-sm:w-11 max-sm:h-11 rounded-full hover:bg-[var(--soft-2)] ${ring}`} style={{ left: `${b.x}%` }}><Dot n={n} tone={m.tone} /></button> })}
  </div>
})

/** A stage: its name on it, and its ends can be dragged. */
function Stage({ b, s }: { b: Band; s: Scale }) {
  const { lang } = useB(), a = isoDay(b.from), z = isoDay(b.to), [drag, setDrag] = useState<{ from: Day; to: Day } | null>(null), was = useRef<{ x: number; end: 'from' | 'to' } | null>(null)
  if (a === null || z === null) return null
  const from = drag?.from ?? a, to = drag?.to ?? z; if (to < s.first || from > s.last) return null
  const x = placeOf(s, Math.max(from, s.first)), w = placeOf(s, Math.min(to, s.last) + 1) - x, day = (e: React.PointerEvent): number => Math.round(((e.clientX - was.current!.x) / s.wide) * (s.last - s.first + 1))
  const end = (which: 'from' | 'to'): React.ReactNode => b.onMove && <span aria-hidden className={`absolute inset-y-0 w-2 cursor-ew-resize touch-none ${which === 'from' ? 'left-0' : 'right-0'}`}
    onPointerDown={(e) => { e.stopPropagation(); e.currentTarget.setPointerCapture(e.pointerId); was.current = { x: e.clientX, end: which }; setDrag({ from: a, to: z }) }}
    onPointerMove={(e) => { if (!was.current) return; const by = day(e); setDrag(which === 'from' ? { from: Math.min(z, a + by), to: z } : { from: a, to: Math.max(a, z + by) }) }}
    onPointerUp={() => { const d = drag; was.current = null; setDrag(null); if (d && (d.from !== a || d.to !== z)) b.onMove!(isoOf(d.from), isoOf(d.to)) }} onPointerCancel={() => { was.current = null; setDrag(null) }} />
  const said = `${b.label}${b.sub ? `. ${b.sub}` : ''}. ${spanText(from, to, lang)}`
  return <span className="absolute inset-y-[3px] group/band" style={{ left: `${x}%`, width: `${w}%` }}>
    <button type="button" aria-label={said} title={said} onPointerDown={(e) => e.stopPropagation()} onClick={b.onPress} className={`k-still flex items-center w-full h-full px-2 rounded-[6px] bg-[var(--soft-2)] text-left text-[12px] leading-none overflow-hidden whitespace-nowrap ${ring}`}><span className="font-medium truncate shrink-0 max-w-full">{b.label}</span>{b.sub && <span className="ml-1.5 text-[var(--text-dim)] truncate">{b.sub}</span>}</button>{end('from')}{end('to')}
  </span>
}

const Drawing = memo(function Drawing({ lane, s }: { lane: Lane; s: Scale }) {
  const from = (lane.weeksFrom ? isoDay(lane.weeksFrom) : null) ?? weekOf(s.first), most = Math.max(1, ...lane.weeks ?? [])
  return <>{(lane.weeks ?? []).map((n, i) => { const a = Math.max(s.first, from + i * 7), b = Math.min(s.last + 1, from + i * 7 + 7); return n > 0 && b > a ? <span key={i} aria-hidden className="absolute bottom-0 rounded-t-sm bg-[var(--text-faint)] opacity-60" style={{ left: `${placeOf(s, a)}%`, width: `max(1px, calc(${placeOf(s, b) - placeOf(s, a)}% - 1px))`, height: `${Math.max(12, (n / most) * 100)}%` }} /> : null })}</>
})

export const highOf = (l: Lane, folded: boolean): number => (folded ? 14 : l.bands?.length ? 28 : l.marks.length ? 28 : 24)
export default memo(function Lanes(p: LanesProps) {
  const { t } = useB(), { lanes, folded } = p, s: Scale = { first: p.first, last: p.last, wide: p.wide }, [held, setHeld] = useState<string | null>(null), box = useRef<HTMLUListElement>(null), y0 = useRef(0), moved = useRef(false)
  const put = (id: string, to: number): void => { const l = lanes.map((x) => x.id), i = l.indexOf(id), k = Math.max(0, Math.min(l.length - 1, to)); if (i === k) return; l.splice(i, 1); l.splice(k, 0, id); p.onOrder(l) }
  const over = (y: number): number => { const rows = [...box.current!.children]; let n = 0; for (const [i, r] of rows.entries()) { const b = r.getBoundingClientRect(); if (y > b.top + b.height / 2) n = i } return n }
  return (
    <ul ref={box} data-testid="build-lanes" className="relative touch-pan-y">
      {lanes.map((l, i) => { const shut = folded.has(l.id)
        return <li key={l.id} data-lane={l.id} className={`relative border-t border-[var(--hair,var(--border))] max-sm:pt-0 ${held === l.id ? 'bg-[var(--soft)]' : ''}`}>
          <button type="button" aria-expanded={!shut} title={l.label} aria-description={t('Alt and the arrows change its place.')} onClick={() => { if (!moved.current) p.onFold(l.id) }}
            onKeyDown={(e) => { const by = { ArrowUp: -1, ArrowDown: 1 }[e.key]; if (by && e.altKey) { e.preventDefault(); e.stopPropagation(); put(l.id, i + by) } }}
            onPointerDown={(e) => { e.stopPropagation(); moved.current = false; if (e.button || touch()) return; y0.current = e.clientY; e.currentTarget.setPointerCapture(e.pointerId); setHeld(l.id) }}
            onPointerMove={(e) => { if (held !== l.id || (!moved.current && Math.abs(e.clientY - y0.current) < 5)) return; moved.current = true; put(l.id, over(e.clientY)) }}
            onPointerUp={() => setHeld(null)} onPointerCancel={() => setHeld(null)}
            className={`k-still group/lane flex items-center gap-1 text-left text-[12px] sm:absolute sm:right-full sm:top-0 sm:h-full max-sm:min-h-[44px] max-sm:w-full rounded-[6px] ${ring}`} style={{ width: touch() ? undefined : LABEL }}>
            <ChevronDown aria-hidden size={13} className={`shrink-0 text-[var(--text-faint)] transition-transform motion-reduce:transition-none ${shut ? '-rotate-90' : ''}`} /><span className={`min-w-0 truncate ${shut ? 'text-[var(--text-dim)]' : ''}`}>{l.label}</span></button>
          <div className="relative" style={{ height: highOf(l, shut) }}>
            {shut ? <Small lane={l} s={s} /> : <>
              {l.weeks && <div className="absolute inset-x-0 bottom-0 top-[3px]"><Drawing lane={l} s={s} /></div>}
              {l.bands?.map((b) => <Stage key={b.id} b={b} s={s} />)}
              <Marks lane={l} s={s} onMany={p.onMany} />
            </>}
          </div>
        </li> })}
    </ul>
  )
})
/** Folded, it keeps a mark where something is. */
const Small = memo(function Small({ lane, s }: { lane: Lane; s: Scale }) {
  const l = useMemo(() => bunches(lane.marks, s, 4), [lane.marks, s.first, s.last, s.wide]) // eslint-disable-line react-hooks/exhaustive-deps
  const from = (lane.weeksFrom ? isoDay(lane.weeksFrom) : null) ?? weekOf(s.first)
  return <span aria-hidden>{(lane.weeks ?? []).map((n, i) => { const a = Math.max(s.first, from + i * 7), b = Math.min(s.last + 1, from + i * 7 + 7); return n > 0 && b > a ? <span key={`w${i}`} className="absolute top-1/2 h-[2px] -mt-px bg-[var(--text-faint)] opacity-60" style={{ left: `${placeOf(s, a)}%`, width: `${placeOf(s, b) - placeOf(s, a)}%` }} /> : null })}{l.map((b) => <span key={b.marks[0].id} className="absolute top-1/2 w-[4px] h-[8px] -ml-[2px] -mt-1 rounded-sm bg-[var(--text-dim)]" style={{ left: `${b.x}%` }} />)}</span>
})
