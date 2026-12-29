// Writing something new: what it is, whose and for when. The rest can wait, and
// what is usual in this team is one press away.

import { everyText } from './Every'
import { useEffect, useMemo, useRef, useState } from 'react'
import { CalendarDays, ChevronRight, FolderClosed, Paperclip, UserPlus, UserRound, X } from 'lucide-react'
import AboutOf from '../issues/AboutOf'
import { AskName, Lacks } from '../issues/shared'
import { usePaidLive } from '../../../../hooks/usePaidQuery'
import { dayUsually, notExample, onlyProject, projectUsually, whoUsually } from '../../../../lib/workspace/suggest/history'
import { counted } from '../../../../lib/workspace/suggest/memory'
import { understand, type Part } from '../../../../lib/workspace/suggest/understand'
import { isBare, KINDS, ME, type Kind } from '../../../../lib/workspace/work/work-all'
import { endHalf, half, writeHalf } from './half'
import { dueText as dayText } from '../../dates'
import { hoursText } from '../../hours/data'
import { useH } from '../../hours/strings'
import { wsLocale } from '../../i18n'
import { Dialog, Field, inputClass, Primary, Quiet } from '../../ui'
import { isSiteOn } from '../../../../lib/evidence/flag'
import { bring } from '../../attach/bring'
import { useF } from '../../attach/strings'
import HelpButton from '../../help/HelpButton'
import NewVersion from '../round/NewVersion'
import { useR } from '../round/strings'
import { chainText } from '../round/words'
import type { All } from './data'
import { JobFields, jobTitle, useSets, type JobValue } from './Job'
import { make as write } from './make'
import { DayPick, KindIcon, kindText, ring, WhoPick } from './pick'
import { Hint, Usually } from './Hint'
import { withNew } from './Quick'
import { Asks, partDays } from './Read'
import Track, { part as choice } from '../../kit/Track'
import { LookOnly, useMay } from '../../together/may'
import { OnlyYours } from '../../together/OutLine'
import { useA, type At } from './strings'

const ask = (a: At, k: Kind): string => (k === 'problem' ? a('What is wrong') : k === 'question' ? a('What you want to know') : a('What has to be done'))

const NOBODY: string[] = []

export default function New({ all, project, kind: first = 'task', onClose, onMade }: { all: All; project?: string; kind?: Kind; onClose: () => void; onMade: (key: string | null) => void }) {
  // What was half written the last time, also after a reload.
  const [was] = useState(half), [back, setBack] = useState(!!was && !was.now)
  const a = useA(), ht = useH(), [kind, setKind] = useState<Kind>(was?.kind ?? first), [line, setLine] = useState(was?.line ?? ''), [who, setWho] = useState<string[]>(was?.who ?? []), [due, setDue] = useState(was?.due ?? ''), [text, setText] = useState(was?.text ?? ''), [busy, setBusy] = useState(false), [bad, setBad] = useState(false)
  const [projectId, setProject] = useState(project ?? was?.projectId ?? onlyProject(all.projects))
  // Chosen now, kept in the project once there is something to hang them on.
  const f = useF(), [files, setFiles] = useState<readonly File[]>([]), pick = useRef<HTMLInputElement>(null), [homeless, setHomeless] = useState(false), [its, setIts] = useState<{ at: string; models: string[] }>(was?.its ?? { at: '', models: [] })
  const field1 = useRef<HTMLInputElement>(null), live = usePaidLive(), sets = useSets(), [job, setJob] = useState<JobValue | null>(was?.job ?? null), [takes, setTakes] = useState(was?.takes), [from, setFrom] = useState(was?.start), [off, setOff] = useState(was?.off), [picks, setPicks] = useState<ReadonlySet<string>>(new Set())
  useEffect(() => { writeHalf(line.trim() || text.trim() ? { kind, line, who, due, text, projectId, job, takes, start: from, off, its } : null) }, [kind, line, who, due, text, projectId, job, takes, from, off, its])
  const again = (): void => { setBack(false); setKind(first); setLine(''); setWho([]); setDue(''); setText(''); setJob(null); setTakes(undefined); setFrom(undefined); setOff(undefined); setIts({ at: '', models: [] }); setPicks(new Set()); setSet({ who: false, due: false, project: false }); requestAnimationFrame(() => field1.current?.focus()) }
  const drop = (): void => { endHalf(); onClose() }, made = (key: string | null): void => { endHalf(); onMade(key) }
  // The title of a job on the rules writes itself while nobody has written another.
  const setWork = (v: JobValue | null): void => { if (!line || (job && line === jobTitle(a, job))) setLine(v ? jobTitle(a, v) : ''); setJob(v) }
  // "Look at the ducts thursday Marta": what is understood is seen in its place.
  const [set, setSet] = useState({ who: !!was?.who.length, due: !!was?.due, project: !!was?.projectId }), locale = wsLocale(), [met, setMet] = useState<readonly string[]>([]), u = useMemo(() => understand(line, { people: withNew(all.people, met), projects: all.projects, locale, takes, picks, off: new Set(off) }), [line, all.people, met, all.projects, locale, takes, picks, off])
  const said = { who: u.parts.flatMap((p) => (p.kind === 'who' ? [p.who] : [])), due: u.parts.flatMap((p) => (p.kind === 'day' ? [p.day] : []))[0] ?? '', project: u.parts.flatMap((p) => (p.kind === 'project' ? [p.project] : []))[0] ?? '', labels: u.parts.flatMap((p) => (p.kind === 'label' ? [p.label] : [])), high: u.parts.some((p) => p.kind === 'high'), hours: u.parts.flatMap((p) => (p.kind === 'hours' ? [p.hours] : []))[0], every: kind === 'problem' ? undefined : u.parts.flatMap((p) => (p.kind === 'every' ? [p] : []))[0] }
  // What was chosen by hand is not changed by what is typed after.
  const whose = set.who ? who : said.who.length ? said.who : u.newcomer || u.asks.some((p) => p.kind === 'who') ? NOBODY : who, day = set.due ? due : said.due || said.every?.day || due || (said.every ? all.today : ''), at = set.project ? projectId : said.project || projectId, title = u.title.trim(), part = u.parts.find((p): p is Extract<Part, { kind: 'day' }> => p.kind === 'day'), start = set.due ? from : part?.start
  /** Already said, by hand or in the line: it is not asked, and nothing usual is offered over it. */
  const given = new Set<Part['kind']>([...(set.who ? ['who' as const] : []), ...(set.due ? ['day' as const] : []), ...(set.project ? ['project' as const] : [])]), over = (k: Part['kind']): boolean => !given.has(k) && u.wrote.has(k), example = !!all.projects.find((p) => p.id === at)?.example
  const list = useMemo(() => counted(notExample(all.entries, all.projects, example ? at : '')), [all.entries, all.projects, example, at]), like = { projectId: at, kind, title, labels: said.labels }, key = [at, kind, title, said.labels.join()].join('|')
  const usual = useMemo(() => ({ who: whoUsually(list, like, all.today), day: dayUsually(list, like, all.today), project: projectUsually(list, title, all.today) }), [list, key, all.today]) // eslint-disable-line react-hooks/exhaustive-deps
  // A problem keeps a name that others read: given to me with no name, it would be of nobody.
  const [tried, setTried] = useState(false), nameless = kind === 'problem' && whose.includes(ME) && !all.me
  const may = useMay(at), shut = !(kind === 'problem' ? may.raise : may.change)
  const make = async (): Promise<void> => {
    if (!title || busy || shut) return
    if (files.length && !at) { setHomeless(true); return }
    if (nameless) { setTried(true); return }
    setBusy(true); setBad(false)
    const done = await write(all, { kind, title, text, who: whose, due: day, projectId: at, labels: said.labels, high: said.high, hours: said.hours, start, every: said.every?.every, more: kind === 'task' && job ? job : {}, ...(kind === 'problem' && its.at === at && its.models.length ? { about: { models: its.models } } : {}) }).catch(() => null)
    setBusy(false)
    if (done) { if (files.length && done.spot) bring(at, done.spot, files); made(done.key) } else setBad(true)
  }
  return (
    <Dialog title={a('New')} onClose={onClose} footer={<><Quiet onClick={drop}>{a('Cancel')}</Quiet>{kind !== 'delivery' && <Primary disabled={!title || busy || shut} onClick={() => void make()}>{a('Save')}</Primary>}</>}>
      <form onSubmit={(e) => { e.preventDefault(); void make() }} className="space-y-4">
        {back && <p role="status" className="flex flex-wrap items-center gap-x-2 text-[13px] text-[var(--text-dim)]">{a('This is what you were writing.')}<button type="button" onClick={again} className={`min-h-[var(--tap,36px)] sm:min-h-[28px] underline underline-offset-4 rounded-[6px] ${ring}`}>{a('Start again')}</button></p>}
        <Track wide role="radiogroup" aria-label={a('Kind')}>
          {KINDS.map((k) => <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => setKind(k)} data-on={kind === k} className={choice(kind === k)}>{kindText(a, k)}</button>)}
        </Track>
        {shut && <LookOnly project={at} thing="" />}<OnlyYours project={at} />
        {kind === 'delivery' ? <Versions all={all} project={at} onPick={onMade} onClose={onClose} /> : <>
        <Field help="quick-line" label={ask(a, kind)}><input ref={field1} autoFocus value={line} maxLength={200} onChange={(e) => setLine(e.target.value)} className={inputClass} /></Field>
        {u.newcomer && !set.who && <p className="!mt-2"><Hint icon={UserPlus} text={a('Give it to {{name}}', { name: u.newcomer })} onClick={() => { setMet([...met, u.newcomer!]); setPicks(new Set([...picks, `who:${u.newcomer!}`])); field1.current?.focus() }} /></p>}
        {(u.asks.some((p) => !given.has(p.kind)) || u.notes.length > 0) && <p className="!mt-2 flex flex-wrap items-center gap-1.5"><Asks u={u} not={given} person={all.name} project={(id) => all.projects.find((p) => p.id === id)?.name ?? ''} onPick={(id) => { setPicks(new Set([...picks, id])); field1.current?.focus() }} /></p>}
        {kind === 'task' && (job ? <JobFields sets={sets} value={job} onChange={setWork} onNone={() => setWork(null)} /> : sets.length > 0 && <span data-help-host className="!mt-1.5 flex items-center gap-1"><button type="button" onClick={() => setWork({ job: { do: 'fix', of: 'rules' }, links: [] })} className={`inline-flex items-center gap-1.5 min-h-[var(--tap,36px)] sm:min-h-[28px] text-left text-[13px] text-[var(--text-dim)] hover:underline rounded-[6px] ${ring}`}><ChevronRight aria-hidden size={14} className="shrink-0" />{a('It is about rules')}</button><HelpButton id="ids" name="IDS, EIR, BCF" /></span>)}
        {(said.labels.length > 0 || said.high || said.hours || said.every || start || (!set.due && part?.made)) && title && <p aria-live="polite" className="!mt-1.5 text-[12px] text-[var(--text-dim)]">{[`“${title}”`, said.labels.map((l) => `#${l}`).join(' '), said.high && a('Urgent'), (start || (!set.due && part?.made)) && partDays({ day, start, made: set.due ? undefined : part?.made }), said.hours && a('It takes {{n}}', { n: hoursText(ht, said.hours) }), said.every && everyText(a, said.every.every)].filter(Boolean).join(' · ')}</p>}
        <div className="grid sm:grid-cols-2 gap-x-3 gap-y-4">
          <div><p className="mb-1 text-[12px] text-[var(--text-dim)]">{a('Who')}</p><WhoPick wide value={whose} onChange={(v) => { setWho(v); setSet({ ...set, who: true }) }} all={all} single={kind === 'problem'} hand label={a('Who')} about={like} />
            {kind === 'problem' && whose.includes(ME) && <AskName me={all.me} setMe={all.setMe} className="mt-2">{tried && nameless && <p className="mt-1 text-[12px]"><Lacks>{a('Write your name here: it says who wrote this.')}</Lacks></p>}</AskName>}
            {!whose.length && !over('who') && usual.who.length > 0 && <p className="mt-2 flex flex-wrap items-center gap-1.5"><Usually />{usual.who.map((h) => <Hint key={h.value} icon={UserRound} text={all.name(h.value)} n={h.n} of={h.of} onClick={() => { setWho([h.value]); setSet({ ...set, who: true }) }} />)}</p>}</div>
          <div><p className="mb-1 text-[12px] text-[var(--text-dim)]">{a('Day')}</p><DayPick wide value={day} onChange={(v) => { setDue(v); setFrom(undefined); setSet({ ...set, due: true }) }} all={all} label={a('Day')} />
            {!day && !over('day') && usual.day && <p className="mt-2 flex flex-wrap items-center gap-1.5"><Usually /><Hint icon={CalendarDays} text={dayText(usual.day.value)} n={usual.day.n} of={usual.day.of} days={usual.day.days} onClick={() => { setDue(usual.day!.value); setSet({ ...set, due: true }) }} /></p>}</div>
          {all.projects.length > 0 && <Field label={a('Project')} className="sm:col-span-2"><select value={at} onChange={(e) => { setProject(e.target.value); setSet({ ...set, project: true }) }} className={inputClass}><option value="">{a('No project')}</option>{all.projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>}
          {kind === 'problem' && at && isSiteOn() && <AboutOf className="sm:col-span-2 -mt-2" project={all.projects.find((p) => p.id === at)!} value={its.at === at ? its.models : []} onChange={(models) => setIts({ at, models })} />}
          {!at && !over('project') && usual.project && all.projects.some((p) => p.id === usual.project!.value) && <p className="sm:col-span-2 -mt-2 flex flex-wrap items-center gap-1.5"><Usually /><Hint icon={FolderClosed} text={all.projects.find((p) => p.id === usual.project!.value)!.name} n={usual.project.n} of={usual.project.of} onClick={() => { setProject(usual.project!.value); setSet({ ...set, project: true }) }} /></p>}
          {live && !at && whose.some((w) => w !== ME) && <p role="status" className="sm:col-span-2 -mt-1 text-[12px] text-[var(--warn)]">{a('Without a project it stays in this browser: choose one and the others see it.')}</p>}
        </div>
        <Field label={a('What it is about')}><textarea value={text} rows={3} maxLength={5000} onChange={(e) => setText(e.target.value)} className={`${inputClass} !h-auto py-2`} /></Field>
        {isSiteOn() && all.projects.length > 0 && <div data-testid="new-files">
          {files.length > 0 && <ul className="mb-2 m-0 p-0 list-none">{files.map((x, k) => <li key={`${x.name}${k}`} className="flex items-center gap-1 text-[13px]"><span className="min-w-0 flex-1 truncate">{x.name}</span><button type="button" aria-label={f('Take it off: {{place}}', { place: x.name })} onClick={() => setFiles(files.filter((_, j) => j !== k))} className={`shrink-0 grid place-items-center w-[44px] h-[44px] sm:w-[28px] sm:h-[28px] rounded-[8px] text-[var(--text-dim)] hover:text-[var(--text)] ${ring}`}><X aria-hidden size={15} /></button></li>)}</ul>}
          <Quiet className="!h-[44px] sm:!h-[34px]" onClick={() => pick.current?.click()}><Paperclip aria-hidden size={14} />{f('Attach files')}</Quiet>
          <input ref={pick} type="file" multiple className="sr-only" tabIndex={-1} aria-hidden data-testid="new-files-input" onChange={(e) => { const l = [...(e.target.files ?? [])]; e.target.value = ''; setFiles([...files, ...l]) }} />
          {files.length > 0 && !at && <p role={homeless ? 'alert' : undefined} className={`mt-1.5 text-[13px] ${homeless ? 'text-[var(--danger)]' : 'text-[var(--text-dim)]'}`}>{f('Files are kept in a project. Which one is this of?')}</p>}
        </div>}
        </>}
        {bad && <p role="alert" className="text-[13px] text-[var(--danger)]">{a('It was not saved: this browser has no room left.')}</p>}
        <button type="submit" hidden />
      </form>
    </Dialog>
  )
}

/** A delivery is a version: one that is here and says nothing yet, or a new file. */
function Versions({ all, project, onPick, onClose }: { all: All; project: string; onPick: (key: string) => void; onClose: () => void }) {
  const a = useA(), r = useR(), list = useMemo(() => all.entries.filter((e) => isBare(e) && (!project || e.projectId === project)).sort((x, y) => (x.created < y.created ? 1 : -1)).slice(0, 6), [all.entries, project])
  return (
    <div className="space-y-4">
      {list.length > 0 && <div><p className="mb-1 text-[12px] text-[var(--text-dim)]">{a('Say what changes in one that is here')}</p>
        <ul className="k-rows">{list.map((e) => <li key={e.key}><button type="button" onClick={() => onPick(e.key)} className={`w-full min-h-[44px] flex items-center gap-2 text-left text-[13px] rounded-[6px] hover:bg-[var(--surface-2)] ${ring}`}><KindIcon kind="delivery" size={16} /><span className="flex-1 min-w-0 truncate">{[e.title, 'delivery' in e.of && chainText(r, e.of.project, e.of.delivery)].filter(Boolean).join(' · ')}</span><span className="text-[12px] text-[var(--text-dim)]">{dayText(e.created)}</span></button></li>)}</ul></div>}
      {/* What comes next is asked by the round itself, over the page. */}
      <div onChange={() => setTimeout(onClose, 0)}><p className="mb-1.5 text-[12px] text-[var(--text-dim)]">{list.length ? a('Or bring a new file') : a('Bring its file')}</p><NewVersion into={project || undefined} quiet={list.length > 0} /></div>
    </div>
  )
}
