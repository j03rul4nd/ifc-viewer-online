// The models of a project as a group sees them: each discipline or part, by its
// name, with what it is of. The same for comparing, the rules and the issues.

import { useMemo } from 'react'
import type { ModelOf } from '../../../lib/workspace/groups/groups'
import { newest, partName, tradeOf } from '../../../lib/workspace/projects/lines'
import { streamOf, type Delivery, type Project } from '../../../lib/workspace/projects/model'
import { chainDiscipline } from '../../../lib/workspace/round/intake'
import { useR } from '../sections/round/strings'
import { chainText, disciplineText } from '../sections/round/words'

/** `d`: the version of it that counts today. */
export interface ProjectModel extends ModelOf { d: Delivery }
export function useProjectModels(project: Project | undefined): ProjectModel[] {
  const r = useR()
  return useMemo(() => (project ? newest(project).map((d): ProjectModel => {
    const stream = streamOf(d), trade = tradeOf(stream) || chainDiscipline(project)
    return { stream, name: chainText(r, project, d) || d.fileName, trade, tradeName: disciplineText(r, trade), place: partName(project, stream), d }
  }) : []), [project, r])
}
