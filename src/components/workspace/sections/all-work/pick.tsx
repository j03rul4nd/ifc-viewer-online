// The small pieces of a row, the same in the list, the board, the calendar and
// the sheet: what it is, how it is, whose and for when.

import { inCompany } from '../../../../lib/workspace/share/number'
import { CalendarDays, MessageCircle, UserPlus, Repeat2 } from 'lucide-react'
import { everyText } from './Every'
import { useMemo, useState, type ReactNode } from 'react'
import Cover from '../../../covers/Cover'
import type { CoverOf } from '../../../../lib/covers/recipes'
import { whoUsually, type Like } from '../../../../lib/workspace/suggest/history'
import { counted } from '../../../../lib/workspace/suggest/memory'
import type { Project } from '../../../../lib/workspace/projects/model'
import { addDays, alike, deliveryIn, isLate, issueIn, ME, whoKnows, type Col, type Entry, type Kind } from '../../../../lib/workspace/work/work-all'
import { dueText as dayText } from '../../dates'
import { wsLocale } from '../../i18n'
import { MenuItem, Pop } from '../../Pop'
import { loadPerson, savePerson } from '../../../../lib/workspace/projects/gate'
import { inputClass, Primary, Quiet } from '../../ui'
import { Avatars, PeopleList } from '../../work/People'
import Sign from '../../signs/Sign'
import { useMay } from '../../together/may'
import { ofWork } from '../../signs/signs'
import { StateIcon } from '../../work/parts'
import type { All } from './data'
import { useFinish } from './finish'
import { useR } from '../round/strings'
import { asideText } from '../round/words'
import { useA, type At } from './strings'
import { laneOf, toLane } from '../../../../lib/workspace/theirs/steps'
import { laneText, useLanes } from '../../theirs/use'

export const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]'
export const small = `min-w-[var(--tap,40px)] h-[var(--tap,40px)] sm:min-w-[34px] sm:h-[34px] inline-flex items-center justify-center rounded-[8px] text-[var(--text-dim)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] ${ring}`
export const field = `w-full min-h-[var(--tap,40px)] sm:min-h-[34px] px-2.5 inline-flex items-center gap-2 rounded-[8px] border border-[var(--border-control)] text-[13px] text-left hover:bg-[var(--surface-2)] ${ring}`

export const kindText = (a: At, k: Kind, as?: Entry['as']): string => (as === 'note' ? a('Note') : as === 'review' ? a('A review') : as === 'stage' ? a('Stage') : k === 'problem' ? a('Problem') : k === 'task' ? a('Task') : k === 'question' ? a('Question') : a('Delivery'))
export function KindIcon({ kind, as, size = 14, chosen }: { kind: Kind; as?: Entry['as']; size?: number; /** signs/Sign */ chosen?: boolean }) { return <Sign of={ofWork(kind, as)} chosen={chosen} size={size > 18 ? 20 : 16} className="text-[var(--text-faint)]" /> }
export const colText = (a: At, c: Col): string => (c === 'todo' ? a('To do') : c === 'doing' ? a('Doing') : c === 'review' ? a('To review') : a('Done'))
const STATE = { todo: 'open', doing: 'doing', review: 'review', done: 'done' } as const
export const ColIcon = ({ col, size, whose }: { col: Col; size?: number; /** signs/Sign */ whose?: string }): ReactNode => <StateIcon item={{ state: STATE[col], kind: 'task' }} size={size} whose={whose} />

/** A delivery is not accepted from a menu: whoever answers opens it. */
export const movable = (e: Entry): boolean => !deliveryIn(e)

export function StatePick({ e, all, onOpen, wide }: { e: Entry; all: All; onOpen: () => void; wide?: boolean }) {
  const a = useA(), { change: may } = useMay(e.projectId), lanes = useLanes(e.projectId), at = laneOf(e, lanes), said = laneText(a, at), label = `${a('Status')}: ${said}`
  // Nobody finishes a note.
  if (e.as === 'note') return wide ? null : <button type="button" onClick={onOpen} aria-label={kindText(a, e.kind, e.as)} title={kindText(a, e.kind, e.as)} className={`${small} shrink-0`}><KindIcon kind={e.kind} as={e.as} /></button>
  if (!may && !wide) return <span role="img" aria-label={label} title={said} data-only-seen className="min-w-[var(--tap,40px)] h-[var(--tap,40px)] sm:min-w-[34px] sm:h-[34px] shrink-0 inline-flex items-center justify-center opacity-60"><ColIcon col={e.col} /></span>
  if (!movable(e) || !may) return <button type="button" onClick={onOpen} aria-label={label} title={said} className={wide ? field : `${small} shrink-0`}><ColIcon col={e.col} />{wide && said}</button>
  return (
    <Pop label={a('Status')} width={200} button={({ toggle, ref, open }) => <button ref={ref} type="button" onClick={toggle} aria-expanded={open} aria-label={label} title={said} className={wide ? field : `${small} shrink-0`}><ColIcon col={e.col} />{wide && <span className="truncate">{said}</span>}</button>}>
      {(close) => <div className="py-1">{lanes.map((l) => <MenuItem key={l.id} icon={<ColIcon col={l.col} />} checked={l.id === at.id} onClick={() => { close(); const c = toLane(e, l, lanes); if (c) void all.act([[e, c]], a('“{{name}}” is now in {{where}}.', { name: e.title, where: laneText(a, l) })) }}>{laneText(a, l)}</MenuItem>)}</div>}
    </Pop>
  )
}

/** Finishing is one tap, and opening again is another. The other states are in its sheet and on the board. */
export function Finish({ e, all, onOpen, done: is = e.col === 'done', size = 18 }: { e: Entry; all: All; onOpen: () => void; done?: boolean; size?: number }) {
  const a = useA(), { change: may } = useMay(e.projectId), { done, col, press } = useFinish(e, all, is)
  if (!movable(e) || !may || e.as === 'note') return <StatePick e={e} all={all} onOpen={onOpen} />
  const label = done ? a('Open “{{name}}” again', { name: e.title }) : a('Finish “{{name}}”', { name: e.title })
  return (
    <button type="button" data-finish onClick={press} aria-label={label} title={`${colText(a, col)}. ${done ? a('Open again') : a('Finish')}`} className={`${small} shrink-0 group/f relative`}>
      <span className={done ? '' : 'group-hover/f:opacity-0 [[data-still]_&]:!opacity-100'}><ColIcon col={col} size={size} whose={e.key} /></span>{!done && <span aria-hidden className="absolute inset-0 grid place-items-center opacity-0 group-hover/f:opacity-100 [[data-still]_&]:!opacity-0"><Sign state="done" size={size > 18 ? 20 : 16} className="text-[var(--text-faint)]" /></span>}
    </button>
  )
}

/** What it is, to say who usually has these. */
export type About = Like & { rule?: string }
/** Whose it is. It says why somebody is first, or how much each one has. */
export function WhoPick({ value, onChange, all, about, single, hand, wide, label, empty, exclude }: { value: readonly string[]; onChange: (ids: string[]) => void; all: All; about?: About; single?: boolean; /** work/People: a name is who has it from now on. */ hand?: boolean; wide?: boolean; label: string; empty?: string; exclude?: string[] }) {
  const a = useA(), [mine, setMine] = useState(false)
  const names = value.map(all.name).join(', ')
  return (
    <Pop label={label} width={300} align={wide ? 'start' : 'end'} button={({ toggle, ref, open }) => (
      <button ref={ref} type="button" onClick={toggle} aria-expanded={open} aria-label={`${label}: ${names || empty || a('Nobody')}`} title={names || empty} className={wide ? field : `${small} shrink-0 px-1`}>
        {value.length ? <Avatars ids={[...value]} size={wide ? 22 : 24} max={3} /> : <UserPlus aria-hidden size={16} className="text-[var(--text-dim)]" />}
        {wide && <span className="flex-1 min-w-0 truncate">{names || empty || a('Nobody yet')}</span>}
      </button>)}>
      {(close) => (mine ? <WhoAmI onName={(name) => { setMine(false); close(); onChange([name]) }} onLeave={() => { setMine(false); close() }} />
        : <Persons value={value} all={all} about={about} exclude={exclude} hand={hand && !single} onDone={close} onChange={(ids) => { if (!single) { onChange(ids); return } const one = ids.filter((x) => !value.includes(x)).slice(-1); if (one[0] === ME && !(all.now.current ?? all).me) { setMine(true); return } close(); onChange(one) }} />)}
    </Pop>
  )
}

/** A problem keeps the name of whoever has it, as a text that others read: "Me" with no name would leave it with nobody. */
function WhoAmI({ onName, onLeave }: { onName: (name: string) => void; onLeave: () => void }) {
  const a = useA(), [name, setName] = useState(''), keep = (): void => { savePerson(name); const said = loadPerson(); if (said) onName(said) }
  return (
    <div data-testid="who-am-i" className="p-3">
      <label className="block text-[13px]">{a('Your name')}<input autoFocus autoComplete="name" maxLength={120} value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); e.stopPropagation(); if (name.trim()) keep() } }} className={`${inputClass} mt-1`} /></label>
      <div className="mt-3 flex justify-end gap-2"><Quiet onClick={onLeave}>{a('Cancel')}</Quiet><Primary disabled={!name.trim()} onClick={keep}>{a('Save')}</Primary></div>
    </div>
  )
}

function Persons({ value, all, about, exclude, hand, onDone, onChange }: { hand?: boolean; onDone: () => void;  value: readonly string[]; all: All; about?: About; exclude?: string[]; onChange: (ids: string[]) => void }) {
  // The row may be of before the last change of another one: the counts are of now.
  const a = useA(), { entries, people, open } = all.now.current ?? all, known = useMemo(() => new Map(whoKnows(entries, about ?? {}).map((k) => [k.who, k.n])), [entries, about?.rule, about?.labels?.join()]) // eslint-disable-line react-hooks/exhaustive-deps
  const usual = useMemo(() => new Map(about ? whoUsually(counted(entries), about, all.today, 3).map((h) => [h.value, h]) : []), [entries, about?.projectId, about?.kind, about?.title, about?.labels?.join()]) // eslint-disable-line react-hooks/exhaustive-deps
  const why = (id: string): string => (known.has(id) ? a('Has finished {{n}} like this', { n: known.get(id)! }) : usual.has(id) ? a('Usual here: {{n}} of the last {{of}} like this', { n: usual.get(id)!.n, of: usual.get(id)!.of }) : '')
  return <PeopleList value={[...value]} items={[]} people={people} me={ME} exclude={exclude} hand={hand} note={(id) => ({ open: open.get(id) ?? 0, ...(why(id) ? { why: why(id) } : {}) })} onDone={onDone} onChange={onChange} />
}

/** The next days by name, and the rest in the calendar of the system. */
export function DayPick({ value, onChange, all, label, wide, late, empty, from }: { value: string; onChange: (d: string) => void; all: All; label: string; wide?: boolean; late?: boolean; empty?: string; /** Not before this day. */ from?: string }) {
  const a = useA()
  return (
    <Pop label={label} width={220} align={wide ? 'start' : 'end'} button={({ toggle, ref, open }) => (
      <button ref={ref} type="button" onClick={toggle} aria-expanded={open} aria-label={`${label}: ${value ? dayText(value) : empty ?? a('No day')}`} className={wide ? field : `${small} shrink-0 px-2 text-[13px] tabular-nums whitespace-nowrap ${late ? '!text-[var(--danger)] font-medium' : ''}`}>
        {(!value || wide) && <CalendarDays aria-hidden size={15} className="shrink-0" />}{value ? <span className={late ? 'text-[var(--danger)]' : ''}>{dayText(value)}</span> : wide ? <span>{empty ?? a('No day')}</span> : null}
      </button>)}>
      {(close) => <Days value={value} from={from} today={all.today} onChange={onChange} close={close} />}
    </Pop>
  )
}
/** Worked out only when the box is open: a long list has hundreds of closed ones. */
function Days({ value, from, today, onChange, close }: { value: string; from?: string; today: string; onChange: (d: string) => void; close: () => void }) {
  const a = useA(), days = useMemo(() => { const w = new Intl.DateTimeFormat(wsLocale(), { weekday: 'long', timeZone: 'UTC' }); return Array.from({ length: 7 }, (_, k) => { const d = addDays(today, k); return { d, text: k < 2 ? dayText(d) : w.format(new Date(`${d}T00:00:00Z`)) } }) }, [today])
  const up = (s: string): string => s.charAt(0).toLocaleUpperCase(wsLocale()) + s.slice(1)
  return (
        <div className="py-1">
          {days.filter(({ d }) => !from || d >= from).map(({ d, text }) => <MenuItem key={d} checked={d === value} onClick={() => { close(); onChange(d) }}>{up(text)}</MenuItem>)}
          <label className="block px-3 pt-2 pb-2 text-[12px] text-[var(--text-dim)]">{a('Another day')}<input type="date" min={from} value={value} onChange={(e) => { if (e.target.value) onChange(e.target.value) }} className={`${inputClass} mt-1`} /></label>
          {value && <MenuItem onClick={() => { close(); onChange('') }}>{a('No day')}</MenuItem>}
        </div>
  )
}

/** Its picture, only when there is something to show. */
export function pictureOf(e: Entry, projects: readonly Project[]): CoverOf | null {
  const d = deliveryIn(e); if (d) return { kind: 'version', project: d.project, delivery: d.delivery }
  const i = issueIn(e), project = i && projects.find((p) => p.id === i.projectId)
  return i && project && (i.elements.length || i.viewpoints.length) ? { kind: 'issue', project, issue: i } : null
}
export function Thumb({ e, all }: { e: Entry; all: All }) { const of = pictureOf(e, all.projects); return of ? <span className="hidden sm:block shrink-0"><Cover of={of} size="sm" otherwise={null} /></span> : null }

export function Meta({ e, all, project, day }: { e: Entry; all: All; /** Said when there are several. */ project?: boolean; day?: boolean }) {
  const a = useA(), r = useR(), late = isLate(e, all.today)
  return (
    <span className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[12px] leading-[16px] text-[var(--text-dim)]">
      {/* The circle of a task is already at the beginning of its line. */}
      <span className="inline-flex items-center gap-1">{(e.kind !== 'task' || e.as === 'stage') && <KindIcon kind={e.kind} as={e.as} />}{kindText(a, e.kind, e.as)}{e.n && !inCompany(e.projectId) ? <span className="tabular-nums"> {e.n}</span> : null}</span>
      {project && e.project && <span className="truncate max-w-[180px]">{e.project}</span>}
      {e.aside && <span data-testid="aside" className="[overflow-wrap:anywhere]">{asideText(r, all.projects.find((p) => p.id === e.projectId)!, e.aside)}</span>}
      {e.high && e.col !== 'done' && <span className="font-medium text-[var(--danger)]">{a('Urgent')}</span>}
      {day && e.due && e.col !== 'done' && <span className={`tabular-nums ${late ? 'text-[var(--danger)] font-medium' : ''}`}>{dayText(e.due)}</span>}
      {e.every && <span className="inline-flex items-center gap-1" title={a('It comes back')}><Repeat2 aria-hidden size={12} />{everyText(a, e.every)}</span>}
      {e.labels.slice(0, 2).map((l) => <span key={l} data-label className="truncate max-w-[140px] rounded-full border border-[var(--border)] px-2 text-[12px] leading-[18px]">{l}</span>)}{e.labels.length > 2 && <span className="tabular-nums" title={e.labels.slice(2).join(', ')}>+{e.labels.length - 2}</span>}
      {e.talk > 0 && <span>{a('Conversations: {{n}}', { n: e.talk })}</span>}
    </span>
  )
}

/** What a card says under its title: one line, and only what asks for something. */
export function Brief({ e, all, project, faces }: { e: Entry; all: All; project?: boolean; faces?: boolean }) {
  const a = useA(), late = isLate(e, all.today), day = e.col === 'done' ? dayText(e.ended) : e.due ? dayText(e.due) : '', rest = [project && e.project, ...e.labels.slice(0, 2), e.labels.length > 2 && `+${e.labels.length - 2}`].filter(Boolean).join(' · ')
  if (!day && !rest && !e.high && !e.talk && e.kind === 'task' && !e.as && !(faces && e.who.length)) return null
  return (
    <span className="mt-1 min-h-[24px] flex items-center gap-1.5 min-w-0 text-[12px] text-[var(--text-dim)]">
      {(e.kind !== 'task' || e.as) && <span title={kindText(a, e.kind, e.as)}><KindIcon kind={e.kind} as={e.as} size={13} /><span className="sr-only">{kindText(a, e.kind, e.as)}</span></span>}
      {e.high && e.col !== 'done' && <span className="shrink-0 font-medium text-[var(--danger)]">{a('Urgent')}</span>}
      {day && <span className={`shrink-0 tabular-nums ${late ? 'text-[var(--danger)] font-medium' : ''}`}>{day}</span>}
      {rest && <span className="min-w-0 truncate" title={rest}>{rest}</span>}
      {e.talk > 0 && <span className="shrink-0 inline-flex items-center gap-0.5 tabular-nums" title={a('Conversations: {{n}}', { n: e.talk })}><MessageCircle aria-hidden size={12} />{e.talk}</span>}
      {faces && e.who.length > 0 && <span className="ml-auto shrink-0"><Avatars ids={e.who} max={3} size={22} /></span>}
    </span>
  )
}

/** A row is drawn again only when something of what it shows has changed, and not each time another one does. */
export const still = <P extends { e: Entry; all: All }>(p: P, q: P): boolean => alike(p.e, q.e) && p.all.projects === q.all.projects && p.all.today === q.all.today && p.all.name === q.all.name && p.all.act === q.all.act && (Object.keys(q) as Array<keyof P>).every((k) => k === 'e' || k === 'all' || p[k] === q[k])
