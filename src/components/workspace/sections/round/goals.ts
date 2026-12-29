// What was agreed for several files, as the queue does it.

import type { Project } from '../../../../lib/workspace/projects/model'
import { arrange, isNewId, type Choice, type PlanRow } from '../../../../lib/workspace/round/plan'
import { blankForm } from '../projects/ProjectForm'
import type { Goal, Plan } from './session'

/** `names`: the ones typed for the new projects. `moved`: the files a person put somewhere else. */
export function goalsOf(p: Plan, choice: Choice, o: { names?: ReadonlyMap<string, string>; moved?: ReadonlySet<number>; discipline?: (code: string) => string; row?: (r: PlanRow, p: Project | undefined) => string } = {}): Map<number, Goal> {
  const out = new Map<number, Goal>(), name = (id: string): string => o.names?.get(id)?.trim() || (p.guess.projects.find((x) => x.id === id) ?? p.projects.find((x: Project) => x.id === id))?.name || ''
  for (const r of arrange(p.projects, p.guess.projects, p.files, choice, p.guess.streams)) {
    const where = [name(r.to), o.row?.(r, p.projects.find((x) => x.id === r.to)), r.label].filter(Boolean).join(' · '), auto = !o.moved?.has(r.key), base = { where, auto, stream: r.stream, discipline: r.discipline }
    out.set(r.key, isNewId(r.to)
      ? { ...base, shared: r.to, to: { newProject: { ...blankForm(), name: name(r.to), discipline: o.discipline?.(r.discipline) ?? '', minScore: null }, discipline: r.discipline } }
      : { ...base, to: { projectId: r.to, stream: r.stream, discipline: r.discipline, ...(auto && !p.projects.find((x: Project) => x.id === r.to)?.deliveries.length ? { blank: true as const } : {}) } })
  }
  return out
}
