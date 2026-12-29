// The timeline: one band for each project with its work inside, today, the day
// it has to end, and in red what is late. With the mouse a bar is moved or made
// longer; with the keyboard, day by day; in a phone, in its sheet. It opens
// where there is something to see.

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { addDays, barOf, dayNumber, isOpen, pushed, type Bar, type Entry, type Filter } from '../../../../lib/workspace/work/work-all'
import { daysOf } from '../../../../lib/workspace/work/write'
import { dueText as dayText, namedDay, shortDay } from '../../dates'
import { wsLocale } from '../../i18n'
import { OnlyOf } from '../../together/may'
import { fmtInt, Quiet } from '../../ui'
import type { All } from './data'
import { calm } from './glide'
import { useProjectsNow } from './Now'
import { DayPick, KindIcon, ring } from './pick'
import type { Seed } from './Quick'
import { opensAt, range, scaleFor, SCALES, sideOf, widthOf, type Scale } from './scale'
import Track, { part } from '../../kit/Track'
import { useA } from './strings'
import { Head, Line } from './TimeRow'

const STEP = 80, FOLD = 12
/** What waits goes right under what it waits for; the rest, by its first day. */
export function chained(l: readonly Entry[]): Entry[] {
  const inside = new Map(l.map((e) => [e.key, e])), kids = new Map<string, Entry[]>(), out: Entry[] = [], seen = new Set<string>()
  const start = (e: Entry): string => barOf(e)?.from ?? '9', by = (x: Entry, y: Entry): number => (start(x) < start(y) ? -1 : start(x) > start(y) ? 1 : 0)
  // Under the last of what it waits for.
  for (const e of l) { const p = e.after.filter((k) => inside.has(k)).sort((x, y) => (barOf(inside.get(y)!)?.to ?? '').localeCompare(barOf(inside.get(x)!)?.to ?? ''))[0]; if (p) kids.set(p, [...(kids.get(p) ?? []), e]) }
  const under = new Set([...kids.values()].flat().map((e) => e.key))
  const add = (e: Entry): void => { if (seen.has(e.key)) return; seen.add(e.key); out.push(e); (kids.get(e.key) ?? []).sort(by).forEach(add) }
  l.filter((e) => !under.has(e.key)).sort(by).forEach(add); l.forEach(add)
  return out
}

interface Band { id: string; name: string; dated: Entry[]; loose: number }
type Row = { band: Band } | { e: Entry }

export default function Time({ list, all, openKey, onOpen, toList, onSeed, whole }: { list: readonly Entry[]; all: All; openKey: string | null; onOpen: (key: string) => void; toList: (f: Partial<Filter>) => void; /** A day of a project was pressed: something is going to be written there. */ onSeed: (s: Seed) => void; /** Every project, closed: how they all go. */ whole?: boolean }) {
  const a = useA(), [n, setN] = useState(STEP), box = useRef<HTMLDivElement>(null), now = useRef(all); now.current = all
  const phone = typeof innerWidth === 'number' && innerWidth < 640, NAMES = phone ? 128 : 240, ROW = phone ? 46 : 36, { list: health, more } = useProjectsNow(all, onOpen, toList)
  const bands = useMemo<Band[]>(() => {
    const by = new Map<string, Entry[]>(); for (const e of list) { const k = all.projects.some((p) => p.id === e.projectId) ? e.projectId : ''; const l = by.get(k); if (l) l.push(e); else by.set(k, [e]) }
    const of = (id: string, name: string): Band => { const l = by.get(id) ?? []; return { id, name, dated: chained(l.filter((e) => barOf(e))), loose: l.filter((e) => !barOf(e) && isOpen(e)).length } }
    return [...health.filter((p) => whole || by.has(p.id)).map((p) => of(p.id, p.name)), ...(by.has('') ? [of('', a('No project'))] : [])]
  }, [list, all.projects, health, whole, a])
  // Many at once are read closed first; one that is alone, open.
  const [folds, setFolds] = useState<Record<string, boolean>>({}), closed = (b: Band): boolean => folds[b.id] ?? (whole ? true : bands.length > 1 && b.dated.length > FOLD)
  const every = bands.flatMap<Row>((b) => [{ band: b }, ...(closed(b) ? [] : b.dated.map((e) => ({ e })))]), rows = every.slice(0, n), loose = useMemo(() => list.filter((e) => !barOf(e) && isOpen(e)), [list])
  const open = useMemo(() => list.filter(isOpen).flatMap((e) => barOf(e) ?? []), [list]), goals = bands.flatMap((b) => all.extras.goal.get(b.id) ?? []), goalKey = goals.join()

  const [mine, setMine] = useState<Scale | null>(null), [room, setRoom] = useState(() => Math.max(200, (typeof innerWidth === 'number' ? innerWidth : 1200) - (phone ? 32 : 300) - NAMES)), scale = mine ?? scaleFor(open, all.today, room, phone), wide = widthOf(scale, phone)
  const scaleNow = useRef(scale); scaleNow.current = scale
  const { from, days } = useMemo(() => range(list.flatMap((e) => barOf(e) ?? []), goalKey ? goalKey.split(',') : [], all.today), [list, goalKey, all.today])
  const x = (d: string): number => (dayNumber(d) - dayNumber(from)) * wide, todayAt = x(all.today)
  // What is seen of it, in steps: a row whose bar is out of sight says where it is.
  const [seen, setSeen] = useState<readonly [number, number]>([0, 1e9]), look = useCallback((): void => { const b = box.current; if (!b || !b.clientWidth) return; const l = Math.round(b.scrollLeft / 20) * 20, r = l + b.clientWidth - NAMES; setSeen((s) => (s[0] === l && s[1] === r ? s : [l, r])) }, [NAMES])
  const goTo = useCallback((left: number, soft = true): void => box.current?.scrollTo?.({ left: Math.max(0, left), behavior: soft && !calm() ? 'smooth' : 'auto' }), [])
  const nDays = Math.max(5, Math.floor(room / wide)), openAt = opensAt(open, all.today, nDays), place = useRef(''), any = rows.length > 0
  useLayoutEffect(() => {
    const b = box.current; if (!b) return
    // It is put in its place when it opens and when it is looked at closer or from farther, and never under a hand.
    const k = `${from}|${wide}`; if (place.current !== k) { place.current = k; goTo(x(openAt), false) }
    look()
  }, [from, wide, any]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const b = box.current; if (!b || typeof ResizeObserver !== 'function') return; const o = new ResizeObserver(() => { setRoom(Math.max(120, b.clientWidth - NAMES)); look() }); o.observe(b); return () => o.disconnect() }, [NAMES, look, any])

  const [held, setHeld] = useState<{ key: string; bars: Map<string, Bar> } | null>(null)
  const move = useCallback((e: Entry, to: Bar): void => {
    const was = barOf(e)!
    if (was.from === to.from && was.to === to.to) return
    // What is seen does not come closer or go away because of what was just moved.
    setMine(scaleNow.current)
    void now.current.act([[e, daysOf(to, e)]], a('“{{name}}” is for {{day}}.', { name: e.title, day: namedDay(to.to) }))
  }, [a])
  const preview = useCallback((e: Entry, to: Bar | null): void => setHeld(to ? { key: e.key, bars: new Map([[e.key, to], ...pushed(now.current.entries, e.key, to)]) } : null), [])

  const months = useMemo(() => { const f = new Intl.DateTimeFormat(wsLocale(), { month: scale === 'quarter' && phone ? 'short' : 'long', timeZone: 'UTC' }), y = new Intl.DateTimeFormat(wsLocale(), { year: 'numeric', timeZone: 'UTC' }), out: Array<{ at: number; text: string }> = []; for (let k = 0; k < days; k++) { const d = addDays(from, k); if (!k || d.endsWith('-01')) { const t = new Date(`${d}T00:00:00Z`); out.push({ at: k, text: `${f.format(t)}${!k || d.endsWith('-01-01') ? ` ${y.format(t)}` : ''}` }) } } return out }, [from, days, scale, phone])
  const letters = useMemo(() => { const f = new Intl.DateTimeFormat(wsLocale(), { weekday: 'narrow', timeZone: 'UTC' }); return Array.from({ length: 7 }, (_, k) => f.format(new Date(Date.UTC(2026, 0, 5 + k)))) }, [])
  const at = new Map(rows.flatMap((r, k) => ('e' in r ? [[r.e.key, k] as const] : []))), bar = (e: Entry): Bar => held?.bars.get(e.key) ?? barOf(e)!, height = rows.length * ROW
  const seed = (projectId: string) => (left: number): void => { const d = addDays(from, Math.floor(left / wide)); if (d >= all.today) onSeed({ day: d, ...(projectId ? { projectId } : {}) }) }
  if (!any) return loose.length ? <Loose list={loose} all={all} onOpen={onOpen} /> : null
  return (
    <div data-testid="work-calendar">
      <div className="mb-2 flex items-center gap-2">
        <Quiet onClick={() => goTo(todayAt - room * 0.25)}>{a('Today')}</Quiet>
        <Track role="group" aria-label={a('How much is seen')} className="ml-auto">{SCALES.map((s) => <button key={s} type="button" aria-pressed={scale === s} onClick={() => setMine(s)} data-on={scale === s} className={part(scale === s)}>{s === 'week' ? a('Weeks') : s === 'month' ? a('Months') : a('Quarter')}</button>)}</Track>
      </div>
      <div ref={box} tabIndex={-1} onScroll={look} className="relative overflow-x-auto overscroll-x-contain rounded-[8px] bg-[var(--surface)]">
        <div className="relative" style={{ width: NAMES + days * wide, '--names': `${NAMES}px` } as React.CSSProperties}>
          <div aria-hidden className="relative h-[48px] text-[12px] text-[var(--text-dim)]" style={{ marginLeft: NAMES }}>
            <span className="sticky z-[6] block h-[48px] bg-[var(--surface)]" style={{ left: 0, width: NAMES, marginLeft: -NAMES }} />
            {months.map((m, k) => <span key={m.at} className="absolute top-2 whitespace-nowrap font-medium text-[var(--text)] first-letter:uppercase" style={{ left: Math.max(m.at * wide, Math.min(seen[0], (months[k + 1]?.at ?? days) * wide - 110)) + 6, visibility: ((months[k + 1]?.at ?? days) - m.at) * wide < 58 ? 'hidden' : undefined }}>{m.text}</span>)}
            {scale !== 'quarter' && Array.from({ length: scale === 'week' ? days : Math.ceil(days / 7) }, (_, k) => { const d = scale === 'week' ? k : k * 7, left = d * wide; return Math.abs(left - todayAt) < 20 && scale !== 'week' ? null : <span key={k} className={`absolute bottom-1 tabular-nums ${scale === 'week' ? 'text-center' : ''} ${d % 7 > 4 ? 'text-[var(--text-faint)]' : ''}`} style={{ left: scale === 'week' ? left : left + 6, width: scale === 'week' ? wide : undefined, visibility: left === todayAt ? 'hidden' : undefined }}>{scale === 'week' && !phone ? <span className="text-[var(--text-faint)] mr-0.5">{letters[d % 7]}</span> : null}{Number(addDays(from, d).slice(8))}</span> })}
            <span className="absolute z-[1] bottom-1 h-[19px] min-w-[22px] px-1 grid place-items-center rounded-full bg-[var(--accent)] text-[var(--accent-contrast)] font-medium tabular-nums -translate-x-1/2" style={{ left: todayAt + wide / 2 }}>{Number(all.today.slice(8))}</span>
          </div>
          <div className="relative border-t border-[var(--border)]" style={{ height }}>
            <div aria-hidden className="absolute inset-y-0 right-0 pointer-events-none overflow-hidden" style={{ left: NAMES, ...(scale !== 'quarter' ? { backgroundImage: 'linear-gradient(to right, transparent 71.43%, color-mix(in srgb, var(--surface-2) 45%, transparent) 71.43%)', backgroundSize: `${7 * wide}px 100%` } : {}) }}>
              {months.slice(1).map((m) => <span key={m.at} className="absolute inset-y-0 w-px bg-[var(--border)]" style={{ left: m.at * wide }} />)}
              <span className="absolute inset-y-0 w-[2px] -translate-x-1/2 bg-[var(--accent)] opacity-60" style={{ left: todayAt + wide / 2 }} />
              <svg className="absolute inset-0 overflow-visible" width={days * wide} height={height}>
                {rows.flatMap((r) => ('e' in r ? r.e.after.flatMap((k) => {
                  const p = at.get(k), q = at.get(r.e.key); if (p === undefined || q === undefined) return []
                  const x1 = x(addDays(bar((rows[p] as { e: Entry }).e).to, 1)) - 2, x2 = x(bar(r.e).from), y1 = p * ROW + ROW / 2, y2 = q * ROW + ROW / 2, up = y2 > y1 ? y2 - 14 : y2 + 14
                  const bad = isOpen(r.e) && isOpen((rows[p] as { e: Entry }).e) && bar((rows[p] as { e: Entry }).e).to >= bar(r.e).from
                  return [<path key={`${k}${r.e.key}`} d={`M${x1} ${y1}h4V${up}H${Math.max(x2 + 5, 5)}V${y2 > y1 ? y2 - 12 : y2 + 12}`} fill="none" stroke={bad ? 'var(--danger)' : 'var(--text-faint)'} strokeWidth={bad ? 1.75 : 1.25} markerEnd={bad ? 'url(#work-arrow-bad)' : 'url(#work-arrow)'} />]
                }) : []))}
                <defs><marker id="work-arrow-bad" viewBox="0 0 6 6" refX={3} refY={3} markerWidth={5} markerHeight={5} orient="auto"><path d="M0 0L6 3L0 6z" fill="var(--danger)" /></marker><marker id="work-arrow" viewBox="0 0 6 6" refX={3} refY={3} markerWidth={5} markerHeight={5} orient="auto"><path d="M0 0L6 3L0 6z" fill="var(--text-faint)" /></marker></defs>
              </svg>
            </div>
            <ul aria-label={a('Timeline')}>
              {rows.map((r) => { if ('band' in r) {
                const b = r.band, p = health.find((h) => h.id === b.id), spans = b.dated.map(barOf) as Bar[], goal = p?.goal ?? '', likely = p && typeof p.likely === 'object' ? p.likely : null
                return <Head key={`p${b.id}`} id={b.id} name={b.name} n={b.dated.length + b.loose} project={p} closed={closed(b)} can={b.dated.length > 0} onFold={() => setFolds({ ...folds, [b.id]: !closed(b) })} more={p ? more(p) : null} tall={ROW}
                  span={spans.length ? [x(spans.reduce((m, y) => (y.from < m ? y.from : m), spans[0].from)), x(addDays(spans.reduce((m, y) => (y.to > m ? y.to : m), spans[0].to), 1))] : null} last={spans.length ? shortDay(spans.reduce((m, y) => (y.to > m ? y.to : m), spans[0].to)) : ''} late={b.dated.some((e) => isOpen(e) && e.due < all.today)} goal={goal ? x(goal) + wide / 2 : null} goalText={goal && a('It has to end on {{day}}', { day: dayText(goal) })}
                  likely={likely ? [x(likely.from), Math.min(days * wide, x(addDays(likely.to, 1)))] : null} onLane={seed(b.id)} />
              }
              const e = r.e, y = bar(e), left = x(y.from), side = sideOf(left, (dayNumber(y.to) - dayNumber(y.from) + 1) * wide, seen)
              return <Line key={e.key} e={e} all={all} on={e.key === openKey} bar={y} left={left} wide={wide} tall={ROW} today={todayAt} side={side} moved={held?.bars.has(e.key) ?? false} onOpen={onOpen} onMove={move} onPreview={preview} onGo={goTo} /> })}
            </ul>
          </div>
        </div>
      </div>
      <p id="work-calendar-keys" className={`hidden mt-2 text-[12px] text-[var(--text-dim)] ${every.some((r) => 'e' in r) ? 'md:block' : ''}`}>{a('Drag a bar to change its days. With the keyboard: Shift and the arrows, one day each time.')}</p>
      {every.length > n && <div className="mt-2"><Quiet onClick={() => setN(n + 200)}>{a('Show more ({{n}})', { n: fmtInt(every.length - n) })}</Quiet></div>}
      {loose.length > 0 && <Loose list={loose} all={all} onOpen={onOpen} />}
    </div>
  )
}

/** What nobody has given a day to: it is in no bar, and here it gets one. */
function Loose({ list, all, onOpen }: { list: readonly Entry[]; all: All; onOpen: (key: string) => void }) {
  const a = useA(), [n, setN] = useState(8)
  return (
    <section className="mt-6" aria-label={a('No day')}>
      <h2 className="pb-1.5 text-[13px] font-medium text-[var(--text-dim)]">{a('No day')} <span className="tabular-nums font-normal">{fmtInt(list.length)}</span></h2>
      <ul className="k-rows [--from:22px]">{list.slice(0, n).map((e) => (
        <li key={e.key} className="flex items-center gap-2"><button type="button" data-row={e.key} onClick={() => onOpen(e.key)} className={`flex-1 min-w-0 min-h-[var(--tap,40px)] sm:min-h-[44px] flex items-center gap-2 text-left text-[13px] rounded-[6px] ${ring}`}><KindIcon kind={e.kind} as={e.as} /><span className="min-w-0 truncate">{e.title}</span></button>
          <OnlyOf project={e.projectId}><DayPick value="" all={all} label={a('Day of “{{name}}”', { name: e.title })} onChange={(due) => void all.act([[e, { due }]], a('“{{name}}” is for {{day}}.', { name: e.title, day: dayText(due) }))} /></OnlyOf></li>))}</ul>
      {list.length > n && <div className="mt-2"><Quiet onClick={() => setN(n + 100)}>{a('Show more ({{n}})', { n: fmtInt(list.length - n) })}</Quiet></div>}
    </section>
  )
}
