// Several issues at once: an automatic delivery can open a dozen, and a meeting
// settles them together.

import { useState } from 'react'
import { Primary, Quiet, inputClass } from '../../ui'
import { useTeamTx } from '../team/i18n'
import { useJ } from '../projects/strings'
import { STATUSES, patchIssue, type Issue, type Patch, type Status } from '../../../../lib/workspace/issues/model'
import { everybody } from '../all-work/names'
import { changeIssues } from '../../../../lib/workspace/issues/store'
import { statusText } from './shared'

export default function BulkBar({ picked, issues, me, onClear, onFailed }: { picked: readonly Issue[]; issues: readonly Issue[]; me: string; onClear: () => void; onFailed: (bad: boolean) => void }) {
  const tt = useTeamTx(), j = useJ()
  const [status, setStatus] = useState<Status | ''>(''), [who, setWho] = useState(''), [due, setDue] = useState('')
  const [busy, setBusy] = useState(false)
  const patch: Patch = { ...(status ? { status } : {}), ...(who.trim() ? { assignee: who } : {}), ...(due ? { due } : {}) }
  const apply = async (): Promise<void> => {
    setBusy(true)
    const ids = new Set(picked.map((i) => i.guid))
    const ok = await changeIssues((l) => ({ issues: l.map((i) => (ids.has(i.guid) ? patchIssue(i, patch, me) : i)) }))
    setBusy(false); onFailed(!ok)
    if (ok) onClear()
  }
  return (
    <div role="group" aria-label={j('Selected: {{n}}', { n: picked.length })} data-testid="bulk" className="mb-3 flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2 rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-3">
      <p className="text-[13px] font-medium sm:mr-2" role="status">{j('Selected: {{n}}', { n: picked.length })}</p>
      <select aria-label={tt('Status')} className={`${inputClass} sm:!w-auto`} value={status} onChange={(e) => setStatus(e.target.value as Status | '')}>
        <option value="">{tt('Status')}: {j('no change')}</option>{STATUSES.map((s) => <option key={s} value={s}>{statusText(tt, s)}</option>)}
      </select>
      <input aria-label={tt('Assignee')} className={`${inputClass} sm:!w-[180px]`} list="bulk-people" maxLength={120} value={who} placeholder={tt('Assignee')} onChange={(e) => setWho(e.target.value)} />
      <datalist id="bulk-people">{everybody(issues, me).map((p) => <option key={p} value={p} />)}</datalist>
      <input aria-label={tt('Due')} type="date" className={`${inputClass} sm:!w-auto`} value={due} onChange={(e) => setDue(e.target.value)} />
      <div className="flex gap-2 sm:ml-auto"><Quiet onClick={onClear}>{tt('Cancel')}</Quiet><Primary disabled={busy || !Object.keys(patch).length} onClick={() => void apply()}>{j('Apply')}</Primary></div>
    </div>
  )
}
