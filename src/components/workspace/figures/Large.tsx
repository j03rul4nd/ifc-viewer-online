// The large view: one question, up to three more beside it, all pointing at the
// same day or version. What is pressed says where it comes from, at one side.
// All of it is in the address.

import { Suspense, useMemo, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { thingsAt } from '../../../lib/workspace/figures/answer'
import { asked, MOST_BESIDE, type Beside, type FigurePlace } from '../../../lib/workspace/figures/place'
import { isTime, type Ask, type Form, type Span } from '../../../lib/workspace/figures/types'
import Track, { part } from '../kit/Track'
import { Fold, Head, Quiet, Skeleton } from '../ui'
import AskBar, { byText, spanSaid } from './AskBar'
import { askName, askNames, mayJoin, placeIn, scaleFor, together } from './beside-asks'
import CompareWith from './Beside'
import Brush from './Brush'
import { formsOf, scaleOf } from './draw'
import type { Asked, Figures } from './facts'
import { Drawing, fits, inWords, Panel } from './Figure'
import FigureTable, { type Column } from './FigureTable'
import Actions from './Actions'
import type { Spot } from './Graph'
import { useFig } from './strings'
import { storyOf, storyOn } from './versions'
import { useDecisions } from '../../../lib/workspace/decide/log'

interface At extends Spot { g: number }
const FINER = { month: 'week', week: 'day', day: 'day' } as const, FORM: Record<Form, string> = { line: 'As a line', columns: 'As columns', bars: 'As bars', small: 'Side by side' }, CUT = '~'
export default function Large({ place, x, go }: { place: FigurePlace & { ask: Ask }; x: Figures; go: (p: Partial<FigurePlace>, step?: boolean) => void }) {
  const { t } = useFig(), q = place.ask, box = useRef<HTMLDivElement>(null), keys = useRef(false), [pointed, setAt] = useState<At | null>(null)
  const asks = useMemo(() => asked(place, x.all.today), [place, x.all.today]), got = asks.map(x.of), wait = got.some((g) => !g), l = got.filter((g): g is Asked => !!g)
  const before = place.beside.map((b) => b === 'before'), line = (k: number): boolean => (place.start && l.length > 1) || (k > 0 && !!before[k - 1])
  const told = askNames(x.f, x.name, asks), names = asks.map((_, k) => (k && before[k - 1] ? t('The stretch before') : before.includes(true) && k === 0 && asks.length === 2 ? spanSaid(x.f, q.span) : told[k])), may = !wait && mayJoin(l), one = may && place.together, fromStart = (n: number): string => t(q.by === 'month' ? 'Month {{n}} since it began' : q.by === 'week' ? 'Week {{n}} since it began' : 'Day {{n}} since it began', { n: n + 1 })
  const joined = useMemo(() => { if (!one) return null; const j = together(l, line, names); return place.start ? { ...j, say: { ...j.say, step: fromStart, axis: (n: number) => `${n + 1}` } } : j }, [one, place.start, got[0]?.a, got[1]?.a, got[2]?.a, got[3]?.a, names.join()]) // eslint-disable-line react-hooks/exhaustive-deps
  const decided = useDecisions(storyOf(q))
  if (wait) return <><Head title={askName(x.f, x.name, q)} /><AskBar q={q} x={x} onAsk={(a) => go({ ask: a, at: '' }, true)} /><div className="mt-6"><Skeleton rows={4} /></div></>
  // ── What is left fixed ──
  const at = pointed && l[pointed.g] && fits(l[pointed.g].a, pointed) ? pointed : null
  const [step, serie, which = '0'] = place.at.split(CUT), g = Math.min(Number(which) || 0, l.length - 1), base = l[g].a, i = place.at ? base.steps.findIndex((s) => s.key === step) : -1, held: At | null = i >= 0 && fits(base, { i, s: 0 }) ? { g, i, s: Math.max(0, base.series.findIndex((s) => s.key === serie)) } : null
  const hold = (s: At | null, byKeys = false): void => { keys.current = byKeys; go({ at: s ? [l[s.g].a.steps[s.i].key, l[s.g].a.series[s.s]?.key ?? '', ...(s.g ? [s.g] : [])].join(CUT) : '' }); if (!s && byKeys) box.current?.querySelectorAll<HTMLElement>('[data-testid=fig]')[one ? 0 : g]?.focus() }
  /** The same place in this one. */
  const here = (p: At | null, k: number): Spot | null => { if (!p) return null; const n = placeIn(l, line, p.g, p.i, k); return n === null ? null : { i: n, s: p.g === k ? p.s : 0 } }
  const range = (k: number) => (from: number, to: number): void => { const s = l[k].a.steps, by = isTime(q.by) && to - from < 2 ? FINER[q.by] : q.by; go({ ask: { ...q, by, span: { from: s[from].from, to: s[to].to } }, at: '' }, true) }
  const time = isTime(q.by), tall = l.length > 1 && !one ? 150 : 260, scale = scaleFor(l, tall - 32), left = Math.max(...l.map((y) => Math.max(...(scale ?? scaleOf(y.a.series, y.a.unit, tall - 32)).ticks.map((v) => y.say.tick(v).length)))) * 7 + 10
  const forms = one ? (['line', 'columns'] as Form[]) : formsOf(l[0].a, 900), form = q.form && forms.includes(q.form) ? q.form : forms[0]
  const { marks, said } = storyOn(x, q, l[0], decided)
  const more = (k: number) => (n: number): string => [k === 0 || !line(k) ? said(l[k].a.steps[n]) : '', place.start && l.length > 1 ? fromStart(n) : ''].filter(Boolean).join(' ')
  const whole = time && q.span !== 'all' ? x.of({ ...q, split: undefined, form: undefined, span: 'all' }) : null, seen = l[0].a.steps, wf = whole ? whole.a.steps.findIndex((s) => s.to >= seen[0]?.from) : -1, wt = whole ? whole.a.steps.reduce((m, s, n) => (s.from <= (seen[seen.length - 1]?.to ?? '') ? n : m), -1) : -1
  const columns = l.flatMap((y, k): Column[] => (y.q.split ? y.a.series : [y.a.all]).map((s, n) => ({ key: `${k}.${s.key}`, name: [l.length > 1 && names[k], y.q.split && y.say.series(s)].filter(Boolean).join(' · ') || y.say.title, a: y.a, say: y.say, s: n, at: (r) => placeIn(l, line, 0, r, k), hold: (p) => hold({ ...p, g: k }) }))), rows = l[0].a.steps.map((_, n) => l[0].say.step(n))
  const cur = held && l[held.g], others = cur?.a.series[held!.s]?.others
  return (
    <div data-testid="fig-large" className="flex flex-col">
      <Head title={askName(x.f, x.name, q)} action={<div className="flex flex-wrap items-center gap-2">
        {place.beside.length < MOST_BESIDE && <CompareWith q={q} beside={place.beside} x={x} onAdd={(b: Beside) => go({ beside: [...place.beside, b], at: '' }, true)} />}
        <Actions place={place} x={x} box={box} title={askName(x.f, x.name, q)} how={l[0].say.how} columns={columns} rows={rows} />
      </div>} />
      <AskBar q={q} x={x} onAsk={(a) => go({ ask: a, at: '' }, true)} />
      <div className="mt-3 max-sm:order-1 max-sm:mt-6 max-sm:empty:hidden flex flex-wrap items-center gap-2">
        {forms.length > 1 && !inWords(l[0].a) && <Track role="group" aria-label={t('The form')}>{forms.map((o) => <button key={o} type="button" aria-pressed={o === form} data-on={o === form} className={part(o === form)} onClick={() => go({ ask: { ...q, form: o } })}>{t(FORM[o])}</button>)}</Track>}
        {may && <Track role="group" aria-label={t('Several graphs')}>{([[false, 'Apart'], [true, 'In one drawing']] as const).map(([v, s]) => <button key={s} type="button" aria-pressed={place.together === v} data-on={place.together === v} className={part(place.together === v)} onClick={() => go({ together: v })}>{t(s)}</button>)}</Track>}
        {l.length > 1 && time && !before.includes(true) && <Track role="group" aria-label={t('Lined up')}>{([[false, 'By the calendar'], [true, 'Since each one began']] as const).map(([v, s]) => <button key={s} type="button" aria-pressed={place.start === v} data-on={place.start === v} className={part(place.start === v)} onClick={() => go({ start: v, at: '' })}>{t(s)}</button>)}</Track>}
      </div>
      <div className={`mt-6 max-sm:mt-3 grid gap-x-10 gap-y-6 ${cur ? 'lg:grid-cols-[minmax(0,1fr)_340px]' : ''}`}>
        <div className="min-w-0" data-fig-room={cur ? '' : undefined}>
          <div ref={box} className="space-y-6" data-testid="fig-graphs">
            {joined ? <Drawing a={joined.a} say={joined.say} form={form} height={tall} left={left} slots={l.map((_, k) => k)} over={place.start || joined.base ? undefined : marks} more={place.start || joined.base ? undefined : more(0)} onRange={time && !place.start ? range(joined.base) : undefined}
              at={inOne(at)} held={inOne(held)} onAt={(s) => setAt(s && own(s))} onHold={(s, by) => hold(s && own(s), by)} />
              : l.map((y, k) => {
                const p = here(at ?? held, k), v = (y.q.split && !(at ?? held)?.s ? y.a.all : y.a.series[p?.s ?? 0])?.values[p?.i ?? y.a.steps.length - 1]
                return <div key={k} className="min-w-0" data-testid="fig-one">
                  {l.length > 1 && <p className="mb-1 flex items-baseline gap-2 text-[13px]"><span className="min-w-0 flex-1 font-medium [overflow-wrap:anywhere]">{names[k]}</span><span className="tabular-nums" data-testid="fig-now">{p || !(at ?? held) ? (v === null || v === undefined ? '–' : y.say.value(v)) : '–'}</span>
                    {k > 0 && <button type="button" aria-label={t('Take off {{name}}', { name: names[k] })} onClick={() => go({ beside: place.beside.filter((_, n) => n !== k - 1), at: '' }, true)} className="self-center grid place-items-center w-[44px] h-[44px] sm:w-[28px] sm:h-[28px] rounded-[8px] text-[var(--text-dim)] hover:bg-[var(--soft)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]"><X size={14} /></button>}</p>}
                  <Drawing a={y.a} say={y.say} form={k ? undefined : form} height={tall} scale={scale} left={left} inLine={l.length > 1} name={names[k]} quiet={!!(at ?? held) && (at ?? held)!.g !== k} over={k === 0 ? marks : undefined} more={more(k)} onRange={time && !place.start ? range(k) : undefined}
                    at={here(at, k)} held={here(held, k)} onAt={(s) => setAt(s && { ...s, g: k })} onHold={(s, by) => hold(s && { ...s, g: k }, by)} />
                </div>
              })}
          </div>
          {whole && wf >= 0 && whole.a.steps.length > Math.max(3, seen.length) && <div className="mt-4 flex items-center gap-3"><div className="flex-1 min-w-0"><Brush a={whole.a} say={whole.say} from={wf} to={wt} left={left} onRange={(from, to) => { const s = whole.a.steps; go({ ask: { ...q, span: { from: s[from].from, to: s[to].to } as Span }, at: '' }, true) }} /></div><Quiet className="!h-[44px] sm:!h-[34px]" onClick={() => go({ ask: { ...q, span: 'all' }, at: '' }, true)}>{t('Everything')}</Quiet></div>}
          {rows.length > 0 && <div className="mt-6"><Fold label={t('The same numbers')}><FigureTable columns={columns} rows={rows} first={byText(x.f, q.by)} /></Fold></div>}
        </div>
        {cur && <aside className="min-w-0"><Suspense fallback={null}><Panel key={place.at} a={cur.a} say={cur.say} spot={held!} row={cur.row} set={cur.set} of={l.length > 1 ? names[held!.g] : undefined} keys={keys.current} onClose={() => hold(null, true)} all={(s) => x.seeAll(cur.q.of, thingsAt(cur.a.series[s.s], s.i))}
          more={others && <Quiet className="mt-3 !h-[44px] sm:!h-[34px]" onClick={() => go({ ask: { ...cur.q, where: { ...cur.q.where, [cur.q.split!]: [...others] } }, at: '' }, true)}>{t('See each of them')}</Quiet>} /></Suspense></aside>}
      </div>
      <p className="sr-only">{t('The arrows go from one to another. Enter says what it is made of.')}</p>
    </div>
  )
  /** From the one drawing to the graph it is of, and back. */
  function own(s: Spot): At | null { const n = placeIn(l, line, joined!.base, s.i, s.s); return n === null ? null : { g: s.s, i: n, s: 0 } }
  function inOne(p: At | null): Spot | null { const n = p && here(p, joined!.base); return n ? { i: n.i, s: p!.g } : null }
}
