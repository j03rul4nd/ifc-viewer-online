// The clashes of a project that nobody has decided about, in words, and what is
// not known of them. Read one version after another, as Today does.

import { useEffect, useState } from 'react'
import { useDecisionsChanged } from '../../../lib/workspace/decide/log'
import { openReview, runOf } from '../../../lib/workspace/decide/open'
import { lookOver } from '../../../lib/workspace/decide/review'
import { useIssues } from '../../../lib/workspace/issues/store'
import type { Crossing } from '../../../lib/workspace/meeting/points'
import type { Project } from '../../../lib/workspace/projects/model'
import type { ClashRun } from '../../../lib/workspace/round-clash/types'
import { useClashesFound } from '../sections/round/clash/session'
import { readClashes, type ClashRead } from '../sections/round/reads'
import { sentenceOf } from '../sections/round/review/say'
import { newest } from '../sections/round/view'

export interface Crossings { ready: boolean; list: Crossing[]; /** What the search is worth. */ state: ClashRead['state']; /** Versions whose decisions cannot be read here. */ unread: number }
export function useCrossings(project: Project | undefined, lang: string): Crossings {
  const issues = useIssues(), decided = useDecisionsChanged(), found = useClashesFound(), [got, set] = useState<Crossings>({ ready: false, list: [], state: 'alone', unread: 0 })
  useEffect(() => {
    if (!project || !issues) return
    let live = true
    void (async () => {
      const list: Crossing[] = [], runs: Array<ClashRun | null> = [], now = newest(project)
      let unread = 0
      for (const d of now) {
        const o = await openReview(project.id, d.id).catch(() => null)
        if (now.length > 1) runs.push(await runOf(project, d.id).catch(() => null))
        if (!live) return
        if (!o || (!o.ok && o.why === 'blocked')) { unread++; continue }
        if (o.ok) for (const x of lookOver(o.input).items) if (x.about === 'cause' && !x.done) list.push({ key: x.id, deliveryId: d.id, title: sentenceOf(x, o.input, lang), size: x.size, severity: x.severity })
      }
      set({ ready: true, list, state: readClashes(project, runs).state, unread })
    })()
    return () => { live = false }
  }, [project, issues, decided, found, lang])
  return got
}
