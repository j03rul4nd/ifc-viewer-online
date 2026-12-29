// The project the open model is of, asked without loading any of the rest.

import { useMemo } from 'react'
import { knownAs } from '../../../../lib/open-mine/open'
import { useMine, type Own } from '../../../../lib/open-mine/state'
import type { Project } from '../../../../lib/workspace/projects/model'
import { useProjects } from '../../../../lib/workspace/projects/store'
import { useSceneStore } from '../../../../stores/sceneStore'

export interface Main { modelId: string; own: Own; project: Project }
/** The active one if it is of a project, and if not the first one that is. */
export function useMain(): Main | null {
  const projects = useProjects(), models = useSceneStore((s) => s.models), active = useSceneStore((s) => s.activeModelId), of = useMine((s) => s.of)
  return useMemo(() => {
    void of; const known = models.flatMap((m): Main[] => { const own = knownAs(m.id, projects), project = own && projects.find((p) => p.id === own.projectId); return own && project ? [{ modelId: m.id, own, project }] : [] })
    return known.find((k) => k.modelId === active) ?? known[0] ?? null
  }, [projects, models, active, of])
}
