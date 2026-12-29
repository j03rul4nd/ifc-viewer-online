// The photos that were taken from one corner of the site. One of them, large;
// its days below and its directions beside. Going to another day looks to the
// same place, and turning is on the same day. What there is not is said.

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react'
import type { Placing } from '../../../../../lib/evidence/fit'
import { fieldOf } from '../../../../../lib/evidence/facts'
import { overId, type OverSaid } from '../../../../../lib/evidence/same-place/said'
import type { Row, Telling } from '../../../../../lib/evidence/rows'
import { beside, dayOf, daysOf, NO_DAY, toDay, toWay, turned, wayThrough, type Step } from '../../../../../lib/evidence/same-place/ways'
import type { Stood, Viewpoint } from '../../../../../lib/evidence/same-place/viewpoints'
import { dayOf as asDay, isoOf, type Day } from '../../../../../lib/workspace/build/days'
import type { Delivery, Project } from '../../../../../lib/workspace/projects/model'
import { page } from '../../../page'
import { Quiet } from '../../../ui'
import Bar from '../../build/Bar'
import type { Known } from '../PhotoPage'
import { metres, shortText } from '../words'
import Dial from './Dial'
import { overOf, standOf, wayOf, type Over } from './from'
import { picturesOf } from './pictures'
import Stage from './Stage'
import { useP } from './strings'

const Three = page(() => import('./Three')), Stand = page(() => import('./Stand'), true)
const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]', FILM_MS = 1100
const link = `min-h-[44px] sm:min-h-[28px] px-1 text-[13px] text-[var(--accent-text)] hover:underline rounded-[6px] ${ring}`
const num = (iso: string): Day => { const [y, m, d] = iso.split('-').map(Number); return asDay(y, m, d) ?? 0 }
type Missing = Extract<Step, { at: 'none' }>

export interface SamePlaceProps {
  project: Project; place: Viewpoint; at: string; known: ReadonlyMap<string, Known>; level: string; rows: readonly Row[]
  versions: readonly Delivery[]; move: (stream: string) => Placing | null; nameOf: (d: Delivery) => string
  /** The one that was seen was deleted, and this one takes its place. */
  gone: boolean
  onAt: (id: string) => void; onOpen: (id: string) => void
  onTell: (what: Telling[], text: string) => Promise<boolean>
}

export default function SamePlace({ project, place, at, known, level, rows, versions, move, nameOf, gone, onAt, onOpen, onTell }: SamePlaceProps) {
  const { t, many, lang } = useP(), list = place.list, now = list.find((s) => s.id === at) ?? list[0], [pics] = useState(() => picturesOf())
  const [way, setWay] = useState<number | null>(now.look), [none, setNone] = useState<Missing | null>(null), [said, setSaid] = useState<string | null>(null), [two, setTwo] = useState(false), [peek, setPeek] = useState(false), [film, setFilm] = useState(false), [pressing, setPressing] = useState(false), [inside, setInside] = useState(false)
  useEffect(() => () => pics.close(), [pics])
  const days = useMemo(() => daysOf(list), [list]), dated = useMemo(() => days.filter((d) => d.day !== NO_DAY), [days]), loose = days.find((d) => d.day === NO_DAY)?.list ?? [], day = none?.day ?? dayOf(now), here = days.find((d) => d.day === day)?.list ?? []
  // Another one was asked for from outside: a press on the plan, or going back.
  const last = useRef(now.id); useEffect(() => { if (last.current === now.id) return; last.current = now.id; setNone(null); setWay(now.look) }, [now.id, now.look])
  const byRow = useMemo(() => new Map(rows.filter((r) => r.kind === 'over').map((r) => [r.id, r])), [rows]), overs = useRef(new Map<string, Over | null>()); useMemo(() => overs.current.clear(), [byRow, known])
  const over = useCallback((a: string, b: string): Over | null => { const k = `${a}|${b}`; if (!overs.current.has(k)) overs.current.set(k, overOf(a, b, known, byRow)); return overs.current.get(k)! }, [known, byRow])
  const wayFor = useCallback((a: string, b: string, shapes: [number, number], stage: { w: number; h: number }) => wayOf(over(a, b), shapes, stage), [over])

  // What it is seen with: the one that was chosen, or the day before looking there, or the one after.
  const thread = useMemo(() => (way === null ? [] : wayThrough(list, way)), [list, way]), i = thread.findIndex((x) => x.day === dayOf(now)), before = i > 0 ? thread[i - 1] : thread.find((x) => x.id !== now.id && x.day !== dayOf(now))
  const other = (said && said !== now.id && list.find((s) => s.id === said)) || (before && list.find((s) => s.id === before.id)) || null
  const name = (s: Stood): string => (s.when ? shortText(s.when, lang) : t('No date')), dayName = (d: string): string => (d === NO_DAY ? t('No date') : shortText(d, lang))
  const show = useCallback((s: Stood, look: number | null): void => { last.current = s.id; setNone(null); setWay(look); onAt(s.id) }, [onAt])
  /** Whoever turns goes on turning, and whoever changes of day too: what comes next is opened first. */
  const turning = useRef<1 | -1 | 0>(0)
  /** Another day: the direction is the one that was being looked at, so that it does not go off little by little. */
  const goDay = useCallback((d: string): void => { if (d === day && !none) return; turning.current = 0; setTwo(false); setPressing(false); const s = toDay(list, { ...now, look: way }, d), f = s.at === 'photo' ? list.find((x) => x.id === s.id) : null; if (f) show(f, way ?? f.look); else if (s.at === 'none') setNone(s) }, [day, none, list, now, way, show])
  const goWay = useCallback((look: number): void => { setTwo(false); setPressing(false); const s = toWay(list, { ...now, when: day === NO_DAY ? null : day }, look), f = s.at === 'photo' ? list.find((x) => x.id === s.id) : null; if (f) show(f, f.look); else if (s.at === 'none') { setWay(look); setNone(s) } }, [list, now, day, show])
  const sides = useMemo(() => { const from = { ...now, look: way, when: day === NO_DAY ? null : day, id: none ? '' : now.id }; return { l: beside(list, from, -1), r: beside(list, from, 1) } }, [list, now, way, day, none])
  const goSide = useCallback((s: 1 | -1): void => { const f = s === 1 ? sides.r : sides.l, x = f && list.find((y) => y.id === f.id); if (x) { turning.current = s; setTwo(false); setPressing(false); show(x, x.look) } }, [sides, list, show])
  const step = useCallback((by: 1 | -1): void => { const l = days.map((d) => d.day), k = l[l.indexOf(day) + by]; if (k !== undefined) goDay(k) }, [days, day, goDay])

  // Ready before they are asked for: the day after and the one before, both sides, and what it is seen with.
  const next = i >= 0 ? thread[i + 1]?.id : undefined, prev = i > 0 ? thread[i - 1].id : undefined, after = i >= 0 ? thread[i + 2]?.id : undefined
  const ready = none ? [none.near?.id, none.next?.id, none.prev?.id] : film ? [now.id, next, after] : turning.current ? [now.id, ...(turning.current > 0 ? [sides.r?.id, sides.l?.id] : [sides.l?.id, sides.r?.id]), other?.id, prev, next] : [now.id, prev, next, other?.id, sides.r?.id, sides.l?.id], want = [...new Set(ready.filter((x): x is string => !!x))].join()
  useEffect(() => { pics.want(want ? want.split(',') : []) }, [pics, want])

  // The days as a film, always looking to the same place. The next one waits until it can be seen.
  useEffect(() => {
    if (!film) return; if (!next) { const h = setTimeout(() => setFilm(false), FILM_MS); return () => clearTimeout(h) }
    let h: ReturnType<typeof setTimeout>; const go = (): void => { if (document.hidden || (!pics.get(next).bmp && !pics.get(next).none)) { h = setTimeout(go, 60); return } const f = list.find((x) => x.id === next); if (f) show(f, way) }
    h = setTimeout(go, FILM_MS); return () => clearTimeout(h)
  }, [film, next, pics, list, show, way])
  const play = (): void => { if (film) { setFilm(false); return } setTwo(false); setPressing(false); if ((none || !next) && thread[0]) { const f = list.find((x) => x.id === thread[0].id); if (f) show(f, way) } setFilm(true) }

  const root = useRef<HTMLElement>(null), stage = (): HTMLElement | null => root.current?.querySelector('[data-testid=place-stage]') ?? null
  useEffect(() => { stage()?.focus({ preventScroll: true }) }, [])
  useEffect(() => { const up = (e: KeyboardEvent): void => { if (e.key === ' ') setPeek(false) }, off = (): void => setPeek(false); addEventListener('keyup', up); addEventListener('blur', off); return () => { removeEventListener('keyup', up); removeEventListener('blur', off) } }, [])
  const keys = (e: React.KeyboardEvent): void => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || (e.target as Element).closest('input,select,textarea,[role=slider],[role=application],[role=dialog]')) return
    const by = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (by) { e.preventDefault(); setFilm(false); if (e.shiftKey) goSide(by); else step(by) } else if (e.key === ' ' && e.target === stage()) { e.preventDefault(); if (!e.repeat) setPeek(true) } else if (e.key === 'Escape' && (two || film || pressing)) { e.preventDefault(); e.stopPropagation(); setTwo(false); setFilm(false); setPressing(false) }
  }

  const k = known.get(now.id)!, compass = (s: Stood | null): boolean => (known.get(s?.id ?? '')?.look?.margin ?? 0) >= 20, rough = compass(now) || compass(other)
  const degrees = (by: number): string => { const n = Math.round(Math.abs(by)); return n < 1 ? t('looking the same way') : by > 0 ? t('{{n}}° to the right', { n }) : t('{{n}}° to the left', { n }) }
  const apart = other && other.look !== null && now.look !== null ? turned(other.look, now.look) : null, laid = other && !none ? over(now.id, other.id) : null, percent = (x: number): string => new Intl.NumberFormat(lang, { style: 'percent', maximumFractionDigits: 1 }).format(x)
  const how = !laid ? t('Each photo is in its own frame: nobody knows how one goes over the other.') : laid.by === 'three' ? t('By three points pressed by hand: with three there is nothing to check it with.') : t('By their cameras: of {{n}} corners, half are off by {{a}} of the width or less, and the worst by {{b}}.', { n: laid.laid.off.n, a: percent(Math.max(0.001, laid.laid.off.half)), b: percent(Math.max(0.001, laid.laid.off.most)) })
  const stops = useMemo(() => new Map(dated.map((d) => [num(d.day), way === null || !!thread.find((x) => x.day === d.day)] as const)), [dated, thread, way]), weeks = useMemo(() => dated.map((d) => ({ at: num(d.day), going: d.list.length }) as React.ComponentProps<typeof Bar>['weeks'][number]), [dated])
  const lost = here.filter((s) => s.look === null && !s.around), round = here.filter((s) => s.around), stands = standOf(k), wide = metres(place.wide, lang), more = place.wide < 0.05 ? '' : t('It joins what is within {{m}}.', { m: wide })
  const step1 = (f: { id: string; by?: number }, label: string) => <Quiet key={label} onClick={() => { const x = list.find((s) => s.id === f.id); if (x) show(x, x.look) }}>{label}</Quiet>
  const nobody = none && <>
    <p className="text-[15px] font-medium">{t('{{day}}: no photo looks this way.', { day: dayName(none.day) })}</p>
    <p className="mt-1 text-[13px] text-[var(--text-dim)]">{none.near ? t('The nearest of that day looks {{n}}.', { n: degrees(none.near.by) }) : none.n ? many('There is {{n}} of that day, and it does not say where it looks./There are {{n}} of that day, and they do not say where they look.', none.n) : t('There is none of that day.')}</p>
    <div className="mt-3 flex flex-wrap justify-center gap-2">{none.near && step1(none.near, t('See that one'))}{none.prev && step1(none.prev, t('This way on {{day}}', { day: dayName(none.prev.day) }))}{none.next && step1(none.next, t('This way on {{day}}', { day: dayName(none.next.day) }))}</div>
  </>
  return (
    <section ref={root} data-testid="same-place" data-at={none ? '' : now.id} data-day={day} aria-label={t('Photos from the same place')} onKeyDown={keys} className="outline-none">
      <header className="mb-3">
        <h1 className="text-[20px] leading-tight font-semibold tracking-[-0.01em]">{many('{{n}} photo from here/{{n}} photos from here', list.length)}</h1>
        <p className="mt-1 text-[13px] text-[var(--text-dim)]" data-testid="place-said">{[level, many('{{n}} day/{{n}} days', dated.length)].filter(Boolean).join(' · ')}. {more}{place.loose.n > 0 && ` ${place.loose.m === null ? many('Nobody knows how exact the place of {{n}} of them is./Nobody knows how exact the place of {{n}} of them is.', place.loose.n) : many('{{n}} of them is where its phone says, and may be {{m}} off./{{n}} of them are where their phones say, and may be up to {{m}} off.', place.loose.n, { m: metres(place.loose.m, lang) })}`}</p>
      </header>
      {gone && <p role="status" data-testid="place-gone" className="mb-2 text-[13px]">{t('The photo that was here was deleted. This one is next to it.')}</p>}
      {pressing && other ? <Suspense fallback={null}><Three a={now} b={other} name={name} had={laid?.by === 'three'} onLeave={() => setPressing(false)} onOff={() => void onTell([{ id: overId(now.id, other.id), kind: 'over', set: { off: true } }], t('The three points are taken off')).then((ok) => { if (ok) setPressing(false) })} onKeep={(v: OverSaid) => onTell([{ id: overId(now.id, other.id), kind: 'over', set: { ...v, off: false } }], t('The three points are saved')).then((ok) => { if (ok) { setPressing(false); setTwo(true) } return ok })} /></Suspense>
        : inside && stands ? <Suspense fallback={null}><Stand project={project} now={now} list={list} known={known} versions={versions} move={move} nameOf={nameOf} empty={none && none.day} nobody={nobody} onAt={(id) => { const x = list.find((s) => s.id === id); if (x) show(x, x.look) }} /></Suspense>
          : <div className="h-[36dvh] sm:h-[calc(100dvh-400px)] min-h-[240px]">
            <Stage pics={pics} id={none ? null : now.id} name={name(now)} other={none ? null : other?.id ?? null} otherName={other ? name(other) : ''} otherFirst={!!other && (other.when ?? '9') < (now.when ?? '9')} two={two} peek={peek} way={wayFor} onPeek={(on) => { setFilm(false); setPeek(on) }} onTurn={goSide}>
              {nobody && <div role="status" data-testid="place-none" className="absolute inset-0 grid place-items-center px-14 text-center"><div>{nobody}</div></div>}
              {!two && ([['l', -1, ChevronLeft, 'left-2'], ['r', 1, ChevronRight, 'right-2']] as const).map(([s, by, Icon, side]) => { const f = sides[s]; return f && <button key={s} type="button" data-testid={`place-turn-${s}`} onClick={() => { setFilm(false); goSide(by) }} aria-label={by === 1 ? t('Turn to the right, {{n}}°', { n: Math.round(((f.by % 360) + 360) % 360) }) : t('Turn to the left, {{n}}°', { n: Math.round(((-f.by % 360) + 360) % 360) })} className={`absolute ${side} top-1/2 -translate-y-1/2 h-[44px] min-w-[44px] px-1.5 inline-flex items-center justify-center rounded-[8px] bg-[var(--surface)] text-[12px] tabular-nums ${by === 1 ? 'flex-row-reverse' : ''} ${ring}`}><Icon size={16} aria-hidden />{Math.round((((by * f.by) % 360) + 360) % 360)}°</button> })}
            </Stage>
          </div>}
      {!pressing && <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 sm:min-h-[52px] sm:content-start">
        <p className="min-w-0 basis-full text-[13px]" data-testid="place-now"><span className="text-[15px] font-medium tabular-nums">{none ? dayName(none.day) : name(now)}</span>{!none && <span className="text-[var(--text-dim)]">{now.look === null ? ` · ${now.around ? t('It sees all around') : t('It does not say where it looks')}` : apart !== null && other ? ` · ${t('{{n}}, from the one of {{day}}', { n: degrees(apart), day: dayName(dayOf(other)) })}${rough ? `. ${t('By the compass of the phone: take it as a hint.')}` : ''}` : ''}</span>}</p>
        {(!none || inside) && <span className="-ml-1 flex flex-wrap items-center gap-x-3">
          {other && !inside && <button type="button" aria-pressed={peek} className={`${link} touch-none select-none`} onContextMenu={(e) => e.preventDefault()} onPointerDown={(e) => { if (e.button) return; e.currentTarget.setPointerCapture(e.pointerId); setFilm(false); setTwo(false); setPeek(true) }} onPointerUp={() => setPeek(false)} onPointerCancel={() => setPeek(false)} onKeyDown={(e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); setTwo(false); setPeek(true) } }} onKeyUp={() => setPeek(false)}>{t('Hold: {{day}}', { day: dayName(dayOf(other)) })}</button>}
          {other && !inside && <button type="button" aria-pressed={two} className={link} onClick={() => { setFilm(false); setTwo(!two) }}>{two ? t('Take the curtain off') : t('Compare with a curtain')}</button>}
          {stands && versions.length > 0 && <button type="button" aria-pressed={inside} className={link} onClick={() => { setTwo(false); setInside(!inside) }}>{inside ? t('Out of the model') : t('See it in the model')}</button>}
          {!none && <button type="button" className={link} onClick={() => onOpen(now.id)}>{now.around ? t('Look around') : t('All about this photo')}</button>}
        </span>}
      </div>}
      {two && other && !none && !pressing && <div data-testid="place-two" className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-[var(--text-dim)]">
        <label className="inline-flex items-center gap-2">{t('Compared with')}<select value={other.id} onChange={(e) => setSaid(e.target.value)} className="k-field h-[44px] sm:h-[34px] rounded-[8px] border border-[var(--border)] bg-[var(--surface)] px-2 text-[13px] text-[var(--text)]">{(thread.some((x) => x.id === other.id) ? thread : [...thread, { id: other.id, by: 0, day: dayOf(other) }]).filter((x) => x.id !== now.id).map((x) => <option key={x.id} value={x.id}>{dayName(x.day)}</option>)}</select></label>
        <p data-testid="place-how" className="basis-full sm:basis-0 sm:flex-1 min-w-0">{how} <button type="button" className={link} onClick={() => setPressing(true)}>{laid?.by === 'three' ? t('Change the three points') : t('Press three points in both')}</button></p>
      </div>}
      <div className="mt-2 flex items-center gap-3 sm:gap-5">
        <Quiet className="shrink-0 !w-[44px] !px-0" onClick={play} aria-label={film ? t('Stop') : t('Play the days, looking this way')} disabled={thread.length < 2}>{film ? <Pause size={16} aria-hidden /> : <Play size={16} aria-hidden />}</Quiet>
        <div className="min-w-0 flex-1">{dated.length > 0 && <Bar first={num(dated[0].day) - 1} last={num(dated[dated.length - 1].day) + 1} day={day === NO_DAY ? num(dated[dated.length - 1].day) + 1 : num(day)} today={null} weeks={weeks} stops={stops} label={t('Day')} said={day === NO_DAY ? t('No date') : `${many('{{n}} photo/{{n}} photos', here.length)}${none ? `. ${t('None looks this way')}` : ''}`} keys={t('Arrows go from one day with photos to the next.')} onDay={(d) => { setFilm(false); goDay(isoOf(d)) }} onWeek={() => undefined} />}</div>
        <Dial looks={here.flatMap((s) => (s.look === null || s.around ? [] : [{ id: s.id, look: s.look }]))} way={way} id={none ? null : now.id} field={fieldOf(k.p).h} around={round.length > 0} onWay={(d) => { setFilm(false); goWay(d) }} onSide={(s) => { setFilm(false); goSide(s) }} />
      </div>
      {(lost.length + round.length + loose.length > 0) && <div data-testid="place-apart" className="mt-1 flex flex-wrap gap-x-3">
        {round.map((s) => <button key={s.id} type="button" className={link} onClick={() => onOpen(s.id)}>{t('One of that day sees all around')}</button>)}
        {lost.map((s) => <button key={s.id} type="button" aria-pressed={s.id === now.id} className={link} onClick={() => show(s, null)}>{t('One that does not say where it looks')}</button>)}
        {loose.map((s, n) => <button key={s.id} type="button" aria-pressed={s.id === now.id} className={link} onClick={() => show(s, s.look)}>{loose.length > 1 ? t('Without a date, {{n}}', { n: n + 1 }) : t('Without a date')}</button>)}
      </div>}
    </section>
  )
}
