// How the people and the projects are doing: the same list, counted another way
// (lib/workspace/work/pace). By name: there is no mark and no order of best, and
// each number opens the work it counts.

import { useMemo, useState, type ReactNode } from 'react'
import { CheckCircle2, CircleAlert, CircleHelp, Clock3 } from 'lucide-react'
import { NO_PROJECT, roomRow, say } from '../../../../lib/workspace/work/extra'
import { AHEAD, MIN_ENDED, MIN_WEEKS, projectsNow, type Health, type PersonNow, type ProjectNow } from '../../../../lib/workspace/work/pace'
import { isOpen, issueIn, ME, type Entry, type Filter } from '../../../../lib/workspace/work/work-all'
import { personKey } from '../../../../lib/workspace/round-send/person'
import { untellRows } from '../../../../lib/evidence/rows'
import { Avatar } from '../../work/People'
import { dueText as dayText, shortDay } from '../../dates'
import { fmtInt, Quiet } from '../../ui'
import { wsLocale } from '../../i18n'
import { useChecks } from '../issues/shared'
import { many } from '../round/strings'
import Load from '../../kit/seen/Load'
import { daysOf, type DayLoad } from '../../../../lib/workspace/work/days'
import What from '../../what/What'
import type { All } from './data'
import { ColIcon, colText, DayPick, KindIcon, ring } from './pick'
import { useA, type At } from './strings'

type Open = (key: string) => void
type ToList = (f: Partial<Filter>) => void
interface Part { id: string; label: string; list: readonly Entry[]; bad?: boolean; /** The same in the list, when it can show exactly that. */ filter?: Partial<Filter> }

/** Numbers that open what they count, one at a time. */
function Parts({ parts, days = [], today = '', name, onOpen, toList }: { /** Of one person: what is for each day, that opens in the same place. */ days?: readonly DayLoad[]; today?: string; parts: readonly Part[]; name: string; onOpen: Open; toList: ToList }) {
  const a = useA(), [id, setId] = useState(''), [n, setN] = useState(8), on = parts.find((p) => p.id === id && p.list.length) ?? days.filter((d) => d.day === id && d.list.length).map((d): Part => ({ id: d.day, label: '', list: d.list }))[0]
  return <>
    <p role="group" aria-label={name} className="flex flex-wrap gap-x-4">{parts.map((p) => (
      <button key={p.id} type="button" disabled={!p.list.length} aria-expanded={p.list.length ? id === p.id : undefined} onClick={() => { setN(8); setId(id === p.id ? '' : p.id) }}
        className={`min-h-[var(--tap,36px)] sm:min-h-[28px] text-[13px] rounded-[6px] ${ring} ${p.list.length ? 'underline-offset-4 hover:underline' : 'cursor-default'} ${on?.id === p.id ? 'underline font-medium' : ''} ${p.bad && p.list.length ? 'text-[var(--danger)]' : 'text-[var(--text-dim)]'}`}>{p.label} <span className="tabular-nums font-medium">{fmtInt(p.list.length)}</span></button>))}</p>
    <Load name={name} days={days} today={today} chosen={id} onPick={(d) => { setN(8); setId(id === d ? '' : d) }} className="mt-1 mb-1.5 max-sm:-ml-9 max-sm:!w-[calc(100vw-32px)]" />
    {on && <div className="mt-1 mb-2">
      <ul className="k-rows [--from:26px]">{on.list.slice(0, n).map((e) => (
        <li key={e.key}><button type="button" onClick={() => onOpen(e.key)} className={`w-full min-h-[var(--tap,40px)] sm:min-h-[34px] px-1 flex items-center gap-2 text-left text-[13px] rounded-[6px] hover:bg-[var(--surface-2)] ${ring}`}><ColIcon col={e.col} size={14} /><span className="sr-only">{colText(a, e.col)}</span><span className="flex-1 min-w-0 truncate">{e.title}</span><KindIcon kind={e.kind} as={e.as} /><span className="shrink-0 text-[12px] tabular-nums text-[var(--text-dim)]">{e.col === 'done' ? dayText(e.ended) : e.due ? dayText(e.due) : ''}</span></button></li>))}</ul>
      <p className="mt-1 flex flex-wrap gap-2">{on.list.length > n && <Quiet onClick={() => setN(n + 40)}>{a('Show more ({{n}})', { n: fmtInt(on.list.length - n) })}</Quiet>}{on.filter && <Quiet onClick={() => toList(on.filter!)}>{a('See them in the list')}</Quiet>}</p>
    </div>}
  </>
}

/** The page Team is made of these (../round/TeamPage). `children`: what there is to tell them. */
export function PersonRow({ p, all, onOpen, toList, children, action, ask }: { /** What is done with this person, at the end of the line. */ action?: ReactNode; /** To write how many hours they have, when it was never said. */ ask?: boolean; p: PersonNow; all: All; onOpen: Open; toList: ToList; children?: ReactNode }) {
  const a = useA(), name = all.name(p.who), said = all.extras.room.get(personKey(p.who === ME ? all.me : p.who)), other = said?.by && personKey(said.by) !== personKey(said.who) ? said.by : ''
  const set = async (hours: number): Promise<void> => {
    const who = p.who === ME ? all.me : p.who; if (!who || hours === (p.room ?? 0)) return
    // In each project they work in, so that whoever shares it sees the same.
    const ids = [...new Set([...p.open, ...p.aside, ...p.ended].map((e) => e.projectId || NO_PROJECT))], done = await Promise.all((ids.length ? ids : [NO_PROJECT]).map(async (id) => [id, await say(id, all.me, [{ id: roomRow(who), kind: 'room', set: { who, hours } }])] as const))
    if (done.some(([, x]) => x === null)) all.say(a('It was not saved: this browser has no room left.'), null, true)
    else all.say(hours ? a('{{who}}: {{n}} hours a week.', { who: name, n: fmtInt(hours) }) : a('{{who}} has no hours said now.', { who: name }), async () => (await Promise.all(done.map(([id, x]) => (x ? untellRows(id, x) : true)))).every(Boolean))
  }
  const total = (p.room ?? 0) * AHEAD, part = total ? Math.min(1, p.planned / total) : 0
  // With nothing to say of their hours there is no empty column: a person is one line.
  const speaks = ask || p.room !== null || p.over.length > 0 || (p.unsaid > 0 && p.unsaid < p.open.length + p.aside.length && p.planned > 0)
  return (
    <li className={`relative py-2.5 grid items-start gap-x-3 md:gap-x-6 ${speaks ? 'grid-cols-[minmax(0,1fr)_auto] md:grid-cols-[minmax(0,1fr)_minmax(0,320px)_auto]' : 'grid-cols-[minmax(0,1fr)_auto]'}`}>
      <div className="min-w-0 sm:min-h-[34px] pl-9 sm:flex sm:flex-wrap sm:items-center sm:gap-x-4 [&>*]:w-full [&>:nth-child(-n+2)]:w-auto">
        <p className="relative sm:!w-[200px] text-[15px] font-medium [overflow-wrap:anywhere]"><span className="absolute -left-9 top-1/2 -translate-y-1/2 grid"><Avatar id={p.who} size={26} /></span>{name}</p>
        <div className="has-[ul]:!w-full has-[[data-testid=load]]:!w-full"><Parts days={daysOf(p.open, all.today)} today={all.today} name={name} onOpen={onOpen} toList={toList} parts={[
          { id: 'open', label: a('Open'), list: p.open, filter: { who: p.who } }, ...(p.late.length ? [{ id: 'late', label: a('Late'), list: p.late, filter: { who: p.who, late: true } }] : []), ...(p.ended.length ? [{ id: 'ended', label: a('Finished in four weeks'), list: p.ended }] : []), ...(p.aside.length ? [{ id: 'aside', label: a('Of options that do not count'), list: p.aside }] : [])]} /></div>
        {children && <div>{children}</div>}
      </div>
      {action && <div className="md:order-3">{action}</div>}
      {speaks && <div className="max-md:col-span-2 max-md:pl-9 max-md:mt-2 md:pt-1.5 text-[13px]">
        {(ask || p.room !== null) && <label className="flex items-center gap-2 text-[var(--text-dim)]"><input key={p.room ?? 0} type="number" min={0} max={80} step={1} inputMode="numeric" defaultValue={p.room || ''} placeholder="—" aria-label={a('Hours a week of {{who}}', { who: name })} disabled={!all.me} onBlur={(e) => void set(Math.min(80, Math.max(0, Number(e.target.value) || 0)))} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }} className={`w-[64px] h-[var(--tap,36px)] sm:h-[28px] px-2 rounded-[6px] border border-[var(--border-control)] bg-transparent text-right tabular-nums text-[var(--text)] ${ring}`} />{a('hours a week for these tasks')}{other && ` · ${a('said by {{who}}', { who: other })}`}</label>}
        {p.room !== null && p.open.length > 0 && p.unsaid === p.open.length + p.aside.length ? <p className="mt-1.5">{a('How much of it is taken is not known: nobody said how long this work takes.')}</p> : p.room !== null && <>
          <div aria-hidden className="mt-2 h-[6px] rounded-full bg-[var(--surface-2)] overflow-hidden"><div className="h-full rounded-full" style={{ width: `${part * 100}%`, background: p.free! < 0 || p.tight ? 'var(--danger)' : 'var(--accent)' }} /></div>
          {p.tight && <p className="mt-1.5 text-[var(--danger)]">{p.tight.from ? a('From {{from}} to {{day}} there are {{need}} h of work and {{have}} h to do it, because before that it waits for something else: it does not all fit.', { from: shortDay(p.tight.from), day: shortDay(p.tight.day), need: fmtInt(p.tight.need), have: fmtInt(p.tight.have) }) : a('By {{day}} there are {{need}} h of work and {{have}} h to do it: it does not all fit.', { day: shortDay(p.tight.day), need: fmtInt(p.tight.need), have: fmtInt(p.tight.have) })}</p>}
          <p className="mt-1.5">{a('In four weeks: {{n}} of {{of}} hours taken', { n: fmtInt(p.planned), of: fmtInt(total) })} · <span className={p.free! < 0 ? 'text-[var(--danger)]' : ''}>{p.free! < 0 ? a('{{n}} hours do not fit', { n: fmtInt(-p.free!) }) : p.unsaid || p.over.length ? a('{{n}} hours free at most', { n: fmtInt(p.free!) }) : a('{{n}} hours free', { n: fmtInt(p.free!) })}</span></p></>}
        {p.unsaid > 0 && p.unsaid < p.open.length + p.aside.length && (p.room !== null || p.planned > 0) && <p className="mt-0.5 text-[12px] text-[var(--text-dim)]">{a('Not counted, because nobody said how long they take: {{n}}', { n: fmtInt(p.unsaid) })}</p>}
        {p.over.length > 0 && <p className="mt-0.5 text-[12px] text-[var(--text-dim)]">{a('Took all its hours and is not finished: {{names}}. How much is left is not known.', { names: p.over.slice(0, 2).map((e) => a('“{{name}}”', { name: e.title })).join(' · ') + (p.over.length > 2 ? ` +${p.over.length - 2}` : '') })}</p>}
      </div>}
    </li>
  )
}

const HEALTH: Record<Health, { icon: typeof Clock3; color: string }> = { 'on-time': { icon: CheckCircle2, color: 'var(--ok)' }, done: { icon: CheckCircle2, color: 'var(--ok)' }, risk: { icon: CircleAlert, color: 'var(--warn)' }, late: { icon: Clock3, color: 'var(--danger)' }, unknown: { icon: CircleHelp, color: 'var(--text-dim)' } }
const healthText = (a: At, h: Health): string => (h === 'on-time' ? a('On time') : h === 'done' ? a('Nothing left') : h === 'risk' ? a('At risk') : h === 'late' ? a('Late') : a('Not known yet'))
export function whyText(a: At, p: Pick<ProjectNow, 'why' | 'health'>): string {
  const w = p.why
  if (p.health === 'done') return a('Everything written down is finished.')
  switch (w.what) {
    case 'past-goal': return a('It had to end on {{day}} and there is still work open.', { day: dayText(w.day) })
    case 'after-goal': return a('At this pace it ends after its day, {{day}}.', { day: dayText(w.goal) })
    case 'may-pass': return a('At this pace it may pass its day, {{day}}.', { day: dayText(w.goal) })
    case 'late-things': return a('Things that are late: {{n}}.', { n: fmtInt(w.n) })
    case 'things-after': return a('Things with a day after the end, {{day}}: {{n}}.', { day: dayText(w.goal), n: fmtInt(w.n) })
    case 'no-goal': return a('Nobody has said when it has to end.')
    default: return a('Nothing is late and everything fits before its day.')
  }
}
export function likelyText(a: At, p: Pick<ProjectNow, 'likely' | 'open'>): string {
  if (!p.open.length) return ''
  if (p.likely === 'growing') return a('More comes in than is finished: at this pace there is no end to say.')
  if (p.likely === 'not-known') return a('When it will end is not known yet: it takes {{weeks}} weeks of work and {{n}} things finished to say it.', { weeks: MIN_WEEKS, n: MIN_ENDED })
  return p.likely.from === p.likely.to ? a('At this pace it ends around: {{from}}.', { from: dayText(p.likely.from) }) : a('At this pace it ends between {{from}} and {{to}}.', { from: dayText(p.likely.from), to: dayText(p.likely.to) })
}

/** How each project goes, and what there is to say of one: it opens from its band in the timeline (./Time). */
export function useProjectsNow(all: All, onOpen: Open, toList: ToList): { list: ProjectNow[]; more: (p: ProjectNow) => ReactNode } {
  // What was called done and the last version still has is not finished, whatever its box says.
  const done = useMemo(() => all.entries.filter((e) => !isOpen(e) && issueIn(e)), [all.entries]), checks = useChecks(useMemo(() => done.flatMap((e) => issueIn(e) ?? []), [done]), all.projects), still = useMemo(() => done.filter((e) => checks.get(issueIn(e)!.guid)?.state === 'still'), [done, checks])
  // Found in a model, called done, and no version came after to say so: finished for now, and not confirmed.
  const hoped = useMemo(() => done.filter((e) => { const i = issueIn(e)!; return (i.origin || i.clash) && !checks.has(i.guid) }), [done, checks])
  const a = useA(), list = useMemo(() => projectsNow(all.entries, all.projects, all.extras, all.today), [all.entries, all.projects, all.extras, all.today])
  const more = (p: ProjectNow): ReactNode => {
    const back = still.filter((e) => e.projectId === p.id), good = p.health === 'done' || p.health === 'on-time', wait = p.health === 'done' && !back.length ? hoped.filter((e) => e.projectId === p.id).length : 0, h = HEALTH[back.length && good ? 'risk' : wait ? 'unknown' : p.health], came = p.weeks.reduce((n, w) => n + w.came, 0), ended = p.weeks.reduce((n, w) => n + w.ended, 0), likely = likelyText(a, p), of = all.projects.find((x) => x.id === p.id)
    return (
      <div data-testid="work-project">
        <div className="min-w-0">
          <h2 className="text-[15px] font-medium [overflow-wrap:anywhere]"><What of={of ? { kind: 'project', project: of } : null}>{p.name}</What></h2>
          <p className="mt-1 text-[13px]"><h.icon aria-hidden size={15} className="inline align-[-2px] mr-1.5" style={{ color: h.color }} /><span className="font-medium" style={{ color: h.color }}>{back.length && good ? many(a('{{n}} marked as done is still in the last version/{{n}} marked as done are still in the last version'), back.length, wsLocale()) : wait ? a('Not confirmed yet') : healthText(a, p.health)}</span>{!(back.length && good) && <> · {wait ? many(a('{{n}} is marked as done, and no later version has come to confirm it./{{n}} are marked as done, and no later version has come to confirm them.'), wait, wsLocale()) : whyText(a, p)}</>}</p>
          {back.length > 0 && !good && <p className="mt-0.5 text-[13px] text-[var(--warn)]">{many(a('{{n}} marked as done is still in the last version/{{n}} marked as done are still in the last version'), back.length, wsLocale())}</p>}
          {likely && <p className="mt-0.5 text-[13px]">{likely}</p>}
          {(came > 0 || ended > 0) && <p className="mt-0.5 text-[12px] text-[var(--text-dim)]">{a('Last eight weeks. New: {{came}}. Finished: {{ended}}.', { came: fmtInt(came), ended: fmtInt(ended) })}</p>}
          <div className="mt-1"><Parts name={p.name} onOpen={onOpen} toList={toList} parts={[{ id: 'open', label: a('Open'), list: p.open, filter: { project: p.id } }, ...(p.late.length ? [{ id: 'late', label: a('Late'), list: p.late, bad: true, filter: { project: p.id, late: true } }] : []), ...(back.length ? [{ id: 'back', label: a('Still there'), list: back, bad: true, filter: { project: p.id, state: 'done' as const } }] : []), { id: 'ended', label: a('Finished'), list: p.ended, filter: { project: p.id, state: 'done' } }]} /></div>
        </div>
        <div className="mt-3 max-w-[220px]"><p className="mb-1 text-[12px] text-[var(--text-dim)]">{a('It has to end on')}</p><DayPick wide value={p.goal} all={all} label={a('Day {{name}} has to end', { name: p.name })} empty={a('Say a day')} onChange={(day) => { void say(p.id, all.me, [{ id: 'goal', kind: 'goal', set: { day } }]).then((x) => (x === null ? all.say(a('It was not saved: this browser has no room left.'), null, true) : all.say(day ? a('{{name}} has to end on {{day}}.', { name: p.name, day: dayText(day) }) : a('{{name}} has no last day now.', { name: p.name }), () => untellRows(p.id, x)))) }} /></div>
      </div>)
  }
  return { list, more }
}

/** One look, by its shape and its word, and not only by its colour. */
export function HealthMark({ p }: { p: Pick<ProjectNow, 'health'> }) { const a = useA(), h = HEALTH[p.health]; return p.health === 'unknown' ? null : <span className="shrink-0" title={healthText(a, p.health)}><h.icon aria-hidden size={14} style={{ color: h.color }} /><span className="sr-only">{healthText(a, p.health)}</span></span> }
