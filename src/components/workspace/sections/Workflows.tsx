// ─── Guided workflows, checklists and goals ──────────────────────────────────
// Typical jobs as step-by-step runners: progress, the next action as one
// button into the right tool, and steps that tick themselves when the free
// tools record the event in this browser. Checklists and goals sit beside
// them. Everything is kept in this browser; nothing is sent anywhere.

import { useCallback, useEffect, useMemo, useState } from 'react'
import { ArrowRight, Check, Trash2 } from 'lucide-react'
import type { SectionProps } from '../registry'
import { Dialog, Field, Head, Panel, Primary, Quiet, SectionLabel, Tabs, inputClass, useSubTab } from '../ui'
import { useTx, type Tx } from '../i18n'
import { ownPeople, rosterOf } from '../work/roster'
import { loadWork } from '../../../lib/workspace/work/store'
import { useIssues } from '../../../lib/workspace/issues/store'
import { ME as WORK_ME } from './team/sample'
import { ME, openWorkspace, personName, today, useChecklists } from './MyChecklist'
import { TEMPLATES, type SignalId, type WorkflowStep, type WorkflowTemplate } from '../../../lib/workspace-workflows/templates'
import { doneSteps, progress, settle, startRun, stepHref, templateFromRun, toggleStep, type WorkflowRun } from '../../../lib/workspace-workflows/runner'
import { readSignals } from '../../../lib/workspace-workflows/signals'
import { addItem, goalProgress, isOverdue, listProgress, newId, removeItem, setGoalCurrent, toggleItem, type Checklist, type Goal, type Scope } from '../../../lib/workspace-workflows/checklists'
import { loadOwnTemplates, loadRuns, saveOwnTemplates, saveRuns, STORE_EVENT } from '../../../lib/workspace-workflows/store'
import { REGISTER_EVENT } from '../../../lib/tender/register-store'
import ClientTemplates from './ClientTemplates'
import { useRoundOn } from './round/on'
import { useW } from '../clean/strings'

const TABS = [{ id: 'runs', label: 'Workflows' }, { id: 'clients', label: 'Client templates' }, { id: 'checklists', label: 'Checklists & goals' }] as const
type TabId = typeof TABS[number]['id']

/** Catalogue text is translated; the user's own has no key and comes back as typed. */
const txIf = (tx: Tx, _builtIn: boolean) => (s: string) => tx(s)

function follow(step: WorkflowStep) {
  if (step.target.kind === 'section') openWorkspace(step.target.section)
  else location.assign(stepHref(step))
}

function useSignals() {
  const [signals, set] = useState(() => readSignals())
  useEffect(() => {
    const on = () => set(readSignals())
    const evs = ['storage', 'focus', REGISTER_EVENT, 'visibilitychange']
    evs.forEach((e) => addEventListener(e, on))
    return () => evs.forEach((e) => removeEventListener(e, on))
  }, [])
  return signals
}

function Bar({ pct, label }: { pct: number; label: string }) {
  return (
    <div className="h-1.5 rounded-full bg-[var(--surface-2)] overflow-hidden" role="progressbar" aria-label={label} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
      <div className="h-full bg-[var(--ok)]" style={{ width: `${pct}%` }} />
    </div>
  )
}

// ── Workflows ────────────────────────────────────────────────────────────────

function RunCard({ run, signals, onChange, onRemove, onSave }: { run: WorkflowRun; signals: ReadonlySet<SignalId>; onChange: (r: WorkflowRun) => void; onRemove: () => void; onSave: () => void }) {
  const tx = useTx()
  const t = txIf(tx, run.builtIn)
  const p = progress(run, signals)
  const done = doneSteps(run, signals)
  return (
    <Panel className="p-4 sm:p-5" tour="workflow-run">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="m-0 text-[14px] font-medium [overflow-wrap:anywhere]">{t(run.title)}</p>
        <p className="m-0 text-[12px] tabular-nums text-[var(--text-dim)]">{tx('{{done}} of {{total}} steps', { done: p.done, total: p.total })}</p>
      </div>
      <div className="mt-2"><Bar pct={p.pct} label={t(run.title)} /></div>
      {p.next
        ? <div className="mt-3 flex flex-col sm:flex-row sm:items-center gap-3 rounded-[8px] bg-[var(--surface-2)] p-3">
            <div className="flex-1 min-w-0">
              <p className="m-0 text-[12px] text-[var(--text-faint)]">{tx('Next')}</p>
              <p className="m-0 text-[13.5px] font-medium">{t(p.next.title)}</p>
              <p className="m-0 text-[12px] text-[var(--text-dim)]">{t(p.next.body)}</p>
            </div>
            <Primary onClick={() => follow(p.next!)}>{t(p.next.label)} <ArrowRight size={14} aria-hidden /></Primary>
          </div>
        : <p className="mt-3 text-[13px] text-[var(--ok)] inline-flex items-center gap-1.5"><Check size={14} aria-hidden />{tx('Done. Every step is complete.')}</p>}
      <ol className="mt-3 flex flex-col gap-1.5">
        {run.steps.map((s, i) => {
          const auto = !!s.signal && signals.has(s.signal)
          return (
            <li key={s.id} className="flex items-start gap-2.5 text-[13px]">
              <input type="checkbox" className="mt-0.5 w-4 h-4 shrink-0 accent-[var(--accent)]" checked={done.has(s.id)} disabled={auto}
                onChange={() => onChange(toggleStep(run, s.id))} aria-label={t(s.title)} />
              <span className={`flex-1 min-w-0 ${done.has(s.id) ? 'text-[var(--text-faint)] line-through' : ''}`}>{i + 1}. {t(s.title)}</span>
              {auto ? <span className="shrink-0 text-[12px] text-[var(--text-faint)]">{tx('Ticked on its own')}</span>
                : s.signal ? <span className="shrink-0 text-[12px] text-[var(--text-faint)]">{tx('Ticks on its own')}</span> : null}
            </li>
          )
        })}
      </ol>
      <div className="mt-3 flex flex-wrap gap-2">
        <Quiet onClick={onSave}>{tx('Save as my template')}</Quiet>
        <Quiet onClick={onRemove}>{p.complete ? tx('Archive') : tx('Stop this workflow')}</Quiet>
      </div>
    </Panel>
  )
}

function WorkflowsTab({ go, own_ }: { go: SectionProps['actions']['go']; own_: boolean }) {
  const tx = useTx()
  const signals = useSignals()
  const [runs, setRunsState] = useState<WorkflowRun[]>(() => loadRuns())
  const [own, setOwnState] = useState<WorkflowTemplate[]>(() => loadOwnTemplates())
  const [saving, setSaving] = useState<WorkflowRun | null>(null)
  const [name, setName] = useState('')
  useEffect(() => {
    const on = () => { setRunsState(loadRuns()); setOwnState(loadOwnTemplates()) }
    addEventListener(STORE_EVENT, on); addEventListener('storage', on)
    return () => { removeEventListener(STORE_EVENT, on); removeEventListener('storage', on) }
  }, [])
  const setRuns = useCallback((v: WorkflowRun[]) => { setRunsState(v); saveRuns(v) }, [])
  const setOwn = useCallback((v: WorkflowTemplate[]) => { setOwnState(v); saveOwnTemplates(v) }, [])
  const active = runs.map((r) => settle(r, signals))
  const all = [...TEMPLATES, ...own]
  const start = (tpl: WorkflowTemplate) => setRuns([startRun(tpl), ...runs])

  return (
    <>
      {active.length > 0 && (
        <section aria-labelledby="wf-active" className="mb-6">
          <SectionLabel id="wf-active">{tx('In progress')}</SectionLabel>
          <div className="grid gap-3 lg:grid-cols-2">
            {active.map((r) => (
              <RunCard key={r.id} run={r} signals={signals}
                onChange={(n) => setRuns(runs.map((x) => (x.id === n.id ? n : x)))}
                onRemove={() => setRuns(runs.filter((x) => x.id !== r.id))}
                onSave={() => { setSaving(r); setName(r.builtIn ? tx(r.title) : r.title) }} />
            ))}
          </div>
        </section>
      )}
      <section aria-labelledby="wf-templates" className="mb-6" data-tour="workflow-templates">
        <SectionLabel id="wf-templates">{tx('Start a workflow')}</SectionLabel>
        <div className="grid gap-3 sm:grid-cols-2">
          {all.map((tpl) => {
            const t = txIf(tx, tpl.builtIn)
            return (
              <Panel key={tpl.id} className="p-4 flex flex-col gap-2 min-w-0">
                <div className="flex items-start justify-between gap-2">
                  <p className="m-0 text-[13.5px] font-medium [overflow-wrap:anywhere]">{t(tpl.title)}</p>
                  {!tpl.builtIn && (
                    <button type="button" aria-label={tx('Delete template')} title={tx('Delete template')} onClick={() => setOwn(own.filter((o) => o.id !== tpl.id))}
                      className="shrink-0 text-[var(--text-faint)] hover:text-[var(--danger)] grid place-items-center w-[40px] h-[40px] sm:w-[28px] sm:h-[28px] rounded-[6px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]"><Trash2 size={14} aria-hidden /></button>
                  )}
                </div>
                <p className="m-0 text-[12.5px] text-[var(--text-dim)] flex-1">{tpl.summary ? t(tpl.summary) : tx('Your own template')} · {tx('{{n}} steps', { n: tpl.steps.length })}</p>
                <div><Quiet onClick={() => start(tpl)}>{tx('Start')}</Quiet></div>
              </Panel>
            )
          })}
        </div>
      </section>
      {!own_ && <Panel className="p-4 flex flex-col sm:flex-row sm:items-center gap-3">
        <p className="flex-1 m-0 text-[13px] text-[var(--text-dim)]">{tx('Doing the same check every time? Automations run it on their own when a version or delivery arrives.')}</p>
        <Quiet onClick={() => go('automations')}>{tx('See automations')}</Quiet>
      </Panel>}
      {saving && (
        <Dialog title={tx('Save as my template')} onClose={() => setSaving(null)}
          footer={<><Quiet onClick={() => setSaving(null)}>{tx('Cancel')}</Quiet><Primary disabled={!name.trim()} onClick={() => { setOwn([...own, templateFromRun(saving, name)]); setSaving(null) }}>{tx('Save')}</Primary></>}>
          <Field label={tx('Template name')}><input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} autoFocus /></Field>
          <p className="mt-2 text-[12px] text-[var(--text-faint)]">{tx('Saved in this browser with the same steps. Start it again from the list.')}</p>
        </Dialog>
      )}
    </>
  )
}

// ── Checklists & goals ───────────────────────────────────────────────────────

function scopeLabel(s: Scope, tx: Tx) { return { personal: tx('Personal'), team: tx('Team'), project: tx('Project') }[s] }

function ListCard({ list, onChange, onRemove, projects }: { list: Checklist; onChange: (l: Checklist) => void; onRemove: () => void; projects: SectionProps['data']['projects'] }) {
  const tx = useTx()
  const [text, setText] = useState('')
  const [who, setWho] = useState(list.scope === 'personal' ? '' : ME)
  const [due, setDue] = useState('')
  const own = ownPeople(), issues = useIssues()
  const people = useMemo(() => rosterOf(!own, loadWork() ?? [], [...(issues ?? []).map((i) => i.assignee), ...list.items.flatMap((i) => (i.assignee && i.assignee !== ME ? [i.assignee] : []))]).filter((x) => !own || x.id !== WORK_ME), [own, issues, list])
  const p = listProgress(list)
  const day = today()
  const project = projects.find((x) => x.id === list.project)?.name
  const add = () => { onChange(addItem(list, { text, assignee: who.trim() || undefined, due: due || undefined })); setText(''); setDue('') }
  return (
    <Panel className="p-4 sm:p-5 min-w-0">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="m-0 text-[14px] font-medium [overflow-wrap:anywhere]">{list.title}</p>
        <p className="m-0 text-[12px] text-[var(--text-faint)]">{scopeLabel(list.scope, tx)}{project ? ` · ${project}` : ''} · {tx('{{done}} of {{total}} done', { done: p.done, total: p.total })}</p>
      </div>
      <div className="mt-2"><Bar pct={p.pct} label={list.title} /></div>
      <ul className="mt-3 flex flex-col gap-1.5">
        {list.items.map((i) => (
          <li key={i.id} className="flex items-start gap-2.5 text-[13px] min-w-0">
            <input type="checkbox" className="mt-0.5 w-4 h-4 shrink-0 accent-[var(--accent)]" checked={i.done} onChange={() => onChange(toggleItem(list, i.id))} aria-label={i.text} />
            <span className={`flex-1 min-w-0 [overflow-wrap:anywhere] ${i.done ? 'text-[var(--text-faint)] line-through' : ''}`}>{i.text}</span>
            <span className="shrink-0 text-[12px] text-[var(--text-faint)]">
              {personName(i.assignee, tx)}{i.assignee && i.due ? ' · ' : ''}
              {i.due && <span className={isOverdue(i, day) ? 'text-[var(--warn)]' : ''}>{i.due}</span>}
            </span>
            <button type="button" aria-label={tx('Remove item')} onClick={() => onChange(removeItem(list, i.id))} className="shrink-0 text-[var(--text-faint)] hover:text-[var(--danger)] grid place-items-center w-[40px] h-[40px] sm:w-[28px] sm:h-[28px] rounded-[6px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]"><Trash2 size={13} aria-hidden /></button>
          </li>
        ))}
      </ul>
      <form className="mt-3 grid gap-2 sm:grid-cols-[1fr_140px_140px_auto]" onSubmit={(e) => { e.preventDefault(); add() }}>
        <input className={inputClass} placeholder={tx('New item')} aria-label={tx('New item')} value={text} onChange={(e) => setText(e.target.value)} />
        {own && list.scope !== 'personal' ? (
          <><input className={inputClass} aria-label={tx('Assignee')} placeholder={tx('Assignee')} list={`people-${list.id}`} maxLength={120} value={who === ME ? tx('Me') : who} onChange={(e) => setWho(e.target.value === tx('Me') ? ME : e.target.value)} />
            <datalist id={`people-${list.id}`}><option value={tx('Me')} />{people.map((m) => <option key={m.id} value={m.name} />)}</datalist></>
        ) : (
          <select className={inputClass} aria-label={tx('Assignee')} value={who} onChange={(e) => setWho(e.target.value)}>
            <option value="">{tx('Nobody')}</option>
            <option value={ME}>{tx('Me')}</option>
            {list.scope !== 'personal' && people.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        )}
        <input type="date" className={inputClass} aria-label={tx('Due date')} value={due} onChange={(e) => setDue(e.target.value)} />
        <Primary type="submit" disabled={!text.trim()}>{tx('Add')}</Primary>
      </form>
      <div className="mt-2"><Quiet onClick={onRemove}>{tx('Delete list')}</Quiet></div>
    </Panel>
  )
}

function GoalRow({ goal, onChange, onRemove }: { goal: Goal; onChange: (g: Goal) => void; onRemove: () => void }) {
  const tx = useTx()
  const p = goalProgress(goal)
  return (
    <li className="px-4 py-3 flex flex-col gap-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="m-0 text-[13.5px] font-medium [overflow-wrap:anywhere]">{goal.title} <span className="font-normal text-[12px] text-[var(--text-faint)]">· {scopeLabel(goal.scope, tx)}{goal.due ? ` · ${tx('Due {{date}}', { date: goal.due })}` : ''}</span></p>
        <div className="flex items-center gap-2 text-[12.5px]">
          <input type="number" min={0} className={`${inputClass} !w-[84px] tabular-nums`} aria-label={tx('Current value')} value={goal.current} onChange={(e) => onChange(setGoalCurrent(goal, Number(e.target.value)))} />
          <span className="text-[var(--text-dim)] tabular-nums">/ {goal.target}{goal.unit ? ` ${goal.unit}` : ''}</span>
          <button type="button" aria-label={tx('Delete goal')} onClick={onRemove} className="shrink-0 text-[var(--text-faint)] hover:text-[var(--danger)] grid place-items-center w-[40px] h-[40px] sm:w-[28px] sm:h-[28px] rounded-[6px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]"><Trash2 size={13} aria-hidden /></button>
        </div>
      </div>
      <Bar pct={p.pct} label={goal.title} />
      <p className="m-0 text-[12px] text-[var(--text-faint)]">{p.reached ? tx('Reached') : tx('{{pct}}% of the target', { pct: p.pct })}</p>
    </li>
  )
}

function ChecklistsTab({ data }: { data: SectionProps['data'] }) {
  const tx = useTx()
  const { lists, goals, setLists, setGoals } = useChecklists()
  const [filter, setFilter] = useState<'all' | Scope>('all')
  const [newList, setNewList] = useState<{ title: string; scope: Scope; project: string } | null>(null)
  const [newGoal, setNewGoal] = useState<{ title: string; scope: Scope; target: string; unit: string; due: string } | null>(null)
  const shown = useMemo(() => lists.filter((l) => filter === 'all' || l.scope === filter), [lists, filter])
  const shownGoals = goals.filter((g) => filter === 'all' || g.scope === filter)
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <select aria-label={tx('Show')} className={`${inputClass} sm:!w-[180px]`} value={filter} onChange={(e) => setFilter(e.target.value as typeof filter)}>
          <option value="all">{tx('All lists')}</option>
          {(['personal', 'team', 'project'] as Scope[]).map((s) => <option key={s} value={s}>{scopeLabel(s, tx)}</option>)}
        </select>
        <div className="flex gap-2">
          <Quiet onClick={() => setNewGoal({ title: '', scope: 'team', target: '10', unit: '', due: '' })}>{tx('New goal')}</Quiet>
          <Primary onClick={() => setNewList({ title: '', scope: 'personal', project: data.projects[0]?.id ?? '' })}>{tx('New checklist')}</Primary>
        </div>
      </div>
      <section aria-labelledby="ck-lists" className="mb-6" data-tour="checklists">
        <SectionLabel id="ck-lists">{tx('Checklists')}</SectionLabel>
        {shown.length === 0 ? <p className="text-[13px] text-[var(--text-dim)]">{tx('No checklists here yet.')}</p>
          : <div className="grid gap-3 lg:grid-cols-2">
              {shown.map((l) => <ListCard key={l.id} list={l} projects={data.projects}
                onChange={(n) => setLists(lists.map((x) => (x.id === n.id ? n : x)))} onRemove={() => setLists(lists.filter((x) => x.id !== l.id))} />)}
            </div>}
      </section>
      <section aria-labelledby="ck-goals">
        <SectionLabel id="ck-goals">{tx('Goals')}</SectionLabel>
        {shownGoals.length === 0 ? <p className="text-[13px] text-[var(--text-dim)]">{tx('No goals here yet.')}</p>
          : <ul className="rounded-[10px] border border-[var(--border)] divide-y divide-[var(--border)]">
              {shownGoals.map((g) => <GoalRow key={g.id} goal={g} onChange={(n) => setGoals(goals.map((x) => (x.id === n.id ? n : x)))} onRemove={() => setGoals(goals.filter((x) => x.id !== g.id))} />)}
            </ul>}
      </section>
      {newList && (
        <Dialog title={tx('New checklist')} onClose={() => setNewList(null)}
          footer={<><Quiet onClick={() => setNewList(null)}>{tx('Cancel')}</Quiet><Primary disabled={!newList.title.trim()} onClick={() => {
            setLists([...lists, { id: newId('l'), title: newList.title.trim(), scope: newList.scope, ...(newList.scope === 'project' && newList.project ? { project: newList.project } : {}), items: [] }]); setNewList(null)
          }}>{tx('Create')}</Primary></>}>
          <div className="grid gap-3">
            <Field label={tx('Name')}><input className={inputClass} value={newList.title} onChange={(e) => setNewList({ ...newList, title: e.target.value })} autoFocus /></Field>
            <Field label={tx('Shared with')}>
              <select className={inputClass} value={newList.scope} onChange={(e) => setNewList({ ...newList, scope: e.target.value as Scope })}>
                <option value="personal">{tx('Only me')}</option><option value="team">{tx('The team')}</option><option value="project">{tx('A project')}</option>
              </select>
            </Field>
            {newList.scope === 'project' && data.projects.length > 0 && (
              <Field label={tx('Project')}><select className={inputClass} value={newList.project} onChange={(e) => setNewList({ ...newList, project: e.target.value })}>
                {data.projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select></Field>
            )}
          </div>
        </Dialog>
      )}
      {newGoal && (
        <Dialog title={tx('New goal')} onClose={() => setNewGoal(null)}
          footer={<><Quiet onClick={() => setNewGoal(null)}>{tx('Cancel')}</Quiet><Primary disabled={!newGoal.title.trim() || !(Number(newGoal.target) > 0)} onClick={() => {
            setGoals([...goals, { id: newId('g'), title: newGoal.title.trim(), scope: newGoal.scope, target: Number(newGoal.target), current: 0, ...(newGoal.unit.trim() ? { unit: newGoal.unit.trim() } : {}), ...(newGoal.due ? { due: newGoal.due } : {}) }]); setNewGoal(null)
          }}>{tx('Create')}</Primary></>}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={tx('Name')} className="sm:col-span-2"><input className={inputClass} value={newGoal.title} onChange={(e) => setNewGoal({ ...newGoal, title: e.target.value })} autoFocus /></Field>
            <Field label={tx('Target')}><input type="number" min={1} className={inputClass} value={newGoal.target} onChange={(e) => setNewGoal({ ...newGoal, target: e.target.value })} /></Field>
            <Field label={tx('Unit')}><input className={inputClass} value={newGoal.unit} onChange={(e) => setNewGoal({ ...newGoal, unit: e.target.value })} /></Field>
            <Field label={tx('Shared with')}>
              <select className={inputClass} value={newGoal.scope} onChange={(e) => setNewGoal({ ...newGoal, scope: e.target.value as Scope })}>
                <option value="personal">{tx('Only me')}</option><option value="team">{tx('The team')}</option><option value="project">{tx('A project')}</option>
              </select>
            </Field>
            <Field label={tx('Due date')}><input type="date" className={inputClass} value={newGoal.due} onChange={(e) => setNewGoal({ ...newGoal, due: e.target.value })} /></Field>
          </div>
        </Dialog>
      )}
    </>
  )
}

export default function Workflows({ data, actions }: SectionProps) {
  const tx = useTx(), round = useRoundOn(), w = useW()
  const [tab, setTab] = useSubTab<TabId>('workflows', TABS)
  return (
    <>
      <Head title={tx('Workflows')} sub={round ? w('The usual jobs, step by step.') : tx('Typical jobs step by step, with the next action one click away. Checklists and goals for you and the team. Kept in this browser.')} />
      <Tabs tabs={TABS} value={tab} onChange={setTab} label={tx('Workflows')} />
      {tab === 'runs' ? <WorkflowsTab go={actions.go} own_={!!data.own} /> : tab === 'clients' ? <ClientTemplates onStarted={() => setTab('runs')} /> : <ChecklistsTab data={data} />}
    </>
  )
}
