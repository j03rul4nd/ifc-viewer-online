// Where a problem is, on every page that asks it: its panel in Work, its own page
// and the model. The same four states, and the last one who decides counts.

import { Fragment } from 'react'
import { inputClass } from '../../ui'
import { useTeamTx } from '../team/i18n'
import { useRoundOn } from '../round/on'
import { useExtras } from '../all-work/data'
import { useA } from '../all-work/strings'
import { laneText, useLanes } from '../../theirs/use'
import { laneOf, OURS, toLane, type Lane } from '../../../../lib/workspace/theirs/steps'
import { lookAt, NO_PROJECT, sayWork } from '../../../../lib/workspace/work/extra'
import { issueCol, issueKeyOf } from '../../../../lib/workspace/work/work-all'
import { patchIssue, STATUSES, type Issue, type Status } from '../../../../lib/workspace/issues/model'
import { changeIssue } from '../../../../lib/workspace/issues/store'
import { statusText } from './shared'

export default function StatusSelect({ issue: i, me, className = '', label, onSaved }: { issue: Issue; me: string; className?: string; /** Without one, the page has it beside. */ label?: string; onSaved?: (ok: boolean) => void }) {
  const tt = useTeamTx(), a = useA(), round = useRoundOn(), place = i.projectId || NO_PROJECT
  const said = useExtras(round ? place : null)?.work.get(issueKeyOf(i)), look = said?.look, col = issueCol(i, look), review = round && col === 'review', lanes = useLanes(i.projectId || undefined), at = { col, step: said?.step }
  const move = (to: Status | 'review'): void => {
    // The last one who decides counts: that it waits to be looked at is said after its state, or its state would win.
    void changeIssue(i.guid, (x) => patchIssue(x, { status: to === 'review' ? 'in_progress' : to }, me)).then((ok) => { if (ok && round) void sayWork(place, me, issueKeyOf(i), { look: lookAt(to === 'review', new Date().toISOString()) }); onSaved?.(ok) })
  }
  if (round && lanes !== OURS && lanes.some((l) => l.name)) {
    const go = async (to: Lane): Promise<void> => {
      const c = toLane(at, to, lanes); if (!c) return
      const ok = !c.col || await changeIssue(i.guid, (x) => patchIssue(x, { status: c.col === 'todo' ? 'open' : c.col === 'done' ? 'resolved' : 'in_progress' }, me))
      if (ok) await sayWork(place, me, issueKeyOf(i), { step: c.step ?? '', ...(c.col ? { look: lookAt(c.col === 'review', new Date().toISOString()) } : {}) })
      onSaved?.(ok)
    }
    return <select aria-label={label} className={`${inputClass} ${className}`} value={laneOf(at, lanes).id} onChange={(e) => void go(lanes.find((l) => l.id === e.target.value)!)}>{lanes.map((l) => <option key={l.id} value={l.id}>{laneText(a, l)}</option>)}</select>
  }
  return (
    <select aria-label={label} className={`${inputClass} ${className}`} value={review ? 'review' : i.status} onChange={(e) => move(e.target.value as Status | 'review')}>
      {STATUSES.map((s) => <Fragment key={s}>{round && s === 'resolved' && <option value="review">{a('To review')}</option>}<option value={s}>{statusText(tt, s)}</option></Fragment>)}
    </select>
  )
}
