// The rest of the workspace (Overview, search, checklists, client pages) reads
// projects in the sample account's shape. This gives it the real ones, once
// there is at least one, and the sample ones until then.

import { useMemo } from 'react'
import type { SampleProject } from '../../../components/workspace/sample-data'
import type { Project } from './model'
import { useOwnProjects } from './store'
import { localDayOf } from '../../site/local-date'

export const asSample = (p: Project): SampleProject => ({
  id: p.id, name: p.name, client: p.client, discipline: p.discipline,
  // Oldest to newest, as in the sample data.
  versions: p.deliveries.map((d) => ({ label: d.label, date: localDayOf(d.at), score: d.score, issues: d.total, newIssues: d.newIssues, fixedIssues: d.fixedIssues })),
})

/** Those screens always read the last delivery, so a project with none is left out. */
export function useWorkspaceProjects(sample: SampleProject[]): SampleProject[] {
  const real = useOwnProjects()
  return useMemo(() => (real.length ? real.filter((p) => !p.archived && p.deliveries.length > 0).map(asSample) : sample), [real, sample])
}
