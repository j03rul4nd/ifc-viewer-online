// Which projects of the person a set of rules would suit, and why.

import { useEffect, useMemo, useState } from 'react'
import type { Clues } from '../../lib/requirements/suggest/clues'
import { cluesOfProject } from '../../lib/requirements/suggest/project-clues'
import { fits } from '../../lib/requirements/suggest/suggest'
import { useOwnProjects } from '../../lib/workspace/projects/store'
import type { RuleSet } from './sections/rules/rules-lib'
import { useSuggestWords } from './suggest-i18n'

/** Projects whose files are read: the ones worked on last. */
const LOOK = 12

export function useFits(s: RuleSet): { title: string; list: Array<{ id: string; name: string; why: string }> } {
  const w = useSuggestWords(), projects = useOwnProjects(), [clues, setClues] = useState<ReadonlyMap<string, Clues>>(new Map())
  const open = useMemo(() => projects.filter((p) => !p.archived && !p.example && p.check.kind === 'profile').sort((a, b) => b.updated.localeCompare(a.updated)), [projects])
  useEffect(() => {
    let on = true
    void (async () => { const m = new Map<string, Clues>(); for (const p of open.slice(0, LOOK)) { m.set(p.id, await cluesOfProject(p)); if (!on) return } setClues(m) })()
    return () => { on = false }
  }, [open])
  const list = useMemo(() => fits(s, open.length === projects.length ? open : projects, (id) => clues.get(id)).slice(0, 5).map(({ project, why }) => ({ id: project.id, name: project.name, why: why.kind === 'data' ? w('fitData', { what: why.names.slice(0, 2).join(', ') }) : why.kind === 'client' ? w('fitClient', { client: why.client }) : '' })), [s, open, projects, clues, w])
  return { title: w('fits'), list }
}
