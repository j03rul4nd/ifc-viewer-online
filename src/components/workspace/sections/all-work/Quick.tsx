// One line is one task: "Check the slab tomorrow Ana". What it understood is
// seen under it before it is kept, and what is taken off goes back to being text.

import { page } from '../../page'
import { EVERIES, type Every } from '../../../../lib/workspace/work/extra'
import { Suspense, useDeferredValue, useEffect, useImperativeHandle, useMemo, useRef, useState, forwardRef } from 'react'
import { CalendarDays, Clock, CornerDownLeft, Flag, FolderClosed, Plus, Repeat2, Tag, UserPlus, UserRound, X, type LucideIcon } from 'lucide-react'
import { usePaidLive } from '../../../../hooks/usePaidQuery'
import { draft, keepDraft } from '../../../../lib/workspace/keep/draft'
import { again, begun, dayUsually, gist, notExample, onlyProject, projectUsually, whoUsually, type Again } from '../../../../lib/workspace/suggest/history'
import { counted, leave, left } from '../../../../lib/workspace/suggest/memory'
import { isAbout, understand, type Part, type Understood } from '../../../../lib/workspace/suggest/understand'
import { ME, type Col, type Kind } from '../../../../lib/workspace/work/work-all'
import { dueText as dayText } from '../../dates'
import { hoursText } from '../../hours/data'
import { useH } from '../../hours/strings'
import { wsLocale } from '../../i18n'
import { MenuItem, Pop } from '../../Pop'
import { personOf } from '../../work/roster'
import type { All } from './data'
import { everyText } from './Every'
import { openHalf } from './half'
import { Hint, pill, Usually } from './Hint'
import { make } from './make'
import { KindIcon, kindText, ring } from './pick'
import { Asks, partDays } from './Read'
import { useA, type At } from './strings'
import { and } from '../../../../lib/workspace/round-send/strings'
import { useSharing } from '../../../../lib/workspace/share/live'
import { reachText } from '../../together/Here'
import { askShare } from '../../together/ShareAsk'
import { useG } from '../../together/strings'
import { LookOnly, useMay } from '../../together/may'
import { outText } from '../../together/OutLine'
import { mayChange, mayRaise } from '../../../../lib/workspace/live/together'
import { openWorkspace } from '../MyChecklist'
import { workPath } from './address'

/** What its place already says: the column, the day, the project one is in. */
export interface Seed { col?: Col; /** Their step, inside of it. */ step?: string; day?: string; projectId?: string; who?: string; kind?: Kind; label?: string }
export interface QuickHandle { focus: () => void }
export interface Own { label: string; hint: string; make: typeof make; /** How the days of the line are read there. */ read?: (f: (now?: Date) => Understood) => Understood }

function Chip({ icon: I, text, onOff }: { icon: LucideIcon; text: string; onOff: () => void }) {
  const a = useA()
  return <span className={`${pill} pl-2.5 pr-0.5 bg-[color-mix(in_srgb,var(--accent)_14%,transparent)] max-w-full`}><I aria-hidden size={13} className="shrink-0 text-[var(--accent-text)]" /><span className="truncate">{text}</span><button type="button" onClick={onOff} aria-label={a('Take off “{{name}}”', { name: text })} title={a('Take off')} className={`shrink-0 grid place-items-center w-[var(--tap,32px)] h-[var(--tap,32px)] sm:w-[22px] sm:h-[22px] rounded-full text-[var(--text-dim)] hover:text-[var(--text)] ${ring}`}><X aria-hidden size={13} /></button></span>
}
const Pasted = page(() => import('./Pasted'), true)
const NONE: All['projects'] = []
const NO_TURN = EVERIES.map((e) => `every:${e}`)

/** Somebody whose name was just written, before they have anything: the name is who they are, as in the picker (../../work/People). */
export const withNew = (people: All['people'], met: readonly string[]): All['people'] => [...people, ...met.filter((n) => !people.some((p) => p.id === n)).map((n) => personOf(n))]

/** The name at the end was who it is for, and not what to do. */
const bare = (title: string, name: string): string => { const at = title.toLocaleLowerCase().lastIndexOf(name.replace(/ /g, title.includes('@') ? '_' : ' ').toLocaleLowerCase()); if (isAbout(title.slice(0, Math.max(0, at)).trim().split(' ').pop() ?? '')) return title; return at < 0 ? title : `${title.slice(0, at).replace(/@$/, '')}${title.slice(at + name.length)}`.replace(/\s+/g, ' ').trim() || title }

interface Took { who?: string; day?: string; project?: string }
/** A line left half written in a meeting, with what was taken off it and what was pressed. */
interface Left { line: string; kind?: Kind; off?: string[]; took?: Took; met?: readonly string[]; picks?: string[] }
const leftIn = (key: string | undefined): Left => { const d = draft<Left | string>(key); return typeof d === 'string' ? { line: d } : d && typeof d.line === 'string' ? d : { line: '' } }

/** Opened, with the hand on its project. */
/** A sentence when another one follows it. */
const full = (s: string, more: boolean): string => (s && more ? `${s}.` : s)
const chooseFor = (key: string): void => { openWorkspace(workPath({ open: key, all: true })); setTimeout(() => document.querySelector<HTMLElement>('[data-testid=work-sheet] [data-its-project]')?.focus(), 500) }

const Quick = forwardRef<QuickHandle, { all: All; seed?: Seed; small?: boolean; /** In a meeting: of whoever has the turn, so what is due again is not told, and what is half written is kept apart, under this key. */ guest?: string; /** The key of what was just written. */ onMade?: (key: string) => void; onLeave?: () => void; /** To the window with everything. */ onMore?: () => void; onPlaced?: () => void; /** A place that has its own words and its own way to keep it, and where the kind is chosen beside the line. */ own?: Own }>(function Quick({ all, seed = {}, small, guest, onMade, onLeave, onMore, onPlaced, own }, ref) {
  const a = useA(), g = useG(), { mine, list: shared } = useSharing(), ours = useMemo(() => all.projects.filter((p) => !p.example && !p.archived && (mine[p.id] || shared?.some((x) => x.id === p.id))), [all.projects, mine, shared]), ht = useH(), field = useRef<HTMLInputElement>(null), box = useRef<HTMLDivElement>(null), live = usePaidLive()
  const at = small ? undefined : guest ?? 'line', [had] = useState(() => leftIn(at)), [line, setLine] = useState(had.line), [off, setOff] = useState<ReadonlySet<string>>(new Set(had.off)), [kind, setKind] = useState<Kind>(had.kind ?? (seed.kind && seed.kind !== 'delivery' ? seed.kind : 'task')), [chose, setChose] = useState(false), [bad, setBad] = useState(false), [pasted, setPasted] = useState<readonly string[] | null>(null), [turn, setTurn] = useState(0), busy = useRef(false)
  /** What was pressed of what is usual, and of what was asked. */
  const [took, setTook] = useState<Took>(had.took ?? {}), [met, setMet] = useState<readonly string[]>(had.met ?? []), [picks, setPicks] = useState<ReadonlySet<string>>(new Set(had.picks))
  useImperativeHandle(ref, () => ({ focus: () => field.current?.focus() }), [])
  useEffect(() => { if (small) field.current?.focus() }, [small])
  useEffect(() => { keepDraft(at, !line.trim() ? null : guest ? { line, kind, off: [...off], took, met, picks: [...picks] } satisfies Left : line) }, [at, guest, line, kind, off, took, met, picks])
  useEffect(() => { if (seed.kind && seed.kind !== 'delivery') setKind(seed.kind) }, [seed.kind])
  const locale = wsLocale(), people = useMemo(() => withNew(all.people, met), [all.people, met]), u = useMemo(() => { const read = (now?: Date): Understood => understand(line, { ...(now ? { now } : {}), people, projects: own ? NONE : all.projects, locale, off: kind === 'problem' ? new Set([...off, ...NO_TURN]) : off, picks }); return own?.read ? own.read(read) : read() }, [line, people, all.projects, !!own, own?.read, locale, off, picks, kind]) // eslint-disable-line react-hooks/exhaustive-deps -- only whether it has its own place
  const said = <K extends 'who' | 'day' | 'project' | 'hours' | 'every'>(k: K) => u.parts.find((p): p is Extract<typeof p, { kind: K }> => p.kind === k)
  const whoAll = u.parts.flatMap((p) => (p.kind === 'who' ? [p.who] : [])), who = whoAll.length ? whoAll : took.who ? [took.who] : seed.who && !off.has('place:who') && !u.newcomer && !u.asks.some((p) => p.kind === 'who') ? [seed.who] : [], every = said('every')
  const day = said('day')?.day ?? took.day ?? every?.day ?? (seed.day && !off.has('place:day') ? seed.day : every ? all.today : ''), projectId = said('project')?.project ?? took.project ?? (seed.projectId && !off.has('place:project') ? seed.projectId : off.has('place:project') ? '' : onlyProject(all.projects))
  const labels = [...new Set([...u.parts.flatMap((p) => (p.kind === 'label' ? [p.label] : [])), ...(seed.label && !off.has('place:label') ? [seed.label] : [])])], high = u.parts.some((p) => p.kind === 'high'), hours = said('hours'), dayPart = said('day'), start = dayPart?.start, title = u.title.trim(), writing = line.trim().length > 0
  const name = (id: string): string => all.projects.find((p) => p.id === id)?.name ?? ''
  // The counting follows the hand; it does not hold it.
  const slow = useDeferredValue(title), example = !!all.projects.find((p) => p.id === projectId)?.example, list = useMemo(() => counted(notExample(all.entries, all.projects, example ? projectId : '')), [all.entries, all.projects, example, projectId, turn]) // eslint-disable-line react-hooks/exhaustive-deps
  const like = { projectId, kind, title: slow, labels }, usual = useMemo(() => (slow.length < 3 ? null : { titles: begun(list, line), who: whoUsually(list, like, all.today), day: dayUsually(list, like, all.today), project: projectUsually(list, slow, all.today) }), [list, slow, projectId, kind, labels.join(), all.today]) // eslint-disable-line react-hooks/exhaustive-deps
  const turns = useMemo(() => (small || guest || writing ? [] : again(list, all.today).filter((x) => !left(x, all.today))), [list, all.today, small, guest, writing])
  // What was a yes stops being one; what was read is words again.
  const take = (id: string): void => { if (picks.has(id)) setPicks(new Set([...picks].filter((x) => x !== id))); else setOff(new Set([...off, id])); field.current?.focus() }
  const pick = (id: string): void => { setPicks(new Set([...picks, id])); field.current?.focus() }
  // Nothing accepted for a line goes to the next one.
  const forget = (): void => { setOff(new Set()); setTook({}); setPicks(new Set()); setMet([]) }, clear = (): void => { setLine(''); forget() }
  /** What is usual is not offered over what was written, understood or not. */
  const open = (k: Part['kind']): boolean => !u.wrote.has(k), whoOpen = !who.length && open('who'), dayOpen = !day && open('day') && open('every'), projectOpen = !projectId && open('project')

  const keep = async (d: { title: string; who: readonly string[]; due: string; projectId: string; labels: readonly string[]; high?: boolean; hours?: number; start?: string; every?: Every; kind?: Kind; /** The line named somebody, and it was not said that it is given to them. */ maybe?: { name: string; /** Somebody of here: their name stays in the sentence. */ id?: string } }): Promise<boolean> => {
    if (busy.current) return false
    busy.current = true; setBad(false)
    const made = await (own?.make ?? make)(all, { kind, col: seed.col, step: seed.step, ...d, who: d.who }).catch(() => null)
    busy.current = false
    if (!made) { setBad(true); return false }
    // Somebody was named who cannot see it: said now, with the way.
    const far = outText(g, d.projectId) || reachText(g, d.projectId, d.who.filter((x) => x !== ME).map(all.name), true)
    all.say([a('“{{name}}” is written down.', { name: d.title }), full([d.who.map(all.name).join(', '), d.due && partDays({ day: d.due, start: d.start }), d.every && everyText(a, d.every), d.hours && hoursText(ht, d.hours), !seed.projectId && all.projects.length > 1 && name(d.projectId)].filter(Boolean).join(' · '), !!far), !d.who.length && d.maybe && a('Nobody has it yet.'), far?.text].filter(Boolean).join(' '), made.undo, false, far?.choose ? { text: g('Choose project'), run: () => chooseFor(made.key) } : far && 'share' in far && far.share ? { text: g('Share it'), run: () => askShare(d.projectId) } : !d.who.length && d.maybe?.name ? { text: a('Give it to {{name}}', { name: d.maybe.name }), run: () => { const { id, name: n } = d.maybe!, e = id ? all.now.current?.by.get(made.key) : undefined
      if (e) void all.act([[e, { who: [id!] }]], a('{{who}} has “{{name}}” now.', { who: n, name: d.title })); else void made.undo().then((ok) => { if (ok) void keep({ ...d, title: id ? d.title : bare(d.title, n), who: [id ?? n], maybe: undefined }) }) } } : undefined)
    onMade?.(made.key); onPlaced?.()
    return true
  }
  /** Named, and not said that it is theirs: "Guille sends the plan". It is offered again once it is written. */
  const maybes = u.asks.flatMap((p) => (p.kind === 'who' ? [p.who] : []))
  const enter = async (): Promise<void> => { if (!title || !(kind === 'problem' ? mayRaise(projectId) : mayChange(projectId))) return; if (await keep({ title, who: kind === 'problem' ? who.slice(0, 1) : who, due: day, projectId, labels, high, maybe: u.newcomer ? { name: u.newcomer } : maybes.length ? { name: maybes.length === 1 ? all.name(maybes[0]) : '', id: maybes[0] } : undefined, ...(hours ? { hours: hours.hours } : {}), ...(start ? { start } : {}), ...(every ? { every: every.every } : {}) })) { keepDraft(at, null); clear(); field.current?.focus() } }
  const more = (): void => { openHalf({ kind, line: [title, hours && `${hours.hours} h`, every?.said].filter(Boolean).join(' '), ...(hours ? { takes: hours.hours } : {}), who: [...who], due: day, ...(start ? { start } : {}), off: [...off], text: '', projectId, job: null, now: true }); clear(); keepDraft('line', null); onMore?.() }
  // What this person may not add there is not kept as if it went: a problem, maybe.
  const may = useMay(projectId), shut = !(kind === 'problem' ? may.raise : may.change)
  const others = who.filter((w) => w !== ME).map(all.name), alone = live && !projectId && others.length > 0, seenIn = alone ? ours : NONE
  return (
    <div ref={box} data-testid="quick-line" onBlur={(e) => { if (small && !line.trim() && !box.current?.contains(e.relatedTarget as Node | null)) onLeave?.() }}
      onKeyDown={(e) => { if (e.key === 'Escape' && !e.defaultPrevented && !pasted) { e.stopPropagation(); if (small) onLeave?.(); else field.current?.blur() } }}>
      <form data-do={small ? undefined : 'line'} onSubmit={(e) => { e.preventDefault(); void enter() }} className={`k-own flex items-center rounded-[8px] bg-[var(--surface)] border border-[var(--border-control)] focus-within:border-[var(--accent)] focus-within:outline focus-within:outline-1 focus-within:-outline-offset-1 focus-within:outline-[var(--accent)] ${small ? 'pr-1' : 'pr-1.5'}`}>
        {own ? <span className="w-3 shrink-0" /> : !small ? <Pop label={a('Kind')} width={200} button={({ toggle, ref: r, open }) => <button ref={r} type="button" onClick={toggle} aria-expanded={open} aria-label={`${a('Kind')}: ${kindText(a, kind)}`} title={kindText(a, kind)} className={`shrink-0 grid place-items-center w-[44px] h-[44px] rounded-[8px] text-[var(--text-dim)] ${ring} focus-visible:-outline-offset-2`}>{kind === 'task' ? <Plus aria-hidden size={18} /> : <KindIcon kind={kind} size={17} chosen={chose} />}</button>}>
          {(close) => <div className="py-1">{(['task', 'problem', 'question'] as const).map((k) => <MenuItem key={k} icon={<KindIcon kind={k} size={15} />} checked={k === kind} onClick={() => { close(); setKind(k); setChose(true); setTimeout(() => field.current?.focus(), 0) }}>{kindText(a, k)}</MenuItem>)}{onMore && <div className="mt-1 pt-1 border-t border-[var(--border)]"><MenuItem onClick={() => { close(); if (writing) more(); else onMore() }}>{a('With more detail')}</MenuItem></div>}</div>}
        </Pop> : <Plus aria-hidden size={16} className="shrink-0 ml-3 mr-1 text-[var(--text-dim)]" />}
        <input ref={field} value={line} maxLength={200} onPaste={(e) => { if (kind !== 'task' || line.trim()) return; const l = e.clipboardData.getData('text').split(/\r\n?|\n/).filter((x) => x.trim()); if (l.length > 1) { e.preventDefault(); void import('./Pasted').then((m) => { const its = m.linesOf(l.join('\n')); if (its.length > 1) setPasted(its); else setLine(its[0] ?? '') }) } }} onChange={(e) => { setLine(e.target.value); setBad(false); if (e.target.value.trim().length < 2) forget() }} aria-label={own ? own.label : small ? a('New here') : a('Write something to do')} placeholder={own ? own.hint : small ? a('What has to be done') : a('Write something to do: “Check the slab tomorrow {{name}}”', { name: (all.people.find((p) => p.id !== ME)?.name ?? 'Ana').split(' ')[0] })} enterKeyHint="done" autoComplete="off"
          onKeyDown={(e) => { if (e.key === 'ArrowDown') { const b = box.current?.querySelector<HTMLElement>('[data-hints] button'); if (b) { e.preventDefault(); b.focus() } } }}
          className={`flex-1 min-w-0 bg-transparent outline-none ${small ? 'h-[44px] sm:h-[34px] text-[13px]' : 'h-[44px] text-[15px]'} max-sm:text-[15px] placeholder:text-[var(--text-faint)] text-ellipsis`} />
        {writing && <button type="submit" disabled={!title || shut} aria-label={a('Keep it')} title={a('Keep it (Enter)')} className={`shrink-0 grid place-items-center w-[var(--tap,36px)] h-[var(--tap,36px)] sm:w-[34px] sm:h-[34px] rounded-[6px] bg-[var(--accent)] text-[var(--accent-contrast)] disabled:opacity-40 ${ring}`}><CornerDownLeft aria-hidden size={15} /></button>}
      </form>
      {writing && <div data-hints className="mt-2 flex flex-wrap items-center gap-1.5" aria-label={a('What was understood')} role="group">
        {who.map((w) => <Chip key={w} icon={UserRound} text={all.name(w)} onOff={() => { if (whoAll.includes(w)) take(`who:${w}`); else if (took.who) setTook({ ...took, who: undefined }); else take('place:who') }} />)}
        {day && <Chip icon={CalendarDays} text={dayPart ? partDays(dayPart) : dayText(day)} onOff={() => { const d = said('day'); if (d) take(d.id); else if (took.day) setTook({ ...took, day: undefined }); else take('place:day') }} />}
        {projectId && !own && (all.projects.length > 1 || !!said('project')) && <Chip icon={FolderClosed} text={name(projectId)} onOff={() => { const p = said('project'); if (p) take(p.id); else if (took.project) setTook({ ...took, project: undefined }); else take('place:project') }} />}
        {every && <Chip icon={Repeat2} text={everyText(a, every.every)} onOff={() => take(every.id)} />}
        {labels.map((l) => <Chip key={l} icon={Tag} text={l} onOff={() => take(l === seed.label ? 'place:label' : `label:${l}`)} />)}
        {high && <Chip icon={Flag} text={a('Urgent')} onOff={() => take('high')} />}
        {hours && <Chip icon={Clock} text={hoursText(ht, hours.hours)} onOff={() => take(hours.id)} />}
        <Asks u={u} person={all.name} project={name} onPick={pick} />
        {u.newcomer && <Hint icon={UserPlus} text={a('Give it to {{name}}', { name: u.newcomer })} onClick={() => { setMet([...met, u.newcomer!]); pick(`who:${u.newcomer!}`) }} />}
        {((whoOpen && !!usual?.who.length) || (dayOpen && !!usual?.day) || (projectOpen && !!usual?.project && !!name(usual.project.value))) && <Usually />}
        {whoOpen && usual?.who.map((h) => <Hint key={h.value} icon={UserRound} text={all.name(h.value)} n={h.n} of={h.of} onClick={() => { setTook({ ...took, who: h.value }); field.current?.focus() }} />)}
        {dayOpen && usual?.day && <Hint icon={CalendarDays} text={dayText(usual.day.value)} n={usual.day.n} of={usual.day.of} days={usual.day.days} onClick={() => { setTook({ ...took, day: usual.day!.value }); field.current?.focus() }} />}
        {projectOpen && usual?.project && name(usual.project.value) && <Hint icon={FolderClosed} text={name(usual.project.value)} n={usual.project.n} of={usual.project.of} onClick={() => { setTook({ ...took, project: usual.project!.value }); field.current?.focus() }} />}
        {usual?.titles.map((t) => <Hint key={t} icon={Repeat2} text={t} onClick={() => { setLine(t); field.current?.focus() }} />)}
        {onMore && <button type="button" onClick={more} className={`${pill} px-2 text-[var(--text-dim)] hover:text-[var(--text)] hover:underline underline-offset-4`}>{a('With more detail')}</button>}
      </div>}
      {shut && writing && <div className="mt-1.5 flex flex-wrap items-center gap-1.5"><LookOnly project={projectId} />{may.raise && kind !== 'problem' && <Hint icon={Flag} text={g('Write it as a problem')} onClick={() => { setKind('problem'); setChose(true); field.current?.focus() }} />}</div>}
      {alone && writing && (seenIn.length ? <div role="status" data-testid="seen-in" className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[13px] text-[var(--warn)]"><span>{g('{{who}} sees it in:', { who: and(others, locale) })}</span>{seenIn.slice(0, 3).map((p) => <Hint key={p.id} icon={FolderClosed} text={p.name} onClick={() => { setTook({ ...took, project: p.id }); field.current?.focus() }} />)}</div>
        : <p role="status" className="mt-1.5 text-[12px] text-[var(--warn)]">{a('Without a project it stays in this browser: choose one and the others see it.')}</p>)}
      {pasted && <Suspense fallback={null}><Pasted lines={pasted} all={all} seed={{ ...seed, projectId: projectId || undefined }} onClose={() => { setPasted(null); setTimeout(() => field.current?.focus(), 0) }} /></Suspense>}
      {bad && <p role="alert" className="mt-1.5 text-[13px] text-[var(--danger)]">{a('It was not saved: this browser has no room left.')}</p>}
      {turns.length > 0 && <div className="mt-2 flex flex-wrap items-center gap-1.5" data-testid="again"><span className="text-[13px] text-[var(--text-dim)] mr-0.5">{a('Its turn again:')}</span>
        {turns.map((x) => { const said1 = [x.title, everyText(a, x.every)].join(' · '); return (
          <span key={`${x.projectId}${gist(x.title)}`} className={`${pill} pr-0.5 border border-dashed border-[var(--border-control)] max-w-full`}>
            <button type="button" onClick={() => void keep({ ...x, kind: 'task' })} title={a('Written {{n}} times, {{every}}. Press and it is made again.', { n: x.times, every: everyText(a, x.every) })} className={`h-full min-w-0 pl-2.5 inline-flex items-center gap-1.5 rounded-full ${ring}`}><Repeat2 aria-hidden size={13} className="shrink-0 text-[var(--accent-text)]" /><span className="truncate">{said1}</span></button>
            <button type="button" onClick={() => { leave(x, all.today); setTurn(turn + 1) }} aria-label={a('Not this time: {{name}}', { name: x.title })} title={a('Not this time')} className={`shrink-0 grid place-items-center w-[var(--tap,32px)] h-[var(--tap,32px)] sm:w-[22px] sm:h-[22px] rounded-full text-[var(--text-dim)] hover:text-[var(--text)] ${ring}`}><X aria-hidden size={13} /></button>
          </span>) })}
      </div>}
    </div>
  )
})
export default Quick
