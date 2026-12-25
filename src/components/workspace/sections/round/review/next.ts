// After a review, the one that comes next: another discipline of the project
// that still asks for something, in the order of Today. Read only at the end.

import { useEffect, useState } from 'react'
import { openReview } from '../../../../../lib/workspace/decide/open'
import { localDay } from '../../../../../lib/workspace/issues/model'
import type { Project } from '../../../../../lib/workspace/projects/model'
import { readVersion, type VersionRead } from '../reads'
import { useR } from '../strings'
import { waiting } from '../today'
import { newest } from '../view'
import { chainText } from '../words'

export interface Next { id: string; /** "Structure · v2". */ name: string; left: number }

/** The first of these versions that has something to decide, and how much. */
export function firstOf(project: Project, versions: readonly VersionRead[]): { d: VersionRead['d']; left: number } | null {
  const l = waiting({ projects: [project], versions, issues: [], steps: [], checks: [], gone: new Set(), day: localDay(), backup: { due: false, last: null } })
  for (const w of l) if (w.about === 'version' && w.read.left.some((x) => !x.done)) return { d: w.read.d, left: w.read.left.filter((x) => !x.done).length }
  return null
}

export function useNext(project: Project, deliveryId: string, on: boolean): Next | null {
  const r = useR(), [got, set] = useState<{ of: string; found: ReturnType<typeof firstOf> } | null>(null)
  useEffect(() => {
    if (!on) return
    let live = true
    void (async () => {
      const read: VersionRead[] = []
      // One after another: a round can be some megabytes, and only the figures stay.
      for (const d of newest(project)) if (d.id !== deliveryId) { const o = await openReview(project.id, d.id).catch(() => null); if (!live) return; read.push(readVersion(project, d, o?.ok ? o.input : 'unread')) }
      if (live) set({ of: deliveryId, found: firstOf(project, read) })
    })()
    return () => { live = false }
  }, [project, deliveryId, on])
  return on && got?.of === deliveryId && got.found ? { id: got.found.d.id, name: [chainText(r, project, got.found.d), got.found.d.label].filter(Boolean).join(' · '), left: got.found.left } : null
}
