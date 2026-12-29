// Of which models something written by hand is: nobody else can tell. All of
// them until somebody says, and then nothing is kept: an issue of the project.

import { useMemo } from 'react'
import type { Project } from '../../../../lib/workspace/projects/model'
import About from '../../groups/About'
import { useProjectModels } from '../../groups/useProjectModels'

export default function AboutOf({ project, value, onChange, className = '' }: { project: Project; value: readonly string[]; onChange: (streams: string[]) => void; className?: string }) {
  const models = useProjectModels(project), on = useMemo(() => new Set(value.length ? value : models.map((m) => m.stream)), [value, models])
  return models.length > 1 ? <div className={className}><About projectId={project.id} models={models} value={on} onChange={(v) => onChange(v.size === models.length ? [] : [...v])} /></div> : null
}
