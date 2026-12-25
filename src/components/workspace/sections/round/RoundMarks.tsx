// What the rounds say of the versions in the table of a project, in one look:
// the ones of another building, and the ones to compare again, which starts here.

import { useEffect } from 'react'
import type { Project } from '../../../../lib/workspace/projects/model'
import { getRound } from '../../../../lib/workspace/round/store'
import { outOfPlace } from '../../../../lib/workspace/round/buildings'
import { isOtherModel, isStale } from '../../../../lib/workspace/round/stale'
import { openWorkspace } from '../MyChecklist'
import { compareAgain, remake, useAgainEnded } from './again'
import { useLines } from './session'
import { roundPath } from './view'
import { useR } from './strings'

/** `other`: out of place. `apart`: not comparable with the one before it. `stale`: to compare again. */
export type Mark = 'other' | 'apart' | 'stale'
export type Marks = ReadonlyMap<string, Mark>

export default function RoundMarks({ project, onMarks }: { project: Project; onMarks: (m: Marks) => void }) {
  const ended = useLines().filter((l) => l.state === 'done').length + useAgainEnded()
  useEffect(() => {
    let live = true
    void (async () => {
      // A move that was cut short is finished before looking.
      if (project.split?.todo || project.unsplit) await import('../../../../lib/workspace/round/separate').then((m) => m.finishSeparation(project.id, { remake })).catch(() => false)
      const out = new Map<string, Mark>(), breaks = new Set<string>()
      for (const d of project.deliveries) {
        const r = live ? await getRound(d.id) : null
        if (!live) return
        if (!r) { if (d.recount) compareAgain(project, d.id, true); continue }
        if (isStale(project, r)) { out.set(d.id, 'stale'); compareAgain(project, d.id, true) } else if (r.model.failure === 'other-model') { out.set(d.id, 'apart'); if (isOtherModel(r)) breaks.add(d.id) }
      }
      for (const id of breaks) { const [first] = outOfPlace(project, id, (d) => breaks.has(d.id)); if (first) out.set(first.id, 'other') }
      if (live) onMarks(out)
    })()
    return () => { live = false }
  }, [project, ended, onMarks])
  return null
}

export function OtherMark({ project, deliveryId, label }: { project: Project; deliveryId: string; label: string }) {
  const r = useR()
  return <button type="button" data-testid="other-building" aria-label={`${label}: ${r('It looks like another building')}`} onClick={() => openWorkspace(roundPath(project.id, deliveryId))} className="block py-[13px] -my-[8px] sm:py-0.5 sm:my-0 text-left text-[12.5px] text-[var(--text-dim)] underline decoration-[var(--border-strong)] underline-offset-[3px] hover:text-[var(--text)] rounded-[4px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]">{r('It looks like another building')}</button>
}
