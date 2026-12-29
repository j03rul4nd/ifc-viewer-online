// The two tips of a project: the first time that something can be compared, and,
// another day, that there is a shorter way to bring the next one.

import { previous, type Project } from '../../../lib/workspace/projects/model'
import { newest } from '../../../lib/workspace/projects/lines'
import { openWorkspace } from '../sections/MyChecklist'
import { roundPath } from '../sections/round/view'
import Tip from './Tip'

export default function ProjectTips({ project }: { project: Project }) {
  const mine = !project.example && !project.archived, second = mine ? newest(project).find((d) => previous(project, d.id)) : undefined
  return <>
    <Tip id="two-versions" when={!!second} onAct={() => second && openWorkspace(roundPath(project.id, second.id))} className="mb-5" />
    <Tip id="drop-it" when={mine && project.deliveries.length > 1} className="mb-5" />
  </>
}
