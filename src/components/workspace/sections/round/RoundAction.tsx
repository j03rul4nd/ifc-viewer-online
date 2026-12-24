// The first action of a delivery: its round, or to make it when it was checked
// before there were rounds. With one, the old comparison would answer the same
// question: it is in the details.

import { useEffect, useState, type ReactNode } from 'react'
import { useTx } from '../../i18n'
import { Quiet } from '../../ui'
import type { Delivery, Project } from '../../../../lib/workspace/projects/model'
import { roundIds } from '../../../../lib/workspace/round/store'
import { openWorkspace } from '../MyChecklist'
import { useAgain, useAgainEnded } from './again'
import { session, useLines } from './session'
import { roundPath } from './view'
import { useR } from './strings'

/** Asked once for the whole list. */
let asked: Promise<ReadonlySet<string>> | null = null
const ask = (): Promise<ReadonlySet<string>> => (asked ??= roundIds().finally(() => setTimeout(() => { asked = null }, 0)))

export default function RoundAction({ project, d, children, compare, more = children }: { project: Project; d: Delivery; children: ReactNode; compare: ReactNode; /** Beside "Open", when it has a round. */ more?: ReactNode }) {
  const r = useR(), tx = useTx(), [has, setHas] = useState<boolean | null>(null), lines = useLines()
  const ended = lines.filter((l) => l.state === 'done').length + useAgainEnded(), again = useAgain(d.id) === 'working', busy = again || lines.some((l) => l.state !== 'done' && l.state !== 'failed' && l.make === d.id)
  useEffect(() => { let live = true; void ask().then((s) => { if (live) setHas(s.has(d.id)) }); return () => { live = false } }, [d.id, ended])
  if (has === null) return <>{children}</>
  return has
    ? <><Quiet onClick={() => openWorkspace(roundPath(project.id, d.id))}>{tx('Open')}</Quiet>{more}</>
    : <><Quiet disabled={busy} onClick={() => session.make(project.id, d.id, d.fileName, `${project.name} · ${d.label}`)}>{r('Prepare this version')}</Quiet>{children}{compare}</>
}
