// The way out of a round: what is still to hand out, and the button that opens it.

import { useMemo } from 'react'
import { Primary, Quiet, fmtInt } from '../../../ui'
import type { Delivery, Project } from '../../../../../lib/workspace/projects/model'
import { useUndecided } from '../../../../../lib/workspace/decide/useUndecided'
import { useIssues } from '../../../../../lib/workspace/issues/store'
import { toAssign } from '../../../../../lib/workspace/round-send/send'
import type { Round } from '../../../../../lib/workspace/round/types'
import { openWorkspace } from '../../MyChecklist'
import { newest, roundPath, sortProposals } from '../view'
import { pasteAnswer } from './paste'
import { useS } from './strings'

export const sendPath = (projectId: string, deliveryId: string): string => `${roundPath(projectId, deliveryId)}/send`
export const isSendPath = (pathname: string): boolean => /\/round\/[^/]+\/send\/?$/.test(pathname)

export default function SendBar({ round, project, d, quiet }: { round: Round; project: Project; d: Delivery; /** The screen has another main button now. */ quiet?: boolean }) {
  const { s } = useS(), issues = useIssues()
  // An old version is kept for its minutes: what it says of problems and issues is not of today.
  const old = !newest(project).some((x) => x.id === d.id)
  const open = useUndecided({ project, delivery: d, round, issues })
  const left = useMemo(() => (issues && !old && open !== 'loading' ? toAssign({ project, round: open.round, issues }).reduce((n, x) => n + x.items.length, 0) : 0), [issues, old, project, open])
  // One main button in the screen: what looks fixed is decided first.
  const Button = quiet || old || sortProposals(round.proposals).fixed.length ? Quiet : Primary
  return (
    <div data-testid="round-send-bar" className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-2">
      <Button className="!h-[44px] sm:!h-[36px]" onClick={() => openWorkspace(sendPath(project.id, d.id))}>{s('Prepare to send')}</Button>
      <Quiet className="!h-[44px] sm:!h-[36px]" onClick={pasteAnswer}>{s('Paste an answer')}</Quiet>
      {left > 0 && <p className="text-[13px] text-[var(--text-dim)]">{left === 1 ? s('1 new problem without an issue') : s('{{n}} new problems without an issue', { n: fmtInt(left) })}</p>}
    </div>
  )
}
