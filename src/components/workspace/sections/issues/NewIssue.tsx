// A new issue: on its own, or about a rule that fails in a project's delivery.

import { Suspense, useEffect, useMemo, useState } from 'react'
import { bare, numOf } from '../../../../lib/workspace/share/number'
import { Dialog, Field, Fold, Primary, Quiet, fmtInt, inputClass } from '../../ui'
import { useTeamTx } from '../team/i18n'
import { useJ } from '../projects/strings'
import Cover from '../../../covers/Cover'
import { useRoundOn } from '../round/on'
import { useRuleTitle } from '../round/plain-rule'
import { newest } from '../../../../lib/workspace/projects/lines'
import { chainName } from '../projects/chain-name'
import { emptyProperty, failing, latest, streamOf, type Project, type StoredIssue } from '../../../../lib/workspace/projects/model'
import { getFindings } from '../../../../lib/workspace/projects/store'
import { fromRule, openFor, type Issue, type Priority } from '../../../../lib/workspace/issues/model'
import { everybody } from '../all-work/names'
import { createIssue } from './create'
import AboutOf from './AboutOf'
import { AssigneeField, dueLabel, Lacks, PersonField, PrioritySelect, useLacks, usePerson } from './shared'
import { page } from '../../page'

const UsualLine = page(() => import('../all-work/UsualLine'))

export { createIssue }

export default function NewIssue({ projects, issues, start, onClose, onCreated }: {
  projects: readonly Project[]; issues: readonly Issue[]; start?: { projectId: string; rule?: string; /** The version that is open: the issue is about it, and not about the newest file of another discipline. */ deliveryId?: string }; onClose: () => void; onCreated: (n: number) => void
}) {
  const tt = useTeamTx(), j = useJ(), round = useRoundOn()
  const active = projects.filter((p) => !p.archived || p.id === start?.projectId)
  const [projectId, setProjectId] = useState(start?.projectId ?? (active.length === 1 ? active[0].id : ''))
  const [rule, setRule] = useState(start?.rule ?? '')
  const [version, setVersion] = useState(start?.deliveryId ?? '')
  const [title, setTitle] = useState('')
  const [typed, setTyped] = useState(false)
  const [description, setDescription] = useState('')
  const [priority, setPriority] = useState<Priority | null>(null)
  const [assignee, setAssignee] = useState('')
  const [due, setDue] = useState('')
  const [me, setMe] = usePerson()
  const [asked] = useState(!me)
  const [stored, setStored] = useState<StoredIssue[] | null | 'loading'>('loading')
  const [busy, setBusy] = useState(false), [failed, setFailed] = useState(false)

  const project = active.find((p) => p.id === projectId), d = project && (project.deliveries.find((x) => x.id === version) ?? latest(project))
  // With several disciplines, what fails in the newest file of each one.
  const files = round && project && !start?.deliveryId ? newest(project) : [], several = files.length > 1
  useEffect(() => {
    if (!d) { setStored(null); return }
    let live = true
    setStored('loading')
    void getFindings(d.id).then((x) => { if (live) setStored(x) })
    return () => { live = false }
  }, [d])
  // Written by hand, nothing else says of which models it is.
  const [its, setIts] = useState<string[]>([])
  const rules = d ? failing(d) : [], some = several ? files.some((f) => failing(f).length > 0) : rules.length > 0
  const from = useMemo(() => (project && d && rule && stored && stored !== 'loading' ? fromRule(project, d, rule, stored) : null), [project, d, rule, stored])
  const already = project && rule ? openFor(issues, project.id, rule, d && { p: project, d }) : undefined
  const ruleTitle = useRuleTitle(), shownTitle = typed || !rule ? title : ruleTitle(rule), need = useLacks(round, !me.trim(), !shownTitle.trim())

  const create = async (): Promise<void> => {
    setBusy(true)
    const n = await createIssue({ title: shownTitle, description, assignee, due: due || null, ...(from ?? { projectId: projectId || undefined, ...(its.length ? { models: its } : {}) }), priority: priority ?? from?.priority ?? 'normal' }, me)
    setBusy(false)
    if (n) onCreated(n); else setFailed(true)
  }
  // The same pieces, in two orders.
  const where = active.length > 0 && (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label={j('Project')} className={round && !(d && some) ? 'sm:col-span-2' : ''}>
        <select className={inputClass} value={projectId} onChange={(e) => { setProjectId(e.target.value); setRule(''); setVersion(''); setIts([]) }}>
          <option value="">{j('No project')}</option>
          {active.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </Field>
      {d && some && (
        <Field label={several ? j('What fails') : j('Failing rule in {{label}}', { label: d.label })}>
          <select className={inputClass} value={several && rule ? `${d.id}|${rule}` : rule} onChange={(e) => { const v = e.target.value, cut = several ? v.indexOf('|') : -1; setVersion(cut < 0 ? start?.deliveryId ?? '' : v.slice(0, cut)); setRule(v.slice(cut + 1)) }}>
            <option value="">{j('None: I describe it myself')}</option>
            {several ? files.map((f) => failing(f).length > 0 && <optgroup key={f.id} label={`${chainName(j, project!, streamOf(f))} · ${f.label}`}>{failing(f).map(([r, n]) => <option key={r} value={`${f.id}|${r}`}>{ruleTitle(r)} ({fmtInt(n)})</option>)}</optgroup>)
              : rules.map(([r, n]) => <option key={r} value={r}>{ruleTitle(r)} ({fmtInt(n)})</option>)}
          </select>
        </Field>
      )}
      {round && project && !rule && !start?.deliveryId && <AboutOf className="sm:col-span-2" project={project} value={its} onChange={setIts} />}
    </div>
  )
  const told = <p className="min-w-0 text-[12.5px] text-[var(--text-dim)]" role="status">
    {already ? bare(j('Issue #{{n}} is already open about this rule.', { n: numOf(already) }))
      : from?.origin.keys?.length && Array.isArray(stored) && stored.some((i) => i.r === rule && emptyProperty(i)) ? j('Properties included: {{n}}. The next delivery will say which ones are filled in.', { n: fmtInt(from.origin.keys.length) })
      : from ? j('Elements included: {{n}}. The next delivery will say which ones are fixed.', { n: fmtInt(from.elements.length) })
      : stored === null ? j('The elements of one of these deliveries are no longer on this device. The counts are still right.') : ''}</p>
  const name = <Field label={tt('Title')} hint={need.lacks[1] && <Lacks>{j('Say in a few words what is wrong.')}</Lacks>}><input className={inputClass} aria-invalid={need.lacks[1] || undefined} value={shownTitle} maxLength={200} placeholder={j('What is wrong, and where?')} onChange={(e) => { setTyped(true); setTitle(e.target.value) }} /></Field>
  const about = <Field label={tt('Description')}><textarea className={`${inputClass} !h-auto py-2`} rows={round ? 2 : 3} maxLength={5000} value={description} onChange={(e) => setDescription(e.target.value)} /></Field>
  const who = <AssigneeField value={assignee} people={everybody(issues, me)} onChange={setAssignee} tt={tt} />
  const day = <Field label={dueLabel(tt)}><input type="date" className={inputClass} value={due} onChange={(e) => setDue(e.target.value)} /></Field>
  const urgent = <PrioritySelect value={priority ?? from?.priority ?? 'normal'} onChange={setPriority} tt={tt} />
  return (
    <Dialog title={tt('New issue')} size={round ? 'md' : 'lg'} onClose={onClose}
      footer={<><Quiet onClick={onClose}>{tt('Cancel')}</Quiet><Primary disabled={busy || need.off || (!!rule && stored === 'loading')} onClick={() => need.press(() => void create())}>{tt('Create issue')}</Primary></>}>
      <div className="flex flex-col gap-4">
        {failed && <p role="alert" className="text-[12.5px] text-[var(--danger)]">{j('Not saved: this browser has no storage left. Delete an old project or free some space.')}</p>}
        {asked && <PersonField me={me} setMe={setMe} lacks={need.lacks[0]} />}
        {round ? <>
          {name}
          {where}
          {/* What will go in it, seen and counted. */}
          {rule && project && d && <div data-cover-card className="flex items-center gap-3"><Cover of={{ kind: 'rules', project, delivery: d }} size="sm" otherwise={null} />{told}</div>}
          <div className="flex flex-col gap-2">
            <div className="grid grid-cols-2 gap-4">{who}{day}</div>
            <Suspense fallback={null}><UsualLine like={{ projectId: projectId || undefined, title: shownTitle }} who={assignee} day={due} me={me} onWho={setAssignee} onDay={setDue} /></Suspense>
          </div>
          {about}
          <Fold label={j('More options')} open={!!start && !!from && from.priority !== 'normal'}>{urgent}</Fold>
        </> : <>
          {where}
          {rule && told}
          {name}
          {about}
          <div className="grid gap-4 sm:grid-cols-3">{who}{day}{urgent}</div>
        </>}
      </div>
    </Dialog>
  )
}
