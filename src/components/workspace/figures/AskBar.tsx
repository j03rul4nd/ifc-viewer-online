// The question, as a sentence whose pieces are pressed. Each piece offers only
// what goes with the rest and has something, with the figure that it would give.

import { useMemo, type ReactNode } from 'react'
import { ChevronDown, Plus, X } from 'lucide-react'
import { partsIn } from '../../../lib/workspace/figures/answer'
import { CAN, canOf, mend } from '../../../lib/workspace/figures/ask'
import { daysOf } from '../../../lib/workspace/figures/steps'
import { isTime, type Ask, type By, type Dim, type Span, type Subject, type Where } from '../../../lib/workspace/figures/types'
import { MenuItem, Pop } from '../Pop'
import { spanText } from '../hours/data'
import type { Figures } from './facts'
import { useFig, type Fig } from './strings'
import Between from './Between'
import { titleOf } from './words'

const BY: Record<By, string> = { day: 'By day', week: 'By week', month: 'By month', version: 'By version', all: 'All together', project: 'By project', discipline: 'By discipline', stream: 'By model', state: 'By state', label: 'By label', person: 'By person', company: 'By company', fate: 'By what became of it', kind: 'By what changed', floor: 'By floor' }
const SPLIT: Partial<Record<Dim, string>> = { project: 'Divided by project', discipline: 'Divided by discipline', person: 'Divided by person', company: 'Divided by company', label: 'Divided by label', fate: 'Divided by what became of it', kind: 'Divided by what changed' }
const SPANS: Array<[Span, string]> = [[{ last: 4, unit: 'week' }, 'Last 4 weeks'], [{ last: 12, unit: 'week' }, 'Last 12 weeks'], [{ last: 6, unit: 'month' }, 'Last 6 months'], [{ last: 12, unit: 'month' }, 'Last 12 months'], ['all', 'From the beginning']]
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b)
export const spanSaid = (f: Fig, s: Span): string => { const l = SPANS.find(([x]) => same(x, s)); return l ? f.t(l[1]) : s !== 'all' && 'from' in s ? spanText(s.from, s.to) : s !== 'all' ? `${s.last} ${s.unit}` : '' }
export const byText = (f: Fig, b: By): string => f.t(BY[b])
const FILTERS: readonly Dim[] = ['discipline', 'person', 'company', 'label', 'state', 'fate']

export function Head2({ children }: { children: ReactNode }) { return <p className="px-3 pt-3 pb-1 text-[12px] text-[var(--text-dim)]">{children}</p> }
const look = 'k-press inline-flex items-center gap-1 h-[44px] sm:h-[34px] px-3 rounded-[8px] text-[13px] font-medium bg-[var(--soft)] hover:bg-[var(--soft-2)] max-w-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]'
export function Piece({ label, text, children, width, plus }: { /** What it is, for who does not see the sentence. */ label: string; text: string; children: (close: () => void) => ReactNode; width?: number; plus?: boolean }) {
  return <Pop label={label} width={width} button={({ open, toggle, ref }) => <button ref={ref} type="button" aria-haspopup="dialog" aria-expanded={open} aria-label={plus ? undefined : `${label}: ${text}`} onClick={toggle} className={look}>{plus && <Plus aria-hidden size={14} className="shrink-0" />}<span className="truncate">{text}</span>{!plus && <ChevronDown aria-hidden size={14} className="shrink-0 text-[var(--text-faint)]" />}</button>}>{(close) => <div className="py-1.5">{children(close)}</div>}</Pop>
}
export const Said = ({ text, n }: { text: string; n?: string }): ReactNode => <span className="flex items-baseline gap-3"><span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{text}</span>{n && <span className="tabular-nums text-[var(--text-dim)]">{n}</span>}</span>

/** What there is of one sort, with the figure that each one would give. It is the same answer that is drawn. */
export function useKinds(x: Figures) {
  return useMemo(() => (q: Ask, dim: Dim): Array<{ key: string; name: string; n: string }> => {
    const { [dim]: _, ...rest0 } = q.where, where: Where = rest0, set = x.setOf(q), keys = new Set<string>()
    for (const f of set.facts) if (Object.entries(where).every(([d, l]) => !l || partsIn(f, d as Dim).some((v) => l.includes(v)))) for (const k of partsIn(f, dim)) keys.add(k)
    const can = canOf(q.of, q.what)?.by.includes(dim), a = can ? x.answerOf({ v: q.v, of: q.of, what: q.what, by: dim, where, span: q.span }) : null
    const n = new Map(a?.steps.map((s, i) => [s.key, a.series[0]?.values[i] ?? null] as const) ?? []), say = (v: number | null | undefined): string => (v === null || v === undefined ? '' : new Intl.NumberFormat(x.f.lang, a!.unit === 'share' ? { style: 'percent', maximumFractionDigits: 0 } : { maximumFractionDigits: 1 }).format(v))
    const order = a ? a.steps.map((s) => s.key) : [], rest = [...keys].filter((k) => !order.includes(k)).map((k) => [x.name(dim, k), k]).sort(([p], [r]) => p.localeCompare(r, x.f.lang)).map(([, k]) => k)
    return [...order, ...rest].map((key) => ({ key, name: x.name(dim, key), n: say(n.get(key)) }))
  }, [x])
}

export default function AskBar({ q, x, onAsk }: { q: Ask; x: Figures; onAsk: (q: Ask) => void }) {
  const f = useFig(), { t } = f, kinds = useKinds(x), can = canOf(q.of, q.what)!, put = (o: Partial<Ask>): void => { const next = mend({ ...q, form: undefined, ...o }); if (next) onAsk(next) }
  const where = (dim: Dim, key: string | null): void => { const { [dim]: _, ...rest } = q.where; const w: Where = key === null ? rest : { ...rest, [dim]: [key] }; if (dim === 'project') delete w.stream; put({ where: dim === 'project' && q.by === 'version' && key ? { ...w, stream: streams(key).slice(0, 1) } : w }) }
  const streams = (project: string): string[] => [...new Set(x.setOf({ of: 'versions', what: 'came' }).facts.filter((v) => v.of.project === project).map((v) => v.of.stream as string))]
  /** What can be asked of it, when it has something. */
  const something = (of: Subject, what: string): boolean => x.has(of, what, q.where.project?.[0])
  const change = (of: Subject, what: string): void => { const c = canOf(of, what)!, pid = q.where.project?.[0]; put({ of, what, by: c.by.includes(q.by) ? q.by : c.usual, ...(c.by[0] === 'version' && !q.where.stream && pid ? { where: { project: [pid], stream: streams(pid).slice(0, 1) } } : {}) }) }
  const versionOnly = can.by.length === 1 && can.by[0] === 'version', pid = q.where.project?.[0], lines = pid ? streams(pid) : [], many = (dim: Dim): boolean => kinds({ ...q, by: 'all' }, dim).some((k) => k.key)
  const subjects: Array<[Subject, string]> = [['issues', t('Issues')], ['tasks', t('Tasks')], ['hours', t('Hours')], ['versions', t('Versions')], ['clashes', t('Clashes')], ['pieces', t('Elements')], ['photos', t('Photos')], ['papers', t('Documents')]]
  const split = (d: Dim): string => t(q.of === 'pieces' && d === 'kind' ? 'Divided by class' : SPLIT[d]!)
  // On a phone, one line that is pushed aside: the graph is what is looked at.
  return (
    <div className="flex items-center gap-2 sm:flex-wrap max-sm:-mx-4 max-sm:px-4 max-sm:py-1 max-sm:overflow-x-auto max-sm:[scrollbar-width:none] max-sm:[&>*]:shrink-0" data-testid="fig-ask" role="group" aria-label={t('The question')}>
      <Piece label={t('What')} text={titleOf(f, `${q.of}.${q.what}`)} width={320}>{(close) => subjects.map(([of, name]) => { const l = Object.keys(CAN[of]!).filter((w) => something(of, w)); return l.length > 0 && <div key={of}><Head2>{name}</Head2>{l.map((w) => <MenuItem key={w} checked={of === q.of && w === q.what} onClick={() => { close(); change(of, w) }}>{titleOf(f, `${of}.${w}`)}</MenuItem>)}</div> })}</Piece>
      {!versionOnly && <Piece label={t('In what pieces')} text={byText(f, q.by)}>{(close) => can.by.filter((b) => (b === 'version' ? lines.length > 0 : isTime(b) || b === 'all' || b === q.by || many(b))).map((b) => <MenuItem key={b} checked={b === q.by} onClick={() => { close(); put({ by: b, ...(b === 'version' && !q.where.stream ? { where: { ...q.where, stream: lines.slice(0, 1) } } : {}) }) }}>{byText(f, b)}</MenuItem>)}</Piece>}
      {can.split.length > 0 && <Piece label={t('Divided')} text={q.split ? split(q.split) : t('Not divided')}>{(close) => <><MenuItem checked={!q.split} onClick={() => { close(); put({ split: undefined }) }}>{t('Not divided')}</MenuItem>{can.split.filter((d) => d !== q.by && (d === q.split || many(d))).map((d) => <MenuItem key={d} checked={d === q.split} onClick={() => { close(); put({ split: d }) }}>{split(d)}</MenuItem>)}</>}</Piece>}
      <Piece label={t('Project')} text={pid ? x.name('project', pid) : t('Every project')}>{(close) => <>{q.by !== 'version' && <MenuItem checked={!pid} onClick={() => { close(); where('project', null) }}>{t('Every project')}</MenuItem>}{kinds(q, 'project').filter((k) => k.key).map((k) => <MenuItem key={k.key} checked={k.key === pid} onClick={() => { close(); where('project', k.key) }}><Said text={k.name} n={k.n} /></MenuItem>)}</>}</Piece>
      {q.by === 'version' && <Piece label={t('Model')} text={x.name('stream', q.where.stream![0])}>{(close) => lines.map((s) => <MenuItem key={s} checked={q.where.stream![0] === s} onClick={() => { close(); put({ where: { ...q.where, stream: [s] } }) }}>{x.name('stream', s)}</MenuItem>)}</Piece>}
      {q.by !== 'version' && <Piece label={t('Stretch')} text={spanSaid(f, q.span)} width={300}>{(close) => <>{SPANS.map(([s, name]) => <MenuItem key={name} checked={same(s, q.span)} onClick={() => { close(); put({ span: s }) }}>{t(name)}</MenuItem>)}<Between days={q.span !== 'all' && 'from' in q.span ? q.span : daysOf(q.span, x.all.today, x.all.today)} today={x.all.today} onDays={(s) => { close(); put({ span: s }) }} /></>}</Piece>}
      {FILTERS.flatMap((d) => (q.where[d] ?? []).map((k) => <button key={`${d}${k}`} type="button" onClick={() => where(d, null)} className={look}><span className="truncate">{x.name(d, k)}</span><span className="sr-only">{t('Take it off')}</span><X aria-hidden size={14} className="shrink-0 text-[var(--text-faint)]" /></button>))}
      <Piece plus label={t('Only of')} text={t('Only of')} width={300}>{(close) => { const l = FILTERS.filter((d) => d !== 'state' && !q.where[d]).map((d) => [d, kinds(q, d)] as const).filter(([, k]) => k.length > 1); return l.length ? l.map(([d, k]) => <div key={d}><Head2>{t(NAMES[d]!)}</Head2>{k.map((o) => <MenuItem key={o.key} onClick={() => { close(); where(d, o.key) }}><Said text={o.name} n={o.n} /></MenuItem>)}</div>) : <p className="px-3 py-2 text-[13px] text-[var(--text-dim)]">{t('There is nothing to choose from.')}</p> }}</Piece>
    </div>
  )
}
const NAMES: Partial<Record<Dim, string>> = { discipline: 'Discipline', person: 'Person', company: 'Company', label: 'Label', fate: 'What became of it' }
