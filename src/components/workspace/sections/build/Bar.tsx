// The bar of the days: how much is being built each week, today, and a handle.
// It is not a plan of tasks: who has never seen one drags it and understands.

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { dateOf, dayOf, isoDay, isoOf, weekOf, type Day } from '../../../../lib/workspace/build/days'
import type { Week } from '../../../../lib/workspace/build/state'
import { moves } from '../../kit/hand'
import { fmtInt } from '../../ui'
import type { Lane, Mark, Theirs } from './lanes'
import Lanes, { LABEL } from './LaneRows'
import { longDay, monthOf, type Names } from './say'
import { useB } from './strings'

export interface BarProps {
  first: Day; last: Day; day: Day; today: Day | null
  weeks: readonly Week[]
  /** What it is compared with, drawn behind as a line. */
  other?: readonly Week[]
  names?: Names
  label: string
  onDay: (d: Day) => void
  /** A week was pressed, and not dragged over. */
  onWeek: (monday: Day) => void
  /** Only some days have something, one mark for each: the handle goes from one to the next. `false`: that day has none of what is looked at. */
  stops?: ReadonlyMap<Day, boolean>
  /** What is said of the day with `stops`, and of its keys. */
  said?: string; keys?: string
  /** Opened: the lanes under it, one for each thing that has days. */
  open?: { lanes: readonly Lane[]; folded: ReadonlySet<string>; all: string; onFold: (id: string) => void; onOrder: (ids: string[]) => void; onMany: (l: Lane, m: readonly Mark[]) => void }
  faces?: Theirs['faces']
}
const HIGH = 46
/** The names of the lanes go beside them; on a phone, over them. */
function useWide(): boolean {
  const [on, set] = useState(() => typeof matchMedia !== 'function' || matchMedia('(min-width: 640px)').matches)
  useEffect(() => { if (typeof matchMedia !== 'function') return; const m = matchMedia('(min-width: 640px)'), f = (): void => set(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f) }, [])
  return on
}

export default function Bar(p: BarProps) {
  const { t, many, lang } = useB(), box = useRef<HTMLDivElement>(null), [wide, setWide] = useState(0), from = useRef<{ x: number; moved: boolean; lane: string } | null>(null), { first, last, names } = p
  useEffect(() => { const el = box.current; if (!el) return; const o = new ResizeObserver(() => setWide(el.clientWidth)); o.observe(el); setWide(el.clientWidth); return () => o.disconnect() }, [])
  const wideEnough = useWide()
  const span = last - first + 1, at = (d: Day): number => ((d - first) / span) * 100, most = useMemo(() => Math.max(1, ...p.weeks.map((w) => w.going), ...(p.other ?? []).map((w) => w.going)), [p.weeks, p.other])
  const { stops } = p, step = names || stops ? 1 : 7, dayAt = (x: number): Day => { const r = box.current!.getBoundingClientRect(), d = Math.max(first, Math.min(last, first + Math.floor(((x - r.left) / r.width) * span))); return stops?.size ? [...stops.keys()].reduce((a, b) => (Math.abs(b - d) < Math.abs(a - d) ? b : a)) : d }
  const marks = useMemo(() => {
    if (names) { const each = Math.max(1, Math.ceil((names.length * 74) / Math.max(1, wide))); return names.flatMap((n, i) => (i % each ? [] : [{ d: i, text: n }])) }
    const out: Array<{ d: Day; text: string }> = [], a = dateOf(first), months = Math.max(1, Math.round(span / 30.4)), each = [1, 2, 3, 6, 12, 24, 60].find((n) => (months / n) * 62 <= wide) ?? 120
    for (let y = a.getUTCFullYear(), m = a.getUTCMonth(); ; m++) { if (m > 11) { m = 0; y++ } const d = dayOf(y, m + 1, 1); if (d === null || d > last) break; if (d < first || m % (each > 12 ? 12 : each) || (each > 12 && y % (each / 12))) continue; out.push({ d, text: monthOf(d, lang, !out.length || m === 0) }) }
    // One that is near the end is written to its left, and must not fall on the one before.
    let end = -Infinity
    return out.filter((m) => { const x = ((m.d - first) / span) * wide, long = 10 + m.text.length * 6.5, a = x > wide * 0.92 ? x - long : x; if (a < end) return false; end = a + long; return true })
  }, [first, last, span, names, wide, lang])
  const shape = useMemo(() => p.weeks.map((w) => { const a = Math.max(first, w.at), b = Math.min(last + 1, w.at + step); return { ...w, x: at(a), w: ((b - a) / span) * 100, h: w.going ? Math.max(6, (w.going / most) * 100) : 0 } }), [p.weeks, first, last, most]) // eslint-disable-line react-hooks/exhaustive-deps
  const behind = useMemo(() => (p.other ?? []).flatMap((w) => { const a = Math.max(first, w.at), b = Math.min(last + 1, w.at + step); return b > a && w.going ? [{ at: w.at, x: at(a), w: ((b - a) / span) * 100, h: Math.max(6, (w.going / most) * 100) }] : [] }), [p.other, first, last, most]) // eslint-disable-line react-hooks/exhaustive-deps
  const next = (by: number): Day => { const l = [...stops!.keys()].sort((a, b) => a - b), i = l.indexOf(p.day); return l[Math.max(0, Math.min(l.length - 1, (i < 0 ? 0 : i) + Math.sign(by)))] }
  const key = (e: React.KeyboardEvent): void => { if (stops && e.shiftKey) return; const by = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageUp: 30, PageDown: -30 }[e.key]; if (e.key === 'Home') p.onDay(first); else if (e.key === 'End') p.onDay(last); else if (by && stops?.size) p.onDay(next(by)); else if (by) p.onDay(Math.max(first, Math.min(last, p.day + by * (e.shiftKey && !names ? 7 : 1)))); else return; e.preventDefault(); e.stopPropagation() }
  const now = p.weeks.find((w) => w.at === (names || stops ? p.day : weekOf(p.day)))?.going ?? 0, x = at(p.day) + 50 / span
  // From one day that has something to the next it goes, and does not jump. Between two of them it leans to the finger, and let go it settles.
  const needle = useRef<HTMLDivElement>(null), stood = useRef(x), finger = useRef<number | null>(null)
  const pull = (): number => (finger.current === null ? 0 : Math.max(-9, Math.min(9, (finger.current - box.current!.getBoundingClientRect().left - (x / 100) * wide) / 5)))
  const lean = (to: number | null): void => { finger.current = to; const n = needle.current; if (!n || !stops || !moves()) return; n.style.transition = 'translate 160ms cubic-bezier(.2,.7,.2,1)'; n.style.translate = `${pull()}px 0` }
  useLayoutEffect(() => {
    const n = needle.current, d = ((stood.current - x) / 100) * wide; stood.current = x
    if (!n?.animate || !stops || Math.abs(d) < 3) return
    const was = parseFloat(getComputedStyle(n).translate) || 0, now = moves() ? pull() : 0; n.style.transition = 'none'; n.style.translate = `${now}px 0`
    if (!moves()) return
    const a = n.animate([{ transform: `translateX(calc(-50% + ${d + was - now}px))` }, { transform: 'translateX(-50%)' }], { duration: 160, easing: 'cubic-bezier(.2,.7,.2,1)' }); return () => a.cancel()
  }, [x]) // eslint-disable-line react-hooks/exhaustive-deps
  // What is looked at has no day: the handle would give it one.
  const off = !!stops && !stops.has(p.day)
  const faces = (p.faces ?? []).flatMap((f) => { const d = isoDay(f.day); return d === null || d < first || d > last ? [] : [{ ...f, d }] }).map((f, i, l) => ({ ...f, beside: l.slice(0, i).filter((x) => x.d === f.d).length }))
  return (
    <div className="select-none px-3 sm:px-4 pt-1 pb-1">
      <div className="relative" style={p.open && wideEnough ? { paddingLeft: LABEL } : undefined}>
      {p.open && wideEnough && <span className="absolute left-0 pl-[17px] pr-2 truncate text-[12px] font-medium" style={{ top: HIGH - 20, width: LABEL }}>{p.open.all}</span>}
      <div ref={box} data-testid="build-bar" className="relative cursor-pointer touch-none"
        onPointerDown={(e) => { if (e.button) return; e.currentTarget.setPointerCapture(e.pointerId); from.current = { x: e.clientX, moved: false, lane: (e.target as HTMLElement).closest<HTMLElement>('[data-lane]')?.dataset.lane ?? '' }; p.onDay(dayAt(e.clientX)) }}
        onPointerMove={(e) => { const f = from.current; if (!f) return; if (Math.abs(e.clientX - f.x) > 4) f.moved = true; if (f.moved) { p.onDay(dayAt(e.clientX)); lean(e.clientX) } }}
        onPointerUp={(e) => {
          const f = from.current; from.current = null; lean(null); if (!f || f.moved) return
          const d = dayAt(e.clientX), monday = names || p.stops ? d : weekOf(d)
          if (f.lane) p.open?.lanes.find((l) => l.id === f.lane)?.onWeek?.(isoOf(monday)); else if (e.clientY - e.currentTarget.getBoundingClientRect().top <= HIGH) p.onWeek(monday)
        }}
        onPointerCancel={() => { from.current = null; lean(null) }}>
        <div className="relative" style={{ height: HIGH + 24 }}>
        <div aria-hidden className="absolute inset-x-0 top-0 border-b border-[var(--border-strong,var(--border))]" style={{ height: HIGH }}>
          {shape.map((w) => w.h > 0 && <span key={w.at} className="absolute bottom-0 rounded-t-[2px] transition-colors duration-150 motion-reduce:transition-none" style={{ left: `${w.x}%`, width: stops ? `max(8px, ${w.w}%)` : `max(1px, calc(${w.w}% - ${wide / Math.max(1, shape.length) > 5 ? 1.5 : 0}px))`, height: `${w.h}%`, ...(stops ? { transform: 'translateX(-50%)', marginLeft: `${w.w / 2}%` } : {}), background: stops?.get(w.at) === false ? 'var(--border-strong,var(--border))' : stops ? (w.at === p.day ? 'var(--accent)' : 'color-mix(in srgb, var(--accent) 45%, var(--surface))') : w.at + step - 1 <= p.day ? 'var(--accent)' : 'color-mix(in srgb, var(--accent) 34%, var(--surface))' }} />)}
          {behind.map((w) => <span key={`o${w.at}`} className="absolute border-t-2 border-[var(--text)]" style={{ left: `${w.x}%`, width: `${w.w}%`, bottom: `${w.h}%` }} />)}
        </div>
        {marks.map((m) => <span key={m.d} aria-hidden className="absolute pl-1 border-l border-[var(--border-strong,var(--border))] text-[12px] leading-[14px] whitespace-nowrap text-[var(--text-dim)] max-w-[120px] truncate" style={{ left: `${at(m.d)}%`, top: HIGH + 4, ...(at(m.d) > 92 ? { transform: 'translateX(-100%)', borderLeft: 0, paddingRight: 4 } : {}) }}>{m.text}</span>)}
        {p.today !== null && p.today >= first && p.today <= last && <span aria-hidden className="absolute top-0 border-l-2 border-dotted border-[var(--text)]" style={{ left: `${at(p.today) + 50 / span}%`, height: HIGH }}><span className="absolute left-1 -top-1 text-[12px] font-medium bg-[var(--surface)] rounded px-0.5">{t('Today')}</span></span>}
        {faces.map((f) => <button key={f.id} type="button" title={f.name} aria-label={`${f.name}. ${longDay(f.d, lang, names)}`} onPointerDown={(e) => e.stopPropagation()} onClick={f.onPress} className="k-still absolute -top-1 z-[3] -translate-x-1/2 grid place-items-center w-6 h-6 rounded-full bg-[var(--surface)] border border-[var(--accent)] text-[12px] leading-none font-medium before:absolute before:-inset-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]" style={{ left: `calc(${at(f.d) + 50 / span}% + ${f.beside * 16}px)` }}>{f.initials}</button>)}
        <div ref={needle} role="slider" tabIndex={0} aria-label={p.label} aria-valuemin={first} aria-valuemax={last} aria-valuenow={p.day} aria-valuetext={off ? p.said : `${longDay(p.day, lang, names)}. ${p.said ?? many('{{n}} piece in the works that week/{{n}} pieces in the works that week', now)}`} onKeyDown={key}
          className={`group absolute -top-1 z-[2] w-11 -translate-x-1/2 cursor-grab active:cursor-grabbing focus:outline-none ${off ? 'opacity-0 focus-visible:opacity-100' : ''}`} style={{ left: `${x}%`, height: HIGH + 16 }}>
          <span aria-hidden className="absolute left-1/2 top-0 bottom-2 w-[2px] -translate-x-1/2 bg-[var(--text)]" />
          <span aria-hidden className="absolute left-1/2 bottom-0 w-[18px] h-[18px] -translate-x-1/2 rounded-full bg-[var(--text)] border-[3px] border-[var(--surface)] shadow-[0_1px_4px_rgba(0,0,0,.35)] transition-transform duration-150 group-hover:scale-110 group-active:scale-125 motion-reduce:transition-none group-focus-visible:outline group-focus-visible:outline-2 group-focus-visible:outline-offset-1 group-focus-visible:outline-[var(--accent)]" />
        </div>
        </div>
        {p.open && <div className="relative">
          <Lanes first={first} last={last} wide={wide} lanes={p.open.lanes} folded={p.open.folded} onFold={p.open.onFold} onOrder={p.open.onOrder} onMany={p.open.onMany} />
          <span aria-hidden className="pointer-events-none absolute -top-2 bottom-0 w-px -ml-[.5px] bg-[var(--text)] opacity-70" style={{ left: `${x}%` }} />
        </div>}
      </div>
      </div>
      <p className="sr-only">{p.keys ?? (names ? t('Arrows move one step.') : t('Arrows move one day; with Shift, one week. {{n}} weeks.', { n: fmtInt(p.weeks.length) }))}</p>
    </div>
  )
}
