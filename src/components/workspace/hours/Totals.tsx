// The hours of some days by person, project or company. By name, and never by who
// has more: there is no mark, no percentage and no colour between people. Each
// number opens what it counts, and says there what it is.

import { useMemo, useState } from 'react'
import { hoursCsv } from '../../../lib/workspace/hours/csv'
import { FATES, groupsOf, sumOf, type By, type Fate, type Group, type Part, type Sum } from '../../../lib/workspace/hours/count'
import { between, PRESETS, spanOf, within, type Preset, type Span } from '../../../lib/workspace/hours/period'
import { personKey } from '../../../lib/workspace/round-send/person'
import type { All } from '../sections/all-work/data'
import { workPath } from '../sections/all-work/address'
import { saveBlob } from '../sections/issues/shared'
import { openWorkspace } from '../sections/MyChecklist'
import { wsLocale } from '../i18n'
import { Field, fmtInt, inputClass, Primary, Quiet } from '../ui'
import { dayName, hoursText, link, ring, spanText, type Hours, type Place } from './data'
import { useH, type Ht } from './strings'

type Col = 'planned' | 'booked' | Fate
const COLS: readonly Col[] = ['planned', 'booked', ...FATES], FIRST = 12
const colText = (h: Ht, c: Col): string => (c === 'planned' ? h('Planned') : c === 'booked' ? h('Booked') : c === 'effective' ? h('Effective') : c === 'twice' ? h('Done twice') : c === 'open' ? h('In progress') : h('Without a task'))
/** What the number is, said where it is opened. */
function whatIs(h: Ht, c: Col): string {
  switch (c) {
    case 'planned': return h('What somebody said that these tasks need, each one whole and once.')
    case 'booked': return h('What each person says they worked.')
    case 'effective': return h('Of what is booked, what went into tasks that are finished.')
    case 'twice': return h('Booked after a finished task was opened again.')
    case 'open': return h('In tasks that are not finished yet: it cannot be said how they will end.')
    default: return h('In a project and in no task, or in one that was deleted.')
  }
}
const presetText = (h: Ht, p: Preset): string => (p === 'week' ? h('This week') : p === 'last-week' ? h('Last week') : p === 'month' ? h('This month') : p === 'last-month' ? h('Last month') : h('Between two days'))
const byText = (h: Ht, b: By): string => (b === 'person' ? h('Person') : b === 'project' ? h('Project') : h('Company'))
const row = 'lg:grid lg:gap-x-2 lg:items-baseline', wide = (n: number): { gridTemplateColumns: string } => ({ gridTemplateColumns: `minmax(0,1fr) repeat(${n},92px)` })
/** A column with nothing in it for anybody is not drawn: what is booked and what is effective are always there. */
const colsOf = (sum: Record<Col, number>): Col[] => COLS.filter((c) => c === 'booked' || c === 'effective' || sum[c] > 0)

function Counted({ col, group, sum, by, hours }: { col: Col; group: Group; sum: Sum; by: By | ''; hours: Hours }) {
  const h = useH(), [n, setN] = useState(FIRST)
  const parts = col === 'booked' ? group.parts : group.parts.filter((p) => p.fate === col), planned = col === 'planned' ? sum.things.filter((e) => e.hours > 0).sort((a, b) => a.title.localeCompare(b.title)) : []
  const list = [...parts].sort((a, b) => (a.b.day < b.b.day ? 1 : a.b.day > b.b.day ? -1 : a.b.who.localeCompare(b.b.who))), total = col === 'planned' ? planned.length : list.length
  const line = 'py-2 flex items-baseline justify-between gap-4 text-[13.5px]', title = (key: string, text: string) => <button type="button" onClick={() => openWorkspace(workPath({ open: key, all: true }))} className={`max-sm:min-h-[44px] text-left [overflow-wrap:anywhere] ${link}`}>{text}</button>
  const about = (p: Part): string[] => [by !== 'person' ? p.b.who : '', by !== 'project' ? hours.name(p.project) || h('Of no project') : '', !p.entry && p.b.thing ? h('{{task}}, that is not here any more', { task: p.b.title || h('A task') }) : '', p.still ? h('called done, and the last version still has it') : '', p.b.note, personKey(p.b.by) !== personKey(p.b.who) ? h('written by {{who}}', { who: p.b.by }) : ''].filter(Boolean)
  return (
    <div data-testid="hours-counted" className="mt-1 mb-3">
      <p className="text-[13.5px] text-[var(--text-dim)]">{whatIs(h, col)}{col === 'planned' && sum.unsaid > 0 && ` ${h('Tasks that nobody said how long they take: {{n}}.', { n: fmtInt(sum.unsaid) })}`}</p>
      <ul className="mt-1 divide-y divide-[var(--border)]">
        {planned.slice(0, n).map((e) => <li key={e.key} className={line}><span className="min-w-0">{title(e.key, e.title)}<span className="block text-[12.5px] text-[var(--text-dim)]">{h('booked in these days: {{n}}', { n: hoursText(h, group.parts.reduce((m, p) => (p.entry === e ? m + p.hours : m), 0)) })}</span></span><span className="shrink-0 tabular-nums">{hoursText(h, e.hours)}</span></li>)}
        {col !== 'planned' && list.slice(0, n).map((p, k) => <li key={`${p.b.home}|${p.b.who}|${p.b.day}|${p.b.thing}|${p.fate}|${k}`} className={line}><span className="min-w-0">
          <button type="button" aria-label={h('The week of {{who}}, {{day}}', { who: p.b.who, day: dayName(p.b.day) })} onClick={() => openWorkspace(weekPath(p))} className={`max-sm:min-h-[44px] mr-2 tabular-nums ${link}`}>{dayName(p.b.day)}</button>{p.entry && title(p.entry.key, p.entry.title)}
          {about(p).length > 0 && <span className="block text-[12.5px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{about(p).join(' · ')}</span>}</span><span className="shrink-0 tabular-nums">{hoursText(h, p.hours)}</span></li>)}
      </ul>
      {total > n && <Quiet className="mt-2" onClick={() => setN(n + 50)}>{h('Show more ({{n}})', { n: fmtInt(total - n) })}</Quiet>}
    </div>
  )
}
const weekPath = (p: Part): string => `team/hours?${new URLSearchParams({ who: p.b.who, day: p.b.day })}`

function Row({ cols, group, name, by, hours, strong }: { cols: readonly Col[]; group: Group; name: string; by: By | ''; hours: Hours; strong?: boolean }) {
  const h = useH(), [col, setCol] = useState<Col | null>(null), sum = useMemo(() => sumOf(group.parts), [group])
  return (
    <li className="border-b border-[var(--border)] py-3">
      <div className={row} style={wide(cols.length)}>
        <p className={`text-[15px] [overflow-wrap:anywhere] ${strong ? 'font-semibold' : 'font-medium'}`}>{name}</p>
        <div role="group" aria-label={name} className="mt-1 lg:mt-0 flex flex-wrap gap-x-5 lg:contents">{cols.map((c) => (
          <button key={c} type="button" disabled={!sum[c] && !(c === 'planned' && sum.unsaid)} aria-expanded={sum[c] ? col === c : undefined} aria-label={`${colText(h, c)}, ${name}: ${hoursText(h, sum[c])}`} onClick={() => setCol(col === c ? null : c)}
            className={`min-h-[44px] sm:min-h-[30px] text-[13.5px] tabular-nums rounded-[4px] lg:text-right ${ring} ${sum[c] ? 'hover:underline underline-offset-4' : 'cursor-default text-[var(--text-dim)] max-lg:hidden'} ${col === c ? 'underline' : ''} ${c === 'booked' || strong ? 'font-semibold' : ''}`}><span className="lg:hidden font-normal text-[var(--text-dim)]">{colText(h, c)} </span>{sum[c] ? hoursText(h, sum[c]) : '–'}</button>))}</div>
      </div>
      {col && <Counted key={col} col={col} group={group} sum={sum} by={by} hours={hours} />}
    </li>
  )
}

export default function Totals({ all, hours, at, go }: { all: All; hours: Hours; at: Place; go: (p: Partial<Place>, step?: boolean) => void }) {
  const h = useH(), span: Span = at.span !== 'between' ? spanOf(at.span, all.today) : between(at.from || spanOf('month', all.today).from, at.to || all.today)
  const parts = useMemo(() => hours.parts.filter((p) => within(p.b.day, span)), [hours.parts, span.from, span.to]) // eslint-disable-line react-hooks/exhaustive-deps
  const groups = useMemo(() => groupsOf(parts, at.by, { firms: hours.firms, project: hours.name }), [parts, at.by, hours.firms, hours.name])
  const cols = useMemo(() => colsOf(sumOf(parts)), [parts])
  const nameOf = (g: Group): string => g.name || (at.by === 'firm' ? h('Your team') : h('Of no project'))
  // Only of who books: somebody with one issue in a list was never going to write their hours.
  const quiet = useMemo(() => { const since = new Map<string, { who: string; day: string }>(), now = new Set(parts.map((p) => personKey(p.b.who))); for (const b of hours.bookings) { const k = personKey(b.who), had = since.get(k); if (!had || b.day < had.day) since.set(k, { who: b.who, day: b.day }) } return [...since].filter(([k, x]) => !now.has(k) && x.day <= span.to).map(([, x]) => x.who).sort((a, b) => a.localeCompare(b)) }, [hours.bookings, parts, span.to])
  if (!hours.bookings.length) return <div className="py-8 max-w-[56ch]"><p className="text-[16px] font-medium">{h('Nobody has booked hours yet')}</p><div className="mt-4"><Primary className="!h-[44px] sm:!h-[34px]" onClick={() => go({ totals: false }, true)}>{h('Write the hours of this week')}</Primary></div></div>
  const save = (): void => {
    const csv = hoursCsv(parts, { head: [h('Day'), h('Person'), h('Company'), h('Project'), h('Task'), h('Hours'), h('What they became'), h('Note'), h('Written by')], firm: (w) => hours.firms.get(personKey(w))?.firm ?? '', project: hours.name, fate: (f) => colText(h, f), lang: wsLocale() })
    saveBlob(`hours-${span.from}-${span.to}.csv`, new Blob([csv], { type: 'text/csv' }))
  }
  return (
    <div data-testid="hours-totals">
      <div className="mb-5 flex flex-wrap items-end gap-3">
        <Field label={h('Days')} className="w-full sm:w-[190px]"><select className={inputClass} value={at.span} onChange={(e) => go({ span: e.target.value as Preset, from: span.from, to: span.to })}>{PRESETS.map((p) => <option key={p} value={p}>{presetText(h, p)}</option>)}</select></Field>
        {at.span === 'between' && <><Field label={h('From')} className="w-[150px]"><input type="date" className={inputClass} value={span.from} max={span.to} onChange={(e) => { if (e.target.value) go({ from: e.target.value, to: span.to }) }} /></Field><Field label={h('To')} className="w-[150px]"><input type="date" className={inputClass} value={span.to} min={span.from} onChange={(e) => { if (e.target.value) go({ from: span.from, to: e.target.value }) }} /></Field></>}
        <Field label={h('By')} help="hours-numbers" className="w-full sm:w-[150px]"><select className={inputClass} value={at.by} onChange={(e) => go({ by: e.target.value as By })}>{(['person', 'project', 'firm'] as const).map((b) => <option key={b} value={b}>{byText(h, b)}</option>)}</select></Field>
        <Quiet disabled={!parts.length} className="!h-[44px] sm:!h-[34px] sm:ml-auto" onClick={save}>{h('Take it to Excel')}</Quiet>
      </div>
      <p className="mb-2 text-[14px] font-medium tabular-nums">{spanText(span.from, span.to)}</p>
      {!parts.length ? <p className="py-6 text-[14px]">{h('No hours in these days.')}</p> : <>
        <div aria-hidden className={`hidden ${row} pb-2 text-[12.5px] text-[var(--text-dim)]`} style={wide(cols.length)}><span />{cols.map((c) => <span key={c} className="text-right">{colText(h, c)}</span>)}</div>
        {/* With other days it is another list, and what was open in it is closed. */}
        <ul key={`${span.from}|${span.to}|${at.by}`} className="border-t border-[var(--border)]">
          {groups.length > 1 && <Row cols={cols} group={{ id: '*', name: '', parts }} name={h('All')} by="" hours={hours} strong />}
          {groups.map((g) => <Row key={g.id} cols={cols} group={g} name={nameOf(g)} by={at.by} hours={hours} />)}
        </ul></>}
      {parts.length > 0 && cols.includes('planned') && <p className="mt-4 text-[13.5px] text-[var(--text-dim)]">{h('“Planned” counts only the tasks with hours in these days.')}</p>}
      {quiet.length > 0 && parts.length > 0 && <p className="mt-4 text-[13.5px] text-[var(--text-dim)]">{h('No hours in these days: {{who}}.', { who: quiet.join(', ') })}</p>}
    </div>
  )
}
