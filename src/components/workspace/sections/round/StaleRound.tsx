// The version this one was compared with is not the one before it any more. Its
// numbers are not shown nor sent: it is compared again, by itself the first time.

import { useEffect, useState } from 'react'
import { Primary, Skeleton } from '../../ui'
import type { Delivery, Project } from '../../../../lib/workspace/projects/model'
import { compareAgain, remake, useAgain } from './again'
import { useR } from './strings'

export default function StaleRound({ project, d }: { project: Project; d: Delivery }) {
  const r = useR(), now = useAgain(d.id)
  // It is on its way to another project: everything else follows it first.
  const moving = !!project.split?.todo || !!project.unsplit, [tried, setTried] = useState(false)
  useEffect(() => {
    if (!moving) { compareAgain(project, d.id, true); return }
    let live = true
    void import('../../../../lib/workspace/round/separate').then((m) => m.finishSeparation(project.id, { remake })).catch(() => false).then(() => { if (live) setTried(true) })
    return () => { live = false }
  }, [moving, project, d.id])
  if (moving && !tried) return <Skeleton rows={4} />
  return (
    <div data-testid="round-stale" className="rounded-[10px] border border-dashed border-[var(--border-strong)] px-5 py-10 text-center">
      <p className="text-[14px] font-medium">{r('It has to be compared again')}</p>
      <p role="status" className="mt-1 mx-auto max-w-[56ch] text-[13px] text-[var(--text-dim)]">{now === 'working' ? r('Comparing again…') : now === 'failed' ? r('It could not be compared again.') : r('The version before it is another one now, so what was said of this one is no longer right.')}</p>
      {now !== 'working' && <div className="mt-4"><Primary className="!h-[44px] sm:!h-[36px]" onClick={() => compareAgain(project, d.id)}>{r('Compare again')}</Primary></div>}
    </div>
  )
}
