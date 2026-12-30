// "This one holds": somebody says which version is the good one, and why. A line
// with a name and a day; it can be taken back, and it moves no version.

import { useMemo, useState } from 'react'
import { usePlaces } from '../../../../lib/evidence/rows'
import { loadPerson } from '../../../../lib/workspace/projects/gate'
import { latestIn, streamOf, type Delivery, type Project } from '../../../../lib/workspace/projects/model'
import { holdNoMore, holdsIn, sayHolds, takeHoldBack, type Holds as Said } from '../../../../lib/workspace/round/holds'
import { TextField } from '../../../workspace/kit/Fields'
import { Dialog, Primary, Quiet } from '../../../workspace/ui'
import { useM } from './strings'

export function useHolds(p: Project | undefined, stream: string | null): Said | null {
  const places = usePlaces(p && stream !== null ? p.id : '')
  return useMemo(() => (p && stream !== null && places !== 'loading' ? holdsIn(places.rows, stream, p) : null), [p, stream, places])
}
const small = 'min-h-[44px] sm:min-h-[28px] rounded-[6px] text-left text-[13px] text-[var(--text-dim)] hover:text-[var(--text)] underline decoration-[var(--hair)] hover:decoration-current underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]'

/** Under each version: the button, or what was said. */
export function HoldsCell({ project, d, said, onAsk, readOnly }: { project: Project; d: Delivery; said: Said | null; onAsk: () => void; readOnly?: boolean }) {
  const { t, lang } = useM()
  // One was said: to say another, this one is taken back first. The same words under two versions would say that both hold.
  if (said?.of !== d.id) return readOnly || said ? null : <button type="button" data-testid="holds-ask" className={small} onClick={onAsk}>{t('This one holds')}</button>
  return (
    <div data-testid="holds-said" className="text-[13px] [overflow-wrap:anywhere]">
      <p className="font-semibold">{t('This one holds')}</p>
      <p className="text-[12px] text-[var(--text-dim)]">{[said.by, new Date(said.at).toLocaleDateString(lang, { day: 'numeric', month: 'short' })].filter(Boolean).join(', ')}</p>
      {said.why && <p className="mt-0.5">{said.why}</p>}
      {!readOnly && <button type="button" className={small} onClick={() => void holdNoMore(project.id, loadPerson(), streamOf(d))}>{t('It does not any more')}</button>}
    </div>
  )
}

export function HoldsDialog({ project, d, among, onClose, onSaid }: { project: Project; d: Delivery; among: readonly string[]; onClose: () => void; onSaid: (undo: () => void) => void }) {
  const { t } = useM(), [why, setWhy] = useState(''), [bad, setBad] = useState(false), [busy, setBusy] = useState(false), last = latestIn(project, streamOf(d))
  const save = async (): Promise<void> => { setBusy(true); const undo = await sayHolds(project.id, loadPerson(), d, why, among); setBusy(false); if (undo === null) { setBad(true); return } onSaid(() => void takeHoldBack(project.id, undo)); onClose() }
  return (
    <Dialog title={t('{{v}} holds', { v: d.label })} onClose={onClose} footer={<><Quiet onClick={onClose}>{t('Cancel')}</Quiet><Primary data-main busy={busy && t('Saving…')} onClick={() => void save()}>{t('Say that {{v}} holds', { v: d.label })}</Primary></>}>
      <div className="grid gap-4">
        <TextField label={t('Why (if you want to say it)')} value={why} onChange={setWhy} maxLength={500} autoFocus onKeyDown={(e) => { if (e.key === 'Enter' && !busy) void save() }} />
        <p className="text-[13px] text-[var(--text-dim)]">{t('It is written with your name and the day, and it can be taken back.')}{last && last.id !== d.id ? ` ${t('{{v}} is the last one that came and goes on being the one that is checked: to go on from {{w}}, ask for the next version to be made from it.', { v: last.label, w: d.label })}` : ''}</p>
        {bad && <p role="alert" className="text-[13px] text-[var(--danger)]">{t('It could not be kept: this browser has no room left.')}</p>}
      </div>
    </Dialog>
  )
}
