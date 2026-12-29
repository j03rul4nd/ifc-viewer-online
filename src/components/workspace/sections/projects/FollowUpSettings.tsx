// "When a delivery arrives": what this project does with its issues on its own
// (lib/workspace/issues/follow-up). Saved as it changes, like a switch should.

import { useEffect, useState } from 'react'
import { Field, SettingGroup, SettingRow, Toggle, inputClass } from '../../ui'
import { useTeamTx } from '../team/i18n'
import { updateProject, type FollowUp, type Project } from '../../../../lib/workspace/projects/model'
import { changeProjects } from '../../../../lib/workspace/projects/store'
import { everybody } from '../all-work/names'
import { useIssues } from '../../../../lib/workspace/issues/store'
import type { Done } from '../../../../lib/workspace/issues/follow-up'
import { AssigneeField } from '../issues/shared'
import { useJ, type Jt } from './strings'

const OFF: FollowUp = { open: 'none', assignee: '', days: null, sync: false }

export function doneText(j: Jt, d: Done): string {
  return [
    d.opened && j('Issues opened: {{n}}.', { n: d.opened }),
    d.resolved && j('Issues resolved: {{n}}.', { n: d.resolved }),
    d.reopened && j('Issues opened again: {{n}}.', { n: d.reopened }),
    d.grown && j('Open issues with more elements: {{n}}.', { n: d.grown }),
  ].filter(Boolean).join(' ')
}

export default function FollowUpSettings({ project }: { project: Project }) {
  const j = useJ(), tt = useTeamTx()
  const f = project.onDelivery ?? OFF
  const names = everybody(useIssues() ?? [])
  const [who, setWho] = useState(f.assignee), [days, setDays] = useState(f.days === null ? '' : String(f.days))
  const [failed, setFailed] = useState(false)
  // Turned off, the model forgets who and when: so does the form.
  useEffect(() => { setWho(f.assignee); setDays(f.days === null ? '' : String(f.days)) }, [f.assignee, f.days])
  const set = (p: Partial<FollowUp>): void => setFailed(!changeProjects((l) => updateProject(l, project.id, { onDelivery: { ...f, ...p } })))
  return (
    <SettingGroup title={j('When a delivery arrives')}>
      <SettingRow title={j('Open an issue for each failing rule')} detail={j('One per rule, with its elements. If one is already open, the new elements are added to it.')}>
        <select aria-label={j('Open an issue for each failing rule')} className={`${inputClass} sm:!w-auto`} value={f.open} onChange={(e) => set({ open: e.target.value as FollowUp['open'] })}>
          <option value="none">{j('No')}</option><option value="errors">{j('Only errors')}</option><option value="all">{j('Errors and warnings')}</option>
        </select>
      </SettingRow>
      {f.open !== 'none' && (
        <div className="px-4 sm:px-5 py-4 grid gap-3 sm:grid-cols-2">
          <AssigneeField value={who} people={names} tt={tt} onChange={setWho} commit={() => set({ assignee: who })} />
          <Field help="fix-days" label={j('Days to fix it')} hint={j('Leave it empty for no date.')}>
            <input className={`${inputClass} tabular-nums`} inputMode="numeric" value={days} maxLength={3} onChange={(e) => setDays(e.target.value.replace(/\D/g, ''))} onBlur={() => set({ days: days ? Number(days) : null })} />
          </Field>
        </div>
      )}
      <SettingRow title={j('Keep issues up to date')} detail={j('Fixed ones become resolved, and resolved ones that still fail open again. Closed ones are not touched.')}>
        <Toggle checked={f.sync} label={j('Keep issues up to date')} onChange={(sync) => set({ sync })} />
      </SettingRow>
      {failed && <p role="alert" className="px-4 sm:px-5 pb-3 text-[12.5px] text-[var(--danger)]">{j('Not saved: this browser has no storage left. Delete an old project or free some space.')}</p>}
    </SettingGroup>
  )
}
