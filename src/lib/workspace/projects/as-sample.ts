// The rest of the workspace (Overview, search, checklists, client pages) reads
// projects in the sample account's shape. This gives it the real ones, once
// there is at least one, and the sample ones until then.

import { useMemo } from 'react'
import type { SampleProject } from '../../../components/workspace/sample-data'
import { refOf } from '../round-send/name'
import { official, officialStreams } from './lines'
import { streamOf, type Project } from './model'
import { useOwnProjects } from './store'
import { localDayOf } from '../../site/local-date'

/** With several disciplines, one version says nothing of the one that came before it in the list: it may be of another model. */
const several = (p: Project): boolean => officialStreams(p).length > 1

export const asSample = (p: Project): SampleProject => ({
  id: p.id, name: p.name, client: p.client, discipline: p.discipline,
  // Oldest to newest, as in the sample data.
  versions: official(p).map((d) => ({ ...(several(p) ? { model: refOf(p, d), stream: streamOf(d) } : {}), label: d.label, date: localDayOf(d.at), score: d.score, issues: d.total, newIssues: d.newIssues, fixedIssues: d.fixedIssues })),
})

/** Those screens always read the last delivery, so a project with none is left out. */
export function useWorkspaceProjects(sample: SampleProject[]): SampleProject[] {
  const real = useOwnProjects()
  return useMemo(() => (real.length ? real.filter((p) => !p.archived && official(p).length > 0).map(asSample) : sample), [real, sample])
}
