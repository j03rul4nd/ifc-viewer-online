// What is attached to each issue, by its name, for the report on paper: whoever
// reads it knows that there is more than what is printed.

import { attachedTo } from '../../../../lib/evidence/spots'
import { evidenceOf } from '../../../../lib/evidence/store'
import type { Issue } from '../../../../lib/workspace/issues/model'

export async function filesOf(issues: readonly Issue[]): Promise<(i: Issue) => string[]> {
  const at = new Map<string, string[]>()
  for (const p of new Set(issues.flatMap((i) => i.projectId ?? []))) {
    const e = await evidenceOf(p).catch(() => null), all = e ? [...e.proofs, ...e.papers.filter((x) => !e.proofs.some((y) => y.id === x.id))] : []
    for (const i of issues) if (i.projectId === p) { const its = [...attachedTo(all, 'issue', i.guid), ...all.filter((x) => x.id === i.site?.proof)]; if (its.length) at.set(i.guid, [...new Set(its.map((x) => x.name))]) }
  }
  return (i) => at.get(i.guid) ?? []
}
