// The rows of the timeline: the band of a project, and one thing with its bar.

import { memo, useEffect, useRef, type MouseEvent, type ReactNode } from 'react'
import { ChevronDown, ChevronLeft, ChevronRight, Flag } from 'lucide-react'
import type { ProjectNow } from '../../../../lib/workspace/work/pace'
import { addDays, barOf, dayNumber, isLate, isOpen, tooSoon, type Bar, type Entry } from '../../../../lib/workspace/work/work-all'
import { namedDay as dayText } from '../../dates'
import { Pop } from '../../Pop'
import { fmtInt } from '../../ui'
import type { All } from './data'
import { HealthMark } from './Now'
import { ColIcon, colText, KindIcon, movable, ring, still } from './pick'
import { useA } from './strings'

type Grip = 'move' | 'from' | 'to'
/** The days a bar would have after dragging one part of it. */
export const dragged = (b: Bar, grip: Grip, n: number): Bar => (grip === 'move' ? { from: addDays(b.from, n), to: addDays(b.to, n) } : grip === 'to' ? { from: b.from, to: addDays(b.to, n) < b.from ? b.from : addDays(b.to, n) } : { from: addDays(b.from, n) > b.to ? b.to : addDays(b.from, n), to: b.to })
const names = 'sticky left-0 z-[5] h-full shrink-0 flex items-center border-r border-[var(--border)] text-left'

/** Its name, how it goes, from when to when its work is, and the day it has to end. */
export function Head({ id, name, n, project, closed, can, onFold, more, tall, span, last, late, goal, goalText, likely, onLane }: { id: string; name: string; n: number; project?: ProjectNow; closed: boolean; can: boolean; onFold: () => void; more: ReactNode; tall: number; span: readonly [number, number] | null; /** The last day of its work, said beside its stretch. */ last: string; late: boolean; goal: number | null; goalText: string; likely: readonly [number, number] | null; onLane: (x: number) => void }) {
  const a = useA(), I = closed ? ChevronRight : ChevronDown
  return (
    <li data-band={id || '-'} className="relative flex items-center bg-[color-mix(in_srgb,var(--surface-2)_60%,var(--surface))]" style={{ height: tall }} onClick={(x: MouseEvent<HTMLLIElement>) => { if (x.target === x.currentTarget) onLane(x.clientX - x.currentTarget.getBoundingClientRect().left - (x.currentTarget.firstElementChild as HTMLElement).offsetWidth) }}>
      <span className={`${names} bg-[inherit] pr-1 [&:has([aria-expanded=true][data-how])]:z-[41]`} style={{ width: 'var(--names)' }}>
        <button type="button" onClick={onFold} disabled={!can} aria-expanded={!closed} aria-label={closed ? a('Open {{name}}', { name }) : a('Close {{name}}', { name })} className={`shrink-0 grid place-items-center w-[30px] h-full text-[var(--text-dim)] disabled:opacity-30 rounded-[6px] ${ring} focus-visible:-outline-offset-2`}><I aria-hidden size={15} /></button>
        {project ? <Pop label={a('How {{name}} goes', { name })} width={360} button={({ toggle, ref, open }) => <button ref={ref} data-how type="button" onClick={toggle} aria-expanded={open} title={name} className={`flex-1 min-w-0 h-full flex items-center gap-1.5 text-left text-[13px] font-semibold rounded-[6px] ${ring} focus-visible:-outline-offset-2`}><span className="min-w-0 truncate">{name}</span><HealthMark p={project} /></button>}>{() => <div className="p-4">{more}</div>}</Pop>
          : <span className="flex-1 min-w-0 truncate text-[13px] font-semibold text-[var(--text-dim)]">{name}</span>}
        {closed && n > 0 && <span className="shrink-0 px-1 text-[12px] tabular-nums text-[var(--text-dim)]">{fmtInt(n)}</span>}
      </span>
      {span && <span aria-hidden className="absolute h-[6px] rounded-full pointer-events-none" style={{ left: `calc(var(--names) + ${span[0]}px)`, width: Math.max(6, span[1] - span[0]), background: `color-mix(in srgb, ${late ? 'var(--danger)' : 'var(--text-dim)'} ${late ? 55 : 40}%, var(--surface))` }} />}
      {span && last && <span title={a('The last day written: {{day}}.', { day: last })} className="absolute text-[12px] text-[var(--text-dim)] whitespace-nowrap pointer-events-none max-sm:hidden" style={{ left: `calc(var(--names) + ${Math.max(span[1], likely?.[1] ?? 0, goal === null ? 0 : goal + 10) + 10}px)` }}>{last}</span>}
      {likely && <span title={a('At this pace it ends in this stretch')} className="absolute h-0 border-t-2 border-dashed border-[var(--text-faint)] pointer-events-none" style={{ left: `calc(var(--names) + ${likely[0]}px)`, width: Math.max(8, likely[1] - likely[0]), top: tall / 2 + 7 }} />}
      {goal !== null && <span role="img" aria-label={goalText} title={goalText} className="absolute z-[1] -translate-x-[3px]" style={{ left: `calc(var(--names) + ${goal}px)`, top: tall / 2 - 11 }}><Flag aria-hidden size={17} fill="var(--accent)" className="text-[var(--accent-text)]" /></span>}
    </li>
  )
}

export const Line = memo(function Line({ e, all, on, bar, left, wide, tall, today, side, moved, onOpen, onMove, onPreview, onGo }: { e: Entry; all: All; on: boolean; bar: Bar; left: number; wide: number; tall: number; today: number; /** Its bar is out of sight, on this side. */ side: -1 | 0 | 1; moved: boolean; onOpen: (key: string) => void; onMove: (e: Entry, to: Bar) => void; onPreview: (e: Entry, to: Bar | null) => void; onGo: (left: number) => void }) {
  const a = useA(), late = isLate(e, all.today), can = isOpen(e) && movable(e), days = dayNumber(bar.to) - dayNumber(bar.from) + 1, width = Math.max(10, days * wide - 2), end = left + days * wide, drag = useRef<{ x: number; grip: Grip; n: number; far: boolean } | null>(null), first = useRef(barOf(e)!)
  const stop = (keep: boolean): void => { const d = drag.current; drag.current = null; onPreview(e, null); if (d?.n && keep) onMove(e, dragged(first.current, d.grip, d.n)) }
  // Letting go and Escape are heard wherever the hand is.
  useEffect(() => { const esc = (x: KeyboardEvent): void => { if (x.key === 'Escape' && drag.current) { x.preventDefault(); stop(false) } }; addEventListener('keydown', esc, true); return () => removeEventListener('keydown', esc, true) }) // eslint-disable-line react-hooks/exhaustive-deps
  const said = days === 1 ? dayText(bar.to) : `${dayText(bar.from)} – ${dayText(bar.to)}`, done = e.col === 'done', fill = done ? 'color-mix(in srgb, var(--ok) 22%, var(--surface))' : late ? 'color-mix(in srgb, var(--danger) 30%, var(--surface))' : e.col === 'todo' ? 'color-mix(in srgb, var(--text-dim) 30%, var(--surface))' : 'color-mix(in srgb, var(--accent) 42%, var(--surface))', edge = done ? 'var(--ok)' : late ? 'var(--danger)' : e.col === 'todo' ? 'var(--text-dim)' : 'var(--accent)'
  const tail = late ? Math.max(0, today + wide / 2 - end) : 0, whose = e.who.map(all.name).join(', '), early = tooSoon(all.by, e, bar), waits = early ? a('It waits for “{{name}}”', { name: early.title }) : ''
  return (
    <li className={`relative flex items-center ${on ? 'bg-[var(--chosen)]' : ''}`} style={{ height: tall }}>
      <button type="button" onClick={() => onOpen(e.key)} tabIndex={-1} aria-hidden className={`${names} gap-2 bg-[var(--surface)] pl-3 sm:pl-[30px] pr-2 text-[13px] sm:text-[13px]`} style={{ width: 'var(--names)' }}>{e.after.length > 0 && <span aria-hidden className="w-1.5 sm:w-3 shrink-0" />}<span className={`min-w-0 truncate ${done ? 'text-[var(--text-dim)]' : ''}`} title={e.title}>{e.title}</span></button>
      <button type="button" data-row={e.key} data-bar aria-describedby="work-calendar-keys" aria-label={[e.title, said, colText(a, e.col), late && a('Late'), waits, whose].filter(Boolean).join(' · ')} title={[e.title, said, waits].filter(Boolean).join(' · ')} onClick={() => { if (!drag.current?.far) onOpen(e.key) }}
        onPointerDown={(x) => { if (!can || x.button || x.pointerType === 'touch') return; const r = x.currentTarget.getBoundingClientRect(), edge1 = Math.min(8, r.width / 4); x.currentTarget.setPointerCapture(x.pointerId); first.current = barOf(e)!; drag.current = { x: x.clientX, grip: days > 1 && x.clientX < r.left + edge1 ? 'from' : x.clientX > r.right - edge1 ? 'to' : 'move', n: 0, far: false } }}
        onPointerMove={(x) => { const d = drag.current; if (!d) return; const n = Math.round((x.clientX - d.x) / wide); if (Math.abs(x.clientX - d.x) > 4) d.far = true; if (n !== d.n) { d.n = n; onPreview(e, dragged(first.current, d.grip, n)) } }}
        onPointerUp={() => { const far = drag.current?.far; stop(true); if (far) { drag.current = { x: 0, grip: 'move', n: 0, far: true }; setTimeout(() => { drag.current = null }, 0) } }} onPointerCancel={() => stop(false)}
        onKeyDown={(x) => { if (!can || !x.shiftKey || x.ctrlKey || x.metaKey) return; const n = x.key === 'ArrowRight' ? 1 : x.key === 'ArrowLeft' ? -1 : 0, longer = x.key === 'ArrowDown' ? 1 : x.key === 'ArrowUp' ? -1 : 0; if (n || longer) { x.preventDefault(); onMove(e, dragged(bar, n ? 'move' : 'to', n || longer)) } }}
        className={`group absolute z-[1] h-[20px] rounded-[6px] max-sm:before:absolute max-sm:before:inset-x-0 max-sm:before:-inset-y-[12px] ${can ? 'cursor-grab active:cursor-grabbing' : ''} ${moved ? 'opacity-80 shadow-lg' : 'motion-safe:transition-[left,width] motion-safe:duration-200'} ${ring} focus-visible:outline-offset-2`}
        style={{ left: `calc(var(--names) + ${left + 1}px)`, width, background: fill, boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${edge} 65%, transparent)`, touchAction: 'pan-x pan-y' }}>
        {can && <>{days > 1 && <span aria-hidden className="absolute inset-y-0 left-0 w-2 cursor-ew-resize" />}<span aria-hidden className="absolute inset-y-0 right-0 w-2 cursor-ew-resize" /></>}
        {width >= 40 && <span aria-hidden className="absolute inset-0 grid place-items-center"><ColIcon col={e.col} size={12} /></span>}
      </button>
      {tail > 0 && <span aria-hidden className="absolute h-0 border-t-2 border-dotted border-[var(--danger)] pointer-events-none" style={{ left: `calc(var(--names) + ${end}px)`, width: tail }} />}
      {(moved || whose) && <span aria-hidden className="absolute text-[12px] text-[var(--text-dim)] whitespace-nowrap pointer-events-none max-sm:hidden" style={{ left: `calc(var(--names) + ${left + width + tail + 12}px)` }}>{moved ? said : whose}</span>}
      {side !== 0 && <button type="button" tabIndex={-1} aria-hidden onClick={() => onGo(left - 80)} title={`${e.title} · ${said}`} className={`sticky z-[4] h-[28px] px-1.5 inline-flex items-center gap-0.5 rounded-full bg-[var(--surface)] border border-[var(--border)] text-[12px] tabular-nums whitespace-nowrap ${late ? 'text-[var(--danger)]' : 'text-[var(--text-dim)]'} hover:text-[var(--text)] ${side > 0 ? 'ml-auto right-2' : ''}`} style={side < 0 ? { left: 'calc(var(--names) + 8px)' } : undefined}>{side < 0 && <ChevronLeft aria-hidden size={13} />}{dayText(side < 0 ? bar.to : bar.from)}{side > 0 && <ChevronRight aria-hidden size={13} />}</button>}
    </li>
  )
}, (p, q) => still({ ...p, bar: `${p.bar.from}${p.bar.to}` }, { ...q, bar: `${q.bar.from}${q.bar.to}` }))
