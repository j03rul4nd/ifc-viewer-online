// "Use the settings of another project": which one, what there is here and what
// would come, each with its tick. What would only take something away is not
// ticked. Undone whole, and never over what somebody changed since.

import { useState } from 'react'
import { Dialog, Field, Primary, Quiet, SettingGroup, SettingRow, inputClass } from '../../ui'
import { Tick } from '../../kit/Bits'
import { useTx } from '../../i18n'
import type { FollowUp, Project } from '../../../../lib/workspace/projects/model'
import { changeProjects, loadProjects, useProjects } from '../../../../lib/workspace/projects/store'
import { canBeLike, changesFrom, putSettings, settingsOf, stillPut, type Kept, type Setting } from '../../../../lib/workspace/projects/like'
import { checkName } from './ProjectForm'
import { useJ, type Jt } from './strings'

const NAME: Record<Setting, (j: Jt) => string> = { check: (j) => j('Rules for its files'), minScore: (j) => j('Lowest score accepted'), onDelivery: (j) => j('When a delivery arrives'), prices: (j) => j('Your prices') }
/** In the words of its own settings (./FollowUpSettings). */
export const followText = (j: Jt, f: FollowUp): string => [f.open !== 'none' && `${j('Open an issue for each failing rule')}: ${f.open === 'errors' ? j('Only errors') : j('Errors and warnings')}`, f.open !== 'none' && f.assignee && j('For {{who}}', { who: f.assignee }), f.open !== 'none' && f.days !== null && `${j('Days to fix it')}: ${f.days}`, f.sync && j('Keep issues up to date')].filter(Boolean).join(' · ')
function valueOf(k: Setting, s: Kept, j: Jt): string {
  if (k === 'check') return checkName(s.check, j)
  if (k === 'minScore') return s.minScore === null ? j('None') : String(s.minScore)
  if (k === 'prices') return s.prices ? String(Object.keys(s.prices.prices).length) : j('None')
  const f = s.onDelivery
  if (!f) return j('Nothing')
  return followText(j, f)
}

interface Done { from: string; before: Kept; put: Kept; what: Setting[] }

export default function FromAnother({ project, onPut }: { project: Project; onPut: (p: Project) => void }) {
  const tx = useTx(), j = useJ(), others = canBeLike(useProjects()).filter((p) => p.id !== project.id)
  const [open, setOpen] = useState(false), [id, setId] = useState(''), [flip, setFlip] = useState<ReadonlySet<Setting>>(new Set()), [failed, setFailed] = useState(false), [done, setDone] = useState<Done | null>(null)
  if (!others.length && !done) return null
  const from = others.find((p) => p.id === id), list = from ? changesFrom(settingsOf(from), settingsOf(project)) : [], on = (c: { what: Setting; takes: boolean }): boolean => c.takes === flip.has(c.what), chosen = list.filter(on).map((c) => c.what)
  const now = (): Project | undefined => loadProjects().find((p) => p.id === project.id)
  const write = (s: Kept, what: readonly Setting[]): Project | null => { const ok = changeProjects((l) => putSettings(l, project.id, s, what)), p = now(); if (ok && p) onPut(p); return (ok && p) || null }
  const use = (): void => {
    const at = now()
    if (!from || !at) return
    const before = settingsOf(at), p = write(settingsOf(from), chosen)
    if (!p) { setFailed(true); return }
    setDone({ from: from.name, before, put: settingsOf(p), what: chosen }); setOpen(false)
  }
  const back = (): void => {
    const at = now()
    if (!done || !at) return
    if (write(done.before, stillPut(settingsOf(at), done.put, done.what))) { setDone(null); setFailed(false) } else setFailed(true)
  }
  const full = failed && <p role="alert" className="mb-3 text-[13px] text-[var(--danger)]">{j('Not saved: this browser has no storage left. Delete an old project or free some space.')}</p>
  return (
    <>
      <SettingGroup title={j('Use the settings of another project')}>
      <SettingRow title={done ? j('Here are now the ones of “{{name}}”.', { name: done.from }) : j('Its rules, its lowest score, what is done with each delivery and its prices')}>
        {done ? <Quiet onClick={back}>{tx('Undo')}</Quiet> : <Quiet onClick={() => { setId(''); setFlip(new Set()); setFailed(false); setOpen(true) }}>{j('Choose project')}</Quiet>}
      </SettingRow>
      </SettingGroup>
      {!open && full}
      {open && (
        <Dialog title={j('Use the settings of another project')} onClose={() => setOpen(false)} footer={<><Quiet onClick={() => setOpen(false)}>{tx('Cancel')}</Quiet><Primary disabled={!chosen.length} onClick={use}>{j('Use them here')}</Primary></>}>
          {full}
          <Field label={tx('Project')}>
            <select className={inputClass} value={id} onChange={(e) => { setId(e.target.value); setFlip(new Set()) }}>
              <option value="">{j('Choose project')}</option>
              {others.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </Field>
          {from && <div className="mt-4" data-testid="from-another">{list.length === 0 ? <p className="text-[13px]">{j('Both have the same settings.')}</p> : list.map((c) => (
            <Tick key={c.what} checked={on(c)} onChange={() => setFlip((s) => { const n = new Set(s); if (!n.delete(c.what)) n.add(c.what); return n })} why={`${valueOf(c.what, settingsOf(project), j)} → ${valueOf(c.what, settingsOf(from), j)}`}>{NAME[c.what](j)}</Tick>
          ))}</div>}
        </Dialog>
      )}
    </>
  )
}
