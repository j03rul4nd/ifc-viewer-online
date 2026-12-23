// A new issue: on its own, or about a rule that fails in a project's delivery.

import { useEffect, useMemo, useState } from 'react'
import { Dialog, Field, Primary, Quiet, fmtInt, inputClass } from '../../ui'
import { useTeamTx } from '../team/i18n'
import { useJ } from '../projects/strings'
import { useRuleTitle } from '../round/plain-rule'
import { emptyProperty, failing, latest, type Project, type StoredIssue } from '../../../../lib/workspace/projects/model'
import { getFindings } from '../../../../lib/workspace/projects/store'
import { fromRule, newIssue, openFor, people, type Draft, type Issue, type Priority } from '../../../../lib/workspace/issues/model'
import { changeIssues } from '../../../../lib/workspace/issues/store'
import { AssigneeField, PersonField, PrioritySelect, usePerson } from './shared'

export async function createIssue(d: Draft, by: string): Promise<number | null> {
  let n: number | null = null
  const ok = await changeIssues((l, next) => {
    const i = newIssue(d, next(), by)
    if (i) n = i.n
    return { issues: i ? [...l, i] : l }
  })
  return ok ? n : null
}

export default function NewIssue({ projects, issues, start, onClose, onCreated }: {
  projects: readonly Project[]; issues: readonly Issue[]; start?: { projectId: string; rule?: string }; onClose: () => void; onCreated: (n: number) => void
}) {
  const tt = useTeamTx(), j = useJ()
  const active = projects.filter((p) => !p.archived || p.id === start?.projectId)
  const [projectId, setProjectId] = useState(start?.projectId ?? (active.length === 1 ? active[0].id : ''))
  const [rule, setRule] = useState(start?.rule ?? '')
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

  const project = active.find((p) => p.id === projectId), d = project && latest(project)
  useEffect(() => {
    if (!d) { setStored(null); return }
    let live = true
    setStored('loading')
    void getFindings(d.id).then((x) => { if (live) setStored(x) })
    return () => { live = false }
  }, [d])
  const rules = d ? failing(d) : []
  const from = useMemo(() => (project && d && rule && stored && stored !== 'loading' ? fromRule(project, d, rule, stored) : null), [project, d, rule, stored])
  const already = project && rule ? openFor(issues, project.id, rule) : undefined
  const ruleTitle = useRuleTitle(), shownTitle = typed || !rule ? title : ruleTitle(rule)

  const create = async (): Promise<void> => {
    setBusy(true)
    const n = await createIssue({ title: shownTitle, description, assignee, due: due || null, projectId: projectId || undefined, ...(from ?? {}), priority: priority ?? from?.priority ?? 'normal' }, me)
    setBusy(false)
    if (n) onCreated(n); else setFailed(true)
  }
  return (
    <Dialog title={tt('New issue')} size="lg" onClose={onClose}
      footer={<><Quiet onClick={onClose}>{tt('Cancel')}</Quiet><Primary disabled={busy || !shownTitle.trim() || !me.trim() || (!!rule && stored === 'loading')} onClick={() => void create()}>{tt('Create issue')}</Primary></>}>
      <div className="flex flex-col gap-4">
        {failed && <p role="alert" className="text-[12.5px] text-[var(--danger)]">{j('Not saved: this browser has no storage left. Delete an old project or free some space.')}</p>}
        {asked && <PersonField me={me} setMe={setMe} />}
        {active.length > 0 && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={j('Project')}>
              <select className={inputClass} value={projectId} onChange={(e) => { setProjectId(e.target.value); setRule('') }}>
                <option value="">{j('No project')}</option>
                {active.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </Field>
            {d && rules.length > 0 && (
              <Field label={j('Failing rule in {{label}}', { label: d.label })}>
                <select className={inputClass} value={rule} onChange={(e) => setRule(e.target.value)}>
                  <option value="">{j('None: I describe it myself')}</option>
                  {rules.map(([r, n]) => <option key={r} value={r}>{ruleTitle(r)} ({fmtInt(n)})</option>)}
                </select>
              </Field>
            )}
          </div>
        )}
        {rule && <p className="text-[12.5px] text-[var(--text-dim)]" role="status">
          {already ? j('Issue #{{n}} is already open about this rule.', { n: already.n })
            : from?.origin.keys?.length && Array.isArray(stored) && stored.some((i) => i.r === rule && emptyProperty(i)) ? j('Properties included: {{n}}. The next delivery will say which ones are filled in.', { n: fmtInt(from.origin.keys.length) })
            : from ? j('Elements included: {{n}}. The next delivery will say which ones are fixed.', { n: fmtInt(from.elements.length) })
            : stored === null ? j('The elements of one of these deliveries are no longer on this device. The counts are still right.') : ''}</p>}
        <Field label={tt('Title')}><input className={inputClass} value={shownTitle} maxLength={200} placeholder={j('What is wrong, and where?')} onChange={(e) => { setTyped(true); setTitle(e.target.value) }} /></Field>
        <Field label={tt('Description')}><textarea className={`${inputClass} !h-auto py-2`} rows={3} maxLength={5000} value={description} onChange={(e) => setDescription(e.target.value)} /></Field>
        <div className="grid gap-4 sm:grid-cols-3">
          <AssigneeField value={assignee} people={people(issues, me)} onChange={setAssignee} tt={tt} />
          <Field label={tt('Due')}><input type="date" className={inputClass} value={due} onChange={(e) => setDue(e.target.value)} /></Field>
          <PrioritySelect value={priority ?? from?.priority ?? 'normal'} onChange={setPriority} tt={tt} />
        </div>
      </div>
    </Dialog>
  )
}
