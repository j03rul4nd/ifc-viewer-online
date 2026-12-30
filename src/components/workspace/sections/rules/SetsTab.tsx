// ─── My rules ────────────────────────────────────────────────────────────────
// First the sets, to find one. Inside one: its rules, and next to them what
// people say, what changed and where it is used. One thing to do at a time, said
// by the state it is in.

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { ChevronDown, ChevronLeft, MessageSquare, MoreHorizontal, Plus, Search } from 'lucide-react'
import { dataOfRule } from '../../../../lib/workspace/what/about'
import { dataSentence } from '../../../../lib/workspace/what/words'
import What from '../../what/What'
import { wsLocale } from '../../i18n'
import type { EirRule } from '../../../../lib/eir/eir-types'
import { useFits } from '../../useFits'
import { inForce, projectsUsing, ruleSetCheck, usable } from '../../../../lib/workspace/rules/store'
import { mayChange } from '../../../../lib/workspace/live/together'
import { useSigners, Whose } from './Whose'
import { beforeOf, partsChanged, backToDraft, cleanTags, copySet, filterSets, newsFor, oldComments, openOf, setWithdrawn, stateOf, tagsOf, takeNews, type SetState } from '../../../../lib/workspace/rules/team'
import { openThreads, start, type Message } from '../../../../lib/workspace/threads/model'
import { useW } from '../../clean/strings'
import { idsWrongText } from '../projects/ids-words'
import { useJ } from '../projects/strings'
import { changeProjects, useOwnProjects } from '../../../../lib/workspace/projects/store'
import UseNew from './UseNew'
import { OtherRulesOf } from '../round/OtherRules'
import { updateProject } from '../../../../lib/workspace/projects/model'
import { localDate } from '../../../../lib/site/local-date'
import ExampleHere from '../../first/ExampleHere'
import { Banner, Danger, Dialog, Dot, Empty, Field, inputClass, notifyNav, Primary, Quiet, Tabs } from '../../ui'
import { MenuItem, Pop } from '../../Pop'
import { Chips } from '../../Chips'
import { Threads } from '../../Threads'
import { dayText } from '../../dates'
import { GiveLink, Impact } from './AdvancedRules'
import { beside } from './beside'
import { useR } from './rules-i18n'
import RuleForm from './RuleForm'
import { useOutcomes } from './ask-results'
import { useRoundOn } from '../round/on'
import Result from './Result'
import { specOf } from './whole-rule'
import { approveLatest, diffRules, editRules, exportSetIds, IdsFileError, importIdsFile, latest, newSet, putRule, submitForReview, type RuleSet, type RuleSetVersion } from './rules-lib'
import type { ModelElements } from './model-elements'
import CopyLink from '../../links/CopyLink'
import { Only } from '../../together/may'

type R = ReturnType<typeof useR>
const STATE: Record<SetState, string> = { draft: 'Draft', review: 'To review', approved: 'Approved', withdrawn: 'Out of use' }
const COLOR: Record<SetState, string> = { draft: 'var(--text-faint)', review: 'var(--warn)', approved: 'var(--ok)', withdrawn: 'var(--text-faint)' }
/** Asked by a client and kept by one person: they can be used, and nobody has approved them. */
const READY = 'Ready to use'
const stamp = (s: RuleSet): string => `${latest(s).version}|${latest(s).status}`
const versionText = (st: SetState, v: RuleSetVersion): string => (st === 'approved' && !v.approvedBy ? READY : STATE[st])
export const SETS_TEXTS: string[] = [...Object.values(STATE), READY]
/** Until there are more, a search is one more thing to look at. */
const FEW = 5

export interface SetsProps {
  library: RuleSet[]; setLibrary: (f: (l: RuleSet[]) => RuleSet[]) => void; addSet: (s: RuleSet) => boolean
  open: string | undefined; setOpen: (id: string | undefined) => void; describe: (r: EirRule) => string
  person: string; setPerson: (s: string) => void; model: ModelElements | null; bar: ReactNode; onAsk: () => void
  /** The company has more, and it could not be read. */ unknown?: boolean; /** They are the ones of the company, on its server. */ shared?: boolean
  /** Of a company, with its answer or without it: how it has each one, or null. Absent: there is no company. */ there?: (id: string) => RuleSet | null; /** This person may write them and approve them. */ may?: boolean
}

export function SetsTab(p: SetsProps) {
  const s = p.open ? p.library.find((x) => x.id === p.open) : undefined
  return s ? <OneSet key={s.id} {...p} s={s} /> : <AllSets {...p} />
}

function save(name: string, xml: string): void {
  const url = URL.createObjectURL(new Blob([xml], { type: 'application/xml' })), a = document.createElement('a')
  a.href = url; a.download = `${name.replace(/[\\/:*?"<>|]+/g, '-')}.ids`; a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

// ── All of them ──────────────────────────────────────────────────────────────

function AllSets({ library, there, may = true, addSet, setOpen, describe, person, onAsk, unknown }: SetsProps) {
  const r = useR(), w = useW(), projects = useOwnProjects().filter((x) => !x.archived)
  const [q, setQ] = useState(''), [state, setState] = useState<SetState | ''>(''), [tag, setTag] = useState(''), [project, setProject] = useState(''), [problem, setProblem] = useState<string | null>(null)
  const file = useRef<HTMLInputElement>(null), j = useJ()
  const only = useMemo(() => { const c = projects.find((x) => x.id === project)?.check; return project ? new Set(c?.kind === 'ids' && c.set ? [c.set.id] : []) : undefined }, [project, projects])
  const shown = useMemo(() => filterSets(library, { q, tag, ...(state ? { state } : {}), ...(only ? { only } : {}) }, describe), [library, q, tag, state, only, describe]), tags = useMemo(() => tagsOf(library), [library])
  const today = localDate(), many = library.length > FEW || library.some((s) => s.withdrawn)
  async function onFile(f: File | undefined): Promise<void> {
    if (!f) return
    setProblem(null)
    try { if (!addSet((await importIdsFile(f, person.trim(), today)).set)) setProblem(r('Not saved: this browser has no storage left.')) } catch (e) { setProblem(idsWrongText(j, e instanceof IdsFileError ? e.wrong : { why: 'unknown' })) }
  }
  const add = (
    <Pop label={r('New')} align="end" button={({ toggle, ref, open }) => <button ref={ref} type="button" aria-expanded={open} onClick={toggle} className="ws-press inline-flex h-[var(--tap,38px)] items-center gap-1.5 rounded-[8px] bg-[var(--accent)] px-3.5 text-[13px] font-medium text-[var(--accent-contrast)] hover:brightness-90 sm:h-[34px]"><Plus size={15} aria-hidden />{r('New')}</button>}>
      {(close) => <>
        <MenuItem onClick={() => { close(); onAsk() }}>{r('From what a client asks')}</MenuItem>
        <MenuItem onClick={() => { close(); file.current?.click() }}>{r('From an IDS file')}</MenuItem>
        <MenuItem onClick={() => { close(); addSet(newSet(r('My rules'), '', person.trim(), today, '')) }}>{r('Blank')}</MenuItem>
      </>}
    </Pop>
  )
  const pick = `${inputClass} !w-auto max-w-[190px]`
  return (
    <div>
      <input ref={file} type="file" accept=".ids,.xml" className="sr-only" tabIndex={-1} aria-label={r('From an IDS file')} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; void onFile(f) }} />
      {problem && <p role="alert" className="mb-3 text-[12.5px] text-[var(--danger)]">{problem}</p>}
      {!library.length && unknown ? <div className="flex flex-wrap items-center justify-end gap-2">{add}</div> : !library.length ? <><Empty title={r('You have no rules yet')} body={r('Start with the document your client sent, or tick what they usually ask.')} action={<><Primary onClick={onAsk}>{r('Start')}</Primary><Quiet onClick={() => file.current?.click()}>{w('Open a file of rules (IDS)')}</Quiet></>} /><ExampleHere place="rules" /></> : <>
        <div className="mb-4 flex flex-wrap items-center gap-2">
          {many ? <>
            <Find value={q} onChange={setQ} label={r('Search by name, tag or what it checks')} />
            <select aria-label={r('State')} className={pick} value={state} onChange={(e) => setState(e.target.value as SetState | '')}><option value="">{r('Any state')}</option>{(Object.keys(STATE) as SetState[]).map((k) => <option key={k} value={k}>{r(STATE[k])}</option>)}</select>
            {tags.length > 0 && <select aria-label={r('Tag')} className={pick} value={tag} onChange={(e) => setTag(e.target.value)}><option value="">{r('Any tag')}</option>{tags.map((t) => <option key={t}>{t}</option>)}</select>}
            {projects.length > 0 && <select aria-label={r('Project')} className={pick} value={project} onChange={(e) => setProject(e.target.value)}><option value="">{r('Any project')}</option>{projects.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>}
          </> : <span className="flex-1" />}
          {add}
        </div>
        {!shown.length ? <p role="status" className="py-8 text-center text-[13px] text-[var(--text-dim)]">{r('None is like that.')} <button type="button" className="underline underline-offset-2" onClick={() => { setQ(''); setState(''); setTag(''); setProject('') }}>{r('See them all')}</button></p> : (
          <ul className="divide-y divide-[var(--border)] overflow-hidden rounded-[10px] border border-[var(--border)] bg-[var(--surface)]">
            {shown.map((s) => { const v = latest(s), has = there?.(s.id), st = has && stateOf(s) === 'approved' ? stateOf(has) : stateOf(s), n = openOf(s); return (
              <li key={s.id}><button type="button" onClick={() => setOpen(s.id)} className="flex w-full flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 text-left hover:bg-[var(--surface-2)]">
                <span className="min-w-0 flex-1 basis-[220px]">
                  <span className="block text-[14px] font-medium [overflow-wrap:anywhere]">{s.name}</span>
                  <TagList tags={s.tags} />
                </span>
                <span className="inline-flex items-center gap-1.5 text-[12.5px]"><Dot color={COLOR[st]} />{r(versionText(st, v))}{st === 'draft' && v.author && <span className="text-[var(--text-dim)]">· {v.author}</span>}</span>
                {there && !has && !may && <span className="text-[12px] text-[var(--text-dim)]">{r('Only on this computer')}</span>}
                <span className="text-[12.5px] tabular-nums text-[var(--text-dim)]">{r('{{n}} rules', { n: v.rules.length })}</span>
                {n > 0 && <span className="inline-flex items-center gap-1 text-[12.5px] tabular-nums text-[var(--text-dim)]" title={r('Open conversations')}><MessageSquare size={13} aria-hidden />{n}<span className="sr-only">{r('Open conversations')}</span></span>}
              </button></li>
            ) })}
          </ul>
        )}
      </>}
    </div>
  )
}

const TagList = ({ tags }: { tags?: string[] }): JSX.Element | null => (tags?.length ? <span className="mt-1 flex flex-wrap gap-1">{tags.map((t) => <span key={t} className="rounded-[5px] border border-[var(--border)] px-1.5 text-[11.5px] text-[var(--text-dim)]">{t}</span>)}</span> : null)
export function Find({ value, onChange, label }: { value: string; onChange: (s: string) => void; label: string }) {
  return <span className="relative min-w-0 flex-1 basis-[220px]"><Search size={14} aria-hidden className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--text-faint)]" /><input type="search" aria-label={label} placeholder={label} className={`${inputClass} !pl-8`} value={value} maxLength={100} onChange={(e) => onChange(e.target.value)} /></span>
}

// ── One of them ──────────────────────────────────────────────────────────────

type View = 'rules' | 'talk' | 'history' | 'projects'
type Asking = 'review' | 'approve' | 'changes' | 'copy' | 'delete' | 'tags' | 'use' | 'give' | 'news' | 'ids'

function OneSet({ s, shared, there, may = true, library, setLibrary, addSet, setOpen, describe, person, setPerson, model, bar }: SetsProps & { s: RuleSet }) {
  const r = useR(), { i18n } = useTranslation()
  const projects = useOwnProjects().filter((x) => !x.archived), used = projectsUsing(s.id, projects)
  const [view, setView] = useState<View>('rules'), [asking, setAsking] = useState<Asking | null>(null), [editing, setEditing] = useState<EirRule | 'new' | null>(null), [msg, setMsg] = useState<string | null>(null), [removed, setRemoved] = useState<RuleSet | null>(null), [given, setGiven] = useState<string[]>([])
  // Of a company, what its server has is what counts: an approval that is on its way is not one yet, and it is not read as one.
  const theirs = there?.(s.id) ?? null, good = usable(s, theirs, !!there), ok = good && inForce(good), fixed = !may && !!theirs, only = !!there && !theirs && !may, onWay = !!theirs && stateOf(s) === 'approved' && stateOf(theirs) !== 'approved', signers = useSigners(), alone = !!there && may && signers.known && !signers.names.length
  const cur = latest(s), st = onWay ? stateOf(theirs) : stateOf(s), by = onWay ? undefined : cur.approvedBy, me = person.trim(), today = localDate(), talk = useMemo(() => [...oldComments(s), ...(s.talk ?? [])], [s]), n = openOf(s)
  /** What was said of a state goes away with it: refused by the server, it is not approved any more. */
  const [as, setAs] = useState('')
  const put = (next: RuleSet): void => { setLibrary((l) => l.map((x) => (x.id === next.id ? next : x))); setMsg(null); setAs(''); setRemoved(null) }
  const say = (l: Message[]): void => put({ ...s, talk: l.filter((m) => !m.id.startsWith('old-')) })
  const people = useMemo(() => [...new Set(library.flatMap((x) => [...x.versions.flatMap((v) => v.author.split(', ')), ...(x.talk ?? []).map((m) => m.by)]).map((x) => x.trim()).filter((x) => x && x !== me))], [library, me])
  const news = useMemo(() => newsFor(s, library), [s, library]), close = (): void => setAsking(null)
  const keep = (rule: EirRule): void => { put(putRule(s, me, today, rule, '')); setEditing(null) }
  const drop = (id: string): void => { const was = s; put(editRules(s, me, today, (l) => l.filter((x) => x.id !== id), '')); setEditing(null); setRemoved(was) }
  const state = [r('Version {{v}}', { v: cur.version }), cur.author, dayText(cur.date), by && r('approved by {{name}}', { name: by })].filter(Boolean).join(' · ')
  const file = (v: RuleSetVersion): void => { if (v.rules.some((x) => x.except?.length)) setAsking('ids'); else save(s.name, exportSetIds(s, v)) }

  return (
    <div>
      <button type="button" onClick={() => setOpen(undefined)} className="ws-press mb-2 flex min-h-[32px] items-center gap-1 text-[13px] text-[var(--text-dim)] hover:text-[var(--text)]"><ChevronLeft size={15} aria-hidden />{r('My rules')}</button>
      <div className="mb-4 flex flex-wrap items-start gap-x-4 gap-y-3">
        <div className="min-w-0 flex-1 basis-[260px]">
          {fixed ? <h2 className="text-[20px] font-semibold leading-[1.35] [overflow-wrap:anywhere]">{s.name}</h2> : <SetName name={s.name} label={r('Name of the set')} onChange={(name) => put({ ...s, name })} />}
          <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[12.5px] text-[var(--text-dim)]"><Dot color={COLOR[st]} /><span className="font-medium text-[var(--text)]">{r(versionText(st, cur))}</span>· {state}</p>
          {s.from && <p className="mt-0.5 text-[12.5px] text-[var(--text-faint)]">{r('Copy of “{{name}}”, version {{v}}', { name: s.from.name, v: s.from.version })}</p>}
          <TagList tags={s.tags} />
          <Whose is={fixed ? 'read' : only ? 'only' : onWay ? 'on-way' : null} signers={signers} />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <CopyLink of={{ kind: 'rules', project: '', id: s.id }} name={s.name} facts={[r(versionText(st, cur))]} here={!shared || only} />
          {fixed || only ? ok && st !== 'withdrawn' && projects.some((p) => mayChange(p.id)) && <Primary onClick={() => setAsking('use')}>{r('Use in a project')}</Primary>
            : onWay ? null : st === 'withdrawn' ? <Primary onClick={() => put(setWithdrawn(s, null, ''))}>{r('Use it again')}</Primary>
            : st === 'draft' ? <Primary disabled={!cur.rules.length} onClick={() => setAsking('review')}>{r('Finish it')}</Primary>
              : st === 'review' ? <><Quiet onClick={() => setAsking('changes')}>{r('Ask for changes')}</Quiet><Primary onClick={() => setAsking('approve')}>{r('Approve')}</Primary></>
                : <Primary onClick={() => setAsking('use')}>{r('Use in a project')}</Primary>}
          <Pop label={r('More')} align="end" button={({ toggle, ref, open }) => <button ref={ref} type="button" aria-label={r('More')} aria-expanded={open} onClick={toggle} className="ws-press grid h-[var(--tap,38px)] w-[var(--tap,38px)] place-items-center rounded-[8px] border border-[var(--border)] text-[var(--text-dim)] hover:text-[var(--text)] sm:h-[34px] sm:w-[34px]"><MoreHorizontal size={16} aria-hidden /></button>}>
            {(shut) => { const go = (a: Asking): void => { shut(); setAsking(a) }; return <>
              <MenuItem onClick={() => go('copy')}>{r('Make a copy')}</MenuItem>
              {!fixed && <MenuItem onClick={() => go('tags')}>{r('Tags')}</MenuItem>}
              <MenuItem onClick={() => { shut(); file(ok ?? cur) }}>{r('Save as IDS file')}</MenuItem>
              <MenuItem disabled={!ok} onClick={() => go('give')}>{r('Give it to your subcontractors')}</MenuItem>
              {!fixed && st !== 'withdrawn' && <MenuItem onClick={() => { shut(); put(setWithdrawn(s, me, today)) }}>{r('Take it out of use')}</MenuItem>}
              {!fixed && <MenuItem danger onClick={() => go('delete')}>{r('Delete set')}</MenuItem>}
            </> }}
          </Pop>
        </div>
      </div>

      {news && news.list.length > 0 && st !== 'withdrawn' && !fixed && <Banner tone="info" title={r('“{{name}}” has a new version', { name: s.from!.name })} action={<Quiet onClick={() => setAsking('news')}>{r('See what changes')}</Quiet>} />}
      {msg && (!as || as === stamp(s)) && <p role="status" className="mb-3 text-[12.5px] text-[var(--text-dim)]">{msg}</p>}
      {good && st !== 'withdrawn' && <UseNew s={good} projects={projects} r={r} onUsed={(id) => setGiven((l) => [...l.filter((x) => x !== id), id])} />}
      <OtherRulesOf ids={given} />
      {removed && <p role="status" className="mb-3 flex items-center gap-3 text-[13px]">{r('Rule removed.')}<Quiet onClick={() => put(removed)}>{r('Undo')}</Quiet></p>}

      <Tabs label={s.name} value={view} onChange={setView} tabs={[{ id: 'rules', label: r('Rules'), count: cur.rules.length }, { id: 'talk', label: r('Conversations'), count: n }, { id: 'history', label: r('What has changed') }, { id: 'projects', label: r('Projects'), count: used.length }]} />

      {view === 'rules' && <Rules fixed={fixed} cur={cur} talk={s.talk ?? []} describe={describe} onOpen={setEditing} onAdd={() => setEditing('new')} me={me} people={people} say={say} gate={<Who person={person} setPerson={setPerson} r={r} />} bar={bar} model={model} draftOf={`rules:${s.id}`} r={r} />}
      {view === 'talk' && <Only may={!fixed}><Threads draftOf={`rules:${s.id}`} messages={talk} me={me} people={people} onChange={say} before={me ? undefined : <Who person={person} setPerson={setPerson} r={r} />}
        about={(id) => { const x = cur.rules.find((y) => y.id === id); return x ? describe(x) : r('About a rule that is no longer here') }} /></Only>}
      {view === 'history' && <History s={s} sets={library} describe={describe} model={model} fixed={fixed} onBack={(v) => { put(editRules(s, me, today, () => v.rules, r('Back to version {{v}}.', { v: v.version }))); setView('rules'); setMsg(r('The rules are those of version {{v}} again, in a draft.', { v: v.version })) }} onFile={file} r={r} />}
      {view === 'projects' && good && <Fits s={good} onUse={async (id) => { const check = mayChange(id) && await ruleSetCheck(good); if (check && changeProjects((l) => updateProject(l, id, { check }))) setGiven((l) => [...l.filter((x) => x !== id), id]) }} r={r} />}
      {view === 'projects' && (used.length ? <ul className="divide-y divide-[var(--border)] rounded-[10px] border border-[var(--border)] bg-[var(--surface)]">{used.map((u) => <li key={u.project.id}><button type="button" onClick={() => { history.pushState(null, '', `${import.meta.env.BASE_URL}workspace/projects/${u.project.id}`); notifyNav() }} className="flex w-full items-center gap-3 px-4 py-3 text-left text-[13.5px] hover:bg-[var(--surface-2)]"><span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{u.project.name}</span><span className="text-[12.5px] text-[var(--text-dim)]">{ok && u.version < ok.version ? r('It has version {{a}}; the last one is {{b}}', { a: u.version, b: ok.version }) : r('Version {{v}}', { v: u.version })}</span></button></li>)}</ul>
        : <p className="py-6 text-[13px] text-[var(--text-dim)]">{ok ? r('No project uses it yet.') : r('A project can use it once it is approved.')}</p>)}

      {editing && <RuleForm key={editing === 'new' ? 'new' : editing.id} rule={editing === 'new' ? undefined : editing} elements={model?.elements ?? null} model={model?.name} known={tagsOf(library)} onSave={keep} onDelete={editing === 'new' ? undefined : () => drop(editing.id)} onClose={() => setEditing(null)} />}

      {asking === 'review' && alone && <Say title={r('Finish “{{name}}”', { name: s.name })} me={me} person={person} setPerson={setPerson} note={cur.note} label={r('What have you changed, and why?')} go={r('Approve it myself')} onClose={close} r={r}
        onGo={(note) => { const x = submitForReview(s), y = approveLatest({ ...x, versions: x.versions.map((v, i) => (i === x.versions.length - 1 ? { ...v, note, author: v.author || me } : v)) }, me, true); if ('error' in y) return; put(y); close(); setMsg(r('Approved. Projects can use it.')); setAs(stamp(y)) }}>{r('You are the only one who can approve rules here, so nobody else has to look at them. The history will say that you approved your own.')}</Say>}
      {asking === 'review' && !alone && <Say title={r('Finish “{{name}}”', { name: s.name })} me={me} person={person} setPerson={setPerson} note={cur.note} label={r('What have you changed, and why?')} go={r('Send it to review')} onClose={close} r={r}
        onGo={(note) => { const x = submitForReview(s); put({ ...x, versions: x.versions.map((v, i) => (i === x.versions.length - 1 ? { ...v, note, author: v.author || me } : v)) }); close(); setMsg(signers.names.length ? r('It waits for {{who}} to approve it.', { who: signers.said }) : r('It waits for somebody to approve it.')); setAs(stamp(submitForReview(s))) }}>{r('Somebody else reads it before projects use it.')}</Say>}
      {asking === 'changes' && <Say title={r('Ask for changes')} me={me} person={person} setPerson={setPerson} label={r('What has to change?')} go={r('Send')} need onClose={close} r={r}
        onGo={(text) => { put({ ...backToDraft(s), talk: start(s.talk ?? [], me, text) }); close() }} />}
      {asking === 'approve' && <Approve s={s} sets={library} describe={describe} person={person} setPerson={setPerson} open={n} onClose={close} r={r} onGo={(alone) => { const x = approveLatest(s, me, alone); if ('error' in x) return; put(x); close(); setMsg(r('Approved. Projects can use it.')); setAs(stamp(x)) }} />}
      {asking === 'copy' && <Copy s={s} onClose={close} r={r} onGo={(v, name) => { close(); addSet(copySet(s, v, name, me, today, '')) }} />}
      {asking === 'tags' && <Tags s={s} known={tagsOf(library)} onClose={close} r={r} onGo={(tags) => { const { tags: _, ...rest } = s; put(tags.length ? { ...rest, tags } : rest); close() }} />}
      {asking === 'use' && ok && good && <Use old={good !== s || inForce(s) !== latest(s) ? inForce(good)?.version : undefined} projects={projects.filter((p) => mayChange(p.id))} onClose={close} r={r} onGo={async (ids) => { const check = await ruleSetCheck(good); const done = !!check && changeProjects((l) => ids.reduce((a, id) => updateProject(a, id, { check }), l)); close(); if (done) setGiven(ids); setMsg(done ? r('Done. Their next check uses these rules.') : r('Not saved: this browser has no storage left.')) }} already={new Set(used.filter((u) => u.version === ok.version).map((u) => u.project.id))} />}
      {asking === 'give' && <Dialog title={r('Give it to your subcontractors')} onClose={close}><GiveLink set={s} issuer={me} own bare /></Dialog>}
      {asking === 'ids' && <Dialog title={r('Save as IDS file')} onClose={close} footer={<><Quiet onClick={close}>{r('Cancel')}</Quiet><Primary onClick={() => { save(s.name, exportSetIds(s, ok ?? cur)); close() }}>{r('Save')}</Primary></>}><p className="text-[13px]">{r('This set has exceptions, and the IDS format has no way to say them. Here they work. Another program ignores them and will show more errors.')}</p></Dialog>}
      {asking === 'delete' && <Dialog title={r('Delete “{{name}}”?', { name: s.name })} onClose={close} footer={<><Quiet onClick={close}>{r('Cancel')}</Quiet><Danger onClick={() => { setOpen(undefined); setLibrary((l) => l.filter((x) => x.id !== s.id)) }}>{r('Delete set')}</Danger></>}><p className="text-[13px]">{r('Its versions and comments are deleted. Projects that use it keep the version they have.')}</p></Dialog>}
      {asking === 'news' && news && <News news={news} describe={describe} lang={i18n.language} onClose={close} r={r} onGo={(l) => { const x = l.length ? editRules(s, me, today, (y) => takeNews(y, l), r('Taken from “{{name}}”, version {{v}}.', { name: s.from!.name, v: news.version })) : s; put({ ...x, from: { ...s.from!, start: s.from!.start ?? s.from!.version, version: news.version } }); close() }} />}
    </div>
  )
}

function Rules({ fixed, cur, talk, describe, onOpen, onAdd, me, people, say, gate, bar, model, draftOf, r }: {
  /** They are read, and nothing else. */ fixed?: boolean; /** Tried on it, each rule says what it finds. */ model: ModelElements | null; draftOf: string
  cur: RuleSetVersion; talk: Message[]; describe: (x: EirRule) => string; onOpen: (x: EirRule) => void; onAdd: () => void; me: string; people: string[]; say: (l: Message[]) => void; gate: ReactNode; bar: ReactNode; r: R
}) {
  const [q, setQ] = useState(''), [on, setOn] = useState<string | null>(null), [n, setN] = useState(60)
  const specs = useMemo(() => new Map(cur.rules.flatMap((x) => { const y = x.severity === 'ignored' ? null : specOf(x); return y ? [[x.id, y] as const] : [] })), [cur.rules]), { of, busy } = useOutcomes(useMemo(() => [...specs.values()], [specs]), model?.elements ?? null)
  const outcomes = [...specs.values()].map((y) => of(y)).filter((o) => !!o), bad = outcomes.filter((o) => o!.missing > 0 || o!.absent).length, dark = outcomes.filter((o) => o!.unread).length, none = outcomes.filter((o) => !o!.looked && !o!.absent && !o!.unread).length
  const words = q.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/\s+/).filter(Boolean)
  const list = cur.rules.map((x) => ({ x, text: describe(x) })).filter(({ x, text }) => { const t = [text, ...(x.tags ?? [])].join(' ').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); return words.every((w) => t.includes(w)) })
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        {cur.rules.length > 8 ? <Find value={q} onChange={setQ} label={r('Search a rule')} /> : <span className="flex-1" />}
        {bar}{!fixed && <Quiet onClick={onAdd}><Plus size={14} aria-hidden />{r('Add a rule')}</Quiet>}
      </div>
      {model && specs.size > 0 && <p role="status" data-testid="set-tried" className="mb-3 text-[14px] [overflow-wrap:anywhere]"><span className="font-medium">{model.name}</span>: {busy || outcomes.length < specs.size ? r('Looking at the model…') : [bad ? r('{{a}} of {{b}} rules are not met', { a: bad, b: specs.size }) : !dark && r('no rule fails'), dark > 0 && r('{{n}} could not be checked', { n: dark }), none > 0 && r('{{n}} find nothing to look at in it', { n: none })].filter(Boolean).join(' · ')}</p>}
      {!cur.rules.length && !fixed && <p className="py-6 text-[13px] text-[var(--text-dim)]">{r('No rules yet. Add the first one.')}</p>}
      {cur.rules.length > 0 && !list.length && <p role="status" className="py-6 text-[13px] text-[var(--text-dim)]">{r('None is like that.')}</p>}
      {list.length > 0 && <ul className="divide-y divide-[var(--border)] rounded-[10px] border border-[var(--border)] bg-[var(--surface)]">
        {list.slice(0, n).map(({ x, text }) => { const open = openThreads(talk, x.id).length; return (
          <li key={x.id} className="px-1">
            <div className="flex items-start gap-1">
              <div className="min-w-0 flex-1"><button type="button" disabled={fixed} onClick={() => onOpen(x)} className="w-full rounded-[8px] px-3 py-2.5 text-left enabled:hover:bg-[var(--surface-2)]">
                {x.message && !text.startsWith(x.message) && !x.message.includes('→') && <span className="block text-[13.5px] font-medium [overflow-wrap:anywhere]">{x.message}</span>}
                <span className={`${fixed ? '' : 'line-clamp-2'} text-[13px] [overflow-wrap:anywhere] ${x.message && !x.message.includes('→') ? 'text-[var(--text-dim)]' : ''} ${x.severity === 'ignored' ? 'text-[var(--text-faint)] line-through' : ''}`}>{text}</span>
                <TagList tags={[...(x.severity === 'warning' ? [r('Only a warning')] : x.severity === 'info' ? [r('Only a note')] : x.severity === 'ignored' ? [r('Not checked')] : []), ...(x.tags ?? [])]} />
              </button>
              {/* Apart: the rule opens the rule, and what it found opens the pieces. */}
              {model && ((y) => { const o = y && of(y); return o && <div className="px-3 pb-2 -mt-1"><Result o={o} r={r} specs={[y]} model={model} title={text} /></div> })(specs.get(x.id))}
              </div>
              {((d) => d && dataSentence(wsLocale(), d.name) && <What of={d} mark={d.name} className="mt-[10px]" />)(dataOfRule(x))}
              {(!fixed || open > 0) && <button type="button" aria-expanded={on === x.id} aria-label={r('Talk about this rule')} onClick={() => setOn(on === x.id ? null : x.id)} className={`ws-press mt-1.5 inline-flex h-8 min-w-8 items-center justify-center gap-1 rounded-[8px] px-1.5 text-[12px] tabular-nums hover:bg-[var(--surface-2)] ${open ? 'text-[var(--text)]' : 'text-[var(--text-faint)]'}`}><MessageSquare size={14} aria-hidden />{open || ''}</button>}
            </div>
            {on === x.id && <div className="px-3 pb-3 pt-1"><Only may={!fixed}><Threads draftOf={draftOf} messages={talk} me={me} people={people} on={x.id} onChange={say} before={me || fixed ? undefined : gate} /></Only></div>}
          </li>
        ) })}
      </ul>}
      {list.length > n && <div className="mt-2"><Quiet onClick={() => setN(n + 100)}>{r('Show more ({{n}} left)', { n: list.length - n })}</Quiet></div>}
    </div>
  )
}

/** The name, written where it is read. As many lines as it needs: on a phone a long one does not fit in one. */
function SetName({ name, label, onChange }: { name: string; label: string; onChange: (name: string) => void }) {
  const [t, setT] = useState(name), type = 'px-1.5 text-[20px] font-semibold leading-[1.35] [overflow-wrap:anywhere]'
  useEffect(() => setT(name), [name])
  return (
    <div className="-ml-1.5 grid">
      <span aria-hidden className={`invisible col-start-1 row-start-1 whitespace-pre-wrap border border-transparent ${type}`}>{t || ' '}</span>
      <textarea aria-label={label} rows={1} value={t} maxLength={120} onChange={(e) => setT(e.target.value.replace(/\n/g, ' '))}
        className={`col-start-1 row-start-1 h-full w-full resize-none overflow-hidden rounded-[7px] border border-transparent bg-transparent hover:border-[var(--border)] focus:border-[var(--border-control)] focus:outline-none ${type}`}
        onBlur={() => { const x = t.trim(); if (x && x !== name) onChange(x); else setT(name) }} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur() } }} />
    </div>
  )
}

/** The changes from one version to the next, in sentences. */
function Changes({ before, after, describe, r }: { before: EirRule[]; after: EirRule[]; describe: (x: EirRule) => string; r: R }) {
  const d = diffRules(before, after), row = 'text-[12.5px] [overflow-wrap:anywhere]'
  if (!d.added.length && !d.removed.length && !d.changed.length) return <p className="text-[12.5px] text-[var(--text-faint)]">{r('No rule changed.')}</p>
  return (
    <ul className="space-y-1.5">
      {d.added.map((x) => <li key={`a${x.id}`} className={row}><span className="font-medium text-[var(--ok)]">+ {r('Added')}</span> {describe(x)}</li>)}
      {d.changed.map((c) => { const a = describe(c.after), b = describe(c.before), p = partsChanged(b, a); return <li key={`c${c.after.id}`} className={row}><span className="font-medium text-[var(--warn)]">~ {r('Changed')}</span> {p ? <>{a.slice(0, a.indexOf(': '))}{p.gone.map((x) => <span key={`g${x}`} className="block pl-4"><span className="text-[var(--danger)]">− {r('Removed')}</span> {x}</span>)}{p.came.map((x) => <span key={`n${x}`} className="block pl-4"><span className="text-[var(--ok)]">+ {r('Added')}</span> {x}</span>)}</> : <>{a}{b !== a && <span className="block text-[var(--text-faint)]">{r('Before: {{what}}', { what: b })}</span>}</>}{beside(c.after, c.before, r).map((x, k) => <span key={x.label} className="block pl-4"><span className="text-[var(--text-dim)]">{x.label}:</span> <bdi>{x.text}</bdi> <span className="text-[var(--text-faint)]">({r('Before: {{what}}', { what: beside(c.before, c.after, r)[k]!.text })})</span></span>)}</li> })}
      {d.removed.map((x) => <li key={`r${x.id}`} className={row}><span className="font-medium text-[var(--danger)]">− {r('Removed')}</span> {describe(x)}</li>)}
    </ul>
  )
}

function History({ s, sets, describe, model, fixed, onBack, onFile, r }: { fixed?: boolean; s: RuleSet; sets: readonly RuleSet[]; describe: (x: EirRule) => string; model: ModelElements | null; onBack: (v: RuleSetVersion) => void; onFile: (v: RuleSetVersion) => void; r: R }) {
  const l = [...s.versions].reverse(), [open, setOpen] = useState<number | null>(l[0]?.version ?? null)
  return (
    <div className="space-y-4">
      <ol className="divide-y divide-[var(--border)] rounded-[10px] border border-[var(--border)] bg-[var(--surface)]">
        {l.map((v, i) => { const prev = beforeOf(s, v, sets), see = open === v.version; return (
          <li key={v.version} className="px-4 py-3">
            <button type="button" aria-expanded={see} onClick={() => setOpen(see ? null : v.version)} className="flex w-full flex-wrap items-center gap-x-2 text-left text-[13px]">
              <Dot color={COLOR[v.status]} /><span className="font-medium">{r('Version {{v}}', { v: v.version })}</span>
              <span className="text-[var(--text-dim)]">{[r(versionText(v.status, v)), v.author, dayText(v.date), v.approvedBy && r('approved by {{name}}', { name: v.approvedBy })].filter(Boolean).join(' · ')}</span>
              <ChevronDown size={14} aria-hidden className={`ml-auto text-[var(--text-faint)] ${see ? 'rotate-180' : ''}`} />
            </button>
            {see && <div className="mt-2.5 space-y-2.5">
              {v.note && <p className="whitespace-pre-line text-[13px]">{r(v.note)}</p>}
              {prev ? <>{prev.original && <p className="text-[12.5px] text-[var(--text-dim)]">{r('What is different from “{{name}}”, version {{v}}:', { name: prev.original, v: prev.version })}</p>}<Changes before={prev.rules} after={v.rules} describe={describe} r={r} /></> : <p className="text-[12.5px] text-[var(--text-dim)]">{r('{{n}} rules', { n: v.rules.length })}</p>}
              <div className="flex flex-wrap gap-2">{i > 0 && !fixed && <Quiet onClick={() => onBack(v)}>{r('Go back to this one')}</Quiet>}<Quiet onClick={() => onFile(v)}>{r('Save as IDS file')}</Quiet></div>
            </div>}
          </li>
        ) })}
      </ol>
      {model && <Impact set={s} model={model} />}
    </div>
  )
}

/** Projects of theirs without rules that these would suit, and why. */
function Fits({ s, onUse, r }: { s: RuleSet; onUse: (id: string) => void; r: R }) {
  const l = useFits(s)
  return !l.list.length ? null : (
    <div className="mb-5">
      <h3 className="mb-2 text-[13px] font-semibold">{l.title}</h3>
      <ul className="divide-y divide-[var(--border)] rounded-[10px] border border-[var(--border)] bg-[var(--surface)]">
        {l.list.map((x) => <li key={x.id} className="flex flex-wrap items-center gap-3 px-4 py-2.5 text-[13.5px]"><span className="min-w-0 flex-1 basis-[200px] [overflow-wrap:anywhere]">{x.name}<span className="block text-[12.5px] text-[var(--text-dim)]">{x.why}</span></span><Quiet onClick={() => onUse(x.id)}>{r('Use')}</Quiet></li>)}
      </ul>
    </div>
  )
}

// ── Questions ────────────────────────────────────────────────────────────────

/** Nobody signs a comment or a version without a name. */
function Who({ person, setPerson, r }: { person: string; setPerson: (s: string) => void; r: R }) {
  const [name, setName] = useState(person)
  return <form className="flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); if (name.trim()) setPerson(name.trim()) }}><Field label={r('Your name, so that people know who writes')} className="flex-1 basis-[220px]"><input className={inputClass} value={name} maxLength={120} autoComplete="name" onChange={(e) => setName(e.target.value)} /></Field><Quiet type="submit" disabled={!name.trim()}>{r('Go on')}</Quiet></form>
}

function Say({ title, children, me, person, setPerson, note = '', label, go, need, onGo, onClose, r }: { title: string; children?: ReactNode; me: string; person: string; setPerson: (s: string) => void; note?: string; label: string; go: string; need?: boolean; onGo: (s: string) => void; onClose: () => void; r: R }) {
  const [text, setText] = useState(note)
  return (
    <Dialog title={title} onClose={onClose} footer={<><Quiet onClick={onClose}>{r('Cancel')}</Quiet><Primary disabled={!me || (need && !text.trim())} onClick={() => onGo(text.trim())}>{go}</Primary></>}>
      <div className="space-y-4">
        {children && <p className="text-[13px] text-[var(--text-dim)]">{children}</p>}
        {!me && <Who person={person} setPerson={setPerson} r={r} />}
        <Field label={label}><textarea className={`${inputClass} !h-auto py-2`} rows={3} value={text} maxLength={2000} onChange={(e) => setText(e.target.value)} /></Field>
      </div>
    </Dialog>
  )
}

function Approve({ s, sets, describe, person, setPerson, open, onGo, onClose, r }: { s: RuleSet; sets: readonly RuleSet[]; describe: (x: EirRule) => string; person: string; setPerson: (s: string) => void; open: number; onGo: (alone: boolean) => void; onClose: () => void; r: R }) {
  const round = useRoundOn(), me = person.trim(), v = latest(s), prev = beforeOf(s, v, sets), own = !!me && 'error' in approveLatest(s, me)
  return (
    <Dialog title={r('Approve “{{name}}”', { name: s.name })} onClose={onClose} footer={<><Quiet onClick={onClose}>{r('Cancel')}</Quiet><Primary disabled={!me} onClick={() => onGo(own)}>{own ? r('Approve it myself') : r('Approve')}</Primary></>}>
      <div className="space-y-3 text-[13px]">
        {!me && <Who person={person} setPerson={setPerson} r={r} />}
        {v.note && <p className="whitespace-pre-line">“{r(v.note)}”</p>}
        {open > 0 && <p className="font-medium">{r('Conversations still open: {{n}}', { n: open })}</p>}
        <p className="text-[var(--text-dim)]">{r('{{n}} rules', { n: v.rules.length })}</p>
        {prev && <div className={`space-y-1.5 rounded-[10px] ${round ? '' : 'max-h-[34vh] overflow-y-auto'} border border-[var(--border)] px-3 py-2.5`}><p className="text-[12.5px] text-[var(--text-dim)]">{prev.original ? r('What is different from “{{name}}”, version {{v}}:', { name: prev.original, v: prev.version }) : r('What is different from version {{v}}:', { v: prev.version })}</p><Changes before={prev.rules} after={v.rules} describe={describe} r={r} /></div>}
        {own && <p>{r('You wrote it. A second person is safer, but if you work alone you can approve it: the history will say so.')}</p>}
      </div>
    </Dialog>
  )
}

function Copy({ s, onGo, onClose, r }: { s: RuleSet; onGo: (v: RuleSetVersion, name: string) => void; onClose: () => void; r: R }) {
  const [name, setName] = useState(r('{{name}} (copy)', { name: s.name })), [v, setV] = useState((inForce(s) ?? latest(s)).version)
  return (
    <Dialog title={r('Make a copy')} onClose={onClose} footer={<><Quiet onClick={onClose}>{r('Cancel')}</Quiet><Primary disabled={!name.trim()} onClick={() => onGo(s.versions.find((x) => x.version === v)!, name.trim())}>{r('Make a copy')}</Primary></>}>
      <div className="space-y-4">
        <p className="text-[13px] text-[var(--text-dim)]">{r('Change it as you like. If the original gets a new version, we tell you what is new.')}</p>
        <Field label={r('Name')}><input className={inputClass} value={name} maxLength={120} onChange={(e) => setName(e.target.value)} /></Field>
        {s.versions.length > 1 && <Field label={r('From which version')}><select className={inputClass} value={v} onChange={(e) => setV(Number(e.target.value))}>{[...s.versions].reverse().map((x) => <option key={x.version} value={x.version}>{r('Version {{v}}', { v: x.version })} · {r(versionText(x.status, x))}</option>)}</select></Field>}
      </div>
    </Dialog>
  )
}

function Tags({ s, known, onGo, onClose, r }: { s: RuleSet; known: string[]; onGo: (t: string[]) => void; onClose: () => void; r: R }) {
  const [l, setL] = useState(s.tags ?? [])
  return (
    <Dialog title={r('Tags')} onClose={onClose} footer={<><Quiet onClick={onClose}>{r('Cancel')}</Quiet><Primary onClick={() => onGo(cleanTags(l))}>{r('Save')}</Primary></>}>
      <Field label={r('To find it by type of project, phase, client…')}><Chips label={r('Tags')} values={l} onChange={setL} options={known.map((value) => ({ value }))} comma max={12} autoFocus remove={(name) => r('Take out {{name}}', { name })} /></Field>
    </Dialog>
  )
}

function Use({ projects, old, already, onGo, onClose, r }: { projects: Array<{ id: string; name: string; check: { kind: string } }>; /** A newer one waits for a yes: the one that is used is this. */ old?: number; already: Set<string>; onGo: (ids: string[]) => void; onClose: () => void; r: R }) {
  const [on, setOn] = useState<string[]>([])
  if (!projects.length) return <Dialog title={r('Use in a project')} onClose={onClose} footer={<><Quiet onClick={onClose}>{r('Cancel')}</Quiet><Primary onClick={() => { history.pushState(null, '', `${import.meta.env.BASE_URL}workspace/projects`); notifyNav() }}>{r('Go to projects')}</Primary></>}><p className="text-[13px]">{r('You have no projects yet. When you make one, choose these rules in “Checked against”.')}</p></Dialog>
  return (
    <Dialog title={r('Use in a project')} onClose={onClose} footer={<><Quiet onClick={onClose}>{r('Cancel')}</Quiet><Primary disabled={!on.length} onClick={() => onGo(on)}>{old ? r('Use v{{n}}, the approved one', { n: old }) : r('Use')}</Primary></>}>
      <ul className="divide-y divide-[var(--border)]">
        {projects.map((p) => <li key={p.id}><label className="flex min-h-[var(--tap,40px)] sm:min-h-[40px] cursor-pointer items-center gap-3 py-1.5 text-[13.5px]"><input type="checkbox" className="accent-[var(--accent)]" disabled={already.has(p.id)} checked={already.has(p.id) || on.includes(p.id)} onChange={(e) => setOn(e.target.checked ? [...on, p.id] : on.filter((x) => x !== p.id))} /><span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{p.name}</span>{p.check.kind === 'ids' && !already.has(p.id) && <span className="text-[12px] text-[var(--text-faint)]">{r('Its rules are replaced')}</span>}</label></li>)}
      </ul>
    </Dialog>
  )
}

function News({ news, describe, onGo, onClose, r }: { news: NonNullable<ReturnType<typeof newsFor>>; describe: (x: EirRule) => string; lang: string; onGo: (l: typeof news.list) => void; onClose: () => void; r: R }) {
  // What the copy changed on purpose is not ticked: taking it would lose that change.
  const [on, setOn] = useState(() => new Set(news.list.filter((x) => !x.touched).map((x) => x.id)))
  const WORD = { added: r('Added'), changed: r('Changed'), removed: r('Removed') }
  return (
    <Dialog size="lg" title={r('What the original has new')} onClose={onClose} footer={<><Quiet onClick={onClose}>{r('Not now')}</Quiet><Primary onClick={() => onGo(news.list.filter((x) => on.has(x.id)))}>{on.size ? r('Take {{n}}', { n: on.size }) : r('Take none')}</Primary></>}>
      <ul className="divide-y divide-[var(--border)]">
        {news.list.map((x) => <li key={x.id}><label className="flex cursor-pointer items-start gap-3 py-2.5 text-[13px]"><input type="checkbox" className="mt-[3px] accent-[var(--accent)]" checked={on.has(x.id)} onChange={(e) => { const next = new Set(on); if (e.target.checked) next.add(x.id); else next.delete(x.id); setOn(next) }} /><span className="min-w-0 [overflow-wrap:anywhere]"><span className="font-medium">{WORD[x.kind]}</span> {describe(x.rule)}{x.touched && <span className="block text-[12px] text-[var(--warn)]">{r('You changed this one here: taking it loses your change.')}</span>}</span></label></li>)}
      </ul>
    </Dialog>
  )
}
