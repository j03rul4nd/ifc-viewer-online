// The photos and files of a task: the same piece as in an issue. They are kept
// in its project, so without one it is said how to be able to attach them.

import { useState } from 'react'
import type { WorkItem } from '../../../lib/workspace/work/model'
import { openWorkspace } from '../sections/MyChecklist'
import WhichProject from '../sections/site/WhichProject'
import { Quiet } from '../ui'
import Attached from './Attached'
import LeftFiles from './LeftFiles'
import { useF } from './strings'

export default function TaskFiles({ w, projectId, projects, onProject }: { /** It is of this one from now on: a new one too. */ onProject: (id: string) => void; w: Pick<WorkItem, 'created' | 'title'>; projectId: string; projects: ReadonlyArray<{ id: string; name: string }> }) {
  const f = useF(), [asks, setAsks] = useState(false)
  const here = projects.some((p) => p.id === projectId)
  // One from before the moment was kept cannot be told from another.
  if (!w.created) return null
  return <>
    {here ? <Attached projectId={projectId} spot={{ to: 'task', id: w.created, name: w.title }} quiet onAll={(path) => openWorkspace(path)} /> : asks ? <WhichProject testid="task-project" title={f('Files are kept in a project. Which one is this of?')} onGive={onProject} onEnd={() => setAsks(false)} /> : <Quiet onClick={() => setAsks(true)}>{f('Attach files')}</Quiet>}
    <LeftFiles to="task" id={w.created} name={w.title} projectId={projectId} projects={projects} />
  </>
}
