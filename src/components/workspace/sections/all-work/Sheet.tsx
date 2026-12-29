// One thing, opened: the same sheet for a problem, a task, a question and a
// delivery. Beside the list when there is room, over it in a tablet, and all of
// the screen in a phone, without covering its bar.

import { EveryPick } from './Every'
import { loadLog, loadPerson } from '../../../../lib/workspace/projects/gate'
import { homeAt, homeBy } from '../../../../lib/workspace/share/home'
import { Fragment, Suspense, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { ArrowUpRight, CalendarDays, ChevronRight, Hourglass, Link2, Trash2, UserRound, X } from 'lucide-react'
import { putBackWork, type WorkEvent } from '../../../../lib/workspace/work/model'
import { addComment, putBack, wordOf, type Event, type Issue } from '../../../../lib/workspace/issues/model'
import { changeIssue } from '../../../../lib/workspace/issues/store'
import { eventWho, textChange, useE, type Say } from '../issues/event-strings'
import PutBack from '../issues/PutBack'
import Addresses from '../issues/Addresses'
import OfModels from '../issues/OfModels'
import type { Message } from '../../../../lib/workspace/threads/model'
import { dayUsually, hoursUsually, whoUsually } from '../../../../lib/workspace/suggest/history'
import { counted } from '../../../../lib/workspace/suggest/memory'
import { addTalk } from '../../../../lib/workspace/work/talk'
import type { WorkLink } from '../../../../lib/workspace/work/model'
import { addDays, barOf, deliveryIn, followers, isLate, isOpen, issueIn, issueKeyOf, issueMessages, lateIf, mayWait, ME, tooSoon, workIn, workMessages, type Entry } from '../../../../lib/workspace/work/work-all'
import Cover from '../../../covers/Cover'
import { dueText as dayText } from '../../dates'
import { wsLocale } from '../../i18n'
import { Pop } from '../../Pop'
import { Threads } from '../../Threads'
import { Writing } from '../../together/Here'
import { NotThere } from '../../together/ShareAsk'
import What, { Told } from '../../what/What'
import CopyLink from '../../links/CopyLink'
import { linkedEntry } from '../../links/entry'
import { aboutCheck } from '../../../../lib/workspace/what/about'
import { thingOfIssue } from '../../../../lib/workspace/what/of-issue'
import { shortName } from '../round/review/say'
import { classText } from '../round/viewer/clash-strings'
import { Field, inputClass, Quiet } from '../../ui'
import { ReviewBox } from '../../work/parts'
import { CheckLine, PersonField, SEE, useChecks } from '../issues/shared'
import { whatText } from '../round/send/said'
import { useS } from '../round/send/strings'
import { page } from '../../page'
import { openWorkspace } from '../MyChecklist'
import { daysPath } from '../site/path'
import { optionsOf } from '../round/options/path'
import { useRuleTitle } from '../round/plain-rule'
import { useR } from '../round/strings'
import { asideText } from '../round/words'
import { messagePath } from '../round/send/message-path'
import { tellable } from '../../../../lib/workspace/work/message'
import type { All } from './data'
import JobBlock, { speaksOfRules } from './Job'
import HandoverBlock, { standText } from './Handover'
import Body from './Body'
import { about, givable, oneOnly } from './List'
import { colText, ColIcon, DayPick, KindIcon, kindText, pictureOf, ring, small, StatePick, WhoPick } from './pick'
import { Hint, Usually } from './Hint'
import { useA, type At } from './strings'
import Tell, { TellFiles } from './Tell'
import { isSiteOn } from '../../../../lib/evidence/flag'
import { useSharing } from '../../../../lib/workspace/share/live'
import { useCame } from '../../../../lib/workspace/share/came'
import type { FieldName } from '../../../../lib/workspace/share/twice'
import { once } from '../../../../lib/workspace/share/lost'
import TwiceLines from '../../together/TwiceLines'
import Happened from '../../together/Happened'
import YoursGone, { yoursGone } from '../../together/YoursGone'
import { LookOnly, Only, useMay } from '../../together/may'
import { OnlyHere, stops } from '../../together/Moved'
import { peopleIn } from '../../../../lib/workspace/share/moved'
import AskGive from '../../acts/AskGive'
import { useG } from '../../together/strings'
import { OnlyYours } from '../../together/OutLine'
import { mayChange } from '../../../../lib/workspace/live/together'
import { onOf, useFields } from '../../theirs/use'
import { useTh } from '../../theirs/strings'

const OwnFields = page(() => import('../../theirs/OwnFields')), Attached = page(() => import('../../attach/Attached')), TaskFiles = page(() => import('../../attach/TaskFiles')), LeftFiles = page(() => import('../../attach/LeftFiles')), IssuePhoto = page(() => import('../site/IssuePhoto')), ChangedBy = page(() => import('../issues/ChangedBy'))

const link = `inline-flex items-center gap-1.5 min-h-[var(--tap,36px)] sm:min-h-[28px] text-[13px] text-left text-[var(--accent-text)] hover:underline underline-offset-2 rounded-[6px] [overflow-wrap:anywhere] ${ring}`
const box = 'block w-full rounded-[8px] bg-transparent hover:bg-[var(--surface-2)] focus:bg-[var(--surface-2)] focus:outline focus:outline-2 focus:outline-[var(--accent)] resize-none [field-sizing:content]'

/** What its person answered, and what comes next: the same box as on its own page. */
const Measured = page(() => import('../../together/Measured'))
const Answered = page(() => import('../round/send/Talk')), Given = page(() => import('../../acts/Given'))

export default function Sheet({ e, all, onClose, onOpen }: { e: Entry; all: All; onClose: () => void; onOpen: (key: string) => void }) {
  const a = useA(), g = useG(), r = useR(), title = useId(), ref = useRef<HTMLElement>(null), i = issueIn(e), w = workIn(e), d = deliveryIn(e), picture = pictureOf(e, all.projects), close = useRef(onClose), [told, setTold] = useState(''), [giving, setGiving] = useState(''); close.current = onClose
  // The keyboard comes in with it, and goes back to its row.
  useEffect(() => {
    ref.current?.focus({ preventScroll: true })
    const key = e.key, on = (x: KeyboardEvent): void => { if (x.key === 'Escape' && !x.defaultPrevented && !document.querySelector('[role="dialog"][aria-modal="true"]:not([data-testid="work-sheet"])')) { close.current(); setTimeout(() => [...document.querySelectorAll<HTMLElement>('[data-row]')].find((b) => b.dataset.row === key)?.focus(), 0) } }
    addEventListener('keydown', on)
    return () => removeEventListener('keydown', on)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const yours = yoursGone(i, w, loadPerson()).map((x) => x.field), thing = i ? `i|${i.guid}` : w ? `t|${w.created}` : null, shared = useSharing().mine[e.projectId], other = shared && !shared.byMe ? shared.by?.trim().split(/\s+/)[0] : undefined
  const text = i ? i.description : w?.body ?? '', message = useMemo(() => (i && e.who[0] ? messagePath(i, all.projects.find((p) => p.id === i.projectId)) : null), [i, e.who, all.projects])
  const rules = w && !w.ask && w.kind === 'task' ? <JobBlock w={w} all={all} projectId={e.projectId} onClose={() => void all.act([[e, { col: 'done' }]], a('“{{name}}” is now in {{where}}.', { name: e.title, where: colText(a, 'done') }))} /> : null
  // Deleted by somebody while it was being written: there is nowhere to write it, and the words stay in their box (../../together/TakenAway).
  const save = async (c: { title?: string; text?: string; over?: string; base?: string }): Promise<boolean> => { let late = false; return !!all.now.current?.by.has(e.key) && await all.act([[e, { ...c, late: () => { late = true } }]]) && !late }
  const { change: may } = useMay(e.projectId), { t: th } = useTh(), fields = useFields(onOf(e), e.projectId)
  const apart = !!w && !w.job && !speaksOfRules([e.title, text, ...e.labels].join(' '))
  return (
    <aside ref={ref} tabIndex={-1} role="dialog" aria-labelledby={title} data-testid="work-sheet"
      className="fixed z-40 inset-x-0 top-0 bottom-[calc(61px+env(safe-area-inset-bottom))] md:top-[49px] md:bottom-0 md:left-auto md:w-[440px] overflow-y-auto overscroll-contain bg-[var(--surface)] md:max-lg:shadow-[var(--float-far)] px-4 sm:px-5 pb-8 outline-none lg:sticky lg:z-auto lg:has-[[aria-modal=true]]:z-50 lg:top-[64px] lg:bottom-auto lg:w-auto lg:self-start lg:max-h-[calc(100dvh-84px)] lg:rounded-[12px]">
      <div className="sticky top-0 z-[2] -mx-4 sm:-mx-5 px-4 sm:px-5 pt-[max(8px,env(safe-area-inset-top))] pb-2 flex items-center gap-2 bg-[var(--surface)] text-[12px] text-[var(--text-dim)]">
        <KindIcon kind={e.kind} as={e.as} /><span className="flex-1 min-w-0 truncate">{kindText(a, e.kind, e.as)}{e.n && !shared ? ` ${e.n}` : ''}{e.by && <> · <Told text={a('from {{who}}', { who: all.nameAt(e.by, e.created) })} things={[person(all.name(e.by))]} /></>}</span>
        <CopyLink key={e.key} {...linkedEntry(a, e)} />
        <button type="button" onClick={onClose} aria-label={a('Close')} className={`${small} -mr-2`}><X aria-hidden size={17} /></button>
      </div>
      <h2 id={title} className="sr-only">{e.title}</h2>
      {!d && <LookOnly project={e.projectId} thing={thing} className="mb-2" />}
      {!d && <OnlyYours project={e.projectId} className="mb-2" />}
      <Happened thing={thing} but={yours} className="mb-2" />
      {!d && <YoursGone key={`g${e.key}`} issue={i} work={w} project={e.projectId} className="mb-2" />}
      {d ? <p className="text-[20px] leading-[26px] font-semibold tracking-[-0.015em] [overflow-wrap:anywhere]"><What of={{ kind: 'version', project: d.project, delivery: d.delivery }}>{e.title}</What></p>
        : <Only may={may}><Lit thing={thing} field="title"><Body key={`t${e.key}`} line id={e.key} other={other} thing={thing} label={a('Title')} text={e.title} onSave={(title, over, base) => save({ title, base, ...(over ? { over } : {}) })}
          className={`${box} -mx-2 w-[calc(100%+16px)] px-2 py-1 text-[20px] leading-[26px] font-semibold tracking-[-0.015em]`} /></Lit></Only>}
      {thing && <TwiceLines project={e.projectId} thing={thing} />}
      {i?.site?.view && isSiteOn() ? <div className="mt-3 empty:hidden"><Suspense fallback={null}><IssuePhoto issue={i} /></Suspense></div> : picture && <div data-cover-card className="mt-3 max-w-[360px]"><Cover of={d && d.project.deliveries.length > 1 ? { kind: 'changes', project: d.project, delivery: d.delivery } : picture} size="md" says={!!d && d.project.deliveries.length > 1} otherwise={null} /></div>}

      {d && <HandoverBlock e={e} all={all} d={d.delivery} project={d.project} h={d.handover} by={d.by} />}

      {i && !!i.said?.length && isOpen(e) && <div className="mt-4 empty:hidden"><Suspense fallback={null}><Answered issue={i} issues={all.entries.flatMap((x) => issueIn(x) ?? [])} project={all.projects.find((p) => p.id === i.projectId)} me={all.me} onReply={(t, re) => changeIssue(i.guid, (x) => addComment(x, t, all.me, undefined, undefined, re))} onGive={(who) => void all.act([[e, { who: [who] }]])} onOther={(x) => onOpen(issueKeyOf(x))} /></Suspense></div>}

      {e.aside && <p data-testid="sheet-aside" className="mt-3 text-[13px]">{asideText(r, all.projects.find((p) => p.id === e.projectId)!, e.aside)}</p>}
      {!d && <Only may={may}><dl className="k-plain mt-3 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 -mr-2.5">
        {e.as !== 'note' && <Line label={a('Status')} thing={thing} field="state"><StatePick wide e={e} all={all} onOpen={() => {}} /></Line>}
        <Line label={a('Who')} thing={thing} field="who">{givable(e) ? <WhoPick wide value={e.who} all={all} about={about(e)} single={oneOnly(e)} hand label={a('Who')} onChange={(who) => void all.act([[e, { who }]], who.length ? a('{{who}} has “{{name}}” now.', { who: who.map(all.name).join(', '), name: e.title }) : a('Nobody has “{{name}}” now.', { name: e.title }))} /> : <span className="text-[13px]">{e.who.map(all.name).join(', ') || a('Nobody yet')}</span>}</Line>
        <Line label={a('Day')} thing={thing} field="due"><DayPick wide value={e.due} all={all} late={isLate(e, all.today)} label={a('Day')} onChange={(due) => void all.act([[e, { due }]])} /></Line>
        <Line label={a('Project')}><select data-its-project aria-label={a('Project')} value={e.projectId} disabled={!!i?.origin} onChange={(x) => void all.act([[e, { projectId: x.target.value }]])} className={inputClass}><option value="">{a('No project')}{stops(g, i, w, '')}</option>{all.projects.map((p) => <option key={p.id} value={p.id}>{p.name}{stops(g, i, w, p.id)}</option>)}</select>{!!i?.origin && <p className="mt-1 text-[12px] text-[var(--text-dim)]">{a('It stays with the model it came from.')}</p>}</Line>
        {e.on && e.projectId && isSiteOn() && <Line label={a('In the job')}><button type="button" onClick={() => openWorkspace(daysPath(e.projectId, '', barOf(e)?.from ?? e.on!.day, e.key))} className={link}>{a('See it on its day')}</button></Line>}
        {w && w.kind === 'task' && !e.as && isOpen(e) && <Line label={a('It comes back')}><EveryPick e={e} all={all} /></Line>}
        {e.as !== 'note' && fields.length > 0 && <Suspense fallback={null}><OwnFields key={e.key} fields={fields} said={e.own} people={all.people.map((p) => p.id === ME ? all.me || p.name : p.name)} onSay={(own, name, says) => void all.act([[e, { own }]], says ? th('“{{name}}”: {{field}}, {{value}}.', { name: e.title, field: name, value: says }) : th('“{{name}}”: {{field}} is empty now.', { name: e.title, field: name }))} line={(label, value, id) => <Line key={id} label={label}>{value}</Line>} /></Suspense>}
      </dl></Only>}
      {i && <Suspense fallback={null}><Measured i={i} p={all.projects.find((x) => x.id === i.projectId)} className="mt-3" /></Suspense>}
      {i && <Theirs i={i} />}
      {!d && may && isOpen(e) && <Usual e={e} all={all} />}

      {!d && <OnlyHere thing={thing} project={e.projectId} otherwise={isOpen(e) && <NotThere project={e.projectId} thing={thing} who={[...new Set([...e.who.filter((x) => x !== ME).map(all.name), ...(e.projectId ? [] : peopleIn(i, w))])]} />} />}
      {tellable(e) && e.who.some((x) => x !== ME) && <div className="mt-3 flex flex-wrap gap-2">{e.who.map((x) => <Tell key={x} who={x} list={[e]} all={all} main={e.who.length > 1} onCopied={() => setTold(e.key)} />)}</div>}
      {/* Its photos are below: what the message leaves out matters once there is a message. */ tellable(e) && w && told === e.key && <TellFiles e={e} all={all} />}
      {i && isOpen(e) && e.who[0] !== ME && message && <div className="mt-3"><Quiet onClick={() => openWorkspace(message)}>{a('Write to {{who}}', { who: all.name(e.who[0]) })}</Quiet></div>}

      {!d && <Only may={may}><Lit thing={thing} field="text"><Body key={`b${e.key}`} id={e.key} other={other} thing={thing} text={text} onSave={(v, over, base) => save({ text: v, base, ...(over ? { over } : {}) })} className={`${box} -mx-2 mt-3 w-[calc(100%+16px)] px-2 py-1.5 text-[13px] leading-[20px] placeholder:text-[var(--hint,var(--text-faint))]`} /></Lit></Only>}
      {!d && <Only may={may}><div className="mt-2"><Labels key={e.key} e={e} all={all} /></div></Only>}
      {i && <About i={i} all={all} />}
      {/* A small task is not a form: this comes when something was said of it, or when somebody asks. */ !d && (e.given || giving === e.key) && <Suspense fallback={null}><Given key={e.key} e={e} all={all} asked={giving === e.key} /></Suspense>}
      {i && isSiteOn() && <div className="mt-4 empty:hidden" data-testid="sheet-files"><Suspense fallback={null}>{i.projectId && <Attached projectId={i.projectId} spot={{ to: 'issue', id: i.guid, name: i.title }} quiet onAll={(path) => openWorkspace(path)} />}<LeftFiles to="issue" id={i.guid} name={i.title} projectId={i.projectId ?? ''} projects={all.projects} /></Suspense></div>}
      {w && isSiteOn() && <div className="mt-4 empty:hidden" data-testid="sheet-files"><Suspense fallback={null}><TaskFiles w={w} projectId={e.projectId} projects={all.projects} onProject={(projectId) => void all.act([[e, { projectId }]])} /></Suspense></div>}
      {w && w.links.length > 0 && <ul className="mt-2">{w.links.filter((l) => l.type !== 'project' && !(l.type === 'rules' && w.job)).map((l) => <li key={l.id}><button type="button" onClick={() => openLink(l)} className={link}><Link2 aria-hidden size={14} className="shrink-0" />{l.label}</button></li>)}</ul>}
      {!apart && rules}
      {w?.kind === 'review' && <Only may={may}><div className="mt-4"><ReviewBox item={w} work={all.work} /></div></Only>}

      {!d && (may || e.start || e.hours > 0 || e.after.length > 0) && <Days e={e} all={all} onOpen={onOpen}>{apart && rules}</Days>}
      {(!d || d.handover) && <Section title={a('Conversation')}><Talk e={e} all={all} /></Section>}
      <History e={e} all={all} />
      {!d && may && isOpen(e) && !e.given && giving !== e.key && <AskGive onAsk={() => setGiving(e.key)} />}
      {!d && may && <button type="button" onClick={() => void all.erase([e]).then((ok) => { if (ok) onClose() })} className={`mt-5 inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[28px] text-[13px] text-[var(--danger)] hover:underline underline-offset-2 rounded-[6px] ${ring}`}><Trash2 aria-hidden size={14} />{a('Delete')}</button>}
    </aside>
  )
}

/** The words of the file for its status and its priority, when they are not ours. */
function Theirs({ i }: { i: Issue }) {
  const b = useE(), word = [wordOf(i, 'status'), wordOf(i, 'priority')].filter(Boolean).join(' · '); if (!word) return null
  const s = b('in the file: {{word}}', { word }); return <p data-testid="their-words" className="mt-2 text-[12px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{s.charAt(0).toLocaleUpperCase(wsLocale()) + s.slice(1)}</p>
}

/** What is still not said and is usually the same here: one press away, and never put in by itself. */
function Usual({ e, all }: { e: Entry; all: All }) {
  const a = useA(), l = useMemo(() => { const rest = counted(all.entries).filter((x) => x.key !== e.key), w = about(e); return { who: e.who.length || !givable(e) ? [] : whoUsually(rest, w, all.today), day: e.due ? null : dayUsually(rest, w, all.today), hours: e.hours ? null : hoursUsually(rest, w, all.today) } }, [all.entries, all.today, e])
  if (!l.who.length && !l.day && !l.hours) return null
  return (
    <p className="mt-2.5 flex flex-wrap items-center gap-1.5">
      <Usually />
      {l.who.map((h) => <Hint key={h.value} icon={UserRound} text={all.name(h.value)} n={h.n} of={h.of} onClick={() => void all.act([[e, { who: [h.value] }]], a('{{who}} has “{{name}}” now.', { who: all.name(h.value), name: e.title }))} />)}
      {l.day && <Hint icon={CalendarDays} text={dayText(l.day.value)} n={l.day.n} of={l.day.of} days={l.day.days} onClick={() => void all.act([[e, { due: l.day!.value }]], a('“{{name}}” is for {{day}}.', { name: e.title, day: dayText(l.day!.value) }))} />}
      {l.hours && <Hint icon={Hourglass} text={a('{{n}} hours', { n: l.hours.value })} n={l.hours.n} of={l.hours.of} span={l.hours.low === l.hours.high ? undefined : [l.hours.low, l.hours.high]} onClick={() => void all.act([[e, { hours: l.hours!.value }]])} />}
    </p>
  )
}

function Labels({ e, all }: { e: Entry; all: All }) {
  const a = useA(), known = useMemo(() => [...new Set(all.entries.flatMap((x) => x.labels))].sort(), [all.entries]), id = useId(), input = useRef<HTMLInputElement>(null), now = e.labels.join(', ')
  // Changed by somebody else: not under the hand of who is writing in it.
  useEffect(() => { const b = input.current; if (b && b !== document.activeElement) b.value = now }, [now])
  return <><input ref={input} defaultValue={e.labels.join(', ')} list={id} aria-label={a('Labels')} placeholder={a('Labels, with commas')} maxLength={300} onKeyDown={(x) => { if (x.key === 'Enter') x.currentTarget.blur() }}
    onBlur={(x) => { const l = [...new Set(x.target.value.split(/[,，、]/).map((s) => s.trim().replace(/^#/, '').slice(0, 40)).filter(Boolean))]; if (l.join() !== e.labels.join()) void all.act([[e, { labels: l }]]) }} className={`${box} -mx-2 w-[calc(100%+16px)] min-h-[var(--tap,36px)] sm:min-h-[34px] px-2 text-[13px] text-[var(--text-dim)] placeholder:text-[var(--hint,var(--text-faint))]`} />
    <datalist id={id}>{known.map((l) => <option key={l} value={l} />)}</datalist></>
}
/** For a moment, where somebody else has just changed something. */
function Lit({ thing, field, children }: { thing?: string | null; field?: FieldName; children: ReactNode }) {
  const on = useCame(field ? thing ?? null : null, field)
  return <div data-came={on || undefined} className={`rounded-[8px] transition-[box-shadow,background-color] duration-500 ${on ? 'bg-[color-mix(in_srgb,var(--accent)_12%,transparent)] shadow-[0_0_0_4px_color-mix(in_srgb,var(--accent)_12%,transparent)]' : ''}`}>{children}</div>
}
const Line = ({ label, children, thing, field }: { label: string; children: ReactNode; thing?: string | null; field?: FieldName }) => <div className="contents"><dt className="text-[13px] text-[var(--text-dim)]">{label}</dt><dd className="m-0 min-w-0 min-h-[44px] sm:min-h-[34px] grid items-center" data-do={field === 'who' ? 'who' : undefined}><Lit thing={thing} field={field}>{children}</Lit></dd></div>
export const Section = ({ title, children }: { title: string; children: ReactNode }) => <section className="mt-6"><h3 className="mb-2 text-[13px] font-medium">{title}</h3>{children}</section>

/** What a problem is about: its elements, what the last version says of it, and its own page, with the model. */
function About({ i, all }: { i: Issue; all: All }) {
  const a = useA(), one = useMemo(() => [i], [i]), check = useChecks(one, all.projects).get(i.guid), rule = useRuleTitle(), p = all.projects.find((x) => x.id === i.projectId), named = [...new Map(i.elements.filter((x) => x.n || x.c).map((x) => [x.n || x.c, x])).values()]
  // A photo is a view too, and there may be no model to look at.
  const seen = !!p?.deliveries.length && (i.elements.length > 0 || i.viewpoints.some((v) => !!v.cameraPosition))
  const pieces = i.elements.length > 0 && <p className="text-[var(--text-dim)] [overflow-wrap:anywhere]">{named.slice(0, 3).map((x, k) => <Fragment key={x.g}>{k > 0 && ', '}<What of={thingOfIssue(p, i, x)}>{x.n ? shortName(x.n) : classText(wsLocale(), x.c!, 'label')}</What></Fragment>)}{named.length ? ' · ' : ''}{a('Elements: {{n}}', { n: i.elements.length })}</p>
  return (
    <div className="mt-2 text-[13px] space-y-1.5">
      {i.origin && <p className="text-[var(--text-dim)]">{i.origin.label} · {rule(i.origin.rule)}{p && <What of={aboutCheck(i.origin.rule, p, p.deliveries.find((x) => x.id === i.origin!.deliveryId))} mark={rule(i.origin.rule)} className="ml-1.5" />}</p>}
      {p ? <OfModels issue={i} project={p} otherwise={pieces} /> : pieces}
      <Addresses guid={i.guid} />
      {check && <p><CheckLine c={check} i={i} p={p} /></p>}
      <button type="button" onClick={() => openWorkspace(`issues/${i.guid}${seen ? `?${SEE}=1` : ''}`)} className={link}>{seen ? a('See it in the model') : a('Its full page')}<ArrowUpRight aria-hidden size={14} /></button>
    </div>
  )
}

function openLink(l: WorkLink): void {
  openWorkspace(l.type === 'file' ? `files/${encodeURIComponent(l.id)}` : l.type === 'scene' ? `scenes/${l.id}` : l.type === 'view' ? `scenes/${l.parent}?view=${l.id}` : l.type === 'rules' ? `rules/library?set=${encodeURIComponent(l.id)}` : l.type === 'project' ? `projects/${l.id}` : l.type === 'options' ? optionsOf(l.parent ?? '', l.id) : 'pages')
}

// ── Days ──────────────────────────────────────────────────────────────────────

function Days({ e, all, onOpen, children }: { e: Entry; all: All; onOpen: (key: string) => void; /** What is asked for less often, once it is open. */ children?: ReactNode }) {
  const a = useA(), behind = useMemo(() => followers(all.entries, e.key).filter(isOpen), [all.entries, e.key]), before = e.after.flatMap((k) => all.by.get(k) ?? []), early = tooSoon(all.by, e), used = !!(e.start || e.hours || before.length || behind.length), [open, setOpen] = useState(used)
  if (!open) return <button type="button" onClick={() => setOpen(true)} className={`${link} mt-3 !text-[var(--text-dim)]`}><ChevronRight aria-hidden size={14} />{a('First day, hours and what it waits for')}</button>
  return (
    <div className="mt-4 space-y-3">
      <dl className="grid grid-cols-2 gap-x-3 items-end">
        <Line label={a('Starts')}><DayPick wide value={e.start} all={all} label={a('Starts')} onChange={(start) => void all.act([[e, { start, ...(start && e.due && start > e.due ? { due: start } : {}) }]])} /></Line>
        <Field label={a('Hours needed')}><input key={e.hours} type="number" min={0} max={2000} step={1} defaultValue={e.hours || ''} onBlur={(x) => { const h = Math.max(0, Number(x.target.value) || 0); if (h !== e.hours) void all.act([[e, { hours: h }]]) }} className={inputClass} /></Field>
      </dl>
      <div>
        <p className="mb-1 text-[12px] text-[var(--text-dim)]">{a('Waits for')}</p>
        {before.length > 0 && <ul>{before.map((x) => <li key={x.key} className="flex items-center gap-1"><Small e={x} onOpen={onOpen} /><button type="button" aria-label={a('Does not wait for “{{name}}” any more', { name: x.title })} onClick={() => void all.act([[e, { after: e.after.filter((k) => k !== x.key) }]])} className={small}><X aria-hidden size={14} /></button></li>)}</ul>}
        {early && <p className="text-[13px] text-[var(--danger)]">{a('It begins before “{{name}}” ends.', { name: early.title })}</p>}
        <Wait e={e} all={all} />
      </div>
      {behind.length > 0 && <IfLate e={e} all={all} behind={behind} onOpen={onOpen} />}
      {children}
    </div>
  )
}
function Small({ e, onOpen, right }: { e: Entry; onOpen: (key: string) => void; right?: ReactNode }) {
  const a = useA()
  return <button type="button" onClick={() => onOpen(e.key)} className={`flex-1 min-w-0 min-h-[var(--tap,36px)] sm:min-h-[28px] px-1 -mx-1 flex items-center gap-2 text-left text-[13px] rounded-[6px] hover:bg-[var(--surface-2)] ${ring}`}><ColIcon col={e.col} size={14} /><span className="flex-1 min-w-0 truncate" title={e.title}>{e.title}<span className="sr-only"> · {colText(a, e.col)}</span></span>{right ?? (e.due && <span className="shrink-0 text-[12px] tabular-nums text-[var(--text-dim)]">{dayText(e.due)}</span>)}</button>
}
/** What has to end before it. Its day goes behind when it has to. */
function Wait({ e, all }: { e: Entry; all: All }) {
  const a = useA(), [q, setQ] = useState('')
  const list = (): Entry[] => { const s = q.trim().toLowerCase(); return all.entries.filter((x) => isOpen(x) && !e.after.includes(x.key) && (!s || x.title.toLowerCase().includes(s)) && mayWait(all.entries, e.key, x.key)).sort((x, y) => Number(y.projectId === e.projectId) - Number(x.projectId === e.projectId) || (x.due || '9').localeCompare(y.due || '9')).slice(0, 30) }
  const add = (x: Entry): void => {
    const late = x.due && (e.start || e.due) && (e.start || e.due) <= x.due, from = addDays(x.due || all.today, 1), long = e.start && e.due ? Math.round((Date.parse(e.due) - Date.parse(e.start)) / 864e5) : 0
    void all.act([[e, { after: [...e.after, x.key], ...(late ? { ...(e.start ? { start: from } : {}), due: addDays(from, long) } : {}) }]], late ? a('“{{name}}” goes behind: {{day}}.', { name: e.title, day: dayText(addDays(from, long)) }) : undefined)
  }
  return (
    <Pop label={a('Waits for')} width={330} button={({ toggle, ref, open }) => <Quiet2 r={ref} onClick={() => { setQ(''); toggle() }} open={open}>{e.after.length ? a('Add another') : a('Choose what goes before')}</Quiet2>}>
      {(close) => <div><div className="p-2 border-b border-[var(--border)]"><input data-autofocus value={q} onChange={(x) => setQ(x.target.value)} onKeyDown={(x) => { const one = x.key === 'Enter' && !x.nativeEvent.isComposing && q.trim() && list()[0]; if (one) { x.preventDefault(); close(); setQ(''); add(one) } }} placeholder={a('Search')} aria-label={a('Search')} className={inputClass} /></div>
        <ul className="py-1 px-3">{list().map((x) => <li key={x.key} className="flex"><Small e={x} onOpen={() => { close(); setQ(''); add(x) }} /></li>)}{!list().length && <li className="py-2 text-[13px] text-[var(--text-dim)]">{a('Nothing else is open.')}</li>}</ul></div>}
    </Pop>
  )
}
const Quiet2 = ({ r, onClick, open, children }: { r: React.RefObject<HTMLButtonElement>; onClick: () => void; open: boolean; children: ReactNode }) => <button ref={r} type="button" aria-expanded={open} onClick={onClick} className={`h-[var(--tap,38px)] sm:h-[34px] px-3 rounded-[8px] bg-[var(--soft)] text-[13px] font-medium hover:bg-[var(--soft-2)] ${ring}`}>{children}</button>

/** "What is late if the structure is late?" */
function IfLate({ e, all, behind, onOpen }: { e: Entry; all: All; behind: readonly Entry[]; onOpen: (key: string) => void }) {
  const a = useA(), [days, setDays] = useState(7), list = useMemo(() => lateIf(all.entries, e.key, days), [all.entries, e.key, days]), now = new Map(list.map((x) => [x.entry.key, x]))
  const weeks = [1, 3, 7, 14, 30], length = new Intl.NumberFormat(wsLocale(), { style: 'unit', unit: 'day', unitDisplay: 'long' }), choose = <select aria-label={a('How late')} value={days} onChange={(x) => setDays(Number(x.target.value))} className={`h-[var(--tap,38px)] sm:h-[28px] px-1.5 rounded-[6px] border border-[var(--border-control)] bg-transparent text-[13px] ${ring}`}>{weeks.map((n) => <option key={n} value={n}>{length.format(n)}</option>)}</select>
  return (
    <div data-testid="if-late">
      <p className="mb-1 flex flex-wrap items-center gap-1.5 text-[13px]">{a('If this is late by')} {choose}</p>
      <ul>{behind.map((x) => { const m = now.get(x.key); return <li key={x.key} className="flex"><Small e={x} onOpen={onOpen} right={<span className="shrink-0 text-[12px] tabular-nums">{m ? <span className="text-[var(--danger)]">{dayText(m.was)} → {dayText(m.now)}</span> : <span className="text-[var(--text-dim)]">{x.due ? a('stays on {{day}}', { day: dayText(x.due) }) : a('No day')}</span>}</span>} /></li> })}</ul>
    </div>
  )
}

// ── Conversation and history ──────────────────────────────────────────────────

/** Only the messages that were not there: the lists are only added to. */
const fresh = (was: readonly Message[], l: readonly Message[]): Message[] => { const had = new Set(was.map((m) => m.id)); return l.filter((m) => !had.has(m.id)) }
function Talk({ e, all }: { e: Entry; all: All }) {
  const a = useA(), i = issueIn(e), w = workIn(e), d = deliveryIn(e), [bad, setBad] = useState(false), names = all.people.filter((p) => p.id !== ME).map((p) => p.name)
  const messages = useMemo(() => (i ? issueMessages(i) : w ? workMessages(w, all.nameAt) : d?.handover?.messages ?? []), [i, w, d, all.nameAt])
  const change = async (l: Message[]): Promise<boolean> => {
    const add = fresh(messages, l), said = (ok: boolean): boolean => { setBad(!ok); return ok }; if (!add.length) return true
    return said(!!(await addTalk(e, add, { me: all.me, commit: all.work.commit })))
  }
  return <>
    <Threads key={e.key} under={(id) => { const c = i?.comments.find((x) => x.guid === id); return c && (c.changed || c.editedBy) ? <Suspense fallback={null}><ChangedBy c={c} /></Suspense> : null }} draftOf={e.key} messages={messages} me={all.me} people={names} onChange={change} before={all.me ? undefined : <Name all={all} />} />
    <Writing id={i?.guid ?? e.key} />
    {bad && <p role="alert" className="mt-2 text-[13px] text-[var(--danger)]">{a('It was not saved: this browser has no room left.')}</p>}
  </>
}
/** Asked when it is needed: what is written says who wrote it. */
export function Name({ all }: { all: All }) {
  const a = useA(), [s, setS] = useState('')
  return <form className="space-y-2" onSubmit={(x) => { x.preventDefault(); if (s.trim()) all.setMe(s) }}><p className="text-[13px] text-[var(--text-dim)]">{a('To write here, say who you are.')}</p><PersonField me={s} setMe={setS} /><Quiet type="submit" disabled={!s.trim()}>{a('Save')}</Quiet></form>
}

const person = (who: string): readonly [string, { kind: 'person'; who: string }] => [who, { kind: 'person', who }]
/** After the name of who did it. */
const low = (s: string): string => s.charAt(0).toLocaleLowerCase(wsLocale()) + s.slice(1)
interface Step { at: string; who: string; text: string; /** Of an issue: it may have come in a file, or have the words that were before. */ e?: Event; /** Of a task. */ t?: WorkEvent }
/** What the thing does not say by itself: deleted and brought back, from the history of its project, and who put it in the project where it is. */
function went(e: Entry, a: At, name: All['nameAt']): Step[] {
  const x = issueIn(e) ?? workIn(e); if (!x) return []
  const key = 'guid' in x ? `i-${x.guid}` : `t-${x.created}`, l = loadLog().flatMap((g): Step[] => (g.thing !== key ? [] : /_deleted$/.test(g.type) ? [{ at: g.at, who: g.by, text: a('deleted it') }] : /_back$/.test(g.type) ? [{ at: g.at, who: g.by, text: a('brought it back') }] : []))
  // Brought back is written in the thing as a move too, at the same moment.
  const at = homeAt(x), by = homeBy(x), told = at && !l.some((s) => Math.abs(Date.parse(s.at) - Date.parse(at)) < 5000)
  return told && by ? [...l, { at, who: name(by, at), text: a('put it in {{where}}', { where: e.project || a('No project') }) }] : l
}
function steps(e: Entry, a: At, name: All['nameAt'], s: ReturnType<typeof useS>['s'], b: Say): Step[] {
  const i = issueIn(e), w = workIn(e), d = deliveryIn(e)
  if (d) return (d.handover?.history ?? []).map((x) => ({ at: x.at, who: x.by, text: (x.what === 'ok' ? a('says it is right') : x.what === 'back' ? a('sent it back') : a('put it in {{where}}', { where: standText(a, x.what) })) + (x.why ? `: ${x.why}` : '') }))
  if (i) return [...(i.said ?? []).map((x) => ({ at: x.at, who: x.by, text: low(whatText(s, x)) + (x.note ? `: “${x.note}”` : '') })), ...once(i.events).map((x) => ({ at: x.at, who: x.by, e: x, text: x.what === 'created' ? a('wrote it') : x.what === 'imported' ? `${a('brought it from a BCF')}${x.to ? `: ${x.to}` : ''}` : x.what === 'status' ? a('put it in {{where}}', { where: x.to === 'open' ? colText(a, 'todo') : x.to === 'in_progress' ? colText(a, 'doing') : colText(a, 'done') }) : x.what === 'assignee' ? (x.to ? a('gave it to {{who}}', { who: x.to }) : a('left it to nobody')) : x.what === 'due' ? (x.to ? a('set the day: {{day}}', { day: dayText(x.to) }) : a('took the day away')) : textChange(b, x) ?? a('changed how urgent it is') }))].sort((x, y) => x.at.localeCompare(y.at))
  return once(w?.events ?? []).filter((x) => x.what !== 'comment').map((x) => ({ at: x.at, who: name(x.who, x.at), t: x, text: (x.what === 'title' || x.what === 'text' ? textChange(b, { at: x.at, /* By the same name that `of` has: the words of one person in two windows are not of two people. */ by: name(x.who, x.at), what: x.what === 'title' ? 'title' : 'description', was: x.was, of: x.of }) ?? '' : x.what === 'created' ? a('wrote it') : x.what === 'assigned' ? a('gave it to {{who}}', { who: name(x.to ?? '', x.at) }) : x.what === 'unassigned' ? a('took it from {{who}}', { who: name(x.to ?? '', x.at) }) : x.what === 'state' ? a('put it in {{where}}', { where: colText(a, x.to === 'open' ? 'todo' : x.to as 'doing') }) : x.what === 'due' ? (x.to ? a('set the day: {{day}}', { day: dayText(x.to) }) : a('took the day away')) : x.what === 'requested' ? a('asked {{who}} to look at it', { who: name(x.to ?? '', x.at) }) : x.what === 'approved' ? a('says it is right') : x.what === 'changes' ? a('sent it back') : a('published it')) + (x.body ? `: ${x.body}` : '') }))
}
const allSteps = (...x: Parameters<typeof steps>): Step[] => { const l = went(x[0], x[1], x[2]); return l.length ? [...steps(...x), ...l].sort((p, q) => p.at.localeCompare(q.at)) : steps(...x) }
function History({ e, all }: { e: Entry; all: All }) {
  const a = useA(), b = useE(), i = issueIn(e), w = workIn(e), { s } = useS(), [open, setOpen] = useState(false), l = useMemo(() => (open ? allSteps(e, a, all.nameAt, s, b).reverse() : []), [open, e, a, all.nameAt, s, b]), n = deliveryIn(e)?.handover?.history.length ?? issueIn(e)?.events.length ?? workIn(e)?.events.filter((x) => x.what !== 'comment').length ?? 0
  if (!n) return null
  return (
    <div className="mt-5">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className={`${link} !text-[var(--text-dim)]`}><ChevronRight aria-hidden size={14} className={open ? 'rotate-90' : ''} />{a('What has happened')}</button>
      {open && <ol className="mt-1 space-y-1.5 text-[12px] text-[var(--text-dim)]">{l.map((x, k) => <li key={k} className="[overflow-wrap:anywhere]"><span className="text-[var(--text)]">{x.e?.file ? eventWho(b, x.e) : x.who ? <What of={{ kind: 'person', who: x.who }}>{x.who}</What> : a('Somebody')}</span> {x.text} · {dayText(x.at)} {i && x.e && mayChange(e.projectId) && <PutBack issue={i} event={x.e} onPress={() => void changeIssue(i.guid, (y) => putBack(y, x.e!, all.me))} />}{w && x.t?.was && (x.t.what === 'title' || x.t.what === 'text') && (x.t.what === 'title' ? w.title : w.body) !== x.t.was && mayChange(e.projectId) && <button type="button" data-testid="put-back" onClick={() => void all.work.commit((l) => putBackWork(l, w.n, x.t!))} className={`${link} !text-[12px]`}>{b('Put it back')}</button>}</li>)}</ol>}
    </div>
  )
}
