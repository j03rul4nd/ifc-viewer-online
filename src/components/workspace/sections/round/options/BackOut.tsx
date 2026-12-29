// On the page of the last version: what it was, and the way back. An option that
// was chosen and was not the one, or a file that came in as the next version and
// was another option. When it is too late it says why, and nothing is offered.

import { useEffect, useState } from 'react'
import { Dialog, Primary, Quiet } from '../../../ui'
import { useTx } from '../../../i18n'
import { useIssues } from '../../../../../lib/workspace/issues/store'
import { usePlacesTurn } from '../../../../../lib/evidence/rows'
import { useLog } from '../../../../../lib/workspace/decide/log'
import { useGateLog } from '../../../../../lib/workspace/projects/gate'
import { isOption } from '../../../../../lib/workspace/projects/lines'
import { latestIn, previous, streamOf, type Delivery, type Project } from '../../../../../lib/workspace/projects/model'
import type { Back } from '../../../../../lib/workspace/round/choose'
import { openWorkspace } from '../../MyChecklist'
import { PersonField, useLacks, usePerson } from '../../issues/shared'
import { undo, wasOption as makeOption } from '../choosing'
import { useR } from '../strings'
import { roundPath } from '../view'
import { big, heldText } from './Deciding'
import { laneOf, lanesOf, wasOption } from './lanes'
import { optionsPath } from './path'
import { useO } from './strings'
import LeftIssues from './LeftIssues'
import Then from './Then'
import { endText, nameText } from './words'

type No = Exclude<Back, { ok: true }>['why']
const link = 'inline-flex items-center min-h-[44px] sm:min-h-[28px] text-[13px] text-[var(--accent-text)] hover:underline underline-offset-2 rounded-[6px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]'

export default function BackOut({ project, d, onOffer }: { project: Project; d: Delivery; /** The page puts “It was another option” in its own “More”, and here is only the window. */ onOffer?: (open: (() => void) | null) => void }) {
  const tx = useTx(), r = useR(), o = useO(), stream = streamOf(d), was = wasOption(project, d), lane = was ? laneOf(project, was) : null, before = previous(project, d.id), last = latestIn(project, stream)?.id === d.id
  // An undone choice opens again its option: without its versions there is none to open.
  const can = last && !isOption(stream) && (was ? !!lane!.last : !!before)
  // Any of these can be what holds it, here or in another tab: it is asked again when one changes.
  const issues = useIssues(), gates = useGateLog(), log = useLog(project.id), turn = usePlacesTurn(project.id), [held, setHeld] = useState<No | null | 'asking'>('asking'), [open, setOpen] = useState(false), [busy, setBusy] = useState(false), [failed, setFailed] = useState<No | null>(null), [me, setMe] = usePerson(), [ask, setAsk] = useState(false), { lacks, press } = useLacks(true, !!was && !me.trim())
  useEffect(() => { if (!can) return; let on = true; void import('../../../../../lib/workspace/round/choose').then((m) => m.whyHeld(project.id, d.id)).then((h) => { if (on) setHeld(h) }).catch(() => { if (on) setHeld('unknown') }); return () => { on = false } }, [can, project, d.id, issues, gates, log, turn])
  const free = can && (held === null || (held === 'only' && !!was)), offers = free && !was && !isOption(stream), start = (): void => { setFailed(null); setAsk(!!was && !me.trim()); setOpen(true) }
  useEffect(() => { onOffer?.(offers ? start : null); return () => onOffer?.(null) }, [offers, onOffer]) // eslint-disable-line react-hooks/exhaustive-deps
  if (isOption(stream) || (!was && !can)) return null
  const name = was ? nameText(r, project, was) : ''
  const go = async (): Promise<void> => {
    setBusy(true); setFailed(null)
    const back = await (was ? undo(project.id, d.id, me.trim()) : makeOption(project.id, d.id)).catch((): Back => ({ ok: false, why: 'no-room' }))
    setBusy(false)
    if (!back.ok) { setFailed(back.why); return }
    setOpen(false); openWorkspace(was ? optionsPath(project.id, stream) : roundPath(project.id, d.id))
  }
  const at = lane?.line?.end?.at, withIt = !!at && lanesOf(project, stream).some((l) => l.state === 'kept' && l.line?.end?.at === at)
  const says = was ? [o('{{label}} is taken out, and {{option}} is studied again.', { label: d.label, option: name }), withIt && o('The options that were put away with it are studied again too.'), o('No file is deleted.'), !ask && !!me.trim() && o('It stays written that {{who}} undid it, and when.', { who: me.trim() })]
    : [o('{{before}} is the current version again.', { before: before?.label ?? '' }), o('This file stays, as an option of {{before}}: the two can be compared.', { before: before?.label ?? '' }), o('Its review stops counting for the project.')]
  return (
    <div data-testid="back-out" className="mb-4 empty:hidden flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-[var(--text-dim)]">
      {was && <p className="min-w-0 [overflow-wrap:anywhere]"><span className="text-[var(--text)]">{o('It was {{option}}.', { option: name })}</span> {lane && endText(o, lane, project, r)}</p>}
      {was && <div className="basis-full order-last empty:hidden"><Then end={lane?.line?.end} project={project} /></div>}
      {was && at && <div className="basis-full order-last empty:hidden text-[var(--text)]"><LeftIssues project={project} stream={stream} at={at} /></div>}
      {was && !last ? <p>{o('The choice cannot be undone any more.')} {heldText(o, r, 'not-last')}</p> : can && held !== 'asking' && (free ? !(onOffer && offers) && <button type="button" className={link} onClick={start}>{was ? o('Undo the choice') : o('It was another option')}</button>
        // Of a version that nobody said was an option there is nothing to explain.
        : was && held && <p className="min-w-0 [overflow-wrap:anywhere]">{o('The choice cannot be undone any more.')} {heldText(o, r, held)}</p>)}
      {open && <Dialog title={was ? o('{{before}} will be the current one again', { before: before?.label ?? name }) : o('This version will be an option')} onClose={() => { if (!busy) setOpen(false) }} footer={<><Quiet className={big} disabled={busy} onClick={() => setOpen(false)}>{tx('Cancel')}</Quiet><Primary className={big} disabled={busy} onClick={() => press(() => void go())}>{was ? o('Undo the choice') : o('It was another option')}</Primary></>}>
        {failed && <p role="alert" className="mb-3 text-[15px] text-[var(--danger)]">{o('It was not done.')} {heldText(o, r, failed)}</p>}
        <ul className="list-disc pl-5 space-y-1.5 text-[15px] leading-[1.5]">{says.filter((x): x is string => !!x).map((x) => <li key={x}>{x}</li>)}</ul>
        {ask && <div className="mt-4"><PersonField me={me} setMe={setMe} lacks={lacks[0]} /></div>}
      </Dialog>}
    </div>
  )
}
