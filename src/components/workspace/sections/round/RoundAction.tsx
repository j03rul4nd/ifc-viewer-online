// The first action of a delivery: its round, or to make it when it was checked
// before there were rounds.

import { useEffect, useState } from 'react'
import { Quiet } from '../../ui'
import type { Delivery, Project } from '../../../../lib/workspace/projects/model'
import { roundIds } from '../../../../lib/workspace/round/store'
import { openWorkspace } from '../MyChecklist'
import { session, useLines } from './session'
import { roundPath } from './view'
import { useR } from './strings'

/** Asked once for the whole list. */
let asked: Promise<ReadonlySet<string>> | null = null
const ask = (): Promise<ReadonlySet<string>> => (asked ??= roundIds().finally(() => setTimeout(() => { asked = null }, 0)))

export default function RoundAction({ project, d }: { project: Project; d: Delivery }) {
  const r = useR(), [has, setHas] = useState<boolean | null>(null), lines = useLines()
  const ended = lines.filter((l) => l.state === 'done').length, busy = lines.some((l) => l.state !== 'done' && l.state !== 'failed' && l.make === d.id)
  useEffect(() => { let live = true; void ask().then((s) => { if (live) setHas(s.has(d.id)) }); return () => { live = false } }, [d.id, ended])
  if (has === null) return null
  return has
    ? <Quiet onClick={() => openWorkspace(roundPath(project.id, d.id))}>{r('Round')}</Quiet>
    : <Quiet disabled={busy} onClick={() => session.make(project.id, d.id, d.fileName, `${project.name} · ${d.label}`)}>{r('Prepare the round')}</Quiet>
}
