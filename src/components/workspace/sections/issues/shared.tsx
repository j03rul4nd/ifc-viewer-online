// Words, chips and lookups the issue screens share.

import { useEffect, useMemo, useState } from 'react'
import { Dot, Field, inputClass } from '../../ui'
import { wsLocale } from '../../i18n'
import type { TeamTx } from '../team/i18n'
import { useJ } from '../projects/strings'
import { latest, type Project, type StoredIssue } from '../../../../lib/workspace/projects/model'
import { getFindings } from '../../../../lib/workspace/projects/store'
import { loadPerson, savePerson } from '../../../../lib/workspace/projects/gate'
import { checkAgainst, isOverdue, localDay, PRIORITIES, type Check, type Issue, type Priority, type Status } from '../../../../lib/workspace/issues/model'

export const STATUS_COLOR: Record<Status, string> = { open: 'var(--warn)', in_progress: 'var(--text)', resolved: 'var(--ok)', closed: 'var(--text-faint)' }
export const statusText = (tt: TeamTx, s: Status): string => ({ open: tt('Open'), in_progress: tt('In progress'), resolved: tt('Resolved'), closed: tt('Closed') })[s]
export const priorityText = (tt: TeamTx, p: Priority): string => ({ low: tt('Low'), normal: tt('Normal'), high: tt('High'), critical: tt('Critical') })[p]

export const dayText = (d: string): string => new Date(`${d.slice(0, 10)}T12:00:00`).toLocaleDateString(wsLocale(), { day: 'numeric', month: 'short', year: 'numeric' })
export const momentText = (iso: string): string => new Date(iso).toLocaleString(wsLocale(), { dateStyle: 'medium', timeStyle: 'short' })

export function StatusChip({ s, tt }: { s: Status; tt: TeamTx }) {
  return <span className="inline-flex items-center gap-1.5 text-[12.5px] whitespace-nowrap"><Dot color={STATUS_COLOR[s]} />{statusText(tt, s)}</span>
}

export function DueText({ i, tt }: { i: Issue; tt: TeamTx }) {
  if (!i.due) return <span className="text-[12.5px] text-[var(--text-faint)]">{tt('No date')}</span>
  const late = isOverdue(i, localDay())
  return <span className={`text-[12.5px] tabular-nums whitespace-nowrap ${late ? 'text-[var(--danger)]' : 'text-[var(--text-dim)]'}`}>{dayText(i.due)}{late ? ` · ${tt('overdue')}` : ''}</span>
}

export function PrioritySelect({ value, onChange, tt }: { value: Priority; onChange: (p: Priority) => void; tt: TeamTx }) {
  return (
    <Field label={tt('Priority')}>
      <select className={inputClass} value={value} onChange={(e) => onChange(e.target.value as Priority)}>
        {PRIORITIES.map((p) => <option key={p} value={p}>{priorityText(tt, p)}</option>)}
      </select>
    </Field>
  )
}

/** Free text with the people already named in issues: there are no accounts on this device. */
export function AssigneeField({ value, people, onChange, tt, commit }: { value: string; people: readonly string[]; onChange: (s: string) => void; tt: TeamTx; commit?: () => void }) {
  const j = useJ()
  return (
    <Field label={tt('Assignee')}>
      <input className={inputClass} list="issue-people" value={value} maxLength={120} placeholder={j('Name or email')} onChange={(e) => onChange(e.target.value)} onBlur={commit} />
      <datalist id="issue-people">{people.map((p) => <option key={p} value={p} />)}</datalist>
    </Field>
  )
}

/** Who is writing: asked once, kept on this device, the same name the gate log uses. */
export function usePerson(): [string, (s: string) => void] {
  const [me, setMe] = useState(loadPerson)
  return [me, (s) => { setMe(s); savePerson(s) }]
}
export function PersonField({ me, setMe }: { me: string; setMe: (s: string) => void }) {
  const j = useJ()
  return <Field label={j('Your name')}><input className={inputClass} value={me} maxLength={120} autoComplete="name" onChange={(e) => setMe(e.target.value)} /></Field>
}

/** What the newest delivery of each project says about the issues made from its rules. */
export function useChecks(issues: readonly Issue[], projects: readonly Project[]): ReadonlyMap<string, Check> {
  const [stored, setStored] = useState<Record<string, StoredIssue[] | null>>({})
  const need = useMemo(() => {
    const used = new Set(issues.flatMap((i) => (i.origin && i.projectId ? [i.projectId] : [])))
    return projects.flatMap((p) => (used.has(p.id) && latest(p) ? [latest(p)!.id] : []))
  }, [issues, projects])
  const key = need.join()
  useEffect(() => {
    let live = true
    void Promise.all(key.split(',').filter(Boolean).map(async (id) => [id, await getFindings(id)] as const)).then((all) => { if (live) setStored(Object.fromEntries(all)) })
    return () => { live = false }
  }, [key])
  return useMemo(() => {
    const out = new Map<string, Check>()
    for (const i of issues) {
      const p = projects.find((x) => x.id === i.projectId), d = p && latest(p)
      const c = d && d.id in stored ? checkAgainst(i, p, stored[d.id]) : null
      if (c) out.set(i.guid, c)
    }
    return out
  }, [issues, projects, stored])
}

export function CheckLine({ c }: { c: Check }) {
  const j = useJ()
  if (c.state === 'fixed') return <span className="text-[var(--ok)]">{j('Fixed in {{label}}', { label: c.label })}</span>
  if (c.state === 'still') return <span className="text-[var(--text-dim)]">{j('Still failing in {{label}}: {{left}} of {{of}}', { label: c.label, left: c.left, of: c.of })}</span>
  return <span className="text-[var(--text-faint)]">{c.state === 'other-check' ? j('{{label}} was checked with other requirements', { label: c.label }) : j('{{label}} cannot say whether it is fixed', { label: c.label })}</span>
}

export function saveBlob(name: string, blob: Blob): void {
  const url = URL.createObjectURL(blob), a = document.createElement('a')
  a.href = url; a.download = name; a.click()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
}

// One address per issue, so it can be opened from a delivery and kept as a link.
const BASE = `${import.meta.env.BASE_URL ?? '/'}workspace/issues`
export const numberFromUrl = (): number | null => Number(location.pathname.split('/workspace/issues/')[1]?.split('/')[0]) || null
/** `project` opens the list on that project. */
export function issueUrl(n: number | null, project?: string): string {
  const q = new URLSearchParams(location.search)
  if (project) q.set('project', project); else q.delete('project')
  return `${n ? `${BASE}/${n}` : BASE}${q.size ? `?${q}` : ''}`
}
/** Goes there the way the rest of the workspace does: the shell listens to popstate. */
export function goToIssue(n: number | null): void { history.pushState(null, '', issueUrl(n)); dispatchEvent(new PopStateEvent('popstate')) }
