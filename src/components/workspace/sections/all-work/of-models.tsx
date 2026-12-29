// The list, of some models of a project: the problems with a piece in one of
// them, and what each of them has to be told of a version.

import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { isOfModels, nowOf, readOf, streamsOfIssue, writeOf } from '../../../../lib/workspace/bcf/pieces'
import { streamOf } from '../../../../lib/workspace/projects/model'
import { issueIn, type Entry, type Filter } from '../../../../lib/workspace/work/work-all'
import About from '../../groups/About'
import { useProjectModels } from '../../groups/useProjectModels'
import type { All } from './data'

type Has = Awaited<ReturnType<typeof nowOf>>
export function useOfModels(all: All, filter: Filter, set: (f: Partial<Filter>) => void): { /** Null: of all of them. */ isOf: ((e: Entry) => boolean) | null; about: ReactNode } {
  const project = all.projects.find((p) => p.id === filter.project) ?? (all.projects.length === 1 && !filter.project ? all.projects[0] : undefined), models = useProjectModels(project)
  const on = useMemo(() => { const l = filter.of ? new Set(readOf(filter.of)) : null, known = l && models.filter((m) => l.has(m.stream)); return known?.length && known.length < models.length ? new Set(known.map((m) => m.stream)) : null }, [filter.of, models])
  // What the models have is only read when somebody asks for some of them.
  const [has, setHas] = useState<{ of: string; map: Has } | null>(null), key = on && project ? models.map((m) => m.d.id).join() : ''
  useEffect(() => { if (!key || !project) return; let live = true; void nowOf(project).then((map) => { if (live) setHas({ of: key, map }) }); return () => { live = false } }, [key]) // eslint-disable-line react-hooks/exhaustive-deps
  const isOf = useMemo(() => {
    const map = has?.of === key ? has.map : null; if (!on || !map || !project) return null
    return (e: Entry): boolean => { const i = issueIn(e); return i ? isOfModels(streamsOfIssue(i, project, map), on) : 'delivery' in e.of && on.has(streamOf(e.of.delivery)) }
  }, [on, has, key, project])
  return { isOf, about: project && models.length > 1 && (filter.of || all.issues.some((i) => i.projectId === project.id)) ? <About projectId={project.id} models={models} value={on ?? new Set(models.map((m) => m.stream))} onChange={(s) => { if (s.size) set({ of: s.size < models.length ? writeOf(s) : undefined }) }} /> : null }
}
